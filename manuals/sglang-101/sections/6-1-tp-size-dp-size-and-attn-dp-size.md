# --tp-size, --dp-size, y --attn-dp-size

> El paralelismo tensorial hace que quepa un modelo, el de datos agrega capacidad, y el data parallelism de atención elimina las copias de KV que el TP crea.

Tienes ocho GPUs y un modelo grande. El primer comando que la mayoría escribe es `--tp-size 8`, y el modelo carga. Luego un compañero pregunta por qué el servidor contiene tan pocos tokens de caché KV para un modelo DeepSeek en 640 GB de memoria. La respuesta está en cómo SGLang divide un modelo entre GPUs, y en un flag cuyo significado cambió en v0.5.22.

Al terminar esta sección puedes elegir `--tp-size`, `--dp-size`, y `--attn-dp-size` para un modelo y un conteo de GPUs. También puedes decir qué GPUs comparten qué trabajo, y leer una receta vieja que usa `--enable-dp-attention`.

## Un mundo, muchas maneras de dividirlo

**Mundo del modelo:** el conjunto de GPUs que junto contiene una copia del modelo. SGLang lo construye desde dos números solamente. El código lanza un error cuando el tamaño del mundo no es `tp_size` veces `pp_size` {{code}}.

**Paralelismo tensorial (TP):** las matrices de pesos de cada capa se cortan en `--tp-size` porciones, una por GPU. Cada capa termina entonces con una operación colectiva que une las porciones. **Paralelismo de pipeline (PP):** capas completas van a GPUs distintas en orden, y `--pp-size` fija el número de etapas.

Todo lo demás divide ese mismo mundo. El data parallelism de atención, el expert parallelism, y el context parallelism no agregan GPUs. Reagrupan las GPUs del grupo TP de manera distinta para capas distintas.

Mantén un modelo mental, y cada flag posterior se lee con claridad. El tamaño TP es el número de GPUs en una copia del modelo. Los otros anchos son maneras de cortar ese conjunto.

```figure
id: fig-6-1
kind: layers
title: un grupo TP de ocho GPUs, dividido de tres maneras
claim: Con --tp-size 8, --attn-dp-size 4, y --ep-size 8, las mismas ocho GPUs forman un grupo TP, cuatro grupos de atención, y un grupo de expertos.
caption: Lee cada fila como un tipo de capa. Cada cuadrado es una GPU. Los grupos de atención son rangos contiguos de rank, y un grupo de expertos igual al grupo TP lo reusa. Del código de construcción de grupos en v0.5.22.
```

El valor por defecto de cada uno de estos flags es 1 {{code}}. Así que un `sglang serve` simple usa una GPU, un scheduler, y una copia del modelo.

## Dos significados de "data parallel"

**Paralelismo de datos (DP):** varias copias completas del modelo, cada una con sus propias peticiones y su propia caché KV. `--dp-size 2` con `--tp-size 4` usa ocho GPUs como dos mundos de cuatro. Un proceso controlador de data parallel le entrega cada petición nueva a una de las copias {{code}}. Su método por defecto, `auto`, resuelve a `round_robin` fuera de la disagregación prefill-decode.

```figure
id: fig-6-1b
kind: tree
title: dos copias de data parallel detrás de un controlador
claim: El round robin alterna peticiones entre dos mundos que no comparten caché KV, así que un prefijo repetido puede fallar en el otro mundo.
caption: Lee de arriba abajo. El controlador es el método round_robin por defecto. Cada mundo es un grupo TP de cuatro GPUs con su propia caché. Del código del controlador de data parallel y el hook de serving en v0.5.22.
```

**Data parallelism de atención:** dentro de un grupo TP, las capas de atención corren data parallel. Las feed-forward o de expertos siguen divididas entre todas las GPUs. Cada grupo de atención tiene su propio scheduler, sus propias peticiones, y su propia caché KV. `--attn-dp-size 4` con `--tp-size 8` da cuatro grupos de atención de dos GPUs cada uno.

Antes de v0.5.22, un flag carryaba ambos significados. `--dp-size` contaba copias del modelo, salvo que `--enable-dp-attention` estuviera también fijado, cuando contaba grupos de atención. El pull request [#41818](https://github.com/sgl-project/sglang/pull/41818) dio la razón del cambio en una frase: "`--dp-size` means two different things... Every reader has to look at both flags to know which meaning it has." Se hizo merge el 2026-09-30.

El código en v0.5.22 hace tres cosas con la ortografía vieja {{code}}:

| Pasas | SGLang hace |
|---|---|
| `--dp-size 8 --enable-dp-attention` | lo reescribe a `--attn-dp-size 8 --dp-size 1` e imprime una advertencia de depreciación |
| `--attn-dp-size 8` | la ortografía nueva, el mismo layout |
| `--dp-size 2 --attn-dp-size 4` | lanza un error: las réplicas combinadas con data parallelism de atención no están soportadas |

La advertencia nombra el flag nuevo, y un comentario en el código dice quitar el flag viejo después de 2026-12-31 {{code}}. Muchas recetas de DeepSeek en la web aun usan la ortografía vieja. Funcionan hoy y dejan de funcionar en un lanzamiento posterior.

## Por qué la atención tiene su propio modo de data parallel

Los modelos DeepSeek usan atención latente multi-cabeza (MLA). MLA guarda un vector latente comprimido por token y capa, que es una "cabeza" KV. [La sección 3.1](#s-kv-bytes-per-token-and-the-kv-pool) desarrolla su tamaño. El paralelismo tensorial no puede dividir una cabeza entre GPUs, así que con `--tp-size 8` cada GPU guarda la caché latente completa para cada token. Ocho GPUs contienen entonces ocho copias de la misma caché KV.

El equipo de SGLang dio esta razón cuando agregó el modo en v0.4 {{team 2024-12}}. Con data parallelism de atención, cada grupo de atención conserva solo sus propias peticiones. La capacidad KV del servidor crece con el número de grupos. El equipo reportó hasta 1.9 veces más rendimiento de decode para modelos DeepSeek, que es su afirmación.

Para un modelo denso con atención de consulta agrupada (GQA), la razón no se sostiene. GQA tiene varias cabezas KV, así que el paralelismo tensorial ya divide la caché sin copias.

## Lo que cambia para ti con el data parallelism de atención

Encender el data parallelism de atención cambia otros dos ajustes sin un flag propio {{code}}:

- `chunked_prefill_size` se divide por `--attn-dp-size`. Un tamaño de chunk que ajustaste en una GPU se vuelve más pequeño por grupo de atención. El log del servidor imprime el valor viejo y el nuevo.
- `schedule_conservativeness` se multiplica por 0.3. El scheduler entonces admite peticiones nuevas con una reserva menor para tokens futuros. [La sección 2.3](#s-admission-and-retraction) explica esa reserva.

El primer cambio es el que sorprende a la gente. Un equipo que midió TTFT con `--chunked-prefill-size 8192` y luego agregó `--attn-dp-size 8` ahora corre chunks de 1024 tokens. Los prompts largos toman más pasos del scheduler para su prefill.

## Nuestra posición

Usa el paralelismo tensorial para que quepa el modelo, y nada más. Agrega capacidad con copias de data parallel, dentro de un servidor con `--dp-size` o como servidores separados tras el gateway en [la sección 6.4](#s-sgl-model-gateway). Dale a cada copia casi el mismo pool. Nuestro único par tenía pools desiguales, y perdió en cada carga. Usa `--attn-dp-size` igual a `--tp-size` para modelos mixture-of-experts MLA como DeepSeek y Kimi, y déjalo en 1 para modelos densos GQA.

Un reporte de campo apoya el orden. Un equipo estudiantil ajustó DeepSeek-R1 para una competencia en nodos H100 y H200 {{field Lowndes 2025-11}}. Un `--tp 16` simple dio unos 5.9k tokens por segundo offline. Su mejor layout, TP4 con DP4, PP2, y data parallelism de atención en un nodo H200, dio 17,417 tokens por segundo. Usa sus números como un punto de datos, porque el [write-up](https://luca.lowndes.net/blog/sglang-optimisations) explica `--mem-fraction-static` incorrectamente.

Ant Group hizo el mismo tipo de elección en producción. Sus ejecuciones de decode de DeepSeek-R1 corren en dos nodos con 16 grupos de atención y expert parallelism de 16 {{field Ant-Group 2025-09}}.

## Varios nodos

Un mundo de modelo puede abarcar máquinas. Tres flags lo describen {{code}}:

| Flag | Por defecto | Significado |
|---|---|---|
| `--nnodes` | 1 | el número de máquinas en un mundo |
| `--node-rank` | 0 | la posición de esta máquina, desde 0 |
| `--dist-init-addr` | ninguno | el `host:port` donde todos los ranks se encuentran para construir sus grupos |

Solo el nodo 0 corre el tokenizador y la API HTTP. Los otros nodos corren sus procesos de scheduler, un pequeño servidor de salud, y nada más {{code}}. Apunta tu balanceador de carga al nodo 0. También mantén los ranks adyacentes en la misma máquina, porque los grupos TP son rangos contiguos de rank. Sus colectivos necesitan los enlaces rápidos dentro de una caja.

Un incidente real muestra cómo un detalle de red puede detener todo esto. Un usuario corrió data parallelism de atención entre nodos con una dirección IPv6 en `--dist-init-addr` ([issue #19953](https://github.com/sgl-project/sglang/issues/19953)). El servidor se colgó en su primer mensaje a los schedulers, y nunca se sirvió ninguna petición. La causa fue un socket ZeroMQ que el controlador enlazó sin IPv6 encendido. Se propuso un arreglo en el hilo. No pudimos confirmar que se hiciera merge.

## Qué medir

Antes de agregar GPUs, mide una copia con el benchmark de [la sección 5.1](#s-sglang-benchmark-serving). Vigila `sglang:num_queue_reqs` y `sglang:token_usage` desde [la sección 5.2](#s-the-metrics-endpoint). Una cola que crece mientras el uso de tokens se mantiene bajo apunta a límites de cómputo, y más copias ayudan. Un uso de tokens cerca de 1.0 apunta a límites de memoria KV, y una caché más pequeña por token ayuda primero.

Para el data parallelism de atención, vigila `sglang:dp_attention_token_imbalance_ratio`. Reporta los tokens del grupo más ocupado sobre el promedio, y 1.0 significa balanceado. Nuestra captura de `/metrics` lo lista aun en una sola Mac, así que tus dashboards pueden incluirlo antes de necesitarlo.

## Lo que pasó en dos L4

Teníamos dos tarjetas NVIDIA L4 en una máquina, y la segunda tarjeta también corría dos pods pequeños para otro equipo. Cada pod contenía 1,746 MiB. Arrancamos `Qwen/Qwen3-8B` con `--tp-size 2`, y el servidor se detuvo dos segundos después de que arrancó NCCL.

```listing
title: el paralelismo tensorial rechaza un par con carga desigual
source: capture/gpu/incidents/l4-tp-unbalanced-memory.txt
lang: text
note: La excepción del scheduler desde el log del servidor, con las otras líneas recortadas.
---
RuntimeError: The memory capacity is unbalanced. Some GPUs may be occupied by other processes. pre_model_load_memory=18.28375244140625, local_gpu_memory=21.70391845703125, local_gpu_memory * 0.9=19.533526611328124
```

Antes de cargar los pesos, cada rank mide su memoria libre, y el grupo conserva el valor más pequeño. Si ese valor es menor al 90 por ciento de la memoria libre local, el servidor se detiene {{code}}. La segunda tarjeta tenía 18.28 GB libres contra los 19.53 GB que exigía la comprobación. Ninguna flag apaga la comprobación en v0.5.22.

La comprobación tiene razón al detenerse. Cada rank de un grupo TP guarda la misma porción de pesos y el mismo pool. La tarjeta más pequeña fija el tamaño para todas. En una máquina compartida, dale a un grupo TP GPUs enteras. `--dp-size 2` no tiene esta comprobación, porque cada copia dimensiona su propio pool, así que arrancó en el mismo par.

## El data parallelism en el mismo par perdió

Esperábamos que dos copias sirvieran cerca del doble que una. Sirvieron menos que una. Corrimos el barrido de lazo cerrado de [la sección 4.3](#s-quantization) con tres seeds por punto. Cada petición tenía 512 tokens de entrada y 128 de salida. La primera ejecución usó una L4, y el segundo usó `--dp-size 2` en ambas.

```listing
title: dos copias, dos pools muy distintos
source: capture/gpu/out-l4/server-dp2.log
lang: text
note: Líneas de arranque, y cuatro líneas de decode registradas con 64 peticiones corriendo el 2026-10-17 a las 07:26. Los timestamps están recortados.
---
… DP0] Load weight end. elapsed=3.61 s, type=Qwen3ForCausalLM, avail mem=6.59 GB, mem usage=15.28 GB.
… DP1] Load weight end. elapsed=3.73 s, type=Qwen3ForCausalLM, avail mem=3.17 GB, mem usage=15.28 GB.
… DP0] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 24094, K size: 1.65 GB, V size: 1.65 GB
… DP1] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 2925, K size: 0.20 GB, V size: 0.20 GB
… DP1] Decode batch, #running-req: 4, #token: 2385, token usage: 0.82, cuda graph: True, gen throughput (token/s): 25.48, #queue-req: 59
… DP0] Decode batch, #running-req: 1, #token: 590, token usage: 0.02, cuda graph: True, gen throughput (token/s): 9.67, #queue-req: 0
… DP1] Decode batch, #running-req: 4, #token: 2545, token usage: 0.87, cuda graph: True, gen throughput (token/s): 25.79, #queue-req: 59
… DP0] Decode batch, #running-req: 3, #token: 1665, token usage: 0.07, cuda graph: True, gen throughput (token/s): 9.49, #queue-req: 0
```

La segunda tarjeta tenía 3.17 GB libres tras los pesos, contra 6.59 GB en la primera, porque ambos pods retenían el resto. **Medimos** un pool de 2,925 tokens en esa copia, un octavo del primero. Cuatro peticiones de 640 tokens lo llenan.

El controlador aun enviaba cada segunda petición a esa copia, porque `round_robin` no mira pools ni colas. El benchmark mantiene 64 peticiones abiertas a la vez. Con concurrencia 64, 63 de ellas estaban en la copia pequeña, 4 corriendo y 59 esperando. La copia grande tenía de una a tres peticiones y usaba del 2 al 7 por ciento de su pool. El client no podía enviarle más trabajo hasta que la copia pequeña devolviera una ranura.

```figure
id: fig-6-1c
kind: chart
title: Dos copias del modelo sirvieron menos que una
claim: Una L4 alcanzó 270 tokens por segundo, y el par compartido con --dp-size 2 alcanzó 64 y cayó a 42 a medida que caía su reloj.
caption: Rendimiento de salida contra concurrencia máxima, tres seeds por punto. El ciruelo es una L4 y el rosa es --dp-size 2 en dos L4 con la segunda tarjeta compartida. De capture/gpu/summary/l4.json.
```

**Medimos** el costo en la cola también. Con concurrencia 64, el TTFT p99 mediano de tres seeds fue 33.4 segundos en una L4 y 391 segundos con dos copias. La ejecución de una tarjeta fue el 2026-10-16 y el par el 2026-10-17. A 32 y 64 usuarios el par corrió a 765 y 675 MHz, por debajo de nuestro piso de reloj. Una tarjeta corrió a 1,320 y 1,080 MHz, así que parte de esa pérdida es el reloj.

Hasta la concurrencia 4, las dos copias ya eran un 16 al 41 por ciento más lentas, por una razón que no aislamos. Con 1 usuario el par tomó 79.6 ms por token contra 60.2 ms, con un reloj más alto.

El barrido de lazo abierto de [la sección 5.1](#s-sglang-benchmark-serving) coincidió. Con peticiones llegando a una rate fija, dos copias completaron como máximo 0.21 peticiones por segundo dentro de nuestro objetivo de latencia. Una L4 sola completó 0.96.

Luego medimos uno de los dos ajustes que podrían ayudar. `--load-balance-method total_tokens` envía cada petición a la copia que contiene los menos tokens.

```listing
title: el mismo par desigual, enrutado por tokens
source: capture/gpu/out-l4/server-dp2-tokens.log
lang: text
note: Los dos pools al arrancar. La segunda tarjeta seguía compartida, así que su copia tenía un octavo del pool.
---
[2026-10-19 00:24:05 DP0] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 24094, K size: 1.65 GB, V size: 1.65 GB
[2026-10-19 00:24:06 DP1] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 2925, K size: 0.20 GB, V size: 0.20 GB
```

**Medimos** una gran ganancia sobre el round robin, y aun así una pérdida contra una tarjeta. Las tres ejecuciones fueron el 2026-10-19, 2026-10-17, y 2026-10-16.

Con 64 usuarios el par dio 114.7 tok/s ruteado por tokens, contra 41.7 con round robin y 250.9 en una L4. Con 8 usuarios dio 92.1 contra 64.2 y 112.6. El TTFT mediano con 64 usuarios cayó de 4,763 a 3,977 ms. El reloj mediano con 64 usuarios fue de 1,020 MHz, contra 675 MHz en la ejecución con round robin. Así que parte de la ganancia puede ser la tarjeta.

El otro ajuste es dos servidores separados detrás del gateway en [la sección 6.4](#s-sgl-model-gateway), cada uno con un peso. No lo medimos. Tampoco medimos un par con pools iguales. En nuestro par desigual, `--dp-size 2` perdió en cada carga. Esperamos que el data parallelism agregue capacidad solo cuando cada copia tiene casi el mismo pool. Comprueba la línea `#tokens` de cada rank `DP` antes de confiar en la suma.

```takeaways
- Fija --tp-size al número más pequeño de GPUs donde caben el modelo y su caché KV.
- Agrega capacidad con copias --dp-size o servidores separados solo cuando cada copia tiene casi el mismo pool.
- Usa --attn-dp-size igual a --tp-size solo para modelos mixture-of-experts MLA.
- Comprueba la línea #tokens de cada rank DP antes de contar con --dp-size.
- Reescribe las recetas viejas de --dp-size N --enable-dp-attention a --attn-dp-size N.
- Vuelve a comprobar tu tamaño de chunked prefill después de encender el data parallelism de atención.
- Envía las peticiones al nodo 0 y mantén cada grupo TP dentro de una máquina.
```

Sources: python/sglang/srt/distributed/parallel_state.py (initialize_model_parallel), python/sglang/srt/distributed/bootstrap.py (_check_tp_memory_balance), capture/gpu/incidents/l4-tp-unbalanced-memory.txt, capture/gpu/out-l4/server-dp2.log, capture/gpu/summary/l4.json, python/sglang/srt/arg_groups/fields/parallel.py, python/sglang/srt/arg_groups/parallel_hook.py (handle_deprecated_dp_attention, handle_data_parallelism), python/sglang/srt/server_args.py, python/sglang/srt/entrypoints/engine.py, and python/sglang/srt/managers/data_parallel_controller.py, all at v0.5.22. capture/out/metrics.txt. Pull request #41818, issue #19953. LMSYS, "SGLang v0.4", 2024-12-04. Luca Lowndes, "SGLang optimisations", 2025-11-07. Ant Group on the LMSYS blog, 2025-09-26; capture/gpu/out-l4/server-dp2-tokens.log, capture/gpu/summary/l4.json (load.dp2-tokens).
