# Un servidor

> Un servidor es una card, un handler por binding, tres revisiones antes de cualquier trabajo, un executor, un almacén de tareas acotado por dueño, y una cola de eventos que alimenta streams y webhooks.

Los tres agentes del kit vienen de [un archivo](manuals/a2a-101/capture/a2a_ref.py) de 675 líneas, escrito solo con la biblioteca estándar de Python. Cada agente sirve una card, responde los dos bindings JSON, corre su propia lógica en un hilo, y guarda sus tareas en un diccionario. Al terminar esta sección puedes nombrar cada parte que debe construir un servidor, y encontrarla en ese archivo y en el SDK de referencia.

[La figura](#fig-server-parts) sigue un `SendStreamingMessage` por esas partes, desde la petición HTTP hasta los frames del stream y el POST del webhook.

```figure
id: fig-server-parts
kind: structure
title: las partes de un servidor, en el orden en que las encuentra una petición
claim: Una petición pasa autenticación, la revisión de versión, y la revisión de capacidad antes de que Agent.send almacene una tarea, y luego cada evento sale por un solo broadcast.
caption: Lee la columna izquierda de arriba abajo. Cada caja es un método del servidor del kit. Las cajas rosadas de la derecha son los errores que devuelve cada revisión, con sus códigos JSON-RPC de la captura de errores. From capture/a2a_ref.py.
```

## La card y un handler por binding

**Ruta de la card:** el `GET` en `/.well-known/agent-card.json` que devuelve la card {{spec §8.2}}. El `Handler.do_GET` del kit la responde desde `published_card`. El `create_agent_card_routes` del SDK sirve la misma ruta, nombrada por `AGENT_CARD_WELL_KNOWN_PATH` {{sdk src/a2a/server/routes/agent_card_routes.py}} {{sdk src/a2a/utils/constants.py}}.

**Handler de binding:** un punto de entrada por binding, que parsea la petición, corre las revisiones, y llama a los mismos métodos del agente. El kit tiene `Handler.jsonrpc` en `/a2a/jsonrpc` y `Handler.rest` bajo `/a2a/rest/`, y ningún gRPC, como explica [gRPC](#s-grpc). El SDK tiene `create_jsonrpc_routes`, `create_rest_routes`, y `GrpcHandler` {{sdk src/a2a/server/routes/jsonrpc_routes.py}} {{sdk src/a2a/server/routes/rest_routes.py}} {{sdk src/a2a/server/request_handlers/grpc_handler.py}}. Los tres llaman a un `DefaultRequestHandler`, que es `DefaultRequestHandlerV2` {{sdk src/a2a/server/request_handlers/__init__.py}}.

```listing
title: el handler JSON-RPC, del token a los dos primeros métodos
source: capture/a2a_ref.py
lang: python
note: La cabecera del método jsonrpc y su rama de error. Las otras nueve ramas de método están recortadas.
---
    def jsonrpc(self, raw):
        request_id = None
        if not self.authenticate():
            return None
        try:
            try:
                request = json.loads(raw)
            except ValueError:
                raise A2AError("JSONParseError")
            if not isinstance(request, dict) or request.get("jsonrpc") != "2.0" or "method" not in request:
                raise A2AError("InvalidRequestError")
            request_id = request.get("id")
            self.check_version()
            method = request["method"]
            params = request.get("params") or {}
            agent = self.agent
            if method == "SendMessage":
                return self.write_json(200, {"jsonrpc": "2.0", "id": request_id, "result": agent.send(params)}, "application/json")
            if method == "SendStreamingMessage":
                if not agent.card["capabilities"].get("streaming"):
                    raise A2AError("UnsupportedOperationError")
                stream = queue.Queue()
                agent.send(params, stream)
                self.open_stream()
                return self.pump(stream, lambda event: {"jsonrpc": "2.0", "id": request_id, "result": event})
            …
        except A2AError as error:
            return self.write_json(200, {"jsonrpc": "2.0", "id": request_id, "error": error.jsonrpc()}, "application/json")
```

## Tres revisiones antes de cualquier trabajo

La autenticación corre primero. El `authenticate` del kit responde HTTP 401 con un desafío `WWW-Authenticate` antes de cualquier método, solo en el deployer. El SDK no revisa credencial él mismo: `ServerCallContext.user` viene del middleware del framework web {{sdk src/a2a/server/routes/common.py}}. [Esquemas de seguridad](#s-security-schemes-and-in-task-authorization) dice qué revisar.

La revisión de versión corre segunda. `check_version` acepta exactamente `1.0` y lanza `VersionNotSupportedError` para cualquier otra cosa, porque un agente debe leer un valor vacío como versión 0.3 {{spec §3.6.2}}. El decorador `validate_version` del SDK envuelve cada método del dispatcher JSON-RPC y REST y compara la versión major {{sdk src/a2a/utils/version_validator.py}}. No envuelve el servicer gRPC. [El header de versión](#s-version-and-extension-headers) da las reglas y el comportamiento de cada SDK.

La revisión de capacidad corre tercera. Antes de un stream o una operación de push, el kit lee `card["capabilities"]` y lanza `UnsupportedOperationError` o `PushNotificationNotSupportedError` {{spec §3.3.4}}. El SDK hace lo mismo con un decorador `validate` en `on_message_send_stream` y en los métodos de push {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}.

## El executor y el almacén de tareas

**Executor:** el código que corre el agente para una petición y emite sus eventos. El `Agent.send` del kit valida el mensaje, crea la tarea en `TASK_STATE_SUBMITTED`, y arranca `Agent.work` en un hilo. `work` llama a `behavior`, la lógica propia del agente, y aplica cada evento que yields. El `AgentExecutor.execute` del SDK recibe un `RequestContext` y un `EventQueue`, y regresa cuando el trabajo termina o la tarea entra en un estado interrumpido {{sdk src/a2a/server/agent_execution/agent_executor.py}} {{sdk src/a2a/server/agent_execution/context.py}}.

Lo que llama el executor se mantiene oculto del cliente. [La figura](#fig-a2a-and-tools) dibuja esa línea para los tres agentes del kit.

```figure
id: fig-a2a-and-tools
kind: layers
title: A2A entre agentes, tools dentro de cada uno
claim: El planner solo ve la card y el endpoint de cada agente, mientras cada agente llama su propia lógica y tools por debajo de una línea que A2A nunca cruza.
caption: Lee de arriba abajo. Sobre la línea discontinua está lo que el planner ve por A2A. Debajo está lo que cada agente corre por su cuenta, que el kit simula en Python. From capture/agents.py and capture/out/01-agent-cards.http.
```

**Almacén de tareas:** el registro de cada tarea, leído por `GetTask`, `ListTasks`, y cada mensaje de seguimiento. El `Agent.tasks` del kit es un diccionario sin dueño, y el bearer token del deployer es su única guarda. El `TaskStore` del SDK tiene `save`, `get`, `list`, y `delete`, cada uno dado el `ServerCallContext` {{sdk src/a2a/server/tasks/task_store.py}}. `InMemoryTaskStore` clavea las tareas por dueño, y el `OwnerResolver` por defecto devuelve `context.user.user_name` {{sdk src/a2a/server/owner_resolver.py}} {{sdk src/a2a/server/tasks/inmemory_task_store.py}}. La tarea de otro llamante es entonces `TaskNotFoundError`, pero todo llamante sin nombre de usuario comparte un alcance. Un servidor debe revisar la autorización en cada petición de operación A2A {{spec §13.1}}, así que el integrador añade el middleware, como muestra [esquemas de seguridad](#s-security-schemes-and-in-task-authorization) para cada SDK.

## Una cola de eventos para streams y webhooks

El `Agent.apply` del kit actualiza el registro de la tarea. El `Agent.broadcast` luego pone una copia del evento en cada cola de suscriptores y llama a `deliver` por cada configuración de push. `Handler.pump` lee una cola de suscriptores y escribe cada evento como un frame `data:`. `broadcast` cierra el stream en un estado terminal o `TASK_STATE_INPUT_REQUIRED`, y `deliver` hace POST del evento a la URL del webhook con `X-A2A-Notification-Token`.

El `ActiveTask` del SDK hace lo mismo con dos colas. El executor escribe en `_event_queue_agent`. Un consumidor la lee, guarda la tarea, reenvía cada evento a `_event_queue_subscribers`, y llama a `PushNotificationSender.send_notification` {{sdk src/a2a/server/agent_execution/active_task.py}} {{sdk src/a2a/server/tasks/push_notification_sender.py}}. [Streaming](#s-streaming-and-subscribe-to-task) y [configuraciones de notificaciones push](#s-push-notification-configs) muestran ambas rutas frame por frame.

```takeaways
- Sirve la card en `/.well-known/agent-card.json`, y rutea cada binding por las mismas revisiones.
- Revisa la credencial, el header `A2A-Version`, y los flags de capacidad antes de que arranque el executor.
- Clavea el almacén de tareas por dueño, y responde `TaskNotFoundError` fuera de ese alcance.
- Escribe cada evento a una cola que alimente los streams abiertos y los POST de webhook.
```

Sources: spec §3.3.4, §3.6.2, §8.2, §13.1 (research/sources/specification.md); sdk src/a2a/server/routes/agent_card_routes.py, src/a2a/utils/constants.py, src/a2a/server/routes/jsonrpc_routes.py, src/a2a/server/routes/rest_routes.py, src/a2a/server/routes/common.py, src/a2a/server/request_handlers/grpc_handler.py, src/a2a/server/request_handlers/__init__.py, src/a2a/server/request_handlers/default_request_handler_v2.py, src/a2a/utils/version_validator.py, src/a2a/server/agent_execution/agent_executor.py, src/a2a/server/agent_execution/context.py, src/a2a/server/agent_execution/active_task.py, src/a2a/server/tasks/task_store.py, src/a2a/server/tasks/inmemory_task_store.py, src/a2a/server/owner_resolver.py, src/a2a/server/tasks/push_notification_sender.py at a2a-python 1.2.2; capture/a2a_ref.py, capture/agents.py, capture/README.md; capture/out/01-agent-cards.http, 11-errors.http