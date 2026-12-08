# Operaciones por binding

> Cada operación A2A tiene un nombre en JSON-RPC y gRPC, una ruta en HTTP+JSON, un mensaje de petición y uno de respuesta, y una lista fija de errores.

El proto define once operaciones en un servicio gRPC, `A2AService`, y el `method` de JSON-RPC lleva el mismo nombre que el rpc {{proto A2AService}} {{spec §5.3}}. Las rutas son las plantillas `google.api.http` del proto {{proto A2AService}}. La primera columna liga cada operación a la sección que la explica.

| Método JSON-RPC | rpc gRPC | Ruta HTTP+JSON | Petición entra, respuesta sale |
|---|---|---|---|
| [SendMessage](#s-send-message) | `SendMessage` | `POST /message:send` | `SendMessageRequest`, `SendMessageResponse` |
| [SendStreamingMessage](#s-streaming-and-subscribe-to-task) | `SendStreamingMessage` | `POST /message:stream` | `SendMessageRequest`, un stream de `StreamResponse` |
| [GetTask](#s-get-task-and-list-tasks) | `GetTask` | `GET /tasks/{id=*}` | `GetTaskRequest`, `Task` |
| [ListTasks](#s-get-task-and-list-tasks) | `ListTasks` | `GET /tasks` | `ListTasksRequest`, `ListTasksResponse` |
| [CancelTask](#s-cancel-task-and-terminal-states) | `CancelTask` | `POST /tasks/{id=*}:cancel` | `CancelTaskRequest`, `Task` |
| [SubscribeToTask](#s-streaming-and-subscribe-to-task) | `SubscribeToTask` | `GET /tasks/{id=*}:subscribe` en el proto, y `POST` en §5.3 y §11.3.2, así que acepta ambos verbos, como hace el SDK de referencia ([conflicto D1](#s-ref-sources-the-conflict-register)) {{sdk src/a2a/server/routes/rest_routes.py}} | `SubscribeToTaskRequest`, un stream de `StreamResponse` |
| [CreateTaskPushNotificationConfig](#s-push-notification-configs) | `CreateTaskPushNotificationConfig` | `POST /tasks/{task_id=*}/pushNotificationConfigs` | `TaskPushNotificationConfig` entra y sale, sin wrapper de petición ([conflicto D5](#s-ref-sources-the-conflict-register)) |
| [GetTaskPushNotificationConfig](#s-push-notification-configs) | `GetTaskPushNotificationConfig` | `GET /tasks/{task_id=*}/pushNotificationConfigs/{id=*}` | `GetTaskPushNotificationConfigRequest`, `TaskPushNotificationConfig` |
| [ListTaskPushNotificationConfigs](#s-push-notification-configs) | `ListTaskPushNotificationConfigs` | `GET /tasks/{task_id=*}/pushNotificationConfigs` | `ListTaskPushNotificationConfigsRequest`, `ListTaskPushNotificationConfigsResponse` |
| [DeleteTaskPushNotificationConfig](#s-push-notification-configs) | `DeleteTaskPushNotificationConfig` | `DELETE /tasks/{task_id=*}/pushNotificationConfigs/{id=*}` | `DeleteTaskPushNotificationConfigRequest`, `google.protobuf.Empty` |
| [GetExtendedAgentCard](#s-extended-cards-and-signatures) | `GetExtendedAgentCard` | `GET /extendedAgentCard` | `GetExtendedAgentCardRequest`, `AgentCard` |

Cada rpc tiene una segunda ruta en sus `additional_bindings`, la misma ruta bajo un prefijo `/{tenant}`, como `POST /{tenant}/message:send` {{proto A2AService}}. La prosa en §5.3, §11.3, y §11.5 lista solo las rutas simples ([discrepancia N12](#s-ref-sources-discrepancies-found-after-the-register)). En JSON-RPC el mismo valor viaja como `params.tenant`, y en gRPC como el campo `tenant` de la petición. En todo binding debe coincidir con el `tenant` de la interface escogida cuando está fijado {{proto SendMessageRequest}}, como explica [HTTP+JSON](#s-http-json).

`SendMessageResponse` guarda un `task` o un `message`. Un envío requiere `message`, y get, cancel, y subscribe requieren el `id` de la tarea. Las peticiones de get, list, y delete de configuración requieren `taskId`; get y delete también requieren `id`, y create requiere `url`. JSON-RPC hace POST de cada llamada como un envelope, con el nombre en `method` y el mensaje de petición en `params` {{spec §9.3}}.

Cada operación puede lanzar los errores que §3.1 lista para ella. La última columna nombra la capacidad de la card que debe estar en `true`. Cuando está en `false` o falta, los métodos de configuración de push fallan con `PushNotificationNotSupportedError` y los otros con `UnsupportedOperationError` {{spec §3.3.4}}.

| Método | Otros errores A2A | Flag de capacidad |
|---|---|---|
| SendMessage | `ContentTypeNotSupportedError`, `TaskNotFoundError`, y `UnsupportedOperationError` para una tarea terminal | ninguno |
| SendStreamingMessage | Los mismos tres que `SendMessage` | streaming |
| GetTask | `TaskNotFoundError` | ninguno |
| ListTasks | Ninguno más allá de los errores estándar del protocolo | ninguno |
| CancelTask | `TaskNotCancelableError`, `TaskNotFoundError` | ninguno |
| SubscribeToTask | `TaskNotFoundError`, y `UnsupportedOperationError` para una tarea terminal | streaming |
| Los cuatro métodos de configuración de push | `TaskNotFoundError`, que `GetTaskPushNotificationConfig` también devuelve por una configuración que falte | pushNotifications |
| GetExtendedAgentCard | `ExtendedAgentCardNotConfiguredError` cuando el flag está prendido y no hay card extendida configurada | extendedAgentCard |

Cualquier operación también puede fallar con `VersionNotSupportedError`, `ExtensionSupportRequiredError`, o un error de autenticación o autorización {{spec §3.6.2}} {{spec §3.3.2}}. [Errores](#s-ref-errors) da sus códigos en cada binding, y [el binding gRPC](#s-grpc) muestra un rpc con su anotación completa.

Sources: proto `A2AService` with its `google.api.http` routes and `additional_bindings`, and the request and response messages from `SendMessageRequest` to `ListTaskPushNotificationConfigsResponse` (research/sources/a2a.proto); spec §3.1.1 to §3.1.11, §3.3.2, §3.3.4, §3.6.2, §5.3, §9.3, §11.3, §11.3.2, §11.5 (research/sources/specification.md); research/brief-spec.md sections 2.7, 2.8, 3.0, 7.5 and 12.2; research/migration.md section D.6 (N12); sdk src/a2a/server/routes/rest_routes.py at v1.2.2