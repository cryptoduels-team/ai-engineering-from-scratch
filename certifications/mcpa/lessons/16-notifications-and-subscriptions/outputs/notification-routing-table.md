---
description: Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28.
---

# Tabla de enrutamiento de notificaciones

Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28.

## Dos canales, nunca mezclados

| Canal | Lo abre | Etiqueta que lleva cada mensaje | Métodos de notificación |
|---|---|---|---|
| Flujo de escucha | `subscriptions/listen` (una petición) | `_meta["io.modelcontextprotocol/subscriptionId"]`, igual al id de la petición de escucha | `notifications/subscriptions/acknowledged`, `notifications/tools/list_changed`, `notifications/prompts/list_changed`, `notifications/resources/list_changed`, `notifications/resources/updated` |
| La respuesta propia de una petición | Cualquier petición ordinaria | Nada compartido entre peticiones; `progress` lleva `progressToken`, `message` requiere el `logLevel` propio de esa petición | `notifications/progress`, `notifications/message` |

## Abrir y cerrar una suscripción

1. El cliente envía `subscriptions/listen` con un filtro `notifications`: `toolsListChanged`, `promptsListChanged`, `resourcesListChanged` (booleanos) y `resourceSubscriptions` (una lista de URIs).
2. La primera respuesta del servidor en ese flujo es `notifications/subscriptions/acknowledged`, que devuelve el subconjunto concedido y el id de suscripción, que es igual al id de la propia petición de escucha. No se envía nada más antes de eso.
3. Cada mensaje posterior del flujo repite ese mismo id de suscripción, que es como un cliente demultiplexa varias suscripciones abiertas que comparten un canal.
4. Una suscripción termina por cancelación del cliente (cerrar el flujo SSE en HTTP o enviar `notifications/cancelled` en stdio), por cierre ordenado iniciado por el servidor (un resultado `complete` en la petición de escucha original, con el id de suscripción en `_meta`) o por una caída abrupta del transporte, que no lleva mensaje alguno.
5. En stdio, una reconexión tras una caída o un reinicio no conserva memoria: el cliente reenvía `subscriptions/listen`, con un id nuevo, para reconstruir cada flujo que aún quiera.

## Progreso

- El cliente se apunta con `_meta.progressToken` (una cadena o un entero, único entre sus propias peticiones activas).
- `progress` debe aumentar estrictamente en cada notificación, aunque `total` sea desconocido; `total` y `message` son opcionales.
- Las notificaciones se detienen cuando la petición termina; ambos lados deberían limitar el ritmo en lugar de inundar el canal.
- El progreso nunca lleva id de suscripción y nunca aparece en un flujo de escucha.

## Cancelación según el transporte

| Transporte | Cómo cancela el cliente | Qué envía el servidor |
|---|---|---|
| Streamable HTTP | Cierra el flujo de respuesta SSE de la petición | Nada; el flujo cerrado es la señal de cancelación por sí mismo |
| stdio | Envía `notifications/cancelled` con `requestId` y un `reason` opcional | Nada para una petición ordinaria; `notifications/cancelled` solo para desmontar un flujo de escucha que el propio servidor está cerrando |

## Las carreras son normales, no errores

Un mensaje generado antes de que una cancelación surta efecto puede seguir llegando cuando el receptor ya dejó de rastrearlo. Ninguno de los dos lados lo trata como un fallo: el emisor puede descubrir que ya no queda nada que cancelar, y el receptor descarta un mensaje que ya no reconoce en lugar de enrutarlo a alguna parte.

## Recuerda para el examen

- El progreso y la notificación `message` de logging, ya obsoleta, nunca llevan id de suscripción; una notificación de suscripción siempre lo lleva.
- Un servidor puede originar `notifications/cancelled` por una única razón: desmontar un flujo de suscripción que está cerrando. Nunca por ninguna otra.
- `resources/subscribe` y `resources/unsubscribe` no existen en 2026-07-28; vigila un recurso mediante `subscriptions/listen` con `resourceSubscriptions`.
- Cerrar un proceso stdio no es en sí una cancelación; en stdio, la cancelación es siempre un mensaje `notifications/cancelled` explícito que nombra la petición.
- Un resultado de cierre ordenado y una caída abrupta del transporte son señales distintas; solo el primero le dice al cliente que la suscripción terminó limpiamente.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 8.
