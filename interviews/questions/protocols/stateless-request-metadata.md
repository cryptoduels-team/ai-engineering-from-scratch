---
id: stateless-request-metadata
title: Why every MCP request repeats its metadata
card: protocols
kind: concept
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [ml-breadth, system-design]
tags: [mcp, stateless, json-rpc, discovery, protocol-version]
minutes: 8
lessons: [phases/13-tools-and-protocols/06-mcp-fundamentals, phases/13-tools-and-protocols/07-building-an-mcp-server]
manuals: []
practice: []
cheatsheet: [mcp, mcp-server-build]
related: [protocols/two-error-layers, protocols/post-only-streamable-http]
updated: 2026-11-03
---

Un compañero porta un servidor MCP desde la revisión 2025. El porta mantiene el handshake `initialize` y almacena las capabilities declaradas del cliente en el objeto de conexión para las solicitudes posteriores. Todas las pruebas viejas pasan. ¿Qué se rompe bajo la revisión actual, y dónde tiene que vivir la metadata en su lugar?

## Respuesta corta

La revisión actual no tiene handshake ni sesión de protocolo. Un servidor que recuerda capabilities de un mensaje anterior puede aplicar los permisos equivocados o la forma de wire equivocada a la próxima solicitud, que puede venir de otro cliente en el mismo proceso o aterrizar en otro worker. Cada solicitud lleva `io.modelcontextprotocol/protocolVersion` y `io.modelcontextprotocol/clientCapabilities` en `params._meta`, y el servidor los valida en cada solicitud y los olvida después de responder.

## Respuesta completa

### La solicitud es la unidad de interpretación

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {"name": "course-client", "version": "1.0.0"}
    }
  }
}
```

La versión y las capabilities son requeridas. `clientInfo` es recomendado, autorreportado, y nunca una credencial. El servidor no debe inferir ninguna de estas desde una solicitud anterior, un proceso stdio, una conexión HTTP o una cabecera de transporte solo.

### Qué devuelve el servidor

Cada resultado exitoso incluye `resultType: "complete"` y debería llevar `io.modelcontextprotocol/serverInfo` en su `_meta`. Los resultados de lista, `resources/read` y `server/discover` también llevan `ttlMs` y `cacheScope`, con orden determinista para que resultados iguales den cache keys estables.

### El discovery es un método, no una puerta

Todo servidor debe implementar `server/discover`. Devuelve `supportedVersions`, capabilities, instrucciones opcionales e identidad del servidor. Un cliente puede llamarlo primero, pero también puede enviar `tools/list` de inmediato, porque esa solicitud ya lleva su metadata.

### Los códigos de error que reemplazan la negociación

| Caso | Código |
|---|---|
| metadata faltante o mal formada | `-32602` |
| cabecera que discrepa del cuerpo en una frontera HTTP | `-32020` |
| versión coincidente pero no soportada | `-32022`, con `requested` y `supported` |

El cliente escoge una versión mutuamente soportada desde `supported` y reintenta con un id de solicitud nuevo.

### Mantén las eras separadas

Las revisiones hasta `2025-11-25` usan `initialize`, `notifications/initialized` y capabilities con scope de conexión. Un servidor de doble era puede mantener ese path como un adaptador legacy aislado que selecciona solo cuando recibe `initialize`. Nunca enrutes una solicitud actual por el path del handshake y nunca estampes `resultType` sobre resultados legacy.

### El estado de aplicación aún está permitido

Un workflow o un draft puede vivir detrás de un handle opaco en un store compartido. El cliente envía el handle como un argumento ordinario, y cada réplica autentica y autoriza su uso. El contexto de protocolo no debe filtrarse a ese store como sustituto de la sesión removida.

## Preguntas de seguimiento

- **Nivel 2:** ¿Es `clientInfo` requerido, y puedes autorizar sobre él? Esperado: es recomendado, no requerido; son datos de display y debugging y nunca una credencial.
- **Nivel 2:** Un cliente envía `tools/list` sin llamar `server/discover`. ¿Lo rechaza el servidor? Esperado: no; la solicitud lleva su versión y capabilities, así que el discovery no es una puerta.
- **Nivel 3:** ¿Qué termina cerrar stdin o terminar una respuesta HTTP? Esperado: solo actividad del transporte; no hay sesión de protocolo que terminar, y la próxima solicitud aún debe describirse a sí misma.
- **Nivel 4:** ¿Dónde mantiene su estado ahora un workflow de múltiples pasos? Esperado: detrás de un handle opaco emitido por el servidor en un store durable compartido, devuelto como un resultado normal, ligado al principal autenticado, expirado, y autorizado en cada uso.

## Respuestas incorrectas

- "Stateless significa que el servidor no puede mantener ningún estado en absoluto." El estado durable de aplicación detrás de un handle explícito está permitido. Solo se removió el contexto de protocolo oculto.
- "Envía `initialize` primero para estar seguro con todo servidor." Un servidor actual no debe recibir `initialize` por defecto. El legacy es un mecanismo alternativo documentado para un peer fijado.
- "La conexión identifica al cliente, así que una comprobación de capability por conexión basta." Dos clientes pueden compartir un proceso o worker HTTP en secuencia, y una solicitud remota puede aterrizar en cualquier réplica.

## Enseñado en

La [lección de fundamentos](../../../phases/13-tools-and-protocols/06-mcp-fundamentals/) traza una solicitud desde la validación hasta un resultado completo, y la [lección del servidor](../../../phases/13-tools-and-protocols/07-building-an-mcp-server/) construye el bucle de dispatch.