# --speculative-algorithm

> El speculative decoding gasta cómputo ocioso de GPU para comprometer varios tokens por paso, así que recorta la latencia con carga baja y puede costar rendimiento con GPU llena.

Un usuario encendió EAGLE-3 para Llama-3.1-8B en una A6000 y corrió dos pruebas. Con batch 1, la salida fue de 42.0 a 92.5 tok/s, más del doble de rápido. Con concurrencia 20, la salida cayó de 217.8 a 164.4 tok/s, un cuarto más lento. Ambos números están en el issue #5274, y ambos son correctos. Un maintainer respondió que el speculative decoding está pensado para batches pequeños, no para pruebas de estrés {{issue #5274}}.

Al terminar esta sección puedes explicar el draft, la verify, y la longitud de aceptación. También puedes leer los valores por defecto que elige SGLang. También puedes encontrar el límite de peticiones que fija la especulación y decidir dónde corresponde la especulación.

## El costo: el decode es un token a la vez

Cada paso de decode compromete un token por petición, y el siguiente paso necesita ese token como entrada. Con batch 1 un paso lee cada peso del modelo para computar un token. La GPU tiene cómputo de sobra y el tráfico de memoria es el límite. Un batch más grande llena ese cómputo de sobra con otras peticiones.

El speculative decoding lo llena con conjeturas. **Modelo draft:** un modelo pequeño, o una cabeza pequeña entrenada sobre el modelo target, que propone los siguientes tokens barato. **Verify pass:** un forward del modelo target sobre todos los tokens propuestos a la vez. El target acepta el prefijo más largo que coincide con lo que él habría producido, y agrega un token propio.

**Longitud de aceptación:** el número de tokens comprometidos por verify pass, los drafts aceptados más ese token extra. Una longitud de aceptación de 3 significa que un forward del target compromete tres tokens.

## Un paso en SGLang

```figure
id: fig-4-6
kind: sequence
title: un paso EAGLE con steps 3, topk 1, y 4 tokens de draft
claim: Un paso EAGLE hace draft de una cadena de tokens, los verifica en un solo forward del target, y compromete el prefijo aceptado más un token extra.
caption: Lee de arriba abajo. Los números siguen el valor por defecto (3, 1, 4) para la mayoría de los modelos en v0.5.22. Los tokens verdes son aceptados y el token rosa es rechazado. De EAGLEWorkerV2.forward_batch_generation en v0.5.22.
```

1. **Draft.** El modelo draft corre `--speculative-num-steps` veces. Con `--speculative-eagle-topk` por encima de 1, cada paso conserva varios candidatos por nodo y hace crecer un árbol. Un constructor de árbol conserva los mejores `--speculative-num-draft-tokens` nodos y construye una máscara de árbol.
2. **Verify.** El target corre una vez en modo `TARGET_VERIFY` sobre cada token de draft con la máscara de árbol. Para peticiones greedy conserva el camino más largo que coincide. Para peticiones muestreadas compara probabilidades con temperatura, top-k, y top-p aplicados.
3. **Draft extend.** El modelo draft lee los tokens aceptados en modo `DRAFT_EXTEND_V2`, así que su caché queda lista para el siguiente paso.

Los umbrales de aceptación `--speculative-accept-threshold-single` y `--speculative-accept-threshold-acc` valen 1.0 por defecto. Con esos valores, una petición greedy produce los mismos tokens que produciría sin especulación.

## Los algoritmos y los valores por defecto

`--speculative-algorithm` acepta `EAGLE`, `EAGLE3`, `NEXTN`, `STANDALONE`, `NGRAM`, `DFLASH`, `DSPARK`, y `UNO`. `NEXTN` es otro nombre de `EAGLE`. Para DeepSeek V3 y modelos con capas de predicción multi-token en el checkpoint, SGLang fija la ruta del draft a la ruta del modelo. `NGRAM` no necesita modelo draft alguno. Busca secuencias de tokens repetidas en el texto que ya ha visto.

Con `NGRAM`, SGLang apaga el mixed chunked prefill {{code}}. La página de documentación en v0.5.22 también dice que `NGRAM` apaga el overlap scheduler y corre solo en CUDA. El código de v0.5.22 acepta CUDA, CPU, y XPU, y apaga el overlap solo en CPU {{code}}. Lee `disable_overlap_schedule` desde `GET /server_info` para ver qué corre tu servidor. Cuando compares `NGRAM` sin especulación, corre ambos con el mismo ajuste de overlap.

Cuando dejas la forma sin fijar, SGLang elige `(num_steps, topk, num_draft_tokens)` desde la arquitectura del modelo.

| Modelo | Forma por defecto |
|---|---|
| `LlamaForCausalLM`, Grok | (5, 4, 8): un árbol de hasta 8 drafts |
| DeepSeek, GLM, GPT-OSS, MiMo, `STANDALONE`, y cualquier otro modelo | (3, 1, 4): una cadena de 3 drafts |

Con topk 1, el código fuerza el conteo de tokens de draft al conteo de pasos más uno.

## El límite que nadie pidió

Los handlers de EAGLE, NGRAM, DFLASH, y DSPARK en v0.5.22 hacen cada uno lo mismo cuando no fijaste `--max-running-requests`. Fija el valor en 48 y registra una advertencia: `Max running requests is reset to 48 for speculative decoding` {{code}}. La especulación necesita memoria para los tokens de draft y funciona mejor con batch pequeño, así que el tope protege al servidor. También topa tu benchmark.

Una prueba de rendimiento con especulación encendida y sin límite explícito mide un servidor que admite 48 peticiones. Si tu tráfico corre 200 peticiones concurrentes, las otras 152 esperan en la cola, y el tiempo hasta el primer token crece. La advertencia se imprime una vez al arrancar, y se desliza antes de la primera petición.

## Qué medir

El scheduler registra `accept len` y `accept rate` en cada línea de log de decode, y `/metrics` exporta `sglang:spec_accept_length` y `sglang:spec_accept_rate`. Mídelos en tus propios prompts, porque la aceptación depende del texto y del draft. Un reporte de campo de David Noel Ng {{field David Noel Ng 2026-08}} en dos GH200 midió 3.5 a 5.05 tokens en DeepSeek-V4-Flash después de arreglar un loader.

Corre una muestra de tu propio tráfico con y sin especulación. Conserva tus longitudes de salida reales, y pasa `--disable-ignore-eos` al client de benchmark. Sin muestra de tráfico, `--dataset-name speed-bench` lee una copia local de los prompts de SPEED-Bench en v0.5.22 {{code}}. Compara estos números:

1. La longitud de aceptación, de `sglang:spec_accept_length`.
2. El TPOT mediano y el rendimiento de salida.
3. El P99 ITL y el P99 TTFT, porque una ganancia en la mediana puede esconder una pérdida en la cola.
4. La longitud de aceptación de tus respuestas más largas por separado. Cada respuesta `/generate` la da como `spec_accept_length` en `meta_info`.

Luego barre la concurrencia con especulación encendida y apagada, y encuentra dónde se cruzan las dos líneas. Ant Group {{field Ant Group 2025-09}} midió esto en DeepSeek-R1 en H20. Los drafts más largos ganaron 21% con batch 1 y perdieron cerca de 18% con batch 32.

```figure
id: fig-4-7
kind: comparison
title: la misma función en dos tamaños de batch
claim: La especulación duplicó la velocidad de una sola petición y recortó el rendimiento con concurrencia 20 en la misma GPU y modelo.
caption: Salida tok/s para Llama-3.1-8B con y sin EAGLE-3 en una A6000, como se reportó en el issue 5274 el 2025-04-11. Las barras usan una sola escala.
```

## Lo que medimos en un GB10

Corrimos EAGLE-3 en `Qwen/Qwen3-30B-A3B-Instruct-2507` en un solo NVIDIA GB10. El draft era `lmsys/SGLang-EAGLE3-Qwen3-30B-A3B-Instruct-2507-SpecForge-Nex`, con la forma (3, 1, 4) que el cookbook de SGLang usa para este par.

El primer arranque falló. La config del draft dice 2,048 posiciones, y la del target dice 262,144. La comprobación de longitud de contexto lanzó `ValueError` y terminó con `To allow overriding this maximum, set the env var SGLANG_ALLOW_OVERWRITE_LONGER_CONTEXT_LEN=1` {{code}}. El comando del cookbook para este par fija esa variable, así que la fijamos también.

```listing
title: la comprobación de longitud de contexto del draft con el override fijado
source: capture/gpu/out-gb10/server-eagle3.log
lang: text
note: Tres líneas del log de arranque. Los timestamps están recortados.
---
… Warning: Target model's context_length (262144) is greater than the derived context_length (2048). This may lead to incorrect model outputs or CUDA errors. Note that the derived context_length may differ from max_position_embeddings in the model's config.
… Overriding the draft model's max_position_embeddings to 262144.
… Max running requests is reset to 48 for speculative decoding. You can override this by explicitly setting --max-running-requests.
```

La variable solo elimina la comprobación. No le enseña al draft a leer prompts largos, que es la falla del issue #6783 de abajo. Nuestros prompts tenían 512 tokens, así que esta ejecución no dice nada sobre contextos largos.

Esperábamos la misma negativa en una L4 de 24 GB. Iniciamos `Qwen/Qwen3-8B` con el draft `Tengyunw/qwen3_8b_eagle3` y sin variable, y el servidor arrancó. Ese draft declara 40,960 posiciones, las mismas que su target, así que la comprobación no tenía nada que rechazar. La variable pertenece a una config de draft, no a EAGLE-3. Compara `max_position_embeddings` en ambas configs antes de fijarla.

```listing
title: un arranque de EAGLE-3 en una L4 de 24 GB
source: capture/gpu/out-l4/server-eagle3-no-env.log
lang: text
note: Cuatro líneas del log de arranque. Los timestamps están recortados.
---
… Load weight end. elapsed=3.89 s, type=Qwen3ForCausalLM, avail mem=6.41 GB, mem usage=15.28 GB.
… Load weight end. elapsed=0.67 s, type=LlamaForCausalLMEagle3, avail mem=4.50 GB, mem usage=1.90 GB.
… KV Cache is allocated. dtype: torch.bfloat16, #tokens: 8827, K size: 0.61 GB, V size: 0.61 GB
… max_total_num_tokens=8827, chunked_prefill_size=4096, max_prefill_tokens=16384, max_running_requests=48, context_len=40960, available_gpu_mem=1.19 GB
```

El mismo arranque muestra el precio de un draft en una tarjeta pequeña. El target solo tenía un pool de 24,094 tokens en esta L4. Con el draft cargado, el pool contenía 8,827 tokens, unas 14 de nuestras peticiones de 640 tokens. El servidor del barrido en la misma tarjeta arrancó con más memoria libre y contenía 9,951 tokens.

**Medimos** tres seeds en cada concurrencia de 1 a 64, con el servidor BF16 como base:

| Concurrencia | TPOT mediano base | TPOT mediano EAGLE-3 | Salida tok/s base | Salida tok/s EAGLE-3 |
|---|---|---|---|---|
| 1 | 32.52 ms | 20.30 ms | 29.14 | 40.93 |
| 8 | 102.21 ms | 59.44 ms | 74.11 | 97.06 |
| 32 | 201.91 ms | 106.97 ms | 150.66 | 228.78 |
| 64 | 254.06 ms | 138.41 ms | 235.38 | 276.32 |

La longitud de aceptación se mantuvo entre 2.71 y 2.74 tokens por paso en cada concurrencia. La ganancia por token se mantuvo en 1.56 veces o más en cada carga. Llegó a su pico de 1.89 veces con concurrencia 32, y fue 1.84 veces a 64.

```figure
id: fig-4-4b
kind: chart
title: en un modelo mixture-of-experts la ganancia de EAGLE-3 se sostiene al crecer el batch
claim: En el GB10, EAGLE-3 recortó el tiempo mediano por token 1.60 veces con concurrencia 1 y 1.89 veces con 32.
caption: La línea es el TPOT mediano base dividido entre el TPOT mediano de EAGLE-3, en cada concurrencia. La línea rosa discontinua marca ninguna ganancia. La nota al pie da el rango de longitud de aceptación. De capture/gpu/summary/gb10.json.
```

Este resultado va en contra del reporte de la A6000 de arriba, y el modelo lo explica. Un modelo denso lee todos sus pesos para cada paso, y un batch más grande ya usa el cómputo de sobra. Un modelo mixture-of-experts lee solo los expertos que eligieron los tokens del paso. El verify pass puntúa cuatro posiciones por petición con los pesos de experto que ya leyó para ese paso. Esa es nuestra lectura, medida en un modelo y una GPU.

El tope es el límite. Con concurrencia 64, el rendimiento seguía siendo más alto que la base, 276.32 contra 235.38 tok/s. El tiempo mediano hasta el primer token fue 7,772 ms contra 557 ms. El servidor admite 48 peticiones, y las otras 16 esperaron en la cola.

## Lo que medimos en una L4 de 24 GB

Corrimos el mismo barrido con el `Qwen/Qwen3-8B` denso y el draft `Tengyunw/qwen3_8b_eagle3` en una L4. El servidor por defecto corrió el 2026-10-16 y el servidor EAGLE-3 el 2026-10-17, ambos con un reloj mediano de 1,080 MHz o más. Esta vez fijamos la variable, como hace el barrido para cada servidor EAGLE-3.

```listing
title: el pool de un servidor EAGLE-3 en la L4
source: capture/gpu/out-l4/server-load-eagle3.log
lang: text
note: Líneas de arranque del log del servidor del barrido. Los timestamps están recortados.
---
… KV Cache is allocated. dtype: torch.bfloat16, #tokens: 9951, K size: 0.68 GB, V size: 0.68 GB
… max_total_num_tokens=9951, chunked_prefill_size=4096, max_prefill_tokens=16384, max_running_requests=48, context_len=40960, available_gpu_mem=1.23 GB
```

**Medimos** un pool de 9,951 tokens contra 24,094 sin el draft. Ese pool contiene unas 15 de nuestras peticiones de 640 tokens, menos que el tope de 48.

| Concurrencia | TPOT mediano por defecto | TPOT mediano EAGLE-3 | Salida tok/s por defecto | Salida tok/s EAGLE-3 |
|---|---|---|---|---|
| 1 | 60.16 ms | 25.61 ms | 13.42 | 31.81 |
| 8 | 66.01 ms | 35.58 ms | 112.62 | 181.55 |
| 32 | 96.18 ms | 43.82 ms | 270.11 | 269.42 |
| 64 | 107.42 ms | 51.50 ms | 250.85 | 245.34 |

La longitud de aceptación fue de 2.73 a 2.74 tokens por paso en cada concurrencia. Cada token salió 1.6 a 2.3 veces más rápido en cada carga. Aun así, desde la concurrencia 32 el servidor no entregó más tokens por segundo que el valor por defecto.

```figure
id: fig-4-4c
kind: chart
title: En una tarjeta de 24 GB cada token se volvió más rápido, pero el servidor no
claim: En la L4, EAGLE-3 dio 2.37 veces el rendimiento de salida con concurrencia 1 y 1.00 veces a 32.
caption: El violeta es el TPOT por defecto dividido entre el TPOT de EAGLE-3. El teal es el rendimiento de salida de EAGLE-3 dividido entre el valor por defecto. La línea rosa discontinua marca ninguna ganancia. De capture/gpu/summary/l4.json.
```

El pool explica la diferencia. Con 15 peticiones en el pool, el resto esperó una ranura. Con concurrencia 32, el tiempo mediano hasta el primer token fue 8,040 ms con EAGLE-3 y 2,970 ms sin él. En una tarjeta donde el pool KV es el límite, el draft gasta la memoria que el batch necesita.

## Conoce los límites de nuestros resultados

Los dos barridos usaron el conjunto `random` del client de benchmark, con 512 tokens de entrada, 128 de salida, e `ignore_eos` encendido. En v0.5.22 ese conjunto toma el primer turno de conversaciones de ShareGPT, luego lo corta o lo repite hasta 512 tokens {{code}}. Es texto real, pero no es tu tráfico.

Otros equipos encontraron que pruebas como la nuestra pueden exagerar la ganancia. Nosotros no medimos esos efectos:

- Un estudio de benchmark de 2026 de investigadores de NVIDIA, SPEED-Bench, encontró que los prompts sintéticos exageraban el rendimiento especulativo. La exageración promedio fue de un 23 por ciento. También encontró que la mejor longitud de draft caía a 1 a medida que crecía el batch.
- El estudio encontró que los ids de token aleatorios dejaron del 20 al 30 por ciento de expertos inactivos en capas de un target MoE.
- Un estudio de 2026 sobre EAGLE-3 y otros drafts, Test-Time Speculation, encontró que la longitud de aceptación cae a medida que crece la respuesta. En respuestas de MATH que rozaban los 20,000 tokens, cayó de unos 3.7 a unos 1.5.
- Un estudio de 2025 sobre benchmarks de serving comparó la especulación con la base. El TPOT mediano fue 1.3 veces más bajo, y el P99 TPOT fue 1.16 veces más alto. El TTFT también subió, porque el draft corre su propio prefill.

Así que nuestras ganancias se sostienen para 128 tokens generados con el token final ignorado, en nuestros prompts de prueba. No predicen la ganancia en respuestas largas de chat ni en trazas de razonamiento. Nuestra lectura del resultado del GB10 también depende de cómo los tokens reales eligen sus expertos, y no medimos el ruteo.

## Prompts reales en la L4

El 2026-10-23 corrimos el mismo barrido de la L4 en cuatro datasets: el conjunto random, ShareGPT, preguntas de GSM8K, y prompts de código. El reloj se fijó en 900 MHz, la caché se limpió antes de cada ejecución, y cada punto tuvo dos seeds.

```listing
title: especulación en cuatro datasets, Qwen3-8B en SGLang 0.5.22, nuestra L4 a 900 MHz
source: capture/gpu/out-l4/spec-real-prompts.txt
lang: text
note: El tiempo por token con 8 usuarios y la salida con 32 usuarios. Las líneas de aceptación y las notas están recortadas.
---
median TPOT at 8 users: default / EAGLE3 / NGRAM
random     67.6 to 68.2 / 33.8 to 39.4 / 68.2 to 71.4 ms
ShareGPT   66.4 to 68.6 / 39.5 to 43.1 / 69.5 to 72.4 ms
GSM8K      65.5 / 33.3 to 34.3 / 54.6 to 55.0 ms
code       65.9 to 66.4 / 36.8 / 58.2 to 58.8 ms
…
output tok/s at 32 users: default / EAGLE3 / NGRAM
random     250 to 254 / 239 to 242 / 236 to 250
ShareGPT   281 to 288 / 277 to 283 / 245 to 256
GSM8K      397 / 648 to 660 / 433 to 435
code       365 to 366 / 566 to 581 / 377 to 386
…
```

EAGLE-3 recortó el tiempo por token a casi la mitad con 8 usuarios en cada dataset. Su longitud de aceptación fue de 2.35 a 2.78. Con 32 usuarios dio 1.6 veces la salida en GSM8K y código. En el conjunto random y ShareGPT no dio más salida. Ahí su primer token llegó 2 a 3 veces más tarde, porque el draft tomó espacio del pool que la cola necesitaba.

NGRAM ayudó solo en GSM8K y código, por unos 1.1 a 1.2 veces con 8 usuarios. En los otros dos conjuntos fue más lento, y su P99 ITL subió a 244 a 779 ms. Así que el dataset cambió el resultado más de lo que sugiere el conjunto random. Prueba con tu propio tráfico.

## Aceptación en una respuesta larga

Probamos la afirmación de Test-Time Speculation en respuestas más cortas. El 2026-10-23 corrimos `Qwen/Qwen3-8B-FP8` con un draft EAGLE-3, 3 pasos, top-k 1, y 4 tokens de draft. Esto fue en la segunda GPU de nuestro nodo L4, que su dueño comparte y que no tenía reloj fijado. Cada uno de 8 prompts corrió con thinking encendido, greedy, solo, hasta 4,096 tokens. Leímos `spec_verify_ct` después de respuestas de 256, 512, 1,024, 2,048, y 4,096 tokens.

```listing
title: longitud de aceptación media por posición en la respuesta
source: capture/gpu/out-l4/eagle3-acceptance-by-position.txt
lang: text
note: El rango entre prompts, con el número de prompts que alcanzaron cada segmento entre paréntesis. La columna de vLLM viene de los mismos prompts en vLLM 0.31.0.
---
segment of the output   SGLang                 vLLM
0 to 256                2.05 to 2.64 (8)       2.14 to 2.51 (8)
256 to 512              1.95 to 2.64 (8)       2.09 to 2.55 (8)
512 to 1,024            2.11 to 2.77 (8)       2.12 to 2.79 (8)
1,024 to 2,048          2.09 to 2.47 (5)       1.72 to 2.66 (5)
2,048 to 4,096          2.33 and 2.48 (2)      2.35 and 2.60 (2)
```

Hasta 4,096 tokens, la longitud de aceptación no cayó de forma sostenida. Se mantuvo en cerca de 2.1 a 2.8 tokens por verify step en ambos motores. Solo 2 de los 8 prompts pasaron de 2,048 tokens antes del token final, así que el último segmento descansa en dos respuestas. El reloj cambia la velocidad y no la aceptación. Nuestro límite de 4,096 tokens vino de la memoria que pudimos usar en esa GPU. Así que nuestra prueba no alcanzó el rango del estudio.

Una segunda prueba usó `Qwen/Qwen3-8B` en BF16 con 8 usuarios, con respuestas de hasta 2,048 tokens y sin ignore-eos. La respuesta mediana fue de 1,800 a 2,000 tokens.

```listing
title: aceptación de EAGLE3 en respuestas de unos 2,000 tokens, 8 usuarios
source: capture/gpu/out-l4/eagle3-long-outputs.txt
lang: text
note: La tabla del archivo. La comparación con salidas cortas está recortada.
---
engine          dataset    mean acceptance length   accepted per draft position 1 / 2 / 3
SGLang EAGLE3   GSM8K      2.68
SGLang EAGLE3   ShareGPT   2.32
vLLM EAGLE3     GSM8K      2.69                     0.77 / 0.54 / 0.38
vLLM EAGLE3     ShareGPT   2.35                     0.67 / 0.42 / 0.26
```

En respuestas cortas en la misma sesión, SGLang dio 2.69 a 2.78 en GSM8K y 2.33 a 2.43 en ShareGPT. Sus respuestas largas se mantuvieron dentro de 0.01 de esos rangos. No tenemos aceptación de respuestas cortas para vLLM en esta sesión, así que sus filas muestran solo el nivel en respuestas largas.

## Nuestra posición

Trata el speculative decoding como una herramienta de latencia para concurrencia baja y media. Enciéndelo para tráfico interactivo con unos pocos usuarios por réplica. Déjalo apagado para trabajos por lote y alta concurrencia en una tarjeta donde el pool KV es el límite, como en nuestra L4. En el GB10, donde el pool tenía espacio, la especulación aun dio 1.17 veces el rendimiento con 64 usuarios.

Mide el punto de cruce en tu modelo antes de aceptar esa regla. En el modelo mixture-of-experts de arriba, la especulación aun ganó con concurrencia 32 en el GB10. En el modelo denso en la L4, no dio más rendimiento a 32, porque el draft tomó cerca del 60 por ciento del pool. Midelo con tus propios prompts y longitudes de salida, con la lista de la sección sobre qué medir.

Fija siempre `--max-running-requests` tú mismo cuando la especulación está encendida. Elígelo desde la concurrencia donde tu barrido muestra que la especulación aun gana.

Usa primero las capas de draft que vienen con tu modelo. Un modelo con capas de predicción multi-token no necesita ninguna descarga extra. Para EAGLE-3, comprueba que el draft soporte la longitud de tu prompt, y entrena uno con tu tráfico cuando la aceptación sea baja. Google Cloud {{team Google Cloud 2025-11}} y Modal con Decagon {{team Modal 2025-11}} entrenaron ambos sus propios drafts. Modal reportó una aceptación un 38% más larga que los drafts de código abierto. Ambos son reportes de proveedores.

## Incidentes

**La especulación volvió más lenta una prueba de estrés.** Issue #5274 (2025-04-11): EAGLE-3 en una A6000 bajó el rendimiento con concurrencia 20 de 217.8 a 164.4 tok/s. Subió la velocidad con batch 1 de 42.0 a 92.5 tok/s. La solución fue correr especulación solo con batch pequeño.

**El draft no podía leer prompts largos.** Issue #6783 (2025-05-30): Llama-3.3-70B FP8 con EAGLE-3 aceptó 3.2 tokens con 1k de entrada, 1.6 con 3k, y 1.2 con 10k. A 10k produjo 63.9 tok/s contra 102.7 sin especulación. La config del draft tenía 2,048 posiciones y sin rope scaling. Agregar rope scaling de Llama 3 y 131,072 posiciones a la config del draft lo arregló.

**Un bug del loader ocultó los pesos de experto.** David Noel Ng {{field David Noel Ng 2026-08}} encontró SGLang más lento que vLLM en DeepSeek-V4-Flash. La aceptación era de 1.3 a 1.8 tokens, y solo una advertencia del log apuntaba a la causa. El loader del draft nunca mapeó los pesos de experto compartido a la ranura fusionada. Después de un arreglo local, el decode fue de 115.7 a 176.0 tok/s, y el PR #33276 lo arregló upstream.

```takeaways
- Enciende el speculative decoding para tráfico interactivo de baja concurrencia, y mide dónde deja de ganar.
- Fija --max-running-requests explícitamente cada vez que fijes --speculative-algorithm.
- Lee accept len en el log de decode en tus propios prompts antes de confiar en una aceleración.
- Prueba la especulación con longitudes reales y --disable-ignore-eos, y compara P99 ITL y P99 TTFT, no solo la mediana.
- Comprueba la longitud de contexto del modelo draft contra tus prompts más largos.
- Trata SGLANG_ALLOW_OVERWRITE_LONGER_CONTEXT_LEN=1 como una comprobación eliminada, y prueba los prompts largos tú mismo.
```

Sources: capture/gpu/out-gb10/server-eagle3.log, capture/gpu/out-l4/server-eagle3-no-env.log, capture/gpu/out-l4/server-load-eagle3.log, capture/gpu/summary/l4.json, server-eagle3.command.txt, eagle3-bench-random-c1.txt, eagle3-bench-random-c8.txt, eagle3-bench-random-c32.txt, capture/gpu/summary/gb10.json, python/sglang/srt/configs/model_config.py (_derive_context_length), docs/cookbook/specbundle/specbundle_usage.mdx, python/sglang/srt/speculative/eagle_worker_v2.py (forward_batch_generation), speculative/eagle_utils.py (build_tree_kernel_efficient, eagle_sample), arg_groups/speculative_hook.py (_auto_choose_speculative_params, _handle_eagle_family, _handle_ngram, _disable_overlap_schedule_for_cpu, _resolve_speculative_algorithm_alias), arg_groups/fields/spec.py, managers/tokenizer_manager.py (speculative meta_info), python/sglang/benchmark/datasets/random.py (sample_random_requests), python/sglang/benchmark/datasets/speed_bench.py, python/sglang/benchmark/serving.py (--disable-ignore-eos), docs/docs/advanced_features/speculative_decoding.mdx (the NGRAM row), managers/scheduler_components/metrics_reporter.py, and observability/metrics_collector.py at v0.5.22; issues #5274 and #6783; PR #33276; field reports by Ant Group on the LMSYS blog (2025-09-26) and David Noel Ng (2026-08-04); vendor reports by Google Cloud (2025-11-25) and Modal with Decagon (2025-11-13); Abramovich and others, SPEED-Bench: A Unified and Diverse Benchmark for Speculative Decoding, arXiv 2604.09557 (2026-02, revised 2026-05), Kumar, Sanghavi, and Das, Test-Time Speculation, arXiv 2605.09329 (2026-05), capture/gpu/out-l4/eagle3-acceptance-by-position.txt, Agrawal and others, On Evaluating Performance of LLM Inference Serving Systems, arXiv 2507.09019 (2025-07), capture/gpu/out-l4/spec-real-prompts.txt, capture/gpu/out-l4/eagle3-long-outputs.txt.
