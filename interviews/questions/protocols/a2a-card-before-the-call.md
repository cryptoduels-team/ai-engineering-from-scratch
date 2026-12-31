---
id: a2a-card-before-the-call
title: What an A2A client reads before its first message
card: protocols
kind: concept
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, system-design]
tags: [a2a, agent-card, discovery, capabilities]
minutes: 7
lessons: []
manuals: [a2a-101#s-agentcard-fields, a2a-101#s-discovery-and-supported-interfaces]
practice: []
cheatsheet: [a2a]
related: [protocols/a2a-rejected-task-loop]
updated: 2026-11-03
---

Tu agente planificador debe delegar una ejecución de pruebas a un agente remoto que conoce solo por host y puerto. Describe qué obtiene primero, cómo decide qué endpoint llamar, y qué revisa antes de pedirle a ese agente un flujo.

## Respuesta corta

Obtén la agent card con un GET simple a `/.well-known/agent-card.json`. De `supportedInterfaces` toma la primera entrada cuyo binding y versión habla, y llama la URL de esa entrada. Antes de `SendStreamingMessage` lee `capabilities.streaming`, porque un servidor debe rechazar la llamada con `UnsupportedOperationError` cuando el flag está ausente o es `false`.

## Respuesta completa

### Un GET, un documento

La especificación nombra tres rutas a una card: el URI well-known, un registro o catálogo, y configuración directa. Solo estandariza la primera. Un planificador con hosts en su configuración obtiene cada card desde el path well-known.

El proto da a `AgentCard` 14 campos, y ocho son REQUIRED: `name`, `description`, `supportedInterfaces`, `version`, `capabilities`, `defaultInputModes`, `defaultOutputModes` y `skills`. Cuatro de ellos son listas, y una lista requerida debe contener al menos un elemento. Rechaza una card a la que le falte uno.

### El punto de acceso viene de la lista de interfaces

Cada entrada de `supportedInterfaces` tiene un `url`, `protocolBinding` y `protocolVersion` REQUIRED. La lista está ordenada, y el cliente selecciona la primera entrada que soporte. Soportar significa un binding y una versión que el cliente implementa. El cliente también copia el `tenant` de esa entrada a cada solicitud, y omite el campo cuando la entrada no tiene ninguno.

### Los flags deciden qué operaciones existen

| Flag en `capabilities` | Operaciones que permite | Error cuando está ausente o es `false` |
|---|---|---|
| `streaming` | `SendStreamingMessage`, `SubscribeToTask` | `UnsupportedOperationError`, `-32004` |
| `pushNotifications` | las cuatro operaciones de configuración de push | `PushNotificationNotSupportedError`, `-32003` |
| `extendedAgentCard` | `GetExtendedAgentCard` | `UnsupportedOperationError`, `-32004` |

Un flag ausente cuenta como `false`. En la ejecución de error grabada, una configuración de push enviada a un agente sin el flag recibió `-32003` para un task id que ni siquiera existía. La card ya había respondido.

### Almacena en caché como cualquier documento

Una card cambia rara vez. El servidor debería enviar `Cache-Control` con `max-age` y un `ETag`. El cliente los respeta y revalida con `If-None-Match`.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué campo te dice qué trabajo puede hacer el agente? Esperado: `skills`, cada una con un `id`, un `name`, una `description` y al menos un tag; escoge el agente por skills y media modes.
- **Nivel 2:** La card lista una entrada gRPC primero y una entrada JSON-RPC segundo, y tu cliente habla solo JSON-RPC. ¿Qué URL llamas? Esperado: la de JSON-RPC, porque la regla es la primera entrada que tú soportes.
- **Nivel 2:** ¿Cómo llegan los media types al agente? Esperado: los `defaultInputModes` y `defaultOutputModes` de la card, los `inputModes` y `outputModes` propios de una habilidad, y un `mediaType` en cada parte que envía el cliente.
- **Nivel 3:** Sostienes un bearer token y la card fija `extendedAgentCard`. ¿Qué cambia? Esperado: llama `GetExtendedAgentCard` con la credencial declarada y usa la card más completa en lugar de la pública almacenada en caché por esa sesión, o hasta que cambie el `version` de la card.

## Respuestas incorrectas

- "Lee el campo `url` top-level de la card." La versión actual movió el punto de acceso a `supportedInterfaces`, y no hay `url` top-level.
- "Intenta el stream y haz fallback cuando falle." El flag responde la pregunta de antemano. La llamada fallida cuesta un round trip por nada.
- "Pon el skill id en el mensaje para que el servidor corra esa skill." Ningún campo de `SendMessageRequest` o `Message` nombra una habilidad. La lista describe al agente.

## Enseñado en

La [sección de campos de AgentCard](../../../manuals/a2a-101/sections/2-1-agentcard-fields.md) lista los campos, y la [sección de discovery](../../../manuals/a2a-101/sections/2-2-discovery-and-supported-interfaces.md) da la regla de interfaces y la tabla de flags.