---
description: Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28.
---

# Anatomía del resultado de una herramienta

Una referencia de una página para el dominio "Interactions and Execution" de MCPA, alineada a MCP 2026-07-28.

## tools/list, de un vistazo

| Campo | Dónde | Significado |
|-------|-------|-------------|
| `cursor` | request, opcional | token opaco de una página anterior; se omite en la primera petición |
| `tools` | result | las definiciones de herramientas de la página |
| `nextCursor` | result, opcional | presente, aunque sea como cadena vacía, siempre que queden más herramientas |
| `ttlMs` | result, obligatorio | indicación de frescura en milisegundos; el cliente puede guardar en caché hasta que caduque |
| `cacheScope` | result, obligatorio | `public` (compartible) o `private` (solo este contexto de autorización) |

La lista de herramientas no debe variar por conexión ni como efecto secundario de otra petición. Puede variar según la autorización presentada en la propia petición.

## tools/call y CallToolResult

| Campo | Obligatorio | Significado |
|-------|-------------|-------------|
| `content` | sí | lista de bloques de contenido; nunca se omite, puede estar vacía |
| `structuredContent` | no | cualquier valor JSON; debería cumplir el `outputSchema` de la herramienta cuando exista |
| `isError` | no | ausente o false significa éxito; true significa un error de ejecución de herramienta que el modelo puede leer y corregir |

## Catálogo de bloques de contenido

| Tipo de bloque | Campos obligatorios | Se usa para |
|----------------|---------------------|-------------|
| `text` | `text` | salida en lenguaje natural sin formato |
| `image` | `data` (base64), `mimeType` | imágenes destinadas al usuario |
| `audio` | `data` (base64), `mimeType` | salida hablada o sonora |
| `resource_link` | `uri`, `name` | apuntar a un recurso en lugar de incrustarlo |
| `resource` | objeto `resource` con `uri`, `mimeType` y `text` o `blob` | incrustar directamente el contenido de un recurso |

Cualquier bloque puede llevar `annotations`: `audience` (`user`, `assistant` o ambos), `priority` (de 0 a 1) y `lastModified`. Van junto a los demás campos del bloque, como hermanos de `data` o `resource`, nunca anidados un nivel más abajo.

## Valores por defecto de las anotaciones de herramientas

| Anotación | Valor por defecto | Nota |
|-----------|-------------------|------|
| `readOnlyHint` | false | true significa que la herramienta nunca modifica su entorno |
| `destructiveHint` | true | significativo solo cuando `readOnlyHint` es false |
| `idempotentHint` | false | true significa que repetir llamadas con los mismos argumentos no añade nada nuevo |
| `openWorldHint` | true | false significa que el dominio de interacción de la herramienta es cerrado |

Las cuatro son indicaciones, no garantías. Trátalas como no confiables salvo que el propio servidor sea confiable, y nunca tomes una decisión de seguridad a partir de una anotación sola.

## Los dos canales de error de una llamada a herramienta

| Situación | Canal | Ejemplo |
|-----------|-------|---------|
| La herramienta nombrada no existe | Error JSON-RPC | `-32602` |
| La herramienta se ejecutó pero encontró un problema que el modelo puede corregir | Resultado con `isError: true` | una fecha mal formada, un valor fuera de rango |

## listChanged en una línea

Un cliente abre `subscriptions/listen` con `toolsListChanged: true`, recibe primero `notifications/subscriptions/acknowledged` y luego un `notifications/tools/list_changed` (etiquetado con el id de suscripción de ese flujo) cada vez que el conjunto cambia, y vuelve a consultar con un `tools/list` ordinario.

## Recuerda para el examen

- La presencia de `nextCursor`, no su valor de verdad, decide si hay que seguir paginando; una cadena vacía es un valor de cursor válido.
- Las anotaciones de herramientas describen intención, no cumplimiento; las anotaciones de contenido describen un bloque, no la herramienta entera.
- `isError` es dato normal del resultado destinado al modelo, no un error de nivel de protocolo.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 10.
