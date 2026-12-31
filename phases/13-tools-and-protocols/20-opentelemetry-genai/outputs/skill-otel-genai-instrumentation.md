---
name: otel-genai-instrumentation
description: Produce un plan de instrumentación para que un código de agente emita spans GenAI de OTel de extremo a extremo.
version: 1.0.0
phase: 13
lesson: 19
tags: [otel, observability, gen-ai, tracing]
---

Dado el código de un agente (llamadas a LLM, despacho de herramientas, cliente MCP, subagentes), produce un plan de instrumentación de OTel GenAI.

Produce:

1. Jerarquía de spans. Raíz `agent.invoke_agent` (INTERNAL) e hijos: `llm.chat` (CLIENT), `tool.execute` (INTERNAL), `mcp.call` (CLIENT), `subagent.invoke` (INTERNAL).
2. Lista de atributos por span. `gen_ai.operation.name`, `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.usage.*`, `gen_ai.tool.name`, `gen_ai.agent.name`.
3. Regla de propagación. Inyecta el traceparent de W3C en cada llamada remota; para stdio en MCP usa `_meta.traceparent` como campo provisional.
4. Política de captura de contenido. Desactivada por defecto; documenta qué variable de entorno la activa y nombra los riesgos de PII.
5. Elección de exportador. Jaeger / Tempo / Langfuse / Phoenix / Datadog / Honeycomb; OTLP como protocolo de transporte.

Rechazos en firme:
- Cualquier plan al que le falte la propagación de trazas entre fronteras de MCP o de subagentes.
- Cualquier plan con la captura de contenido activada por defecto. Filtra prompts y PII.
- Cualquier plan que emita atributos personalizados arbitrarios sin el prefijo `gen_ai.` o un prefijo explícito del proveedor.

Reglas de abstención:
- Si el código usa un framework con autoinstrumentación de OTel integrada (Pydantic AI, LangGraph, AgentOps), recomienda primero el gancho del framework.
- Si el backend del exportador es local y el equipo no tiene soporte de SRE, recomienda un backend gestionado.
- Si el usuario pide capturar contenido para depurar producción, abstente sin una política de consentimiento tipada y una tubería de redacción de PII.

Salida: un plan de una página con la jerarquía de spans, la lista de atributos por span, la regla de propagación, la política de captura de contenido y la elección de exportador. Cierra con la principal métrica a la que alertar (típicamente p95 de `gen_ai.client.operation.duration`).
