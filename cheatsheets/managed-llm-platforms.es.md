---
id: managed-llm-platforms
title: Managed Platforms and Self-Hosting Compared
code: MN
subtitle: Pick a hyperscaler, an inference platform or a self-hosted engine. Price it, size it, cut cold starts.
hue: 28
sources: phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/28-self-hosted-serving-selection
source_hash: 989d353d0e149310
---

## Tres hyperscalers, lado a lado
type: comparison
span: 2
from: phases/17-infrastructure-and-production/01-managed-llm-platforms

| Factor | Bedrock | Azure OpenAI | Vertex AI |
|---|---|---|---|
| Estrategia | Marketplace de modelos | Modelos OpenAI exclusivos | Gemini primero |
| Catálogo | Claude, Llama, Titan, Mistral, Cohere | GPT, serie o, DALL·E, Whisper | Gemini más Model Garden |
| TTFT mediana | ~75 ms on-demand | ~50 ms con PTUs | 60 ms en `main.py` |
| Capacidad dedicada | Provisioned Throughput, $21-$50/hr | PTU, hasta 70% de ahorro | Por SKU de Gemini |
| Break-even | Alrededor de la mitad de utilización pico | ~40-60% de utilización sostenida | Menos publicitado |
| Atribución de costo | Application Inference Profiles | Scopes, tags, reservas PTU | Proyecto por equipo, export a BigQuery |
| Compliance | BAAs, VPC endpoints, guardrails | HIPAA, SOC 2, ISO 27001 | HIPAA, GDPR, residencia por región |

## Plataformas de inferencia, lado a lado
type: comparison
span: 2
from: phases/17-infrastructure-and-production/02-inference-platform-economics

| Factor | Fireworks | Together | Baseten | Modal |
|---|---|---|---|---|
| Optimiza | Latencia | Amplitud de catálogo | Pulido enterprise | DX nativo de Python |
| Billing | Por token | Por token | Por minuto | Por segundo |
| Rate en `main.py` | $0.90/M output | $0.88/M output | $0.55/min | $0.48/min |
| Piso reservado | Ninguno | Ninguno | 1440 min/día | 60 min/día |
| Cold start en `main.py` | 1.5 s | 2.0 s | 5.0 s | 2.5 s |
| Dato clave | Batch tier ~50% del serverless | 200+ modelos | Truss, SOC 2 Type II | `@modal.function(gpu="A100")` |

## Usa un hyperscaler cuando
type: concepts
from: phases/17-infrastructure-and-production/01-managed-llm-platforms

- **Bedrock**: necesitas Claude, Llama y otros detrás de una API y una superficie IAM.
- **Bedrock**: necesitas costo por equipo, producto o feature sin post-procesamiento.
- **Azure OpenAI**: necesitas modelos GPT y TTFT P99 bajo 100 ms en PTUs.
- **Vertex AI**: necesitas contexto Gemini de 1M tokens o input multimodal.
- **Dos providers**: cada llamada crítica de producto corre en dos hyperscalers.
- **Par común**: Claude desde Bedrock, GPT desde Azure OpenAI, un gateway.

## Usa una plataforma o self-host cuando
type: concepts
from: phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

- **Silicon custom**: la latencia es crítica. Groq es la elección para agentes de voz.
- **Fireworks**: necesitas baja latencia y LoRA al rate del modelo base.
- **Together**: necesitas modelos open nuevos en días del lanzamiento.
- **Baseten**: necesitas un modelo fine-tuned, GPUs dedicadas, SOC 2 y HIPAA.
- **Modal**: tu equipo escribe Python y quiere billing por segundo.
- **Replicate**: sirves modelos de imagen, video y audio por predicción.
- **Anyscale**: la inferencia es un nodo en un grafo Ray más grande.
- **Self-host**: residencia de datos, fine-tune custom, costo a escala o ningún modelo hosted.

## Elige un engine self-hosted
type: flow
from: phases/17-infrastructure-and-production/28-self-hosted-serving-selection

1. **Hardware CPU**: usa llama.cpp. Ningún otro engine compite en CPU.
2. **Hardware AMD**: usa vLLM con ROCm. TRT-LLM está locked a NVIDIA.
3. **Hardware Blackwell**: TRT-LLM lidera en B200/GB200. vLLM y SGLang siguen.
4. **Escala 1 usuario**: usa Ollama. Un comando, primer token en segundos.
5. **Escala 10-100 usuarios**: usa vLLM en una sola GPU.
6. **Escala 100-10k usuarios**: usa vLLM production-stack o SGLang.
7. **Workload agéntico o pesado en prefijo**: usa SGLang RadixAttention.
8. **Pipeline**: dev Ollama, staging llama.cpp, prod vLLM. Convierte GGUF a safetensors.

## Cold start de un modelo 70B (segundos)
type: comparison
span: 2
from: phases/17-infrastructure-and-production/10-cold-start-mitigation

| Fase | Raw | Imagen pre-seeded | Model streamer | Snapshot GPU |
|---|---|---|---|---|
| Provision de nodo | 50.0 | 50.0 | 50.0 | 0.5 |
| Image pull | 180.0 | 0.0 | 180.0 | 0.0 |
| Pesos a HBM | 75.0 | 75.0 | 35.0 | 0.0 |
| Init del engine | 20.0 | 20.0 | 20.0 | 2.0 |
| Primer forward | 3.0 | 3.0 | 3.0 | 0.5 |
| Herramienta | ninguna | Bottlerocket, `EC2NodeClass` | Run:ai Model Streamer | Checkpoints de Modal |
| Ganancia | 328s total | 2-4 minutos ahorrados | ~2x velocidad de carga de pesos | Restart 10x más rápido |

## Corre los modelos en el código
type: task-table
span: 2
from: phases/17-infrastructure-and-production/01-managed-llm-platforms/code/main.py, phases/17-infrastructure-and-production/02-inference-platform-economics/code/main.py, phases/17-infrastructure-and-production/10-cold-start-mitigation/code/main.py, phases/17-infrastructure-and-production/28-self-hosted-serving-selection/code/main.py

| Tarea | Código |
|---|---|
| Costo y TTFT por hyperscaler | `simulate(tokens_in_per_day, tokens_out_per_day, sla_ttft_ms, use_ptu)` |
| Sweep de break-even de PTU en Azure | `break_even_demo()` |
| Costo del mínimo de dos providers | `lock_in_cost()` |
| Costo por día de un vendor | `cost_per_day(v, tokens_per_day, predictions_per_day)` |
| Sweep por-token vs por-minuto | `utilization_breakeven()` |
| Cold start de un stack de mitigación | `total_for_stack({"pre_seeded", "streamer"})` |
| Break-even de un warm pool | `warm_pool_break_even(gpu_hourly=4.50, cold_seconds=328, sla_tolerated_drops_per_day=5)` |
| Engine por hardware, escala, workload | `pick_engine(hardware, scale, workload)` |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

| Síntoma | Causa | Arreglo |
|---|---|---|
| El TTFT P99 falla los 100 ms on-demand | La capacidad compartida compite con otro tráfico | Compra PTUs o Provisioned Throughput |
| Factura PTU alta con bajo tráfico | Pagas la reserva cuando está idle | Reserva solo con ~40-60% de utilización sostenida |
| Factura de Bedrock sube 4x, mismo tráfico | Sin atribución por feature | Ruta las llamadas por Application Inference Profiles |
| Sin costo por request en Azure | Los tags vienen de resource groups | Métricas custom de Application Insights o headers del gateway |
| El producto cae en un outage del provider | Lock-in de un solo vendor | Mínimo de dos providers detrás de un gateway |
| El primer token tarda 3-8 minutos | Cold start raw de 70B tras scale to zero | Stack de imagen pre-seeded, streamer, snapshot |
| El restore del snapshot falla en un nodo nuevo | Los snapshots son por topología GPU | Re-checkpoint en el nuevo SKU |
| Un proyecto nuevo elige TGI | Modo mantenimiento desde el 11 dic 2025 | Default a vLLM o SGLang |

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

- **¿Por qué Bedrock es ~25 ms más lento?** Capacidad compartida on-demand. Las PTUs de Azure reservan GPUs para tu tenant.
- **¿Cuándo bate lo por-minuto a lo por-token?** Los docs dicen sobre ~30% de utilización sostenida. `main.py` dice ~60-70% con billing de minutos reservados.
- **¿Cuándo es obligatorio un warm pool?** Típicamente con TTFT P99 < 60s en un modelo 70B+.
- **¿Cuánto cuesta un warm pool?** Cinco productos con un warm replica usan 3,600 GPU-hours/mes.
- **¿Por qué la migración en vivo mueve tokens?** El input es KB. La cache KV es GB. Recalcular es más barato.
- **¿Por qué no Ollama en producción?** 15-30% más lento que llama.cpp, brecha de 3x bajo carga de prod.

## Glosario
type: glossary
from: phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

- **PTU**: Provisioned Throughput Unit. GPUs de inferencia reservadas, con precio por hora.
- **BAA**: Business Associate Agreement. Requerido para PHI. Los tres lo proveen.
- **Application Inference Profile**: perfil de Bedrock etiquetado con costo por perfil en CloudWatch.
- **Truss**: manifest de Baseten para dependencias, secretos y config de serving.
- **FireAttention**: kernel de atención custom de Fireworks.
- **RayTurbo**: engine de inferencia propietario de Anyscale sobre Ray.
- **min_workers**: conteo de keep-alive del serverless. `min_workers=1` es un warm pool.
- **GGUF**: formato de pesos de llama.cpp con variantes K-quant empaquetadas.