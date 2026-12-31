---
description: Una referencia de una página para los mensajes en tránsito de MCP 2026-07-28: las cuatro formas JSON-RPC, resultType y las reglas de la clave `_meta`.
---

# Referencia de formas de mensaje

Una referencia de una página para los mensajes en tránsito de MCP 2026-07-28: las
cuatro formas JSON-RPC, resultType y las reglas de la clave `_meta`.

## Las cuatro formas

| Forma | ¿Tiene `id`? | ¿Tiene `method`? | Lleva | ¿Recibe respuesta? |
|---|---|---|---|---|
| Request | Sí, no nulo, único entre los ids en vuelo | Sí | `params` (opcional) | Sí, exactamente una |
| Notification | No, nunca | Sí | `params` (opcional) | No, nunca |
| Result response | Sí, replica el de la petición | No | `result` con `resultType` | Es la respuesta |
| Error response | Sí, salvo que no se pudiera leer el id | No | `error` con `code` y `message` | Es la respuesta |

## Valores de `resultType`

| Valor | Significado |
|---|---|
| `complete` | El resultado contiene el contenido final |
| `input_required` | Un `InputRequiredResult`; el cliente debe reintentar con más entrada (MRTR) |
| ausente (servidor en una versión de protocolo anterior) | El cliente debe tratarlo como `complete` |
| no reconocido | El cliente debe tratar el resultado como inválido |
| valor de extensión (por ejemplo `task`) | Solo es válido cuando se anunció la capacidad correspondiente |

## Gramática de las claves `_meta`

- Prefijo opcional: etiquetas separadas por puntos y luego una barra. Cada
  etiqueta empieza con una letra y termina con una letra o un dígito; los guiones
  se permiten dentro.
- Nombre: salvo que esté vacío, empieza y termina con un carácter alfanumérico;
  los guiones, guiones bajos y puntos se permiten dentro.
- Un prefijo está reservado para MCP solo cuando su SEGUNDA etiqueta es
  `modelcontextprotocol` o `mcp`. Comprueba la posición, no la presencia.
  - Reservados: `io.modelcontextprotocol/`, `dev.mcp/`,
    `org.modelcontextprotocol.api/`, `com.mcp.tools/`
  - No reservados: `com.example.mcp/` (la segunda etiqueta es `example`);
    `mcp.example/` (ninguna segunda etiqueta coincide, `mcp` es solo la primera)

## Claves `_meta` reservadas

| Clave | Se lleva en | Notas |
|---|---|---|
| `progressToken` | petición | Sin prefijo; activa las notificaciones de progreso para la petición |
| `io.modelcontextprotocol/protocolVersion` | petición, obligatorio | Versión de protocolo de esta petición |
| `io.modelcontextprotocol/clientCapabilities` | petición, obligatorio | Capacidades del cliente relevantes para esta petición; puede ser `{}` |
| `io.modelcontextprotocol/clientInfo` | petición, se espera | Nombre y versión del cliente, autodeclarados |
| `io.modelcontextprotocol/logLevel` | petición, opcional | Adhesión al logging obsoleta; sigue siendo válida en 2026-07-28 |
| `io.modelcontextprotocol/serverInfo` | resultado, se espera | Nombre y versión del servidor, autodeclarados |
| `io.modelcontextprotocol/subscriptionId` | notificación en un flujo `subscriptions/listen` | Correlaciona una notificación con su suscripción |
| `traceparent`, `tracestate`, `baggage` | cualquiera | Contexto de traza de OpenTelemetry; la única excepción a la regla del prefijo (SEP-414) |

## Regla de rechazo

Una petición cuyo `_meta` no incluye `protocolVersion` o `clientCapabilities`
está mal formada: error JSON-RPC `-32602` y `400 Bad Request` sobre HTTP.

## Recuerda para el examen

- `clientInfo` y `serverInfo` son autodeclarados. Nunca uses ninguno para una
  decisión de seguridad o de enrutamiento.
- La prueba del prefijo reservado comprueba la SEGUNDA etiqueta, no la primera, y
  no si "mcp aparece en algún lugar de la cadena".
- Sin agrupamiento: una petición o notificación por cuerpo de POST de Streamable
  HTTP, un mensaje por línea de stdio.
- Un `resultType` ausente de un servidor anterior significa `complete`. Un
  `resultType` no reconocido de cualquier servidor es inválido.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 2 y 3.
