# Checkpoints y rollback

> Cada transición de estado del grafo se persiste. Cuando un worker falla, su lease expira y otro worker toma el relevo en el último checkpoint. Cloudflare Durable Objects conservan el estado durante horas o semanas. Propose-then-commit (Lección 15) define un plan de rollback por acción. La verificación posterior a la acción cierra el ciclo. El Artículo 14 del EU AI Act hace obligatoria la supervisión humana efectiva en los sistemas de alto riesgo — en la práctica, esto significa que los checkpoints deben poder consultarse, que los rollbacks deben ensayarse y que la pista de auditoría debe sobrevivir a un despliegue. El modo de fallo crítico: sin claves de idempotencia y sin comprobaciones de precondición, un reintento tras un fallo transitorio puede ejecutar dos veces una acción ya aprobada. La verificación posterior a la acción es lo que lo detecta.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, máquina de estados de checkpoint y rollback), TypeScript
**Prerrequisitos:** Fase 15 · 12 (Ejecución durable), Fase 15 · 15 (Propose-then-commit)
**Tiempo:** ~60 minutos

## El problema

La ejecución durable (Lección 12) permite reanudar un agente que falló. Propose-then-commit (Lección 15) hace auditable una acción aprobada. Esta lección une ambas piezas: ¿qué ocurre cuando una acción aprobada se ejecuta parcialmente, falla y se reanuda? ¿Cuándo se ejecuta el rollback, y sobre qué estado?

Los sistemas reales conectan estas piezas de formas distintas:

- **LangGraph** registra un checkpoint de cada transición de estado del grafo en PostgreSQL. Cuando un worker falla, el lease se libera y otro worker retoma desde el último checkpoint. Los flujos de trabajo se pausan en `interrupt()`, que a su vez se persiste.
- **Cloudflare Durable Objects** conservan estado por clave durante horas o semanas. Coloca el cómputo junto al almacenamiento de la acción aprobada.
- **Microsoft Agent Framework** expone primitivas de `Checkpoint` en la API de flujos de trabajo; replay más idempotencia cubren los reintentos.

En todos los casos, la combinación que realmente funciona es: clave de idempotencia (evita la doble ejecución) + comprobación de precondición (el estado sigue siendo el que se aprobó) + verificación posterior a la acción (el efecto secundario ocurrió de verdad) + rollback si la verificación falla.

## El concepto

### Cada transición se persiste

Una transición de estado del grafo es cualquier paso que lleva el flujo de trabajo de un estado con nombre a otro. Las implementaciones ingenuas persisten solo en puntos de commit concretos; las implementaciones de producción persisten cada transición. El coste (unas pocas escrituras extra) es pequeño frente a la ganancia de fiabilidad (el replay puede retomarse en cualquier punto, la recuperación del lease es precisa).

### Recuperación del lease

Cuando un worker falla, el flujo de trabajo no se pierde; el lease (una reclamación de corta vida que indica que este worker está ejecutando este run) simplemente expira. Otro worker toma el relevo en el último checkpoint y continúa. El mecanismo de lease es lo que permite a los sistemas de producción sobrevivir a los despliegues progresivos sin perder el trabajo en curso.

### Idempotencia y precondiciones

La idempotencia por sí sola no basta. Considera: un flujo de trabajo recibe aprobación para "transferir $100 from A to B when balance > $1000." El flujo de trabajo se confirma, falla a mitad de la ejecución y se reanuda. Si solo se comprueba la clave de idempotencia y la ejecución se reanuda, la transferencia se ejecuta una vez (correcto). Pero considera que entre el fallo y la reanudación, el saldo de A baja a $500 a través de otro flujo de trabajo. La comprobación de idempotencia sigue pasando; la precondición, no. Sin una comprobación de precondición, mandamos a producción un sobregiro.

Cada acción con consecuencias necesita ambas cosas:

- **Clave de idempotencia**: evita la doble ejecución.
- **Comprobación de precondición**: confirma que el estado sigue siendo consistente con lo que se aprobó.

### Verificación posterior a la acción

"La herramienta devolvió un 200" no es verificación. La verificación real vuelve a leer el estado objetivo y confirma que el efecto secundario ocurrió realmente. Patrones:

- Actualización de base de datos: `UPDATE ... RETURNING *` y luego comprobar que la fila devuelta coincide con el estado previsto.
- Envío de correo: comprobar en la carpeta de enviados el ID del mensaje tras el envío.
- Escritura de archivo: releer el archivo y calcular su hash.
- Llamada a una API: un `GET` de seguimiento sobre el recurso objetivo.

Si la verificación falla, el flujo de trabajo queda en un estado defectuoso conocido. Se activa el rollback.

### Planes de rollback

Cada acción con consecuencias en propose-then-commit (Lección 15) lleva asociado un plan de rollback. Tipos:

- **Rollback en banda**: revertir el efecto secundario directamente (`DELETE` después de `INSERT`, `Send-correction-email` después del envío).
- **Transacción compensatoria**: una nueva acción que neutraliza la original (patrón SAGA estándar).
- **Rollback fuera de banda**: alertar a una persona, pausar el flujo de trabajo y dejar el estado defectuoso pendiente de investigación.

El rollback de tipo "no-op" ("no podemos revertir esto") debe nombrarse en la propuesta. Las acciones sin rollback exigen un HITL más estricto en el momento del commit (challenge-and-response de la Lección 15).

### Lectura operativa del Artículo 14 del EU AI Act

El Artículo 14 exige "supervisión humana efectiva" para los sistemas de alto riesgo. En términos operativos, quienes lo implementan lo leen así:

- Los checkpoints son consultables por un auditor.
- Los rollbacks se ensayan (probados de extremo a extremo al menos una vez).
- La pista de auditoría sobrevive a un despliegue (el backend de checkpoints no es efímero).
- Las verificaciones fallidas disparan alertas; no se registran en silencio.

Un flujo de trabajo que falla a mitad del commit, se reanuda y completa el efecto secundario sin una vía de verificación + rollback no supera la prueba del Artículo 14.

### El modo de fallo crítico: la doble ejecución

El incidente de producción más frecuente en este ámbito:

1. Se aprueba una acción con la clave de idempotencia k.
2. El commit comienza, se ejecuta y devuelve un 200.
3. El flujo de trabajo falla antes de persistir el estado "committed".
4. El flujo de trabajo se reanuda; ve "approved but not committed"; vuelve a ejecutarse.
5. El efecto secundario se dispara dos veces.

Mitigación: persistir una intención "in-flight" antes de ejecutar, ejecutar con una clave de idempotencia y marcar "committed" solo cuando la verificación posterior a la acción tenga éxito. Si la acción se dispara y la escritura de estado falla, sabes que hay que verificar y (si es necesario) disparar de nuevo. Si la escritura de estado tiene éxito y la acción falla, verificas y disparas exactamente una vez mediante la ruta de recuperación.

```figure
checkpoint-replay
```

## Cómo usarlo

`code/main.py` implementa un flujo de trabajo con checkpoints que incorpora idempotencia, precondiciones, verificación y rollback. El driver simula cuatro escenarios: ejecución limpia, reintento tras un fallo (la idempotencia lo detecta), fallo de precondición (el flujo de trabajo aborta sin disparar la acción) y fallo de verificación (se dispara el rollback).

## Cómo ponerlo en producción

`outputs/skill-rollback-rehearsal.md` diseña una prueba de ensayo del rollback para un flujo de trabajo propuesto y audita el backend de checkpoints para confirmar la persistencia de la pista de auditoría.

## Ejercicios

1. Ejecuta `code/main.py`. Verifica los cuatro escenarios. En el caso de fallo durante el commit, confirma que la acción se dispara exactamente una vez a lo largo de los reintentos.

2. Modifica el patrón de "marcar primero como hecho y luego hacerlo" de modo que la escritura de estado ocurra después de la acción. Vuelve a ejecutar el escenario de fallo. Mide cuántas acciones duplicadas se disparan.

3. Diseña un plan de rollback para una acción concreta de producción (por ejemplo, "publicar en un canal de Slack"). Clasifícalo como en banda, compensatorio o fuera de banda. Justifica la elección.

4. Toma un flujo de trabajo que conozcas. Identifica cada transición de estado. Marca cada una con un requisito de durabilidad (persistir / no persistir). Cuenta las que actualmente no estás persistiendo.

5. Prueba de rollback ensayado: diseña una prueba de extremo a extremo que ejecute un flujo de trabajo real, lo haga fallar y confirme que la ruta de rollback se dispara. ¿Qué comprueba la prueba?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---|---|---|
| Checkpoint | "Punto de guardado" | Cada transición de estado del grafo se persiste en un almacén durable |
| Lease | "Reclamación del worker" | Reclamación de corta vida de que un worker está ejecutando un run; expira en caso de fallo |
| Precondición | "Compuerta de estado" | Afirmación de que el estado sigue siendo consistente con la acción aprobada |
| Verificación post-acción | "Comprobación de relectura" | Confirmar que el efecto secundario ocurrió realmente en el sistema objetivo |
| Rollback en banda | "Deshacer directo" | Revertir el efecto secundario con la operación inversa |
| Transacción compensatoria | "Deshacer con SAGA" | Una nueva acción que neutraliza la original |
| Mark-as-done-first | "Orden de escritura del estado" | Persistir el estado "committed" antes de regresar del commit |
| Artículo 14 | "Supervisión humana del EU AI Act" | Operativo: checkpoints consultables, rollbacks ensayados, pista de auditoría auditable |

## Lecturas adicionales

- [Microsoft Agent Framework — Checkpointing y HITL](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — primitivas de checkpoint y recuperación del lease.
- [Cloudflare Agents — Humano en el bucle](https://developers.cloudflare.com/agents/concepts/human-in-the-loop/) — Durable Objects como sustrato de estado.
- [EU AI Act — Artículo 14: Supervisión humana](https://artificialintelligenceact.eu/article/14/) — línea base regulatoria.
- [Anthropic — Medir la autonomía de agentes en la práctica](https://www.anthropic.com/research/measuring-agent-autonomy) — un marco de fiabilidad para flujos de trabajo de horizonte largo.
- [Anthropic — Claude Code Agent SDK: bucle del agente](https://code.claude.com/docs/en/agent-sdk/agent-loop) — estructura del flujo de trabajo para Claude Code Routines.