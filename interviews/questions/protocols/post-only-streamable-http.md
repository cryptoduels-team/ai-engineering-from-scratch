---
id: post-only-streamable-http
title: Sticky sessions, GET streams and resume on the modern wire
card: protocols
kind: concept
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, ml-breadth]
tags: [mcp, streamable-http, transport, sse, subscriptions]
minutes: 9
lessons: [phases/13-tools-and-protocols/09-mcp-transports]
manuals: []
practice: []
cheatsheet: [mcp-client-transports]
related: [protocols/stateless-request-metadata, protocols/draft-lost-across-replicas]
updated: 2026-11-03
---

Un equipo de plataforma despliega un servidor MCP sobre Streamable HTTP detrás de un balanceador con dos réplicas. Configuran sticky routing con clave en `Mcp-Session-Id`, mantienen un flujo `GET /mcp` standalone para notificaciones de cambio, y planean resumir un flujo roto con `Last-Event-ID`. ¿Cuáles de estos pertenecen a la revisión actual, y qué reemplaza al resto?

## Respuesta corta

Ninguno de los tres pertenece a la revisión actual. El punto de acceso acepta POST solo: `GET /mcp` y `DELETE /mcp` devuelven `405`, `Mcp-Session-Id` se ignora y nunca se emite, y `Last-Event-ID` se ignora porque los flujos no se reanudaban. Las notificaciones de cambio llegan en un POST `subscriptions/listen` abierto por el cliente cuya respuesta se queda abierta como SSE, y un flujo caído se reemplaza con una nueva solicitud de listen y una nueva lectura de los datos afectados.

## Respuesta completa

### El formato actual de los mensajes en una tabla

| Mensaje | Forma HTTP |
|---|---|
| cualquier solicitud JSON-RPC | un POST nuevo con un mensaje en el cuerpo |
| la respuesta | `application/json` con una respuesta, o `text/event-stream` con notificaciones relacionadas y luego la respuesta final |
| una notificación aceptada | `202 Accepted` sin body |
| `GET` o `DELETE` en el punto de acceso | `405 Method Not Allowed` |

El cliente anuncia ambos tipos de respuesta con `Accept: application/json, text/event-stream`.

### Por qué no se necesita stickiness

Cada solicitud lleva su versión de protocolo y client capabilities en `params._meta`, así que cualquier worker sano puede validarlo. Tres cabeceras espejan el cuerpo para enrutado y política: `MCP-Protocol-Version`, `Mcp-Method`, y `Mcp-Name` para `tools/call`, `resources/read` y `prompts/get`. El servidor compara cada cabecera con el cuerpo antes de ejecutar. Una cabecera faltante o que no coincide es HTTP `400` con JSON-RPC `-32020`.

### De dónde vienen las notificaciones

El cliente envía `subscriptions/listen` como una solicitud normal con un filtro `notifications`, por ejemplo `toolsListChanged: true` y una lista de `resourceSubscriptions`. El primer mensaje en el flujo es `notifications/subscriptions/acknowledged`. Cada evento y el resultado final llevan `io.modelcontextprotocol/subscriptionId`, igual al id de la solicitud de listen. Cuando el flujo se cae, el cliente reemite la solicitud con un id nuevo y vuelve a leer tools, resources o prompts. `resources/subscribe` pertenece a la era legacy.

### Qué implica interrumpir un flujo asociado a una solicitud

La solicitud en vuelo se pierde. El cliente puede emitir una nueva solicitud con un id JSON-RPC nuevo cuando un reintento es seguro. No debe intentar reanudación de stream, y el servidor no debe añadir ids SSE para replay.

### Dos reglas más en la frontera

- Valida `Origin` con coincidencia exacta, y devuelve `403` cuando está presente y no permitido. Los servidores locales se ligan a `127.0.0.1`. Esto defiende contra DNS rebinding y no es autenticación.
- Mantén un bridge legacy HTTP+SSE, si necesitas uno, en endpoints separados, y nunca describas su stream GET, session id o replay como parte de la revisión actual.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cómo cancela un cliente una solicitud en vuelo sobre este transporte? Esperado: cierra el flujo de respuesta de esa solicitud; no hay POST de cancelación.
- **Nivel 3:** ¿Por qué una prueba `startswith` sobre el origen confiable no es segura? Esperado: acepta un sufijo controlado por el atacante en el nombre de host; exige una coincidencia exacta con el origen canónico.
- **Nivel 3:** Un cliente de doble era recibe `405` de un servidor desconocido. ¿Hace fallback al endpoint GET viejo? Esperado: solo después de leer el cuerpo; un error JSON-RPC moderno reconocido prueba que el servidor es moderno, y solo un cuerpo vacío o no reconocido justifica el intento legacy.
- **Nivel 4:** Un workflow necesita estado entre dos llamadas en dos réplicas. ¿Dónde vive? Esperado: detrás de un handle opaco emitido por el servidor en un store compartido, devuelto como un resultado ordinario, ligado al principal, expirado, y autorizado en cada uso.

## Respuestas incorrectas

- "El sticky routing es inofensivo, mantenlo como red de seguridad." Esconde un bug de corrección hasta que un rollout, un reschedule o un failover mueve la próxima solicitud a otra réplica.
- "Añade ids de evento SSE para que los clientes puedan resumir." Los flujos modernos no son resumibles. Una solicitud perdida se reintenta con un id nuevo cuando la operación lo permite.
- "La validación de Origin autentica al solicitante." Solo detiene DNS rebinding. Un servicio de red aún autentica y autoriza cada solicitud.

## Enseñado en

La [lección de transportes](../../../phases/13-tools-and-protocols/09-mcp-transports/) define el endpoint POST-only, las cabeceras espejo y el stream `subscriptions/listen`.