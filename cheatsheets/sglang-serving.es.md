---
id: sglang-serving
title: LLM Serving with SGLang
code: LS
subtitle: Inicia un servidor SGLang 0.5.22, calcula los recursos necesarios, mide el rendimiento y corrige fallos.
hue: 200
sources: manuals/sglang-101
source_hash: d7a954f07c2cb645
---

## Arranca un servidor
type: annotated-code
lang: bash
from: manuals/sglang-101/capture/gpu/out-l4/server-default.command.txt, manuals/sglang-101/capture/README.md, manuals/sglang-101/sections/1-1-install-sglang-and-serve-your-first-model.md

```bash
export HF_HUB_OFFLINE=1   # sin acceso al Hub al tener los modelos en caché
sglang serve --model-path <model> --host 127.0.0.1 --port 30000 --enable-cache-report --enable-metrics --mem-fraction-static 0.85   # opciones para L4
curl http://127.0.0.1:30000/ready   # 200 cuando el servidor acepta solicitudes
```

## Tres procesos
type: architecture
from: manuals/sglang-101/sections/2-1-sglang-serve-and-the-three-processes.md, manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md

```arch
node | client | 1,1 | Cliente | POST /generate | client
node | tok | 2,1 | TokenizerManager | texto a ids de token | process
node | sched | 3,1 | Planificador | lotes y reserva KV | process
node | detok | 4,1 | Detokenizer | ids a texto | process
node | gpu | 3,2 | Modelo en GPU | pasada directa | model
node | kv | 3,3 | Reserva KV | ranuras por token | store
edge | client | tok | HTTP
edge | tok | sched | ZMQ
edge | sched | gpu | lote
edge | sched | kv | ranuras
edge | sched | detok | ids
edge | detok | client | texto
```

## Requests y comprobaciones
type: task-table
from: manuals/sglang-101/sections/1-1-install-sglang-and-serve-your-first-model.md, manuals/sglang-101/sections/2-5-streaming-stop-strings-and-the-openai-api.md, manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md, manuals/sglang-101/sections/4-6-deterministic-inference-and-logprobs.md, manuals/sglang-101/sections/7-1-operating-sglang.md

| Tarea | Código |
|---|---|
| Envía una petición nativa | `POST /generate` |
| Pide en el formato de chat de OpenAI | `POST /v1/chat/completions` |
| Lee los aciertos de caché de una petición | campo `cached_tokens` de `meta_info` |
| Sondea la disponibilidad | `/ready` |
| Fija la distribución de longitudes en la prueba | `--random-range-ratio 1.0` |
| Barrer un techo de concurrencia | `--max-concurrency 8` |
| Envía una tasa de llegada fija | `--request-rate <rate>` |
| Prueba la estabilidad de la salida | `python3 -m sglang.test.test_deterministic --n-trials 50 --test-mode single` |

## Benchmark de tu servidor
type: command-table
from: manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md

| Comando | Qué hace |
|---|---|
| `python -m sglang.benchmark.serving --backend sglang --port 30000 --dataset-name random --num-prompts 32 --max-concurrency 8 --seed 7` | Envía 32 prompts aleatorios con hasta 8 en vuelo y luego imprime el informe |
| `--random-input-len 512 --random-output-len 128` | Fija las longitudes del prompt y la respuesta |
| `--random-range-ratio 1.0` | Deja cada prompt en la longitud que pediste. El defecto 0.0 hace la media la mitad |
| `--request-rate <rate>` | Envía requests en un calendario, para que el servidor se pueda quedar atrás como el tráfico real |

## Valores por defecto que importan
type: defaults
from: manuals/sglang-101/sections/r-1-flags-and-defaults.md, manuals/sglang-101/sections/2-2-the-scheduler-loop-and-schedule-policy.md, manuals/sglang-101/sections/2-3-admission-and-retraction.md, manuals/sglang-101/sections/3-5-eviction-policies-and-hicache.md, manuals/sglang-101/sections/6-4-sgl-model-gateway.md

| Ajuste | Defecto | Nota |
|---|---|---|
| `--schedule-policy` | `fcfs` | `lpm` es el orden del paper, no el defecto |
| `--schedule-conservativeness` | 1.0 | Súbelo cuando el log muestre retracciones |
| `--radix-eviction-policy` | `lru` | Cambia solo tras una tasa de hit medida |
| `--kv-cache-dtype` | `auto` | Conserva el tipo de datos del modelo |
| `--stream-interval` | 1 | Emisión tras cada paso |
| `--tp-size` | 1 | Una GPU salvo que los pesos necesiten más |
| `--cache-threshold` | 0.3 | Tasa de coincidencia del gateway para afinidad de prefijo |

## Arregla estos errores
type: troubleshooting
from: manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md, manuals/sglang-101/sections/2-3-admission-and-retraction.md, manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md, manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md, manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `RuntimeError: [METAL] Command buffer execution failed` con 32 peticiones | La reserva se dimensionó al 87 por ciento de la memoria libre | Pasa `--mem-fraction-static 0.4` y reinicia |
| TTFT mediano cerca de 28 s con memoria GPU libre | La admisión encola peticiones por una reserva llena | Sube `--schedule-conservativeness` o baja `--max-running-requests` |
| `KV cache pool is full. Retract requests.` en bucle | El pronóstico es demasiado valiente | Sube `--schedule-conservativeness` y envía `max_new_tokens` realistas |
| `RuntimeError: The memory capacity is unbalanced` | Una tarjeta TP comparte memoria con otros pods | Libera la otra tarjeta y reinicia. Ningún flag desactiva la comprobación |
| `cuda graph: False` en las líneas de decodificación bajo carga | El lote de decodificación supera el límite del grafo | Pon `--cuda-graph-max-bs-decode` a la concurrencia máxima |
| `ambiguous option: --cuda-graph-max-bs` | La bandera se dividió en v0.5.22 | Usa `--cuda-graph-max-bs-decode` o `--cuda-graph-max-bs-prefill` |
| `#cached-token: 0` en cada repetición | ID aleatorio al inicio del prompt de sistema | Mueve el ID al final o elimínalo |

## Ajusta en este orden
type: flow
from: manuals/sglang-101/sections/7-1-operating-sglang.md, manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md, manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md

1. **Mide**: ejecuta `sglang.benchmark.serving` a tres techos con `--random-range-ratio 1.0`.
2. **Memoria**: pon `--mem-fraction-static` en cualquier máquina compartida.
3. **Prompts**: el texto compartido primero y sin IDs de request al inicio.
4. **Techo**: pon `--max-running-requests` en la rodilla que mediste.
5. **Kernels**: cambia los ajustes de grafo y atención uno a la vez.
6. **Paralelismo**: añade `--tp-size` o `--dp-size` solo cuando una réplica satura.

## Números a vigilar
type: concepts
from: manuals/sglang-101/sections/5-2-the-metrics-endpoint.md, manuals/sglang-101/sections/1-3-what-the-server-does-with-your-request.md, manuals/sglang-101/sections/2-5-streaming-stop-strings-and-the-openai-api.md

- **sglang:token_usage**: cerca de 1.0 significa que la reserva KV está llena.
- **sglang:num_queue_reqs**: por encima de 0 durante minutos significa que el servidor está pasado de su rodilla.
- **sglang:cache_hit_rate**: un indicador sobre un intervalo. Calcula la tasa desde `sglang:prefill_effective_tokens_total`.
- **cached_tokens**: el conteo de tokens del prompt reutilizados desde la caché.
- **Goodput**: requests por segundo que cumplen a la vez los objetivos de TTFT y TPOT.

## Incidentes registrados
type: concepts
from: manuals/sglang-101/sections/2-2-the-scheduler-loop-and-schedule-policy.md, manuals/sglang-101/sections/4-2-attention-backend.md, manuals/sglang-101/sections/4-4-speculative-decoding.md, manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md

- **Issue #36889**: un techo Mamba dejó el límite de peticiones en 2, y solo una línea de info lo decía.
- **Issue #17411**: una actualización de FlashInfer hizo la decodificación en Hopper siete veces más lenta.
- **Issue #5274**: EAGLE-3 duplicó la velocidad con lote 1 y recortó la concurrencia 20 en una cuarta parte.
- **Issue #35129**: quitar un hash por sesión subió la tasa de hit del 66.8 al 94.4 por ciento.

## Glosario
type: glossary
from: manuals/sglang-101/sections/1-3-what-the-server-does-with-your-request.md, manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md, manuals/sglang-101/sections/6-2-moe-serving-deepep-and-eplb.md, manuals/sglang-101/sections/6-3-prefill-decode-disaggregation.md

- **ITL**: latencia inter-token, el hueco entre tokens.
- **MLA**: multi-head latent attention, un layout KV compacto usado por DeepSeek.
- **MoE**: mixture of experts, donde cada token usa unos pocos expertos.
- **EPLB**: balanceo de carga de colocación de expertos entre GPUs.
- **PD**: separación prellenado-decodificación, con prellenado y decodificación en servidores separados.

## Preguntas
type: qa
from: manuals/sglang-101/sections/2-1-sglang-serve-and-the-three-processes.md, manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md, manuals/sglang-101/sections/7-1-operating-sglang.md

- **¿Dónde miro si el tiempo hasta el primer token es alto y la GPU está ociosa?** Revisa el proceso del tokenizador antes que los kernels.
- **¿Por qué una reserva más grande no añade rendimiento?** En nuestras ejecuciones la reserva nunca se llenó con 64 usuarios.
- **¿Debería desplegar `latest`?** No. Fija una etiqueta como `v0.5.22`.

## Consejos
type: tips
from: manuals/sglang-101/sections/2-5-streaming-stop-strings-and-the-openai-api.md, manuals/sglang-101/sections/2-1-sglang-serve-and-the-three-processes.md, manuals/sglang-101/sections/5-2-the-metrics-endpoint.md, manuals/sglang-101/sections/7-1-operating-sglang.md

- Arranca servidores con `--enable-cache-report` y `--enable-metrics`.
- Lee el tamaño de la reserva en el log de arranque antes de dimensionar clientes.
- Envía SIGTERM solo al proceso principal.
- Pon `SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION=false` para sondas de vida.
