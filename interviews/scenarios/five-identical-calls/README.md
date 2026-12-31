---
id: five-identical-calls
title: Five identical calls and a run that ended itself
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [agents, tool-calls, permissions, background-agents, degenerate-loop]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: [docker-sandboxes-101#s-sub-agents-transfer-task-and-background-agents, docker-sandboxes-101#s-permissions-safety-and-hooks]
practice: []
cheatsheet: []
related: [scenarios/denied-by-policy-or-by-the-user]
updated: 2026-11-03
system:
  version: docker-agent v1.149.0 and sbx v0.47.0
  model: ai/qwen3:4b through the local model runner, at temperature 0
  hardware: un Mac, sin GPU
source:
  - manuals/docker-sandboxes-101/capture/fixtures/agents/team.yaml
  - manuals/docker-sandboxes-101/capture/out/19-transcript.txt
  - manuals/docker-sandboxes-101/capture/out/19-background.txt
  - manuals/docker-sandboxes-101/capture/out/19-background.ndjson
  - manuals/docker-sandboxes-101/sections/5-4-sub-agents-transfer-task-and-background-agents.md
  - manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md
---

## Situación

Un agent coordinador corre en un job nocturno con `--exec`, y nadie mira una terminal. Su archivo de agent le da un sub-agent, un writer, y el toolset `background_agents`, para que pueda iniciar al writer en background, esperar, y repetir la sentencia del writer. El job ha funcionado por semanas cuando el coordinador usaba `transfer_task`. Un compañero cambió el mensaje de usuario para pedir un background agent, y la siguiente corrida se detuvo con exit 1 y la línea `Agent terminated: detected 5 consecutive identical calls to run_background_agent`.

El compañero lee la línea como un bug del runtime: el modelo estaba trabajando, y el runtime lo mató. El fix propuesto es subir el límite en llamadas repetidas y cambiar el modelo. Revisas la ejecución antes de que cualquiera de los dos cambios salga.

## Evidencia

- [el agent coordinador del archivo de team](evidence/the-team-file.txt)
- [el mismo coordinador una corrida antes, con transfer_task](evidence/a-delegation-that-needed-no-approval.txt)
- [el mensaje de usuario, la primera llamada de background-agent, y lo que volvió](evidence/the-first-call-and-its-answer.txt)
- [las siguientes cinco llamadas y sus cinco respuestas](evidence/five-more-rounds.txt)
- [una ronda en el event stream, desde la tool call hasta el siguiente mensaje](evidence/one-round-in-the-event-stream.txt)
- [la última línea de la corrida](evidence/the-termination.txt)
- [qué hace cada modo de safety con una llamada que ningún patrón matcheó](evidence/the-safety-modes.txt)

## Preguntas

1. Antes de abrir el event stream, lista lo que el modelo podría haber recibido después de su primera llamada, y qué hace un agent bien comportado con cada respuesta.
2. El runtime pidió una confirmación seis veces, y nadie respondió. ¿Por qué pasaron los asks, y qué convirtió cada ask en un rechazo?
3. Compara los argumentos de las seis llamadas. ¿Qué cambió después de la primera ronda, y qué te dice eso sobre cómo leyó el modelo la respuesta?
4. Nombra el gate que terminó la ejecución, su valor predeterminado, y por qué el mismo archivo de agent funcionó una ejecución antes.
5. Escribe el cambio al archivo de agent o al comando que deja a un coordinador headless iniciar un background agent, y di qué dejarías como está.

## Recorrido

1. **Lee el archivo de agent.** El agent root tiene `max_iterations: 6`, `sub_agents: [writer]`, `handoffs: [reviewer]`, y un toolset de tipo `background_agents`. El archivo no tiene bloque `permissions`, y el comando no eligió modo de safety. Así que cualquier llamada que no esté aprobada por defecto tiene que pedirle a alguien.
2. **Lee la primera ronda.** El runtime levantó `tool_call_confirmation` para `run_background_agent`, con `safety_label` `unknown` en los metadata. Bajo `--exec` no hay terminal para responder, así que el runtime convirtió la pregunta en un rechazo. La respuesta del tool volvió al modelo como texto plano: `The user rejected the tool call.`
3. **Lee las cinco rondas después de ella.** El modelo envió la misma llamada de nuevo, cinco veces, con el mismo agent y la misma tarea. Tiró `expected_output` después de la primera ronda y no cambió nada más. Un rechazo es una respuesta final sobre esa llamada. El modelo lo trató como un error transitorio y reintentó.
4. **Lee una ronda en el event stream.** La herramienta call lleva `safety_label: unknown`. Los dos eventos de hook son `tool_input_transform` y `tool_response_transform`, los transforms built-in, y ambos reportan `allowed: true`. Ningún hook `pre_tool_use` y ningún patrón allow decidió nada. El resultado tiene `isError: true`, luego `message_added`, y el siguiente turno de modelo empieza desde el mismo estado.
5. **Lee la última línea.** El runtime detuvo la ejecución después de cinco llamadas idénticas seguidas. El manual nombra el límite, `max_consecutive_tool_calls`, y un valor de 0 significa el valor predeterminado de 5. El runtime atrapó un bucle que el modelo no. Una ejecución antes el mismo coordinador llamó `transfer_task`, que es la única herramienta que siempre se aprueba sin prompt, así que esa corrida no levantó ninguna confirmación.
6. **Lee la tabla de modos de safety.** Una ejecución que no eligió modo mantiene el valor predeterminado viejo: las herramientas de solo-lectura corren, y cada otra tool pregunta. La herramienta de background-agent no es de solo-lectura y su etiqueta es `unknown`. Bajo `restricted` un label unknown es negado, y bajo `strict` o `balanced` pregunta de nuevo. Solo un patrón `allow` o `autonomous` deja pasar la llamada. El manual añade que dentro de una tarea en corrida, una llamada que preguntaría es negada automáticamente, así que un coordinador headless necesita una regla allow para `run_background_agent` y para las herramientas que llaman sus sub-agents.

## Resolución

La causa es una ejecución headless con una herramienta cuyo label es `unknown` y sin patrón allow. Cada llamada preguntó, cada ask se volvió un rechazo, y el modelo repitió la llamada. El límite de repetición funcionó como fue diseñado: convirtió un bucle sin fin en un exit code.

El fix es un permiso, no un límite más alto. Añade un patrón `allow` para `run_background_agent` al archivo de agent, y patrones allow para las herramientas que el writer va a llamar, luego re-corre con `--exec`. El manual no corrió la configuración reparada, así que el check es tuyo: la primera llamada `run_background_agent` debe devolver un task id en el flujo en vez de un rechazo, y la ejecución debe terminar con la sentencia del writer y exit 0. Mantén el límite en su valor predeterminado. Mantén el modo de safety fuera de `autonomous`.

La prueba de que el permiso era la causa ya está en el flujo: cada ronda muestra una confirmación con nadie para responderla, un resultado con `isError: true`, y ninguna regla o hook en la decisión. La ejecución con `transfer_task` en el mismo archivo muestra el otro lado: una herramienta que no necesita aprobación corrió una vez y volvió.

## Desvíos

- "Sube el límite en llamadas consecutivas para que la corrida pueda terminar." Cada llamada chocó con el mismo rechazo. Más rondas dan más rechazos, y el límite es lo único que terminó la ejecución.
- "Corre el job con `--yolo`." Eso es `--safety autonomous`: cada tool está permitida, incluida cada herramienta de los sub-agents. Un patrón allow para una herramienta es el cambio más pequeño.
- "La culpa es del modelo, cámbialo." El modelo recibió un string de error y nada más. Otro modelo puede reintentar igual, y el runtime sostiene el gate por esa razón. Revisa el permiso antes que el modelo.
- "Añade un hook `pre_tool_use` que responda allow." Desde un hook preemptivo, un veredicto allow es un consejo. El hook puede negar o pedir, y no puede conceder.

## Generaliza

Un resultado de herramienta que vuelve al modelo como texto es una entrada que el modelo puede ignorar. Cuando una ejecución no tiene a nadie para responder una pregunta, dale al agent patrones allow explícitos para las herramientas que debe llamar y nada más, y mantén los límites del runtime que detienen un paso repetido. Lee una línea de terminación como un gate que funcionó, luego busca la razón por la que el modelo lo necesitó.

## Enseñado en

[La sección de sub-agents](../../../manuals/docker-sandboxes-101/sections/5-4-sub-agents-transfer-task-and-background-agents.md) registra esta corrida, [la sección de permisos](../../../manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md#el-orden-y-lo-que-un-hook-puede-cambiar) da el orden de decisiones, y [la lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) nombra un paso repetido como un fallo a la hora de gatear.