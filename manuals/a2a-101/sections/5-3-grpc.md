# gRPC

> El binding gRPC es el proto mismo: los once rpcs de `A2AService` en el paquete `lf.a2a.v1`, transportados sobre HTTP/2 con TLS, con los parámetros de servicio en metadata.

El planner lee tres cards y solo encuentra interfaces `JSONRPC` y `HTTP+JSON`, así que ninguna llamada en `19-planner.http` usa gRPC. El kit es solo biblioteca estándar, y la biblioteca estándar no tiene gRPC, así que ninguna captura de este manual muestra una llamada gRPC. El agente de ejemplo del SDK de referencia lista una tercera interface, `protocol_binding='GRPC'` en un host y puerto simples {{sdk samples/hello_world_agent.py}}.

Al terminar esta sección puedes leer una interface `GRPC`, llamar `A2AService` desde un stub generado, y leer sus errores y streams.

## El servicio

El binding tiene cuatro requisitos: "gRPC over HTTP/2 with TLS", la definición normativa en `specification/a2a.proto`, "Protocol Buffers version 3", y el servicio `A2AService` {{spec §10.1}}. El archivo declara `package lf.a2a.v1`, así que el nombre completo del servicio es `lf.a2a.v1.A2AService` {{proto A2AService}}. Sus once rpcs llevan los mismos nombres PascalCase que los métodos JSON-RPC, y [operaciones por binding](#s-ref-operations-by-binding) los lista con sus mensajes.

Dos rpcs devuelven `stream StreamResponse`: `SendStreamingMessage` y `SubscribeToTask` {{proto A2AService}} {{spec §10.7}}. Los otros nueve son unarios, y ninguno toma un stream de cliente. Cada rpc lleva además la anotación `google.api.http` que define su ruta HTTP+JSON, como muestra [HTTP+JSON](#s-http-json):

```listing
title: el envío streaming, tal como lo define el proto
source: research/sources/a2a.proto
lang: text
note: El rpc con su anotación HTTP, completo. El bloque additional_bindings es la ruta del tenant.
---
  // Sends a streaming message to an agent, allowing for real-time interaction and status updates.
  // Streaming version of `SendMessage`
  rpc SendStreamingMessage(SendMessageRequest) returns (stream StreamResponse) {
    option (google.api.http) = {
      post: "/message:stream"
      body: "*"
      additional_bindings: {
        post: "/{tenant}/message:stream"
        body: "*"
      }
    };
  }
```

Una card nombra este binding con `protocolBinding` fijado a `GRPC` {{proto AgentInterface}}. En el tag el proto quiere una URL HTTPS absoluta para cada interface, mientras que un cliente gRPC marca un host y un puerto ([conflicto D34](#s-ref-sources)). [Campos de AgentCard](#s-agentcard-fields) señala la misma brecha. [PR #1997](https://github.com/a2aproject/A2A/pull/1997) cambió el comentario en main a la forma `hostname:port`, el único cambio en cola para la versión 1.0.2, aún sin publicar.

## Metadata, errores, y streams

Los dos parámetros de servicio deben viajar como metadata gRPC {{spec §10.2}}. gRPC pasa las claves de metadata a minúsculas, así que las claves son `a2a-version` y `a2a-extensions`. Un servidor debería validar los parámetros de servicio requeridos, como `A2A-Version`, desde la metadata {{spec §10.2}}. La muestra de §10.2 envía `a2a-version` con el valor viejo de ejemplo `0.3` {{spec §10.2}}, así que envía `1.0` desde un cliente 1.0, como explica [A2A-Version y A2A-Extensions](#s-version-and-extension-headers).

Un error es un `google.rpc.Status` con `status.code`, `status.message`, y `status.details` {{spec §10.6}}. Para un error A2A, los detalles deben incluir un mensaje `google.rpc.ErrorInfo` {{spec §10.6}}. Su `reason` es el nombre del error en upper snake case sin `Error`, como `TASK_NOT_FOUND`, y su `domain` es `a2a-protocol.org` {{spec §10.6}}. La tabla en [errores](#s-errors) da el status de cada error, y `FAILED_PRECONDITION` cubre seis de los nueve, así que lee el reason.

Un stream es un rpc server-streaming, y cada mensaje es un `StreamResponse` con uno de `task`, `message`, `status_update`, o `artifact_update` {{spec §10.7}} {{proto StreamResponse}}. El stream termina cuando el rpc se completa con su status, y el servidor Go devuelve `OK` cuando termina su secuencia de eventos {{sdk-go a2agrpc/v1/handler.go at v2.6.0}}. [La figura](#fig-grpc-call) sigue una llamada streaming desde la petición hasta ese final.

```figure
id: fig-grpc-call
kind: sequence
title: una llamada SendStreamingMessage sobre gRPC
claim: Un rpc envía la petición con su metadata, el servidor transmite mensajes StreamResponse hasta que la tarea termina, y el status del rpc cierra el stream.
caption: Lee de arriba abajo. El cliente envía un SendMessageRequest con a2a-version en su metadata, y cada respuesta es un payload StreamResponse. Los nombres son los del proto, porque el kit no tiene captura gRPC, así que no se muestran valores. From research/sources/a2a.proto.
```

## Soporte en los SDK

| SDK | Servidor gRPC | Cliente gRPC | Cómo activarlo |
|---|---|---|---|
| a2a-python 1.2.2 | `GrpcHandler` {{sdk src/a2a/server/request_handlers/grpc_handler.py}} | `GrpcTransport` {{sdk src/a2a/client/transports/grpc.py}} | `pip install a2a-sdk[grpc]`, registra el handler como servicer, y lista `GRPC` en la fábrica de clientes {{sdk src/a2a/client/client_factory.py}} |
| a2a-js 1.3.0 | `grpcService`, solo Node {{sdk-js src/server/grpc/grpc_service.ts at v1.3.0}} | `GrpcTransport` | añade `GrpcTransportFactory`, que la fábrica por defecto omite {{sdk-js src/client/factory.ts at v1.3.0}} |
| a2a-go 2.6.0 | `a2agrpc/v1.NewHandler` {{sdk-go a2agrpc/v1/handler.go at v2.6.0}} | `a2agrpc/v1.WithGRPCTransport` | añade la opción de transporte, que el cliente por defecto omite {{sdk-go a2aclient/factory.go at v2.6.0}} |
| a2a-java 1.4.0.Final | `transport/grpc` y el servidor Quarkus `reference/grpc` | `client/transport/grpc` | añade los módulos de Maven {{sdk-java README.md at v1.4.0.Final}} |
| a2a-dotnet 1.0.0-preview2 | ninguno, solo la constante del nombre {{sdk-dotnet src/A2A/Client/ProtocolBindingNames.cs at v1.0.0-preview2}} | ninguno | `A2A.Grpc.AspNetCore` y `A2A.Grpc` existen en main, aún sin publicar |
| a2a-rs, a2a-grpc 0.3.9 | `GrpcHandler` en el crate `a2a-grpc` | `GrpcTransport` en el mismo crate | regístralo tú mismo, porque la fábrica de clientes lista solo JSON-RPC y HTTP+JSON {{sdk-rust a2a-client/src/factory.rs at a2a-server-lf-v0.5.1}} |

Los servidores discrepan en la revisión de versión: los servidores gRPC de Python, Go, y Rust nunca leen `a2a-version`, como muestra la tabla en [A2A-Version y A2A-Extensions](#s-version-and-extension-headers).

Hoy existe un binding custom en el proyecto, SLIMRPC: RPC de Protocol Buffers sobre SLIM en vez de HTTP/2. Una card lo nombra `https://a2a-protocol.org/bindings/experimental-slimrpc/v1`, y [su repositorio](https://github.com/a2aproject/experimental-cpb-slimrpc) lo marca experimental. Un binding custom debería tener una URI como identificador {{spec §5.8}}, y la guía del proyecto da las reglas para uno {{docs custom-protocol-bindings}}.

```takeaways
- Genera el stub desde `specification/a2a.proto`, paquete `lf.a2a.v1`, y conserva sus nombres de rpc.
- Envía `a2a-version` y `a2a-extensions` como claves de metadata en minúsculas en cada llamada.
- Lee `ErrorInfo.reason` desde `status.details`, porque `FAILED_PRECONDITION` cubre seis errores A2A.
- Registra tú mismo el transporte gRPC en las fábricas de clientes de JS, Go, y Rust.
```

Sources: spec §5.8, §10, §10.1, §10.2, §10.6, §10.7 (research/sources/specification.md); proto A2AService, AgentInterface, StreamResponse (research/sources/a2a.proto); docs custom-protocol-bindings (research/sources/docs.md); sdk samples/hello_world_agent.py, src/a2a/server/request_handlers/grpc_handler.py, src/a2a/client/transports/grpc.py, src/a2a/client/client_factory.py (a2a-python 1.2.2); sdk-go a2agrpc/v1/handler.go, a2aclient/factory.go at v2.6.0; sdk-js src/server/grpc/grpc_service.ts, src/client/factory.ts at v1.3.0; sdk-java README.md at v1.4.0.Final; sdk-dotnet src/A2A/Client/ProtocolBindingNames.cs at v1.0.0-preview2; sdk-rust a2a-client/src/factory.rs at a2a-server-lf-v0.5.1; capture/out/01-agent-cards.http, 19-planner.http; capture/README.md