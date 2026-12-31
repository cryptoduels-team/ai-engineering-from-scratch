# Spans de OpenTelemetry, con LangSmith apagado

> Tracea llamadas a modelo y a herramienta con spans de OpenTelemetry, cuenta tokens del usage, y confirma que LangSmith no recibe nada salvo con su flag.

Un cliente informa de que a las 10:42 el asistente tardó en responder y se equivocó. Usa un identificador común para vincular las llamadas al modelo, los tokens consumidos y las líneas de registro. Identifica también la herramienta que agotó el tiempo de espera. Como los datos no pueden salir de tu red, descarta los servicios de trazas externos.

Al terminar esta sección puedes agregar tres clases de spans a un agente y unirlos a tus logs. Puedes encontrar las llamadas a modelo que esos spans pierden, y probar que ningún trace va a LangSmith.

## Tres spans

**Span:** una operación cronometrada con un nombre, attributes, un status y un padre. El servicio hace tres clases. `agent.run` envuelve una ejecución en la run task de [la sección 9.1](#s-the-run-endpoint-and-its-stream). Un middleware hace `model.call` alrededor de cada llamada a modelo y `tool.<name>` alrededor de cada intento de herramienta.

```listing
title: el span alrededor de cada llamada a modelo
source: capture/lab/prodapp-mac/code/app/middleware.py
lang: python
---
class Tracing(AgentMiddleware):
    async def awrap_model_call(self, request, handler):
        with tracer.start_as_current_span("model.call") as span:
            span.set_attribute("gen_ai.request.model", model_id(request.model))
            span.set_attribute("gen_ai.request.message_count", len(request.messages))
            response = await handler(request)
            message = response.result[-1]
            usage = message.usage_metadata or {}
            span.set_attribute("gen_ai.response.model", message.response_metadata.get("model_name", ""))
            span.set_attribute("gen_ai.usage.input_tokens", usage.get("input_tokens", 0))
            span.set_attribute("gen_ai.usage.output_tokens", usage.get("output_tokens", 0))
            span.set_attribute("gen_ai.response.tool_calls", len(message.tool_calls))
            return response
```

Los nombres de attributes siguen las convenciones de OpenTelemetry para generative AI. Los conteos de tokens son del proveedor mismo. Para Ollama son `prompt_eval_count` y `eval_count`, contados por el tokenizador del modelo. Para Anthropic son el `usage` de la respuesta.

**Medimos** si Ollama reporta el prompt completo cuando el prompt ya está en su cache, en el Mac. Tres llamadas idénticas a Qwen3 4B reportaron cada una un `prompt_eval_count` de 65. La evaluación del prompt tomó 1401.9 ms la primera vez, incluida la carga del modelo, y 68.6 y 28.7 ms después. Así que el conteo es la longitud del prompt, y un cache hit se muestra solo en el tiempo.

El exporter escribe una línea JSON por span a un archivo. Un collector o cualquier exporter OTLP puede tomar su lugar sin un cambio en el middleware.

```listing
title: un span model.call desde un run de Qwen3 14B
source: capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/test-spans.jsonl
lang: json
note: El primer span model.call del archivo, en una línea.
---
{"name": "model.call", "context": {"trace_id": "0xc31ff4d300b6481cedfbf16e6295dbf5", "span_id": "0x2d0efd6deeee8df4", "trace_state": "[]"}, "kind": "SpanKind.INTERNAL", "parent_id": "0x37bcefff7e3ac78d", "start_time": "2026-11-15T10:28:39.576564Z", "end_time": "2026-11-15T10:28:42.578468Z", "status": {"status_code": "UNSET"}, "attributes": {"gen_ai.request.model": "qwen3:14b", "gen_ai.request.message_count": 1, "gen_ai.response.model": "qwen3:14b", "gen_ai.usage.input_tokens": 454, "gen_ai.usage.output_tokens": 22, "gen_ai.response.tool_calls": 1}, "events": [], "links": [], "resource": {"attributes": {"telemetry.sdk.language": "python", "telemetry.sdk.name": "opentelemetry", "telemetry.sdk.version": "1.45.2", "service.instance.id": "a07d9619-8c5e-4163-a075-4db5bf1372bf", "service.name": "support-assistant"}, "schema_url": ""}}
```

## Lo que sostuvieron los spans

**Medimos** los spans de la primera ejecución de la suite de Qwen3 14B en el Mac. El archivo sostuvo 234 spans: 34 `agent.run`, 65 `model.call`, 36 spans de herramienta y 99 spans de petición HTTP. Cada uno de los 65 spans `model.call` tenía un `agent.run` como su padre. Siete spans tuvieron status `ERROR`, y cada uno matcheó una falla inyectada. Eran un `search_faq`, tres timeouts de `read_order`, un `create_ticket` y dos llamadas a modelo primarias.

FastAPI 0.162.7 agrega sus propios spans, uno por petición, a través del global tracer provider. El servicio apaga sus operation spans con `telemetry={"operation_spans": False}`, y los request spans se quedan. Son útiles: un `POST /threads/{thread_id}/runs` lento y su `agent.run` comparten un trace id.

## Las llamadas a modelo que los spans pierden

`SummarizationMiddleware` llama al modelo desde su propio hook, fuera de `awrap_model_call`. Así que ningún span `model.call` lo envuelve {{code libs/langchain_v1/langchain/agents/middleware/summarization.py:520-557}}, y un reporte de costo construido desde spans lo deja fuera.

El servicio también registra cada llamada a modelo con un callback de LangChain, con el usage del proveedor y el nombre del span actual. **Medimos** los 20 evals de Claude Haiku 5.5 de ese modo y contra el usage de Anthropic en nuestro ledger de costos. El ledger tenía 64 llamadas y 76,076 input tokens, y el log del callback las mismas 64 llamadas y el mismo total. Excluyendo el caso de caída, cuyas llamadas fueron al modelo de backup, los spans `model.call` sostuvieron 60,354 de esos tokens.

Los otros 15,722 tokens vinieron de dos lugares. El summarizer hizo 3 llamadas con 3,966 input tokens, en el thread de seis turnos y en el bucle desbocado. En el caso desbocado el middleware de prueba reemplazó cada respuesta de modelo después de la llamada. Así que los spans registraron 0 tokens por 8 llamadas facturadas con 11,756 input tokens. Ese segundo gap viene de la prueba. El primero está en cada ejecución de un agente que resume.

```figure
id: fig-9-4
kind: chart
title: input tokens por conversación, dentro de spans model.call y fuera de ellos
claim: Los spans model.call sostuvieron 60,354 de 76,076 input tokens facturados, y las llamadas del summarizer y las respuestas reemplazadas formaron el resto.
caption: Cada barra es una conversación de eval con Claude Haiku 5.5, por número de caso. Plum son los input tokens dentro de spans model.call, y rosa son los tokens facturados fuera de ellos. El caso 9 no llama modelo, y el caso 16 usó solo el backup. De capture/lab/prodapp-mac/summary/cost-mac.json.
```

## Logs que llevan el trace id

Cada línea de log es JSON, y el formatter agrega el trace id y el span id del span actual. Las líneas de abajo son una ejecución del caso de herramienta colgada en Qwen3 14B. La línea `tool.error` tiene el span id de `agent.run` y no de un span de herramienta. `ToolErrorMiddleware` la escribe fuera del retry, después de que el último span de herramienta ha terminado. Une las líneas de log a los spans de herramienta por el trace id.

```listing
title: dos líneas de log de un run, unidas a sus spans por trace_id
source: capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/test-log.jsonl
lang: json
---
{"ts": 1794738671.926, "level": "INFO", "event": "run.start", "thread_id": "7d6ee462-aeeb-43be-bdc1-320a22f92ee8", "user_id": "e14", "trace_id": "f3619cebe3ac7755ec6e9392b2581a61", "span_id": "5226b37abac5ab4b"}
{"ts": 1794738678.029, "level": "INFO", "event": "tool.error", "tool": "read_order", "error": "TimeoutError", "trace_id": "f3619cebe3ac7755ec6e9392b2581a61", "span_id": "5226b37abac5ab4b"}
```

## LangSmith apagado

LangChain envía runs a LangSmith cuando `LANGSMITH_TRACING` está en true. Apuntamos `LANGSMITH_ENDPOINT` a un grabador local y dimos una key dummy, para que cualquier subida apareciera como una petición. Luego corrimos una conversación con el flag `true`, con él `false` y con él sin fijar. Cada conversación pidió una pregunta de FAQ, pidió un reembolso con el monto y la razón, y rechazó la aprobación.

**Medimos** esto una vez por setting en el Mac con Qwen3 4B. El modelo llamó `search_faq` y `refund_order` en las tres conversaciones.

| `LANGSMITH_TRACING` | Peticiones al grabador | Bytes | Paths |
|---|---|---|---|
| `true` | 10 | 337,363 | `/info`, `/runs/multipart` |
| `false` | 0 | 0 | ninguno |
| sin fijar | 0 | 0 | ninguno |

La ejecución de control prueba que el grabador vería una subida: 10 peticiones y 337,363 bytes por una conversación corta. Los dos otros settings no enviaron nada. Una key en el entorno no basta para enviar datos. El flag sí.

```takeaways
- Envuelve llamadas a modelo e intentos de herramienta en tus propios spans, con attributes de tokens gen_ai.
- Toma los conteos de tokens del usage del proveedor, y registra llamadas fuera de tus spans también.
- Pon el trace id y el span id en cada línea de log.
- Deja LANGSMITH_TRACING sin fijar en producción, y prueba que un grabador no reciba nada.
```

Sources: capture/lab/prodapp-mac/code/app/middleware.py, capture/lab/prodapp-mac/code/app/telemetry.py, capture/lab/prodapp-mac/code/app/usage.py, capture/lab/prodapp-mac/code/app/server.py, capture/lab/prodapp-mac/code/scripts/service_real.py, capture/lab/prodapp-mac/code/tests/test_smith_off.py, capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/test-spans.jsonl, capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/test-log.jsonl, capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/usage.jsonl, capture/lab/prodapp-mac/runs/service/service-properties.json, capture/lab/prodapp-mac/runs/ollama-cache-probe.txt, capture/lab/prodapp-mac/runs/suite/haiku/rep-1/usage.jsonl, capture/lab/prodapp-mac/code/scripts/cost_real.py, capture/lab/prodapp-mac/summary/cost-mac.json, capture/lab/prodapp-mac/summary/service-mac.json; libs/langchain_v1/langchain/agents/middleware/summarization.py at langchain==1.5.0.