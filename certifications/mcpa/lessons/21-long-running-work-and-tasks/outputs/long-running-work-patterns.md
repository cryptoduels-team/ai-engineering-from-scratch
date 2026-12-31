---
description: Una guía de decisiones de una página para MCP 2026-07-28, centrada en el dominio "Interactions and Execution". Consúltala junto a las descripciones de herramientas de un servidor cuando una herramienta podría no terminar dentro de una petición.
---

# Patrones de trabajo de larga duración

Una referencia de decisiones de una página para MCP 2026-07-28, alineada al dominio "Interactions and Execution". Consúltala junto a las descripciones de herramientas de un servidor cuando una herramienta podría no terminar dentro de una petición.

## Decide en este orden

1. **Llamada simple.** El trabajo es barato y determinista y termina bastante antes de un tiempo de espera normal de petición. Devuelve `resultType: "complete"` directamente. La mayoría de las herramientas se detienen aquí.
2. **Multi Round-Trip Request (MRTR).** El servidor necesita una respuesta corta del cliente —una elicitation, una llamada de sampling o una lista de roots— antes de poder terminar esa misma petición. Devuelve `resultType: "input_required"` y deja que el cliente reintente la petición original con un id nuevo, `inputResponses` y el `requestState` devuelto. Todo el intercambio sigue completándose en unas pocas idas y vueltas.
3. **Una tarea.** El trabajo en sí puede durar más que un tiempo de espera de petición, puede necesitar entrada a mitad de la ejecución en lugar de al principio, se beneficia de sobrevivir a un reinicio del cliente o debería admitir cancelación cooperativa. Requiere que el cliente haya declarado `io.modelcontextprotocol/tasks` en esta petición y que el servidor lo anuncie en `server/discover`.
4. **Un handle emitido por el servidor.** Aquí el estado no tiene que ver con esperar a que termine una operación. Es estado de aplicación entre llamadas —un carrito, una sesión abierta, una transacción— que el modelo va llevando como un argumento ordinario (el patrón de SEP-2567 de la lección 04). El `taskId` de una tarea es un caso particular de este patrón general, acotado específicamente a sondear una unidad de trabajo diferido.

## Lista de comprobación de negociación de capacidades

- El cliente declara su apoyo en `io.modelcontextprotocol/clientCapabilities.extensions["io.modelcontextprotocol/tasks"]` en cada petición que podría necesitarlo, no una vez para toda la sesión; no hay sesión donde recordarlo.
- El servidor declara la misma extensión en `capabilities.extensions` de `server/discover`.
- Un servidor MUST NOT devolver `CreateTaskResult` a una petición que no declaró la extensión. Si aún puede completar el trabajo dentro de esa petición, devuelve un resultado ordinario; solo cuando no puede atender la petición sin una tarea devuelve `-32021` (Missing Required Client Capability) con `data.requiredCapabilities`. `tasks/get`, `tasks/update` y `tasks/cancel` de un cliente que no declaró la extensión en esa petición también reciben `-32021`.
- El servidor decide por petición si crea una tarea. Un cliente que declaró la extensión debe gestionar tanto un resultado normal como `resultType: "task"` para la misma herramienta.
- Solo `tools/call` admite aumento con tareas en esta revisión.

## Campos de CreateTaskResult

| Campo | Significado |
|---|---|
| `resultType` | Siempre `"task"` en este resultado |
| `taskId` | Identificador duradero, no adivinable, generado por el servidor |
| `status` | Normalmente `"working"` al crearse |
| `createdAt`, `lastUpdatedAt` | Marcas de tiempo ISO 8601 |
| `ttlMs` | Duración de caducidad desde la creación, o `null` para ningún límite anunciado |
| `pollIntervalMs` | Retardo mínimo sugerido antes del siguiente sondeo |
| `statusMessage` | Contexto opcional para una persona o para el modelo |

Duradero antes de devolver: un servidor no debe entregar un `taskId` hasta que un `tasks/get` para él ya resuelva.

## Reglas de sondeo y de estado

- `tasks/get` en sí siempre completa, así que su propio `resultType` es `"complete"`. El campo `status` anidado, no el `resultType` externo, lleva `working`, `input_required`, `completed`, `failed` o `cancelled`.
- No existe `tasks/result`. Una instantánea `completed` incrusta el resultado original en `result`. Una instantánea `failed` incrusta el error JSON-RPC en `error`.
- No existe `tasks/list`. La ausencia de estado eliminó la sesión a la que se podría acotar una lista con seguridad; expón en su lugar una herramienta de dominio autorizada y filtrada si el historial es un requisito del producto.
- Un resultado de herramienta con `isError: true` sigue siendo una tarea `completed`; `failed` está reservado para un error de protocolo JSON-RPC durante la ejecución.

## Entrada a mitad de vuelo frente a MRTR

| | Antes de crear la tarea | Durante la ejecución de la tarea |
|---|---|---|
| Mecanismo | MRTR del núcleo sobre la petición original | `input_required` de la tarea más `tasks/update` |
| Acción del cliente | Reintentar el método original con un id nuevo, `inputResponses` y el `requestState` devuelto | Enviar `tasks/update` con `inputResponses`; no reintentar `tools/call` |
| Dónde verlo | La propia respuesta de `tools/call` | El mapa `inputRequests` de la respuesta de `tasks/get` |

Las claves de `inputRequests` son únicas durante toda la vida de la tarea. Un servidor ignora los `inputResponses` de claves desconocidas, ya respondidas o reemplazadas. Un cliente deduplica las claves repetidas entre sondeos antes de volver a mostrarlas.

## Cancelación

- `tasks/cancel` es cooperativo: señala la intención y devuelve un acuse vacío `resultType: "complete"`. No garantiza que el trabajo se haya detenido, y la tarea puede alcanzar aún otro estado terminal.
- Nunca uses `notifications/cancelled` para una tarea. Esa notificación cancela una petición en vuelo; una vez que una petición devolvió `resultType: "task"`, ya se completó, y solo `tasks/cancel` puede llegar al trabajo duradero.

## Qué cambió frente a la característica experimental de 2025-11-25

| 2025-11-25 (eliminado) | Extensión de 2026-07-28 |
|---|---|
| `taskId` generado por el cliente mediante una clave de tarea en `_meta` | `taskId` generado por el servidor y devuelto en `CreateTaskResult` |
| `notifications/tasks/created` anunciaba la disponibilidad | El resultado que crea la tarea ya lleva el handle |
| Llamada bloqueante `tasks/result` | Incrustada en la misma respuesta de `tasks/get` |
| `tasks/list` paginada | Eliminada; sin sesiones no hay un alcance seguro entre llamadores |
| Estado inicial `submitted` | Las tareas empiezan en `working` (o en un estado posterior si la ejecución es inmediata) |
| Una capacidad `tasks` negociada al establecer la conexión | `io.modelcontextprotocol/tasks` declarada por petición; no existe un establecimiento de conexión |

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 4 y 14.
