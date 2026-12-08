# contextId

> Un `contextId` agrupa muchas tareas en una conversación, un `taskId` agrupa muchos mensajes en un trabajo, y solo el servidor crea un id de tarea.

`code-reviewer` se detiene a mitad de una revisión y le pregunta a tu planner qué rama base usar. La respuesta debe llegar a esa misma revisión. Más tarde el diff cambia, y el planner quiere una segunda revisión que recuerde la primera. Dos ids llevan esto: el id de tarea para el trabajo y el id de contexto para la conversación.

Al terminar esta sección puedes continuar una tarea, iniciar un seguimiento en el mismo contexto y saber quién crea cada id.

## Dos ids, dos alcances

**Contexto:** un identificador opcional que agrupa tareas y mensajes relacionados {{spec §2.2}}. Tareas y mensajes con el mismo `contextId` deberían contar como una sesión conversacional {{spec §3.4.1}}.

**Id de tarea:** el id de un trabajo con estado. El servidor genera el id de tarea cuando crea una tarea nueva en respuesta a un mensaje {{spec §3.4.2}}. [Message](#s-message) da las reglas para enviarlo de vuelta.

El servidor normalmente también crea el contexto. Un agente puede generar un `contextId` nuevo para un mensaje que no traiga ninguno {{spec §3.4.1}}, y la respuesta debe llevarlo {{spec §3.4.1}}. En el kit, todo primer mensaje no lleva ids, y toda respuesta, incluso la respuesta directa en `02-message-reply.http`, trae un contexto nuevo de vuelta.

Un cliente debería tratar un `contextId` del servidor como un identificador opaco {{spec §3.4.1}}. Detrás del id, el agente puede guardar estado interno, historial de conversación o contexto de LLM a través de muchas interacciones {{spec §3.4.1}}.

Propón tu propio id de contexto solo cuando entiendas cómo lo va a procesar el servidor {{spec §3.4.1}}. Un servidor que no pueda aceptarlo debe rechazar la petición con un error, y no debe generar un `contextId` nuevo para la respuesta {{spec §3.4.1}}. La guía de conceptos describe el id de contexto como un identificador que genera el servidor {{docs key-concepts}}, lo que no deja espacio a una propuesta ([conflicto D28](#s-ref-sources)). Gana la especificación, así que espera cualquiera de las dos respuestas.

## Continuar una tarea

Cuando una tarea te espera, responde en esa misma tarea y envía sus dos ids, como explica [Message](#s-message). [Estados interrumpidos](#s-input-required-and-auth-required) sigue la respuesta de la revisión.

Solo una tarea que no es terminal acepta más mensajes {{spec §3.3.3}}. Un mensaje a una tarea terminada falla con `UnsupportedOperationError`, como muestra [CancelTask y estados terminales](#s-cancel-task-and-terminal-states).

## Un seguimiento es una tarea nueva

Una vez que la revisión se completa, una segunda ronda no puede reabrirla. Un refinamiento debe iniciar una tarea nueva en el mismo `contextId` {{docs life-of-a-task}}. La especificación le da al cliente dos campos para eso. Un cliente puede enviar un `contextId` sin `taskId` para iniciar una tarea nueva en un contexto existente {{spec §3.4.3}}. Un cliente debería usar el campo `referenceTaskIds` del mensaje para apuntar a tareas relacionadas {{spec §3.4.3}}.

Las capturas se detienen antes de un seguimiento así. El servidor del kit aceptaría uno: dado un `contextId` y sin `taskId`, su `send` crea una tarea nueva en ese contexto. [El código del servidor del kit](manuals/a2a-101/capture/a2a_ref.py) lo muestra. [La figura](#fig-context-and-tasks) dibuja la revisión capturada junto al seguimiento que enviaría un cliente a continuación.

```figure
id: fig-context-and-tasks
kind: tree
title: un contexto, dos tareas
claim: La tarea de revisión contiene ambos intercambios de la conversación, y una revisión de seguimiento se une al mismo contexto como tarea nueva, porque la tarea de revisión es terminal.
caption: Lee de arriba abajo: el contexto, sus tareas y el historial de cada tarea en orden. La tarea discontinua y su mensaje muestran lo que envía un cliente a continuación, porque las capturas se detienen antes. Ids acortados a 8 caracteres. From capture/out/06-input-required.http and capture/out/13-history.http.
```

Nada limita un contexto a una tarea a la vez: los agentes pueden crear una tarea separada y paralela por cada mensaje de seguimiento {{docs life-of-a-task}}.

## Lo que guarda el agente

La tarea de revisión guarda sus cuatro mensajes en `history`, y [GetTask y ListTasks](#s-get-task-and-list-tasks) muestra cómo leerlos. No trates ese historial como una transcripción completa, porque el agente decide qué mensajes guarda en el historial de la tarea {{spec §3.7}}. En particular, mensajes de antes de la creación de la tarea pueden faltar en el historial {{spec §3.7}}.

Los contextos tampoco viven para siempre. Un agente puede hacer expirar o limpiar contextos, y debería documentar cualquier política así {{spec §3.4.1}}. Revisa la documentación del agente antes de confiar en un id de contexto viejo.

```takeaways
- No envíes ids en un primer mensaje, luego guarda el `taskId` y el `contextId` que devuelve el servidor.
- Continúa una tarea que no es terminal con sus dos ids en cada mensaje.
- Tras un estado terminal, envía el seguimiento con el mismo `contextId`, sin `taskId`, y la tarea vieja en `referenceTaskIds`.
- Trata los ids de contexto como identificadores opacos que un agente puede hacer expirar.
```

Sources: spec §2.2, §3.3.3, §3.4.1, §3.4.2, §3.4.3, §3.7 (research/sources/specification.md); proto Task (research/sources/a2a.proto); docs docs/topics/key-concepts.md and docs/topics/life-of-a-task.md at v1.0.1; capture/out/02-message-reply.http, 06-input-required.http, 10-cancel.http, 13-history.http; capture/a2a_ref.py