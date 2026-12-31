---
description: Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28.
---

# Guía de migración de características de cliente obsoletas

Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28.

## Qué significa Deprecated

- Active: totalmente especificada, exigida por la revisión actual.
- Deprecated: sigue totalmente especificada y funcional, con una ruta de migración documentada y una ventana mínima de doce meses (medidos desde la publicación de la revisión que la deprecia) antes de que siquiera sea elegible para su eliminación.
- Removed: eliminada de la especificación en borrador, ausente de la siguiente revisión Current.
- La eliminación más temprana es la primera revisión publicada como Current una vez transcurrida la ventana. La fecha real de eliminación es una decisión aparte de los Core Maintainers y puede llegar más tarde.

## Las tres características de cliente que SEP-2577 dejó obsoletas

| Característica | Qué hacía | Ruta de migración | Eliminación más temprana |
|---|---|---|---|
| Roots | Permitía a un cliente entregar al servidor indicaciones de directorios como orientación informativa | Pasar directorios o archivos mediante parámetros de herramienta, URIs de recurso o configuración del servidor | Primera revisión a partir de 2027-07-28 |
| Sampling | Permitía a un servidor pedir al cliente que ejecutara una generación de LLM en su nombre | Integrarse directamente con la API de un proveedor de LLM | Primera revisión a partir de 2027-07-28 |
| Logging | Permitía a un servidor enviar notificaciones de log estructuradas a un cliente | Registrar en stderr en transportes stdio, o usar OpenTelemetry para observabilidad | Primera revisión a partir de 2027-07-28 |

## También en el registro de obsolescencia

| Característica | Obsoleta desde | Ruta de migración | Eliminación más temprana |
|---|---|---|---|
| Dynamic Client Registration | 2026-07-28 | Client ID Metadata Documents | Primera revisión a partir de 2027-07-28 |
| `includeContext: "thisServer" / "allServers"` | 2025-11-25 | Omite el campo o envía `"none"` (el valor por defecto) | Sigue a Sampling |
| Transporte HTTP+SSE | 2025-03-26 | Streamable HTTP | Tres meses después de que SEP-2596 llegue a Final |

## Todavía válidas, todavía en la red hoy (no las envuelvas como heredadas)

- `roots/list` como entrada de `inputRequests` de MRTR, condicionada a que el cliente declare la capacidad `roots`.
- `sampling/createMessage` como entrada de `inputRequests` de MRTR, condicionada a que el cliente declare la capacidad `sampling`.
- Una clave `io.modelcontextprotocol/logLevel` por petición en `_meta`, respondida con `notifications/message` en el flujo de respuesta de esa misma petición, en el nivel solicitado o superior, solo mientras esa petición está en vuelo.

## Realmente eliminado en 2026-07-28 (una lista distinta y más corta)

- `initialize` y `notifications/initialized`
- `Mcp-Session-Id` y los extremos de sesión GET y DELETE de Streamable HTTP
- `resources/subscribe` y `resources/unsubscribe` (usa `subscriptions/listen`)
- `ping`
- `logging/setLevel` (el fijador de nivel de log para toda la conexión; no queda sesión donde guardar un nivel)
- `notifications/roots/list_changed`
- `Last-Event-ID` y la reanudabilidad de SSE
- Cualquier petición iniciada por el servidor fuera de MRTR
- `tasks/result` y `tasks/list` (las tareas se movieron a la extensión `io.modelcontextprotocol/tasks`)
- `notifications/elicitation/complete` y el campo `elicitationId` del modo URL
- Los códigos de error `-32002` y `-32042`

## Recuerda para el examen

- Deprecated no es eliminated. Una característica puede estar totalmente funcional hoy y programada para eliminarse más tarde.
- `roots/list`, `sampling/createMessage` y un `logLevel` por petición pasan un verificador de red de 2026-07-28 sin envolverlos.
- `logging/setLevel` y `notifications/roots/list_changed` no existen en absoluto en 2026-07-28.
- Un distractor que nombra una fecha exacta de eliminación (en lugar de "la primera revisión a partir de") describe mal la ventana.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 11 y 15.
