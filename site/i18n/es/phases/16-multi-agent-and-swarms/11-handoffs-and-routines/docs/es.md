# Handoffs y rutinas — Orquestación sin estado

> El Swarm de OpenAI (octubre de 2024) destiló la orquestación multiagente en dos primitivas: **rutinas** (instrucciones + herramientas como prompt de sistema) y **handoffs** (una herramienta que devuelve otro Agent). Sin máquina de estados, sin DSL de ramificación: el LLM enruta llamando a la herramienta de handoff correcta. El OpenAI Agents SDK (marzo de 2025) es el sucesor orientado a producción. Swarm en sí sigue siendo la referencia conceptual más limpia: todo su código fuente cabe en unas pocas centenas de líneas. El patrón es viral porque la superficie de la API es, a grandes rasgos, "agente = prompt + herramientas; handoff = función que devuelve un agente". Limitación: sin estado, así que la memoria es problema de quien invoca.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (biblioteca estándar), TypeScript
**Prerrequisitos:** Fase 16 · 04 (Modelo primitivo)
**Tiempo:** ~60 minutos

## Problema

Todos los frameworks multiagente te obligan a aprender su DSL: nodos y aristas de LangGraph, crews y tasks de CrewAI, GroupChat y managers de AutoGen. Los DSL son abstracciones reales, pero hacen que todo se sienta más pesado de lo necesario.

Swarm va en la dirección opuesta: usa la capacidad de tool calling que el modelo ya tiene. Los handoffs se convierten en llamadas a herramientas. El orquestador es el agente que en cada momento tiene la conversación. La máquina de estados queda implícita en los prompts de sistema de los agentes.

## Concepto

### Dos primitivas

**Rutina.** Un prompt de sistema que define el rol de un agente y sus herramientas disponibles. Piénsalo como un conjunto acotado de instrucciones: "eres un agente de triaje; si el usuario pregunta por reembolsos, haz handoff al agente de reembolsos".

**Handoff.** Una herramienta que el agente puede llamar y que devuelve un nuevo objeto Agent. El runtime de Swarm detecta el valor de retorno Agent y cambia el agente activo para el siguiente turno.

Esa es toda la abstracción.

```
def transfer_to_refunds():
    return refund_agent  # Swarm recibe un objeto Agent como resultado y cambia de agente activo

triage_agent = Agent(
    name="triage",
    instructions="Route the user to the right specialist.",  # «Dirige a la usuaria al especialista correcto.»
    functions=[transfer_to_refunds, transfer_to_sales, transfer_to_support],
)
```

El prompt de sistema del agente de triaje hace que elija el handoff correcto según el mensaje del usuario. El tool calling del LLM hace el enrutamiento.

### Por qué es viral

- **API pequeña.** Dos conceptos que aprender.
- **Usa lo que el modelo ya hace.** El tool calling ya está al nivel de producción en todos los proveedores.
- **Sin carga de máquina de estados.** No describes el grafo; los prompts de los agentes describen a quién hacen handoff.

### El trade-off sin estado

Swarm es explícitamente sin estado entre ejecuciones. El framework mantiene un historial de mensajes durante una ejecución, pero no persiste nada. Memoria, continuidad, tareas de larga duración: todo es problema de quien invoca.

En producción (OpenAI Agents SDK, marzo de 2025) esto fue una de las principales cosas que cambiaron: el SDK añade gestión de sesiones incorporada, salvaguardas y tracing manteniendo la primitiva de handoff.

### Cuándo encajan Swarm/handoffs

- **Patrones de triaje.** Un agente de primera línea enruta al usuario hacia un especialista.
- **Handoffs por habilidad.** "Si la tarea necesita código, llama al programador; si necesita investigación, llama al investigador."
- **Conversaciones cortas y acotadas.** Soporte al cliente, de FAQ a ticket, flujos simples.

### Cuándo Swarm tiene dificultades

- **Sesiones largas con memoria compartida.** Los handoffs reinician el estado de la conversación al prompt del nuevo agente más el historial. No hay estado persistente entre agentes sin memoria gestionada por quien invoca.
- **Ejecución paralela.** El handoff es de uno en uno: el agente activo cambia. El paralelismo requiere que quien invoca orqueste múltiples ejecuciones de Swarm.
- **Auditoría y repetición.** Las ejecuciones sin estado son difíciles de reproducir exactamente; la elección de handoff del LLM no es determinista.

### OpenAI Agents SDK (marzo de 2025)

El sucesor orientado a producción añade:

- **Estado de sesión.** Hilo persistente entre ejecuciones.
- **Salvaguardas.** Ganchos de validación de entrada/salida.
- **Tracing.** Cada llamada a herramienta y cada handoff queda registrado.
- **Filtros de handoff.** Controlan qué contexto se transfiere en el handoff.

La primitiva de handoff sobrevive; la ergonomía de producción se añade alrededor.

### Swarm vs GroupChat

Ambos usan enrutamiento dirigido por el LLM, pero difieren en **quién elige el siguiente**:

- GroupChat: un selector (función o LLM) elige al siguiente hablante desde fuera.
- Swarm: el agente actual elige a su sucesor llamando a una herramienta de handoff.

Swarm es "el agente decide qué sigue"; GroupChat es "el manager decide qué sigue". La decisión de Swarm vive en la llamada a herramienta del agente activo; la de GroupChat vive en el `GroupChatManager`.

```figure
sw-handoff-routing
```

## Constrúyelo

`code/main.py` implementa Swarm desde cero: una dataclass Agent, un mecanismo de handoff (una herramienta devuelve Agent) y un bucle de ejecución que detecta los cambios de agente.

Demo: un agente de triaje enruta hacia especialistas de reembolsos, ventas o soporte. Cada especialista tiene sus propias herramientas. El bucle de ejecución imprime cada handoff.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

## Úsalo

`outputs/skill-handoff-designer.md` diseña una topología de handoffs para una tarea dada: qué agentes existen, qué handoffs pueden llamar, qué contexto se transfiere.

## Despliégalo

Lista de comprobación:

- **Registro de handoffs.** Cada handoff escribe un evento de traza con el agente de origen, el agente de destino y una instantánea del contexto.
- **Reglas de transferencia de contexto.** Decide qué se mueve con el handoff: el historial completo (caro), los últimos N mensajes o un resumen.
- **Salvaguarda en el handoff.** Un handoff hacia un especialista con permisos de herramientas distintos debe estar autenticado; de lo contrario, la inyección de prompts puede forzar handoffs no deseados.
- **Detección de bucles.** Que dos agentes se pasen el control una y otra vez es un fallo común; detéctalo con una comprobación simple de anillo sobre los últimos K.
- **Agente de fallback.** Si el destino de un handoff no existe, recurre a un valor por defecto seguro.

## Ejercicios

1. Ejecuta `code/main.py`, triaje hacia el agente de reembolsos. Confirma que el agente activo del segundo turno es el de reembolsos.
2. Añade una regla de detección de bucles: si los mismos dos agentes se han pasado el control 3 veces seguidas, fuerza una salida. Diseña el fallback.
3. Lee la documentación del OpenAI Agents SDK sobre filtros de handoff. Implementa una versión "summarize-on-handoff": el agente saliente comprime el contexto en un resumen por viñetas antes de que el agente entrante tome el control.
4. Compara el handoff de Swarm con un selector de GroupChatManager. ¿Qué patrón empeora la inyección de prompts y por qué?
5. Lee el cookbook de Swarm (https://developers.openai.com/cookbook/examples/orchestrating_agents). Identifica una decisión de diseño explícita que tome Swarm y que el OpenAI Agents SDK haya cambiado o mantenido.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|
| Rutina | "El prompt del agente" | Prompt de sistema + lista de herramientas. Define el rol y los handoffs disponibles. |
| Handoff | "Transferir a otro agente" | Una herramienta que el agente activo puede llamar y que devuelve un nuevo Agent. El runtime cambia el agente activo. |
| Sin estado | "Sin memoria entre ejecuciones" | Swarm no persiste nada; la memoria es responsabilidad de quien invoca. |
| Agente activo | "Quién habla ahora" | El agente que en este momento tiene la conversación. El handoff cambia esto. |
| Transferencia de contexto | "Qué se mueve en el handoff" | Política sobre qué historial ve el agente entrante: completo, los últimos N o un resumen. |
| Bucle de handoff | "Los agentes hacen ping-pong" | Modo de fallo en el que dos agentes se devuelven el control uno al otro continuamente. |
| OpenAI Agents SDK | "Swarm de producción" | Sucesor de marzo de 2025; añade sesiones, salvaguardas y tracing sobre la primitiva de handoff. |
| Filtro de handoff | "Compuerta en la transferencia" | Funcionalidad del SDK para inspeccionar y modificar el contexto en la frontera del handoff. |

## Lecturas adicionales

- [OpenAI cookbook — Orchestrating Agents: Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents) — la formulación de referencia
- [Repositorio de OpenAI Swarm](https://github.com/openai/swarm) — implementación original, conservada como referencia conceptual
- [Documentación del OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — sucesor orientado a producción, con sesiones y tracing
- [Notas de Anthropic sobre handoffs en Claude](https://docs.anthropic.com/en/docs/claude-code) — cómo los subagentes de Claude Code usan un patrón similar al handoff mediante `Task`