---
id: genai-observability
title: OpenTelemetry GenAI and Agent Observability
code: OG
subtitle: Registra tramos gen_ai.*, toma muestras de trazas, exporta métricas y depura con la biblioteca estándar.
hue: 25
sources: phases/13-tools-and-protocols/20-opentelemetry-genai, phases/14-agent-engineering/23-otel-genai-conventions, phases/14-agent-engineering/24-agent-observability-platforms, phases/17-infrastructure-and-production/13-llm-observability, phases/19-capstone-projects/11-llm-observability-dashboard, phases/19-capstone-projects/28-observability-otel-traces, projects/agent-trace-debugger
source_hash: 413430fbc0d5ea57
---

## Jerarquía de tramos de la traza del agente
type: architecture
from: phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md, phases/13-tools-and-protocols/20-opentelemetry-genai/code/main.py

```arch
node | agent | 1,1 | agent.invoke_agent | INTERNAL, tramo raíz | process
node | llm | 2,1 | llm.chat | CLIENT, proveedor del LLM | model
node | tool | 2,2 | tool.execute | INTERNAL | process
node | mcp | 3,2 | mcp.call | CLIENT, traceparent | process
node | sub | 2,3 | subagent.invoke | INTERNAL | process
node | exp | 3,1 | Exportador | OTLP a cualquier backend | store
edge | agent | llm | parentSpanId
edge | agent | tool | parentSpanId
edge | tool | mcp | _meta.traceparent
edge | agent | sub | parentSpanId
edge | llm | exp | tramos
```

## Atributos que conviene fijar
type: concepts
from: phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md, phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md

- **`gen_ai.operation.name`**: `chat`, `embeddings`, `execute_tool`, `invoke_agent`.
- **`gen_ai.provider.name`**: `openai`, `anthropic`, `aws.bedrock`, `google.vertex`.
- **`gen_ai.request.model`**: el modelo que pides.
- **`gen_ai.response.model`**: el modelo que sirvió la llamada. El routing puede cambiarlo.
- **`gen_ai.usage.input_tokens`**: tokens de entrada. `gen_ai.usage.output_tokens` da tokens de salida.
- **`gen_ai.response.id`**: el id de respuesta del proveedor para correlación.
- **`gen_ai.tool.name`**: la herramienta. `gen_ai.tool.call.id` nombra una llamada.
- **`gen_ai.data_source.id`**: el corpus o almacén que leyó un paso de RAG.

## Instrúmentalo en código
type: task-table
from: phases/13-tools-and-protocols/20-opentelemetry-genai/code/main.py, phases/14-agent-engineering/23-otel-genai-conventions/code/main.py, phases/19-capstone-projects/28-observability-otel-traces/code/main.py, phases/17-infrastructure-and-production/13-llm-observability/code/main.ts

| Tarea | Código |
|---|---|
| Arrancar un span hijo | `start_span(name, kind, parent=root)` |
| Construir un traceparent | `f"00-{mcp_span.trace_id}-{mcp_span.span_id}-01"` |
| Guardar contenido como referencia | `tracer.add_content(chat, key, prompt)` |
| Envolver trabajo en un span | `with builder.span(name, attributes=..., parent=...)` |
| Escribir un span por línea | `JSONLExporter(path=trace_path)` |
| Contar llamadas a herramientas | `metrics.counter("tools_called_total")` |
| Renderizar texto de Prometheus | `prometheus_exposition(registry)` |
| Muestrear en un exportador | `makeSamplingExporter(consoleExporter, 0.05)` |

## Construcción de spans con métricas
type: annotated-code
lang: python
from: phases/19-capstone-projects/28-observability-otel-traces/code/main.py, phases/19-capstone-projects/28-observability-otel-traces/docs/en.md

```python
metrics = MetricsRegistry()
builder = SpanBuilder(exporters=[jsonl, in_mem], metrics=metrics)
with builder.span("gen_ai.chat", attributes={GEN_AI_SYSTEM: "anthropic",
        GEN_AI_OPERATION_NAME: "chat"}, kind="CLIENT") as chat_span:
    chat_span.attributes[GEN_AI_USAGE_INPUT_TOKENS] = 412
    with builder.span("gen_ai.tool.execution", parent=chat_span,
            attributes={GEN_AI_TOOL_NAME: "read_file"}) as tool1:
        tool1.attributes[GEN_AI_TOOL_RESULT_BYTES] = 1024
print(prometheus_exposition(metrics))  # tools_called_total, tool_latency_ms
```

## Ejecuta las lecciones
type: command-table
from: phases/13-tools-and-protocols/20-opentelemetry-genai/code/main.py, phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md, phases/19-capstone-projects/28-observability-otel-traces/docs/en.md, phases/19-capstone-projects/11-llm-observability-dashboard/code/ts/README.md, phases/19-capstone-projects/11-llm-observability-dashboard/docs/en.md

| Comando | Qué hace |
|---|---|
| `python code/main.py` | La lección 13.20 imprime los spans de una traza |
| `OTEL_CAPTURE_CONTENT=1 python code/main.py` | Añade eventos de prompt y completion |
| `python3 code/main.py` | La lección 14.23 imprime un árbol de spans y el almacén de contenido |
| `python3 -m pytest code/tests/ -v` | La lección 19.28 comprueba el recorrido de ida y vuelta y los intervalos |
| `npm start` | Siembra 1200 spans sintéticos e imprime el rollup |
| `npm run serve` | Sirve ingest y dashboard en `PORT` |

## Depura una traza: agent-trace-debugger
type: flow
from: projects/agent-trace-debugger/solution/main.ts, projects/agent-trace-debugger/solution/cli.ts, projects/agent-trace-debugger/project.json

1. **`parseTrace`**: un objeto JSON por línea. Una línea mala para con su número de línea.
2. **`validateTree`**: rechaza un id duplicado, un ciclo, un parent ausente, un hijo fuera de su parent.
3. **`unionDuration`**: une intervalos de hijos que se solapan. No los suma.
4. **`analyze`**: el tiempo exclusivo es el tiempo inclusivo menos la unión de los hijos.
5. **`analyze`**: `slowest` nombra el span con el mayor tiempo exclusivo.
6. **`render`**: escribe HTML autónomo con nombres escapados y coloreado de errores.
7. **cli.ts**: `--baseline` añade `wall_time_delta_ms`, `token_delta`, `error_delta`.

## Comandos del depurador de trazas
type: annotated-code
lang: bash
from: projects/agent-trace-debugger/README.md, projects/agent-trace-debugger/solution/cli.ts

```bash
python3 scripts/project_test.py agent-trace-debugger --init learning-artifacts/agent-trace-debugger
python3 scripts/project_test.py agent-trace-debugger --stage 1 --path learning-artifacts/agent-trace-debugger --strict
python3 scripts/project_test.py agent-trace-debugger --all --solution --strict
node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json
node cli.ts --format otlp --input samples/otlp.json --output otlp-trace.html --json otlp-trace.json
```

## Valores por defecto y números
type: defaults
from: phases/13-tools-and-protocols/20-opentelemetry-genai/code/main.py, phases/19-capstone-projects/11-llm-observability-dashboard/code/main.py, phases/19-capstone-projects/11-llm-observability-dashboard/code/ts/src/spans.ts, phases/19-capstone-projects/11-llm-observability-dashboard/code/ts/src/index.ts, phases/19-capstone-projects/28-observability-otel-traces/docs/en.md, phases/17-infrastructure-and-production/13-llm-observability/code/main.ts, projects/agent-trace-debugger/solution/cli.ts, projects/agent-trace-debugger/README.md

| Ajuste | Defecto | Nota |
|---|---|---|
| `OTEL_CAPTURE_CONTENT` | `"0"` | pon 1 para capturar prompt y completion |
| `sample_rate` de `TailSampler` | `0.10` | los errores y las evaluaciones de PII se guardan siempre |
| Capacidad de `ObservabilityStore` | `10_000` | búfer circular de spans |
| `PORT` | `8011` | pon `SERVE=1` para arrancar el servidor HTTP |
| Span de alto coste | `totalTokens > 8000` | siempre guardado por el exportador de muestreo |
| `--format` | `jsonl` | también `otlp`. Los archivos de línea base siguen en JSONL |
| `--output` | `trace.html` | `--json` escribe el archivo de informe |

## Solución de problemas
type: troubleshooting
from: phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md, phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md, phases/17-infrastructure-and-production/13-llm-observability/docs/en.md, phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md, projects/agent-trace-debugger/solution/main.ts, projects/agent-trace-debugger/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| PII y secretos en trazas | Prompts completos capturados en spans | Guarda el contenido fuera, pon ids de referencia en los spans |
| El dashboard multi-proveedor se rompe | Faltan `gen_ai.provider.name` | Ponlo en cada span LLM |
| Spans de herramienta huérfanos | Spans sin enlace de parent | Propaga el contexto siempre |
| Atributos renombrados en una actualización | No hay opt-in de estabilidad | Pon `OTEL_SEMCONV_STABILITY_OPT_IN` |
| Falta el servidor MCP en la traza | stdio no lleva cabeceras HTTP | Incluye traceparent en `_meta` en cada solicitud |
| No puedes hacer bisect de una regresión | Las versiones de prompt no van ligadas a las trazas | Registra la versión del prompt en la traza |
| `child outside parent` | El intervalo del hijo excede el del parent | Normaliza los relojes antes de importar |

## Elige una plataforma
type: comparison
from: phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md, phases/17-infrastructure-and-production/13-llm-observability/docs/en.md

| Factor | Langfuse | Phoenix | Opik |
|---|---|---|---|
| Licencia | MIT | Elastic License 2.0 | Apache 2.0 |
| Ventaja | Gestión de prompts y sesiones | Pertinencia en RAG y deriva | Optimización y salvaguardas |
| Versionado de prompts | Sí | No | Experimentos A/B |
| Plan gratuito | 50K eventos/mes | Autoalojado | Autoalojado o en la nube |
| Uso | Gestión integral de prompts | Estudio de la deriva y evaluación de RAG | Optimización automática |

## Preguntas
type: qa
from: phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md, phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md, phases/17-infrastructure-and-production/13-llm-observability/docs/en.md, phases/19-capstone-projects/11-llm-observability-dashboard/docs/en.md, phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md

- **¿CLIENT o INTERNAL?** CLIENT cruza un límite de proceso. INTERNAL es el bucle del agente y la ejecución de herramientas.
- **¿Qué kind de `invoke_agent`?** CLIENT para servicios de agentes remotos. INTERNAL para frameworks en el mismo proceso.
- **¿Qué guardo a escala?** 100% de errores, 100% de alto coste, 5% de éxitos.
- **¿Qué indica una deriva importante?** Un PSI superior a 0.2 suele ser una señal.
- **¿Basta con trazar?** No. Trazar sin evaluar es solo registro caro.
- **¿Qué métricas son histogramas?** `gen_ai.client.token.usage`, `gen_ai.client.operation.duration`, `gen_ai.tool.execution.duration`.
