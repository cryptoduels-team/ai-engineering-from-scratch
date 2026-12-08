# Extensiones

> Una extensión es una URI que declara una card, que un cliente activa por petición con `A2A-Extensions`, y que ambas partes llevan como metadata claveada por esa URI.

Las tres cards de `01-agent-cards.http` no declaran ninguna extensión, así que el planner envía peticiones simples. Un revisor que devolviera una cita con cada hallazgo necesitaría datos que el protocolo core no tiene, y una extensión los añade bajo una URI. Al terminar esta sección puedes leer una declaración de extensión, activar una en una petición, y manejar la que falte y sea requerida.

## AgentExtension en la card

**Extensión:** una adición al protocolo, identificada por una URI y definida por su propia especificación {{docs extensions}}. Un agente declara cada una como un `AgentExtension` en `capabilities.extensions` {{proto AgentCapabilities}}, con cuatro campos opcionales {{proto AgentExtension}}.

- `uri`, la URI única de la extensión {{proto AgentExtension}}.
- `description`, cómo la usa este agente.
- `required`, true cuando el cliente debe entender la extensión y seguir sus reglas {{proto AgentExtension}}.
- `params`, los parámetros de configuración de la extensión {{proto AgentExtension}}, como objeto JSON.

La sección 4.6.1 pone el array en la `AgentCard` misma {{spec §4.6.1}}, y la guía de migración lee `agentCard.extensions` {{docs whats-new-v1}}. El proto lo pone bajo `capabilities`, así que lee `capabilities.extensions`.

```listing
title: dos extensiones opcionales en la card de muestra de §4.6.1
source: research/sources/specification.md
lang: json
note: La card de muestra, recortada a sus capabilities. La misma muestra envía protocolVersion 0.3 y tiene una coma final ([conflicto D24](#s-ref-sources)).
---
  "capabilities": {
    "streaming": false,
    "pushNotifications": false,
    "extensions": [
      {
        "uri": "https://standards.org/extensions/citations/v1",
        "description": "Provides citation formatting and source verification",
        "required": false
      },
      {
        "uri": "https://example.com/extensions/geolocation/v1",
        "description": "Location-based search capabilities",
        "required": false
      }
    ]
  },
```

## Activar una extensión en una petición

El cliente lista en el parámetro de servicio `A2A-Extensions` las URIs que quiere {{spec §3.2.6}}. [A2A-Version y A2A-Extensions](#s-version-and-extension-headers) dice cómo viaja ese parámetro en cada binding.

`Message.extensions` lista las URIs de las extensiones que están presentes en el mensaje o que le añadieron algo {{proto Message}}. El payload queda en `metadata` bajo la misma URI como clave. La especificación muestra ese claveado solo por ejemplo {{spec §4.6.2}}. `Artifact.extensions` funciona igual {{proto Artifact}}.

```listing
title: la petición de §4.6.1: el header nombra la extensión, y metadata lleva sus datos
source: research/sources/specification.md
lang: http
note: La muestra HTTP bajo la card de §4.6.1. Omite el messageId REQUIRED ([conflicto D23](#s-ref-sources)).
---
POST /message:send HTTP/1.1
Host: agent.example.com
Content-Type: application/a2a+json
Authorization: Bearer token
A2A-Extensions: https://example.com/extensions/geolocation/v1,https://standards.org/extensions/citations/v1

{
  "message": {
    "role": "ROLE_USER",
    "parts": [{"text": "Find restaurants near me"}],
    "extensions": ["https://example.com/extensions/geolocation/v1"],
    "metadata": {
      "https://example.com/extensions/geolocation/v1": {
        "latitude": 37.7749,
        "longitude": -122.4194
      }
    }
  }
}
```

La guía añade un tercer paso: la respuesta debería llevar el header `A2A-Extensions` con cada extensión que el servidor activó para esa petición {{docs extensions}}. La especificación no tiene tal regla, y los SDK discrepan. El servidor a2a-js refleja el header en los tres bindings {{sdk-js src/server/express/json_rpc_handler.ts at v1.3.0}}. Los servidores a2a-go y a2a-java lo reflejan solo como metadata de respuesta gRPC {{sdk-go a2agrpc/v1/handler.go at v2.6.0}} {{sdk-java reference/grpc/src/main/java/org/a2aproject/sdk/server/grpc/quarkus/A2AExtensionsInterceptor.java at v1.4.0.Final}}. Los servidores a2a-python, a2a-dotnet, y a2a-rs nunca lo escriben {{sdk src/a2a/extensions/common.py}} {{sdk-dotnet src/A2A/Models/AgentExtension.cs at v1.0.0-preview2}} {{sdk-rust a2a/src/lib.rs at a2a-server-lf-v0.5.1}}. [La figura](#fig-extension-activation) muestra el intercambio.

```figure
id: fig-extension-activation
kind: sequence
title: activar una extensión, y el error cuando falta una requerida
claim: La card lista la extensión, la petición la nombra en `A2A-Extensions` y clavea sus datos por la URI, y una extensión requerida que falte responde -32008.
caption: Lee de arriba abajo. Los pasos 1 a 4 siguen la card y la petición de muestra de §4.6.1, y los pasos de activación de la guía de extensiones. Los pasos 5 y 6 muestran la regla de §3.3.4 para una card que marca una extensión como requerida, cosa que la muestra no hace. El kit no declara ninguna extensión, así que no se muestra captura alguna. Las URIs se acortan a sus dos últimos segmentos de ruta.
```

## Extensiones requeridas y versiones

Una card puede marcar una extensión `required: true`. Cuando el cliente no declara esa extensión, el agente debe devolver `ExtensionSupportRequiredError` {{spec §3.3.4}}: `-32008`, HTTP 400, o gRPC `FAILED_PRECONDITION` {{spec §5.4}}, como tabela [errores](#s-errors). Solo a2a-java tiene la revisión incorporada {{sdk-java server-common/src/main/java/org/a2aproject/sdk/server/extensions/A2AExtensions.java at v1.4.0.Final}}. El SDK de referencia solo expone las URIs pedidas como `requested_extensions` {{sdk src/a2a/server/routes/common.py}} y nunca lanza el error {{sdk src/a2a/utils/errors.py}}.

Una extensión debería poner su versión en su URI {{spec §4.6.3}}, y un cambio incompatible debe recibir una URI nueva {{spec §4.6.3}}. Un agente ignora una versión desconocida de una extensión opcional y devuelve un error por una requerida. No debe cambiar por su cuenta a una versión más antigua de la extensión {{spec §4.6.3}}.

## Clases, gobernanza, y qué existe

La guía de extensiones nombra cuatro clases {{docs extensions}}. Las extensiones de solo datos añaden datos estructurados a la card. Las extensiones de perfil estrechan los valores que llevan los mensajes core. Las extensiones de método añaden métodos RPC. Las extensiones de state machine añaden estados, cosa que [task y task state](#s-task-and-task-state) rechaza ([conflicto D29](#s-ref-sources)).

Dos niveles gobiernan las extensiones en la organización `a2aproject` {{docs extension-and-binding-governance}}: las oficiales en repositorios `ext-{name}` bajo el prefijo de URI `https://a2a-protocol.org/extensions/`, y las experimentales en `experimental-ext-{name}`. Para los SDK, las extensiones deben estar apagadas por defecto y necesitan un opt-in explícito {{docs extension-and-binding-governance}}. Una implementación conforme no tiene por qué soportar extensiones {{docs extension-and-binding-governance}}.

El 2026-10-06 la organización no tenía repositorio `ext-`, así que no existe ninguna extensión oficial. Existe una extensión experimental: [experimental-ext-oid4vp-auth](https://github.com/a2aproject/experimental-ext-oid4vp-auth/tree/e86356d4a330ede795eb5b458fd2a838ffea0064), para autorización dentro de la tarea con OpenID for Verifiable Presentations. Su agente mueve la tarea a `TASK_STATE_AUTH_REQUIRED` y pone una petición de autorización en `metadata` bajo la URI de la extensión, para que la responda una wallet. Se construye sobre [autorización dentro de la tarea](#s-security-schemes-and-in-task-authorization), y su README permite cambios incompatibles. Las cuatro extensiones de ejemplo que lista la guía son muestras en a2a-samples, fuera de los niveles: [timestamp](https://github.com/a2aproject/a2a-samples/tree/6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3/extensions/timestamp), [traceability](https://github.com/a2aproject/a2a-samples/tree/6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3/extensions/traceability), [secure-passport](https://github.com/a2aproject/a2a-samples/tree/6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3/extensions/secure-passport), y [agp](https://github.com/a2aproject/a2a-samples/tree/6603ba3f2c31a7ef33e70b9d8b5b5f8be42ac9a3/extensions/agp).

```takeaways
- Lee `capabilities.extensions` antes de llamar a un agente, y soporta toda extensión que marque como requerida.
- Envía `A2A-Extensions` con las URIs que quieras, y clavea cada payload en `metadata` por su URI.
- Trata `-32008` como un problema de la card, y lee la card de nuevo antes de reintentar.
- Crea una URI nueva para un cambio incompatible.
```

Sources: spec §3.2.6, §3.3.2, §3.3.4, §4.6, §4.6.1, §4.6.2, §4.6.3, §5.4 (research/sources/specification.md); proto AgentCapabilities, AgentExtension, Message, Artifact (research/sources/a2a.proto); docs extensions, whats-new-v1, extension-and-binding-governance (research/sources/docs.md); sdk src/a2a/extensions/common.py, src/a2a/server/routes/common.py, src/a2a/utils/errors.py at a2a-python 1.2.2; sdk-js src/server/express/json_rpc_handler.ts at v1.3.0; sdk-go a2agrpc/v1/handler.go at v2.6.0; sdk-java reference/grpc/src/main/java/org/a2aproject/sdk/server/grpc/quarkus/A2AExtensionsInterceptor.java, server-common/src/main/java/org/a2aproject/sdk/server/extensions/A2AExtensions.java at v1.4.0.Final; sdk-dotnet src/A2A/Models/AgentExtension.cs at v1.0.0-preview2; sdk-rust a2a/src/lib.rs at a2a-server-lf-v0.5.1; a2aproject/experimental-ext-oid4vp-auth at e86356d; a2aproject/a2a-samples at 6603ba3; capture/out/01-agent-cards.http