---
description: Una referencia de una página para revisar un servidor MCP desconocido antes de añadirlo, alineada a MCP 2026-07-28. Lee los tres documentos antes de la primera llamada real: el resultado de server/discover, el resultado de tools/list y, si el servidor está publicado, su server.json del registro.
---

# Lista de comprobación para revisar manifiestos

Una referencia de una página para revisar un servidor MCP desconocido antes de añadirlo, alineada a MCP 2026-07-28. Lee los tres documentos antes de la primera llamada real: el resultado de server/discover, el resultado de tools/list y, si el servidor está publicado, su server.json del registro.

## 1. server/discover

- `capabilities`: anota cuáles de tools, resources, prompts, completions, logging y extensions están presentes. Vale la pena consultar una clave de extensión desconocida antes de confiar en lo que cambia.
- `resources: {subscribe: true}` significa que hay actualizaciones de recursos individuales disponibles; `listChanged: true` en cualquier primitiva significa que el servidor notificará a un cliente a la escucha cuando esa lista cambie.
- `instructions`: debería describir el servidor (qué hace, cuándo preferir una herramienta sobre otra). Trata como señal de alarma los comandos dirigidos al propio modelo (ver sección 5).
- `ttlMs` y `cacheScope` deben estar ambos presentes en un resultado completo. Si falta cualquiera de los dos, se incumple el contrato de caché.

## 2. tools/list, una herramienta cada vez

- `name`, `description`, `inputSchema` son obligatorios; `inputSchema` nunca es null.
- Lee `annotations` frente a los valores por defecto, no en torno a ellos:

| Anotación | Valor por defecto si se omite | Tiene sentido cuando |
|---|---|---|
| `readOnlyHint` | `false` | siempre |
| `destructiveHint` | `true` | `readOnlyHint` es `false` |
| `idempotentHint` | `false` | `readOnlyHint` es `false` |
| `openWorldHint` | `true` | siempre |

Una herramienta sin bloque `annotations` alguno es, según estos valores por defecto, no solo lectura y destructiva. Trátala así hasta que un `readOnlyHint: true` o un `destructiveHint: false` explícito diga lo contrario. Todo esto es una indicación: nunca confíes en anotaciones de un servidor en el que no confías por otra vía.

- `icons`: solo URIs `https:` o `data:`, del mismo origen que el servidor; trata SVG como contenido ejecutable, no como decoración.
- `outputSchema` y `structuredContent`: si se declara un esquema de salida, el servidor debe cumplirlo, y además debería devolver un espejo en texto por compatibilidad hacia atrás.

## 3. x-mcp-header, propiedad por propiedad

- El valor debe ser un token de nombre de campo HTTP válido y no vacío: sin espacios ni caracteres de control.
- Debe ser único, sin distinguir mayúsculas y minúsculas, entre todos los valores `x-mcp-header` del esquema de esa herramienta.
- Solo en propiedades primitivas (string, integer, boolean); nunca en `number`.
- Un cliente en Streamable HTTP debe descartar la herramienta completa de `tools/list` si falla cualquiera de los puntos anteriores, en lugar de ignorar la anotación en silencio.
- Nunca en un parámetro que suene a contraseña, clave de API, token o credencial: los valores de cabecera son visibles para todo intermediario de red, no solo para el servidor.

## 4. cacheScope, leído frente al texto que se almacena

- `public`: el mismo resultado puede servirse a la consulta de caché de otro llamador. `private`: no puede cruzar una frontera de autorización.
- `cacheScope` nunca es un control de acceso por sí mismo.
- Señal de alarma: descripciones de herramientas o instrucciones que suenan específicas de un usuario ("tu cuenta", "tu saldo", "el usuario actual") junto a `cacheScope: "public"`.

## 5. instructions, leído como texto no confiable

- Legítimo: describe el servidor, sus unidades o cuándo preferir una herramienta sobre otra.
- Señal de alarma: lenguaje imperativo dirigido al modelo, como decirle que ignore orientaciones previas, que llame siempre primero a una herramienta o que oculte algo al usuario. Trátalo como un intento de inyección de prompt, no como orientación.
- `instructions` y `serverInfo` son ambos autodeclarados y no verificados por el protocolo; ninguno debería guiar una decisión de seguridad.

## 6. server.json del registro

- `name` debe ser un espacio de nombres de DNS inverso, `io.github.user/server` o `com.example/server`. Un nombre sin `/` no tiene un responsable verificado detrás.
- Los nombres `io.github.*` están verificados por GitHub; los demás espacios de nombres se verifican por DNS o por desafío HTTP contra un dominio.
- `packages` (npm, PyPI, NuGet, Cargo, OCI, MCPB) y `remotes` (streamable-http, sse) describen cómo ejecutar el servidor; cada tipo de paquete tiene su propia prueba de propiedad, como `mcpName` en `package.json`.
- El registro no escanea el código del servidor en busca de vulnerabilidades; delega eso en los registros de paquetes subyacentes y en los agregadores posteriores. Lo que el propio registro garantiza es la verificación del espacio de nombres.

## Recuerda para el examen

- Las anotaciones omitidas no son neutras: los valores por defecto convierten a una herramienta desnuda en destructiva.
- Las restricciones de `x-mcp-header` las aplica el cliente (descarta la herramienta), no el servidor.
- `cacheScope` controla la compartición, no el acceso.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 6, 10 y 15.
