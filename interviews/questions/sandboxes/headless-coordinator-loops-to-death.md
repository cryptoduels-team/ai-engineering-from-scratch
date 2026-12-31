---
id: headless-coordinator-loops-to-death
title: Five identical calls, five rejections, exit 1
card: sandboxes
kind: debug
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, coding]
tags: [agent-runtime, headless, sub-agents, permissions, regression]
minutes: 12
lessons: []
manuals: [docker-sandboxes-101#s-sub-agents-transfer-task-and-background-agents, docker-sandboxes-101#s-permissions-safety-and-hooks, docker-sandboxes-101#s-session-db-sessions-diff-and-eval]
practice: []
cheatsheet: [agent-harness, agent-failure-modes]
related: [sandboxes/permissions-are-not-a-boundary]
updated: 2026-11-03
---

Un agente coordinador corre en CI con `--exec --json`. El flujo de eventos muestra la misma llamada `run_background_agent` cinco veces, cada una respondida con `The user rejected the tool call.`, y luego `Error: Agent terminated: detected 5 consecutive identical calls to run_background_agent`. El mismo archivo de agente funcionó en una laptop esa mañana. Explica la cadena, arréglalo para corridas no atendidas, y agrega el chequeo que habría atrapado el cambio antes de que lo hiciera CI.

## Respuesta corta

Headless significa que nadie está ahí para responder un `tool_call_confirmation`, así que el runtime convirtió el prompt en un rechazo; `run_background_agent` pidió confirmación porque su etiqueta es `unknown`, el archivo no fija ningún modo de seguridad, y ningún patrón `allow` lo nombraba, y el modelo repitió la llamada hasta que `max_consecutive_tool_calls`, cuyo default es 5, terminó la ejecución con exit 1. Arréglalo con `--safety restricted` más reglas `allow` para `run_background_agent` y para las herramientas que el sub-agente background mismo llama, porque dentro de una tarea en ejecución una llamada que pediría se niega automáticamente; `transfer_task` no necesita nada, ya que es la única herramienta siempre aprobada sin prompt. Guárdalo con dos sesiones grabadas y `docker-agent sessions diff --fail-on-divergence -- -1 -2`, que compara llamadas de herramienta, ignora prosa y se detiene en la primera divergencia.

## Respuesta completa

### Tres formas de involucrar a otro agente

| Mecanismo | Agregado por | Qué pasa |
|---|---|---|
| `transfer_task` | `sub_agents` | el hijo corre en una sub-sesión limpia con un mensaje de sistema que porta la tarea, devuelve su respuesta como la respuesta de la herramienta, y nunca ve el historial del usuario |
| `handoff` | `handoffs` | el agente nombrado se convierte en el agente activo por el resto de la conversación y ve todo el historial |
| `run_background_agent` | el toolset `background_agents` | inicia una tarea y devuelve un id al instante; `list`, `view` y `stop` la siguen |

`transfer_task` siempre se aprueba sin prompt. Una delegación a un agente ya presente en la cadena falla, y el anidamiento tiene tope en 10. Una entrada `sub_agents` que es una referencia a un registro resuelve su tag de nuevo en cada ejecución salvo que se fije a un digest, lo cual es una segunda forma en que una ejecución de laptop y una de CI difieren.

### Por qué la laptop pasó

La laptop tenía un terminal. La misma confirmación apareció y una persona la aprobó, o la sesión había recibido un modo. Una sesión que nunca escoge un modo mantiene el valor predeterminado viejo: las herramientas de solo lectura corren y toda otra herramienta pregunta. En CI el pedido no tiene respondedor, el rechazo vuelve al modelo como resultado de herramienta, el modelo no cambia su plan, y el detector de loop detiene la ejecución. `session.db` guarda `safety_policy` por sesión, así que puedes leer después qué modo tenía cada ejecución fallida.

### La corrección, en orden

1. `--safety restricted`, para que las llamadas `safe` sin match corran y las llamadas `destructive` y `unknown` fallen cerrado en vez de pedir.
2. Patrones `allow` para `run_background_agent` y para las herramientas que usa el sub-agente background, porque dentro de una tarea en ejecución una llamada que normalmente pediría se niega automáticamente.
3. Mantén `deny` para todo lo destructivo; ningún modo ni hook allow sobreescribe un deny.
4. Fija las referencias externas de sub-agente a un digest.
5. Corre el agente en un sandbox para aislamiento, porque los permisos los hace cumplir el cliente.

### El chequeo de regresión

Graba una ejecución con `--record=PATH` y `--models-gateway`, reproduce con `--fake`, y compara dos sesiones con `sessions diff`. El ejemplo propio de la ayuda falla porque el analizador lee `-1` como una bandera; pon `--` antes de las referencias. Un par grabado de reproducciones idénticas reporta comportamiento idéntico en todos los turnos, y una ejecución que llamó primero a una herramienta distinta diverge en el turno 0 y sale con 1 con `--fail-on-divergence`. Pide una llamada de herramienta por mensaje cuando grabes, porque un turno con dos llamadas paralelas agrega resultados en orden de completación y la reproduce responde con `requested interaction not found`.

## Seguimientos

- **Nivel 3:** ¿Por qué `transfer_task` no necesita un `allow` mientras `run_background_agent` sí? Esperado: la delegación siempre se aprueba por diseño, y un inicio en background es una llamada de herramienta normal que el modo y los patrones deciden.
- **Nivel 3:** `sessions diff -1 -2` falla con una bandera abreviada desconocida. ¿Por qué, y qué escribes? Esperado: el analizador lee `-1` como una bandera; `sessions diff -- -1 -2`.
- **Nivel 4:** El sub-agente writer se toma de un registro por tag en vez de leerse de un archivo. ¿Qué puede cambiar entre la laptop y CI? Esperado: el tag se resuelve de nuevo en cada ejecución, así que fija un digest.
- **Nivel 4:** ¿Por qué se comparan llamadas de herramienta y no el texto del asistente? Esperado: un modelo en vivo redacta cada respuesta de forma distinta, mientras la secuencia de llamadas de herramienta es el comportamiento que lanzaste.

## Respuestas equivocadas

- "Usa `--yolo` en CI para que nada pida confirmación." Eso es `autonomous`; las llamadas destructivas también corren. `restricted` falla cerrado en ellas.
- "Sube `max_consecutive_tool_calls`." Esconde el bucle; el rechazo es la falla, y el detector hizo su trabajo.
- "Diffa las transcripciones." La prosa varía entre corridas; `sessions diff` compara la secuencia de llamadas de herramienta y se detiene en la primera divergencia.

## Enseñado en

La [sección de sub-agents](../../../manuals/docker-sandboxes-101/sections/5-4-sub-agents-transfer-task-and-background-agents.md) registra la llamada de background rechazada y el detector de loop, la [sección de permisos](../../../manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md) da la tabla de modos y el orden, y la [sección de sessions](../../../manuals/docker-sandboxes-101/sections/5-6-session-db-sessions-diff-and-eval.md) muestra `sessions diff` y las reglas de reproducción.