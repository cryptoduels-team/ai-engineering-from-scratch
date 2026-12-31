---
id: polling-a-parked-task
title: An hour of polling a task that waited for us
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [a2a, task-states, input-required, polling, context-id]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: [a2a, agent-failure-modes]
related: [scenarios/cancel-a-finished-task]
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: una máquina, localhost, sin red
source:
  - manuals/a2a-101/capture/out/06-input-required.http
  - manuals/a2a-101/capture/out/04-polling.http
  - manuals/a2a-101/capture/out/19-planner.log
  - manuals/a2a-101/sections/4-2-input-required-and-auth-required.md
  - manuals/a2a-101/sections/3-4-task-and-task-state.md
  - manuals/a2a-101/sections/3-1-message.md
  - manuals/a2a-101/sections/r-3-task-states.md
---

## Situación

Un planner envía un diff de `payments-api` al agent `code-reviewer` y espera los findings. Su loop de espera es el que usa para cada agent remoto: enviar el mensaje, luego llamar `GetTask` cada pocos segundos hasta que el state sea completed, failed o canceled. Anoche una review nunca volvió. El planner hizo polling del mismo task por una hora, luego su propia corrida hizo timeout, y el release esperó a un reviewer humano en la mañana.

El ingeniero on-call saca la primera respuesta que el reviewer envió. No era un fallo, y el agent nunca se puso quieto. El planner sabía la rama de la que se cortó el diff, porque había comprobado el código él mismo. Tienes los dos intercambios de la review del capture kit, un intercambio de polling en otro agent para comparación, y el log del planner del propio kit, que manejó la misma pregunta en su corrida.

## Evidencia

- [la respuesta a la petición de review](evidence/first-reply.txt)
- [un GetTask sobre un task que aún está corriendo, de otro capture](evidence/a-working-task-for-comparison.txt)
- [el mensaje que responde la pregunta](evidence/the-answer.txt)
- [la respuesta a la respuesta](evidence/completed-reply.txt)
- [cómo el planner del kit manejó la misma pregunta](evidence/planner-log.txt)
- [los nueve states, su clase, y el siguiente paso del client](evidence/state-table.txt)
- [por qué la respuesta lleva ambos ids](evidence/send-both-ids.txt)

## Preguntas

1. ¿Qué state llevaba la primera respuesta, y quién escribió el mensaje dentro de ella?
2. ¿Cómo difiere un task que espera input de uno que está trabajando, cuando miras dos polls?
3. ¿Adónde va la respuesta del planner, y qué campos debe llevar?
4. ¿En qué states debe parar un wait loop, y cuál es el siguiente paso para cada uno de ellos?
5. El planner tenía el nombre de la rama en su propio contexto. ¿Por qué el bucle nunca lo usó?

## Recorrido

1. **Lee la primera respuesta.** El state es `TASK_STATE_INPUT_REQUIRED`. El mensaje de status tiene el role `ROLE_AGENT` y pregunta contra qué base branch debería compararse el diff. Un send bloqueante retorna en un state terminal o interrumpido, así que la pregunta estaba en manos del planner desde la primera respuesta, antes del primer poll.
2. **Compara con un task que trabaja.** En el capture de polling el state es `TASK_STATE_WORKING`, el mensaje de status reporta progreso, y el artifact crece entre polls. Un task parked no hace nada de eso. Su state es el agent diciendo "your turn", y ningún número de polls lo cambia.
3. **Lee la respuesta.** Es un `SendMessage` ordinario. El mensaje tiene un `messageId` fresco, el role `ROLE_USER`, el texto `main`, y tanto el `contextId` como el `taskId` copiados del task. El SDK de referencia no infiere el contexto del task y estampa uno fresco, así que un client envía ambos ids.
4. **Lee la segunda respuesta.** El mismo task id vuelve en `TASK_STATE_COMPLETED` con el mensaje de status `2 findings`. El historial ahora contiene la pregunta y la respuesta, y el artifact `review.json` nombra `main` como la base y lista los dos findings con sus líneas. El task nunca salió de su id ni de su contexto.
5. **Lee el registro del planner.** El planner del kit ve el state interrumpido, lee la pregunta, responde desde su propio contexto con `main`, y reporta la review una llamada después. El state interrumpido es una rama en su loop, no una razón para esperar.
6. **Lee la tabla de states.** Nueve states caen en tres clases. Dos están interrumpidos, y cada uno tiene un siguiente paso diferente: responder sobre el mismo task para entrada, o pasar la petición a un aprobador y seguir mirando por autorización. Cuatro son terminales, y el cuarto, rejected, es el que la mayoría de los bucles olvida.

## Resolución

El bucle tenía el set de parada equivocado. Esperaba tres states terminales y trataba todo lo demás como "still running", así que un task interrumpido parecía uno lento. El fix añade los dos states interrumpidos al set de parada y le da una rama a cada uno. Para `TASK_STATE_INPUT_REQUIRED`, el planner lee el mensaje de status y responde con un mensaje nuevo que lleva el task id y el context id del task parked. Para `TASK_STATE_AUTH_REQUIRED`, entrega la petición a quien aprueba y se suscribe o hace polling. Para `TASK_STATE_REJECTED`, para y sigue el mensaje. El capture prueba el camino: el reviewer terminó una llamada después de la respuesta y devolvió el artifact de la review, y el log del planner del kit muestra el mismo manejo end to end.

## Desvíos

- "Haz polling más rápido, el reviewer es lento." El state dice que el agent espera al client. La rate de polling no lo mueve.
- "Abandona el task y envía una petición nueva con la rama en ella." Funciona, y deja un task parked detrás en el agent, reenvía el diff, y pierde el historial. El camino del protocolo es un mensaje nuevo sobre el mismo task.
- "Responde solo con el taskId; el servidor conoce el contexto." El SDK de referencia estampa un contexto fresco en tal mensaje. Copia ambos ids.
- "Trata un state interrumpido como un fallo y repórtalo." El task mantuvo su id, su historial y sus artifacts. Nada falló, y la respuesta lo termina.
- "Envía la respuesta como ROLE_AGENT, porque el planner es un agent." El role es la dirección del mensaje, no el tipo de parte. El lado client es `ROLE_USER`, y el kit rechaza el otro role con -32602.

## Generaliza

Un wait loop debe conocer cada state en el que puede entrar el otro lado, y debe parar en cada state que pide algo de quien hace la llamada, no solo en los states que terminan el trabajo. Cuando un sistema remoto se pausa con una pregunta, la respuesta a menudo ya está en el contexto de quien hace la llamada, y el bucle es lo único que está entre los dos.

## Enseñado en

[La página de states interrumpidos de A2A 101](../../../manuals/a2a-101/sections/4-2-input-required-and-auth-required.md) sigue esta review desde la pregunta hasta la respuesta, [la página de task state](../../../manuals/a2a-101/sections/3-4-task-and-task-state.md) y [la tabla de states](../../../manuals/a2a-101/sections/r-3-task-states.md) clasifican los nueve states, [la página de message](../../../manuals/a2a-101/sections/3-1-message.md) da las reglas de id, y [la lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) nombra la pérdida de contexto como una de las cinco formas en que un loop de agent se rompe.