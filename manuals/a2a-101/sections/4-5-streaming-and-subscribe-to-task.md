# SendStreamingMessage y SubscribeToTask

> Un stream es una vista en vivo de una tarea, así que una conexión caída te cuesta los frames enviados mientras estuviste ausente, nunca la tarea misma.

El planner le pide a `test-runner` que corra la suite completa de `payments-api` en el commit `9f3c2e1` y ve llegar el log por un stream. A los cuatro frames, el cliente cierra la conexión. La suite sigue corriendo, y el planner aún quiere el resto del log.

Al terminar esta sección puedes abrir un stream con cualquiera de las dos operaciones, saber cuándo terminó, y reanudarlo tras una caída.

## Qué lleva un stream

**Stream:** una respuesta HTTP de tipo `text/event-stream` cuyo cuerpo es una serie de Server-Sent Events {{spec §9.4.2}} {{spec §11.7}}. Cada evento lleva un `StreamResponse`, que guarda exactamente uno de `task`, `message`, `statusUpdate` o `artifactUpdate` {{proto StreamResponse}}.

Dos operaciones abren un stream: `SendStreamingMessage` envía un mensaje y vigila el trabajo que inicia, y `SubscribeToTask` vigila una tarea que ya existe {{spec §3.5.1}}.

```listing
title: el primer stream, cerrado por el cliente tras cuatro frames
source: capture/out/14-resubscribe.http
lang: sse
note: Cada frame está recortado dentro de su línea. La última línea es la nota propia del kit en la transcripción, escrita cuando el cliente suelta la conexión.
---
HTTP/1.1 200 OK
Content-Type: text/event-stream

data: {"jsonrpc": "2.0", "id": 1, "result": {"task": {… "state": "TASK_STATE_SUBMITTED", …

data: {"jsonrpc": "2.0", "id": 1, "result": {"statusUpdate": {… "state": "TASK_STATE_WORKING", …

data: {"jsonrpc": "2.0", "id": 1, "result": {"artifactUpdate": {… "name": "test-log.txt", …

data: {"jsonrpc": "2.0", "id": 1, "result": {"artifactUpdate": {… "append": true}}}

# the client closes the connection after 4 events
```

La guía de streaming llama a cada payload un objeto Response de JSON-RPC 2.0, usualmente un `SendStreamingMessageResponse` {{docs streaming-and-async}}, un tipo que el proto no define {{proto A2AService}} ([conflicto D33](#s-ref-sources)). La guía de migración nombra los miembros de actualización `taskStatusUpdate` y `taskArtifactUpdate` {{docs whats-new-v1}}, donde el proto y estos frames dicen `statusUpdate` y `artifactUpdate` ([conflicto D9](#s-ref-sources)). Haz match por los nombres del proto.

La especificación no define tipos `event:`, líneas `id:`, valor `retry:` ni keep-alive {{spec §11.7}}. El SDK de referencia envía comentarios keep-alive y marca un error tardío con `event: error` {{sdk src/a2a/server/routes/jsonrpc_dispatcher.py}}, así que salta los comentarios y revisa cada payload en busca de `error`.

## El orden y el cierre

Cada implementación debe entregar los eventos en el orden en que los creó {{spec §3.5.2}}, y debe enviar cada evento a cada stream abierto de la tarea {{spec §3.5.2}}. Ninguno de esos streams es dueño de la tarea:

```rule
label: el stream no es la tarea
source: spec §3.5.2
---
El ciclo de vida de una tarea no depende del ciclo de vida de ningún stream en particular.
```

La versión 1.0 no tiene marcador de fin, porque eliminó el booleano `final` de `TaskStatusUpdateEvent` {{docs whats-new-v1}}. Un stream de tarea debe cerrarse cuando la tarea alcanza un estado terminal {{spec §3.1.2}}, y igual un stream de `SubscribeToTask` {{spec §3.1.6}}. Tras un frame `message`, el stream se cierra al instante {{spec §3.1.2}}.

En estados interrumpidos, §11.7 y la guía de streaming cierran el stream, mientras que §7.6.1 pide a los agentes mantenerlo abierto para `TASK_STATE_AUTH_REQUIRED` {{spec §11.7}} {{docs streaming-and-async}} {{spec §7.6.1}} ([conflicto D3](#s-ref-sources)). [Estados interrumpidos](#s-input-required-and-auth-required) lista dónde cierra cada SDK, así que un cierre por sí solo solo significa que esa lectura terminó.

## Una conexión caída y SubscribeToTask

```figure
id: fig-stream-resubscribe
kind: sequence
title: un stream caído tras cuatro frames y retomado
claim: Un stream caído pierde los frames enviados mientras estuvo cerrado, y SubscribeToTask se reanuda con un snapshot de Task que ya guarda su contenido.
caption: Lee de arriba abajo. Los pasos 1 a 5 son el primer stream, y solo las escrituras que nadie vio se dibujan en el almacén de tareas. Los números de frame cuentan por stream. From capture/out/14-resubscribe.http, ids shortened to 8 characters.
```

Tras el frame 4 el agente añade los chunks 03 y 04 a `test-log.txt`, y ninguna conexión abierta lleva sus eventos `artifactUpdate`, como muestra [la figura](#fig-stream-resubscribe). Los eventos se perdieron, y la tarea almacenada guarda los dos chunks.

**SubscribeToTask:** la operación que abre un stream nuevo sobre una tarea existente, dado su `id` {{proto SubscribeToTaskRequest}}. Su primer frame es un snapshot: el primer evento del stream debe ser un objeto `Task` {{spec §3.1.6}}.

```listing
title: el primer frame tras SubscribeToTask, un snapshot completo de Task
source: capture/out/14-resubscribe.events.json
lang: json
note: El mensaje de status y el historial están recortados, y también los parts 02 y 03 del log.
---
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "task": {
      "id": "25239d4c-798b-4754-be06-d1f94d0645b1",
…
      "status": {
        "state": "TASK_STATE_WORKING",
…
      "artifacts": [
        {
          "artifactId": "test-log",
          "name": "test-log.txt",
          "parts": [
            {
              "text": "tests/test_suite_01.py ........\n"
…
              "text": "tests/test_suite_04.py ........\n"
```

Los frames 2 a 5 añaden los chunks 05 a 08, y el frame 6 lleva `TASK_STATE_COMPLETED` con `96 passed`. Nada se reenvía, y la especificación no define cursor. Así que reemplaza tu `test-log.txt` parcial por el artifact del snapshot, y luego añade los frames que sigan.

El snapshot guarda solo el `status` actual, así que un cliente que se reconecta puede perderse algunos status updates {{spec §3.7}}, y los resultados pertenecen a los artifacts.

Un segundo `SubscribeToTask` después de que la tarea se completa falla con `UnsupportedOperationError`, `-32004`, como JSON simple sin stream {{spec §3.1.6}} {{sdk src/a2a/server/routes/jsonrpc_dispatcher.py}}. Así que deja de reconectar y lee la tarea final con `GetTask`, como muestra [GetTask y ListTasks](#s-get-task-and-list-tasks).

## El verbo subscribe sobre HTTP+JSON

La ruta HTTP+JSON es `/tasks/{id}:subscribe`, y la especificación nombra dos verbos para ella. El proto la liga a `GET` {{proto A2AService}}, y la tabla de métodos y la lista de URLs muestran `POST` {{spec §5.3}} {{spec §11.3.2}} ([conflicto D1](#s-ref-sources)). El 2026-09-29 el comité rector del proyecto escogió `GET` en [PR #2068](https://github.com/a2aproject/A2A/pull/2068), que coincide con el proto. Ese cambio no está publicado en la rama `dev-1.1`, y [PR #1891](https://github.com/a2aproject/A2A/pull/1891) para `POST` sigue abierto en main. Los SDK se dividen de tres formas:

| SDK | El servidor acepta | El cliente envía |
|---|---|---|
| a2a-python 1.2.2 {{sdk src/a2a/server/routes/rest_routes.py}} | `GET` y `POST` | `POST` |
| a2a-go {{sdk-go a2asrv/rest.go at v2.6.0}} | `GET` y `POST` | `POST` |
| a2a-java {{sdk-java reference/rest/src/main/java/org/a2aproject/sdk/server/rest/quarkus/A2AServerRoutes.java at v1.4.0.Final}} | `POST` | `POST` |
| a2a-js {{sdk-js src/server/express/rest_handler.ts at v1.3.0}} | `GET` y `POST` | `POST` |
| a2a-dotnet {{sdk-dotnet src/A2A.AspNetCore/A2AEndpointRouteBuilderExtensions.cs at v1.0.0-preview2}} | `POST` | `POST` |
| a2a-rs {{sdk-rust a2a-server/src/rest.rs at a2a-server-lf-v0.5.1}} | `GET` y `POST` | `GET` |

Un `POST` llega a los seis servidores, y un `GET` llega a cuatro, así que envía `POST` como hacen cinco de los seis clientes. Un servidor debería aceptar ambos.

```takeaways
- Trata una tarea como terminada solo cuando el último frame guarde un estado terminal, nunca por el cierre solo.
- Tras una caída, llama a `SubscribeToTask` y reconstruye tu copia desde su primer frame, el snapshot de `Task`.
- Cuando `SubscribeToTask` devuelve `-32004`, deja de reconectar y lee el resultado con `GetTask`.
- Envía `POST` a `/tasks/{id}:subscribe`, porque dos servidores SDK no rutean `GET`.
```

Sources: spec §3.1.2, §3.1.6, §3.5.1, §3.5.2, §3.7, §5.3, §7.6.1, §9.4.2, §11.3.2, §11.7 (research/sources/specification.md); proto StreamResponse, SubscribeToTaskRequest, A2AService (research/sources/a2a.proto); docs whats-new-v1, streaming-and-async (research/sources/docs.md); a2aproject/A2A PR #2068 and PR #1891, checked 2026-10-06; sdk src/a2a/server/routes/jsonrpc_dispatcher.py, src/a2a/server/routes/rest_routes.py, src/a2a/client/transports/rest.py (a2a-python 1.2.2); sdk-go a2asrv/rest.go, a2aclient/rest.go (a2a-go v2.6.0); sdk-java reference/rest/src/main/java/org/a2aproject/sdk/server/rest/quarkus/A2AServerRoutes.java, client/transport/rest/src/main/java/org/a2aproject/sdk/client/transport/rest/RestTransport.java (a2a-java v1.4.0.Final); sdk-js src/server/express/rest_handler.ts, src/client/transports/rest_transport.ts (a2a-js v1.3.0); sdk-dotnet src/A2A.AspNetCore/A2AEndpointRouteBuilderExtensions.cs, src/A2A/Client/A2AHttpJsonClient.cs (a2a-dotnet v1.0.0-preview2); sdk-rust a2a-server/src/rest.rs, a2a-client/src/rest.rs (a2a-rs a2a-server-lf-v0.5.1); capture/out/14-resubscribe.http, 14-resubscribe.events.json