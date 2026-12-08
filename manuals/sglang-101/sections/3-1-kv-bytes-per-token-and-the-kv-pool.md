# La caché KV y los bytes por token

> SGLang guarda cada token de cada petición en marcha en un pool de ranuras de tamaño fijo, así que los bytes por token de un modelo deciden cuántos usuarios puede servir una GPU.

Alquilas una GPU con 80 GB de memoria para un modelo de 8 mil millones de parámetros. Los pesos ocupan unos 16 GB, así que la mayoría espera lugar para una gran cantidad de usuarios. Luego el servidor pone peticiones en cola con unas pocas docenas de conversaciones concurrentes, y la GPU aún muestra cómputo libre. Los pesos no llenaron la memoria. Las claves y los valores de cada token sí.

Al terminar esta sección puedes computar el costo KV de un modelo desde su config. También puedes encontrar el mismo número en el log de arranque y explicar por qué SGLang cuenta capacidad en tokens.

## Por qué existe la caché

**Caché KV:** las claves y los valores guardados de cada token anterior, para cada capa, conservados para que decode no los vuelva a computar. Un paso de decode produce un token nuevo. Ese token atiende a las claves y los valores de todos los tokens anteriores. Sin la caché, cada token nuevo repetiría todo el prefill de la conversación.

Así que la caché crece con dos cosas: la longitud de cada conversación y la cantidad de conversaciones que corren al mismo tiempo. Después de los pesos, es lo que más memoria consume en un motor de serving. Cada decisión de scheduling en [la parte 2](#p-2) es una decisión sobre esta memoria.

## La fórmula, y nuestro primer número medido

Para un modelo con atención multi-cabeza ordinaria o grouped-query, un token cuesta esta cantidad de bytes:

`2 × layers × KV heads × head dim × bytes per value`

El 2 cuenta la clave y el valor. **Grouped-query attention:** varias cabezas de query comparten una cabeza de clave y valor, y por eso los modelos modernos tienen muchas menos cabezas KV que cabezas de atención. SGLang computa este número cuando arranca {{code}}. En nuestro Mac, el backend MLX lo imprimió en las primeras líneas del log.

```listing
title: la caché KV, dimensionada al arrancar
source: capture/out/server-default.log
lang: text
note: Dos líneas del log de arranque con la configuración por defecto del kit.
---
[2026-10-16 13:58:03] Auto-sized attention KV pool: sys_available=48.49 GB, mlx_limit=51.8 GB, mlx_used=0.31 GB, kv_budget=19.39 GB, bytes_per_slot=114688, pool_size=181574
…
[2026-10-16 13:58:08] MlxAttentionKVPool: 181575 slots x 28 layers x 8 heads x 128 dim, dtype=mlx.core.bfloat16, ~19859.8 MB
```

Medimos `bytes_per_slot=114688` para Qwen3-0.6B. La segunda línea da cada término: 28 capas, 8 cabezas KV, una dimensión de cabeza de 128, y bfloat16, que son 2 bytes. Así que el costo es 2 × 28 × 8 × 128 × 2, que es 114,688 bytes, o 112 KiB por token. La fórmula y el log coinciden al byte.

La misma aritmética con configs públicos de modelos da estos costos:

| Modelo | Atención | Bytes por token, bf16 | Por GPU |
|---|---|---|---|
| Qwen3-0.6B (nuestra captura) | GQA, 28 capas, 8 cabezas KV | 112 KiB | 112 KiB en una GPU |
| Llama-3.1-8B | GQA, 32 capas, 8 cabezas KV | 128 KiB | 128 KiB en una GPU |
| Llama-3.1-70B | GQA, 80 capas, 8 cabezas KV | 320 KiB | 40 KiB con paralelismo tensorial de 8 |
| DeepSeek-V3 | MLA, 61 capas, latente 512 más 64 | 68.6 KiB | 68.6 KiB en cada GPU |

Dos resultados sorprenden a la mayoría. Un modelo 0.6B cuesta casi lo mismo por token que un modelo 8B. El número de capas y las cabezas KV deciden el costo, y el número de parámetros no. Una conversación de 100,000 tokens en Llama-3.1-8B guarda 12.2 GiB de KV, cerca del tamaño de los pesos.

**Multi-head latent attention (MLA):** la atención de DeepSeek, que guarda un latente comprimido por token en lugar de claves y valores separados por cabeza. MLA es pequeño por token, pero cada rank de paralelismo tensorial guarda el latente completo {{code}}. Agrega GPUs con paralelismo tensorial y no agregas tokens. [La sección 6.1](#s-tp-size-dp-size-and-attn-dp-size) muestra cómo la atención en paralelo de datos responde a ese problema.

```figure
id: fig-3-1
kind: structure
title: lo que cuesta un token en Qwen3-0.6B
claim: Un token de Qwen3-0.6B cuesta 114,688 bytes, el producto de cinco números de la config del modelo.
caption: Lee de izquierda a derecha. Cada caja es un factor del valor bytes_per_slot del log de arranque. De capture/out/server-default.log.
```

## Dos tablas, un pool

SGLang mantiene la caché KV en un pool de ranuras de tamaño fijo, una ranura por token. Dos tablas se ubican delante de él, y responden preguntas distintas {{code}}.

**ReqToTokenPool:** una tabla con una fila por petición en marcha y una columna por posición de token. Cada celda guarda el índice de una ranura en el pool KV. La fila 0 es padding, para que las entradas de lote con padding escriban en un lugar inofensivo.

**TokenToKVPoolAllocator:** la lista libre de ranuras KV. Entrega índices de ranuras cuando una petición necesita espacio y los recupera cuando la petición termina. La ranura 0 está reservada por la misma razón de padding. Por eso nuestro log muestra un buffer de 181,575 ranuras para un pool de 181,574.

El pool físico guarda los tensores. Los kernels de atención leen las claves y los valores a través de la fila de la petición en `ReqToTokenPool`. Este diseño tiene un efecto grande. Dos peticiones que comparten un prefijo pueden apuntar sus filas a las mismas ranuras, así que los tokens compartidos existen una sola vez en memoria. [La sección 3.3](#s-radixcache) muestra el radix tree que encuentra esas ranuras compartidas.

```figure
id: fig-3-1b
kind: structure
title: las filas de petición apuntan a un pool de ranuras
claim: Dos peticiones que comparten un system prompt apuntan sus primeras filas a las mismas ranuras KV, así que el prefijo existe una sola vez en memoria.
caption: Lee de arriba abajo. Cada fila es una entrada de ReqToTokenPool, y la tira de abajo es el pool KV. Mecanismo del código v0.5.22, tamaños ilustrativos.
```

## El pool es la caché

SGLang no tiene un ajuste separado para el tamaño de la caché. El paper de SGLang convierte esto en una decisión de diseño: los tokens en caché y las peticiones en marcha usan un único pool de memoria {{paper}}. Un prefijo en caché es KV que ninguna petición en marcha bloquea ahora mismo. Cuando una petición nueva necesita espacio, SGLang desaloja prefijos que ninguna petición bloquea, del mismo pool.

Por eso el log de arranque reporta un número, `max_total_num_tokens`, y no dos. En nuestro Mac con `--mem-fraction-static 0.4`, ese número fue 181,574 tokens. El modelo permite un contexto de 40,960 tokens. Así que el pool contiene cuatro conversaciones de longitud completa, o unas 180 conversaciones de 1,000 tokens cada una. Las peticiones en marcha y los prefijos en caché compiten por esas mismas ranuras.

## Nuestra posición: cuenta tokens, no gigabytes

Dimensiona un despliegue desde `max_total_num_tokens`, no desde la memoria libre. Multiplica la longitud de contexto típica por la concurrencia que necesitas, y compara el producto con ese número. Si el producto es mayor, el scheduler retrae o pone en cola peticiones, y [la sección 2.3](#s-admission-and-retraction) muestra lo que eso cuesta.

Las dos palancas que cambian el número son la fracción de memoria en [la sección 3.2](#s-mem-fraction-static-and-startup-sizing) y el tipo de dato KV. `--kv-cache-dtype` vale `auto` por defecto, que mantiene el tipo de dato del modelo a menos que el checkpoint pida FP8 {{code}}. FP8 reduce a la mitad los bytes por token.

Un reporte de campo muestra el tamaño de esa palanca. Cloudflare reportó que la caché KV en FP8 elevó el contexto guardado en memoria para Kimi K2.6 de unas 686,000 a unas 1.37 millones de tokens {{field Cloudflare 2026-08}}. El mismo reporte midió unos pocos puntos porcentuales menos de rendimiento por petición a baja concurrencia. A concurrencia 64, la configuración BF16 se quedó sin memoria, y la configuración FP8 alcanzó 2,192 tokens por segundo. En ese reporte, la caché KV en FP8 cambió un poco de velocidad por token por el doble de usuarios.

Nuestros propios runs en FP8 cambiaron los pesos y la caché KV juntos, y fueron más rápidos por usuario. En el L4 dieron 24.5 contra 13.4 tokens por segundo con 1 usuario, como muestra [la sección 4.3](#s-quantization). Lee el [post de Cloudflare](https://blog.cloudflare.com/smaller-faster-safer-models/) para sus comprobaciones de precisión antes de copiar el cambio.

La máquina de [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?users=64) dibuja el pool KV como celdas en los seis paquetes GDDR6 de una L4. Este enlace abre el run en BF16 con 64 usuarios: el pool de 24,094 tokens contiene 37 peticiones de 640 tokens, y las otras 27 esperan. Cambia los pesos y la caché KV a FP8 para ver el pool crecer a 142,369 tokens.

## Qué medir

- Lee `bytes_per_slot` o computa el valor, y comprueba que los dos coincidan.
- Lee `max_total_num_tokens` en el log de arranque, y divídelo por tu longitud de contexto típica.
- Observa `token usage` en el log del scheduler. Es la fracción del pool que retienen las peticiones en marcha y los prefijos en caché.

La lección sobre [inference optimization](phases/10-llms-from-scratch/12-inference-optimization) construye una caché KV desde cero, si quieres el mecanismo debajo de SGLang.

```takeaways
- Computa los bytes por token desde las capas, las cabezas KV, la dimensión de cabeza, y el tipo de dato.
- Comprueba el número computado contra bytes_per_slot en el log de arranque.
- Planea capacidad en tokens con max_total_num_tokens, no en gigabytes.
- Espera caché KV en cada rank de paralelismo tensorial, así que más ranks no agregan tokens.
- Prueba la caché KV en FP8 antes de comprar más GPUs, y comprueba la precisión en tus datos.
```

Sources: python/sglang/srt/model_executor/pool_configurator.py (_compute_cell_size, calculate_pool_sizes), python/sglang/srt/mem_cache/memory_pool.py (ReqToTokenPool), python/sglang/srt/mem_cache/allocator/token.py (TokenToKVPoolAllocator), python/sglang/srt/hardware_backend/mlx/model_runner.py (_compute_pool_size), python/sglang/srt/arg_groups/fields/model.py (kv_cache_dtype) at v0.5.22, capture/out/server-default.log, the SGLang paper (arXiv 2312.07104), the Cloudflare report of 2026-08-03, capture/gpu/out-l4/server-load-default.log and capture/gpu/out-l4/server-load-fp8.log for the L4 pools.
