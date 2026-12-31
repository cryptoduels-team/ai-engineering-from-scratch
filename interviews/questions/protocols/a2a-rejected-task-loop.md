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

Un planificador consulta con `GetTask` a un agente remoto hasta que el task queda terminado. Se detiene cuando el estado es `completed`, `failed` o `canceled`. Contra un agente de despliegue, el bucle nunca termina. Contra un ejecutor de pruebas, el planificador despliega una compilación cuya batería de pruebas tenía un fallo. Explica ambos errores.

## Respuesta corta

El bucle conoce tres estados terminales, y hay cuatro. El agente de despliegue rechazó el task, y un task en `TASK_STATE_REJECTED` ya no cambia nunca, así que el bucle gira para siempre. El ejecutor de pruebas terminó el trabajo que se le pidió, así que su task es `TASK_STATE_COMPLETED` incluso con una prueba fallida, porque el veredicto es un resultado y los resultados viajan en los artefactos.

## Respuesta completa

### Nueve estados, dos conjuntos que el cliente debe fijar en el código

| Clase | Estados |
|---|---|
| activo | `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING` |
| interrumpido | `TASK_STATE_INPUT_REQUIRED`, `TASK_STATE_AUTH_REQUIRED` |
| terminal | `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED` |

`TASK_STATE_UNSPECIFIED` es el valor cero del proto. Trátalo, igual que cualquier nombre desconocido, como un error. El proto marca cuatro estados terminales y dos interrumpidos, y no da ninguna tabla de transición, así que acepta cualquier transición que salga de un estado no terminal. Un agente de despliegue puede rechazar directamente desde `submitted`.

### Bug uno: el final olvidado

Rejected significa que el agente decidió no hacer el task. En la ejecución grabada el mensaje de estado decía "Production deploys are outside this agent's policy. Use the release train." La misma solicitud recibe la misma negativa, así que el planificador debería detenerse y seguir el mensaje, no reintentar.

### Bug dos: un estado no es un veredicto

Completed significa que el task terminó con éxito, y el trabajo era ejecutar la batería de pruebas. En la ejecución bloqueante grabada el mensaje de estado decía "1 failed, 11 passed", y el artefacto `summary.json` llevaba `"passed": 11` y `"failed": 1`. Un planificador lee el conteo `failed` en esa parte de datos antes de desplegar. Un mensaje no debería llevar la salida de un task.

### Qué aún responde un task terminado

| Llamada sobre un task terminal | Respuesta |
|---|---|
| `GetTask` | el task final, mientras el servidor lo conserve |
| `SendMessage` con su `taskId` | `UnsupportedOperationError`, `-32004` |
| `SubscribeToTask` | `UnsupportedOperationError`, `-32004` |
| `CancelTask` | `TaskNotCancelableError`, `-32002` |

Para continuar, inicia un nuevo task en el mismo `contextId` y nombra el task terminado en `referenceTaskIds`.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué otros estados debe manejar el bucle, y cómo? Esperado: los dos estados interrumpidos; responde `TASK_STATE_INPUT_REQUIRED` con un mensaje sobre el mismo task, y deriva `TASK_STATE_AUTH_REQUIRED` a una persona que aprueba fuera de A2A mientras te suscribes o consultas.
- **Nivel 3:** Llamas `CancelTask` y recibes `-32002`. ¿Qué sigue? Esperado: llama `GetTask`; `canceled` significa que una cancelación anterior funcionó, otro estado terminal significa que el task terminó primero, y un estado en ejecución significa que el servidor no puede detenerlo.
- **Nivel 3:** El proceso del agente se cayó a mitad del task y tu envío bloqueante devolvió un error. ¿Está el task en `failed`? Esperado: trata el resultado como desconocido; el SDK de referencia almacena el task como `failed`, pero el cliente solo vio un error, así que vuelve a leer el task.
- **Nivel 4:** ¿Cómo continúas una revisión completada con un diff cambiado? Esperado: un nuevo task con el mismo `contextId`, sin `taskId`, y el task viejo en `referenceTaskIds`; un task terminal no recibe más mensajes.

## Respuestas incorrectas

- "Compara el estado con la cadena en minúsculas `completed`." La versión actual envía nombres de enum como `TASK_STATE_COMPLETED`, y un nombre desconocido debe ser un error, no una espera.
- "Un task completado significa que las pruebas pasaron." Completed significa que el agente terminó el trabajo que se le pidió. El veredicto está en el artefacto.
- "Envía otro mensaje al task rechazado y pregunta de nuevo." Un task terminal rechaza mensajes. Inicia un nuevo task en el mismo contexto.

## Enseñado en

La [sección de estados terminales](../../../manuals/a2a-101/sections/4-4-cancel-task-and-terminal-states.md) muestra los cuatro finales desde las ejecuciones grabadas, y la [sección del estado del task](../../../manuals/a2a-101/sections/3-4-task-and-task-state.md) clasifica los nueve valores.