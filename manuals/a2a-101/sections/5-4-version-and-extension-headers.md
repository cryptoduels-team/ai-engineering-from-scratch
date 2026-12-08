# A2A-Version y A2A-Extensions

> Dos parámetros de servicio viajan como headers HTTP o metadata gRPC en cada petición, y un `A2A-Version` que falte significa 0.3, que un agente 1.0 debe rechazar.

El kit envía a `test-runner` un `SendMessage` con solo los headers `Host` y `Content-Type`, como lo haría un cliente que olvidó la versión. El agente responde `-32009` y reporta la petición como `0.3 (no header)`, en el intercambio 2 de `11-errors.http`. Toda las demás peticiones de las capturas llevan `A2A-Version: 1.0`.

Al terminar esta sección puedes fijar ambos headers en cualquier binding y predecir qué hace cada SDK sin versión.

## Parámetros de servicio

**Parámetro de servicio:** una entrada en un mapa de clave-valor que lleva contexto o parámetros que se aplican a toda operación. Las claves son cadenas que no distinguen mayúsculas, y los valores son cadenas que sí {{spec §3.2.6}}. La especificación define dos, `A2A-Version` y `A2A-Extensions`, y reserva el prefijo `a2a-` para los suyos {{spec §3.2.6}}. Cada binding dice cómo viajan: como headers HTTP de petición en JSON-RPC y HTTP+JSON {{spec §9.2}} {{spec §11.2}}, y como claves de metadata en gRPC {{spec §10.2}}. Un binding custom debe documentar cómo lleva sus parámetros de servicio {{spec §12.3}}.

Las plantillas IANA de ambos headers citan la sección 3.2.5 de la especificación {{spec §14.2.1}} {{spec §14.2.2}}. Esa es la sección de metadata, donde los parámetros son §3.2.6 ([conflicto D17](#s-ref-sources)). [Issue #2305](https://github.com/a2aproject/A2A/issues/2305) la rastrea, sigue abierta.

## A2A-Version

Una versión es `Major.Minor`, como `1.0`, y las peticiones, respuestas, y Agent Cards no deberían llevar número de parche {{spec §3.6}}. Un cliente debe enviar el header `A2A-Version` con cada petición {{spec §3.6.1}}, y un cliente 1.0 envía `1.0`. Un servidor tiene dos deberes: procesar la petición con la semántica de esa versión, y devolver `VersionNotSupportedError` cuando la interface no la soporta {{spec §3.6.2}}. El caso vacío tiene un significado fijo: un agente debe leer un valor vacío como versión 0.3 {{spec §3.6.2}}. Así que un cliente que olvida el header recibe semántica 0.3 de un agente que aún sirve 0.3, y este error de uno que no:

```listing
title: sin header A2A-Version, leído como 0.3 y rechazado
source: capture/out/11-errors.http
lang: http
note: El cuerpo de la petición y los detalles del error están recortados. La petición lleva solo Host y Content-Type, y el kit habla solo 1.0.
---
POST /a2a/jsonrpc HTTP/1.1
Host: localhost:41241
Content-Type: application/json
…
HTTP/1.1 200 OK
Content-Type: application/json

{
  "jsonrpc": "2.0",
  "id": 2,
  "error": {
    "code": -32009,
    "message": "Protocol version not supported",
…
          "requested": "0.3 (no header)",
          "supported": "1.0"
```

`VersionNotSupportedError` es `-32009` en JSON-RPC, `400` en HTTP+JSON, y `FAILED_PRECONDITION` en gRPC, con el reason `VERSION_NOT_SUPPORTED` {{spec §5.4}}, como lista [errores](#s-errors). La versión a enviar viene de la card: cada entrada de `supportedInterfaces` declara su propio `protocolVersion`. Un agente puede exponer varias interfaces sobre el mismo transporte con versiones distintas {{spec §3.6.2}}, como muestra [Campos de AgentCard](#s-agentcard-fields).

Tres muestras de la especificación envían `A2A-Version: 0.3` {{spec §9.2}} {{spec §11.2}} {{spec §14.2.1}}, y la muestra gRPC de §10.2 envía el mismo valor como metadata {{spec §10.2}}. Nunca copies el valor de una muestra a un cliente 1.0 ([conflicto D39](#s-ref-sources)). §3.6.1 también permite a un cliente enviar `A2A-Version` como parámetro de petición en vez de header {{spec §3.6.1}}. Aun así, ambos bindings JSON exigen el header ([conflicto D31](#s-ref-sources)). El SDK de referencia solo lee el header {{sdk src/a2a/utils/version_validator.py}}, y el kit lee ambos, así que envía el header.

## Qué hace cada SDK sin el header

| Implementación | Header que falta o vacío | Valores aceptados | Dónde revisa |
|---|---|---|---|
| kit, `a2a_ref.py` | rechazado como `0.3 (no header)` | exactamente `1.0`, desde el header o el parámetro de query | JSON-RPC y HTTP+JSON |
| a2a-python 1.2.2 | leído como `0.3`, luego rechazado | `1`, `1.0`, `1.0.0`, y `1.5`, porque solo el major debe ser 1 {{sdk src/a2a/utils/version_validator.py}} | JSON-RPC y HTTP+JSON, nunca gRPC {{sdk src/a2a/server/request_handlers/grpc_handler.py}} |
| a2a-js 1.3.0 | leído como `0.3`, rechazado salvo que la card lo liste | solo las cadenas que la card declara para ese binding, así que `1.0.0` se rechaza {{sdk-js src/server/version.ts at v1.3.0}} | los tres bindings |
| a2a-java 1.4.0.Final | leído como `0.3`, luego rechazado | el mismo major, en forma `major.minor`, así que `1` se rechaza {{sdk-java server-common/src/main/java/org/a2aproject/sdk/server/version/A2AVersionValidator.java at v1.4.0.Final}} | los tres, con gRPC `UNIMPLEMENTED` en vez de `FAILED_PRECONDITION` |
| a2a-go 2.6.0 | aceptado | cualquier cosa, porque ningún código de servidor lee el header {{sdk-go a2a/svcparams.go at v2.6.0}} | en ninguna parte |
| a2a-dotnet 1.0.0-preview2 | aceptado como 1.0 | `1.0` o `0.3`, con `0.3` procesado como 1.0 {{sdk-dotnet src/A2A.AspNetCore/A2AJsonRpcProcessor.cs at v1.0.0-preview2}} | solo JSON-RPC |
| a2a-rs, a2a-server 0.5.1 | leído como `0.3`, luego rechazado | major 1 {{sdk-rust a2a-server/src/jsonrpc.rs at a2a-server-lf-v0.5.1}} | solo JSON-RPC |

Cada cliente de la lista envía `1.0` en cada llamada, y los clientes Python y JS también lo envían en la lectura de la card. Así que envía la cadena literal `1.0`, nunca un número de parche, y nunca dependas de que un servidor rechace un header que falte.

## A2A-Extensions

`A2A-Extensions` es una lista separada por comas de las URIs de extensiones que el cliente quiere para la petición {{spec §3.2.6}}. Es un campo de header en ambos bindings JSON {{spec §9.2}} {{spec §11.2}} y una entrada de metadata en gRPC {{spec §10.2}}. §4.6.1 también permite parámetros de petición JSON-RPC como mecanismo {{spec §4.6.1}}, mientras que §9.2 exige el header, así que envía el header ([conflicto D30](#s-ref-sources)). El helper `with_a2a_extensions` del SDK de referencia une las URIs con comas en el cliente {{sdk src/a2a/client/service_parameters.py}}, y su servidor las lee en el contexto de la llamada {{sdk src/a2a/server/routes/common.py}}. Qué hace el servidor con ellas, el payload claveado por URI, y `ExtensionSupportRequiredError` están en [extensiones](#s-extensions).

```takeaways
- Envía `A2A-Version: 1.0` como header o metadata en cada petición, sin número de parche.
- Rechaza una petición sin `A2A-Version` con `VersionNotSupportedError` cuando sirvas solo 1.0.
- Nunca dependas del parámetro de query ni de un servidor para rechazar una versión que falte.
- Envía `A2A-Extensions` como un campo de header separado por comas, nunca como parámetro de petición.
```

Sources: spec §3.2.6, §3.6, §3.6.1, §3.6.2, §4.6.1, §5.4, §9.2, §10.2, §11.2, §12.3, §14.2.1, §14.2.2 (research/sources/specification.md); sdk src/a2a/utils/version_validator.py, src/a2a/server/request_handlers/grpc_handler.py, src/a2a/client/service_parameters.py, src/a2a/server/routes/common.py (a2a-python 1.2.2); sdk-js src/server/version.ts at v1.3.0; sdk-java server-common/src/main/java/org/a2aproject/sdk/server/version/A2AVersionValidator.java at v1.4.0.Final; sdk-go a2a/svcparams.go at v2.6.0; sdk-dotnet src/A2A.AspNetCore/A2AJsonRpcProcessor.cs at v1.0.0-preview2; sdk-rust a2a-server/src/jsonrpc.rs at a2a-server-lf-v0.5.1; capture/out/11-errors.http, 01-agent-cards.http; capture/a2a_ref.py