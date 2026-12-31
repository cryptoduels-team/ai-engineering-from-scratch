---
id: dropped-stream-resent-the-message
title: A dropped stream ran the suite twice
card: scenarios
kind: incident
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [a2a, streaming, sse, subscribe, idempotency, reconnect]
minutes: 25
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
  - manuals/a2a-101/capture/out/14-resubscribe.http
  - manuals/a2a-101/capture/out/14-resubscribe.events.json
  - manuals/a2a-101/capture/out/05-streaming.http
  - manuals/a2a-101/sections/4-5-streaming-and-subscribe-to-task.md
  - manuals/a2a-101/sections/3-1-message.md
---

## Situación

Un planner observa un suite de test largo a través de un flujo del agent `test-runner`. Un load balancer está entre ellos y cierra conexiones que permanecen abiertas mucho tiempo. El controlador de stream del planner vino de un client REST, y tiene una regla para una conexión que se cae antes del frame final: envía la solicitud de nuevo. Ayer el suite de `payments-api` corrió dos veces por cada drop. La factura de CI se duplicó, y un test flaky que pasó en la primera ejecución falló en la segunda y bloqueó un release.

Un compañero parcheó el controlador para llamar `SubscribeToTask` después de un drop y reintentar esa llamada en cualquier error. La próxima vez la tarea ya había terminado cuando el controlador se reconectó, la llamada devolvió un error, y el controlador registró "this server does not support subscriptions" y apagó el streaming para el agent. Tienes el capture de la misma secuencia: un flujo que el client cierra después de cuatro frames, la llamada que lo retoma, y una tercera llamada después del final.

## Evidencia

- [el primer stream, cuatro frames, luego el client cierra la conexión](evidence/first-stream.txt)
- [el request que retoma el stream](evidence/subscribe-request.txt)
- [el segundo stream, seis frames hasta el final](evidence/resumed-stream.txt)
- [el artifact dentro del primer frame del segundo stream](evidence/snapshot-artifacts.txt)
- [un tercer SubscribeToTask después de que la tarea completó, status y code](evidence/subscribe-after-completion.txt)
- [el detalle dentro de ese error](evidence/subscribe-after-completion-reason.txt)
- [lo que hace un messageId repetido en cada implementación](evidence/message-id-rule.txt)

## Preguntas

1. Después de que el primer stream se cierra en el frame cuatro, ¿qué le ha pasado a la tarea, y qué pasa con los eventos que el agent emite después?
2. ¿Qué diferencia a los dos solicitudes, y por qué uno de ellos crea trabajo mientras el otro no?
3. ¿Qué contiene el primer frame del segundo stream, y cómo lo fusiona un client con lo que ya tiene?
4. La tercera llamada devuelve un error. ¿Qué significa, y cuál es la siguiente llamada?
5. ¿Un messageId repetido protege al planner aquí? ¿Por sí o por no?

## Recorrido

1. **Lee el primer stream.** Llegan cuatro frames: un `task` en `TASK_STATE_SUBMITTED`, un `statusUpdate` a `TASK_STATE_WORKING`, un `artifactUpdate` que abre `test-log.txt` con el primer archivo de test, y un `artifactUpdate` que añade el segundo archivo. Luego la nota del kit dice que el client cerró la conexión. Ningún frame llevaba un estado terminal, así que la tarea está viva. El lifecycle de una tarea no depende de ningún stream en particular. El agent sigue y añade dos archivos más a su artifact almacenado, y esos eventos no tienen ninguna conexión abierta por la que viajar.
2. **Lee la segunda solicitud.** El método es `SubscribeToTask`, y los params contienen solo el task id. No hay mensaje ni `messageId`. Esta llamada abre una vista sobre trabajo que existe y no crea nada. El controlador viejo del planner enviaba un `SendStreamingMessage` nuevo en vez de eso, y un mensaje sin `taskId` inicia una tarea nueva cada vez.
3. **Lee el segundo stream.** El frame 1 es un objeto `task` completo, aún en `TASK_STATE_WORKING`. Su artifact `test-log` ya contiene cuatro partes, `test_suite_01` a `test_suite_04`, lo que incluye los dos archivos que el primer stream nunca llevó. Los frames 2 a 5 añaden `test_suite_05` a `test_suite_08`, y el último configura `lastChunk`. El frame 6 es un `statusUpdate` a `TASK_STATE_COMPLETED` con `96 passed`. Nada se replaya, y el protocolo no tiene cursor. El client reemplaza su log parcial con el artifact del snapshot y luego añade los frames que siguen.
4. **Lee la tercera llamada.** La respuesta tiene `Content-Type: application/json`, no un event stream. Es un `error` con code -32004 y la razón `UNSUPPORTED_OPERATION`, y los metadata nombran el estado `TASK_STATE_COMPLETED`. Este es el caso de tarea terminal de ese code, no una característica faltante. El client deja de reconectar y lee la tarea final con `GetTask`.
5. **Revisa la regla del id.** Un reintento de un send cuya respuesta nunca llegó puede reusar el mismo `messageId`. Ninguna implementación rechaza un id repetido, y sin un `taskId` cada copia crea otra tarea. Así que el id protege al planner solo contra un send que puede que no haya llegado. Aquí la tarea existe, el client tiene su id, y la llamada correcta es un subscribe, no un send.

## Resolución

La regla de reconexión causó la ejecución doble. Un `SendStreamingMessage` es un comando más una vista, y reenviar el comando repite el trabajo. El fix tiene cuatro partes. Una conexión cerrada termina la lectura y nada más. Si el último frame no era un estado terminal, el controlador llama `SubscribeToTask` con el task id. Reconstruye su copia desde el snapshot `task` en el primer frame y añade lo que sigue. En -32004 deja de reconectar y llama `GetTask`. El capture es la prueba: un task id corre a través de ambos streams, el flujo reanudado entrega los cuatro archivos faltantes y el `96 passed` final, y el agent corrió el suite una vez.

## Desvíos

- "En un drop, envía el request de nuevo." El request lleva un mensaje, y un mensaje sin task id inicia una tarea nueva. El suite corre de nuevo.
- "Reenvía con el mismo messageId, y el servidor tirará el duplicado." La detección de duplicados es opcional, ninguna implementación rechaza un id repetido, y cada copia sin task id hace una tarea nueva.
- "La conexión se cerró, así que la tarea terminó." Solo un estado terminal en un frame termina una tarea. El kit también cierra en una solicitud de entrada, y los servidores difieren en cuándo cierran. Llama `GetTask` después de cualquier cierre.
- "-32004 significa que este servidor no tiene SubscribeToTask." Los metadata nombran el estado completed. El resultado está a un `GetTask` de distancia.
- "Añade los frames nuevos al log parcial viejo." Dos archivos fueron escritos mientras ninguna conexión estaba abierta. El snapshot los contiene, así que reemplaza la copia primero y añade después.

## Generaliza

Mantén el trabajo y la vista del trabajo separados. Un comando que crea trabajo debe salir una vez, y una reconexión debe abrir una vista por el id del trabajo, nunca repetir el comando. Reanuda desde un snapshot que el servidor posee, y deja que un estado terminal en los datos, no el final de una conexión, te diga que el trabajo está hecho.

## Enseñado en

La [página de streaming de A2A 101](../../../manuals/a2a-101/sections/4-5-streaming-and-subscribe-to-task.md) sigue este drop y el subscribe que lo recupera, la [página de message](../../../manuals/a2a-101/sections/3-1-message.md) explica qué hace cada implementación con un `messageId` repetido, y la [lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) lista el paso repetido entre las formas en que un loop de agent se va de control.