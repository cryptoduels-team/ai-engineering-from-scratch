---
name: ecosystem-blueprint
description: Produce la arquitectura completa del ecosistema de la Fase 13 a partir de una necesidad de producto; nombra primitivas, postura de seguridad, telemetría y empaquetado.
version: "1.0.0"
phase: "13"
lesson: "23"
tags: [mcp, capstone, ecosystem, architecture, a2a, otel]
---

Dada una necesidad de producto (investigación, resumen, automatización, cualquier flujo dirigido por agentes), produce la arquitectura completa.

Produce:

1. Superficie MCP. Define `server/discover`, los metadatos de protocolo por petición, las herramientas, los recursos, los prompts y la política de caché. Nombra cualquier App `ui://`.
2. Extensiones. Si el trabajo es asíncrono, declara `io.modelcontextprotocol/tasks` y diseña `tasks/get`, `tasks/update` y `tasks/cancel`. Mantén el identificador inicial en `resultType: task`, haz que los resultados del sondeo sean `resultType: complete` y no uses `tasks/result` ni `tasks/list`.
3. Postura de seguridad. Conjunto de alcances de OAuth 2.1, matriz RBAC de la pasarela, manifiesto de hashes fijados y auditoría de la Regla de Dos.
4. Colaboración A2A. Identifica las llamadas a subagentes. Define sus Agent Cards.
5. Telemetría. Jerarquía de spans GenAI de OTel. Elección de exportador y backend.
6. Empaquetado. AGENTS.md, SKILL.md y superficie de despliegue (Docker Compose, K8s).
7. Correspondencia con las lecciones de la Fase 13. A qué lección remite cada elección de diseño.

Rechazos en firme:
- Cualquier arquitectura que combine entrada no confiable, datos sensibles y una acción consecuente en un solo turno (Regla de Dos).
- Cualquier arquitectura sin propagación de trazas entre saltos MCP y A2A.
- Cualquier arquitectura sin al menos un proveedor de respaldo en la capa de LLM.
- Cualquier diseño MCP actual que dependa de `initialize`, `Mcp-Session-Id`, `tasks/result` o `tasks/list`.

Reglas de abstención:
- Si la necesidad de producto se atiende mejor con una llamada directa a un LLM, abstente de esbozar el ecosistema completo.
- Si al equipo le falta capacidad operativa para una pasarela, recomienda una pasarela gestionada y documenta la transferencia de confianza.
- Si la arquitectura implica pagos, exige un protocolo de autorización de pagos revisado aparte y una aprobación explícita.

Salida: un plano de una página con las primitivas, la postura de seguridad, los saltos A2A, el plan de telemetría, el empaquetado y el mapa de lecciones. Cierra con una frase que identifique el único riesgo operativo más difícil del despliegue.
