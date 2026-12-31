# Errores

> Nueve errores A2A se mapean a tres bindings, y como sus códigos de status chocan, el reason de `ErrorInfo` en los detalles es lo que los distingue.

El planner le pide a `test-runner` un id de tarea que no existe, una vez por cada binding JSON. JSON-RPC responde `HTTP/1.1 200 OK` con el código `-32001`, y HTTP+JSON responde `HTTP/1.1 404 Not Found`. Ambos llevan el mismo `ErrorInfo`, con el reason `TASK_NOT_FOUND`, como muestra [la figura](#fig-task-not-found).

Al terminar esta sección puedes leer un error en cualquier binding, nombrar el error A2A que hay detrás y decidir qué hacer.

```figure
id: fig-task-not-found
kind: comparison
title: TaskNotFoundError en dos bindings JSON
claim: El mismo TaskNotFoundError llega como HTTP 200 con código -32001 en JSON-RPC y como HTTP 404 en HTTP+JSON, llevando el mismo ErrorInfo.
caption: A la izquierda, GetTask sobre JSON-RPC desde la captura de errores. A la derecha, la misma búsqueda sobre HTTP+JSON desde la captura HTTP+JSON. La caja de abajo es el detalle que llevan ambas respuestas. Ids acortados a 8 caracteres.
```

## El detalle que nombra el error

La especificación define nueve errores A2A y mapea cada uno a cada binding {{spec §3.3.2}} {{spec §5.4}}. JSON-RPC los numera `-32001` a `-32009` {{spec §9.5}}, HTTP responde `400` a siete, y gRPC responde `FAILED_PRECONDITION` a seis, como lista [la tabla de errores](#s-ref-errors).

Cada error lleva un código, un mensaje, y `details` opcionales, donde cada detalle nombra su tipo en `@type` {{spec §3.3.2}}. Para errores A2A el detalle decisivo es un `google.rpc.ErrorInfo`:

```rule
label: el detalle que nombra el error
source: spec §11.6
---
Para un error A2A, una implementación debe poner un objeto `google.rpc.ErrorInfo` en el array `details`.
```

Su `reason` es el nombre del error en upper snake case sin el sufijo `Error`, como `TASK_NOT_FOUND`, y su `domain` es `a2a-protocol.org` {{spec §11.6}}. El binding gRPC lleva el mismo MUST {{spec §10.6}}, y JSON-RPC solo un SHOULD {{spec §9.5}}. El `metadata` es de forma libre: el kit lo llena, y el SDK de referencia lo deja vacío, como lista el README del kit.

## Los errores JSON-RPC llegan con HTTP 200

Un error JSON-RPC es una respuesta ordinaria con HTTP `200`. Su miembro `error` guarda `code`, `message`, y `data` donde iría `result` {{spec §9.5}}. Los cinco códigos JSON-RPC estándar, `-32700` y `-32600` a `-32603`, mantienen su significado {{spec §9.5}}.

Los errores de validación llevan un tipo de detalle distinto, un `google.rpc.BadRequest` que nombra el campo:

```listing
title: un mensaje sin messageId, rechazado con un detalle BadRequest
source: capture/out/11-errors.http
lang: http
note: La petición está recortada al inicio de su mensaje, que no tiene messageId.
---
    "message": {
      "role": "ROLE_USER",
…
HTTP/1.1 200 OK
Content-Type: application/json

{
  "jsonrpc": "2.0",
  "id": 4,
  "error": {
    "code": -32602,
    "message": "Invalid parameters",
    "data": [
      {
        "@type": "type.googleapis.com/google.rpc.BadRequest",
        "fieldViolations": [
          {
            "field": "message.messageId",
            "description": "messageId is required"
```

No hagas match por textos de mensaje: el SDK de referencia responde el mismo caso con "Validation failed" y nombra el campo `message.message_id` {{sdk src/a2a/utils/proto_utils.py}}.

La autenticación puede fallar antes de que corra JSON-RPC, con HTTP `401` como el ejemplo de la especificación {{spec §3.3.2}}. Así que lee el status primero, como muestra [Esquemas de seguridad](#s-security-schemes-and-in-task-authorization).

## Los errores HTTP+JSON son google.rpc.Status

Un error HTTP+JSON usa el status HTTP y un `google.rpc.Status` JSON {{spec §11.6}}. Su objeto `error` repite el status en `code`, nombra el status gRPC en `status`, y añade `message` y `details`:

```listing
title: una cancelación de una tarea completada sobre HTTP+JSON
source: capture/out/16-rest-binding.http
lang: http
note: Los headers y el cuerpo de la petición están recortados. Sobre JSON-RPC este error es el código -32002, como en 10-cancel.http.
---
POST /a2a/rest/tasks/bbfb9ea5-50ea-4441-b991-2a8ba0d6f3f3:cancel HTTP/1.1
…
HTTP/1.1 400 Bad Request
Content-Type: application/a2a+json

{
  "error": {
    "code": 400,
    "status": "FAILED_PRECONDITION",
    "message": "Task cannot be canceled",
    "details": [
      {
        "@type": "type.googleapis.com/google.rpc.ErrorInfo",
        "reason": "TASK_NOT_CANCELABLE",
        "domain": "a2a-protocol.org",
        "metadata": {
          "taskId": "bbfb9ea5-50ea-4441-b991-2a8ba0d6f3f3",
          "state": "TASK_STATE_COMPLETED"
```

Dos muestras de la especificación todavía muestran cuerpos `application/problem+json` en el estilo viejo RFC 9457 {{spec §6.4}} {{spec §6.5}} ([conflicto D13](#s-ref-sources)). [PR #1641](https://github.com/a2aproject/A2A/pull/1641) y [PR #1689](https://github.com/a2aproject/A2A/pull/1689) reemplazan esas muestras, y ambas siguen abiertas. La guía de migración da el tipo como `application/json` {{docs whats-new-v1}}, donde §11.6 muestra `application/a2a+json`. Los SDK envían los tres, y todos responden errores JSON-RPC con HTTP `200`:

| SDK | Errores JSON-RPC | Errores HTTP+JSON |
|---|---|---|
| a2a-python 1.2.2 | `application/json` {{sdk src/a2a/server/routes/jsonrpc_dispatcher.py}} | `application/json` {{sdk src/a2a/utils/error_handlers.py}} |
| a2a-go | `application/json` {{sdk-go a2asrv/jsonrpc.go at v2.6.0}} | `application/json` {{sdk-go a2asrv/rest.go at v2.6.0}} |
| a2a-java | `application/json` {{sdk-java reference/jsonrpc/src/main/java/org/a2aproject/sdk/server/apps/quarkus/A2AServerRoutes.java at v1.4.0.Final}} | `application/json` {{sdk-java transport/rest/src/main/java/org/a2aproject/sdk/transport/rest/handler/RestHandler.java at v1.4.0.Final}} |
| a2a-js | `application/json` {{sdk-js src/server/express/json_rpc_handler.ts at v1.3.0}} | `application/a2a+json` {{sdk-js src/server/express/rest_handler.ts at v1.3.0}} |
| a2a-dotnet | `application/json` {{sdk-dotnet src/A2A.AspNetCore/JsonRpcResponseResult.cs at v1.0.0-preview2}} | `application/problem+json`, un cuerpo problem-details {{sdk-dotnet src/A2A.AspNetCore/A2AHttpProcessor.cs at v1.0.0-preview2}} |
| a2a-rs | `application/json` {{sdk-rust a2a-server/src/jsonrpc.rs at a2a-server-lf-v0.5.1}} | `application/problem+json` {{sdk-rust a2a-server/src/rest.rs at a2a-server-lf-v0.5.1}} |

Envía `application/a2a+json`, y acepta los tres tipos cuando leas. Parsea el cuerpo como `google.rpc.Status` sea cual sea el tipo que diga. La excepción es a2a-dotnet en esta versión, cuyo cuerpo problem-details no lleva `ErrorInfo`. El binding gRPC pone las mismas tres partes en `status.code`, `status.message`, y `status.details` {{spec §10.6}}.

## Qué reintentar

`UnsupportedOperationError` cubre tres problemas con un código, `-32004`, y un reason, `UNSUPPORTED_OPERATION` {{spec §3.3.4}} {{spec §3.1.1}} {{spec §3.1.6}}. A la card le falta `streaming` o la card extendida, o la tarea es terminal, como en `10-cancel.http`. Solo `message` y `metadata` distinguen los casos, y la especificación no fija ninguno. Así que cuando una operación de tarea reciba `-32004`, lee la tarea con `GetTask` antes de decidir.

La mayoría de los errores A2A describen la petición o la tarea, así que reenviar los mismos bytes obtiene la misma respuesta:

- `-32603`, HTTP `500` o `503`, o una conexión caída: reintenta con backoff, y honra `Retry-After` {{spec §3.3.2}}.
- HTTP `401`: consigue una credencial nueva, y luego reintenta.
- `-32600`, `-32602`, `-32005`, `-32009`, y sus formas `400`: corrige la petición antes de enviarla de nuevo.
- `-32001`: detente, porque el id es incorrecto, purgado, o está oculto para ti {{spec §3.3.2}}.
- `-32002`, o `-32004` en una tarea terminal: arranca una tarea nueva, como muestra [CancelTask y estados terminales](#s-cancel-task-and-terminal-states).
- `-32003`, `-32007`, o `-32004` de una comprobación de capacidad: lee la card de nuevo.

Un `SendMessage` reintentado puede arrancar una segunda tarea, porque la detección de duplicados por `messageId` es opcional {{spec §3.3.1}}. Envía el mismo `messageId` de todos modos, como explica [Message](#s-message).

```takeaways
- Lee el status HTTP primero, luego el miembro `error` de JSON-RPC o el cuerpo `google.rpc.Status`.
- Decide por el `reason` de `ErrorInfo`, nunca solo por el código de status ni por el texto del mensaje.
- Reintenta solo errores de transporte y de sistema, con backoff.
- Mantén el mismo `messageId` cuando reintentes un envío.
```

Sources: spec §3.1.1, §3.1.6, §3.3.1, §3.3.2, §3.3.4, §5.4, §6.4, §6.5, §9.5, §10.6, §11.6 (research/sources/specification.md); docs whats-new-v1 (research/sources/docs.md); a2aproject/A2A PR #1641 and PR #1689, checked 2026-10-06; sdk src/a2a/utils/proto_utils.py, src/a2a/utils/error_handlers.py, src/a2a/server/routes/jsonrpc_dispatcher.py (a2a-python 1.2.2); sdk-go a2asrv/jsonrpc.go, a2asrv/rest.go (a2a-go v2.6.0); sdk-java reference/jsonrpc/src/main/java/org/a2aproject/sdk/server/apps/quarkus/A2AServerRoutes.java, transport/rest/src/main/java/org/a2aproject/sdk/transport/rest/handler/RestHandler.java (a2a-java v1.4.0.Final); sdk-js src/server/express/json_rpc_handler.ts, src/server/express/rest_handler.ts (a2a-js v1.3.0); sdk-dotnet src/A2A.AspNetCore/JsonRpcResponseResult.cs, src/A2A.AspNetCore/A2AHttpProcessor.cs (a2a-dotnet v1.0.0-preview2); sdk-rust a2a-server/src/jsonrpc.rs, a2a-server/src/rest.rs (a2a-rs a2a-server-lf-v0.5.1); capture/out/11-errors.http, 16-rest-binding.http, 10-cancel.http, 14-resubscribe.http; capture/README.md