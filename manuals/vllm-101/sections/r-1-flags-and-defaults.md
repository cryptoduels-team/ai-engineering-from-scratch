# Flags y valores por defecto

> Esta página lista los flags que usa el manual, agrupados por la tarea del usuario, con el valor por defecto en 0.31.0.

Usa esta página para buscar un flag que nombre una sección.

Los valores por defecto son para `vllm serve` en 0.31.0 en una GPU CUDA, leídos de las clases de configuración en el código fuente.

## Servidor

| Flag | Valor por defecto | Qué fija | Página |
|---|---|---|---|
| `--host` | sin fijar, así que toda interfaz de red (every network interface) | la dirección en la que escucha el servidor | [opciones de servidor](#s-set-the-server-options-every-deployment-needs) |
| `--port` | 8000 | el puerto HTTP | [opciones de servidor](#s-set-the-server-options-every-deployment-needs) |
| `--served-model-name` | el nombre del modelo | el nombre que envían los clientes en `model` | [opciones de servidor](#s-set-the-server-options-every-deployment-needs) |
| `--api-key` | sin fijar | la key que exigen las rutas `/v1` | [opciones de servidor](#s-set-the-server-options-every-deployment-needs) |
| `--chat-template` | el template del modelo | el chat template, como archivo o como texto | [opciones de servidor](#s-set-the-server-options-every-deployment-needs) |
| `--default-chat-template-kwargs` | sin fijar | valores del template para cada petición | [modelos de razonamiento](#s-serve-reasoning-models) |
| `--reasoning-parser` | sin fijar | el parser que mueve el razonamiento fuera de la respuesta | [modelos de razonamiento](#s-serve-reasoning-models) |
| `--enable-log-requests` | off | una línea de log por cada petición | [opciones de servidor](#s-set-the-server-options-every-deployment-needs) |

## Memoria y longitud

| Flag | Valor por defecto | Qué fija | Página |
|---|---|---|---|
| `--gpu-memory-utilization` | 0.92 | la parte de la memoria total de la GPU para una instancia | [arranque](#s-fix-out-of-memory-at-startup) |
| `--kv-cache-memory-bytes` | sin fijar | el tamaño de la caché KV en bytes, que anula la parte para la caché | [arranque](#s-fix-out-of-memory-at-startup) |
| `--max-model-len` | la config del modelo | el prompt más la respuesta más largos para una petición | [contextos largos](#s-serve-long-contexts-and-hybrid-models) |
| `--block-size` | 16 | los tokens en un bloque KV, o la preferencia del backend de atención | [block pool](#s-how-the-block-pool-manages-kv-memory) |
| `--kv-cache-dtype` | `auto` | el tipo de datos de la caché KV, como `fp8` | [backend de atención](#s-how-vllm-picks-an-attention-backend) |
| `--num-gpu-blocks-override` | sin fijar | un número fijo de bloques KV, para pruebas | [arranque](#s-fix-out-of-memory-at-startup) |

## Agendamiento

| Flag | Valor por defecto | Qué fija | Página |
|---|---|---|---|
| `--max-num-batched-tokens` | 2048 para `vllm serve` en una GPU de menos de 70 GiB o una A100, 8192 desde 70 GiB, 16384 desde 160 GiB | el presupuesto de tokens para un paso | [presupuesto de tokens](#s-why-one-token-budget-replaces-a-prefill-phase) |
| `--max-num-seqs` | 256 en una GPU de menos de 70 GiB o una A100, 1024 desde 70 GiB | el máximo de peticiones que corren a la vez | [presupuesto de tokens](#s-why-one-token-budget-replaces-a-prefill-phase) |
| `--enable-chunked-prefill` | on | dividir un prompt largo entre pasos | [presupuesto de tokens](#s-why-one-token-budget-replaces-a-prefill-phase) |
| `--async-scheduling` | on para la mayoría de los modelos de generate | planear el siguiente paso mientras la GPU corre | [Model Runner V2](#s-what-model-runner-v2-changed) |
| `--scheduling-policy` | `fcfs` | first come first served, o `priority` | [presupuesto de tokens](#s-why-one-token-budget-replaces-a-prefill-phase) |
| `--long-prefill-token-threshold` | sin fijar | un tope a los tokens de un prefill en un paso | [presupuesto de tokens](#s-why-one-token-budget-replaces-a-prefill-phase) |

## Caché

| Flag | Valor por defecto | Qué fija | Página |
|---|---|---|---|
| `--enable-prefix-caching` | on | reuso de bloques de prefijo en caché | [block pool](#s-how-the-block-pool-manages-kv-memory) |
| `--prefix-caching-hash-algo` | `sha256` | el hash de cada bloque | [block pool](#s-how-the-block-pool-manages-kv-memory) |
| `--disable-hybrid-kv-cache-manager` | off | un grupo por cada tipo de capa | [contextos largos](#s-serve-long-contexts-and-hybrid-models) |
| `--kv-transfer-config` | sin fijar | un KV connector y su rol | [KV connectors](#s-how-kv-connectors-move-the-cache) |

## Ejecución

| Flag | Valor por defecto | Qué fija | Página |
|---|---|---|---|
| `-O0` a `-O3` | `-O2` | el nivel de compilación y CUDA graphs | [compile y graphs](#s-how-compile-and-cuda-graphs-are-captured) |
| `--enforce-eager` | off | sin compilación, sin CUDA graphs, y sin warmup de kernels | [compile y graphs](#s-how-compile-and-cuda-graphs-are-captured) |
| `--max-cudagraph-capture-size` | fijado por el nivel | el lote más grande con un graph capturado | [compile y graphs](#s-how-compile-and-cuda-graphs-are-captured) |
| `--attention-backend` | elegido de una lista | el kernel de atención, por nombre de enum | [backend de atención](#s-how-vllm-picks-an-attention-backend) |
| `--speculative-config` | sin fijar | el método de especulación y sus opciones, como JSON | [decodificación especulativa](#s-how-speculative-decoding-checks-drafts) |

## Paralelismo

| Flag | Valor por defecto | Qué fija |
|---|---|---|
| `--tensor-parallel-size`, `-tp` | 1 | GPUs que dividen cada capa |
| `--pipeline-parallel-size`, `-pp` | 1 | GPUs que dividen las capas en etapas |
| `--data-parallel-size`, `-dp` | 1 | copias completas del modelo |
| `--enable-expert-parallel` | off | expertos repartidos entre GPUs para modelos mixture-of-experts |

## Variables de entorno

| Variable | Valor por defecto | Qué fija |
|---|---|---|
| `VLLM_ENABLE_V1_MULTIPROCESSING` | `1` | el engine core en su propio proceso |
| `VLLM_USE_V2_MODEL_RUNNER` | sin fijar | una elección fijada de model runner |
| `VLLM_BATCH_INVARIANT` | `0` | el modo batch-invariant, cuando se fija a `1` |
| `VLLM_API_KEY` | sin fijar | la API key, como la fija `--api-key` |
| `VLLM_LOGGING_LEVEL` | `INFO` | el nivel de log de vLLM |
| `VLLM_NO_USAGE_STATS` | `0` | sin estadísticas de uso, cuando se fija a `1` |

Sources: the vLLM source at v0.31.0 (vllm/config/cache.py, vllm/config/scheduler.py, vllm/config/compilation.py, vllm/config/model.py, vllm/config/parallel.py, vllm/engine/arg_utils.py, vllm/envs.py, vllm/entrypoints/launchers/cli_args.py, vllm/config/structured_outputs.py).