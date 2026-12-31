---
id: production-llm-app
title: Shipping a Production LLM App
code: SP
subtitle: Procesa solicitudes, reintenta, reanuda transmisiones SSE y configura límites y proveedores de respaldo.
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
| Ver el flujo de eventos | `curl -N -X POST http://127.0.0.1:8000/api/stream -H 'Content-Type: application/json' -d '{"text": "<text>"}'` |
| Ejecutar las pruebas de la demo | `python3 -m unittest discover -s code/tests -v` |

## Pipeline de petición
type: architecture
from: phases/11-llm-engineering/13-production-app/docs/en.md, phases/11-llm-engineering/13-production-app/code/production_app.py

```arch
node | client | 1,1 | Cliente | web, móvil, API | client
node | gw | 2,1 | API Gateway | autenticación, rate limit | process
node | gin | 3,1 | Guardas de entrada | inyección, redacción de PII | process
node | router | 4,1 | Enrutador de prompts | plantilla, versión A/B | process
node | cache | 4,2 | Caché semántica | umbral 0.92 | store
node | llm | 3,2 | Llamada al LLM | reintento, cadena de fallback | model
node | gout | 2,2 | Guardas de salida | texto marcado reemplazado | process
node | resp | 1,2 | Respuesta | registro de evaluación, costo, SSE | client
edge | client | gw |
edge | gw | gin |
edge | gin | router | pasa
edge | router | cache |
edge | cache | llm | fallo
edge | llm | gout |
edge | gout | resp |
```

## Reintento con backoff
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

## Valores por defecto en el código
type: defaults
from: phases/11-llm-engineering/13-production-app/code/production_app.py, phases/17-infrastructure-and-production/29-model-demo-interfaces/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `similarity_threshold` | 0.92 | Puntaje de acierto de la caché semántica |
| `ttl_seconds` | 3600 | Vida de la entrada de caché |
| `max_entries` | 10000 | Tamaño de la caché |
| `max_retries` | 3 | Por modelo en la cadena |
| `MAX_CHARS` | 500 | Límite de texto de la demo |
| `MAX_BODY_BYTES` | 4096 | Un cuerpo mayor da 413 |
| `BUCKET_CAPACITY` | 5 | Recarga 0.5 token por segundo |
| `DAILY_CALL_CAP` | 2000 | Pasar el cap da 503 |

## Códigos de error de la demo
type: command-table
span: 2
from: phases/17-infrastructure-and-production/29-model-demo-interfaces/docs/en.md, phases/17-infrastructure-and-production/29-model-demo-interfaces/code/main.py

| Comando | Qué hace |
|---|---|
| `413 body_too_large` | Cuerpo por encima de 4 096 bytes |
| `408 request_timeout` | El cuerpo se detiene antes de `Content-Length` |
| `415 unsupported_media_type` | Tipo de contenido no JSON |
| `400 bad_json` | El cuerpo no es objeto JSON |
| `422 text_too_long` | Texto por encima de 500 caracteres |
| `422 control_characters` | Texto con caracteres de control |
| `429 rate_limited` | Token bucket vacío. Lee `Retry-After` |
| `503 usage_cap_reached` | Tope diario alcanzado. Lee `Retry-After` |

## Formato SSE en el cable
type: annotated-code
lang: bash
span: 2
from: phases/17-infrastructure-and-production/29-model-demo-interfaces/docs/en.md

```bash
event: token  # cabecera Content-Type text/event-stream
data: {"index":0,"text":"Label:"}
  # una línea en blanco cierra cada evento
event: token
data: {"index":1,"text":" positive."}

event: done
data: {"label":"positive","score":1.0,"tokens":11}
```

## Reanudar una respuesta en streaming
type: flow
from: projects/streaming-answer-recovery/README.md, projects/streaming-answer-recovery/solution/main.ts, projects/streaming-answer-recovery/solution/cli.ts

1. **SSEDecoder**: une bytes UTF-8 partidos en eventos completos.
2. **apply**: pide ids contiguos y positivos. Una brecha lanza `noncontiguous answer event ID`.
3. **apply**: un id repetido con los mismos datos es un no-op. Otros datos lanzan.
4. **apply**: el payload es `text`, `citation` o `complete`. Las citas deben ser http o https.
5. **connect**: si algo cae antes de `complete`, el estado queda `interrupted`.
6. **connect**: la llamada siguiente envía `Last-Event-ID` y recibe solo eventos nuevos.
7. **trace**: escribe `schemaVersion: 1` con los eventos aceptados. `replay` rehace el estado.

## Política de respaldo del gateway
type: comparison
from: projects/llm-gateway-with-fallbacks/README.md, projects/llm-gateway-with-fallbacks/solution/stage2.go, projects/llm-gateway-with-fallbacks/solution/stage4.go, projects/llm-gateway-with-fallbacks/solution/config.go

| Factor | 2xx | 429 o 5xx | Otro estado | Cancelación |
|---|---|---|---|---|
| `ClassifyStatus` | `success` | `retry` | `terminal` | ninguna |
| Siguiente proveedor | No | Sí | No | No |
| Estado de la ruta | `completed` | `exhausted` al final | `terminal-error` | `cancelled` |
| Respuesta del proxy | Cuerpo upstream | 502 al final | 502 | 504 |

## Archivo de proveedores del gateway
type: annotated-code
lang: bash
from: projects/llm-gateway-with-fallbacks/solution/fixtures/providers.example.json, projects/llm-gateway-with-fallbacks/README.md

```bash
{"providers": [
  {"name": "primary", "url": "http://127.0.0.1:11434/v1/chat/completions"},
  {"name": "backup", "url": "http://127.0.0.1:11435/v1/chat/completions",
   "key_env": "ORCHARD_BACKUP_KEY"}],  # nombre de la variable de entorno, no la clave
 "max_attempts": 2,  # 1 a 16, una visita por proveedor
 "max_response_bytes": 65536,  # 1 byte a 16 MiB
 "timeout_ms": 4000}  # 1 a 5000, ruta completa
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

## Manejo de fallos
type: troubleshooting
from: phases/11-llm-engineering/13-production-app/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| API 429 | Rate limit | Reintento con backoff. Encola |
| API 500 | Error del servidor | Reintenta 3 veces. Pasa al fallback |
| Timeout de API por encima de 30s | Proveedor lento | Reintenta una vez. Prompt más corto, modelo más chico |
| Salida malformada | Fallo del modelo | Reintenta con el error en el prompt |
| Bloqueo de guarda | Entrada insegura | Sin reintento. Explica el bloqueo |
| Vector store caído | Fallo de la aplicación | Omite el contexto RAG |
| Caché caída | Fallo de la aplicación | Llamada directa al LLM |
| Todos los modelos fallan | Cadena agotada | Caché y luego disculpa fija |

## Objetivos y lista de verificación
type: tips
span: 1
from: phases/11-llm-engineering/13-production-app/docs/en.md

- Latencia P50 por debajo de 2s. P99 por debajo de 10s.
- Acierto de caché >30%. Bloqueos de guardrail <5%.
- Coste por petición por debajo de $0.01.
- Cada usuario: 10-50 peticiones por minuto.
- Prueba de carga con 100 usuarios concurrentes antes del lanzamiento.
## Preguntas y respuestas
type: qa
span: 1
from: phases/17-infrastructure-and-production/29-model-demo-interfaces/docs/en.md

- **¿Por qué POST y no `EventSource`?** `EventSource` solo envía GET. GET pone la entrada en URLs registradas en logs.
- **¿El modelo falla después del estado 200?** El estado ya se envió. Envía un evento `error` en el flujo.
- **¿Qué hay en un cuerpo de error?** `code`, `message`, `hint` y `request_id`.