# HTTP+JSON

> HTTP+JSON nombra cada operación con un verbo y una ruta de las anotaciones `google.api.http` del proto, y envía los mensajes de petición y respuesta como cuerpos JSON simples.

El planner repite su primera ejecución de pruebas sobre la segunda interface de `test-runner`, `http://localhost:41241/a2a/rest` con el binding `HTTP+JSON`. Responden el mismo agente y el mismo almacén de tareas, en `16-rest-binding.http`, y solo el envelope difiere de `03-blocking-task.http`.

Al terminar esta sección puedes mapear cualquier operación a su ruta, fijar su content type, y enviar un `tenant` cuando la card lo pida.

## Rutas desde el proto

Cada rpc de `A2AService` lleva un `option (google.api.http)` con un verbo y una plantilla de ruta {{proto A2AService}}, y §11.3 lista las mismas rutas {{spec §11.3}}. Una operación con cuerpo de petición es un `POST` con `body: "*"`: `/message:send`, `/message:stream`, `/tasks/{id}:cancel`, y `/tasks/{task_id}/pushNotificationConfigs`. Las lecturas son `GET`, y el borrado de configuración es `DELETE`. [Operaciones por binding](#s-ref-operations-by-binding) da las once rutas con sus mensajes.

Para subscribe el proto dice `get: "/tasks/{id=*}:subscribe"` {{proto A2AService}}, y §5.3 y §11.3.2 dicen `POST /tasks/{id}:subscribe` {{spec §5.3}} {{spec §11.3.2}} ([conflicto D1](#s-ref-sources)). El servidor del SDK de referencia acepta ambos verbos, y su cliente envía `POST` {{sdk src/a2a/server/routes/rest_routes.py}} {{sdk src/a2a/client/transports/rest.py}}. Los servidores Java y .NET aceptan solo `POST` {{sdk-java reference/rest/src/main/java/org/a2aproject/sdk/server/rest/quarkus/A2AServerRoutes.java at v1.4.0.Final}} {{sdk-dotnet src/A2A.AspNetCore/A2AEndpointRouteBuilderExtensions.cs at v1.0.0-preview2}}. Así que acepta ambos en un servidor, y envía `POST` desde un cliente.

```listing
title: SendMessage sobre HTTP+JSON, sin envelope
source: capture/out/16-rest-binding.http
lang: http
note: Host y el resto de ambos cuerpos están recortados. Sobre JSON-RPC la misma respuesta queda bajo result, en 03-blocking-task.http.
---
POST /a2a/rest/message:send HTTP/1.1
A2A-Version: 1.0
Content-Type: application/a2a+json

{
  "message": {
    "messageId": "48f165d5-7b00-47f4-b81e-f86f5c8cc1ab",
    "role": "ROLE_USER",
…
HTTP/1.1 200 OK
Content-Type: application/a2a+json

{
  "task": {
    "id": "bbfb9ea5-50ea-4441-b991-2a8ba0d6f3f3",
    "contextId": "41c0d462-fed8-4f6b-8569-6c9afe9497c3",
…
```

## Parámetros de query y content types

`GET` y `DELETE` no llevan cuerpo, así que sus campos de petición viajan como parámetros de ruta o de query {{spec §11.5}}, en camelCase. `GetTask` pone el `id` de la tarea en la ruta y `historyLength` en la query. `ListTasks` toma `contextId`, `status`, `pageSize`, `pageToken`, `historyLength`, `statusTimestampAfter`, e `includeArtifacts` {{proto ListTasksRequest}} {{spec §11.5}}. Un objeto anidado no puede ir en una query string, así que esa petición debe ser un `POST` {{spec §11.5}}. [La figura](#fig-two-json-bindings) pone ambas operaciones junto a su forma JSON-RPC.

```figure
id: fig-two-json-bindings
kind: comparison
title: SendMessage y GetTask en dos bindings JSON
claim: JSON-RPC hace POST de cada operación a una URL y la nombra en el cuerpo, HTTP+JSON la nombra con un verbo y una ruta, y gRPC llama un rpc.
caption: Cada fila es una operación, encabezada por su línea rpc de a2a.proto. Las negritas marcan dónde nombra cada binding la operación, y la tipografía en cursiva nombra el mensaje que llena ese lugar. A la izquierda, las capturas blocking-task y polling. A la derecha, la captura HTTP+JSON. Ids acortados a 8 caracteres.
```

Las peticiones y respuestas deberían usar `application/a2a+json` {{spec §11.1}}, y el kit lo envía en cada cuerpo. El SDK de referencia envía sus errores como `application/json` {{sdk src/a2a/utils/error_handlers.py}}, y los servidores Java y Go envían cada cuerpo así {{sdk-java transport/rest/src/main/java/org/a2aproject/sdk/transport/rest/handler/RestHandler.java at v1.4.0.Final}} {{sdk-go a2asrv/rest.go at v2.6.0}}. Así que envía `application/a2a+json`, y acepta ambos tipos cuando leas.

## Streams y errores

Un stream es la misma respuesta `text/event-stream` que en JSON-RPC {{spec §11.7}}. Cada línea `data:` guarda el `StreamResponse` solo, sin envelope. Ninguna captura registra un stream en este binding, así que [streaming y suscripción](#s-streaming-and-subscribe-to-task) muestra los frames de JSON-RPC.

Un error usa el código de status HTTP y la forma JSON de `google.rpc.Status` en un objeto `error` {{spec §11.6}}. Los intercambios 3 y 4 del registro muestran dos, y [Errores](#s-errors) lee ese cuerpo.

## El campo tenant

**Tenant:** una cadena opaca opcional en una interface que rutea las peticiones a un agente {{proto AgentInterface}}, o a un tenant cuando varios agentes comparten un endpoint. El mismo campo `tenant` está en los diez mensajes de petición, desde `SendMessageRequest` hasta `GetExtendedAgentCardRequest` {{proto SendMessageRequest}} {{proto GetExtendedAgentCardRequest}}. Un cliente copia el valor de la card en cada petición, y debe dejar el campo fuera cuando la entrada no fija `tenant` {{spec §8.3.2}}. El protocolo no le da formato al valor, y ninguna card del kit fija uno.

Aquí el valor también puede viajar en la ruta. Cada rpc tiene una segunda forma `google.api.http` con un prefijo `/{tenant}`, como `post: "/{tenant}/message:send"` {{proto A2AService}}. Solo el proto lista estas rutas, y §5.3, §11.3, y §11.5 muestran las simples {{spec §11.3}}. En JSON-RPC el valor es `params.tenant`, y en gRPC es el campo del mensaje. La guía de migración describe esto como tenant scoping integrado en las peticiones gRPC {{docs whats-new-v1}}, lo cual lo subestima.

La guía del proyecto nombra tres claves de ruteo para varios agentes en un host: un prefijo de URL, la credencial, y el campo `tenant` {{docs multi-tenancy}}. Un despliegue puede usar más de una de ellas {{docs multi-tenancy}}.

El cliente del SDK de referencia envuelve el transporte en un `TenantTransportDecorator` cuando la interface escogida fija un tenant {{sdk src/a2a/client/client_factory.py}} {{sdk src/a2a/client/transports/tenant_decorator.py}}. Su transporte HTTP+JSON pone el valor en el prefijo de la ruta {{sdk src/a2a/client/transports/rest.py}}. Su servidor monta cada ruta de nuevo bajo `/{tenant}`, copia el valor al contexto de la llamada, y nunca lo compara con la card {{sdk src/a2a/server/routes/rest_routes.py}} {{sdk src/a2a/server/routes/rest_dispatcher.py}}. El agente lee `RequestContext.tenant` y decide qué significa {{sdk src/a2a/server/agent_execution/context.py}}.

```takeaways
- Construye cada ruta desde la anotación `google.api.http` del proto, y acepta `GET` y `POST` en `:subscribe`.
- Envía `application/a2a+json`, y acepta `application/json` también cuando leas.
- Pon los campos de un `GET` o `DELETE` en la ruta o la query string, en camelCase.
- Copia el `tenant` de la interface en cada petición, y omítelo cuando la card no fije uno.
```

Sources: spec §5.3, §8.3.2, §11.1, §11.3, §11.3.2, §11.5, §11.6, §11.7 (research/sources/specification.md); proto A2AService, AgentInterface, SendMessageRequest, GetTaskRequest, ListTasksRequest, GetExtendedAgentCardRequest (research/sources/a2a.proto); docs multi-tenancy, whats-new-v1 (research/sources/docs.md); sdk src/a2a/server/routes/rest_routes.py, src/a2a/server/routes/rest_dispatcher.py, src/a2a/server/agent_execution/context.py, src/a2a/client/client_factory.py, src/a2a/client/transports/tenant_decorator.py, src/a2a/client/transports/rest.py, src/a2a/utils/error_handlers.py (a2a-python 1.2.2); sdk-java reference/rest/src/main/java/org/a2aproject/sdk/server/rest/quarkus/A2AServerRoutes.java, transport/rest/src/main/java/org/a2aproject/sdk/transport/rest/handler/RestHandler.java at v1.4.0.Final; sdk-dotnet src/A2A.AspNetCore/A2AEndpointRouteBuilderExtensions.cs at v1.0.0-preview2; sdk-go a2asrv/rest.go at v2.6.0; capture/out/16-rest-binding.http, 03-blocking-task.http, 04-polling.http; capture/a2a_ref.py