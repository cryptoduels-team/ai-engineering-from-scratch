---
id: cache-scope-private
title: A shared cache in front of private notes
card: protocols
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [mcp, caching, cache-scope, ttl, resources]
minutes: 8
lessons: [phases/13-tools-and-protocols/10-mcp-resources-and-prompts, phases/13-tools-and-protocols/07-building-an-mcp-server]
manuals: []
practice: []
cheatsheet: [mcp-server-build]
related: [protocols/tool-resource-or-prompt]
updated: 2026-11-03
---

Un servidor de notas quiere un cache compartido delante de él, para que sus resultados de `resources/read` lleven un scope público y un hint de frescura de cinco minutos. Un revisor de seguridad objeta. ¿Cuál es el riesgo, qué scope y frescura eliges para una nota de usuario, y qué haces con un resultado que nunca debe almacenarse en absoluto?

## Respuesta corta

Un scope público deja que un cache compartido le entregue la nota de un usuario a otro usuario que pide la misma URI. El contenido ligado a un usuario recibe `cacheScope: "private"`, lo que ata la entrada al contexto de credencial que hizo la petición, y una frescura corta como un minuto. MCP define solo `public` y `private`, así que un resultado con secretos o de cambio rápido recibe `private` con `ttlMs: 0`, y el host añade una regla no-store más estricta en su propia política de cache.

## Respuesta completa

### Dos scopes, una regla

| Scope | Significado | Uso típico |
|---|---|---|
| `public` | puede reutilizarse entre usuarios cuando la autorización lo permite | un catálogo público de prompts |
| `private` | ligado al usuario o contexto de credencial que hizo la petición | contenido de nota del usuario |

Los hints describen frescura y sharing. Nunca reemplazan la autorización. El servidor aún autoriza cada lectura, y una respuesta cacheada no debe cruzar contextos de autorización.

### Qué resultados llevan hints

`tools/list`, `resources/list`, `prompts/list`, `resources/templates/list`, `resources/read` y `server/discover` son cacheables e incluyen `ttlMs` y `cacheScope`. Un resultado de `prompts/get` renderizado está completo, pero no es uno de los resultados cacheables. Un default seguro es `ttlMs: 0` con `cacheScope: "private"`.

### Escogiendo la frescura

Escoge el TTL desde el rate de cambio de los datos y el daño de la staleness. Un catálogo público de prompts puede vivir por minutos. Una lectura de nota privada puede usar un minuto. Los ejemplos de la lección usan `300000` para una lista de recursos, `600000` para una lista de prompts y `3600000` para discovery.

### Keys y determinismo

Una cache key debe incluir cada dimensión de request que cambia visibilidad: tenant, usuario, scope, locale y cursor de paginación. Si un cache compartido no puede expresar esas dimensiones de forma segura, usa `private` con un TTL cero y una política no-store a nivel de host. Los resultados de lista también necesitan orden determinista, para que resultados iguales den cache keys estables y contexto de modelo estable.

### El cambio

Un cache compartido ahorra trabajo en catálogos públicos y no cuesta nada en seguridad allí. En contenido privado compra unos pocos milisegundos y arriesga una fuga cross-usuario que ningún TTL puede acortar a cero. Cachea el catálogo, no la nota.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué `resources/list` debe devolver un orden estable? Esperado: para que respuestas equivalentes produzcan cache keys estables y contexto de modelo estable, y las UIs del host no salten entre refreshes.
- **Nivel 2:** Un cliente recibe una lista cacheada y quiere saber cuándo cambia. ¿Qué hace? Esperado: abre `subscriptions/listen` con la categoría de list-change, y refetch-ea tras la expiración o tras un evento.
- **Nivel 3:** `tools/list` difiere por principal debido a autorización por usuario. ¿Qué scope? Esperado: `private`; la visibilidad de tools por usuario no debe sentarse detrás de un cache público compartido.
- **Nivel 4:** El equipo propone `cacheScope: "no-store"`. ¿Qué respondes? Esperado: no es un valor de MCP; devuelve `private` con `ttlMs: 0` y aplica no-store en la política de cache del host.

## Respuestas incorrectas

- "Un TTL corto hace seguro el scope público." El scope decide quién puede compartir una entrada, y el TTL por cuánto tiempo. Un segundo de sharing aún filtra la nota.
- "Los hints de cache son la autorización." Son hints de frescura y sharing. El servidor autoriza cada lectura por su cuenta.
- "Solo las listas de tools necesitan hints de cache." Las lecturas de recursos y el discovery también los llevan, y una lectura específica de usuario es donde el scope privado importa más.

## Enseñado en

La [lección de recursos y prompts](../../../phases/13-tools-and-protocols/10-mcp-resources-and-prompts/) trata los hints de cache como parte de la corrección, y la [lección del servidor](../../../phases/13-tools-and-protocols/07-building-an-mcp-server/) lista qué resultados los llevan.