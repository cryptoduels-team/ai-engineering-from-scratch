# Errores

> Cada error A2A tiene un código JSON-RPC, un status HTTP, un status gRPC, y un reason de `ErrorInfo`, y sobre HTTP el reason es lo que distingue siete de ellos.

Los nueve errores A2A toman sus códigos de la tabla canónica en §5.4 {{spec §5.4}}. Cada uno tiene además un reason de `ErrorInfo`: su nombre en upper snake case sin `Error`, como `TASK_NOT_FOUND`. La especificación solo escribe a ese y `TASK_NOT_CANCELABLE`, y el SDK de referencia usa las mismas nueve cadenas {{spec §11.6}} {{sdk src/a2a/utils/errors.py}}.

| Error | JSON-RPC | HTTP | gRPC |
|---|---|---|---|
| TaskNotFoundError | -32001 | 404 | NOT_FOUND |
| TaskNotCancelableError | -32002 | 400 | FAILED_PRECONDITION |
| PushNotificationNotSupportedError | -32003 | 400 | FAILED_PRECONDITION |
| UnsupportedOperationError | -32004 | 400 | FAILED_PRECONDITION |
| ContentTypeNotSupportedError | -32005 | 400 | INVALID_ARGUMENT |
| InvalidAgentResponseError | -32006 | 500 | INTERNAL |
| ExtendedAgentCardNotConfiguredError | -32007 | 400 | FAILED_PRECONDITION |
| ExtensionSupportRequiredError | -32008 | 400 | FAILED_PRECONDITION |
| VersionNotSupportedError | -32009 | 400 | FAILED_PRECONDITION |
| JSONParseError | -32700 | none | none |
| InvalidRequestError | -32600 | none | none |
| MethodNotFoundError | -32601 | none | none |
| InvalidParamsError | -32602 | 400 | INVALID_ARGUMENT |
| InternalError | -32603 | 500 or 503 | INTERNAL or UNAVAILABLE |
| Authentication error | custom | 401 | UNAUTHENTICATED |
| Authorization error | custom | 403 | PERMISSION_DENIED |

Las últimas siete filas no tienen código A2A. Cinco son los errores estándar de JSON-RPC, cuyos mensajes son `Invalid JSON payload`, `Request payload validation error`, `Method not found`, `Invalid parameters`, e `Internal error` {{spec §9.5}}. §3.3.2 da códigos HTTP y gRPC de ejemplo para dos de ellos y para los errores de autenticación y autorización {{spec §3.3.2}}. JSON-RPC reserva `-32001` a `-32099` para errores A2A y asigna solo `-32001` a `-32009`.

El kit de pruebas oficial, a2a-tck en el tag `1.0.0.alpha2`, mantiene su propia tabla y se aparta de §5.4 en seis lugares. Espera HTTP `409` para `TaskNotCancelableError`, `415` para `ContentTypeNotSupportedError`, y `502` para `InvalidAgentResponseError`. Espera gRPC `UNIMPLEMENTED` para `UnsupportedOperationError`, `PushNotificationNotSupportedError`, y `VersionNotSupportedError`. Un servidor que siga §5.4 falla esas revisiones, y a2a-java coincide con el kit en `UnsupportedOperationError`. [Pruebas de conformidad](#s-conformance-testing) muestra cómo correr el kit.

[Operaciones por binding](#s-ref-operations-by-binding) lista las operaciones que lanzan cada error A2A, y ninguna lista `InvalidAgentResponseError` {{spec §3.3.2}}. `UnsupportedOperationError` cubre una tarea terminal, streaming apagado, y una card extendida apagada, así que lee su mensaje y metadata {{spec §3.1.1}} {{spec §3.3.4}}. Un servidor no debe revelar que existe un recurso cuando el cliente no tiene acceso a él {{spec §3.3.2}}. Así que responde con `TaskNotFoundError` a una tarea que el llamante no puede acessar.

Cada error lleva un código, un mensaje, y detalles opcionales, cada uno con una clave `@type` {{spec §3.3.2}}. JSON-RPC los lleva en `error.code`, `error.message`, y `error.data`, con un status HTTP que la especificación no fija {{spec §9.5}}. El kit y el SDK envían `200 OK` {{sdk src/a2a/server/routes/jsonrpc_dispatcher.py}}. El binding gRPC envía `google.rpc.Status`, y HTTP+JSON envía su forma JSON en un objeto `error`. Para un error A2A, ambos guardan un `ErrorInfo` con `reason` y el `domain` `a2a-protocol.org` {{spec §10.6}} {{spec §11.6}}. [Errores](#s-errors) lee uno de cada binding.

Sources: spec §3.1.1 to §3.1.11, §3.3.2, §3.3.4, §5.4, §9.5, §10.6, §11.6 (research/sources/specification.md); research/brief-spec.md sections 7.1 to 7.5 and 12.1; sdk src/a2a/utils/errors.py and src/a2a/server/routes/jsonrpc_dispatcher.py at v1.2.2; a2a-tck tck/requirements/base.py and tests/compatibility/http_json/test_http_status.py at tag 1.0.0.alpha2 (research/conformance-tools.md); capture/out/10-cancel.http, 11-errors.http, 16-rest-binding.http