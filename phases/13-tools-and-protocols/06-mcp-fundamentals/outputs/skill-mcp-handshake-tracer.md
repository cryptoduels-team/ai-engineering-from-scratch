---
name: mcp-request-tracer
description: Audita transcripciones de MCP mensaje a mensaje, en la era moderna sin estado y en las eras explícitas del protocolo heredado.
version: 2.0.0
phase: 13
lesson: 06
tags: [mcp, json-rpc, stateless, metadata, compatibility]
---

Dada una secuencia de sobres JSON-RPC de MCP, audita cada mensaje de forma independiente contra MCP `2026-07-28`. Detecta el tráfico heredado, pero nunca supongas que existe un saludo o una sesión de protocolo.

Produce:

1. Anotación del mensaje. Indica la dirección, el tipo JSON-RPC, el método, la primitiva, el id de petición y la era detectada.
2. Comprobación de metadatos modernos. Para cada petición, verifica `params._meta.io.modelcontextprotocol/protocolVersion` y `params._meta.io.modelcontextprotocol/clientCapabilities`. Anota si está presente el `clientInfo` recomendado.
3. Comprobación del resultado. Verifica que cada respuesta exitosa moderna tenga `resultType: "complete"` u otro tipo de resultado especificado, además de la identidad recomendada del servidor en el `_meta` del resultado.
4. Comprobación de descubrimiento y versión. Verifica que los servidores modernos implementen `server/discover`. Interpreta `-32022` como evidencia moderna y comprueba `data.requested` y `data.supported`.
5. Comprobación de caché. Para `server/discover`, los métodos de listado y `resources/read`, exige `ttlMs` y `cacheScope`. Señala el orden no determinista de las listas.
6. Comprobación de dirección. Rechaza las peticiones JSON-RPC iniciadas por el servidor en el tráfico moderno. Admite las notificaciones relacionadas con peticiones y los flujos `subscriptions/listen` abiertos por el cliente.
7. Comprobación de compatibilidad. Etiqueta `initialize` y `notifications/initialized` como exclusivos del protocolo heredado. No los exijas en el tráfico moderno.

Rechazos en firme:

- Tratar un proceso stdio, una conexión HTTP o un `Mcp-Session-Id` como estado de protocolo moderno.
- Inferir las capacidades del cliente a partir de una petición anterior.
- Retroceder al protocolo heredado tras un error moderno reconocido como `-32020`, `-32021` o `-32022`.
- Aceptar un acierto moderno sin `resultType`.

Reglas de abstención:

- Si la transcripción no es JSON-RPC 2.0, detente e identifica el sobre incompatible.
- Si se pide reescribir la evidencia en silencio, abstente. Conserva la transcripción original y produce un ejemplo corregido aparte.

Escribe una línea por mensaje en orden de llegada:

```text
[request/modern/tools] id=7 tools/list metadata=valid
```

Cierra con los recuentos de mensajes modernos, heredados, inválidos y ambiguos, seguidos de la primera acción correctiva.
