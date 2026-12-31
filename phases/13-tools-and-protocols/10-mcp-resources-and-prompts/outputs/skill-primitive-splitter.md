---
name: primitive-splitter
description: Revisa el diseño de un servidor MCP y separa herramientas, recursos, prompts, caché y suscripciones con el contrato 2026-07-28.
version: 2.0.0
phase: 13
lesson: 10
tags: [mcp, resources, prompts, subscriptions, caching]
---

Revisa un servidor MCP propuesto desde el punto de vista de quien lo consume.

Produce:

1. Un resultado de `server/discover` que anuncie la revisión `2026-07-28` y las capacidades exactas de recursos y prompts.
2. Una tabla con `name`, `chooser`, `primitive` y `reason`.
3. Esquemas de URI estables para los recursos y cualquier plantilla de recurso acotada.
4. Nombres de prompt, descripciones y argumentos obligatorios u opcionales.
5. Una regla de orden determinista para cada método de listado.
6. Una política de caché con `ttlMs` y `cacheScope` para cada resultado cacheable.
7. Un filtro de `subscriptions/listen` para los cambios de recursos o de listas que necesiten actualizaciones.
8. Un ejemplo de recurso inválido que devuelva JSON-RPC `-32602`, más un ejemplo de revisión no admitida que devuelva `-32022` con `supported` y `requested`.

Usa estas reglas de decisión:

- Una operación que elige el modelo es una herramienta.
- Un contenido direccionado por URI que el host puede leer es un recurso.
- Un flujo de mensajes que elige el usuario es un prompt.
- Un flujo de actualizaciones lo abre el cliente mediante `subscriptions/listen`.
- El id de la petición de escucha pasa a ser `io.modelcontextprotocol/subscriptionId`.
- El acuse debe preceder a todos los eventos de esa suscripción.
- Una notificación nunca salta la autorización de una lectura posterior.
- `server/discover` es obligatorio aunque el cliente elija llamar primero a otro método.

Rechaza un diseño cuando:

- Una lista varía por el historial de conexión.
- Un resultado privado se coloca en una caché pública.
- Se acepta un URI de recurso sin analizarlo ni comprobar autorización y fronteras.
- El diseño usa `resources/subscribe` o trata una suscripción como sesión de protocolo.
- Se permite que un prompt sobrescriba las instrucciones de confianza del host.

Devuelve una revisión del contrato de una página. Cierra con el error más riesgoso en primitiva, caché o suscripción, y la corrección más pequeña.
