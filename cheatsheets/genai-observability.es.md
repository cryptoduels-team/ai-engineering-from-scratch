---
id: genai-observability
title: OpenTelemetry GenAI and Agent Observability
code: OG
subtitle: Emit gen_ai.* spans, sample traces, export metrics, pick a platform and debug a trace. Stdlib code from the lessons.
hue: 25
sources: phases/13-tools-and-protocols/20-opentelemetry-genai, phases/14-agent-engineering/23-otel-genai-conventions, phases/14-agent-engineering/24-agent-observability-platforms, phases/17-infrastructure-and-production/13-llm-observability, phases/19-capstone-projects/11-llm-observability-dashboard, phases/19-capstone-projects/28-observability-otel-traces, projects/agent-trace-debugger
source_hash: 413430fbc0d5ea57
---

## Jerarquía de spans del agente
type: architecture
from: phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md, phases/13-tools-and-protocols/20-opentelemetry-genai/code/main.py

```arch
node | agent | 1,1 | agent.invoke_agent | INTERNAL, root span | process
node | llm | 2,1 | llm.chat | CLIENT, LLM provider | model
node | tool | 2,2 | tool.execute | INTERNAL | process
node | mcp | 3,2 | mcp.call | CLIENT, traceparent | process
node | sub | 2,3 | subagent.invoke | INTERNAL | process
node | exp | 3,1 | Exporter | OTLP to any backend | store
edge | agent | llm | parentSpanId
edge | agent | tool | parentSpanId
edge | tool | mcp | _meta.traceparent
edge | agent | sub | parentSpanId
edge | llm | exp | spans
```

## Atributos a poner
type: concepts
from: phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md, phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md

- **`gen_ai.operation.name`**: `chat`, `embeddings`, `execute_tool`, `invoke_agent`.
- **`gen_ai.provider.name`**: `openai`, `anthropic`, `aws.bedrock`, `google.vertex`.
- **`gen_ai.request.model`**: el modelo que pides.
- **`gen_ai.response.model`**: el modelo que sirvió la llamada. El routing puede cambiarlo.
- **`gen_ai.usage.input_tokens`**: tokens de entrada. `gen_ai.usage.output_tokens` da tokens de salida.
- **`gen_ai.response.id`**: el id de respuesta del proveedor para correlación.
- **`gen_ai.tool.name`**: la herramienta. `gen_ai.tool.call.id` nombra una llamada.
- **`gen_ai.data_source.id`**: el corpus o store que un paso RAG leyó.

## Instrumenta en código
type: task-table
from: phases/13-tools-and-protocols/20-opentelemetry-genai/code/main.py, phases/14-agent-engineering/23-otel-genai-conventions/code/main.py, phases/19-capstone-projects/28-observability-otel-traces/code/main.py, phases/17-infrastructure-and-production/13-llm-observability/code/main.ts

| Tarea | Código |
|---|---|
| Arrancar un span hijo | `start_span(name, kind, parent=root)` |
| Construir un traceparent | `f"00-{mcp_span.trace_id}-{mcp_span.span_id}-01"` |
| Guardar content como referencia | `tracer.add_content(chat, key, prompt)` |
| Envolver trabajo en un span | `with builder.span(name, attributes=..., parent=...)` |
| Escribir un span por línea | `JSONLExporter(path=trace_path)` |
| Contar llamadas a herramientas | `metrics.counter("tools_called_total")` |
| Renderizar texto Prometheus | `prometheus_exposition(registry)` |
| Muestrear en un exporter | `makeSamplingExporter(consoleExporter, 0.05)` |

## Span builder con métricas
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

## Corre las lecciones
type: command-table
from: phases/13-tools-and-protocols/20-opentelemetry-genai/code/main.py, phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md, phases/19-capstone-projects/28-observability-otel-traces/docs/en.md, phases/19-capstone-projects/11-llm-observability-dashboard/code/ts/README.md, phases/19-capstone-projects/11-llm-observability-dashboard/docs/en.md

| Comando | Qué hace |
|---|---|
| `python code/main.py` | La lección 13.20 imprime los spans de una trace |
| `OTEL_CAPTURE_CONTENT=1 python code/main.py` | Añade eventos de prompt y completion |
| `python3 code/main.py` | La lección 14.23 imprime un árbol de spans y el content store |
| `python3 -m pytest code/tests/ -v` | La lección 19.28 comprueba el round trip y los buckets |
| `npm start` | Siembra 1200 spans sintéticos e imprime el rollup |
| `npm run serve` | Sirve ingest y dashboard en `PORT` |

## Depura una trace: agent-trace-debugger
type: flow
from: projects/agent-trace-debugger/solution/main.ts, projects/agent-trace-debugger/solution/cli.ts, projects/agent-trace-debugger/project.json

1. **`parseTrace`**: un objeto JSON por línea. Una línea mala para con su número de línea.
2. **`validateTree`**: rechaza un id duplicado, un ciclo, un parent ausente, un hijo fuera de su parent.
3. **`unionDuration`**: une intervalos de hijos que se solapan. No los suma.
4. **`analyze`**: el tiempo exclusivo es el tiempo inclusivo menos la unión de los hijos.
5. **`analyze`**: `slowest` nombra el span con el mayor tiempo exclusivo.
6. **`render`**: escribe HTML standalone con nombres escapados y coloreado de errores.
7. **cli.ts**: `--baseline` añade `wall_time_delta_ms`, `token_delta`, `error_delta`.

## Comandos del depurador de traces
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
| `sample_rate` de `TailSampler` | `0.10` | los errores y los evals de PII se guardan siempre |
| Capacidad de `ObservabilityStore` | `10_000` | ring buffer de spans |
| `PORT` | `8011` | pon `SERVE=1` para arrancar el servidor HTTP |
| Span de alto coste | `totalTokens > 8000` | siempre guardado por el sampling exporter |
| `--format` | `jsonl` | también `otlp`. Los archivos de baseline siguen JSONL |
| `--output` | `trace.html` | `--json` escribe el archivo de reporte |

## Solución de problemas
type: troubleshooting
from: phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md, phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md, phases/17-infrastructure-and-production/13-llm-observability/docs/en.md, phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md, projects/agent-trace-debugger/solution/main.ts, projects/agent-trace-debugger/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| PII y secretos en traces | Prompts completos capturados en spans | Guarda el content fuera, pon ids de referencia en los spans |
| El dashboard multi-proveedor se rompe | Faltan `gen_ai.provider.name` | Ponlo en cada span LLM |
| Spans de herramienta huérfanos | Spans sin enlace de parent | Propaga el contexto siempre |
| Atributos renombrados en una upgrade | No hay opt-in de estabilidad | Pon `OTEL_SEMCONV_STABILITY_OPT_IN` |
| El servidor MCP no está en la trace | stdio no lleva headers HTTP | Mete el traceparent en `_meta` de cada request |
| No puedes hacer bisect de una regresión | Las versiones de prompt no van ligadas a las traces | Registra la versión del prompt en la trace |
| `child outside parent` | El intervalo del hijo excede el del parent | Normaliza los relojes antes de importar |

## Elige una plataforma
type: comparison
from: phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md, phases/17-infrastructure-and-production/13-llm-observability/docs/en.md

| Factor | Langfuse | Phoenix | Opik |
|---|---|---|---|
| Licencia | MIT | Elastic License 2.0 | Apache 2.0 |
| Fuerte en | Gestión de prompts, sesiones | Relevancia de RAG, drift | Optimización, guardrails |
| Versionado de prompts | Sí | No | Experimentos A/B |
| Free tier | 50K eventos/mes | Self-host | Self-host o cloud |
| Úsala cuando | Todo en uno con prompts | Eval y drift de RAG en profundidad | Optimización automática |

## Preguntas
type: qa
from: phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md, phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md, phases/17-infrastructure-and-production/13-llm-observability/docs/en.md, phases/19-capstone-projects/11-llm-observability-dashboard/docs/en.md, phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md

- **¿CLIENT o INTERNAL?** CLIENT cruza un límite de proceso. INTERNAL es el loop del agente y la ejecución de herramientas.
- **¿Qué kind de `invoke_agent`?** CLIENT para servicios de agentes remotos. INTERNAL para frameworks in-process.
- **¿Qué guardo a escala?** 100% de errores, 100% de alto coste, 5% de éxitos.
- **¿Cuándo el drift es real?** PSI sobre 0.2 suele señalar drift significativo.
- **¿Basta con trazar?** No. Tracing sin eval es solo logging caro.
- **¿Qué métricas son histograms?** `gen_ai.client.token.usage`, `gen_ai.client.operation.duration`, `gen_ai.tool.execution.duration`.
