# Glosario

> Cada término de abajo tiene un solo significado en todo el manual, y su enlace nombra la sección que lo define.

| Término | Significado en este manual | Definido en |
|---|---|---|
| A2A error | Uno de los nueve errores que la especificación define y mapea a cada binding, como `TaskNotFoundError` | [5.5](#s-errors) |
| Agent card | El documento JSON que describe un agente, usualmente en `/.well-known/agent-card.json` | [2.1](#s-agentcard-fields) |
| Artifact | Una salida de una tarea, hecha de parts. Uno largo llega en chunks. | [3.3](#s-artifact-and-chunks) |
| Blocking call | Un envío que espera un estado terminal o interrumpido, el default | [4.1](#s-send-message) |
| Capability | Un flag de la card, como `streaming`, que permite un grupo de operaciones | [2.1](#s-agentcard-fields) |
| Card signature | Una entrada en `signatures`: una Firma Web JSON sobre la forma canónica RFC 8785 de la card | [2.3](#s-extended-cards-and-signatures) |
| Context | Una conversación que agrupa tareas y mensajes bajo un `contextId` | [3.5](#s-context-id) |
| Direct reply | Un `Message` que es el resultado entero de un envío, sin tarea | [4.1](#s-send-message) |
| Extended card | Una card más completa que `GetExtendedAgentCard` devuelve a un cliente autenticado | [2.3](#s-extended-cards-and-signatures) |
| Extension | Una adición al protocolo nombrada por una URI, declarada en `capabilities.extensions` y activada con `A2A-Extensions` | [6.2](#s-extensions) |
| History | Los mensajes que guarda una tarea, limitados por `historyLength` | [4.3](#s-get-task-and-list-tasks) |
| In-task authorization | La petición de permiso de un agente a mitad de una tarea. La tarea espera en `TASK_STATE_AUTH_REQUIRED` una respuesta que llega fuera de A2A. | [6.1](#s-security-schemes-and-in-task-authorization) |
| Interface | Una entrada en `supportedInterfaces`: una URL, un protocol binding, una versión de protocolo, y un tenant opcional | [2.1](#s-agentcard-fields) |
| Interrupted state | `TASK_STATE_INPUT_REQUIRED` o `TASK_STATE_AUTH_REQUIRED`. La tarea espera. | [4.2](#s-input-required-and-auth-required) |
| Message | Un turno, con un `messageId`, un `role`, y parts | [3.1](#s-message) |
| Opaque | Oculto al llamante. Un agente opaco solo muestra lo que devuelve. | [1.1](#s-what-a2a-standardizes) |
| Part | La unidad más pequeña de contenido: uno de `text`, `raw`, `url`, o `data` | [3.2](#s-part) |
| Polling | Llamar `GetTask` una y otra vez para seguir una tarea | [4.1](#s-send-message) |
| Protocol binding | Una forma concreta de las operaciones: JSON-RPC, gRPC, o HTTP+JSON | [5.1](#s-json-rpc) |
| Push notification | Un HTTP POST de un `StreamResponse` a un webhook que registró el cliente | [4.6](#s-push-notification-configs) |
| Remote agent | El agente detrás de un endpoint A2A que recibe mensajes y corre tareas | [1.1](#s-what-a2a-standardizes) |
| Security requirement | Una entrada en `securityRequirements`, que mapea nombres de esquemas a los scopes que pide una petición | [6.1](#s-security-schemes-and-in-task-authorization) |
| Security scheme | Una manera nombrada de autenticar, declarada en los `securitySchemes` de una card | [6.1](#s-security-schemes-and-in-task-authorization) |
| Service parameter | Una clave por petición, como `A2A-Version`, enviada como header HTTP o como metadata gRPC | [5.4](#s-version-and-extension-headers) |
| Skill | Una entrada en los `skills` de una card, como `run-tests` | [2.1](#s-agentcard-fields) |
| Status message | El único `message` que puede guardar un `TaskStatus`, como una pregunta o una razón | [3.1](#s-message) |
| Stream | Server-Sent Events, o un stream gRPC, de frames `StreamResponse`. `SubscribeToTask` abre uno sobre una tarea. | [4.5](#s-streaming-and-subscribe-to-task) |
| Task | La unidad de trabajo que un servidor crea por un mensaje, con un `id` y un `TaskState` | [3.4](#s-task-and-task-state) |
| Tenant | Una cadena de ruteo opcional en una interface, copiada a cada petición enviada a esa interface | [5.2](#s-http-json) |
| Terminal state | `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, o `TASK_STATE_REJECTED`. La tarea no vuelve a cambiar nunca. | [4.4](#s-cancel-task-and-terminal-states) |

Sources: spec §1, §1.2, §1.3, §2.2, §3.2.2, §3.2.6, §3.4.1, §3.4.2, §3.7, §4.6, §7.3, §7.6.1, §8.2, §8.3.2, §8.4, §B (research/sources/specification.md); proto TaskState, Role, Message, Part, Artifact, TaskStatus, TaskPushNotificationConfig, AgentCard, AgentCapabilities, AgentExtension, AgentInterface, SecurityRequirement (research/sources/a2a.proto); the definition paragraphs of sections 1.1 to 6.2; capture/planner.py, capture/agents.py, capture/out/05-streaming.events.json