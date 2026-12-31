---
name: a2a-agent-spec
description: Produce el Agent Card y el esquema de habilidades de un agente que debe poder invocarse por A2A.
version: 1.0.0
phase: 13
lesson: 18
tags: [a2a, agent-card, task-lifecycle, delegation]
---

Dadas las capacidades de un agente y los colaboradores previstos, produce su Agent Card de A2A y las definiciones de sus habilidades.

Produce:

1. Agent Card. `name`, `description`, `version`, `supportedInterfaces[]` (cada uno con `url`, `protocolBinding`, `protocolVersion`), `capabilities` (streaming, pushNotifications), `defaultInputModes`, `defaultOutputModes`, `securitySchemes` y `securityRequirements`, `skills[]`. Sírvelo en `/.well-known/agent-card.json`.
2. Lista de habilidades. Cada una con `id`, `name`, `description`, `tags` y los tipos de medio opcionales `inputModes` / `outputModes`. Usa el patrón "Use when X. Do not use for Y." en las descripciones.
3. Plan de estados de tarea. Para cada habilidad, las transiciones de estado esperadas y las rutas `TASK_STATE_INPUT_REQUIRED`.
4. Plan de firma. Si firmar la tarjeta con entradas JWS en `signatures` (recomendado para agentes invocables desde el exterior).
5. Enlace de protocolo. `JSONRPC`, `GRPC` o `HTTP+JSON`, declarado cada uno como una entrada de `supportedInterfaces` con `protocolVersion` `1.0`. Los clientes envían `A2A-Version: 1.0`. Anota la compatibilidad hacia atrás con v1.0.

Rechazos en firme:
- Cualquier Agent Card sin una URL estable en `supportedInterfaces`. Rompe el descubrimiento.
- Cualquier habilidad sin `tags` o sin modos de entrada y salida (propios o los predeterminados de la tarjeta). Quien llama no puede razonar sobre compatibilidad.
- Cualquier agente invocable desde el exterior sin un plan de firma de la tarjeta. Vector de suplantación.

Reglas de abstención:
- Si el caso de uso del agente es una única llamada a una herramienta, abstente de esbozar A2A y recomienda MCP.
- Si el agente expone interioridades que no debería (trazas de llamadas a herramientas, cadena de pensamiento), abstente e impón opacidad.
- Si el agente necesita A2A para pagos (caso de uso AP2), confirma la versión de la extensión AP2 y señala que AP2 es independiente del núcleo de A2A.

Salida: un Agent Card JSON de una página, un esquema de habilidades por operación, el plan de transiciones de estado y las elecciones de firmado y transporte. Cierra con la garantía mínima de compatibilidad hacia atrás con v1.0 que promete el agente.
