# Cuenta la memoria antes de elegir una GPU

> La caché KV, no los pesos, decide cuántos usuarios caben, y puedes contarla desde cuatro números de la config del modelo.

Elegiste una GPU y el servidor aguanta menos usuarios de los que planeabas. Al terminar esta sección puedes calcular el pool KV y cuántos usuarios caben para un modelo y una longitud de contexto dados.

**Nuestro resultado:** en nuestra L4 con Qwen3-8B, el pool de 24,096 tokens cupo 37 usuarios con 640 tokens cada uno, aunque la línea de arranque imprimió 2.94.

## Cuenta los bytes de un token

Cada token de una petición activa guarda sus claves y sus valores en memoria de GPU hasta que la petición termina. Cuatro números de la config del modelo dan el tamaño:

```text
KV bytes per token = layers x KV heads x head size x 2 x bytes per value
```

El factor 2 cuenta la clave y el valor. Lee los tres primeros números de `config.json` como `num_hidden_layers`, `num_key_value_heads`, y `head_dim`. En BF16, un valor toma 2 bytes. Con una caché KV FP8, toma 1 byte.

| Modelo | Capas | KV heads | Tamaño de head | KV por token en BF16 |
|---|---|---|---|---|
| `Qwen/Qwen3-8B` | 36 | 8 | 128 | 144 KiB |
| `Qwen/Qwen3-30B-A3B-Instruct-2507` | 48 | 4 | 128 | 96 KiB |

El modelo mixture-of-experts tiene casi cuatro veces los pesos del modelo denso, pero guarda menos bytes por cada token. Los KV heads deciden este número, no el número de parámetros.

```figure
id: fig-2-1
kind: structure
title: los bytes de un token
claim: Qwen3-8B guarda 144 KiB de caché KV por cada token, y Qwen3-30B-A3B guarda 96 KiB, porque tiene menos KV heads.
caption: Multiplica los cinco números de cada fila. El último factor son dos bytes en BF16. De las configs de modelo del Hugging Face Hub.
```

## Convierte bytes en usuarios

vLLM entrega a la caché KV lo que sobra después de los pesos y del profile de arranque. Divide esa memoria entre los bytes por token para obtener el pool en tokens. Luego divide el pool entre el contexto que ocupa cada usuario:

```text
users that fit = KV pool in tokens / (prompt tokens + output tokens per user)
```

Una petición que necesita más bloques de los libres espera en la cola. Si una petición activa necesita un bloque nuevo y no hay ninguno libre, vLLM la detiene y la vuelve a calcular más tarde.

## Contrasta el conteo con el log de arranque

Lee dos líneas tras cada arranque. En nuestro DGX Spark, con `Qwen/Qwen3-30B-A3B-Instruct-2507` y `--gpu-memory-utilization 0.75`, el log decía:

```listing
title: las líneas de memoria de un arranque en GB10
source: capture/gpu/out-gb10/server-load-vllm.log
lang: text
note: Los pesos tomaron 56.93 GiB, y quedaron 31.32 GiB para la caché KV.
---
(EngineCore pid=143) INFO 10-21 10:58:45 [model_runner.py:407] Model loading took 56.93 GiB memory and 330.542793 seconds
(EngineCore pid=143) INFO 10-21 10:59:46 [gpu_worker.py:692] Available KV cache memory: 31.32 GiB
```

A 96 KiB por token, 31.32 GiB contienen unos 342,000 tokens.

**Pool fijo:** en nuestras barridas fijamos el tamaño del pool a mano con `--num-gpu-blocks-override`, que fija el número de bloques de 16 tokens. Le dimos a vLLM el mismo pool que al servidor SGLang en la misma máquina, para que los dos engines tuvieran el mismo espacio. En el DGX Spark el pool eran 234,960 tokens, y en la L4 eran 24,096 tokens. Tu servidor dimensiona el pool desde la memoria libre, así que usa el número completo.

La línea siguiente da el pool en tokens y los usuarios que caben a la longitud de contexto completa:

```listing
title: la línea del pool del run de comparación en la L4
source: capture/gpu/out-l4/server-h2h-vllm.log
lang: text
note: 24,096 tokens a 144 KiB cada uno son 3.31 GiB de caché KV.
---
INFO 10-17 20:13:17 [kv_cache_utils.py:2464] GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x
```

El número de `Maximum concurrency` asume que cada usuario llena el `--max-model-len` completo. Los usuarios reales ocupan menos, así que caben más. Con 512 tokens de prompt y 128 tokens de salida, el pool de 24,096 tokens contiene 37 usuarios a su longitud completa. Durante nuestra barrida de carga, el log mostró 40 peticiones activas con la caché llena al 99.5 por ciento, porque los usuarios que van al inicio de su respuesta ocupan menos tokens.

```figure
id: fig-2-1b
kind: comparison
title: el pool decide a los usuarios
claim: El mismo pool de 24,096 tokens contiene 2.94 usuarios a la longitud de contexto completa, pero 37 usuarios que ocupan 640 tokens cada uno.
caption: Cada bloque azul es un usuario. La parte punteada es pool que ningún usuario de longitud completa llena. De capture/gpu/out-l4/server-h2h-vllm.log.
```

## Decide what to change

If the count is too small for your traffic, you have four choices. They are in order of cost:

1. Lower `--max-model-len` to the longest context that your users send. The pool stays the same size, and one long request can no longer take all of it.
2. Use an FP8 KV cache. It halves the bytes per token. [The FP8 KV page](#s-fit-more-users-with-an-fp8-kv-cache) shows the cost.
3. Use FP8 weights. They free memory for the cache. [The FP8 weights page](#s-fit-a-bigger-model-with-fp8-weights) shows when this pays.
4. Use a GPU with more memory, or split the model across GPUs. [The parallelism page](#s-choose-tensor-pipeline-or-data-parallelism) covers this.

```takeaways
- Cuenta los bytes KV por token desde cuatro números de la config antes de comprar o rentar una GPU.
- Divide el pool KV entre el contexto por usuario, no entre la longitud máxima del modelo.
- Compara tu conteo con las líneas de memoria y del pool tras cada arranque.
```

Sources: vLLM documentation at v0.31.0 (docs/configuration/optimization.md, docs/design/prefix_caching.md), the model configs of Qwen/Qwen3-8B and Qwen/Qwen3-30B-A3B-Instruct-2507, capture/gpu/out-gb10/server-load-vllm.log, capture/gpu/out-l4/server-h2h-vllm.log, capture/gpu/summary/l4.json, capture/gpu/summary/gb10.json.
