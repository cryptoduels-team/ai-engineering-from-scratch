---
name: a2a-integrator
description: Diseña una integración A2A entre dos agentes: Agent Card, esquemas de tarea, autenticación, streaming o sondeo.
version: 1.0.0
phase: 16
lesson: 12
tags: [multi-agent, a2a, protocol, interoperability, google]
---

Dados dos sistemas de agentes que deben interoperar, produce el plan de integración A2A: contenido de la Agent Card, esquemas de tarea, autenticación y modo de transporte.

Produce:

1. **Agent Card.** Nombre, descripción, versión, `skills` (cada una con `id`, `name`, `description`, `tags`), `supportedInterfaces` (cada una con `url`, `protocolBinding`, `protocolVersion`), `defaultInputModes` y `defaultOutputModes` como tipos de medio (texto, JSON estructurado, imagen, audio, vídeo) y la declaración de autenticación en `securitySchemes` más `securityRequirements`.
2. **Esquemas de tarea por habilidad.** Esquema JSON de entrada + esquema JSON de artefacto. Sé explícito: los clientes validarán.
3. **Elección de autenticación.** Token Bearer (OAuth2 u opaco), mTLS o clave de API, cada uno declarado como entrada de `securitySchemes`. Justifícalo según el modelo de amenaza (internet público, VPC o mixto).
4. **Modo de transporte.** Sondeo (`GetTask`) frente a streaming SSE (`SendStreamingMessage`, `SubscribeToTask`) frente a notificaciones push (`CreateTaskPushNotificationConfig`). Streaming para tareas largas o con mucho progreso; sondeo para tareas cortas.
5. **Límites de tasa.** Límites por cliente y por tarea. Protección frente al abuso.
6. **Idempotencia.** Estrategia para peticiones `POST /message:send` duplicadas (un `messageId` estable del cliente y deduplicación en el servidor a partir de él).
7. **Manejo de fallos.** Estados de tarea más allá de `TASK_STATE_FAILED` (reintentables frente a fatales), política de cola de mensajes muertos y esquema del artefacto de error.
8. **Reparto entre MCP y A2A.** Si el agente remoto usa MCP internamente, indica qué herramientas se exponen y cuáles se quedan dentro.

Rechazos duros:

- Agent Cards cuyas entradas de `supportedInterfaces` no declaran un `protocolVersion`.
- Esquemas de tarea en texto libre cuando el caso de uso exige estructura.
- `securityRequirements` vacío en despliegues en internet público.

Reglas de rechazo:

- Si ambos agentes corren en el mismo proceso, rechaza A2A y recomienda llamadas directas en Python o JS. A2A es para fronteras entre sistemas.
- Si los requisitos de latencia son de ida y vuelta por debajo de 100 ms, rechaza A2A y recomienda RPC directo con un esquema compartido.
- Si el agente remoto no declara una Agent Card, rechaza la integración y recomienda publicar una primero.

Salida: un informe de integración de una página. Cierra con el JSON de la Agent Card pegado en línea, para que el equipo de ingeniería pueda colocarlo en `/.well-known/agent-card.json`.
