# Descubrimiento y supportedInterfaces

> La spec estandariza solo la ruta well-known de una card, y un cliente toma la primera entrada de `supportedInterfaces` que habla antes de revisar un flag de capability.

El planner empieza con tres puertos en su configuración: `41241`, `41242` y `41243`. Antes de delegar trabajo obtiene tres cards, escoge una interface de cada una y registra qué agentes hacen stream y cuál quiere un token.

Al terminar esta sección puedes localizar la card de un agente, escoger la interface a llamar y evitar las llamadas que su card descarta.

## Tres rutas hacia una card

La spec nombra tres formas de alcanzar una card, y estandariza los detalles de solo una {{spec §8.2}}:

- **URI well-known.** El cliente obtiene `https://{server_domain}/.well-known/agent-card.json` de un host que ya conoce {{spec §8.2}}. El proyecto recomienda esta ruta para agentes públicos {{docs agent-discovery}}.
- **Registro o catálogo.** El cliente consulta un catálogo curado de agentes {{spec §8.2}}, y la especificación actual no fija una API estándar para ese registro {{docs agent-discovery}}.
- **Configuración directa.** El cliente empieza desde URLs de Agent Card o contenido de card que ya tiene {{spec §8.2}}. Ese contenido puede estar guardado en código, en un archivo de configuración o en una variable de entorno {{docs agent-discovery}}.

Los puertos del planner vienen de configuración directa en [el script de ejecución del kit](manuals/a2a-101/capture/run.py), y cada card de la ruta well-known.

```listing
title: el descubrimiento es un GET en la ruta well-known
source: capture/out/01-agent-cards.http
lang: http
note: El cuerpo de la respuesta está recortado después de su primer campo. [La figura](#fig-agent-card-fields) dibuja la card completa.
---
### 1 · discover test-runner
GET /.well-known/agent-card.json HTTP/1.1
Host: localhost:41241
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json

{
  "name": "test-runner",
…
}
```

Usa la ruta exactamente como la escribe la spec. Un diagrama en las guías del proyecto todavía muestra `/.well-known/agent-card` sin `.json`, y `POST /sendMessage` donde 1.0 tiene `POST /message:send` {{docs what-is-a2a}} {{spec §5.3}} ([conflicto D32](#s-ref-sources)). [PR #2261](https://github.com/a2aproject/A2A/pull/2261) arregló el diagrama en main después de v1.0.1, aún sin publicar.

[La figura](#fig-finding-an-agent) sigue al planner desde su configuración hasta una llamada verificada en `code-reviewer`.

```figure
id: fig-finding-an-agent
kind: flow
title: de un host a una llamada verificada
claim: Tres rutas llevan a una card, y un cliente toma la primera interface que habla y revisa un flag de capability antes de cada operación opcional.
caption: Lee de arriba abajo. El planner encuentra la card de code-reviewer por configuración y la ruta well-known, toma la interface 0 y lee dos flags. La llamada fallida es el intercambio 6 de la captura de errores.
```

## Escoger entre supportedInterfaces

La spec le da al cliente cuatro reglas para `supportedInterfaces`, todas MUST {{spec §8.3.2}}. La primera decide el endpoint:

```rule
label: la primera regla de selección de interface
source: spec §8.3.2
---
Lee `supportedInterfaces` cuando la card lo tiene, y selecciona el primer transporte que soportes.
```

Soportar significa un binding y una versión que el cliente implementa. Un cliente JSON-RPC 1.0 salta una entrada `GRPC` y una entrada `JSONRPC` en `0.3`. Una card puede listar un binding en varias versiones {{spec §3.6.2}}.

Las otras tres reglas piden al cliente preferir entradas anteriores y usar la URL de la entrada escogida. El cliente también pone el campo `tenant` de cada mensaje de petición en el valor exacto de esa entrada de `AgentInterface` {{spec §8.3.2}}. Ninguna card del kit fija un tenant.

## Revisar capabilities antes de una llamada

```rule
label: lee la card antes de una llamada opcional
source: spec §3.3.4
---
Un cliente debería leer la Agent Card para confirmar que una capability está soportada antes de llamar una operación que necesita una capability opcional.
```

Del lado del servidor la regla es un MUST: una llamada que la card descarta falla con un error fijo {{spec §3.3.4}}. La tabla da cada error con su código JSON-RPC {{spec §5.4}}.

| Flag en `capabilities` | Operaciones que permite | Error cuando el flag está ausente o es `false` |
|---|---|---|
| `streaming` | `SendStreamingMessage`, `SubscribeToTask` | `UnsupportedOperationError`, `-32004` |
| `pushNotifications` | `CreateTaskPushNotificationConfig`, `GetTaskPushNotificationConfig`, `ListTaskPushNotificationConfigs`, `DeleteTaskPushNotificationConfig` | `PushNotificationNotSupportedError`, `-32003` |
| `extendedAgentCard` | `GetExtendedAgentCard` | `UnsupportedOperationError`, `-32004` |

La sección 3 dice que toda implementación A2A debe soportar sus operaciones {{spec §3}}. Sin embargo, un agente declina streaming, push o la card extendida dejando su flag fuera. Los flags deciden ([conflicto D26](#s-ref-sources)).

La card de `code-reviewer` no tiene el flag `pushNotifications`, y el escenario de error del kit registra un webhook con él de todos modos:

```listing
title: una configuración de push en un agente que declara no soportar push
source: capture/out/11-errors.http
lang: http
note: Intercambio 6, recortado al método, el id de tarea y el error. El error JSON-RPC llega con HTTP 200, como explica [Errores](#s-errors).
---
### 6 · CreateTaskPushNotificationConfig: not supported
POST /a2a/jsonrpc HTTP/1.1
Host: localhost:41242
…
  "method": "CreateTaskPushNotificationConfig",
  "params": {
    "taskId": "00000000-0000-4000-8000-000000000000",
…
HTTP/1.1 200 OK
…
    "code": -32003,
    "message": "Push notifications are not supported",
…
        "reason": "PUSH_NOTIFICATION_NOT_SUPPORTED",
```

El id de tarea no existe. Aun así, el error nombra la capability faltante, así que la llamada costó un viaje de ida y vuelta que la card ya resolvía.

Las skills, los modes y los campos de seguridad dicen si el agente sirve para el trabajo y qué necesita. El planner mapea `run-tests` a `test-runner` y adjunta un token bearer a cada llamada de `deployer` ([el código del planner](manuals/a2a-101/capture/planner.py)). [Part](#s-part) y [esquemas de seguridad](#s-security-schemes-and-in-task-authorization) leen esos campos.

## Caché de la card

Una card cambia poco, así que la spec pide a ambos lados usar caché HTTP ordinaria {{spec §8.6}}. Un servidor debería enviar un header de respuesta `Cache-Control` con una directiva `max-age` {{spec §8.6.1}}. También envía un `ETag` derivado de la `version` de la card o de un hash de su contenido. Un cliente honra esos headers y revalida una card expirada con `If-None-Match` o `If-Modified-Since` {{spec §8.6.2}}.

El kit no envía ningún header `Cache-Control` ni `ETag`, como lista [el README del kit](manuals/a2a-101/capture/README.md). Una card extendida reemplaza la card pública en caché para una sesión autenticada, como explica [cards extendidas y firmas](#s-extended-cards-and-signatures).

```takeaways
- Mantén los hosts de tus agentes en configuración hasta que ejecutes un registro. Obtén cada card de `/.well-known/agent-card.json`.
- Toma la primera entrada de `supportedInterfaces` cuyo binding y versión hables, y refleja su `tenant` en cada petición.
- Salta cualquier operación cuyo flag de capability esté ausente o sea `false`, porque el servidor debe rechazarla.
- Guarda las cards con caché HTTP estándar, y revalida una card expirada con su `ETag`.
```

Sources: spec §3, §3.3.4, §3.6.2, §5.3, §5.4, §8.2, §8.3.2, §8.6, §8.6.1, §8.6.2 (research/sources/specification.md); docs/topics/agent-discovery.md, docs/topics/what-is-a2a.md at v1.0.1; capture/README.md, capture/run.py, capture/planner.py; capture/out/01-agent-cards.http, 11-errors.http