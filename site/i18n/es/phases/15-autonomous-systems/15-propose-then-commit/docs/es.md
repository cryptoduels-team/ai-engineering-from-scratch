# Humano en el bucle (HITL): Propose-Then-Commit

> El consenso de 2026 sobre HITL es específico. No es "el agente pregunta, el usuario pulsa Aprobar". Es propose-then-commit (proponer y confirmar): la acción propuesta se persiste en un almacén durable con una clave de idempotencia; se presenta a un revisor con la intención, el linaje de datos, los permisos afectados, el radio de impacto y un plan de reversión; se confirma solo tras un reconocimiento positivo; y se verifica después de la ejecución para confirmar que el efecto secundario ocurrió realmente. El `interrupt()` de LangGraph más el checkpointing de PostgreSQL, el `RequestInfoEvent` de Microsoft Agent Framework y el `waitForApproval()` de Cloudflare implementan todos la misma forma. El modo de fallo canónico es la aprobación rubber-stamp: se pulsa "¿Aprobar?" sin revisar. La mitigación documentada es el challenge-and-response con una checklist explícita.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, máquina de estados propose-then-commit con idempotencia), TypeScript
**Prerrequisitos:** Fase 15 · 12 (Ejecución durable), Fase 15 · 14 (Tripwires)
**Tiempo:** ~60 minutos

## El problema

Un agente ejecuta una acción. El usuario tiene que decidir: aprobar o no. Si la decisión es instantánea, probablemente no es una revisión. Si la decisión es estructurada, es lenta pero fiable. La pregunta de ingeniería es cómo hacer que la revisión estructurada sea el camino de menor resistencia.

El patrón HITL de la era 2023 era un prompt síncrono: "El agente quiere enviar un correo a X con el cuerpo Y — ¿aprobar?" El usuario pulsa Aprobar. Todos sienten que el sistema es seguro. En la práctica, esta superficie sufre un rubber-stamp masivo: los usuarios aprueban rápido, las aprobaciones predicen poco y, cuando el agente se equivoca, la pista de auditoría muestra un largo historial de aprobaciones que el usuario no recuerda.

El patrón de 2026 — propose-then-commit — lleva el HITL a un sustrato durable, adjunta metadatos estructurados y exige un commit positivo. Cada SDK de agentes gestionado incluye una versión: LangGraph `interrupt()`, Microsoft Agent Framework `RequestInfoEvent`, Cloudflare `waitForApproval()`. Los nombres de las API cambian; la forma no.

## El concepto

### La máquina de estados propose-then-commit

1. **Propose.** El agente produce una acción propuesta. Se persiste en un almacén durable (PostgreSQL, Redis, Durable Object). Incluye:
   - intención (por qué lo hace el agente)
   - linaje de datos (qué fuente condujo a esta propuesta)
   - permisos afectados (qué scopes / archivos / endpoints)
   - radio de impacto (cuál es el peor caso)
   - plan de reversión (si se confirma, cómo lo deshacemos)
   - clave de idempotencia (única por propuesta; un reenvío devuelve el mismo registro)
2. **Surface.** El revisor ve la propuesta con todos los metadatos. El revisor es una persona (no el agente revisándose a sí mismo).
3. **Commit.** Reconocimiento positivo. La acción se ejecuta.
4. **Verify.** Tras la ejecución, el efecto secundario se relee y se confirma. Si el paso de verificación falla, el sistema queda en un estado de error conocido y se activan las alertas.

### La clave de idempotencia

Sin una clave de idempotencia, un reintento tras un fallo transitorio puede ejecutar dos veces una acción aprobada. Ejemplo concreto: el usuario aprueba "transferir $100 de A a B". Hay un parpadeo de red. El workflow reintenta. El usuario aprobó una vez, pero la transferencia se ejecuta dos veces. La clave de idempotencia liga la aprobación a un único efecto secundario; la segunda ejecución es un no-op.

Es el mismo patrón de idempotencia que usan las API de Stripe y AWS. Reutilizarlo para las aprobaciones de agentes aparece de forma explícita en la documentación de Microsoft Agent Framework.

### Durabilidad: por qué las aprobaciones sobreviven a los procesos

La sala de espera de aprobaciones es una pieza de estado que el agente no posee. El workflow queda en pausa (Lección 12). Cuando llega la aprobación, el workflow se reanuda exactamente desde ese punto. Por eso LangGraph combina `interrupt()` con checkpointing en PostgreSQL y no solo con estado en memoria — una aprobación que llega dos días después todavía encuentra el workflow intacto.

### Aprobaciones rubber-stamp y la mitigación challenge-and-response

La UI por defecto para HITL (botones "Aprobar" / "Rechazar") produce aprobaciones rápidas sin revisión genuina. Mitigación documentada: una checklist de challenge-and-response que exige respuestas positivas a preguntas específicas antes de habilitar el botón Aprobar. Forma concreta:

- "¿Entiendes qué recurso toca esta acción? [ ]"
- "¿Has verificado que el radio de impacto es aceptable? [ ]"
- "¿Tienes un plan de reversión si esto falla? [ ]"

No es burocracia por la burocracia — es una función de forzamiento. El revisor que no puede marcar las casillas o pide aclaración (escalado) o la rechaza (valor por defecto seguro). La investigación de seguridad de agentes de Anthropic cita explícitamente el HITL guiado por checklist como mitigación de los patrones de aprobación rubber-stamp.

### Qué cuenta como consecuencial

No toda acción necesita propose-then-commit. La guía de 2026:

- **Acciones con consecuencias** (siempre HITL): escrituras irreversibles, transacciones financieras, comunicación saliente, cambios en la base de datos de producción, operaciones destructivas sobre el sistema de archivos.
- **Acciones reversibles** (a veces HITL): ediciones de archivos locales, cambios en entornos de staging, escrituras reversibles con un rollback claro.
- **Lecturas e inspecciones** (nunca HITL): leer un archivo, listar recursos, llamar a una API de solo lectura.

### Verificación tras la acción

"El commit se ejecutó" no es lo mismo que "el efecto secundario ocurrió". Las particiones de red y las condiciones de carrera pueden producir un workflow que crea haber tenido éxito mientras el backend no llegó a persistir. El paso de verificación relee el recurso objetivo tras el commit para confirmarlo. Es el mismo patrón que las transacciones de base de datos con cláusulas `RETURNING` o el `GetObject` de AWS tras `PutObject`.

### Artículo 14 de la Ley de IA de la UE

El Artículo 14 exige una supervisión humana efectiva para los sistemas de IA de alto riesgo en la UE. "Efectiva" no es decorativa. El lenguaje regulatorio excluye explícitamente los patrones rubber-stamp. Propose-then-commit con challenge-and-response es la forma que resiste el escrutinio del Artículo 14 en los documentos de cumplimiento de Microsoft Agent Governance Toolkit.

```figure
mx-propose-then-commit
```

## Úsalo

`code/main.py` implementa una máquina de estados propose-then-commit en Python con la stdlib. El almacén durable es un archivo JSON. La clave de idempotencia es un hash de (thread_id, action_signature). El driver simula tres casos: un flujo de aprobación limpio, un reintento tras un fallo transitorio (que no debe ejecutarse dos veces) y un valor por defecto rubber-stamp frente a un flujo challenge-and-response.

## Envíalo a producción

`outputs/skill-hitl-design.md` revisa un workflow HITL propuesto para comprobar que tiene la forma propose-then-commit y señala las capas de metadatos, idempotencia, verificación o challenge-and-response que falten.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que un reintento de una propuesta aprobada usa el registro durable y no se ejecuta de nuevo. Ahora cambia la clave de idempotencia para que incluya una marca de tiempo y muestra cómo el reintento se ejecuta dos veces.

2. Extiende el registro de propuesta con un campo `rollback`. Simula una ejecución cuyo paso de verificación falla. Muestra cómo el rollback se dispara automáticamente.

3. Lee la documentación `RequestInfoEvent` de Microsoft Agent Framework. Identifica un campo de metadatos que la API incluya y que falte en el motor de juguete. Añádelo y explica contra qué protege.

4. Diseña una checklist de challenge-and-response para una acción concreta (por ejemplo, "publicar en una cuenta pública de Twitter"). ¿Qué tres preguntas debe responder el revisor? ¿Por qué esas tres?

5. Elige un caso en el que un prompt síncrono de "¿Aprobar?" sería suficiente (sin necesidad de almacén durable). Explica por qué y nombra la clase de riesgo que estás asumiendo.

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|---|---|---|
| Propose-then-commit | "Aprobación en dos fases" | Propuesta persistida + commit positivo + verificación |
| Clave de idempotencia | "Token seguro para reintentos" | Única por propuesta; la segunda ejecución es un no-op |
| Linaje de datos | "De dónde salió" | El contenido fuente concreto que dio lugar a la propuesta |
| Blast radius (radio de impacto) | "El peor caso" | Alcance del efecto si la acción sale mal |
| Rubber-stamp | "Aprobación rápida" | Se pulsa "Aprobar" sin revisión genuina |
| Challenge-and-response | "Checklist forzosa" | El revisor debe reconocer positivamente preguntas específicas |
| RequestInfoEvent | "Primitiva de MS Agent Framework" | Solicitud HITL durable con metadatos estructurados |
| `interrupt()` / `waitForApproval()` | "Primitivas de framework" | Equivalentes de LangGraph / Cloudflare de la misma forma |

## Lecturas adicionales

- [Microsoft Agent Framework — Humano en el bucle](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — `RequestInfoEvent`, aprobaciones durables.
- [Cloudflare Agents — Humano en el bucle](https://developers.cloudflare.com/agents/concepts/human-in-the-loop/) — `waitForApproval()` y Durable Objects.
- [Anthropic — Medición de la autonomía de agentes en la práctica](https://www.anthropic.com/research/measuring-agent-autonomy) — HITL como mitigación del riesgo de horizonte largo.
- [Ley de IA de la UE — Artículo 14: Supervisión humana](https://artificialintelligenceact.eu/article/14/) — base regulatoria para sistemas de alto riesgo.
- [Anthropic — La Constitución de Claude (enero de 2026)](https://www.anthropic.com/news/claudes-constitution) — encuadre constitucional en torno a la supervisión.