# Message

> Un `Message` es un turno en una conversación, y su `role` y sus tres ids dicen hacia dónde viaja y qué tarea continúa.

El planner envía a `code-reviewer` un diff para revisar. El revisor pregunta contra qué rama base comparar, el planner responde `main`, y el revisor termina la tarea con dos hallazgos.

Al terminar esta sección puedes construir un mensaje válido y fijar sus ids para continuar una tarea.

## messageId, role y parts

**Message:** una unidad de comunicación entre el cliente y el servidor {{proto Message}}. Tiene ocho campos, y solo `messageId`, `role` y `parts` son REQUIRED {{proto Message}}. La lista `parts` debe contener al menos un elemento {{spec §5.7}}, y [Part](#s-part) explica qué guarda un part.

[La figura](#fig-message-fields) pone en fila tres mensajes de esa revisión y nombra quién fija cada campo.

```figure
id: fig-message-fields
kind: structure
title: quién fija cada campo de un mensaje
claim: Un mensaje lleva un id que genera quien lo envía, mientras que su `contextId` y su `taskId` vienen del servidor y el cliente los refleja para continuar.
caption: Las columnas son tres mensajes de la captura input-required, en el orden en que se enviaron. La columna derecha nombra quién fija cada campo. Ids acortados a 8 caracteres.
```

Quien envía el mensaje crea el `messageId` {{proto Message}}. El kit rechaza un mensaje sin él, como muestra [Errores](#s-errors). Las muestras de la spec en §11.2 y §6.3 dejan fuera `messageId` {{spec §11.2}} {{spec §6.3}}, así que nunca copies una muestra tal cual ([conflicto D23](#s-ref-sources)).

**Role:** la dirección en la que viaja un mensaje. El valor `ROLE_USER` marca un mensaje del cliente al servidor {{proto Role}}, y `ROLE_AGENT` marca uno del servidor al cliente {{proto Role}}. El planner es un agente, y aun así sus mensajes a `code-reviewer` llevan `ROLE_USER`, porque allí es el cliente.

El glosario de §2.2 todavía escribe los roles como "user" y "agent" {{spec §2.2}} {{spec §5.5}} ([conflicto D35](#s-ref-sources)). La spec no nombra ningún error para un cliente que envía `ROLE_AGENT`, y el kit responde `-32602`, como lista [el README del kit](manuals/a2a-101/capture/README.md).

## contextId y taskId

Un mensaje del cliente sin ninguno de los dos ids empieza algo nuevo. Los mensajes del servidor llevan entonces el `contextId` que generó, más el `taskId` de cualquier tarea que cree {{proto Message}}. La respuesta directa en `02-message-reply.http` lleva un `contextId` y ningún `taskId`, porque el revisor respondió sin crear una tarea:

```listing
title: un mensaje del servidor con contexto y sin tarea
source: capture/out/02-message-reply.http
lang: json
note: El resultado del único intercambio del archivo, completo.
---
  "result": {
    "message": {
      "messageId": "3b4b1206-4b6f-467f-b735-2d7e4f7f4bcd",
      "contextId": "dc423c62-d5f4-48e5-82c0-4963b9bc4334",
      "role": "ROLE_AGENT",
      "parts": [
        {
          "text": "I review unified diffs in Python, TypeScript and Go. Send the diff as a text/x-diff part and name the base branch."
        }
      ]
    }
  }
```

Para continuar una tarea, el cliente copia ambos ids de la tarea en su siguiente mensaje, como hace la respuesta del planner:

```listing
title: la respuesta del planner, con ambos ids copiados de la tarea
source: capture/out/06-input-required.http
lang: json
note: El mensaje del intercambio 2, completo.
---
    "message": {
      "messageId": "096d3737-42f9-4039-8320-a4737c2b3abe",
      "contextId": "49c5a238-4158-455d-8d63-b2cb39c0ecac",
      "taskId": "e5c95b09-6d4b-4b3b-8693-91e81472d12f",
      "role": "ROLE_USER",
      "parts": [
        {
          "text": "main"
        }
      ]
    }
```

Tres reglas gobiernan esos dos ids:

- **Un `taskId` de cliente debe nombrar una tarea viva.** Un `taskId` que un cliente pone en un mensaje debe referirse a una tarea que existe {{spec §3.4.2}}. Un id desconocido recibe `TaskNotFoundError`, y [CancelTask y estados terminales](#s-cancel-task-and-terminal-states) cubre una tarea terminada.
- **Los dos ids deben coincidir.** Un agente debe rechazar un mensaje cuyo `contextId` y `taskId` no coincidan {{spec §3.4.3}}. La spec no nombra ningún error para esto, y tanto el kit como el SDK de referencia responden `-32602` {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}.
- **El contexto sigue a la tarea.** Cuando un mensaje tiene solo un `taskId`, el agente debe tomar el `contextId` de esa tarea {{spec §3.4.3}}. El kit lo hace, y la tabla de abajo dice qué hace cada SDK.

Un mensaje con un `contextId` y sin `taskId` inicia una tarea nueva en esa conversación, como muestra [contextId](#s-context-id).

## Qué hacen los SDK con los ids

Las operaciones Send Message pueden ser idempotentes, y un agente puede usar el `messageId` para encontrar mensajes duplicados {{spec §3.3.1}}. Así que un reintento de un envío que hizo timeout puede reutilizar el mismo `messageId`. Ningún SDK rechaza un id repetido, y sin un `taskId` cada uno crea otra tarea para él.

| SDK | Mensaje con solo `taskId` | Mismo `messageId` enviado dos veces a una tarea |
|---|---|---|
| Python 1.2.2 | No lee la tarea y estampa un `contextId` nuevo en el mensaje {{sdk src/a2a/server/agent_execution/context.py}} | Aceptado. El historial omite una segunda copia, y el agente corre de nuevo {{sdk src/a2a/server/agent_execution/active_task.py}} |
| Go v2.6.0 | El contexto del agente recibe el `contextId` de la tarea, y el mensaje almacenado queda como se envió {{sdk-go a2asrv/agentexec.go at v2.6.0}} | Aceptado. El historial omite una segunda copia, y el agente corre de nuevo {{sdk-go a2asrv/agentexec.go at v2.6.0}} |
| Java v1.4.0.Final | El contexto del agente y sus eventos reciben el `contextId` de la tarea, y el mensaje almacenado queda como se envió {{sdk-java server-common/src/main/java/org/a2aproject/sdk/server/requesthandlers/DefaultRequestHandler.java at v1.4.0.Final}} | Aceptado. El mensaje se añade de nuevo al historial, y el agente corre de nuevo {{sdk-java server-common/src/main/java/org/a2aproject/sdk/server/tasks/TaskManager.java at v1.4.0.Final}} |
| JS v1.3.0 | El contexto del agente y su copia del mensaje reciben el `contextId` de la tarea, y el mensaje almacenado queda como se envió {{sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0}} | Aceptado. El mensaje se añade de nuevo al historial, y el agente corre de nuevo {{sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0}} |
| .NET v1.0.0-preview2 | El contexto del agente recibe el `contextId` de la tarea, y el mensaje almacenado queda como se envió {{sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2}} | Aceptado. El mensaje se añade de nuevo al historial, y el handler corre de nuevo {{sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2}} |
| Rust a2a-server-lf-v0.5.1 | El contexto del executor recibe el `contextId` de la tarea, y el mensaje almacenado queda como se envió {{sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1}} | Aceptado. El mensaje se añade de nuevo al historial, y el executor corre de nuevo {{sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1}} |

Cinco SDK infieren el contexto para el agente y guardan el mensaje como se envió, y el SDK de referencia genera uno nuevo. Envía los dos ids, y la diferencia nunca te llega.

## Campos opcionales y el mensaje de status

Ningún mensaje de las capturas del kit fija estos tres:

- **`referenceTaskIds`** lista los ids de las tareas a las que el mensaje apunta para más contexto {{proto Message}}.
- **`extensions`** lista las URIs de las extensiones que están presentes en el mensaje o que le añadieron algo {{proto Message}}, y [extensiones](#s-extensions) las cubre.
- **`metadata`** es un objeto JSON de forma libre {{proto Message}}.

**Mensaje de status:** el único `message` que puede guardar un `TaskStatus`, las palabras del agente dentro de una tarea {{proto TaskStatus}}. La pregunta del revisor era un mensaje de status, y los hallazgos en sí llegan en el artifact `review.json`, como explica [lo que estandariza A2A](#s-what-a2a-standardizes).

```takeaways
- Genera un `messageId` nuevo para cada mensaje que envíes, y reutilízalo solo para reintentar el mismo mensaje.
- Envía `ROLE_USER` desde el cliente y `ROLE_AGENT` desde el servidor, sea quien sea la parte.
- Copia tanto el `taskId` como el `contextId` de la tarea en cada seguimiento. El SDK de referencia no infiere el contexto.
```

Sources: proto Message, Role, TaskStatus (research/sources/a2a.proto); spec §2.2, §3.3.1, §3.4.2, §3.4.3, §5.5, §5.7, §6.3, §11.2 (research/sources/specification.md); sdk src/a2a/server/agent_execution/active_task.py, src/a2a/server/agent_execution/context.py, src/a2a/server/request_handlers/default_request_handler_v2.py; sdk-go a2asrv/agentexec.go at v2.6.0; sdk-java server-common/src/main/java/org/a2aproject/sdk/server/requesthandlers/DefaultRequestHandler.java, server-common/src/main/java/org/a2aproject/sdk/server/tasks/TaskManager.java at v1.4.0.Final; sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0; sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2; sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1; capture/README.md; capture/out/02-message-reply.http, 06-input-required.http
