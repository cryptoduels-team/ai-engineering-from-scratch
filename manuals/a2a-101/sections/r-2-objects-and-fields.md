# Objetos y campos

> El proto define cada objeto en una petición, una respuesta, o un frame de stream, y cada campo tiene un nombre JSON en lowerCamelCase, un tipo, y una regla de presencia.

Las filas en negrita nombran mensajes del proto, la fuente normativa para los objetos de datos, y las filas de debajo de cada una son sus campos {{spec §1.4}}. Los campos llevan sus nombres JSON en lowerCamelCase {{spec §5.5}}, aunque el ejemplo de §5.5 convierte `push_notification_config`, un campo que el proto nombra `task_push_notification_config` ([conflicto D22](#s-ref-sources-the-conflict-register)).

*Sí* en la columna Req. marca un campo `REQUIRED`, que debe estar presente y fijado en cada mensaje válido {{spec §5.7}}. Un array requerido guarda un elemento o más, aun así una lista `tasks` vacía es legítima ([conflicto D19](#s-ref-sources-the-conflict-register)). Un tipo que empieza con `optional` usa la palabra clave del proto que registra si el campo fue fijado.

Las tablas dejan fuera algunos campos opcionales. `Task`, `Message`, `Part`, `Artifact`, y ambos eventos de stream llevan un objeto `metadata`, y `Message` y `Artifact` llevan `extensions`, una lista de URIs. Un part puede nombrar un `filename`, un artifact una `description`, una skill sus `examples`, y una card una `documentationUrl` y un `iconUrl`. Todo mensaje de petición, desde `SendMessageRequest` hasta `GetExtendedAgentCardRequest`, lleva una cadena `tenant` opcional que debe coincidir con el `tenant` de la interface escogida cuando está fijado {{proto SendMessageRequest}}. [Operaciones por binding](#s-ref-operations-by-binding) lista los mensajes de petición y respuesta.

## Objetos Task y Message

[Message](#s-message), [Part](#s-part), [Artifact y chunks](#s-artifact-and-chunks), [Task, TaskStatus y TaskState](#s-task-and-task-state), [SendMessage](#s-send-message), y [configuraciones de notificaciones push](#s-push-notification-configs) definen estos objetos.

| Campo | Tipo | Req. | Significado |
|---|---|---|---|
| **Task** | | | La unidad de trabajo, creada por el servidor |
| id | string | sí | Generado por el servidor |
| contextId | string | | El contexto. Ambos eventos de stream lo requieren. |
| status | TaskStatus | sí | El estado, el mensaje de status, y la hora |
| artifacts | repeated Artifact | | Las salidas. `ListTasks` necesita `includeArtifacts` para ellas. |
| history | repeated Message | | Los mensajes guardados, limitados por `historyLength` |
| **TaskStatus** | | | El status de una tarea |
| state | TaskState | sí | Un valor de [estados de tarea](#s-ref-task-states) |
| message | Message | | La nota del agente, como una pregunta |
| timestamp | google.protobuf.Timestamp | | Cuándo se registró, en ISO 8601 y UTC |
| **Message** | | | Un turno de conversación |
| messageId | string | sí | Generado por quien envía. Los agentes pueden usarlo para detectar duplicados. |
| contextId | string | | El contexto. Todo mensaje del servidor lo tiene. |
| taskId | string | | La tarea. Un valor de cliente nombra una tarea existente que coincide con `contextId`. |
| role | Role | sí | `ROLE_USER` desde el cliente, `ROLE_AGENT` desde el servidor |
| parts | repeated Part | sí | El contenido, un part o más |
| referenceTaskIds | repeated string | | Otras tareas a las que refiere el mensaje |
| **Part** | | | Exactamente uno de `text`, `raw`, `url`, y `data` |
| text | string | | Contenido de texto |
| raw | bytes | | Contenido de archivo, base64 en JSON |
| url | string | | Una URL al contenido del archivo |
| data | google.protobuf.Value | | Cualquier valor JSON |
| mediaType | string | | El media type, para todo tipo de part |
| **Artifact** | | | Una salida de una tarea |
| artifactId | string | sí | Único en la tarea. Los chunks hacen match por él. |
| name | string | | Un nombre legible, como `test-log.txt` |
| parts | repeated Part | sí | El contenido, un part o más |
| **TaskStatusUpdateEvent** | | | Un cambio de status de la tarea |
| taskId, contextId | string | sí | La tarea y su contexto |
| status | TaskStatus | sí | El nuevo status |
| **TaskArtifactUpdateEvent** | | | Un artifact nuevo, o un chunk de él |
| taskId, contextId | string | sí | La tarea y su contexto |
| artifact | Artifact | sí | El artifact o el chunk |
| append | bool | | Cuando es true, añade al artifact con este `artifactId` |
| lastChunk | bool | | Cuando es true, este es el último chunk |
| **StreamResponse** | | | Un frame o cuerpo de push, uno de cuatro {{spec §3.2.3}} {{spec §4.3.3}} |
| task | Task | | La tarea ahora. Abre streams de tarea y suscripciones. |
| message | Message | | Un stream de solo mensajes guarda uno, luego cierra. |
| statusUpdate | TaskStatusUpdateEvent | | Un cambio de status de la tarea |
| artifactUpdate | TaskArtifactUpdateEvent | | Un artifact o chunk nuevo |
| **SendMessageConfiguration** | | | El `configuration` de un envío |
| acceptedOutputModes | repeated string | | Media types que acepta el cliente |
| taskPushNotificationConfig | TaskPushNotificationConfig | | Un webhook por registrar, sin `taskId` |
| historyLength | optional int32 | | Sin fijar significa sin límite, y `0` significa ninguno. |
| returnImmediately | bool | | True devuelve una vez que existe la tarea. El default espera. |
| **TaskPushNotificationConfig** | | | Un webhook para una tarea |
| tenant | string | | Debe coincidir con el `tenant` de la interface, si está fijado |
| id | string | | El id de la configuración, asignado al crear |
| taskId | string | | La tarea a la que pertenece |
| url | string | sí | La URL del webhook |
| token | string | | Un token para la tarea o la sesión. No se define transporte. |
| authentication | AuthenticationInfo | | Cómo autentica el agente: un `scheme` requerido, como `Bearer`, y `credentials` opcionales |

## Objetos de Agent Card

[Campos de AgentCard](#s-agentcard-fields), [Cards extendidas y firmas](#s-extended-cards-and-signatures), [Esquemas de seguridad](#s-security-schemes-and-in-task-authorization), y [Extensiones](#s-extensions) definen estos objetos.

| Campo | Tipo | Req. | Significado |
|---|---|---|---|
| **AgentCard** | | | Lo que ofrece el agente, dónde, y qué exige |
| name | string | sí | Un nombre legible, como `test-runner` |
| description | string | sí | Qué hace el agente |
| supportedInterfaces | repeated AgentInterface | sí | Dónde alcanzarlo. La primera entrada es la preferida. |
| provider | AgentProvider | | El proveedor: un `url` y `organization` requeridos |
| version | string | sí | La versión propia del agente, como `2.3.0` |
| capabilities | AgentCapabilities | sí | Las funciones opcionales que soporta |
| securitySchemes | map<string, SecurityScheme> | | Esquemas de autenticación aceptados, por nombre |
| securityRequirements | repeated SecurityRequirement | | Nombres de esquemas mapeados a scopes, como `{"schemes": {"bearer": {"list": []}}}` |
| defaultInputModes | repeated string | sí | Media types aceptados en todas las skills |
| defaultOutputModes | repeated string | sí | Media types producidos en todas las skills |
| skills | repeated AgentSkill | sí | Lo que el agente hace bien |
| signatures | repeated AgentCardSignature | | Firmas JWS sobre la card canónica |
| **AgentInterface** | | | Una manera de alcanzar el agente |
| url | string | sí | Una URL HTTPS absoluta en producción |
| protocolBinding | string | sí | `JSONRPC`, `GRPC`, `HTTP+JSON`, o una URI de binding custom |
| tenant | string | | Un valor de ruteo. Cuando está fijado, cópialo a cada petición enviada a esta interface. |
| protocolVersion | string | sí | La versión A2A, como `1.0` |
| **AgentCapabilities** | | | Funciones opcionales. Un flag ausente significa `false`. |
| streaming | optional bool | | Permite `SendStreamingMessage` y `SubscribeToTask` |
| pushNotifications | optional bool | | Permite las cuatro operaciones de configuración de push |
| extensions | repeated AgentExtension | | Las extensiones del protocolo que soporta |
| extendedAgentCard | optional bool | | Permite `GetExtendedAgentCard` |
| **AgentExtension** | | | Una extensión que soporta el agente, en `capabilities.extensions` |
| uri | string | | La URI que identifica la extensión |
| description | string | | Cómo usa este agente la extensión |
| required | bool | | Cuando es true, el cliente debe entender y cumplir la extensión |
| params | google.protobuf.Struct | | Configuración de la extensión, como objeto JSON |
| **AgentSkill** | | | Una cosa que el agente hace bien |
| id | string | sí | El id de la skill, como `run-tests` |
| name | string | sí | Un nombre legible |
| description | string | sí | Qué hace la skill |
| tags | repeated string | sí | Keywords, uno o más |
| inputModes | repeated string | | Media types de entrada que sobrescriben los de la card |
| outputModes | repeated string | | Media types de salida que sobrescriben los de la card |
| securityRequirements | repeated SecurityRequirement | | Requisitos para esta skill |

## Nombres que el proto no define

Material más viejo y páginas desactualizadas de la documentación todavía usan estos nombres, y ninguno existe en el proto v1.0.1 ([conflicto D10](#s-ref-sources-the-conflict-register)).

| Nombre | Usa en su lugar |
|---|---|
| `kind` en un part o un evento de stream | El nombre del miembro, como `text` o `statusUpdate` |
| `TextPart`, `FilePart`, `DataPart` | Un `Part` con `text`, `raw` o `url`, o `data` |
| `final` en `TaskStatusUpdateEvent` | El cierre del stream |
| `taskStatusUpdate`, `taskArtifactUpdate` | `statusUpdate`, `artifactUpdate` |
| `Task.createdAt`, `Task.lastModified` | `status.timestamp` |
| `TaskArtifactUpdateEvent.index` | `artifactId`, por el que hacen match los chunks |
| `PushNotificationConfig`, `CreateTaskPushNotificationConfigRequest` | `TaskPushNotificationConfig`, que la operación create toma como petición ([conflicto D4](#s-ref-sources-the-conflict-register)) |
| `configId` en una configuración de push | `id` |
| Card `url`, `protocolVersion`, `preferredTransport`, `additionalInterfaces` | `supportedInterfaces`, con `url` y `protocolVersion` en cada entrada |
| Card `supportsAuthenticatedExtendedCard` | `capabilities.extendedAgentCard` |
| Card `security` | `securityRequirements` ([conflicto D6](#s-ref-sources-the-conflict-register)) |
| Card `extensions` en el nivel superior | `capabilities.extensions` ([discrepancia N2](#s-ref-sources-discrepancies-found-after-the-register)) |
| `cursor`, `limit`, `nextCursor` | `pageToken`, `pageSize`, `nextPageToken` |

Sources: proto messages from Task to AgentSkill, with AgentExtension, AuthenticationInfo, AgentProvider, SecurityRequirement, and the request messages from SendMessageRequest to GetExtendedAgentCardRequest (research/sources/a2a.proto); spec §1.4, §3.1.4, §3.1.7, §3.2.2, §3.2.3, §3.3.4, §3.4.2, §4.3.3, §5.5, §5.6.1, §5.7, §A.2.1 (research/sources/specification.md); docs whats-new-v1 (research/sources/docs.md); research/brief-spec.md sections 2.0 to 2.8, 8.3 and 12.2; research/brief-docs.md; research/migration.md section D.6 (N2); capture/out/01-agent-cards.http