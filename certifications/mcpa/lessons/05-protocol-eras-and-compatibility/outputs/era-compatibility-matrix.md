---
description: Una referencia de una página para el dominio "MCP Fundamentals" de MCPA, alineada a MCP 2026-07-28.
---

# Matriz de compatibilidad de eras del protocolo

Una referencia de una página para el dominio "MCP Fundamentals" de MCPA, alineada
a MCP 2026-07-28.

## Cronología de revisiones

| Revisión | Era | Cambio destacado |
|---|---|---|
| 2024-11-05 | Legacy | Primera revisión pública: transportes stdio y HTTP+SSE, más el handshake legacy que abría cada conexión. |
| 2025-03-26 | Legacy | Streamable HTTP reemplaza a HTTP+SSE; autorización OAuth 2.1; anotaciones de herramienta; contenido de audio. |
| 2025-06-18 | Legacy | Salida estructurada de herramientas; enlaces a recursos; elicitación; clasificación de servidor de recursos OAuth; cabecera MCP-Protocol-Version; agrupamiento JSON-RPC eliminado. |
| 2025-11-25 | Legacy | Iconos; consentimiento de alcance incremental; guía de nombres de herramienta; elicitación en modo URL; tareas experimentales; los errores de validación pasan a ser errores de ejecución de herramienta. |
| 2026-07-28 | Modern | Núcleo sin estado, sin handshake ni sesiones; añade server/discover, Multi Round-Trip Requests, resultType y subscriptions/listen; mueve las tareas a una extensión; declara obsoletos roots, sampling, logging y Dynamic Client Registration. |

## Términos

- **Modern**: 2026-07-28 y posteriores. La versión, la identidad y las
  capacidades viajan como metadatos por petición.
- **Legacy**: 2025-11-25 y anteriores. Una conexión se abre con un handshake que
  crea una sesión.
- **Dual-era**: una implementación que soporta ambas, con una decisión explícita
  de era antes de analizar el mensaje.

## La sonda stdio

Envía `server/discover` antes de cualquier otra petición, llevando la versión
preferida del cliente en `_meta`:

1. Vuelve un `DiscoverResult`: el servidor es moderno. Usa una versión de
   `supportedVersions`.
2. Vuelve un error moderno reconocido (por ejemplo
   `UnsupportedProtocolVersionError`, código -32022): el servidor es moderno pero
   quiere otra versión. Reintenta con una de `data.supported`. No hagas
   respaldo.
3. Cualquier otro error, o ninguna respuesta dentro de un timeout razonable: el
   servidor es legacy. Haz respaldo al handshake legacy.

Nunca ligues el respaldo a un código de error específico: un error no reconocido
y un timeout significan lo mismo.

## La sonda HTTP

Intenta primero una petición moderna. Ante `400 Bad Request`, lee el cuerpo antes
de decidir:

- Un error JSON-RPC moderno reconocido en el cuerpo: el servidor es moderno.
  Reintenta o corrige la petición; no hagas respaldo.
- Un cuerpo vacío, o un cuerpo que no es un error moderno reconocido: el servidor
  es legacy. Haz respaldo al handshake legacy, y posiblemente también al
  transporte HTTP+SSE obsoleto.

## Matriz de compatibilidad

| Cliente | Servidor | Resultado |
|---|---|---|
| Modern | Modern | Funciona. server/discover es opcional; una discrepancia de versión se manifiesta como UnsupportedProtocolVersionError y el cliente reintenta con una versión mutuamente soportada. |
| Modern | Legacy | Falla. El servidor legacy no tiene metadatos por petición que leer; una sonda dual-era lo habría detectado antes de la petición que importaba. |
| Dual-era | Modern | Funciona. La sonda devuelve un DiscoverResult o un error moderno reconocido, así que el cliente sigue en modern. |
| Dual-era | Legacy | Funciona. La sonda devuelve un error no reconocido o agota el tiempo, así que el cliente hace respaldo al handshake legacy. |
| Legacy | Modern | Falla. La petición de apertura del cliente legacy es un método que el servidor moderno no implementa, y carece de los metadatos que un servidor moderno exige. |
| Legacy | Dual-era | Funciona. El servidor responde al handshake legacy y sirve a ese cliente bajo la revisión legacy negociada. |
| Legacy | Legacy | Funciona, enteramente bajo las reglas de su propia revisión legacy. |

## Recuerda para el examen

- En 2026-07-28 no hay handshake ni sesión; cada petición se describe a sí misma.
- La decisión de era es una propiedad del servidor, cacheada por proceso (stdio)
  o por origen (HTTP), y puede volver a sondearse si más tarde falla.
- Un servidor solo moderno debería seguir nombrando sus versiones soportadas en
  cualquier error que devuelva a un intento de conexión legacy, ya que un cliente
  solo legacy no tiene otra forma de saber qué funcionaría.
- Un error moderno reconocido nunca dispara un respaldo legacy. Solo lo hace un
  error no reconocido o un timeout.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 1 y 6.
