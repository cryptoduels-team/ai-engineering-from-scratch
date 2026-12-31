# Presupuestos por acción, límites de iteración y reguladores de costos

> El costo mensual de LLM de un agente de e-commerce mediano saltó de $1,200 to $4,800 después de que su equipo habilitara la skill de "order-tracking". No es un bug de precios. Es un agente que encontró un nuevo bucle y siguió gastando dentro de él. El Agent Governance Toolkit de Microsoft (2 de abril de 2026) codifica la defensa contra esta clase de fallos: `max_tokens` por solicitud, presupuestos de tokens y dólares por tarea, límites por día/mes, límites de iteración, enrutamiento de modelos por niveles, caché de prompts, ventanas de contexto, puntos de control HITL en acciones costosas y kill switches ante el incumplimiento del presupuesto. El Claude Code Agent SDK de Anthropic incluye las mismas primitivas bajo otros nombres. Los límites de velocidad financiera — p. ej., cortar el acceso al superar $50 en 10 minutos — detectan los bucles más rápido que los límites mensuales.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, simulador de regulador de costos por capas), TypeScript
**Prerrequisitos:** Fase 15 · 10 (Modos de permiso), Fase 15 · 12 (Ejecución durable)
**Tiempo:** ~60 minutos

## El problema

Los agentes autónomos gastan dinero real en cada turno. Una salida incorrecta de un chatbot es una mala respuesta; un bucle defectuoso de un agente es una factura. El término documentado por la industria para este modo de fallo es "Denial of Wallet": el agente sigue razonando, sigue llamando herramientas, sigue facturando, y nada lo detiene porque nada fue diseñado para hacerlo.

La solución no es un solo número. Es una pila de límites en distintas escalas temporales y granularidades: por solicitud, por tarea, por hora, por día, por mes. Una pila bien diseñada detecta un bucle desbocado en cuestión de minutos, una fuga lenta en cuestión de horas y una release defectuosa en un día. La misma pila mantiene el presupuesto incluso cuando el agente es autónomo y de horizonte largo.

Esto es una lección de ingeniería: la matemática es trivial; la disciplina es donde los equipos fallan. Todos los límites de la lista siguiente aparecen nombrados en la documentación del Agent Governance Toolkit de Microsoft o del Claude Code Agent SDK de Anthropic.

## El concepto

### La pila del regulador de costos

1. **`max_tokens` por solicitud.** Simple. Evita que una sola llamada emita una finalización sin límite.
2. **Presupuesto de tokens por tarea.** A lo largo de toda la ejecución, no superar N tokens. Parada dura al alcanzar el límite.
3. **Presupuesto en dólares por tarea.** Igual que los tokens, pero en moneda. `max_budget_usd` en Claude Code.
4. **Límite de llamadas por herramienta.** No más de N llamadas a `WebFetch`, N llamadas a `shell_exec`, etc.
5. **Límite de iteraciones (`max_turns`).** Total de iteraciones del bucle de agente; evita bucles de razonamiento infinitos.
6. **Límite por minuto / por hora / por día / por mes.** Ventanas móviles. Detectan fugas en distintas escalas temporales.
7. **Límite de velocidad financiera.** P. ej., "si el gasto supera $50 en 10 minutos, cortar el acceso". Detecta el consumo por bucle antes de que se activen los límites mensuales.
8. **Enrutamiento de modelos por niveles.** Usar por defecto un modelo más pequeño; escalar a uno mayor solo cuando un clasificador determine que la tarea lo justifica.
9. **Caché de prompts.** El prompt de sistema y el contexto estable se almacenan en la caché del proveedor; el costo en tokens de reenviar es casi cero.
10. **Ventanas de contexto.** Compactación / resumen para mantener el contexto activo por debajo de un umbral; reducción directa del costo en tokens.
11. **Puntos de control HITL en acciones costosas.** Antes de una acción que se sabe costosa (una llamada de herramienta larga, una descarga grande, una mejora de modelo costosa); exigir una intervención humana.
12. **Kill switch ante el incumplimiento del presupuesto.** La sesión se aborta cuando se activa cualquier límite. El límite se registra; requiere una vía de reactivación independiente.

### Por qué la pila y no un solo límite

Un límite mensual único detecta a un agente desbocado solo cuando la cartera ya está vacía. Un solo límite por solicitud no detecta nada a nivel de sesión. Los distintos modos de fallo requieren distintas escalas temporales:

- **Bucle desbocado** (agente atascado en un reintento de 5 segundos): lo detecta el límite de velocidad.
- **Fuga lenta** (agente que hace ~2x el trabajo esperado por tarea): lo detecta el límite diario.
- **Release defectuosa** (la nueva versión usa 5x tokens): lo detecta el límite semanal / mensual.
- **Pico legítimo** (demanda real, no un bug): lo detecta el límite por hora / día, con un registro claro.

### Una superficie de presupuesto del harness

El Claude Code Agent SDK expone (docs públicas):

- `max_turns` — límite de iteraciones.
- `max_budget_usd` — límite en dólares; la sesión se aborta al superarlo.
- `allowed_tools` / `disallowed_tools` — listas de herramientas permitidas y denegadas.
- Puntos de hook antes del uso de herramientas para una contabilidad de costos personalizada.

Combínalo con la escalera de modos de permiso (Lección 10). Una sesión `autoMode` sin `max_budget_usd` es autonomía sin gobernanza. Anthropic plantea explícitamente que el Auto Mode requiere controles de presupuesto; el clasificador es ortogonal al costo.

### EU AI Act, OWASP Agentic Top 10

El Agent Governance Toolkit de Microsoft cubre el OWASP Agentic Top 10 y los requisitos del artículo 14 del EU AI Act (supervisión humana). Para producción en la UE, el registro de logs y la aplicación de límites no son opcionales.

### El caso observado del $1,200 → $4,800

El caso real de la documentación de Microsoft: un agente de e-commerce cuyo costo mensual se cuadruplicó tras añadir una herramienta nueva. La herramienta permitía al agente consultar el estado de los pedidos en cada sesión. Sin detección de bucles. Sin límite por herramienta. Sin alerta sobre el crecimiento semana a semana. La corrección fue un límite por herramienta más una alerta de crecimiento diario. Esta es una plantilla: cada nueva superficie de herramientas es un nuevo bucle potencial; cada herramienta nueva necesita su propio límite y su propia alerta.

```figure
cost-governor-stack
```

## Úsalo

`code/main.py` simula una ejecución de agente con y sin una pila de regulador de costos por capas. El agente simulado deriva hacia un bucle de sondeo tras varios turnos; la pila por capas lo detecta dentro de la ventana de velocidad, mientras que un solo límite mensual no se activaría hasta días después.

## Ponlo en producción

`outputs/skill-agent-budget-audit.md` audita la pila del regulador de costos de un despliegue de agente propuesto y señala las capas faltantes.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que el límite de velocidad se activa antes que el límite de iteraciones en una trayectoria de bucle de sondeo. Ahora desactiva el límite de velocidad y mide cuánto "gasta" el agente antes de que el límite de iteraciones lo detecte.

2. Diseña un conjunto de límites por herramienta para un agente de navegador (Lección 11). ¿Qué herramienta necesita el límite más estricto? ¿Qué herramienta puede ejecutarse sin límite sin riesgo?

3. Lee la documentación del Agent Governance Toolkit de Microsoft. Enumera todos los tipos de límites que nombra el toolkit. Asocia cada uno con uno de los modos de fallo (bucle desbocado, fuga lenta, release defectuosa, pico).

4. Calcula el precio de una ejecución nocturna sin supervisión para una tarea realista (p. ej., "triage de 50 issues en un repo"). Ajusta `max_budget_usd` a 2x tu estimación puntual. Justifica el 2x.

5. El `max_budget_usd` de Claude Code se activa con el costo agregado de la sesión. Diseña un límite de velocidad complementario que aplicarías de forma externa. ¿Qué dispara el corte y cómo sería la reactivación?

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|---|---|---|
| Denial of Wallet | "Factura desbocada" | Bucle de agente que genera gasto sin ningún límite que lo detenga |
| max_tokens | "Límite por solicitud" | Techo del tamaño de una sola finalización |
| max_turns | "Límite de iteraciones" | Techo de las iteraciones del bucle de agente en una sesión |
| max_budget_usd | "Kill switch en dólares" | Límite de costo de la sesión; aborta al superarlo |
| Velocity limit | "Límite de tasa" | Límite de gasto por ventana corta (p. ej., $50 / 10 min) |
| Tiered routing | "Primero el modelo pequeño" | Modelo barato por defecto; escalar solo cuando el clasificador lo justifique |
| Prompt caching | "Prompt de sistema en caché" | La caché del proveedor reduce el costo de reenvío en tokens a casi cero |
| HITL checkpoint | "Puerta de aprobación humana" | Se exige una intervención humana antes de una acción costosa |

## Lecturas adicionales

- [Anthropic Claude Code Agent SDK — bucle de agente y presupuestos](https://code.claude.com/docs/en/agent-sdk/agent-loop) — `max_turns`, `max_budget_usd`, listas de herramientas permitidas.
- [Microsoft Agent Framework — intervención humana y gobernanza](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — puntos de control del regulador de costos.
- [Anthropic — Claude Managed Agents: información general](https://platform.claude.com/docs/en/managed-agents/overview) — controles de costo del lado del proveedor.
- [Anthropic — Prompt caching (docs de la API de Claude)](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) — mecánica de la caché.
- [Anthropic — Medición de la autonomía de agentes en la práctica](https://www.anthropic.com/research/measuring-agent-autonomy) — perfil de costos de agentes de horizonte largo.