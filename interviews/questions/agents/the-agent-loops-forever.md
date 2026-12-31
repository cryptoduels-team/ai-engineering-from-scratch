---
id: the-agent-loops-forever
title: This agent loops forever, find out why
card: agents
kind: debug
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, screen]
tags: [infinite-loop, turn-budget, stop-condition, observation, tool-error]
minutes: 10
lessons: [phases/14-agent-engineering/01-the-agent-loop, phases/19-capstone-projects/20-agent-harness-loop-contract, phases/15-autonomous-systems/10-claude-code-permission-modes]
manuals: []
practice: []
cheatsheet: [agent-harness, agent-failure-modes]
related: [agents/five-parts-of-an-agent-loop]
updated: 2026-11-03
---

Un ingeniero on-call te pagina. Un coding agent ha corrido dos horas en una tarea que normalmente toma diez minutos. El trace muestra un comando de shell, un resultado, y luego el mismo comando otra vez, una y otra vez. Recorre cómo encuentras la causa y qué cambias para que esto no pueda volver a pasar.

## Respuesta corta

Lee el trace buscando el par de acción y observación que se repite, y luego pregunta por qué el modelo no reacciona a la observación. Las causas usuales son un error que el bucle nunca le muestra al modelo, una observación que se lee igual en cada turno, y un presupuesto de turnos faltante. Arregla la causa, y luego agrega los dos guardas que detienen cualquier loop futuro: un presupuesto que cede el control a quien hace la llamada, y una comprobación de una acción repetida con una observación repetida.

## Respuesta completa

### Encuentra la causa

1. **Encuentra el par repetido.** Saca los últimos veinte turnos y compara cada acción con la anterior. Un bucle es una acción más una observación que se repite sin cambio en el buffer de mensajes entre medias.
2. **Revisa qué vio el modelo.** Si la herramienta lanzó una excepción y el runner la atrapó fuera del bucle, el modelo nunca recibió una observación. Entonces hace lo único que conoce: la misma llamada. La regla de la lección es que todo error, incluido un 400 de un servicio, debe volver como un string de observación.
3. **Revisa si la observación lleva información.** Una observación de `ok` tras una escritura que no hizo nada, o un test runner que no imprime nada al fallar, no le da al modelo razón para cambiar su plan. El formatter de observaciones debe incluir el exit code y la cola de la salida.
4. **Revisa las condiciones de parada.** Un bucle que solo termina en una llamada finish explícita corre hasta que el contexto se llena cuando el modelo nunca llama a finish. Un bucle sin presupuesto de turnos corre hasta que alguien te pagina.

### Arréglalo para que el bucle no reaparezca

- **Un presupuesto de turnos por clase de tarea.** Los agents corren de 40 a 400 pasos por tarea, así que elige un límite para la clase, no un límite para todas las tareas. En el contrato del harness el presupuesto no es un kill switch. Cuando se alcanza un límite el bucle dispara `on_budget_exceeded`, emite `budget.warn`, y cede a quien hace la llamada. Quien hace la llamada extiende el presupuesto o cierra la sesión.
- **Un detector de repeticiones.** La lección de permission modes describe un classifier que ve la acción N+1 como casi igual a la acción N cinco veces seguidas. No necesitas un modelo para el caso simple. Calcula el hash de la acción y la observación, guarda los últimos hashes, y pausa cuando uno se repite.
- **Errores como observaciones.** Enruta cada excepción por el formatter para que el modelo pueda corregir la llamada.
- **Una parada de no-tool-call.** Cuando un turno del assistant no contiene ninguna llamada a herramienta, trata la ejecución como terminada.

### Prueba el arreglo

Reproduce el trace guardado a través del bucle arreglado. El contrato del harness es una máquina de estados determinista, así que el mismo log de eventos re-entra al mismo estado sin una nueva llamada al modelo. La reproducción debe pausar en la repetición y emitir el evento de presupuesto donde la ejecución vieja siguió.

## Preguntas de seguimiento

- **Nivel 2:** El modelo repite una llamada porque la herramienta devuelve un string vacío al fallar. ¿Quién es dueño del arreglo? Esperado: el formatter de observaciones, que debe agregar el exit code y el texto del error para que la observación cambie cuando la llamada falla.
- **Nivel 3:** ¿Por qué el harness hace yield en un presupuesto en vez de lanzar? Esperado: un yield es un valor de retorno que quien hace la llamada puede inspeccionar y reanudar, mientras que una excepción pierde el estado parcial y fuerza un reinicio.
- **Nivel 3:** Un detector de repeticiones calcula el hash de solo la acción. ¿Qué loop se le escapa? Esperado: un bucle donde la acción cambia ligeramente cada vez, como un contador en un argumento, mientras la observación nunca cambia, así que calcula el hash de también la observación.
- **Nivel 4:** El bucle está arreglado, pero el agent aún corrió dos horas antes de que alguien lo notara. ¿Qué superficie falta? Esperado: observabilidad, un presupuesto de tiempo real con una alerta, y un trace que alguien pueda leer en el paso 38 sin leer toda la ejecución.

## Respuestas equivocadas

- "Sube los turnos máximos para que la tarea pueda terminar." La tarea no progresaba, así que más turnos dan más de la misma llamada.
- "Agrega una línea al prompt que diga no te repitas." El modelo se repitió porque nunca vio el error, y un prompt no puede mostrarle lo que el bucle escondió.
- "Mata el proceso cuando se alcance el presupuesto." Un kill pierde el estado parcial, mientras que un yield le deja a quien hace la llamada inspeccionarlo, extender el presupuesto, o cerrar la sesión con un handoff limpio.

## Enseñado en

La [lección del agent loop](../../../phases/14-agent-engineering/01-the-agent-loop/) nombra el presupuesto de turnos y el formatter para observaciones, el [contrato del loop del harness](../../../phases/19-capstone-projects/20-agent-harness-loop-contract/) hace del presupuesto un yield, y la [lección de permission modes](../../../phases/15-autonomous-systems/10-claude-code-permission-modes/) describe el classifier de acción repetida.