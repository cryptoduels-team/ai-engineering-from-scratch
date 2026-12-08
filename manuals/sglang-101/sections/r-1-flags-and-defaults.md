# Flags y valores por defecto

> Estos son los flags que este manual cambia o explica, con el valor por defecto que fija el código, el valor que resolvió nuestro Mac, y cuándo cambiarlo.

`sglang serve --help` lista 535 opciones en 0.5.22 ([la salida de ayuda capturada](manuals/sglang-101/capture/out/serve-help.txt)). La mayoría nunca te importan. La tabla de abajo contiene las principales que usa este manual. Las secciones nombran unos cuantos flags más donde aplican.

Muchos valores por defecto son `None` en el código. Un hook de arranque los reemplaza con un valor que depende de la GPU, el modelo, y la memoria libre. La columna "En nuestro Mac" muestra ese valor resuelto, a partir de la línea `server_args` de [el log del servidor por defecto](manuals/sglang-101/capture/out/server-default.log).

## Memoria y admisión

| Flag | Valor por defecto en el código | En nuestro Mac | Cámbialo cuando | Sección |
|---|---|---|---|---|
| `--mem-fraction-static` | `None`, derivado del tamaño de GPU al arrancar | `0.4`, fijado por el kit | la máquina corre otros programas, o el servidor falla en lotes grandes | [3.2](#s-mem-fraction-static-and-startup-sizing) |
| `--max-total-tokens` | `None`, derivado del presupuesto de memoria | 181,574 tokens en el pool | quieres un tamaño de pool fijo para una prueba | [2.3](#s-admission-and-retraction) |
| `--max-running-requests` | `None`, derivado del pool y la longitud de contexto | 4,096 | conoces tu límite de concurrencia, o activas speculative decoding | [2.3](#s-admission-and-retraction) |
| `--chunked-prefill-size` | `None`, derivado de la memoria GPU | 4,096 | prompts largos detienen decode, o prefill es demasiado lento | [2.2](#s-the-scheduler-loop-and-schedule-policy) |
| `--max-prefill-tokens` | 16,384 | 16,384 | raramente | [2.2](#s-the-scheduler-loop-and-schedule-policy) |
| `--schedule-conservativeness` | 1.0 | 1.0 | ves retracciones en el log, súbelo | [2.3](#s-admission-and-retraction) |
| `--page-size` | `None`, derivado por backend de atención | 1 | el backend de atención necesita páginas | [3.1](#s-kv-bytes-per-token-and-the-kv-pool) |

## Planificación

| Flag | Valor por defecto en el código | En nuestro Mac | Cámbialo cuando | Sección |
|---|---|---|---|---|
| `--schedule-policy` | `fcfs` | `fcfs` | muchas peticiones en cola comparten prefijos largos, prueba `lpm` | [2.2](#s-the-scheduler-loop-and-schedule-policy) |
| `--disable-overlap-schedule` | `False` | `False` | solo para depurar, y nunca en MLX en 0.5.22, donde cayó | [2.4](#s-the-overlap-scheduler) |
| `--stream-interval` | 1 | 1 | haces streaming a muchos clientes y quieres menos mensajes | [2.5](#s-streaming-stop-strings-and-the-openai-api) |

## Caché

| Flag | Valor por defecto en el código | En nuestro Mac | Cámbialo cuando | Sección |
|---|---|---|---|---|
| `--disable-radix-cache` | `False` | `False` | solo para medir la caché, como hace nuestro kit | [3.3](#s-radixcache) |
| `--radix-eviction-policy` | `lru` | `lru` | unos pocos prefijos están calientes y muchos están fríos | [3.5](#s-eviction-policies-and-hicache) |
| `--enable-hierarchical-cache` | off | off | el conjunto de trabajo de prefijos es más grande que la memoria GPU | [3.5](#s-eviction-policies-and-hicache) |
| `--kv-cache-dtype` | `auto` | `auto` | necesitas más contexto por GPU y puedes probar la calidad | [4.3](#s-quantization) |
| `--enable-cache-report` | `False` | `True`, fijado por el kit | siempre, para que los clientes vean `cached_tokens` | [3.4](#s-prefix-friendly-prompts) |

## Ejecución

| Flag | Valor por defecto en el código | En nuestro Mac | Cámbialo cuando | Sección |
|---|---|---|---|---|
| `--attention-backend` | `None`, elegido por GPU y modelo | `torch_native`, que MLX no usa | mediste un mejor backend para tu modelo | [4.2](#s-attention-backend) |
| `--grammar-backend` | `None`, que resuelve a `xgrammar` | `xgrammar` | una gramática falla al compilar | [4.5](#s-structured-outputs-with-xgrammar) |
| `--disable-cuda-graph`, deprecado | `False` | `True`, como dicen las instrucciones de Apple | en Apple silicon, donde no existen CUDA graphs. Prefiere `--cuda-graph-backend-decode disabled` y `--cuda-graph-backend-prefill disabled` | [4.1](#s-forwardmode-and-cuda-graphs) |
| `--speculative-algorithm` | `None` | `None` | la latencia de decode a baja concurrencia importa más | [4.4](#s-speculative-decoding) |
| `--enable-deterministic-inference` | `False` | `False` | necesitas la misma salida para la misma entrada en cualquier lote | [4.6](#s-deterministic-inference-and-logprobs) |

`--disable-cuda-graph` todavía funciona en 0.5.22, y los flags por fase `--cuda-graph-backend-decode` y `--cuda-graph-backend-prefill` lo reemplazan.

## Paralelismo y operaciones

| Flag | Valor por defecto en el código | En nuestro Mac | Cámbialo cuando | Sección |
|---|---|---|---|---|
| `--tp-size` | 1 | 1 | una GPU no puede contener los pesos | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| `--dp-size` | 1 | 1 | una copia del modelo está saturada y tienes GPUs para otra | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| `--attn-dp-size` | 1 | 1 | sirves un modelo MLA como DeepSeek en muchas GPUs | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| `--ep-size` | 1 | 1 | sirves un modelo MoE grande | [6.2](#s-moe-serving-deepep-and-eplb) |
| `--enable-metrics` | `False` | `True`, fijado por el kit | siempre en producción | [5.2](#s-the-metrics-endpoint) |
| `--watchdog-timeout` | 300 s | 300 s | un solo forward pass puede tomar más de cinco minutos | [7.1](#s-operating-sglang) |

Sources: python/sglang/srt/arg_groups/fields/schedule.py, memory.py, exec_.py, model.py, parallel.py, spec.py, serving.py, observability.py, device.py at v0.5.22; capture/out/serve-help.txt, server-default.log, server-small-pool.log.