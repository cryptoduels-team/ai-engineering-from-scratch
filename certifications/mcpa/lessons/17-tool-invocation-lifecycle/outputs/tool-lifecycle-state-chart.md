---
description: Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28. Consúltala junto a una implementación de cliente o servidor mientras escribes código de ciclo de vida o manejo de errores.
---

# Diagrama de estados del ciclo de vida de una invocación de herramienta

Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28. Consúltala junto a una implementación de cliente o servidor mientras escribes código de ciclo de vida o manejo de errores.

## Los ocho puntos de control

| Punto de control | ¿Pasa por la red? | Qué decide | Cómo puede terminar |
|---|---|---|---|
| Discover | Sí, `server/discover` (cacheable) | Qué versiones y capacidades ofrece el servidor | `-32022` si la versión del cliente no se admite |
| List | Sí, `tools/list` (cacheable, orden determinista) | Qué herramientas, esquemas y anotaciones existen | Nada específico de una herramienta; una lista estable |
| Select | No | Qué herramienta elige el modelo, a partir del contexto que ya tiene | No aplica; ocurre por completo dentro del host |
| Confirm | No | Si una persona aprueba antes de que la llamada siquiera se envíe | El ciclo simplemente termina aquí si se deniega |
| Call | Sí, `tools/call` | La petición sale efectivamente del cliente | Nada aún; esto solo arranca el siguiente punto de control |
| Validate | Sin mensaje nuevo; condiciona la respuesta | ¿Expone el servidor una herramienta con este nombre? | Error de protocolo `-32602` si es desconocida, sin ejecución ni resultado |
| Execute | Sin mensaje nuevo; condiciona la respuesta | ¿Son válidos los argumentos según el esquema?, ¿tiene éxito el handler? | Resultado `isError` para una entrada mala o un fallo de negocio; `-32603` solo para un fallo genuinamente inesperado |
| Result | Sí, la respuesta a `tools/call` | `resultType` es `complete` o `input_required` | `input_required` vuelve al ciclo hacia call; `complete` es final |

## Los dos canales de error

| Canal | Forma | Se usa para | El modelo puede autocorregirse |
|---|---|---|---|
| Error de protocolo | `error` de JSON-RPC | Herramienta desconocida (`-32602`), petición mal formada, fallo genuino del servidor (`-32603`) | No, así que los clientes no deben reintentarlo a ciegas |
| Error de ejecución de herramienta | Resultado completo, `isError: true` | Argumento malo, fallo de una API externa, violación de una regla de negocio | Sí, es el canal construido para eso |

Regla práctica: validate solo produce error de protocolo. Execute produce casi siempre un error de ejecución de herramienta, y solo recurre a un error de protocolo cuando el fallo no era algo que la entrada del llamador hubiera podido evitar.

## Pausar, cancelar y reemitir

| Situación | Qué ocurre | Qué hace el llamador |
|---|---|---|
| `resultType: "input_required"` | El servidor necesita más entrada; se incluyen `inputRequests`, `requestState` o ambos | Reintentar con un id JSON-RPC nuevo, `inputResponses` con las claves correspondientes, `requestState` devuelto exactamente |
| Tiempo de espera duro | No se produce ningún resultType para este intento | Streamable HTTP: cerrar el flujo de la petición. stdio: enviar `notifications/cancelled` con el `requestId` y, opcionalmente, un motivo |
| Flujo roto | La petición y su desenlace se pierden; nada de esto es reanudable | Reemitir con un id nuevo; tratar `idempotentHint` como indicación, no como garantía, antes de repetir una llamada con efectos secundarios |
| Respuesta tardía tras la cancelación | Llega igualmente un resultado o un error para un id que el llamador ya dio por perdido | Ignorarlo |

## Lista de comprobación antes de publicar una ruta tools/call

- Los nombres de herramienta desconocidos devuelven siempre `-32602`, nunca `-32601`.
- Los fallos de esquema de argumentos y los fallos de reglas de negocio vuelven como resultados con `isError: true`, nunca como errores JSON-RPC.
- Cada petición, incluidos los reintentos, lleva `_meta` con la versión de protocolo y las capacidades del cliente.
- Cada reintento tras `input_required` usa un id nuevo y devuelve `requestState` byte a byte.
- Cada reemisión tras un flujo roto usa un id nuevo, y las herramientas con efectos secundarios devuelven un handle opaco y explícito para que una reemisión pueda actuar sobre el estado en lugar de adivinar.
- Los tiempos de espera tienen un máximo duro que se aplica incluso mientras siguen llegando notificaciones de progreso.
- La cancelación en stdio es una notificación, nunca una petición que espera respuesta.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 5, 7 y 8.
