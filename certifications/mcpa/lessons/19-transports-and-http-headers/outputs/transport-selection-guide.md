---
description: Una referencia de una página para los dominios "Interactions and Execution" y "Architecture and Components" de MCPA, alineada a MCP 2026-07-28.
---

# Guía de selección de transporte

Una referencia de una página para los dominios "Interactions and Execution" y "Architecture and Components" de MCPA, alineada a MCP 2026-07-28.

## Cómo elegir un transporte

| Situación | Usa | Por qué |
|---|---|---|
| Un cliente lanza el servidor y es responsable de su ciclo de vida (una herramienta local, una extensión de IDE) | stdio | El entramado más simple, sin superficie de red, credenciales leídas del entorno |
| Un servidor es accesible por red a muchos clientes | Streamable HTTP | Un solo extremo, POST independientes, funciona detrás de balanceadores y pasarelas |
| Un flujo de bytes fiable que no es ni un subproceso ni HTTP (un socket de Unix, una conexión TCP) | Reutiliza el entramado de stdio | El enlace de stdio ya es JSON-RPC delimitado por saltos de línea sobre un flujo; solo el lanzamiento, `stderr` y el apagado son propios de un subproceso |
| Un cliente o servidor antiguo anterior a 2026-07-28 | Detecta primero la era (lección 05) y luego retrocede | Nunca supongas; sondea y cachea la decisión por proceso o por origen del servidor |

## stdio de un vistazo

- JSON-RPC delimitado por saltos de línea, un mensaje por línea, sin saltos de línea incrustados.
- `stdout` lleva solo mensajes MCP; el servidor nunca escribe una petición ahí.
- `stderr` es para registros de cualquier gravedad; un cliente no debe tratarlo como señal de error por sí mismo.
- Sin capa de cabeceras en absoluto: versión, capacidades e identidad viven solo en `_meta`.
- Cancela con `notifications/cancelled`; apaga cerrando `stdin` y luego escala si hace falta.
- Ante una salida inesperada: reinicia, pierde las peticiones en vuelo y reenvía `subscriptions/listen`.

## Cabeceras obligatorias de Streamable HTTP

| Cabecera | Campo de origen | Obligatoria para | Si no concuerda |
|---|---|---|---|
| `MCP-Protocol-Version` | `params._meta["io.modelcontextprotocol/protocolVersion"]` | Todo POST | `400` + `-32020` |
| `Mcp-Method` | `method` | Toda petición | `400` + `-32020` |
| `Mcp-Name` | `params.name`, o `params.uri` para `resources/read` | `tools/call`, `resources/read`, `prompts/get` | `400` + `-32020` |
| `Mcp-Param-{Name}` | Un argumento de herramienta marcado `x-mcp-header` en su esquema | Solo en herramientas que lo declaren | `400` + `-32020` |

Los nombres de cabecera no distinguen mayúsculas y minúsculas; los valores de cabecera, incluidos los nombres de método y de herramienta, sí.

## Codificación centinela base64

Se aplica a `Mcp-Name` y a cualquier valor de `Mcp-Param-{Name}`. Codifica como `=?base64?{Base64EncodedValue}?=` siempre que el valor:

- contenga un carácter fuera del ASCII visible, el espacio y el tabulador horizontal,
- tenga espacios en blanco al principio o al final, o
- ya encaje en el propio patrón centinela, para evitar ambigüedad.

En caso contrario, envía el valor sin cambios. Un servidor decodifica el centinela antes de comparar una cabecera con el cuerpo.

## Códigos de estado HTTP que no son errores JSON-RPC

| Situación | Estado | Cuerpo JSON-RPC |
|---|---|---|
| GET o DELETE al extremo MCP | `405` | Ninguno obligatorio |
| Cabecera `Origin` presente y no permitida | `403` | Ninguno obligatorio |
| POST de notificación aceptado | `202` | Ninguno; una notificación nunca recibe respuesta JSON-RPC |
| La cabecera no concuerda con el cuerpo | `400` | `-32020` `HeaderMismatch` |
| Versión de protocolo no admitida | `400` | `-32022` `UnsupportedProtocolVersionError` |
| Método desconocido | `404` | `-32601` `Method not found` |

## Qué eliminó 2026-07-28 de Streamable HTTP

- El flujo GET independiente y su evento `endpoint`.
- `Mcp-Session-Id` y el estado ligado a la sesión; cada petición se describe a sí misma.
- HTTP DELETE para terminar una sesión.
- La reanudación de flujos mediante `Last-Event-ID`; un flujo roto pierde esa petición, que se reemite con un id nuevo si es seguro.

## Recuerda para el examen

- El cuerpo es siempre la fuente de verdad; las cabeceras existen para el enrutamiento, nunca como una segunda autoridad.
- Un `403` por un Origin malo, un `405` para GET o DELETE y un `202` para una notificación aceptada son desenlaces de nivel HTTP, no resultados ni errores JSON-RPC.
- `-32020` es `HeaderMismatch`; no tiene relación con `-32021` (capacidad faltante) ni con `-32022` (versión no admitida).
- Los transportes personalizados sobre un flujo de bytes reutilizan el entramado de stdio en lugar de inventar uno nuevo.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 9.
