---
id: production-llm-app
title: Shipping a Production LLM App
code: SP
subtitle: Request pipeline, retries, fallback chains, SSE streams, resume, demo limits and a fallback gateway.
hue: 15
sources: phases/11-llm-engineering/13-production-app, phases/17-infrastructure-and-production/29-model-demo-interfaces, projects/streaming-answer-recovery, projects/llm-gateway-with-fallbacks
source_hash: 55ab30194be15d70
---

## Tareas de la lección
type: task-table
span: 2
from: phases/11-llm-engineering/13-production-app/docs/en.md, phases/11-llm-engineering/13-production-app/code/production_app.py, phases/17-infrastructure-and-production/29-model-demo-interfaces/docs/en.md, phases/17-infrastructure-and-production/29-model-demo-interfaces/code/main.py

| Tarea | Código |
|---|---|
| Instalar el stack del servidor | `pip install fastapi uvicorn` |
| Ejecutar la app con 4 workers | `uvicorn production_app:app --host 0.0.0.0 --port 8000 --workers 4` |
| Elegir el modelo primario | `LLM_MODEL=gpt-4o` |
| Arrancar el servidor de demo | `python3 code/main.py --serve` |
| Exigir un token de acceso | `export DEMO_ACCESS_TOKEN=<token>` |
| Enviar una predicción | `curl -s -X POST http://127.0.0.1:8000/api/predict -H 'Content-Type: application/json' -d '{"text": "ok"}'` |
| Ver el stream de eventos | `curl -N -X POST http://127.0.0.1:8000/api/stream -H 'Content-Type: application/json' -d '{"text": "<text>"}'` |
| Ejecutar los tests del demo | `python3 -m unittest discover -s code/tests -v` |

## Pipeline de petición
type: architecture
from: phases/11-llm-engineering/13-production-app/docs/en.md, phases/11-llm-engineering/13-production-app/code/production_app.py

```arch
node | client | 1,1 | Client | web, mobile, API | client
node | gw | 2,1 | API Gateway | auth, rate limit | process
node | gin | 3,1 | Input guardrails | injection, PII redact | process
node | router | 4,1 | Prompt Router | template, A/B version | process
node | cache | 4,2 | Semantic Cache | threshold 0.92 | store
node | llm | 3,2 | LLM call | retry, fallback chain | model
node | gout | 2,2 | Output guardrails | flagged text replaced | process
node | resp | 1,2 | Response | eval log, cost, SSE | client
edge | client | gw |
edge | gw | gin |
edge | gin | router | pass
edge | router | cache |
edge | cache | llm | miss
edge | llm | gout |
edge | gout | resp |
```

## Retry con backoff
type: annotated-code
lang: python
from: phases/11-llm-engineering/13-production-app/code/production_app.py

```python
async def call_llm_with_retry(prompt, model, max_retries=3):
    for attempt in range(max_retries + 1):
        try:
            ...  # one provider call
        except (ConnectionError, TimeoutError):
            if attempt < max_retries:
                backoff = min(2 ** attempt + random.uniform(0, 1), 10)  # cap 10 s
                await asyncio.sleep(backoff)
            else:
                raise
    raise ConnectionError(f"All {max_retries} retries exhausted for {model.value}")
# call_with_fallback walks FALLBACK_CHAIN, preferred model first.
```

## Manejo de fallos
type: troubleshooting
from: phases/11-llm-engineering/13-production-app/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| API 429 | Rate limit | Retry con backoff. Encola la petición |
| API 500 | Error del servidor | Reintenta 3 veces. Cambia al modelo de fallback |
| Timeout de API por encima de 30s | Provider lento | Reintenta una vez. Prompt más corto, modelo más pequeño |
| Salida malformada | Fallo del modelo | Reintenta con el error en el prompt |
| Bloqueo de guardrail | Entrada insegura | Sin retry. Explica el bloqueo |
| Vector store caído | Fallo de la aplicación | Omite el contexto RAG |
| Cache caída | Fallo de la aplicación | Llamada directa al LLM |
| Todos los modelos fallan | Cadena agotada | Respuesta en cache y luego una disculpa fija |

## Valores por defecto en el código
type: defaults
from: phases/11-llm-engineering/13-production-app/code/production_app.py, phases/17-infrastructure-and-production/29-model-demo-interfaces/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `similarity_threshold` | 0.92 | Score de acierto de la cache semántica |
| `ttl_seconds` | 3600 | Vida de la entrada de cache |
| `max_entries` | 10000 | Tamaño de la cache |
| `max_retries` | 3 | Por modelo en la cadena |
| `MAX_CHARS` | 500 | Límite de texto del demo |
| `MAX_BODY_BYTES` | 4096 | Un body mayor da 413 |
| `BUCKET_CAPACITY` | 5 | Recarga 0.5 token por segundo |
| `DAILY_CALL_CAP` | 2000 | Pasar el cap da 503 |

## Códigos de error del demo
type: command-table
from: phases/17-infrastructure-and-production/29-model-demo-interfaces/docs/en.md, phases/17-infrastructure-and-production/29-model-demo-interfaces/code/main.py

| Comando | Qué hace |
|---|---|
| `413 body_too_large` | Body por encima de 4 096 bytes |
| `408 request_timeout` | El body se detiene antes de `Content-Length` |
| `415 unsupported_media_type` | El content type no es JSON |
| `400 bad_json` | El body no es un objeto JSON |
| `422 text_too_long` | Texto por encima de 500 caracteres |
| `422 control_characters` | El texto tiene caracteres de control |
| `429 rate_limited` | Token bucket vacío. Lee `Retry-After` |
| `503 usage_cap_reached` | Cap diario alcanzado. Lee `Retry-After` |

## Formato de cable SSE
type: annotated-code
lang: bash
from: phases/17-infrastructure-and-production/29-model-demo-interfaces/docs/en.md

```bash
event: token  # Content-Type text/event-stream
data: {"index":0,"text":"Label:"}
  # a blank line ends each event
event: token
data: {"index":1,"text":" positive."}

event: done
data: {"label":"positive","score":1.0,"tokens":11}
```

## Reanudar una respuesta en streaming
type: flow
from: projects/streaming-answer-recovery/README.md, projects/streaming-answer-recovery/solution/main.ts, projects/streaming-answer-recovery/solution/cli.ts

1. **SSEDecoder**: une bytes UTF-8 partidos en eventos completos.
2. **apply**: necesita ids contiguos y positivos. Un gap lanza `noncontiguous answer event ID`.
3. **apply**: un id repetido con los mismos datos es un no-op. Otros datos lanzan.
4. **apply**: el tipo de payload es `text`, `citation` o `complete`. Las citas requieren http o https.
5. **connect**: una caída antes de `complete` fija el status `interrupted`.
6. **connect**: la llamada siguiente envía `Last-Event-ID` y recibe solo eventos posteriores.
7. **trace**: escribe `schemaVersion: 1` con los eventos aceptados. `replay` reconstruye el estado.

## Política de fallback del gateway
type: comparison
from: projects/llm-gateway-with-fallbacks/README.md, projects/llm-gateway-with-fallbacks/solution/stage2.go, projects/llm-gateway-with-fallbacks/solution/stage4.go, projects/llm-gateway-with-fallbacks/solution/config.go

| Factor | 2xx | 429 o 5xx | Otro status | Cancelación |
|---|---|---|---|---|
| `ClassifyStatus` | `success` | `retry` | `terminal` | ninguna |
| Siguiente provider | No | Sí | No | No |
| Estado de la ruta | `completed` | `exhausted` al final | `terminal-error` | `cancelled` |
| Respuesta del proxy | Body upstream | 502 al final | 502 | 504 |

## Archivo de providers del gateway
type: annotated-code
lang: bash
from: projects/llm-gateway-with-fallbacks/solution/fixtures/providers.example.json, projects/llm-gateway-with-fallbacks/README.md

```bash
{"providers": [
  {"name": "primary", "url": "http://127.0.0.1:11434/v1/chat/completions"},
  {"name": "backup", "url": "http://127.0.0.1:11435/v1/chat/completions",
   "key_env": "ORCHARD_BACKUP_KEY"}],  # env var name, not the key
 "max_attempts": 2,  # 1 to 16, one visit per provider
 "max_response_bytes": 65536,  # 1 byte to 16 MiB
 "timeout_ms": 4000}  # 1 to 5000, whole route
```

## Tareas del proyecto
type: task-table
span: 2
from: projects/streaming-answer-recovery/README.md, projects/llm-gateway-with-fallbacks/README.md

| Tarea | Código |
|---|---|
| Crear una carpeta de trabajo | `python3 scripts/project_test.py <project> --init /tmp/<project>-work` |
| Calificar una etapa | `python3 scripts/project_test.py <project> --stage 1 --path /tmp/<project>-work --strict` |
| Demo de streaming, caída y reanudación | `cd projects/streaming-answer-recovery/solution && python3 demo.py` |
| Leer tu propio endpoint SSE | `node --experimental-strip-types cli.ts <url> /tmp/trace.json` |
| Demo del gateway, 503 y luego backup | `cd projects/llm-gateway-with-fallbacks/solution && go run .` |
| Ejecutar el proxy del gateway | `go run . --config /tmp/providers.json --listen 127.0.0.1:8088` |
| Llamar al proxy | `curl --fail-with-body http://127.0.0.1:8088/v1/chat/completions --data-binary @fixtures/request.json` |

## Objetivos y checklist
type: tips
from: phases/11-llm-engineering/13-production-app/docs/en.md

- Latencia P50 por debajo de 2s. Latencia P99 por debajo de 10s.
- Tasa de acierto de cache por encima del 30%. Tasa de bloqueos de guardrail por debajo del 5%.
- Coste por petición por debajo de $0.01.
- Limita cada usuario a 10-50 peticiones por minuto.
- Haz pruebas de carga con 100 usuarios concurrentes antes del lanzamiento.

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/29-model-demo-interfaces/docs/en.md

- **¿Por qué POST y no `EventSource`?** `EventSource` solo envía GET. GET pone la entrada en URLs registradas en logs.
- **¿El modelo falla después del status 200?** El status ya se envió. Envía un evento `error` en el stream.
- **¿Qué hay en un body de error?** `code`, `message`, `hint` y `request_id`.