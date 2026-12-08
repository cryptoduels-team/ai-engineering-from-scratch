---
id: a2a-rejected-task-loop
title: The poll loop that never ends and the deploy that should not
card: protocols
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, coding]
tags: [a2a, task-state, terminal-state, artifacts, polling]
minutes: 8
lessons: []
manuals: [a2a-101#s-cancel-task-and-terminal-states, a2a-101#s-task-and-task-state]
practice: []
cheatsheet: [a2a]
related: [protocols/a2a-card-before-the-call]
updated: 2026-11-03
---

Un planner hace poll de un agente remoto con `GetTask` hasta que un task esté done. Para cuando el state es completed, failed o canceled. Contra un agente de deploy, el loop nunca retorna. Contra un test runner, el planner deployea un build cuyo test suite tenía una falla. Explica ambos bugs.

## Respuesta corta

El loop conoce tres terminal states, y hay cuatro. El agente de deploy rechazó el task, y un task en `TASK_STATE_REJECTED` nunca cambia de nuevo, así que el loop gira por siempre. El test runner terminó el trabajo que se le pidió, así que su task es `TASK_STATE_COMPLETED` incluso con un test fallido, porque el veredicto es un resultado y los resultados viajan en artifacts.

## Respuesta completa

### Nueve estados, dos conjuntos que el cliente debe hardcodear

| Clase | Estados |
|---|---|
| active | `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING` |
| interrupted | `TASK_STATE_INPUT_REQUIRED`, `TASK_STATE_AUTH_REQUIRED` |
| terminal | `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED` |

`TASK_STATE_UNSPECIFIED` es el valor cero del proto. Trátalo, y cualquier nombre desconocido, como un error. El proto marca cuatro estados terminal y dos interrumpidos, y no da ninguna tabla de transición, así que acepta cualquier transición fuera de un estado que no sea terminal. Un agente de deploy puede rechazar directo desde submitted.

### Bug uno: el final olvidado

Rejected significa que el agente decidió no hacer el task. En el run grabado el status message leía "Production deploys are outside this agent's policy. Use the release train." La misma request recibe la misma negativa, así que el planner debería parar y seguir el mensaje, no reintentar.

### Bug dos: un estado no es un veredicto

Completed significa que el task terminó con éxito, y el trabajo era correr el suite. En el run bloqueante grabado el status message decía "1 failed, 11 passed", y el artifact `summary.json` llevaba `"passed": 11` y `"failed": 1`. Un planner lee el conteo `failed` en esa parte de datos antes de deployar. Un mensaje no debería llevar la salida de un task.

### Qué aún responde un task terminado

| Llamada sobre un task terminal | Respuesta |
|---|---|
| `GetTask` | el task final, mientras el servidor lo conserve |
| `SendMessage` con su `taskId` | `UnsupportedOperationError`, `-32004` |
| `SubscribeToTask` | `UnsupportedOperationError`, `-32004` |
| `CancelTask` | `TaskNotCancelableError`, `-32002` |

Para continuar, arranca un nuevo task en el mismo `contextId` y nombra el task terminado en `referenceTaskIds`.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué otros estados debe manejar el loop, y cómo? Esperado: los dos estados interrumpidos; responde `TASK_STATE_INPUT_REQUIRED` con un mensaje sobre el mismo task, y rutea `TASK_STATE_AUTH_REQUIRED` a un aprobador fuera de A2A mientras suscribes o haces poll.
- **Nivel 3:** Llamas `CancelTask` y recibes `-32002`. ¿Qué sigue? Esperado: llama `GetTask`; canceled significa que un cancel anterior funcionó, otro terminal state significa que el task terminó primero, y un estado running significa que el servidor no puede detenerlo.
- **Nivel 3:** El proceso del agente crash-eó a mitad del task y tu send bloqueante devolvió un error. ¿Está el task failed? Esperado: trata el resultado como desconocido; el SDK de referencia almacena el task como failed, pero el cliente solo vio un error, así que lee el task de vuelta.
- **Nivel 4:** ¿Cómo continúas una revisión completada con un diff cambiado? Esperado: un nuevo task con el mismo `contextId`, sin `taskId`, y el task viejo en `referenceTaskIds`; un task terminal no recibe más mensajes.

## Respuestas incorrectas

- "Compara el state con el string en minúsculas `completed`." La versión actual envía nombres de enum como `TASK_STATE_COMPLETED`, y un nombre desconocido debe ser un error, no una espera.
- "Un task completed significa que los tests pasaron." Completed significa que el agente terminó el trabajo que se le pidió. El veredicto está en el artifact.
- "Envía otro mensaje al task rechazado y pregunta de nuevo." Un task terminal rechaza mensajes. Arranca un nuevo task en el mismo contexto.

## Enseñado en

La [sección de terminal states](../../../manuals/a2a-101/sections/4-4-cancel-task-and-terminal-states.md) muestra los cuatro finales desde los runs grabados, y la [sección de task state](../../../manuals/a2a-101/sections/3-4-task-and-task-state.md) clasifica los nueve valores.