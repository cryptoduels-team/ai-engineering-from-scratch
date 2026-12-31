---
id: cancel-a-finished-task
title: A shutdown that retried a cancel forever
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [a2a, task-states, cancel, terminal-states, retries]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: [a2a, agent-failure-modes]
related: [scenarios/task-not-found-in-two-bindings]
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: una máquina, localhost, sin red
source:
  - manuals/a2a-101/capture/out/10-cancel.http
  - manuals/a2a-101/sections/4-4-cancel-task-and-terminal-states.md
  - manuals/a2a-101/sections/5-5-errors.md
  - manuals/a2a-101/sections/r-3-task-states.md
---

## Situación

Un servicio supervisor maneja una flota de agents remotos. Al final de una ejecución lista cada tarea que inició y envía `CancelTask` a cada una. Su regla para cada llamada es simple: un error significa "todavía no", así que la llamada sale de nuevo hasta que devuelva una tarea. Anoche el shutdown nunca terminó. Dos tareas en el agent `test-runner` respondieron un error en cada intento, durante toda la noche.

El ingeniero on-call lee el registro del supervisor. Una de las dos tareas había sido detenida por un operador antes en la ejecución, a mano, a través del mismo agent. Después de que la rutina de shutdown falló en cancelarla, el ingeniero le envió el mensaje "Try again" para despertarla, y recibió un segundo tipo de error. El ticket dice que el agent está stuck y pide un reinicio del agent. Tienes los cuatro intercambios que el capture kit registró para la misma secuencia de llamadas.

## Evidencia

- [el send que inició el suite, y el estado en que volvió](evidence/the-send.txt)
- [la respuesta al primer CancelTask](evidence/first-cancel.txt)
- [el segundo CancelTask con el mismo id, status y code](evidence/second-cancel.txt)
- [el detalle dentro del error del segundo cancel](evidence/second-cancel-reason.txt)
- [un mensaje enviado a la tarea cancelada, y el code que recibió](evidence/message-after-cancel.txt)
- [el detalle dentro del error del mensaje](evidence/message-after-cancel-reason.txt)
- [lo que dicen la especificación y las implementaciones sobre un cancel repetido](evidence/after-a-cancel-that-errors.txt)

## Preguntas

1. ¿Qué devolvió el primer cancel, y qué llevaba todavía la tarea?
2. El segundo cancel y el mensaje posterior recibieron dos codes distintos. ¿Qué tienen en común sus detalles?
3. ¿Un cancel repetido es un error o un no-op? ¿Qué dice la especificación, y qué hacen el kit y la implementación de referencia?
4. ¿Qué llamada le dice al supervisor si seguir, y cuáles son sus tres resultados posibles?
5. ¿Cómo continúa el supervisor el trabajo que estaba haciendo la tarea cancelada?

## Recorrido

1. **Lee el send.** El planner pidió el suite completo con `returnImmediately` configurado, y la tarea volvió en `TASK_STATE_SUBMITTED`. La tarea existe y corre mientras el client está ausente.
2. **Lee el primer cancel.** La respuesta es la tarea misma, ahora en `TASK_STATE_CANCELED`, con el mensaje de status "Canceled at the client's request." El historial contiene la petición y el mensaje de progreso del agent, y los artifacts contienen los dos fragmentos de log que el suite había escrito. Un cancel es una petición que el servidor puede rechazar, y esta tuvo éxito.
3. **Lee el segundo cancel.** El status HTTP es 200, porque los errores JSON-RPC viajan en un 200. El cuerpo tiene un `error` con code -32002 y el mensaje "Task cannot be canceled". El detalle da la razón `TASK_NOT_CANCELABLE` y, en `metadata`, el estado `TASK_STATE_CANCELED`. El error no dice "intenta más tarde". Dice que la tarea ya terminó, y cómo.
4. **Lee el mensaje.** El mensaje "Try again" lleva el task id y el context id de la tarea cancelada. El code es -32004 y la razón es `UNSUPPORTED_OPERATION`. Los metadata nombran el mismo estado. Una tarea terminal rechaza un mensaje, un cancel y una suscripción. Solo `GetTask` todavía responde.
5. **Lee la regla.** Una sección de la especificación lista `TaskNotCancelableError` para una tarea terminada, y otra llama al cancel idempotente. Tanto este servidor como el SDK de referencia devuelven -32002, y un cancel sobre una tarea borrada puede devolver not found. Un client no puede saber con qué servidor se topa, así que después de un cancel que da error llama `GetTask`. Cancelada significa que un cancel anterior funcionó. Otro estado terminal significa que la tarea terminó primero. Running significa que el servidor no pudo detenerla.
6. **Revisa el set de terminales.** Cuatro estados son terminales: completed, failed, canceled y rejected. Un bucle que espera "una tarea" como su condición de éxito nunca termina en una tarea que ya está en uno de ellos.

## Resolución

No había nada stuck. La regla de retry del supervisor trató un estado permanente como un error transitorio, y el "Try again" del engineer repitió el mismo error con un mensaje. El arreglo está en el client. Cuando `CancelTask` devuelve un error, el supervisor llama `GetTask` una vez y lee el estado. Un estado terminal cierra la entrada. El code -32004 se lee con sus metadata, porque el mismo code también cubre una card sin streaming y una card sin extended card. Para continuar el trabajo, el supervisor inicia una tarea nueva en el mismo contexto y nombra la tarea terminada en `referenceTaskIds`. Nunca envía un mensaje a una tarea terminal. En el capture, cada llamada después del cancel es una petición y una respuesta definitiva, que es lo que el shutdown toma ahora: una pasada por la lista.

## Desvíos

- "Reintenta el cancel hasta que devuelva la tarea." El segundo cancel responde -32002 cada vez, y sus metadata ya nombran el estado final. El reintento solo puede parar cuando el client lo pare.
- "Mándale un mensaje a la tarea para reiniciarla." Una tarea terminal nunca cambia de nuevo. El mensaje recibe -32004. El trabajo nuevo es una tarea nueva, con el id viejo en `referenceTaskIds`.
- "Lee -32004 como 'este servidor no soporta cancel'." El code cubre tres casos: sin streaming, sin extended card, y una tarea terminal. El mensaje y los metadata, o un `GetTask`, los distinguen.
- "Para el loop en completed, failed y canceled." Rejected también es terminal. Un bucle que la olvida sondea una tarea rechazada para siempre.
- "Reinicia el agent." El agent respondió cada llamada al instante con un error correcto. Un reinicio tiraría el store de tareas y convertiría el siguiente lookup en un not found.

## Generaliza

Un error de una mutación no es razón para repetir la mutación. Lee el estado que el error nombra, o tómalo, y decide desde el estado. Separa los errores que el tiempo cambiará de los que ninguna llamada posterior puede cambiar, y deja que el set terminal de tu state machine termine cada loop, incluidos los estados que no esperabas.

## Enseñado en

La [página de cancel de A2A 101](../../../manuals/a2a-101/sections/4-4-cancel-task-and-terminal-states.md) recorre estos cuatro intercambios, [la tabla de estados](../../../manuals/a2a-101/sections/r-3-task-states.md) da el siguiente paso del client para cada estado, la [página de errores](../../../manuals/a2a-101/sections/5-5-errors.md) explica por qué un code cubre tres casos, y la [lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) describe la cascada que empieza cuando un client no puede distinguir "fallé" de "esto no se puede hacer".