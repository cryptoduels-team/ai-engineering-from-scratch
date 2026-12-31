---
description: Una referencia de una página para implementar correctamente clientes y servidores MCP, alineada a MCP 2026-07-28.
---

# Guía de decisión de caché y paginación

Una referencia de una página para implementar correctamente clientes y servidores MCP, alineada a MCP 2026-07-28.

## ¿Necesita este resultado ttlMs y cacheScope?

Solo seis operaciones son cacheables, y solo cuando `resultType` es `"complete"`:

| Operación | cacheScope típico | Notas |
|-----------|-------------------|-------|
| `server/discover` | public | idéntico para todo llamador del servidor |
| `tools/list` | public (normalmente) | private solo si el propio conjunto de herramientas varía por llamador |
| `prompts/list` | public (normalmente) | misma regla que tools/list |
| `resources/list` | public o private | private si el propio listado se filtra por llamador |
| `resources/templates/list` | public | las plantillas rara vez varían por llamador |
| `resources/read` | depende del recurso | private para cualquier cosa específica de un usuario |

Un resultado `input_required` nunca es cacheable y no lleva ninguno de los dos campos. Un resultado producido al reintentar una petición MRTR tampoco se cachea nunca, aunque siga informando ambos campos.

## Cómo elegir ttlMs

- TTL más largo para datos que cambian poco (un documento de referencia estático, un catálogo de herramientas estable).
- TTL más corto para datos que cambian a menudo o donde quedarse desactualizado sale caro (la profundidad de una cola en vivo, un saldo).
- `0` cuando la respuesta debe tratarse siempre como desactualizada, como un recurso cuyo contenido el servidor no puede revocar mediante una notificación.
- Nunca negativo. Si eres un cliente y recibes un valor negativo, recórtalo a `0`.
- La ausencia de `ttlMs` en un servidor antiguo también significa `0`. No supongas un valor por defecto largo.

## Cómo elegir cacheScope

- `"public"`: los bytes no contienen nada específico de un llamador. Cualquier cliente, pasarela o proxy puede almacenarlos y reproducirlos a otro llamador.
- `"private"`: los bytes dependen de quién preguntó. Solo el mismo contexto de autorización puede reutilizar la copia cacheada.
- `cacheScope` es una instrucción de caché, nunca un control de acceso. El servidor sigue aplicando su propia autorización por primitiva en cada petición, y el cliente sigue autenticando cada llamada con normalidad; el alcance solo dice si una caché puede compartir lo que ya tiene.

## Lista de comprobación de la caché del cliente

- Clavea cada entrada de caché por el método de la petición más los parámetros que afectan al resultado (`uri` para `resources/read`, `cursor` para una llamada de lista paginada).
- Particiona las entradas privadas por el contexto de autorización del llamador. Nunca dejes que una entrada privada guardada para un token responda a una consulta de otro token.
- Nunca guardes un resultado `input_required`.
- Nunca guardes la finalización de un reintento MRTR.
- Ante una notificación `list_changed` relevante, invalida de inmediato las entradas de caché afectadas, incluso si su TTL aún no ha caducado.
- No sondees en segundo plano con un temporizador de TTL. Comprueba la frescura de forma perezosa, cuando se necesiten los datos.
- Si una nueva consulta falla (error de red, servidor caído), puedes servir la entrada desactualizada en lugar de fallarle al llamador de plano.

## Lista de comprobación de la paginación

- Trata `cursor` como una cadena opaca. Nunca lo analices, lo decodifiques ni infieras posición a partir de su contenido.
- No supongas un tamaño de página fijo. El servidor lo elige y puede cambiarlo entre páginas.
- Un `nextCursor` presente continúa la lista, incluido cuando su valor es `""`. Solo la ausencia de `nextCursor` significa que la lista terminó.
- Un cursor no reconocido devuelve `-32602 Invalid params`. Ante ese error, descarta las páginas cacheadas de ese listado y vuelve a empezar si necesitas el conjunto completo.
- No hay garantía de consistencia entre páginas. Si necesitas una instantánea real, vuelve a consultar desde el principio sin cursor.
- Un servidor debe usar el mismo `cacheScope` en cada página de una misma petición de listado.

## Recuerda para el examen

- `ttlMs` es una indicación de frescura, nunca una garantía de que los datos subyacentes no hayan cambiado.
- Un cursor de cadena vacía es válido y no es el final de la lista.
- Los resultados reintentados por MRTR nunca se cachean, aunque la especificación siga exigiendo ttlMs y cacheScope en ellos.
- El orden determinista de las listas ayuda a la caché propia del cliente y también a que la caché de prompt de un proveedor de LLM reutilice un prefijo idéntico byte a byte.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 10.
