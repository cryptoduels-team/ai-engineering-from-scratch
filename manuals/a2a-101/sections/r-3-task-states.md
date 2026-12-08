# Estados de tarea

> Nueve valores describen una tarea, y si el actual está activo, interrumpido, o terminal le dice al cliente qué puede hacer después.

El proto marca cuatro estados como terminales y dos como interrumpidos {{proto TaskState}}. Ni él ni la prosa dan una tabla de transiciones, así que el agente decide el orden. Un `SendMessage` bloqueante devuelve en un estado terminal o interrumpido {{spec §3.2.2}}. [Task, TaskStatus y TaskState](#s-task-and-task-state) clasifica los valores y reúne las transiciones que hace el kit. [Estados interrumpidos](#s-input-required-and-auth-required) y [CancelTask y estados terminales](#s-cancel-task-and-terminal-states) explican el siguiente paso del cliente.

| State | Class | Set by | The client does next |
|---|---|---|---|
| TASK_STATE_UNSPECIFIED | none | Nobody: the zero value | Treat it, and any unknown name, as an error. |
| TASK_STATE_SUBMITTED | active | The server, on creation | Wait, poll, or subscribe. |
| TASK_STATE_WORKING | active | The agent, while it works | As for a submitted task |
| TASK_STATE_INPUT_REQUIRED | interrupted | The agent, with a question | Answer with a new message that carries the same `taskId` and `contextId`. |
| TASK_STATE_AUTH_REQUIRED | interrupted | The agent, for an authorization | Pass the request to whoever approves it, outside A2A, and subscribe, register a webhook, or poll. |
| TASK_STATE_COMPLETED | terminal | The agent, when the work is done | Read the artifacts for the result. Follow up in a new task with `referenceTaskIds`. |
| TASK_STATE_FAILED | terminal | The agent, unable to do the work | Read the status message, fix the input, and start a new task. |
| TASK_STATE_CANCELED | terminal | The agent, after `CancelTask` | Start a new task in the same context. |
| TASK_STATE_REJECTED | terminal | The agent, refusing the task | Stop the loop, and follow the status message. |

Hasta que termina una tarea, `CancelTask` le pide al servidor detenerla, y el éxito no está garantizado {{spec §3.1.5}}. Una tarea terminal no cambia nunca. Un mensaje en su `taskId` y `SubscribeToTask` fallan con `UnsupportedOperationError`, y `CancelTask` falla con `TaskNotCancelableError` {{spec §3.1.1}} {{spec §3.1.5}} {{spec §3.1.6}}. `GetTask` aun la devuelve mientras el servidor la conserve {{spec §3.1.3}}.

Un stream debe cerrarse cuando la tarea alcanza un estado terminal {{spec §3.1.2}}. En un estado interrumpido las fuentes discrepan ([conflicto D3](#s-ref-sources-the-conflict-register)). El kit cierra su stream en `TASK_STATE_INPUT_REQUIRED` y lo mantiene abierto a través de `TASK_STATE_AUTH_REQUIRED`, como lista el README del kit. Así que tras cualquier cierre, llama a `GetTask` y actúa según el estado que devuelva.

Sources: proto TaskState (research/sources/a2a.proto); spec §3.1.1, §3.1.2, §3.1.3, §3.1.5, §3.1.6, §3.2.2, §3.3.2, §3.4.3, §7.6.1, §7.6.2 (research/sources/specification.md); docs life-of-a-task (research/sources/docs.md); research/brief-spec.md sections 4.1 to 4.5, 5.4 and 12.2; manuals/a2a-101/capture/README.md; capture/out/03-blocking-task.http, 04-polling.http, 05-streaming.http, 06-input-required.http, 07-auth-required.http, 08-rejected.http, 09-failed.http, 10-cancel.http