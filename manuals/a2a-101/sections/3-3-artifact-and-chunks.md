# Artifact y chunks

> Una tarea devuelve sus resultados como artifacts, y un artifact largo llega como chunks que unes por `artifactId` hasta que `lastChunk` marca el final.

`test-runner` escribe un log mientras corre la suite. Tu planner quiere mostrar ese log a medida que crece, y guardar el veredicto cuando termina la ejecución. En un stream, el log llega como cinco chunks de un artifact llamado `test-log.txt`. Un segundo artifact, `summary.json`, llega en una pieza y guarda los conteos sobre los que actúa el planner.

Al terminar esta sección puedes reconstruir un artifact en chunks, nombrar lo que deja abierto la especificación y saber qué copia confiar.

## Los resultados son artifacts

**Artifact:** una salida que el agente produce como resultado de una tarea, hecha de parts. Puede ser un documento, una imagen o datos estructurados {{spec §2.2}}. Dos campos son REQUIRED: `artifactId`, que debe ser único dentro de la tarea, y `parts`, que debe contener al menos un part {{proto Artifact}}. Los campos opcionales son `name`, `description`, `metadata` y `extensions`.

Los resultados van en artifacts y la conversación va en mensajes. Es una de [las reglas centrales](#s-what-a2a-standardizes): un mensaje no debería llevar la salida de una tarea {{spec §3.7}}.

## Chunks en el stream

En un stream, los artifacts viajan dentro de eventos `artifactUpdate`. Cada `TaskArtifactUpdateEvent` lleva `taskId`, `contextId` y `artifact`, todos REQUIRED, y dos flags opcionales {{proto TaskArtifactUpdateEvent}}. Cuando `append` es true, el contenido pertenece al final del artifact con el mismo id que vino antes. Cuando `lastChunk` es true, el evento lleva el último chunk del artifact {{proto TaskArtifactUpdateEvent}}.

```listing
title: cuatro de los seis frames de artifact
source: capture/out/05-streaming.http
lang: sse
note: Frames 3, 4, 7 y 8 del stream. Cada frame pierde su envelope JSON-RPC, taskId y contextId. Los frames 5 y 6 están recortados enteros, y también la lista de fallos de summary.json.
---
data: {…"artifactUpdate": {…"artifact": {"artifactId": "test-log", "name": "test-log.txt", "parts": [{"text": "collected 12 items\n"}]}}}}

data: {…"artifactUpdate": {…"artifact": {"artifactId": "test-log", "parts": [{"text": "tests/test_charges.py ........  [ 66%]\n"}]}, "append": true}}}

…

data: {…"artifactUpdate": {…"artifact": {"artifactId": "test-log", "parts": [{"text": "1 failed, 11 passed in 4.21s\n"}]}, "append": true, "lastChunk": true}}}

data: {…"artifactUpdate": {…"artifact": {"artifactId": "summary", "name": "summary.json", "parts": [{"data": {"passed": 11, "failed": 1, …}, "mediaType": "application/json"}]}, "lastChunk": true}}}
```

[La figura](#fig-artifact-chunks) alinea los nueve frames de la ejecución con lo que cada frame de artifact le hizo a la tarea almacenada.

```figure
id: fig-artifact-chunks
kind: structure
title: cinco chunks se convierten en un artifact almacenado
claim: Los cinco chunks de `test-log.txt` se convierten en cinco parts de un artifact almacenado en orden de frames, y `lastChunk` termina ese artifact mientras el stream continúa.
caption: Arriba, los nueve frames de la captura de streaming en el reloj del kit. Los frames 1, 2 y 9 se sitúan en sus timestamps, y los frames 3 a 8 quedan espaciados uniformemente entre medias. En medio, lo que llevan los frames 3 a 8 y qué le hace cada uno a la tarea almacenada. Abajo, el test-log.txt almacenado tal como lo devuelve GetTask en la captura de polling. Los parts 1 y 2 son las líneas de progreso de los dos archivos de prueba, dadas completas en la captura.
```

Un `lastChunk` cierra un artifact y nada más: dos frames lo siguen en este stream. Un evento de artifact no tiene campo timestamp. Así que el único orden entre chunks es el orden del stream, que todo binding debe conservar {{spec §3.5.2}}.

## Unir los chunks

El kit y el SDK de referencia reconstruyen un artifact del mismo modo. Encuentran el artifact almacenado con el mismo `artifactId` y, si `append` es true, añaden los parts nuevos a sus `parts`. Si `append` está ausente, reemplazan el artifact completo, o lo añaden cuando el id es nuevo ([el código del servidor del kit](manuals/a2a-101/capture/a2a_ref.py) {{sdk src/a2a/server/tasks/task_manager.py}}). Las cinco líneas del log quedan como cinco parts `text`, así que une sus textos en orden para obtener el archivo.

La especificación no dice qué significa `append` para un id que el servidor nunca ha visto, y las implementaciones discrepan:

| Implementación | `append: true` con un `artifactId` desconocido | Lee `lastChunk` |
|---|---|---|
| a2a-python | lanza `InvalidAgentResponseError` {{sdk src/a2a/server/tasks/task_manager.py}} | no |
| a2a-go | un error, y la tarea termina en `TASK_STATE_FAILED` sin causa {{sdk-go a2aevent/event.go at v2.6.0}} | no |
| a2a-java | descarta el chunk, registra un warning y deja la tarea sin cambios {{sdk-java sdk/spec/util/Utils.java at v1.4.0.Final}} | no |
| a2a-js | almacena el chunk como un artifact nuevo {{sdk-js src/server/result_manager.ts at v1.3.0}} | no |
| a2a-dotnet | almacena el chunk como un artifact nuevo {{sdk-dotnet src/A2A/Server/TaskProjection.cs at v1.0.0-preview2}} | no |
| a2a-rs | devuelve `InvalidAgentResponseError`, y la tarea conserva su último estado {{sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1}} | no |
| el kit | inicia un artifact nuevo ([notas del kit](manuals/a2a-101/capture/README.md)) | no |

Así que el mismo chunk puede hacer fallar la tarea, desaparecer o convertirse en un artifact nuevo. Envía el primer chunk de cada artifact sin `append`. La especificación también calla sobre si el metadata posterior se combina o reemplaza.

No tomes nombres de campos de la guía de migración ([conflictos D9 y D10](#s-ref-sources)). Envuelve el evento como `taskArtifactUpdate` y le da un campo `index` {{docs whats-new-v1}}. El proto nombra el wrapper `artifactUpdate` {{proto StreamResponse}}, y su evento no tiene campo `index` {{proto TaskArtifactUpdateEvent}}. [PR #2056](https://github.com/a2aproject/A2A/pull/2056) arregló los nombres del wrapper en main y dejó la afirmación del `index`. Aún ninguna versión publicada lleva ese arreglo.

## Confiar en la copia almacenada

`GetTask` devuelve `test-log.txt` con los cinco parts, como muestra la parte inferior de [la figura](#fig-artifact-chunks), y un `SendMessage` bloqueante devuelve los mismos artifacts combinados {{spec §3.2.2}}.

Tras una conexión caída, los chunks perdidos nunca se reenvían. `SubscribeToTask` empieza en cambio con un snapshot de `Task` que ya los contiene {{spec §3.1.6}}. Reemplaza tu copia de cada artifact por la del snapshot antes de aplicar chunks nuevos, como muestra [SendStreamingMessage y SubscribeToTask](#s-streaming-and-subscribe-to-task).

Un artifact también puede terminar sin último chunk: la ejecución cancelada en `10-cancel.http` almacena dos parts de un log, y `lastChunk` nunca llega. Un `Artifact` almacenado no tiene ningún campo que diga que está completo, así que juzga por el estado de la tarea.

```takeaways
- Devuelve resultados como artifacts con valores `artifactId` estables, y deja los mensajes de status para las personas.
- Reconstruye por `artifactId`: reemplaza en un chunk sin `append`, y añade parts en un chunk con él.
- Envía el primer chunk de un artifact sin `append`, porque los servidores discrepan sobre un id desconocido.
- Tras una reconexión, toma cada artifact del snapshot de `Task` antes de aplicar chunks nuevos.
```

Sources: spec §2.2, §3.1.6, §3.2.2, §3.5.2, §3.7 (research/sources/specification.md); proto Artifact, TaskArtifactUpdateEvent, StreamResponse (research/sources/a2a.proto); docs docs/whats-new-v1.md at v1.0.1; sdk src/a2a/server/tasks/task_manager.py at a2a-python 1.2.2; sdk-go a2aevent/event.go and internal/taskupdate/manager.go at v2.6.0; sdk-java spec/src/main/java/org/a2aproject/sdk/spec/util/Utils.java at v1.4.0.Final; sdk-js src/server/result_manager.ts at v1.3.0; sdk-dotnet src/A2A/Server/TaskProjection.cs at v1.0.0-preview2; sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1; capture/out/04-polling.http, 05-streaming.http, 05-streaming.events.json, 10-cancel.http, 14-resubscribe.http, 14-resubscribe.events.json; capture/a2a_ref.py, capture/planner.py, capture/README.md