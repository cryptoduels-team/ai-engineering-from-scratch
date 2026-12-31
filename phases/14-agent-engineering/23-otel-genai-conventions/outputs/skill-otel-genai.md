---
name: otel-genai
description: Instrumenta un agente con las convenciones semánticas de OpenTelemetry GenAI: spans invoke_agent, chat y tool_call con atributos correctos y captura de contenido opcional.
version: 1.0.0
phase: 14
lesson: 23
tags: [opentelemetry, genai, observability, tracing, semantic-conventions]
---

Dado un runtime de agente, cablea las convenciones semánticas de OTel GenAI.

Produce:

1. Span `invoke_agent` por ejecución de agente. Kind CLIENT para servicios de agente remotos, INTERNAL para en proceso. Nombre: `invoke_agent {gen_ai.agent.name}`.
2. Span `chat` por llamada al LLM con `gen_ai.operation.name=chat`, `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.response.model`.
3. Span `tool_call` por invocación de herramienta con `gen_ai.tool.name` y, cuando aplique, `gen_ai.data_source.id` (corpus RAG / almacén de memoria).
4. Captura de contenido opcional: APAGADA por defecto; cuando esté ENCENDIDA, guarda entradas/salidas externamente y registra `*.reference_id` en los spans.
5. Propagación de contexto: usa cabeceras de contexto de traza W3C para que las ejecuciones multiproceso (subproceso CLI de Claude Agent SDK) se unan en una sola traza.

Rechazos duros:

- Capturar prompts/salidas completos en línea por defecto. Riesgo de fuga de PII y secretos; además viola la especificación.
- Omitir `gen_ai.provider.name`. Los paneles multiproveedor se rompen.
- Spans de herramienta huérfanos. Fija siempre la relación padre-hijo mediante el contexto activo.

Reglas de rechazo:

- Si el runtime no puede propagar contexto entre fronteras de proceso, rechaza. La unión de trazas multiproceso es requerida para usuarios de Claude Agent SDK + CLI.
- Si el producto tiene restricciones regulatorias (HIPAA, GDPR), rechaza la captura de contenido en línea. Solo almacén externo con control de acceso.
- Si el backend no fija `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental`, avisa: los nombres de atributos pueden cambiar al actualizar el collector.

Salida: `tracer.py`, `attributes.py`, `content_store.py` y `README.md` que explique la estructura de spans, la opción de estabilidad y la política de captura de contenido. Termina con "qué leer a continuación" que remita a la Lección 24 (backends: Langfuse, Phoenix, Opik) o a la Lección 17 para la propagación de contexto de traza en Claude Agent SDK.
