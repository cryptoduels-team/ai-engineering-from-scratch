# --attention-backend

> SGLang tiene muchos kernels de atención porque ninguno gana en toda GPU y todo modelo, y su elección por defecto registra regresiones que alguien ya pagó.

En enero de 2026 un usuario actualizó FlashInfer y sirvió Qwen3-235B en GPUs H20. La latencia inter-token mediana fue de 39.44 ms a 283.52 ms, siete veces más lenta, y nada más del setup había cambiado. El kernel FA3 dio 56.73 ms en el mismo run. Ese reporte es el issue #17411, y el código que elige tu backend de atención en v0.5.22 todavía lo cita.

Al terminar esta sección puedes nombrar el backend que SGLang elige para tu GPU y tu modelo, y explicar por qué. También puedes dividir prefill y decode entre dos backends y decidir cuándo anular el valor por defecto.

## Qué es un backend de atención

**Backend de atención:** la clase que calcula la atención sobre la caché KV por páginas para un lote. Cada backend implementa la misma interfaz. Construye metadata por lote, como tablas de páginas y buffers de índices. Prepara el estado para la captura y el replay de CUDA graphs. Corre `forward_extend` para prefill y `forward_decode` para decode.

El código del modelo nunca llama a un kernel por nombre. Cada capa de atención llama al backend que el model runner instaló al arrancar. Así que un solo flag cambia el kernel de cada capa de cada modelo.

En v0.5.22 el flag acepta 25 nombres. Dos son alias (`nsa` por `dsa`, y `compressed` por `dsv4`), así que hay 23 backends.

| Backend | Para qué sirve |
|---|---|
| `flashinfer` | MHA y MLA por páginas. Soporta speculative topk arriba de 1 y tamaños de página arriba de 1. El valor por defecto general. |
| `fa3` | FlashAttention 3 para Hopper. El valor por defecto de Hopper. |
| `fa4` | FlashAttention 4, para Blackwell. Se elige cuando un modelo tiene anchos de cabeza K y V distintos. |
| `trtllm_mha`, `trtllm_mla` | Kernels de TensorRT-LLM a través de FlashInfer, para Blackwell SM100 y SM103. |
| `flashmla`, `cutedsl_mla`, `tokenspeed_mla` | Kernels de decode para modelos MLA como DeepSeek. |
| `dsa`, `dsv4`, `qsa`, `minicpm_*` | Atención dispersa para una familia de modelos cada uno. |
| `triton` | Kernels de Triton portátiles. El valor por defecto cuando FlashInfer no puede correr el modelo. |
| `torch_native`, `flex_attention` | Caminos de referencia de PyTorch. `torch_native` es el valor por defecto en Apple MPS y CPUs ARM64. |
| `aiter`, `wave` | Kernels de AMD ROCm. `aiter` es el valor por defecto en AMD para MHA. |
| `intel_amx`, `intel_xpu`, `ascend`, `hpc_ops` | CPUs x86 con AMX, GPUs Intel, NPUs de Huawei, y kernels de Tencent para SM90. |
| `llada2_cfg_flashinfer` | Una variante de modelo de lenguaje de difusión. |

## La solución obvia, y por qué falla

La solución obvia es leer un benchmark, encontrar el kernel más rápido, y pasarlo en cada servidor. Eso falla porque cada backend tiene límites que un benchmark no muestra.

`trtllm_mha` rechaza speculative decoding con topk arriba de 1 y no corre en SM120. FlashInfer no puede correr modelos que usan attention sinks. `fa4` tiene un tamaño de página nativo de 128. Algunos backends aceptan cachés KV en FP8 y algunos no. Un kernel que gana en un modelo y una GPU puede negarse a arrancar en el siguiente.

## Cómo elige SGLang un valor por defecto

Cuando no pasas `--attention-backend`, el arranque llama una función que lee tu GPU, el tipo de atención del modelo, y tu configuración de speculative decoding.

```figure
id: fig-4-3
kind: decision
title: el backend de atención por defecto en v0.5.22
claim: SGLang elige el backend de atención a partir de la generación de GPU y el tipo de atención del modelo, y cada rama registra un límite medido.
caption: Lee de arriba abajo. Los modelos MHA siguen el camino izquierdo y los modelos MLA el derecho. Hopper significa CUDA 12.3 o posterior. De get_default_attn_backend en v0.5.22.
```

Para modelos MHA, como Llama y Qwen, el orden es este:

1. En Hopper con CUDA 12.3 o posterior, y sin speculative topk arriba de 1, el valor por defecto es `fa3`. El comentario del código cita el issue #17411.
2. En Blackwell SM100 o SM103, el valor por defecto es `trtllm_mha`, o `fa4` cuando los anchos de K y V difieren.
3. En AMD el valor por defecto es `aiter`, y en Apple MPS es `torch_native`.
4. En cualquier otro caso el valor por defecto es `flashinfer` cuando está instalado y el modelo no tiene attention sinks, si no `triton`.

Para modelos MLA, como DeepSeek V3, Hopper recibe `fa3` y Blackwell recibe `flashinfer`. AMD recibe `aiter` cuando cada rank tiene 16 o 128 cabezas KV. Una anulación del modelo mueve luego DeepSeek V3 en SM100 a `trtllm_mla`.

El docstring de la misma función dice que FA3 se evita cuando el tamaño de página está arriba de 1. El código no revisa el tamaño de página. Cuando un comentario y el código discrepan, lo que corre es el código.

## Dos backends en un servidor

Prefill y decode estresan cosas distintas. Prefill lee bloques largos de query, y decode lee una query contra una caché larga. `--prefill-attention-backend` y `--decode-attention-backend` fijan cada fase por separado. Cuando difieren, SGLang envuelve ambos en un backend híbrido que despacha por `ForwardMode`. Con speculative decoding, `--speculative-attention-mode` decide cuál de los dos corre el paso de verify. Su valor por defecto es `prefill`.

## La documentación y el código discrepan

La página de backend de atención en la documentación de v0.5.22 todavía lista Cutlass MLA y Dual Chunk FlashAttention. El PR #32114 eliminó ambos el 2026-09-10, y ninguno de los dos nombres es una elección válida en el tag. La misma página dice que Blackwell MHA usa `trtllm_mha`. El código elige `fa4` para modelos con anchos K y V asimétricos. En ambos casos gana el código, y este manual sigue al código.

## Qué medir

Lee el backend resuelto en el log de arranque antes de medir nada con benchmark. Luego cambia un flag, corre de nuevo el mismo benchmark a tu concurrencia real, y compara la latencia inter-token en p50 y p99. La atención es una parte de un paso de decode, así que un kernel más rápido puede mover los números end-to-end menos de lo que sugiere su propio benchmark.

En nuestra captura en el Mac, SGLang corrió a través del runtime MLX. Los argumentos del servidor resuelven a `torch_native`, pero MLX corre su propio camino de atención, así que ninguno de estos backends corrió ahí.

## Lo que medimos en una L4

Corrimos el barrido de carga de [la sección 5.1](#s-sglang-benchmark-serving) en una L4 con `Qwen/Qwen3-8B`, tres seeds por punto. El servidor por defecto resolvió su backend a `flashinfer` y corrió el 2026-10-16. El segundo servidor fijó `--attention-backend triton` y corrió el 2026-10-18. Ambos tenían el mismo pool de 24,094 tokens y reprodujeron decode graphs hasta 48 peticiones corriendo. Cada run tuvo una frecuencia de reloj SM mediana de 1,000 MHz o más.

```listing
title: el servidor Triton bajo carga
source: capture/gpu/out-l4/server-load-triton.log
lang: text
note: El pool al arrancar, y una línea de decode con 33 peticiones corriendo.
---
[2026-10-18 14:28:40] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 24094, K size: 1.65 GB, V size: 1.65 GB
[2026-10-18 16:11:42] Decode batch, #running-req: 33, #token: 20422, token usage: 0.85, cuda graph: True, gen throughput (token/s): 311.50, #queue-req: 0
```

| Concurrencia | Output tok/s, flashinfer / triton | Median TPOT, flashinfer / triton | Median TTFT, flashinfer / triton |
|---|---|---|---|
| 1 | 13.42 / 13.94 | 60.16 / 59.98 ms | 189 / 183 ms |
| 8 | 112.62 / 112.90 | 66.01 / 65.83 ms | 170 / 187 ms |
| 32 | 270.11 / 270.91 | 96.18 / 96.99 ms | 2,970 / 2,833 ms |
| 64 | 250.85 / 257.29 | 107.42 / 107.76 ms | 18,349 / 18,260 ms |

**Medimos** un empate en rendimiento y tiempo por token. El rendimiento estuvo dentro de 4 por ciento y el tiempo por token mediano dentro de 1 ms en cada concurrencia. La mediana del TTFT difirió hasta en 9 por ciento, en ambas direcciones, fuera de la dispersión de seeds con 2, 16, y 32 usuarios. Los dos servidores corrieron dos días separados. Nuestra lectura: en un modelo denso de 8B con contextos bajo 1,000 tokens, el kernel de atención es una parte pequeña de cada paso. Las lecturas de pesos fijan el ritmo.

## Nuestra posición

Deja `--attention-backend` sin fijar a menos que tengas un benchmark con tu propio tráfico. El valor por defecto codifica regresiones que otros usuarios encontraron, como #17411, y anulaciones de modelo, como DeepSeek V3 en SM100. El mismo issue también es la excepción: un usuario que mide puede ganarle a un valor por defecto que una actualización de biblioteca rompió. Mide, luego anula, y escribe la razón junto al flag.

Prefiere el backend que soporta cada feature que necesitas sobre el que gana un microbenchmark. Speculative decoding con topk arriba de 1 necesita `flashinfer`, `fa3`, o `triton` cuando el tamaño de página está arriba de 1.

## Incidentes

**Una actualización de biblioteca volvió a Hopper siete veces más lento.** Issue #17411 (2026-01-20): FlashInfer 0.6.1 degradó el kernel de atención de Hopper. La latencia inter-token mediana en H20 fue de 39.44 ms a 283.52 ms. SGLang hizo de `fa3` el valor por defecto de MHA en Hopper dos días después.

**El otro motor perdió sus graphs.** Un reporte de campo de Varad More {{field Varad More 2026-04}} midió Gemma 3 4B en una A10G a 149 tok/s en SGLang y 84 tok/s en vLLM. La causa estaba fuera de la velocidad de atención. vLLM corrió ese modelo con `--enforce-eager`, sin CUDA graphs, por su atención de ventana deslizante entrelazada. Una comparación de backends solo es justa cuando ambos servidores reproduces graphs.

```takeaways
- Lee el backend de atención resuelto en el log de arranque antes de cada benchmark.
- Deja --attention-backend sin fijar hasta que un benchmark con tu tráfico muestre una elección mejor.
- Revisa los límites de features, como speculative topk y tamaño de página, antes de elegir un backend.
- Fija las versiones de tu biblioteca de kernels y corre de nuevo las pruebas de latencia después de cada actualización.
```

Sources: python/sglang/srt/arg_groups/model_override_base.py (get_default_attn_backend), arg_groups/choices.py (ATTENTION_BACKEND_CHOICES), layers/attention/base_attn_backend.py, layers/attention/attention_registry.py, model_executor/model_runner_components/attention_backend_setup.py, arg_groups/fields/spec.py, and docs/docs/advanced_features/attention_backend.mdx at v0.5.22; PR #32114; issue #17411; field report by Varad More (2026-04-22); capture/gpu/out-l4/server-load-triton.log, capture/gpu/summary/l4.json (load.default, load.triton).