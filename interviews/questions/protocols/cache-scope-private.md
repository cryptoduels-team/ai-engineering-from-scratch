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

Un servidor de notas quiere una caché compartida delante de él, para que sus resultados de `resources/read` lleven un scope público y un hint de frescura de cinco minutos. Una persona revisora de seguridad objeta. ¿Cuál es el riesgo, qué scope y frescura eliges para una nota de usuario, y qué haces con un resultado que nunca debe almacenarse en absoluto?

## Respuesta corta

Un scope público deja que una caché compartida le entregue la nota de un usuario a otro usuario que pide la misma URI. El contenido ligado a un usuario recibe `cacheScope: "private"`, lo que ata la entrada al contexto de credencial que hizo la petición, y una frescura corta como un minuto. MCP define solo `public` y `private`, así que un resultado con secretos o de cambio rápido recibe `private` con `ttlMs: 0`, y el host añade una regla no-store más estricta en su propia política de caché.

## Respuesta completa

### Dos scopes, una regla

| Scope | Significado | Uso típico |
|---|---|---|
| `public` | puede reutilizarse entre usuarios cuando la autorización lo permite | un catálogo público de prompts |
| `private` | ligado al usuario o contexto de credencial que hizo la petición | contenido de nota del usuario |

Los hints describen frescura y compartición. Nunca reemplazan la autorización. El servidor aún autoriza cada lectura, y una respuesta almacenada en caché no debe cruzar contextos de autorización.

### Qué resultados llevan hints

`tools/list`, `resources/list`, `prompts/list`, `resources/templates/list`, `resources/read` y `server/discover` son cacheables e incluyen `ttlMs` y `cacheScope`. Un resultado de `prompts/get` renderizado es completo, pero no es uno de los resultados cacheables. Un valor predeterminado seguro es `ttlMs: 0` con `cacheScope: "private"`.

### Escogiendo la frescura

Escoge el TTL desde la tasa de cambio de los datos y el daño del envejecimiento. Un catálogo público de prompts puede vivir por minutos. Una lectura de nota privada puede usar un minuto. Los ejemplos de la lección usan `300000` para una lista de recursos, `600000` para una lista de prompts y `3600000` para discovery.

### Claves y determinismo

Una clave de caché debe incluir cada dimensión de solicitud que cambia la visibilidad: tenant, usuario, scope, locale y cursor de paginación. Si una caché compartida no puede expresar esas dimensiones de forma segura, usa `private` con un TTL cero y una política no-store a nivel de host. Los resultados de lista también necesitan un orden determinista, para que resultados iguales den claves de caché estables y un contexto de modelo estable.

### El cambio

Una caché compartida ahorra trabajo en catálogos públicos y no cuesta nada en seguridad allí. En contenido privado compra unos pocos milisegundos y arriesga una fuga entre usuarios que ningún TTL puede acortar a cero. Almacena en caché el catálogo, no la nota.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué `resources/list` debe devolver un orden estable? Esperado: para que respuestas equivalentes produzcan claves de caché estables y un contexto de modelo estable, y las interfaces del host no salten entre refrescos.
- **Nivel 2:** Un cliente recibe una lista almacenada en caché y quiere saber cuándo cambia. ¿Qué hace? Esperado: abre `subscriptions/listen` con la categoría de list-change, y vuelve a solicitarla tras la expiración o tras un evento.
- **Nivel 3:** `tools/list` difiere por principal debido a autorización por usuario. ¿Qué scope? Esperado: `private`; la visibilidad de herramientas por usuario no debe quedar detrás de una caché pública compartida.
- **Nivel 4:** El equipo propone `cacheScope: "no-store"`. ¿Qué respondes? Esperado: no es un valor de MCP; devuelve `private` con `ttlMs: 0` y aplica no-store en la política de caché del host.

## Respuestas incorrectas

- "Un TTL corto hace seguro el scope público." El scope decide quién puede compartir una entrada, y el TTL por cuánto tiempo. Un segundo de compartición aún filtra la nota.
- "Los hints de cache son la autorización." Son hints de frescura y compartición. El servidor autoriza cada lectura por su cuenta.
- "Solo las listas de tools necesitan hints de cache." Las lecturas de recursos y el discovery también los llevan, y una lectura específica de usuario es donde el scope privado importa más.

## Enseñado en

La [lección de recursos y prompts](../../../phases/13-tools-and-protocols/10-mcp-resources-and-prompts/) trata los hints de cache como parte de la corrección, y la [lección del servidor](../../../phases/13-tools-and-protocols/07-building-an-mcp-server/) lista qué resultados los llevan.