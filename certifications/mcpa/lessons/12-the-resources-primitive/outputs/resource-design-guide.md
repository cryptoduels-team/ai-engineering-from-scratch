---
description: Una referencia de una página para diseñar y revisar recursos MCP, alineada a MCP 2026-07-28.
---

# Guía de diseño de recursos

Una referencia de una página para diseñar y revisar recursos MCP, alineada a MCP 2026-07-28.

## Los tres métodos

| Método | Devuelve | Cacheable |
|---|---|---|
| `resources/list` | El catálogo de recursos visible para el llamador: uri, name, description, mimeType, icons | Sí: ttlMs, cacheScope |
| `resources/templates/list` | Plantillas de URI RFC 6570 para familias de recursos | Sí: ttlMs, cacheScope |
| `resources/read` | Uno o más elementos de contenido en `contents` para una uri dada | Sí: ttlMs, cacheScope |

## Cómo elegir un esquema de URI

| Esquema | Úsalo cuando | Notas |
|---|---|---|
| `https://` | Un cliente capaz puede descargar los mismos bytes directamente de la web | Prefiere otro esquema si el servidor es el único camino al contenido |
| `file://` | El contenido se comporta como un sistema de archivos | No tiene por qué corresponder a un sistema de archivos real; sanea cada segmento de ruta |
| `git://` | El contenido está bajo control de versiones | Identifica el ref en la autoridad o en la ruta, no en una cadena de consulta |
| Personalizado | Cualquier otra cosa | Debe seguir RFC 3986; ponle un espacio de nombres del dominio del servidor |

## Forma del contenido

- Texto: `{"uri": ..., "mimeType": ..., "text": ...}`
- Binario: `{"uri": ..., "mimeType": ..., "blob": "<base64>"}`
- Una sola lectura puede devolver más de un elemento en `contents` (por ejemplo, un recurso tipo directorio que devuelve todos los archivos que contiene).

## Lista de comprobación de manejo de errores

- [ ] Un recurso ausente o inválido devuelve el error JSON-RPC `-32602` (Invalid params), nunca `-32601` ni `-32002`.
- [ ] `error.data.uri` nombra el recurso que se solicitó.
- [ ] Un recurso ausente nunca vuelve como un resultado completo con un array `contents` vacío.
- [ ] Los fallos internos usan `-32603`, no un error con forma de recurso.
- [ ] Un cliente sigue reconociendo el `-32002` heredado de servidores antiguos, aunque un servidor 2026-07-28 no debe emitirlo.

## Tabla de decisión de cacheScope

| Contenido | cacheScope | ttlMs típico |
|---|---|---|
| Un catálogo o registro de cambios público idéntico para todo llamador | `public` | De minutos a horas |
| Un recurso que depende del llamador autenticado | `private` | De segundos a unos minutos |
| Contenido que cambia en cada lectura | cualquiera | `0` |

`cacheScope` es una frontera de compartición, no un control de acceso. Autoriza cada lectura sin importar lo que digan las indicaciones de caché.

## Lista de comprobación de seguridad

- [ ] Valida cada URI antes de que llegue al almacenamiento o a una consulta de base de datos.
- [ ] Sanea los segmentos de ruta contra una raíz sintética, por ejemplo `posixpath.normpath("/" + tail)`, para que una secuencia `..` nunca pueda resolverse fuera de esa raíz.
- [ ] Autoriza cada lectura individualmente; un recurso visible en `resources/list` no es automáticamente legible por todo llamador.
- [ ] Codifica el contenido binario en base64 dentro de `blob`, nunca incrustes bytes crudos en `text`.
- [ ] Trata el contenido del recurso como dato no confiable cuando llega al modelo, no como instrucciones.

## Recuerda para el examen

- Los recursos los impulsa la aplicación: el host decide cuándo entra uno en contexto, no el modelo.
- `-32602` es el código moderno de no encontrado y lleva `data.uri`; `-32002` es solo heredado.
- Un array `contents` vacío nunca es una forma válida de informar un recurso ausente.
- `resources/read` es una de las seis operaciones cuyos resultados completos deben llevar `ttlMs` y `cacheScope`.
- La petición de suscripción moderna es `subscriptions/listen` con un filtro `resourceSubscriptions`, no el retirado `resources/subscribe`.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 10.
