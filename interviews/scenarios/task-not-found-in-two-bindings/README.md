---
id: task-not-found-in-two-bindings
title: One error, two status codes
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [a2a, errors, json-rpc, retries, idempotency]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: [a2a, agent-failure-modes]
related: []
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: una máquina, localhost, sin red
source:
  - manuals/a2a-101/capture/out/11-errors.http
  - manuals/a2a-101/capture/out/16-rest-binding.http
  - manuals/a2a-101/sections/5-5-errors.md
  - manuals/a2a-101/sections/5-1-json-rpc.md
  - manuals/a2a-101/sections/5-2-http-json.md
  - manuals/a2a-101/sections/r-4-errors.md
---

## Situación

Un planner delega test runs a un agent `test-runner` remoto. Su capa de transporte fue escrita para un servicio REST simple. Una respuesta 2xx es un éxito. Un 404 significa que el record no es visible aún, así que el client espera y pregunta de nuevo. Un 5xx recibe un reintento con backoff. El planner primero habló con el agent a través de su interfaz JSON-RPC. La noche pasada miró un task id que el agent había purgado, registró la búsqueda como un éxito, y luego crashed en un resultado vacío.

Un compañero movió el planner a la interfaz HTTP+JSON del agent esta mañana, "para que recibamos status codes reales". La misma búsqueda ahora vuelve como un 404, y el planner ha preguntado de nuevo cada dos segundos por una hora. Te piden que hagas que el client se pare en el momento correcto en ambos bindings, sin un caso especial para cada error.

## Evidencia

- [un GetTask para un id desconocido sobre JSON-RPC, status y code](evidence/jsonrpc-lookup.txt)
- [el detail dentro de data del mismo error JSON-RPC](evidence/jsonrpc-reason.txt)
- [la misma búsqueda sobre HTTP+JSON, status y head del body](evidence/rest-lookup.txt)
- [el detail dentro del error HTTP+JSON](evidence/rest-reason.txt)
- [cada error A2A con su code en cada binding](evidence/error-table.txt)
- [qué errores puede reintentar un client](evidence/retry-rules.txt)

## Preguntas

1. En la respuesta JSON-RPC, ¿dónde está el hecho de que la búsqueda falló, y qué te dice el status HTTP?
2. ¿Qué campo es idéntico en ambas respuestas, y qué campos difieren?
3. ¿Cuántos de los nueve errores A2A comparten un status HTTP, y qué le hace eso a una política que keyea solo en el status?
4. ¿Qué errores puede reintentar un client, y qué debe hacer con un task que no se encuentra?
5. El planner también reintenta un SendMessage después de un tiempo de espera. ¿Qué debe mantener igual, y por qué?

## Recorrido

1. **Lee la respuesta JSON-RPC.** La línea de status dice `200 OK`, y el cuerpo no tiene `result`. En su lugar se sienta un miembro `error` con el code -32001 y el mensaje `Task not found`. En este binding cada respuesta es un 200, así que el status no carga información. El client debe abrir el cuerpo y probar por `error` antes de leer `result`.
2. **Lee el detail en `data`.** Es una lista con un objeto. Su `reason` es `TASK_NOT_FOUND`, su `domain` es `a2a-protocol.org`, y su `metadata` repite el task id. El reason es el nombre del error sin su sufijo. Este es el campo en el que un client puede decidir.
3. **Lee la respuesta HTTP+JSON.** La línea de status dice `404 Not Found`. El cuerpo es un objeto Status con `code` 404, `status` `NOT_FOUND`, el mismo mensaje, y `details` donde JSON-RPC tenía `data`. Dentro de los details se sienta el mismo objeto detail con el mismo reason. El envelope cambió, y el error no.
4. **Lee la tabla.** Siete de los nueve errores A2A mapean a HTTP 400, y `InvalidParamsError` mapea a 400 también. Los tres errores de parse y request de JSON-RPC no tienen status HTTP en absoluto. Una regla keyeada al status no puede distinguir un task que no se puede cancelar de una solicitud con un campo malo. Solo `TaskNotFoundError` mapea a 404, así que una política REST que espera en 404 espera en el único error que nunca se aclara.
5. **Aplica las reglas de retry.** `-32603`, HTTP 500 o 503, o una conexión caída: reintenta con backoff y honra `Retry-After`. HTTP 401: consigue una credential fresca. `-32600`, `-32602`, `-32005` y `-32009`: arregla la solicitud. `-32001`: para, porque el id está mal, purgado, u escondido de este caller. `-32002`, o `-32004` en un task terminal: arranca un task nuevo. `-32003` o `-32007`: lee la card de nuevo. Un servidor no debe revelar un task que quien hace la llamada no puede ver, así que not found también puede significar "no es tuyo".
6. **Comprueba el otro retry.** Un SendMessage que hizo timeout puede haber creado un task. La detección de duplicados por `messageId` es opcional, así que un reenvío con un id fresco puede arrancar un segundo task. El planner reenvía los mismos bytes con el mismo `messageId`, y el servidor recibe su una oportunidad de reconocer el duplicado.

## Resolución

El client decodificó el transporte y nunca el protocolo. El fix es un lector de errores para ambos bindings. Lee el status HTTP, luego el miembro `error` o el cuerpo Status, luego el `reason` del primer detail. Clasifica por reason en retry, re-autenticación, arregla la solicitud, o para. En `TASK_NOT_FOUND` el planner se para después de una respuesta, en cualquiera de los dos bindings, que es lo que muestra el capture: una solicitud y una respuesta para el id desconocido sobre JSON-RPC, y una solicitud y una respuesta sobre HTTP+JSON. Un send reintentado mantiene su `messageId`. La hora de búsquedas repetidas no vuelve, porque la decisión ya no depende de un status code que un binding ni siquiera usa.

## Desvíos

- "Mueve cada client a HTTP+JSON, luego los status codes son reales." Siete de los nueve errores A2A llegan como 400 ahí, junto con parámetros inválidos. El status aún no nombra el error.
- "Matchea por el texto del mensaje." El mensaje es para una persona. La implementación de referencia responde los mismos casos con otras palabras y otros nombres de campo, así que un match de texto se rompe en el próximo servidor.
- "Trata 404 como eventual consistency y sigue pollneando." La especificación le dice a un servidor que responda not found para un id purgado y para un task que quien hace la llamada no puede ver. Ninguna llamada posterior cambia esa respuesta.
- "Reenvía con un messageId fresco por seguridad." La detección de duplicados es opcional, y un id fresco remueve la única pista que el servidor tiene. El suite puede correr dos veces.

## Generaliza

Un protocolo cargado sobre HTTP tiene dos capas de status. El status del transporte dice si los bytes llegaron. El error propio del protocolo dice qué pasó con la solicitud, y en algunos bindings se esconde detrás de un 200. Decide en el discriminador del protocolo, mantén el conjunto de errores retryables pequeño y explícito, y dale a cada retry una idempotency key que el servidor pueda ver.

## Enseñado en

[La página de errores de A2A 101](../../../manuals/a2a-101/sections/5-5-errors.md) lee estas dos respuestas y da las reglas de retry, [la tabla de errores](../../../manuals/a2a-101/sections/r-4-errors.md) mapea cada error en los tres bindings, y [la lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) nombra la cascada que sigue a un client que no puede distinguir fallo de éxito.