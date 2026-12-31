---
description: Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28.
---

# Referencia de prompts y completado

Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28.

## prompts/list

- Cacheable y paginada: los resultados con `resultType: "complete"` llevan `ttlMs` (entero, 0 o más) y `cacheScope` (`public` o `private`).
- La petición lleva un `cursor` opaco opcional; el resultado incluye `nextCursor` solo cuando queda otra página.
- No debe variar por conexión; puede variar según la autorización de la petición.
- Un cursor no reconocido es `-32602`, nunca un retroceso silencioso a la primera página.

## prompts/get

- Petición: `name` y un mapa `arguments` de cadenas.
- No es una de las seis operaciones cacheables: sin `ttlMs` ni `cacheScope` en el resultado.
- Puede responder con un `InputRequiredResult` en lugar de un resultado final (peticiones de múltiples idas y vueltas).
- El resultado lleva `description` y `messages`, cada uno con un `role` (`user` o `assistant`) más un bloque de contenido.

## Tipos de contenido de PromptMessage

| Tipo | Lleva | Uso típico |
|------|-------|------------|
| `text` | `text` | La instrucción renderizada, ya con los argumentos sustituidos |
| `image` | `data` en base64, `mimeType` | Contexto visual incrustado en el mensaje |
| `audio` | `data` en base64, `mimeType` | Contexto de audio incrustado en el mensaje |
| `resource_link` | `uri`, `name`, `description` opcional, `mimeType` | Apuntar a un recurso sin incrustar sus bytes |
| `resource` (incrustado) | `uri`, `mimeType`, `text` o `blob` | Contenido pequeño de un recurso enviado directamente en el mensaje |

## Errores

| Situación | Código |
|-----------|--------|
| Nombre de prompt desconocido | `-32602` |
| Argumento obligatorio ausente | `-32602` |
| Cursor de paginación no reconocido | `-32602` |
| Fallo interno del servidor | `-32603` |

No existe un canal `isError` al estilo de las herramientas para los prompts: renderizar una plantilla no ejecuta nada, así que un nombre incorrecto o un argumento ausente es siempre un error de protocolo, nunca un resultado parcial para que el modelo lo parchee.

## completion/complete

- Petición: `ref` (`ref/prompt` por nombre, o `ref/resource` por URI o plantilla de URI), `argument` (`name`, `value`), `context.arguments` opcional (nombres y valores de argumentos ya resueltos).
- Resultado: `completion.values` (como máximo 100, ordenados), `total` opcional y `hasMore`.
- `hasMore` es `true` siempre que el número real de coincidencias supere 100, sin importar cómo llegó el cliente hasta ahí.
- No cacheable: sin `ttlMs` ni `cacheScope` en el resultado.
- Requiere que el servidor declare la capacidad `completions: {}` en `server/discover`.

## Tipos de referencia

| Tipo | Ejemplo |
|------|---------|
| `ref/prompt` | `{"type": "ref/prompt", "name": "code_review"}` |
| `ref/resource` | `{"type": "ref/resource", "uri": "file:///src/{path}"}` |

## Recuerda para el examen

- Los prompts los controla el usuario; las herramientas las controla el modelo; los recursos los impulsa la aplicación.
- `prompts/list` es cacheable; `prompts/get` y `completion/complete` no lo son.
- Un prompt desconocido, un argumento obligatorio ausente y un cursor inválido son todos `-32602`.
- `context.arguments` acota los completados usando respuestas que el usuario ya dio, no nuevas.
- El tope de 100 valores y `hasMore` son independientes de los cursores de paginación; el completado nunca usa un cursor.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`.
