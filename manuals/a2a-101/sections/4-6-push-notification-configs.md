# Configuraciones de notificaciones push

> Una TaskPushNotificationConfig le dice a un agente dónde hacer POST de los mismos objetos StreamResponse que lleva un stream, con credenciales que tú escogiste, después de que tu petición ya devolvió.

Una ejecución de pruebas puede sobrevivir a cualquier conexión que el planner quiera mantener abierta. Así que el planner envía `SendMessage` con `returnImmediately: true` y un webhook, recibe la tarea de vuelta en `TASK_STATE_SUBMITTED`, y cierra la conexión. De ahí en adelante `test-runner` publica ocho notificaciones a `http://localhost:41250/a2a-events`.

Al terminar esta sección puedes registrar un webhook, autenticar lo que llega, y construir un receptor que siga siendo correcto cuando una notificación llegue dos veces.

## El objeto de configuración

**TaskPushNotificationConfig:** el objeto que le dice a un agente dónde publicar las actualizaciones de una tarea y cómo autenticarlas {{proto TaskPushNotificationConfig}}. Solo `url` es REQUIRED. El `token` opcional es único para la tarea o la sesión {{proto TaskPushNotificationConfig}}, y el `authentication` opcional guarda un `scheme` como `Bearer` y sus `credentials` {{proto AuthenticationInfo}}. El servidor asigna el `id` de la config. La prosa llama a este objeto `PushNotificationConfig`, un tipo que el proto no define, así que usa el nombre del proto {{spec §4.3.1}} ([conflicto D4](#s-ref-sources)).

```listing
title: un webhook registrado dentro de SendMessage
source: capture/out/15-push.http
lang: http
note: Los headers y los parts del mensaje están recortados. La configuración no lleva id de tarea, porque la tarea aún no existe.
---
POST /a2a/jsonrpc HTTP/1.1
…
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "85750621-02fb-4d4f-b57f-bc5af71a1bfc",
…
    "configuration": {
      "returnImmediately": true,
      "taskPushNotificationConfig": {
        "url": "http://localhost:41250/a2a-events",
        "token": "planner-run-0006",
        "authentication": {
          "scheme": "Bearer",
          "credentials": "hook_secret_91d2"
        }
```

Inline, como aquí, la config va en `configuration.taskPushNotificationConfig` {{proto SendMessageConfiguration}}. Eso no deja hueco, porque el kit y el SDK de referencia la almacenan antes del primer evento {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}. Para una tarea que ya existe, `CreateTaskPushNotificationConfig` toma la config misma, con su `taskId` {{proto A2AService}}. La prosa y el Apéndice A nombran en cambio un `CreateTaskPushNotificationConfigRequest`, que el proto no define {{spec §10.4.7}} ([conflicto D5](#s-ref-sources)).

Los agentes SHOULD validan la `url` {{spec §13.2}}, como explica [Requisitos de seguridad](#s-security-requirements).

## Qué llega al webhook

Cada notificación es un POST HTTP cuyo cuerpo es un `StreamResponse` {{spec §4.3.3}}. El JSON es siempre la forma HTTP+JSON, sea cual sea el binding que hable el agente {{spec §3.5.1}}. Así que `test-runner` publica un `statusUpdate` simple sin envelope JSON-RPC, como muestra [la figura](#fig-push-webhook).

```figure
id: fig-push-webhook
kind: sequence
title: una ejecución de pruebas reportada por webhook
claim: Con un webhook registrado, test-runner publica ocho cuerpos StreamResponse al receptor del planner después de que la llamada SendMessage ya devolvió.
caption: Lee de arriba abajo en el orden en que el kit corrió los pasos. El archivo de captura imprime las ocho entregas al final, pero llegaron antes de las llamadas de config. From capture/out/15-push.http, ids shortened to 8 characters.
```

```listing
title: la primera notificación, tal como la vio el receptor
source: capture/out/15-push.http
lang: http
note: El mensaje de status está recortado. El receptor del kit registra solo estos tres headers.
---
POST /a2a-events HTTP/1.1
Content-Type: application/a2a+json
Authorization: Bearer hook_secret_91d2
X-A2A-Notification-Token: planner-run-0006

{
  "statusUpdate": {
    "taskId": "d7d3dceb-7333-4676-90ce-36542116a45c",
    "contextId": "e051d022-3c39-4f5c-bd9c-7a902ae474cd",
    "status": {
      "state": "TASK_STATE_WORKING",
…
      "timestamp": "2026-10-06T09:00:05.000Z"
```

El agente debe poner las credenciales de `PushNotificationConfig.authentication` en los headers de la petición {{spec §4.3.3}}. La especificación no le da transporte al `token`, y el kit lo envía en `X-A2A-Notification-Token`, el header del SDK de referencia {{sdk src/a2a/server/tasks/base_push_notification_sender.py}}.

El formato de petición de la especificación usa `application/a2a+json` {{spec §4.3.3}}, y el SDK de referencia publica `application/json` {{sdk src/a2a/server/tasks/base_push_notification_sender.py}}, como lista el README del kit. Los SDK también difieren en el header del token y el timeout, y ninguno reintenta:

| SDK | Content-Type | Header del token | Timeout | Reintentos |
|---|---|---|---|---|
| a2a-python 1.2.2 {{sdk src/a2a/server/tasks/base_push_notification_sender.py}} | `application/json` | `X-A2A-Notification-Token` | lo fija el cliente `httpx` que pasa el servidor | ninguno |
| a2a-go {{sdk-go a2asrv/push/sender.go at v2.6.0}} | `application/json` | `A2A-Notification-Token` | 30 s | ninguno |
| a2a-java {{sdk-java server-common/src/main/java/org/a2aproject/sdk/server/tasks/BasePushNotificationSender.java at v1.4.0.Final}} | `application/json` | `X-A2A-Notification-Token` | sin fijar | ninguno |
| a2a-js {{sdk-js src/server/push_notification/default_push_notification_sender.ts at v1.3.0}} | `application/a2a+json` | `X-A2A-Notification-Token`, solo cuando `authentication` está vacío | 5 s | ninguno |
| a2a-dotnet {{sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2}} | sin sender: toda operación de config devuelve `-32003` | | | |
| a2a-rs {{sdk-rust a2a-server/src/push/sender.rs at a2a-server-lf-v0.5.1}} | `application/json` | `A2A-Notification-Token` | 30 s | ninguno |

Cada sender de la tabla publica un `StreamResponse` por evento. Así que acepta ambos content types, lee cualquiera de los dos headers de token, y pon el secreto del que dependas en `authentication`. La especificación no dice qué eventos se publican, y el SDK de referencia también publica el primer `Task` {{sdk src/a2a/server/tasks/push_notification_sender.py}}, así que maneja cada miembro de `StreamResponse`.

## La entrega se intenta al menos una vez

```rule
label: entrega
source: spec §4.3.3
---
Un agente debe intentar entregar al menos una vez a cada webhook configurado.
```

Al menos una vez significa que una notificación puede llegar dos veces, así que el receptor también tiene deberes. Debe responder con un status HTTP 2xx para confirmar la recepción. Debería procesar notificaciones de forma idempotente, porque pueden llegar duplicados. Debe comprobar que el id de tarea coincide con una tarea que espera {{spec §4.3.3}}.

Un status update es seguro de aplicar dos veces, claveado por `taskId` y `timestamp`. Un `artifactUpdate` con `append: true` no lo es, y la especificación no define id de entrega. Así que trata cada notificación como una señal y lee la tarea con `GetTask`, como sugiere la guía del proyecto {{docs streaming-and-async}}.

Los reintentos son opcionales: un agente puede reintentar una entrega fallida con backoff exponencial {{spec §4.3.3}}. Ningún SDK de la tabla reintenta, así que un receptor que estuvo caído lee la tarea con `GetTask` cuando vuelve.

## Gestionar configuraciones

Cuatro operaciones gestionan las configs almacenadas de una tarea: crear, obtener, listar, y borrar {{proto A2AService}}. La captura lista, lee y borra su config después de la ejecución, como muestra [la figura](#fig-push-webhook). Una config debe quedarse hasta que la tarea se complete o hasta que un cliente la borre {{spec §3.1.7}}, y un borrado debe ser idempotente {{spec §3.1.10}}.

Get y list devuelven las `credentials` almacenadas sin cambios, en el kit y en el SDK de referencia {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}, así que quien pueda llamarlas puede leer el secreto del webhook. Las cuatro operaciones necesitan `pushNotifications` en la card, o devuelven `PushNotificationNotSupportedError` {{spec §3.3.4}}.

```takeaways
- Registra el webhook inline en `SendMessage`, para que ningún evento se escape antes de que exista la config.
- Pon el secreto que revisa tu receptor en `authentication`, porque `token` no tiene header estándar.
- Lee la tarea con `GetTask` antes de actuar sobre una notificación, porque una puede llegar dos veces.
- Restringe quién puede llamar las cuatro operaciones de config, porque una lectura devuelve las credenciales del webhook.
```

Sources: spec §3.1.7, §3.1.10, §3.3.4, §3.5.1, §4.3.1, §4.3.3, §10.4.7, §13.2, Appendix A (research/sources/specification.md); proto TaskPushNotificationConfig, AuthenticationInfo, SendMessageConfiguration, A2AService (research/sources/a2a.proto); docs streaming-and-async (research/sources/docs.md); sdk src/a2a/server/tasks/base_push_notification_sender.py, src/a2a/server/tasks/push_notification_sender.py, src/a2a/server/request_handlers/default_request_handler_v2.py (a2a-python 1.2.2); sdk-go a2asrv/push/sender.go (a2a-go v2.6.0); sdk-java server-common/src/main/java/org/a2aproject/sdk/server/tasks/BasePushNotificationSender.java (a2a-java v1.4.0.Final); sdk-js src/server/push_notification/default_push_notification_sender.ts (a2a-js v1.3.0); sdk-dotnet src/A2A/Server/A2AServer.cs (a2a-dotnet v1.0.0-preview2); sdk-rust a2a-server/src/push/sender.rs (a2a-rs a2a-server-lf-v0.5.1); capture/out/15-push.http; capture/run.py, capture/a2a_ref.py, capture/README.md