---
id: managed-llm-platforms
title: Managed Platforms and Self-Hosting Compared
code: MN
subtitle: Compara proveedores de nube, plataformas de inferencia y motores propios. Estima costos y reduce el arranque en frío.
hue: 28
sources: phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/28-self-hosted-serving-selection
source_hash: 989d353d0e149310
---

## Tres hiperescaladores, lado a lado
type: comparison
span: 2
from: phases/17-infrastructure-and-production/01-managed-llm-platforms

| Factor | Bedrock | Azure OpenAI | Vertex AI |
|---|---|---|---|
| Estrategia | Marketplace de modelos | Modelos OpenAI exclusivos | Gemini primero |
| Catálogo | Claude, Llama, Titan, Mistral, Cohere | GPT, serie o, DALL·E, Whisper | Gemini más Model Garden |
| TTFT mediana | ~75 ms bajo demanda | ~50 ms con PTUs | 60 ms en `main.py` |
| Capacidad dedicada | Provisioned Throughput, $21-$50/hr | PTU, hasta 70% de ahorro | Por SKU de Gemini |
| Break-even | Alrededor de la mitad de utilización pico | ~40-60% de utilización sostenida | Menos publicitado |
| Atribución de costo | Application Inference Profiles | Scopes, tags, reservas PTU | Proyecto por equipo, exportación a BigQuery |
| Cumplimiento | BAAs, endpoints de VPC, guardrails | HIPAA, SOC 2, ISO 27001 | HIPAA, GDPR, residencia por región |

## Plataformas de inferencia, lado a lado
type: comparison
span: 2
from: phases/17-infrastructure-and-production/02-inference-platform-economics

| Factor | Fireworks | Together | Baseten | Modal |
|---|---|---|---|---|
| Optimiza | Latencia | Amplitud de catálogo | Acabado empresarial | DX nativo de Python |
| Facturación | Por token | Por token | Por minuto | Por segundo |
| Tarifa en `main.py` | $0.90/M de salida | $0.88/M de salida | $0.55/min | $0.48/min |
| Piso reservado | Ninguno | Ninguno | 1440 min/día | 60 min/día |
| Arranque en frío en `main.py` | 1.5 s | 2.0 s | 5.0 s | 2.5 s |
| Dato clave | Nivel batch ~50% del serverless | 200+ modelos | Truss, SOC 2 Type II | `@modal.function(gpu="A100")` |

## Usa un hiperescalador cuando
type: concepts
from: phases/17-infrastructure-and-production/01-managed-llm-platforms

- **Bedrock**: necesitas Claude, Llama y otros detrás de una API y una superficie IAM.
- **Bedrock**: necesitas costo por equipo, producto o funcionalidad sin postprocesamiento.
- **Azure OpenAI**: necesitas modelos GPT y TTFT P99 bajo 100 ms con PTU.
- **Vertex AI**: necesitas contexto Gemini de 1M tokens o entrada multimodal.
- **Dos proveedores**: cada llamada crítica del producto corre en dos hiperescaladores.
- **Par común**: Claude desde Bedrock, GPT desde Azure OpenAI, un gateway.

## Usa una plataforma o self-host cuando
type: concepts
from: phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

- **Silicio a medida**: la latencia es crítica. Groq es la opción para agentes de voz.
- **Fireworks**: necesitas baja latencia y LoRA a la tarifa del modelo base.
- **Together**: necesitas modelos abiertos nuevos a los pocos días del lanzamiento.
- **Baseten**: necesitas un modelo con ajuste fino, GPUs dedicadas, SOC 2 y HIPAA.
- **Modal**: tu equipo escribe Python y quiere facturación por segundo.
- **Replicate**: sirves modelos de imagen, video y audio por predicción.
- **Anyscale**: la inferencia es un nodo en un grafo Ray más grande.
- **Self-host**: residencia de datos, ajuste fino a medida, costo a escala o ningún modelo alojado.

## Elige un motor autoalojado
type: flow
from: phases/17-infrastructure-and-production/28-self-hosted-serving-selection

1. **Hardware CPU**: usa llama.cpp. Ningún otro motor compite en CPU.
2. **Hardware AMD**: usa vLLM con ROCm. TRT-LLM solo funciona en NVIDIA.
3. **Hardware Blackwell**: TRT-LLM lidera en B200/GB200. vLLM y SGLang siguen.
4. **Escala 1 usuario**: usa Ollama. Un comando, primer token en segundos.
5. **Escala 10-100 usuarios**: usa vLLM en una sola GPU.
6. **Escala 100-10k usuarios**: usa vLLM production-stack o SGLang.
7. **Workload agéntico o pesado en prefijo**: usa SGLang RadixAttention.
8. **Pipeline**: dev Ollama, staging llama.cpp, prod vLLM. Convierte GGUF a safetensors.

## Arranque en frío de un modelo 70B (segundos)
type: comparison
span: 2
from: phases/17-infrastructure-and-production/10-cold-start-mitigation

| Fase | En crudo | Imagen precargada | Streamer de modelo | Snapshot de GPU |
|---|---|---|---|---|
| Provisión del nodo | 50.0 | 50.0 | 50.0 | 0.5 |
| Descarga de la imagen | 180.0 | 0.0 | 180.0 | 0.0 |
| Pesos a HBM | 75.0 | 75.0 | 35.0 | 0.0 |
| Inicio del motor | 20.0 | 20.0 | 20.0 | 2.0 |
| Primer forward | 3.0 | 3.0 | 3.0 | 0.5 |
| Herramienta | ninguna | Bottlerocket, `EC2NodeClass` | Run:ai Model Streamer | Checkpoints de Modal |
| Ganancia | 328 s total | 2-4 minutos ahorrados | ~2x velocidad de carga de pesos | Reinicio 10x más rápido |

## Corre los modelos en el código
type: task-table
span: 2
from: phases/17-infrastructure-and-production/01-managed-llm-platforms/code/main.py, phases/17-infrastructure-and-production/02-inference-platform-economics/code/main.py, phases/17-infrastructure-and-production/10-cold-start-mitigation/code/main.py, phases/17-infrastructure-and-production/28-self-hosted-serving-selection/code/main.py

| Tarea | Código |
|---|---|
| Costo y TTFT por hiperescalador | `simulate(tokens_in_per_day, tokens_out_per_day, sla_ttft_ms, use_ptu)` |
| Barrido de break-even de PTU en Azure | `break_even_demo()` |
| Costo del mínimo de dos proveedores | `lock_in_cost()` |
| Costo por día de un proveedor | `cost_per_day(v, tokens_per_day, predictions_per_day)` |
| Barrido por token vs. por minuto | `utilization_breakeven()` |
| Arranque en frío de un conjunto de mitigaciones | `total_for_stack({"pre_seeded", "streamer"})` |
| Equilibrio de un conjunto de réplicas calientes | `warm_pool_break_even(gpu_hourly=4.50, cold_seconds=328, sla_tolerated_drops_per_day=5)` |
| Motor por hardware, escala y carga de trabajo | `pick_engine(hardware, scale, workload)` |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

| Síntoma | Causa | Arreglo |
|---|---|---|
| El TTFT P99 falla los 100 ms bajo demanda | La capacidad compartida compite con otro tráfico | Compra PTUs o Provisioned Throughput |
| Factura PTU alta con bajo tráfico | Pagas la reserva cuando está inactiva | Reserva solo con ~40-60% de utilización sostenida |
| Factura de Bedrock sube 4x, mismo tráfico | Sin atribución por funcionalidad | Ruta las llamadas por Application Inference Profiles |
| Sin costo por petición en Azure | Los tags vienen de resource groups | Métricas a medida de Application Insights o cabeceras del gateway |
| El producto cae en una caída del proveedor | Dependencia de un solo proveedor | Mínimo de dos proveedores detrás de un gateway |
| El primer token tarda 3-8 minutos | Arranque en frío en crudo de 70B tras reducir el tráfico a cero | Conjunto de imagen precargada, streamer, snapshot |
| Restaurar el snapshot falla en un nodo nuevo | Los snapshots son por topología GPU | Re-checkpoint en el nuevo SKU |
| Un proyecto nuevo elige TGI | Modo mantenimiento desde el 11 dic 2025 | Por defecto, vLLM o SGLang |

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

- **¿Por qué Bedrock es ~25 ms más lento?** Capacidad compartida bajo demanda. Las PTU de Azure reservan GPUs para tu inquilino.
- **¿Cuándo el modelo por-minuto supera al por-token?** La documentación dice alrededor de ~30% de utilización sostenida. `main.py` dice ~60-70% con facturación de minutos reservados.
- **¿Cuándo es obligatorio un conjunto de réplicas calientes?** Típicamente con TTFT P99 < 60s en un modelo 70B+.
- **¿Cuánto cuesta un conjunto de réplicas calientes?** Cinco productos con una réplica caliente usan 3,600 GPU-horas/mes.
- **¿Por qué la migración en vivo mueve tokens?** La entrada es de KB. La caché KV es de GB. Recalcular es más barato.
- **¿Por qué no Ollama en producción?** 15-30% más lento que llama.cpp, brecha de 3x bajo carga de producción.

## Glosario
type: glossary
from: phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

- **PTU**: Provisioned Throughput Unit. GPUs de inferencia reservadas, con precio por hora.
- **BAA**: Business Associate Agreement. Requerido para PHI. Los tres lo ofrecen.
- **Application Inference Profile**: perfil de Bedrock etiquetado con costo por perfil en CloudWatch.
- **Truss**: manifiesto de Baseten para dependencias, secretos y configuración de servicio.
- **FireAttention**: kernel de atención a medida de Fireworks.
- **RayTurbo**: motor de inferencia propietario de Anyscale sobre Ray.
- **min_workers**: número de instancias en espera del serverless. `min_workers=1` es un conjunto caliente.
- **GGUF**: formato de pesos de llama.cpp con variantes K-quant empaquetadas.