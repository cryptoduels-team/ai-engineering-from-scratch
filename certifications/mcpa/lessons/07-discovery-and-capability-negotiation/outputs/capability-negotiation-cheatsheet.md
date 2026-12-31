---
description: Una referencia de una página para el dominio "Architecture and Components" de MCPA, alineada a MCP 2026-07-28.
---

# Guía rápida de negociación de capacidades

Una referencia de una página para el dominio "Architecture and Components" de MCPA, alineada a MCP 2026-07-28.

## server/discover de un vistazo

| Campo | Dónde | Significado |
|-------|-------|-------------|
| `supportedVersions` | result | Versiones de protocolo que el servidor acepta; elige una para las peticiones posteriores |
| `capabilities` | result | Un objeto `ServerCapabilities`: lo que el servidor ofrece |
| `instructions` | result, optional | Orientación en lenguaje natural para el modelo, no una copia de las descripciones de herramientas |
| `io.modelcontextprotocol/serverInfo` | `result._meta` | Nombre y versión autodeclarados, solo para visualización y registros |
| `ttlMs` | result | Indicación de frescura en milisegundos; `DiscoverResult` es un `CacheableResult` |
| `cacheScope` | result | `public` o `private`; nunca un control de acceso por sí mismo |

Implementarlo: obligatorio para todo servidor. Llamarlo: opcional para un cliente, que puede enviar cualquier petición directamente y gestionar un error de versión si alguno vuelve.

## ServerCapabilities y ClientCapabilities en paralelo

| Clave de ServerCapabilities | Significado | Clave de ClientCapabilities | Significado |
|---|---|---|---|
| `tools {listChanged}` | ofrece herramientas, puede notificar cambios | `elicitation {form, url}` | puede responder a elicitation en modo formulario o URL |
| `resources {listChanged, subscribe}` | ofrece recursos, puede notificar o aceptar suscripciones | `sampling` (deprecated) | puede devolver al servidor completions del LLM |
| `prompts {listChanged}` | ofrece plantillas de prompt | `roots` (deprecated) | puede listar directorios raíz |
| `completions {}` | ofrece completado de argumentos | `extensions {}` | admite extensiones nombradas del lado del cliente |
| `logging {}` (deprecated) | puede emitir notificaciones de log | | |
| `extensions {}` | admite extensiones nombradas del lado del servidor | | |

Un objeto vacío significa que está admitido sin nada extra que configurar. Una clave ausente significa que la primitiva o característica no se ofrece en absoluto.

## La regla de negociación

`DiscoverResult.capabilities` describe al servidor, una sola vez, de forma cacheable. No dice nada sobre lo que puede aceptar una petición concreta de un cliente. `_meta["io.modelcontextprotocol/clientCapabilities"]` describe al cliente, y debe estar presente, ser correcto y estar actualizado en cada petición, porque un servidor nunca debe inferirlo a partir de una llamada anterior, ni siquiera en la misma conexión.

## MissingRequiredClientCapabilityError (-32021)

- Se devuelve cuando atender una petición requiere una capacidad que su propio `clientCapabilities` no declaró.
- `data.requiredCapabilities` tiene la forma de `ClientCapabilities` y nombra exactamente lo que faltaba.
- Estado HTTP: `400 Bad Request`.
- Solución: reintenta la misma petición con la capacidad declarada en el `_meta` de esa propia petición, no en otra.

## UnsupportedProtocolVersionError (-32022)

- Se devuelve cuando una petición nombra una versión de protocolo que el servidor no implementa.
- `data.supported` lista las versiones que el servidor acepta; `data.requested` repite la solicitada.
- Estado HTTP: `400 Bad Request`.
- Solución: reintenta con un id de petición nuevo, usando una versión tomada de `data.supported`.
- Un servidor solo moderno debería nombrar sus versiones admitidas incluso al rechazar una petición `initialize` heredada, ya que los clientes heredados no pueden avanzar por su cuenta.

## Lista de comprobación para reintentos

1. Lee el `data` del error; nunca adivines una versión o una capacidad con la que reintentar.
2. Emite un id JSON-RPC totalmente nuevo para el reintento; no reutilices el id de la petición fallida.
3. Cambia solo lo que pidió el error; mantén igual el resto de la petición.
4. No almacenes en caché una respuesta `-32021` o `-32022` como si fuera un resultado normal.
5. No supongas que una petición posterior hereda algo declarado en una anterior.

## Recuerda para el examen

- `server/discover` es obligatorio de implementar, opcional de llamar.
- Herramienta desconocida es `-32602`; método desconocido es `-32601`; capacidad faltante es `-32021`; versión no admitida es `-32022`.
- `serverInfo` y `clientInfo` son autodeclarados, para visualización y registro, nunca para decisiones de seguridad.
- Solicitar una versión de protocolo real más antigua mediante la forma moderna de `_meta` no equivale a ser un cliente heredado; un cliente heredado envía `initialize` en su lugar.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 6.
