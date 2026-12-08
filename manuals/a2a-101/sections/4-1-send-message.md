# SendMessage

> `SendMessage` transporta un mensaje y una `SendMessageConfiguration`, y el agente responde con un `Message` o un `Task` que, por defecto, es terminal o interrumpido.

Tu planner envía a `code-reviewer` dos mensajes por el mismo método. El primero pregunta qué lenguajes revisa, y la respuesta llega al instante como un mensaje. El segundo lleva un diff, y la respuesta es una tarea con un id, un estado, y más tarde un artifact.

Al terminar esta sección puedes construir una petición `SendMessage` y actuar sobre la forma que vuelva.

## La petición y su configuración

**SendMessageRequest:** un `message`, como lo define [Message](#s-message), un `configuration` opcional, y `metadata` {{proto SendMessageRequest}}. La configuración tiene cuatro campos {{proto SendMessageConfiguration}}:

- `acceptedOutputModes`: los media types que acepta el cliente.
- `taskPushNotificationConfig`: un webhook, como explica [configuraciones de notificaciones push](#s-push-notification-configs).
- `historyLength`: cuánto historial lleva la tarea devuelta.
- `returnImmediately`: si el servidor responde antes de que la tarea se asiente.

Un envío bloquea salvo que `returnImmediately` sea `true`:

```rule
label: el default bloqueante
source: spec §3.2.2
---
La operación debe esperar para devolver hasta que la tarea alcance un estado terminal o un estado interrumpido. Los estados terminales son `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED` y `TASK_STATE_REJECTED`. Los estados interrumpidos son `TASK_STATE_INPUT_REQUIRED` y `TASK_STATE_AUTH_REQUIRED`.
```

En `03-blocking-task.http`, un `SendMessage` sin `configuration` obtiene la tarea `3d8f7801` en `TASK_STATE_COMPLETED`, con todos los artifacts {{spec §3.2.2}}. El cliente nunca ve `TASK_STATE_SUBMITTED` ni `TASK_STATE_WORKING`. La especificación no fija límite de tiempo, y un cliente que hace timeout nunca llega a saber el id de la tarea {{spec §3.4.2}}.

Una frase de la especificación dice lo contrario ([conflicto D2](#s-ref-sources)): la operación debe devolver al instante o bien información de la tarea o bien un mensaje de respuesta {{spec §3.1.1}}. El proto hace de `false` el default {{proto SendMessageConfiguration}}, y el proto es normativo {{spec §1.4}}. El kit y el SDK de referencia bloquean {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}.

Los SDK discrepan sobre si `historyLength` en la configuración recorta la tarea devuelta:

| SDK | `configuration.historyLength` sobre la tarea devuelta |
|---|---|
| a2a-python 1.2.2 | se aplica al `Task` devuelto y a los eventos `task` de un stream, y un valor negativo es `InvalidParamsError` {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}} |
| a2a-go | nunca se aplica, así que la tarea devuelve con su historial almacenado completo {{sdk-go a2asrv/handler.go at v2.6.0}} |
| a2a-java | se aplica al `Task` devuelto y a cada evento `Task` de un stream, y un valor negativo es `InvalidParamsError` {{sdk-java requesthandlers/DefaultRequestHandler.java at v1.4.0.Final}} |
| a2a-js | se aplica a la tarea devuelta y a los payloads `task` de un stream, y 0 o menos omite el historial {{sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0}} |
| a2a-dotnet | el servidor nunca lo lee, así que la tarea devuelve con su historial almacenado completo {{sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2}} |
| a2a-rs | se aplica solo al `Task` devuelto de un envío bloqueante, y un stream lo ignora {{sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1}} |

## Message o Task

`SendMessage` devuelve un `SendMessageResponse` cuyo payload es un `oneof` de dos miembros, `task` y `message` {{proto SendMessageResponse}}. El agente decide, y la especificación no le da ninguna regla. El agente puede crear un `Task` nuevo y procesar el mensaje de forma asíncrona. También puede devolver un `Message` directo para un intercambio simple {{spec §3.1.1}}.

En el kit, `test-runner` y `deployer` crean una tarea por cada mensaje. `code-reviewer` responde con un mensaje cuando la petición no tiene ningún part `text/x-diff` y su texto termina en signo de interrogación ([el código de agente del kit](manuals/a2a-101/capture/agents.py)). Una vez que existe una tarea, la elección terminó: de ahí en adelante, el agente solo devuelve objetos `Task` en respuesta a mensajes {{docs life-of-a-task}}.

Un mensaje es la respuesta completa, sin id que hacer poll, cancelar o suscribir. Lleva un `contextId` {{proto Message}}, así que guárdalo para un seguimiento. Una tarea es un manejador de un trabajo que puede sobrevivir a la llamada. [La figura](#fig-message-or-task) pone lado a lado las dos respuestas de `code-reviewer`. `SendStreamingMessage` hace la misma elección en su primer evento, como muestra [SendStreamingMessage y SubscribeToTask](#s-streaming-and-subscribe-to-task).

```figure
id: fig-message-or-task
kind: decision
title: un método, dos formas de resultado
claim: El mismo `SendMessage` a `code-reviewer` devuelve un mensaje para una pregunta y una tarea para un diff, y solo la tarea le da al cliente algo que seguir.
caption: Lee de arriba abajo. La lógica propia del agente escoge la forma, aquí la regla review_quick del código de agente del kit. A la izquierda, la respuesta de mensaje capturada. A la derecha, la tarea input-required capturada. Los ids se acortan a 8 caracteres.
```

## Devolver al instante y hacer poll con GetTask

**returnImmediately:** un booleano en `SendMessageConfiguration` que le pide al servidor responder en cuanto existe la tarea. La operación debe devolver justo después de crear la tarea, incluso mientras el trabajo sigue {{spec §3.2.2}}. El flag no tiene efecto en una respuesta `Message` directa, en operaciones de streaming, ni en configuraciones de notificaciones push {{spec §3.2.2}}.

**Polling:** leer una tarea con `GetTask` hasta que su estado te diga para. En `04-polling.http` el kit envía con `returnImmediately`, luego hace poll de la tarea `d0c28826` dos veces con `historyLength` 0:

```listing
title: un envío que devuelve al instante, luego dos polls
source: capture/out/04-polling.http
lang: json
note: El envío y la primera petición GetTask están recortados a sus líneas clave. La segunda petición GetTask coincide con la primera salvo su id JSON-RPC. Cada respuesta está recortada a su estado, y el primer poll también muestra su único part de log.
---
    "configuration": {
      "returnImmediately": true
    }
…
        "state": "TASK_STATE_SUBMITTED",
…
  "method": "GetTask",
  "params": {
    "id": "d0c28826-28b8-4b15-8b53-4e01ae7a5a3c",
    "historyLength": 0
  }
…
      "state": "TASK_STATE_WORKING",
…
            "text": "collected 12 items\n"
…
      "state": "TASK_STATE_COMPLETED",
```

El envío devuelve `TASK_STATE_SUBMITTED`, mientras que los ejemplos de la especificación nombran `TASK_STATE_WORKING` y `TASK_STATE_INPUT_REQUIRED` {{spec §3.2.2}}, así que bifurca según el estado que obtengas. El primer poll encuentra `TASK_STATE_WORKING` y un part de log. El segundo encuentra `TASK_STATE_COMPLETED` con todos los artifacts. [La figura](#fig-blocking-and-return) pone la llamada bloqueante junto a la devolución inmediata y sus dos polls.

```figure
id: fig-blocking-and-return
kind: timeline
title: una llamada bloqueante y una llamada que devuelve al instante
claim: Un envío bloqueante mantiene una petición abierta hasta que la tarea se completa, mientras que `returnImmediately` responde en `TASK_STATE_SUBMITTED` y deja al cliente a hacer poll.
caption: Las dos tareas se alinean en la petición y recorren los mismos estados en el reloj del kit. Los cuadrados rellenos son estados que una respuesta mostró al cliente, y los cuadrados huecos son estados que nunca vio. Las marcas verdes son actualizaciones de artifact, y las barras violetas son peticiones abiertas. From capture/out/03-blocking-task.http and 04-polling.http.
```

## Bifurcación según el resultado

El planner del kit comprueba qué miembro está presente antes de tocar ninguno:

```listing
title: la bifurcación del planner sobre un resultado de SendMessage
source: capture/planner.py
lang: python
note: El inicio del loop en Planner.delegate. Los estados interrumpidos se manejan debajo de este recorte.
---
        while True:
            if "error" in reply:
                self.note(f"  error {reply['error']['code']}: {reply['error']['message']}")
                return None
            result = reply["result"]
            if "message" in result:
                self.note("  direct reply, no task to follow")
                return result["message"]
            task = result["task"] if "task" in result else result
            state = task["status"]["state"]
            self.note(f"  task {task['id'][:8]} is {state}")
            if state in TERMINAL:
                return task
```

El planner revisa `error` primero, porque los errores JSON-RPC llegan dentro de una respuesta HTTP 200. Luego revisa `message` y para. Solo entonces bifurca según el estado de la tarea, como lo define [Task, TaskStatus y TaskState](#s-task-and-task-state). [Un cliente](#s-a-client) recorre el resto de este loop.

```takeaways
- Comprueba `message` y `task` en cada resultado de `SendMessage`, y nunca asumas una forma para un agente.
- Pon `returnImmediately: true` siempre que planees hacer poll, suscribirte o esperar un webhook.
- Bifurca según el estado de cada respuesta, incluido un `TASK_STATE_SUBMITTED` temprano de un envío bloqueante.
```

Sources: spec §1.4, §3.1.1, §3.2.2, §3.4.2 (research/sources/specification.md); proto SendMessageRequest, SendMessageConfiguration, SendMessageResponse, Message (research/sources/a2a.proto); docs docs/topics/life-of-a-task.md at v1.0.1; sdk src/a2a/server/request_handlers/default_request_handler_v2.py (a2a-python 1.2.2); sdk-go a2asrv/handler.go at v2.6.0; sdk-java server-common/src/main/java/org/a2aproject/sdk/server/requesthandlers/DefaultRequestHandler.java at v1.4.0.Final; sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0; sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2; sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1; capture/out/02-message-reply.http, 03-blocking-task.http, 04-polling.http, 06-input-required.http; capture/agents.py, capture/planner.py