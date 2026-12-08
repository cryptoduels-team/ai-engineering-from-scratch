# Una tarea, petición a petición

> Una ejecución con stream de test-runner muestra cada pieza del protocolo en orden, desde la lectura de la card hasta el momento en que el servidor cierra el stream.

Tu planner quiere que se ejecuten las unit tests de `payments-api` en el commit `9f3c2e1`, y quiere ver crecer el log mientras corren. Ya tiene la card de `test-runner`, cuyas capabilities incluyen `"streaming": true`, así que envía la petición con `SendStreamingMessage`.

Esta sección sigue esa ejecución frame por frame, desde [la captura de streaming](manuals/a2a-101/capture/out/05-streaming.http), y [la figura](#fig-one-streamed-task) la muestra. Al terminar esta sección puedes leer cualquier stream de tarea y decir qué cambió cada frame en la tarea almacenada.

```figure
id: fig-one-streamed-task
kind: sequence
title: una tarea con stream, desde la lectura de la card hasta el cierre
claim: Una tarea con stream abre con la tarea misma, reporta su trabajo como frames de status y de artifact, y termina cuando el servidor cierra el stream después del status terminal.
caption: Lee de arriba abajo. Las filas sin número van antes del stream, y cada fila numerada es un data frame, numerado como en la captura de streaming. Los timestamps de la derecha provienen del reloj del kit, y el id de tarea se acorta a 8 caracteres.
```

## Antes del primer frame

Salvo que la card ponga `capabilities.streaming` en `true`, el agente debe rechazar `SendStreamingMessage` con `UnsupportedOperationError` {{spec §3.3.4}}, como explica [descubrimiento](#s-discovery-and-supported-interfaces). La petición en sí es corta:

```listing
title: la petición que abre el stream
source: capture/out/05-streaming.http
lang: http
note: Las primeras líneas del envelope JSON-RPC y sus corchetes de cierre están recortados.
---
POST /a2a/jsonrpc HTTP/1.1
Host: localhost:41241
Content-Type: application/json
A2A-Version: 1.0
Accept: text/event-stream
…
  "method": "SendStreamingMessage",
  "params": {
    "message": {
      "messageId": "5bc8fbbc-bde5-4099-8164-d8399f767c45",
      "role": "ROLE_USER",
      "parts": [
        {
          "text": "Run the unit tests for payments-api at commit 9f3c2e1"
        }
      ]
…
```

El cliente generó el `messageId` él mismo, y no envió ni `taskId` ni `contextId`, así que el agente crea ambos. La cabecera de la respuesta es `HTTP/1.1 200 OK` con `Content-Type: text/event-stream`. Cada evento posterior es una línea `data:` que guarda una respuesta JSON-RPC completa, con el `id` de la petición, `1` {{spec §9.4.2}}.

## Frame 1: aparece la tarea

Un stream de tarea tiene una apertura fija: el stream debe comenzar con el objeto `Task` {{spec §3.1.2}}. Este ya está en `TASK_STATE_SUBMITTED`:

```listing
title: frame 1, la tarea nueva
source: capture/out/05-streaming.events.json
lang: json
note: El envelope JSON-RPC, los parts del mensaje y los corchetes de cierre están recortados.
---
"task": {
  "id": "728ba084-97eb-422b-b94b-b0fe9153ce2c",
  "contextId": "c026046c-6890-4830-9618-8fffa35cb080",
  "status": {
    "state": "TASK_STATE_SUBMITTED",
    "timestamp": "2026-10-06T09:00:01.750Z"
  },
  "history": [
    {
      "messageId": "5bc8fbbc-bde5-4099-8164-d8399f767c45",
      "contextId": "c026046c-6890-4830-9618-8fffa35cb080",
      "taskId": "728ba084-97eb-422b-b94b-b0fe9153ce2c",
      "role": "ROLE_USER",
      …
```

El servidor generó la tarea `728ba084` y el contexto `c026046c`, y escribió ambos ids en su copia del mensaje del planner. De aquí en adelante, el planner empareja cada frame con esos dos ids. El kit llena el `timestamp` opcional de este primer status {{proto TaskStatus}}, y el SDK lo omite, como lista [el README del kit](manuals/a2a-101/capture/README.md).

## Frame 2: empieza el trabajo

El frame 2 es un `statusUpdate` que mueve la tarea a `TASK_STATE_WORKING`, con el mensaje de estado "Checking out 9f3c2e1 and starting the suite". Cada evento de status nombra su tarea y su contexto, porque `taskId`, `contextId` y `status` son todos REQUIRED {{proto TaskStatusUpdateEvent}}.

## Frames 3 a 8: los resultados llegan por piezas

Los seis frames siguientes son eventos `artifactUpdate`, un tipo sin campo timestamp {{proto TaskArtifactUpdateEvent}}. Los frames 3 a 7 construyen un artifact, `test-log`, una línea del log a la vez:

- El frame 3 lleva el `artifactId` `test-log`, el `name` `test-log.txt` y el primer part. No tiene `append`, así que inicia el artifact.
- Los frames 4, 5 y 6 repiten el `artifactId`, omiten el `name` y ponen `append: true`.
- El frame 7 pone `append: true` y `lastChunk: true`, así que el log queda completo.
- El frame 8 inicia un segundo artifact, `summary`, en un solo chunk: un part de datos con el media type `application/json`, y `lastChunk: true`.

Un `lastChunk` cierra un artifact y nada más: el frame 8 lleva el suyo mientras la tarea sigue corriendo. [Artifact y chunks](#s-artifact-and-chunks) muestra cómo une un cliente los chunks, y qué deja abierto la especificación.

## Frame 9 y el cierre

El frame 9 es el último `statusUpdate`. Mueve la tarea a `TASK_STATE_COMPLETED` a las `09:00:02.250Z`, con el mensaje de estado "1 failed, 11 passed". La tarea se completó aunque una prueba falló, porque el fallo es parte del resultado.

Luego el servidor cierra la conexión, y ningún frame lo anuncia, porque la versión 1.0 eliminó el flag `final` {{docs whats-new-v1}}. La regla es que el stream debe cerrarse cuando la tarea alcanza un estado terminal {{spec §3.1.2}}. En un estado interrumpido, la especificación se contradice sobre si un stream se cierra ([conflicto D3](#s-ref-sources)). [Estados interrumpidos](#s-input-required-and-auth-required) fija cuándo se cierra un stream, y su [figura](#fig-auth-required) sigue un stream que se mantiene abierto.

## La tarea después del stream

Después del cierre, la tarea permanece en el almacén, y un cliente la vuelve a leer con `GetTask`. Esa operación lee el estado final de una tarea tras una notificación push o tras haber terminado un stream {{spec §3.1.3}}. [GetTask y ListTasks](#s-get-task-and-list-tasks) cubre lo que devuelve.

```takeaways
- Toma el id de tarea y el id de contexto del primer frame, y empareja con ellos cada frame posterior.
- Trata `lastChunk` como el fin de un artifact, nunca como el fin de la tarea.
- Después de que el stream se cierra, confirma el estado de la tarea con `GetTask`.
```

Sources: spec §3.1.2, §3.1.3, §3.3.4, §9.4.2 (research/sources/specification.md); proto TaskStatus, TaskStatusUpdateEvent, TaskArtifactUpdateEvent (research/sources/a2a.proto); docs whats-new-v1 (research/sources/docs.md); capture/README.md, capture/a2a_ref.py; capture/out/01-agent-cards.http, 05-streaming.http, 05-streaming.events.json