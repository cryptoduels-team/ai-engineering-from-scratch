# JSON-RPC

> JSON-RPC hace POST de cada operación a una sola URL, la nombra en `method`, lleva el mensaje de petición en `params`, y devuelve el mensaje de respuesta o un error en una contestación 200.

El planner le hace una pregunta a `code-reviewer` antes de enviar ningún diff: "What languages can you review?". La card lista `http://localhost:41242/a2a/jsonrpc` con el binding `JSONRPC`, así que el planner envía un POST a esa URL. El revisor responde con un mensaje y sin tarea, y el registro es `02-message-reply.http`.

Al terminar esta sección puedes escribir cualquier llamada A2A como una petición JSON-RPC y leer su respuesta, sus frames de stream, y sus errores.

## El envelope

**Protocol binding:** la forma que toman las once operaciones sobre un transporte, con sus nombres, rutas, envelopes, headers, y formas de error. Tres son estándar: JSON-RPC {{spec §9}}, gRPC {{spec §10}}, y HTTP+JSON {{spec §11}}, y una card nombra cada uno en `protocolBinding` {{proto AgentInterface}}. La guía de conceptos básicos todavía dice que toda petición y respuesta usa JSON-RPC 2.0 como formato de payload {{docs key-concepts}}. Eso describe un binding de tres ([conflicto D27](#s-ref-sources)).

Una petición JSON-RPC es un objeto JSON con cuatro miembros {{spec §9.3}}. `jsonrpc` es siempre `2.0`, el cliente escoge `id`, `method` guarda el nombre de la operación, y `params` guarda el mensaje de petición. Los nombres de método están en PascalCase, como los nombres gRPC {{spec §9.1}}, así que `method` guarda `SendMessage` o `GetTask`, los nombres rpc de `A2AService` {{proto A2AService}}. La plantilla de §9.3 todavía muestra el estilo 0.3, `"method": "category/action"` {{spec §9.3}}, así que copia los nombres de §9.1 o de [operaciones por binding](#s-ref-operations-by-binding) ([conflicto D14](#s-ref-sources)). El kit responde al nombre viejo `message/send` con `-32601`, como muestra el intercambio 3 de `11-errors.http`.

La respuesta repite el `id` de la petición y guarda el mensaje de respuesta en `result` {{spec §9.4.1}}. Para `SendMessage` ese mensaje es un `SendMessageResponse` con un `task` o un `message` {{proto SendMessageResponse}}:

```listing
title: una pregunta y su respuesta directa sobre JSON-RPC
source: capture/out/02-message-reply.http
lang: http
note: Los headers Host y A2A-Version y los parts de ambos mensajes están recortados. [SendMessage](#s-send-message) explica cuándo el resultado es un mensaje y cuándo es una tarea.
---
POST /a2a/jsonrpc HTTP/1.1
Content-Type: application/json
…
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "d95bafc8-f2a4-427b-9cf4-bb99f4bea973",
      "role": "ROLE_USER",
…
HTTP/1.1 200 OK
Content-Type: application/json

{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "message": {
      "messageId": "3b4b1206-4b6f-467f-b735-2d7e4f7f4bcd",
      "contextId": "dc423c62-d5f4-48e5-82c0-4963b9bc4334",
      "role": "ROLE_AGENT",
…
```

## Una URL, un content type

Cada llamada es un POST a la URL de la interface escogida, porque el binding es JSON-RPC 2.0 sobre HTTP o HTTPS {{spec §9.1}}. La ruta no lleva nombre de operación, y el kit sirve las once operaciones en `/a2a/jsonrpc`. Tanto la petición como la respuesta usan `application/json` {{spec §9.1}}, donde HTTP+JSON usa su propio tipo, como explica [HTTP+JSON](#s-http-json).

Los headers junto al cuerpo son los dos parámetros de servicio, `A2A-Version` y `A2A-Extensions`, que deben viajar como headers HTTP estándar de petición en este binding {{spec §9.2}}. [A2A-Version y A2A-Extensions](#s-version-and-extension-headers) da sus reglas y qué hace cada SDK sin ellos.

## Streams como frames SSE

`SendStreamingMessage` y `SubscribeToTask` responden con `Content-Type: text/event-stream` en vez de un cuerpo JSON {{spec §9.4.2}}. Cada línea `data:` es una respuesta JSON-RPC completa: el mismo `id` que la petición, y un `StreamResponse` en `result` {{spec §9.4.2}} {{proto StreamResponse}}. Así que un parser lee tanto la respuesta única como cada frame.

```listing
title: los dos primeros frames de un stream, cada uno una respuesta JSON-RPC completa
source: capture/out/05-streaming.http
lang: sse
note: La petición y el interior de cada frame están recortados. El archivo guarda los nueve frames, y 05-streaming.events.json los imprime completos.
---
HTTP/1.1 200 OK
Content-Type: text/event-stream

data: {"jsonrpc": "2.0", "id": 1, "result": {"task": {"id": "728ba084-97eb-422b-b94b-b0fe9153ce2c", …

data: {"jsonrpc": "2.0", "id": 1, "result": {"statusUpdate": {"taskId": "728ba084-97eb-422b-b94b-b0fe9153ce2c", …
```

Un frame HTTP+JSON lleva el `StreamResponse` solo, y gRPC devuelve un rpc de server-streaming, como muestran [HTTP+JSON](#s-http-json) y [gRPC](#s-grpc). En todo binding los frames llevan los mismos cuatro payloads y terminan por las mismas razones, que cubre [streaming y suscripción](#s-streaming-and-subscribe-to-task).

## Errores en el mismo envelope

Una llamada fallida sigue siendo una respuesta JSON-RPC: un miembro `error` con `code`, `message` y `data` reemplaza a `result` {{spec §9.5}}. La especificación no fija un status HTTP para ese caso, y el kit y el SDK de referencia envían `200` {{sdk src/a2a/server/routes/jsonrpc_dispatcher.py}}. Los errores A2A toman los códigos `-32001` a `-32009`, y el detalle que nombra cada uno está en `data`. [Errores](#s-errors) los lee en cada binding.

```takeaways
- Hace POST de cada operación a la única URL JSON-RPC de la card, con el nombre PascalCase en `method`.
- Envía `Content-Type: application/json`, y lee el mensaje de respuesta desde `result`.
- Parsea cada línea `data:` de SSE como una respuesta JSON-RPC completa con el `id` de la petición.
- Revisa cada respuesta y frame en busca de un miembro `error` antes de leer `result`.
```

Sources: spec §9, §9.1, §9.2, §9.3, §9.4.1, §9.4.2, §9.5, §10, §11 (research/sources/specification.md); proto AgentInterface, A2AService, SendMessageResponse, StreamResponse (research/sources/a2a.proto); docs key-concepts (research/sources/docs.md); sdk src/a2a/server/routes/jsonrpc_dispatcher.py (a2a-python 1.2.2); capture/out/02-message-reply.http, 05-streaming.http, 05-streaming.events.json, 11-errors.http; capture/a2a_ref.py