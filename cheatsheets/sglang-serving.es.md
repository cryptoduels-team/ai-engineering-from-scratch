---
id: sglang-serving
title: LLM Serving with SGLang
code: LS
subtitle: Start, size, measure and fix an SGLang server. SGLang 0.5.22.
hue: 200
sources: manuals/sglang-101
source_hash: d7a954f07c2cb645
---

## Arranca un servidor
type: annotated-code
lang: bash
from: manuals/sglang-101/capture/gpu/out-l4/server-default.command.txt, manuals/sglang-101/capture/README.md, manuals/sglang-101/sections/1-1-install-sglang-and-serve-your-first-model.md

```bash
export HF_HUB_OFFLINE=1   # no Hub contact once the models are cached
sglang serve --model-path <model> --host 127.0.0.1 --port 30000 --enable-cache-report --enable-metrics --mem-fraction-static 0.85   # the L4 flags
curl http://127.0.0.1:30000/ready   # 200 when the server accepts requests
```

## Tres procesos
type: architecture
from: manuals/sglang-101/sections/2-1-sglang-serve-and-the-three-processes.md, manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md

```arch
node | client | 1,1 | Client | POST /generate | client
node | tok | 2,1 | TokenizerManager | text to token ids | process
node | sched | 3,1 | Scheduler | batches and KV pool | process
node | detok | 4,1 | Detokenizer | ids to text | process
node | gpu | 3,2 | Model on GPU | forward pass | model
node | kv | 3,3 | KV pool | slots per token | store
edge | client | tok | HTTP
edge | tok | sched | ZMQ
edge | sched | gpu | batch
edge | sched | kv | slots
edge | sched | detok | ids
edge | detok | client | text
```

## Requests y comprobaciones
type: task-table
from: manuals/sglang-101/sections/1-1-install-sglang-and-serve-your-first-model.md, manuals/sglang-101/sections/2-5-streaming-stop-strings-and-the-openai-api.md, manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md, manuals/sglang-101/sections/4-6-deterministic-inference-and-logprobs.md, manuals/sglang-101/sections/7-1-operating-sglang.md

| Tarea | Código |
|---|---|
| Envía una request nativa | `POST /generate` |
| Pide en el formato de chat de OpenAI | `POST /v1/chat/completions` |
| Lee los cache hits de una request | campo `cached_tokens` de `meta_info` |
| Sonda la readiness | `/ready` |
| Arregla el reparto de longitudes de un benchmark | `--random-range-ratio 1.0` |
| Barrer un techo de concurrencia | `--max-concurrency 8` |
| Envía una tasa de llegada fija | `--request-rate <rate>` |
| Prueba la estabilidad de la salida | `python3 -m sglang.test.test_deterministic --n-trials 50 --test-mode single` |

## Benchmark de tu servidor
type: command-table
from: manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md

| Comando | Qué hace |
|---|---|
| `python -m sglang.benchmark.serving --backend sglang --port 30000 --dataset-name random --num-prompts 32 --max-concurrency 8 --seed 7` | Envía 32 prompts aleatorios con hasta 8 en vuelo y luego imprime el reporte |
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
| `--kv-cache-dtype` | `auto` | Conserve el tipo de datos del modelo |
| `--stream-interval` | 1 | Stream tras cada step |
| `--tp-size` | 1 | Una GPU salvo que los pesos necesiten más |
| `--cache-threshold` | 0.3 | Tasa de match del gateway para afinidad de prefijo |

## Arregla estos errores
type: troubleshooting
from: manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md, manuals/sglang-101/sections/2-3-admission-and-retraction.md, manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md, manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md, manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `RuntimeError: [METAL] Command buffer execution failed` con 32 requests | El pool se dimensionó al 87 por ciento de la memoria libre | Pasa `--mem-fraction-static 0.4` y reinicia |
| TTFT mediano cerca de 28 s con memoria GPU libre | La admisión hace cola de requests por un pool lleno | Sube `--schedule-conservativeness` o baja `--max-running-requests` |
| `KV cache pool is full. Retract requests.` en bucle | El pronóstico es demasiado valiente | Sube `--schedule-conservativeness` y envía `max_new_tokens` realistas |
| `RuntimeError: The memory capacity is unbalanced` | Una tarjeta TP comparte memoria con otros pods | Libera la otra tarjeta y reinicia. Ningún flag desactiva la comprobación |
| `cuda graph: False` en las líneas de decode bajo carga | El batch de decode supera el límite del graph | Pon `--cuda-graph-max-bs-decode` a la concurrencia pico |
| `ambiguous option: --cuda-graph-max-bs` | El flag se dividió en v0.5.22 | Usa `--cuda-graph-max-bs-decode` o `--cuda-graph-max-bs-prefill` |
| `#cached-token: 0` en cada repetición | ID aleatorio al inicio del system prompt | Mueve el ID al final o elimínalo |

## Ajusta en este orden
type: flow
from: manuals/sglang-101/sections/7-1-operating-sglang.md, manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md, manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md

1. **Mide**: corre `sglang.benchmark.serving` a tres techos con `--random-range-ratio 1.0`.
2. **Memoria**: pon `--mem-fraction-static` en cualquier máquina compartida.
3. **Prompts**: el texto compartido primero y sin IDs de request al inicio.
4. **Techo**: pon `--max-running-requests` en la rodilla que mediste.
5. **Kernels**: cambia los ajustes de graph y attention uno a la vez.
6. **Paralelismo**: añade `--tp-size` o `--dp-size` solo cuando una réplica satura.

## Números a vigilar
type: concepts
from: manuals/sglang-101/sections/5-2-the-metrics-endpoint.md, manuals/sglang-101/sections/1-3-what-the-server-does-with-your-request.md, manuals/sglang-101/sections/2-5-streaming-stop-strings-and-the-openai-api.md

- **sglang:token_usage**: cerca de 1.0 significa que el pool KV está lleno.
- **sglang:num_queue_reqs**: por encima de 0 durante minutos significa que el servidor está pasado su rodilla.
- **sglang:cache_hit_rate**: un gauge sobre un intervalo. Calcula la tasa desde `sglang:prefill_effective_tokens_total`.
- **cached_tokens**: el conteo de tokens del prompt reutilizados desde la cache.
- **Goodput**: requests por segundo que cumplen a la vez los objetivos de TTFT y TPOT.

## Incidentes registrados
type: concepts
from: manuals/sglang-101/sections/2-2-the-scheduler-loop-and-schedule-policy.md, manuals/sglang-101/sections/4-2-attention-backend.md, manuals/sglang-101/sections/4-4-speculative-decoding.md, manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md

- **Issue #36889**: un techo Mamba dejó el límite de requests en 2, y solo una línea de info lo decía.
- **Issue #17411**: una actualización de FlashInfer hizo el decode en Hopper siete veces más lento.
- **Issue #5274**: EAGLE-3 duplicó la velocidad batch-1 y recortó la concurrencia 20 en una cuarta parte.
- **Issue #35129**: quitar un hash por sesión subió la tasa de hit del 66.8 al 94.4 por ciento.

## Glosario
type: glossary
from: manuals/sglang-101/sections/1-3-what-the-server-does-with-your-request.md, manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md, manuals/sglang-101/sections/6-2-moe-serving-deepep-and-eplb.md, manuals/sglang-101/sections/6-3-prefill-decode-disaggregation.md

- **ITL**: latencia inter-token, el hueco entre tokens.
- **MLA**: multi-head latent attention, un layout KV compacto usado por DeepSeek.
- **MoE**: mixture of experts, donde cada token usa unos pocos expertos.
- **EPLB**: balanceo de carga de colocación de expertos entre GPUs.
- **PD**: disagregación prefill-decode, con prefill y decode en servidores separados.

## Preguntas
type: qa
from: manuals/sglang-101/sections/2-1-sglang-serve-and-the-three-processes.md, manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md, manuals/sglang-101/sections/7-1-operating-sglang.md

- **¿Dónde miro si el time to first token es alto y la GPU está ociosa?** Checa el proceso del tokenizer antes que los kernels.
- **¿Por qué un pool más grande no añade throughput?** En nuestras corridas el pool nunca se llenó con 64 usuarios.
- **¿Debería deployar `latest`?** No. Fija una etiqueta como `v0.5.22`.

## Consejos
type: tips
from: manuals/sglang-101/sections/2-5-streaming-stop-strings-and-the-openai-api.md, manuals/sglang-101/sections/2-1-sglang-serve-and-the-three-processes.md, manuals/sglang-101/sections/5-2-the-metrics-endpoint.md, manuals/sglang-101/sections/7-1-operating-sglang.md

- Arranca servidores con `--enable-cache-report` y `--enable-metrics`.
- Lee el tamaño del pool en el log de arranque antes de dimensionar clientes.
- Envía SIGTERM solo al proceso principal.
- Pon `SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION=false` para sondas de liveness.
