# Leer los benchmarks de SGLang de otras personas

> Un resultado publicado de SGLang depende de su versión, carga de trabajo, presupuesto de memoria, techo de graphs y kernels, así que lees cinco cosas antes del número.

El número de SGLang más repetido en la web es "29 por ciento más rápido que vLLM": 16,215 tokens por segundo contra 12,553. Viene de una prueba offline de la firma analítica AIMultiple, actualizada el 2026-01-25 {{field AIMultiple 2026-01}}. Esa página lista SGLang como "v0.2.3" junto a vLLM 0.11.0, una brecha de unos dos años de lanzamientos. Al menos cinco posts posteriores repiten el par, algunos bajo nombres de otras empresas. Ninguno repitió la prueba.

Al terminar esta sección puedes desarmar un benchmark publicado de SGLang en sus cinco entradas. Puedes decidir si te aplica y nombrar el mecanismo detrás de él. También puedes decir dónde coinciden las pruebas independientes, que es una lista más corta de lo que sugieren los titulares.

## Las cinco entradas detrás de cada resultado

Un resultado de benchmark es una función de cinco entradas. La mayoría de los desacuerdos entre reportes publicados se remonta a una de ellas.

1. **Forma de la carga de trabajo.** Longitud de entrada, longitud de salida, concurrencia, y la parte del prompt que se repite. La radix cache solo ayuda cuando los prefijos se repiten. Las entradas largas estresan el prefill. La alta concurrencia estresa al scheduler y al pool KV.
2. **Presupuesto de memoria.** SGLang computa `--mem-fraction-static` desde la GPU cuando lo dejas sin fijar. vLLM usa `--gpu-memory-utilization 0.9`. Una prueba que fija uno y no el otro compara dos pools KV distintos.
3. **Techo de CUDA graph.** El paso de decode reproduce un CUDA graph capturado solo hasta un límite de tamaño de lote. Por encima, el decode corre eager, un lanzamiento de kernel a la vez. [La sección 4.1](#s-forwardmode-and-cuda-graphs) explica el mecanismo.
4. **Ruta de kernel.** El backend de atención, el kernel MoE, y el formato de cuantización. Varios reportes de abajo quedaron decididos por un kernel que sí o no existía para una GPU.
5. **Versión y fecha.** Un analista midió el mismo modelo en la misma GPU AMD a 20.4 y luego 2,256 tokens por segundo por GPU. Las ejecuciones estaban 26 días separados.

**El código** fija la tercera entrada desde la memoria de GPU al arrancar. Toma un H100 de 80 GB con tensor parallel size por debajo de 4. El límite por defecto del graph de decode es 256, y el tamaño de chunked prefill es 8,192. En una tarjeta de 32 GB el límite es 48, elevado desde 24 el 2026-09-04. El comentario de código en ese cambio dice que el tope viejo dejaba el rendimiento con alta concurrencia muy atrás de vLLM {{code}}.

## Seis preguntas antes de confiar en un número

```figure
id: fig-5-3
kind: decision
title: seis preguntas para hacerle a un benchmark publicado de SGLang
claim: Un resultado que falla la pregunta de versión o de carga de trabajo no te dice nada sobre tu servidor, por grande que sea su número.
caption: Lee de arriba abajo. Cada pregunta pasa a la siguiente o termina en lo que el resultado aun puede decirte, en rosa. De los reportes de campo citados en esta sección.
```

1. **¿Está declarada la versión de SGLang?** Sin ella, el resultado describe una compilación desconocida.
2. **¿Coincide la carga de trabajo con la tuya?** Los prompts únicos no dicen nada sobre un servidor de chat con un system prompt compartido largo.
3. **¿Se igualaron los presupuestos de memoria entre motores?**
4. **¿La concurrencia pasó el límite del graph de decode?** Si sí, la prueba midió decode eager.
5. **¿Están los flags mapeados correctamente?** La misma idea tiene nombres de flag distintos en cada motor.
6. **¿Quién pagó la prueba?** Una nube de GPU, un proveedor de hardware, un competidor, o el equipo de SGLang tienen cada uno una razón para favorecer una respuesta.

## Dónde coinciden las pruebas independientes

Estos reportes vienen de personas fuera del equipo de SGLang. Cada fila nombra el mecanismo de secciones anteriores que lo explica.

| Hallazgo | Reportes de campo | Mecanismo |
|---|---|---|
| Modelos densos con prompts únicos: un empate | Spheron, SGLang 0.5.9, Llama 3.3 70B FP8 en un H100: 1,920 contra 1,850 tok/s con 50 usuarios. Modal: unos 17 queries por segundo para ambos en 8 H100. Varad More: modelos de 7B a 9B dentro del 3 por ciento en una A10G | ambos motores ya usan las mismas familias de kernels, KV paginada, y continuous batching |
| Prefijos repetidos: SGLang gana, por menos de lo que dice la tradición | Steve Rawlinson, SGLang 0.5.6 en 2 H100: primer token 583 ms contra 2,141 ms con un usuario. RunPod: 35.0 contra 32.8 tok/s por stream en un contexto de 7k en caché. Varad More: SGLang adelante en 10 de 16 modelos por 20 a 40 ms | la radix cache, ver [la sección 3.3](#s-radixcache) |
| Prompts largos: primer token más lento, tokens posteriores más rápidos | Jarvislabs, prompts de 16k tokens en un H100 con 60 usuarios: primer token 10,802 ms contra 1,874 ms, tiempo por token 63 a 81 ms contra 97 a 120 ms | el chunked prefill a 8,192 tokens parte un prompt largo y protege los decodes en marcha |
| Carga muy alta con valores por defecto: la latencia de decode se desploma | Jarvislabs, sin tope de concurrencia: ITL medio 100.92 ms contra 28.84 ms | probablemente decode más allá del límite de graph de 256. Esta es nuestra hipótesis, no la suya |
| MoE clase DeepSeek en muchas GPUs: SGLang es la referencia | SemiAnalysis InferenceMAX eligió SGLang como motor por defecto para DeepSeek R1. El resultado MLPerf v6.1 auditado de Crusoe usó SGLang 0.5.15.post1 en 512 GPUs MI355X | atención data parallel y expert parallel, ver [la sección 6.2](#s-moe-serving-deepep-and-eplb) |
| Speculative decoding: ayuda a las GPUs grandes, daña a las pequeñas | InferenceX, GLM-5 con MTP en B200 con 4 usuarios: tiempo por token 18.43 ms baja a 9.92 ms. Varad More en una A10G: 7 a 28 por ciento más lento | costo del draft contra aceptación, ver [la sección 4.4](#s-speculative-decoding) |

Los enlaces: [Spheron](https://www.spheron.network/blog/vllm-vs-tensorrt-llm-vs-sglang-benchmarks/) {{field Spheron 2026}}, [Modal](https://modal.com/llm-almanac/summary) {{field Modal 2025-06}}, [Varad More](https://github.com/varad-more/inference-engine-benchmark-system) {{field Varad-More 2026-04}}, [Steve Rawlinson](https://rawlinson.ca/articles/vllm-vs-sglang-performance-benchmark-h100) {{field Rawlinson 2025-12}}, [RunPod](https://runpod.ghost.io/when-to-choose-sglang-over-vllm-multi-turn-conversations-and-kv-cache-reuse/) {{field RunPod 2025-06}}, [Jarvislabs](https://jarvislabs.ai/blog/vllm-sglang-trtllm-comparison) {{field Jarvislabs 2026-05}}, [SemiAnalysis](https://newsletter.semianalysis.com/p/inferencemax-open-source-inference) {{field SemiAnalysis 2025-10}}, [Crusoe](https://www.crusoe.ai/resources/blog/serving-5-75-million-tokens-per-second-crusoes-mlperf-inference-v6-1-results-on-amd-mi355x) {{field Crusoe 2026-09}}, y [InferenceX](https://inferencex.semianalysis.com/blog/mi355x-glm5-fp8-sglang-40-cheaper-than-b200) {{field InferenceX 2026-05}}.

Lee las advertencias junto con los números. Rawlinson dejó la memoria de SGLang en su valor por defecto y vLLM en 0.9, así que los dos pools KV diferían. Jarvislabs no registró la versión de ningún motor. Spheron, RunPod, Modal, y Jarvislabs venden tiempo de GPU, que es una razón para correr pruebas y ninguna razón para favorecer un motor. El resultado de Crusoe es el único aquí que pasó una auditoría externa. Su p99 de tiempo por token fue 79.98 ms contra un límite de 80.

```figure
id: fig-5-3b
kind: structure
title: seis hallazgos y el mecanismo detrás de cada uno
claim: Cada resultado independiente de esta sección se remonta a un mecanismo que puedes probar en tu propio servidor.
caption: Lee cada fila de izquierda a derecha, desde la carga de trabajo hasta el resultado reportado hasta el mecanismo de SGLang. El oliva es el lado del cliente, el violeta los kernels, el verde la caché. De los reportes de campo citados en esta sección.
```

## Frágil en hardware nuevo

Los mismos reportes muestran un patrón más. Una tarjeta de estación de trabajo Blackwell corrió SGLang solo con `--disable-cuda-graph`, según [joshua8.ai](https://joshua8.ai/llm-inference-benchmark/) {{field joshua8 2026-01}}. Un cluster mixto se cayó cuando se unió una tarjeta más vieja, porque la ruta FP4 requería capacidad de cómputo 10.0. [Pivot News](https://pivotnews.ai/build/benchmarking-vllm-vs-sglang-vs-llama-cpp-on-a-mixed-blackwel) resumió ese post de la comunidad {{field Pivot-News 2026-05}}. Las rutas rápidas están escritas por generación de GPU, y las rutas para otras GPUs son más escasas. En hardware nuevo, espera que el primer lanzamiento de SGLang sea lento o esté roto, y mide de nuevo cada semana.

## Lo que mostraron nuestras propias máquinas

Los reportes de campo te dicen qué mecanismo probar. Los probamos en un DGX Spark con un GB10 y en una máquina con dos L4 de 24 GB. Cada fila de abajo enlaza a la sección con los listings, las seeds, y la gráfica.

| Dónde | Qué corrimos | Resultado | Mecanismo |
|---|---|---|---|
| L4 | prompt compartido de 4,096 tokens, caché encendida y apagada | TTFT mediano 479 ms contra 14,706 ms, 4.3 veces el rendimiento, con la ejecución sin caché a 930 MHz, por debajo de nuestro piso de reloj, [sección 3.3](#s-radixcache) | la radix cache |
| L4 | pesos y KV FP8 contra BF16 con 64 usuarios | 736 contra 251 tok/s, un pool de 142,369 tokens contra 24,094, [sección 4.3](#s-quantization) | más KV por GB |
| GB10 | EAGLE-3 en Qwen3-30B-A3B | tiempo por token 1.56 a 1.89 veces más corto, mayor con 16 a 64 usuarios, [sección 4.4](#s-speculative-decoding) | el verify MoE reusa los pesos de experto que leyó |
| L4 | EAGLE-3 en el Qwen3-8B denso | 2.37 veces el rendimiento con un usuario, con el valor por defecto a un reloj 19 por ciento más bajo, y 1.00 a 32, [sección 4.4](#s-speculative-decoding) | el draft tomó el 59 por ciento del pool |
| Par de L4 | `--dp-size 2` con una tarjeta compartida | 42 contra 251 tok/s con 64 usuarios, con el par a 675 MHz, por debajo de nuestro piso de reloj, [sección 6.1](#s-tp-size-dp-size-and-attn-dp-size) | el round robin alimentó una copia con un octavo del pool |
| L4 | SGLang 0.5.22 contra vLLM 0.31.0, mismo pool, 64 usuarios | 257 contra 241 tok/s, P99 ITL 114 contra 1,363 ms, TTFT mediano 18,356 contra 10,953 ms, [abajo](#s-reading-other-peoples-benchmarks) | dos elecciones de admisión distintas con un pool lleno |
| L4 | el mismo par con un prompt compartido de 4,096 tokens | 88.4 contra 86.8 tok/s, TTFT mediano 474 contra 375 ms, [abajo](#s-reading-other-peoples-benchmarks) | dos cachés de prefijos que ambas aciertan |
| L4 | el mismo par a 4 peticiones por segundo, llegadas Poisson | 257.5 contra 286.6 tok/s, P99 TPOT 127 contra 187 ms, [abajo](#s-reading-other-peoples-benchmarks) | la misma elección de admisión bajo una rate fija |
| L4 | el mismo par con longitudes de prompt mixtas con 16 usuarios | 159.6 contra 169.6 tok/s, P99 ITL 363 contra 191 ms, [abajo](#s-reading-other-peoples-benchmarks) | cómo cada motor mezcla el prefill en el stream |
| Par de L4 | `--tp-size 2` con una tarjeta compartida | rechazado al arrancar, [sección 6.1](#s-tp-size-dp-size-and-attn-dp-size) | la comprobación de balance de memoria |
| Par de L4 | prefill y decode divididos sobre TCP | cada petición después del minuto tres volvió vacía con HTTP 200, [sección 6.3](#s-prefill-decode-disaggregation) | la sesión de transferencia falló y no se recuperó |

La mayoría de las filas siguen un patrón. Un mecanismo gana por un factor grande cuando elimina trabajo repetido, en cualquier motor. Ejemplos son el prefill de un prompt compartido y los bytes de cada token en caché. Pierde cuando una función gasta memoria que el lote necesita, o cuando dos partes de un despliegue no son del mismo tamaño. Ninguna de las pérdidas en runtime imprimió un error que un dashboard mostrara. Dos de ellas parecían éxito en el resumen del benchmark.

## SGLang contra vLLM en la misma L4

Cada reporte de campo de arriba compara dos motores que configuró otra persona. Corrimos nuestro propio par en una L4 con `Qwen/Qwen3-8B` y el barrido de lazo cerrado de [la sección 5.1](#s-sglang-benchmark-serving). Hicimos tres elecciones para que solo el motor diferiera.

- **El mismo pool KV.** El servidor vLLM recibió `--num-gpu-blocks-override 1506`, que son 1,506 bloques de 16 tokens. SGLang dimensionó 24,094 tokens para sí mismo en la misma tarjeta.
- **El mismo estado de la tarjeta.** Ambos motores corrieron en una sesión en una GPU, y cada ejecución arrancó a 72 C o menos. Una ejecución con un reloj SM mediano por debajo de 1,000 MHz se dejó de lado y se repitió, hasta tres veces.
- **Ningún handicap accidental.** El servidor vLLM recibió `--max-model-len 8192`, que cada petición cabe, y `VLLM_USE_FLASHINFER_SAMPLER=0`, porque su muestreador FlashInfer no compiló en nuestra instalación. El benchmark es greedy, así que el muestreador no cambia la salida.

```listing
title: dos pools del mismo tamaño
source: capture/gpu/out-l4/server-h2h-sglang.log
lang: text
note: El pool de SGLang al arrancar, y una línea de decode con un tope de 64.
---
[2026-10-17 18:27:40] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 24094, K size: 1.65 GB, V size: 1.65 GB
[2026-10-17 20:12:04] Decode batch, #running-req: 37, #token: 22162, token usage: 0.92, cuda graph: True, gen throughput (token/s): 432.55, #queue-req: 27
```

```listing
title: el pool de vLLM, y vLLM con un tope de 64
source: capture/gpu/out-l4/server-h2h-vllm.log
lang: text
note: El pool de vLLM al arrancar, y una línea de stats con un tope de 64.
---
INFO 10-17 20:13:17 [kv_cache_utils.py:2464] GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x
INFO 10-17 22:35:43 [loggers.py:320] Engine 000: Avg prompt throughput: 460.3 tokens/s, Avg generation throughput: 323.6 tokens/s, Running: 40 reqs, Waiting: 11 reqs, GPU KV cache usage: 99.5%, Prefix cache hit rate: 8.7%
```

| Concurrencia | Salida tok/s, SGLang / vLLM | TTFT mediano, SGLang / vLLM | P99 ITL, SGLang / vLLM | Reloj SM mediano, SGLang / vLLM |
|---|---|---|---|---|
| 1 | 13.84 / 13.51 | 185 / 192 ms | 104 / 105 ms | 1,290 / 1,290 MHz |
| 8 | 112.46 / 112.79 | 170 / 253 ms | 71 / 68 ms | 1,485 / 1,470 MHz |
| 16 | 201.13 / 200.90 | 212 / 289 ms | 81 / 80 ms | 1,470 / 1,425 MHz |
| 32 | 271.28 / 273.93 | 2,871 / 1,813 ms | 102 / 619 ms | 1,320 / 1,275 MHz |
| 64 | 256.62 / 241.39 | 18,356 / 10,953 ms | 114 / 1,363 ms | 1,215 / 1,013 MHz |

```figure
id: fig-5-3c
kind: chart
title: Mismo rendimiento, dos elecciones distintas con un pool lleno
claim: Con 64 usuarios en la L4, vLLM dio el primer token 1.7 veces antes y SGLang mantuvo la latencia inter-token P99 12 veces más baja.
caption: Las líneas sólidas son TTFT mediano y las discontinuas son latencia inter-token P99, tres seeds por punto, en escala logarítmica. El azul es SGLang y el ámbar es vLLM. De capture/gpu/summary/l4.json.
```

**Medimos** un empate en rendimiento. Hasta 32 usuarios, los dos motores estuvieron dentro del 3 por ciento uno del otro, y el tiempo por token dentro del 6 por ciento. Con 64 usuarios el tiempo mediano por token fue 106 ms en SGLang y 129 ms en vLLM. Por debajo del punto donde el pool se llena, SGLang dio el primer token antes, 170 contra 253 ms con 8 usuarios.

Más allá de ese punto, los motores hicieron elecciones distintas, y las líneas de stats muestran ambas. SGLang corrió 37 peticiones y mantuvo 27 esperando, con el pool 92 por ciento lleno. El servidor vLLM corrió 40 peticiones y mantuvo 11 esperando. Llenó el 99.5 por ciento de su pool mientras hacía prefill de prompts nuevos a 460 tokens por segundo.

El servidor vLLM arrancó más peticiones, así que su primer token llegó antes. Cada prefill nuevo luego compartió el paso con los decodes en marcha, así que los streams se pausaron. Con 64 usuarios el hueco inter-token P99 fue 1,363 ms en vLLM y 114 ms en SGLang.

La advertencia del reloj pertenece a la última fila. Aun tras tres intentos, las ejecuciones de vLLM con 64 usuarios tenían un reloj mediano de 1,013 MHz contra 1,215 de SGLang. Así que parte de la brecha de rendimiento a 64 puede ser la tarjeta. La brecha de 12 veces en latencia inter-token es demasiado grande para una diferencia de reloj del 17 por ciento.

### El mismo par con prompts compartidos

Luego corrimos el barrido de prefijos de [la sección 3.3](#s-radixcache) en el mismo par, con los mismos pools y la misma regla de enfriamiento. Cada ejecución envió 64 prompts en 4 grupos de 16, con 8 usuarios. Los prompts de un grupo compartían un system prompt de 0 a 4,096 tokens. Luego tenían una pregunta de 128 tokens y 64 de salida. SGLang usó su radix cache. El servidor vLLM usó su prefix caching, que está encendido por defecto en 0.31.0.

```listing
title: ambas cachés aciertan
source: capture/gpu/out-l4/server-h2h-prefix-vllm.log
lang: text
note: El pool de vLLM al arrancar, y una línea de stats con 4,096 tokens compartidos.
---
INFO 10-17 23:37:11 [kv_cache_utils.py:2464] GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x
INFO 10-18 00:43:16 [loggers.py:320] Engine 000: Avg prompt throughput: 231.0 tokens/s, Avg generation throughput: 93.6 tokens/s, Running: 8 reqs, Waiting: 0 reqs, GPU KV cache usage: 77.2%, Prefix cache hit rate: 87.2%
```

El log de SGLang muestra lo mismo en sus propias palabras. En un lote de prefill con 4,096 tokens compartidos, 12,952 tokens vinieron de la caché y 406 eran nuevos.

| Tokens del prompt compartido | Salida tok/s, SGLang / vLLM | TTFT mediano, SGLang / vLLM | TTFT P99, SGLang / vLLM |
|---|---|---|---|
| 0 | 113.5 / 113.8 | 354 / 408 ms | 483 / 485 ms |
| 256 | 110.9 / 111.5 | 470 / 488 ms | 856 / 616 ms |
| 1,024 | 105.7 / 106.0 | 466 / 396 ms | 1,887 / 1,303 ms |
| 2,048 | 100.4 / 100.2 | 441 / 410 ms | 2,317 / 1,767 ms |
| 4,096 | 88.4 / 86.8 | 474 / 375 ms | 4,275 / 4,019 ms |

```figure
id: fig-5-3d
kind: chart
title: Dos cachés de prefijos, un resultado
claim: En la L4, ambas cachés de prefijos mantuvieron el TTFT mediano bajo 500 ms en cada longitud compartida, y el run sin caché alcanzó 14,706 ms.
caption: TTFT mediano contra longitud del prompt compartido con 8 usuarios, tres seeds por punto, en escala logarítmica. El azul es SGLang con la radix cache, y el ámbar es vLLM con prefix caching. El rosa discontinuo es SGLang con la caché apagada, del run anterior en la sección 3.3. De capture/gpu/summary/l4.json.
```

**Medimos** un empate en rendimiento, dentro del 2 por ciento en cada longitud compartida. El TTFT mediano de ambos motores se mantuvo entre 354 y 488 ms. A 0 y 256 tokens compartidos, SGLang dio el primer token antes, fuera de la dispersión de las seeds. Fue 354 contra 408 ms y 470 contra 488 ms. Desde 1,024 tokens hacia arriba, los rangos de las seeds se solaparon.

vLLM se inclinó adelante en la cola. Su TTFT P99 fue más bajo desde 256 tokens compartidos hacia arriba, 1,303 contra 1,887 ms a 1,024. SGLang tuvo el tiempo por token más corto a 4,096, 75.6 contra 80.8 ms. El reloj SM mediano de cada ejecución fue 1,395 MHz o más.

El tamaño del resultado está en la tercera línea. Con la caché apagada, una ejecución aparte de SGLang necesitó 14,706 ms para el primer token mediano a 4,096 tokens compartidos. Esa tarjeta corrió por debajo de nuestro piso de reloj. Ambas ejecuciones en caché se mantuvieron por debajo de 500 ms. La diferencia entre las dos cachés fue de unos 100 ms.

Luego corrimos el servidor vLLM con `--no-enable-prefix-caching`, con el mismo pool y el mismo barrido. Su log muestra la caché apagada y cada token del prompt hecho prefill de nuevo.

```listing
title: vLLM con prefix caching apagado
source: capture/gpu/out-l4/server-h2h-prefix-vllm-no-cache.log
lang: text
note: El pool al arrancar, y una línea de stats con 4,096 tokens compartidos. El rendimiento de prompt es alto porque nada se reusa.
---
INFO 10-21 06:20:24 [kv_cache_utils.py:2464] GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x
INFO 10-21 08:07:49 [loggers.py:320] Engine 000: Avg prompt throughput: 1607.0 tokens/s, Avg generation throughput: 6.4 tokens/s, Running: 8 reqs, Waiting: 0 reqs, GPU KV cache usage: 76.7%
```

| Tokens del prompt compartido | TTFT mediano, caché encendida / apagada, SGLang | TTFT mediano, caché encendida / apagada, vLLM | Salida tok/s, caché apagada, SGLang / vLLM |
|---|---|---|---|
| 256 | 470 / 985 ms | 488 / 753 ms | 99.4 / 99.1 |
| 1,024 | 466 / 2,202 ms | 396 / 1,213 ms | 70.2 / 70.9 |
| 4,096 | 474 / 14,706 ms | 375 / 13,353 ms | 20.8 / 19.6 |

**Medimos** el mismo tamaño de ganancia en ambos motores. A 4,096 tokens compartidos, la caché recortó el primer token mediano unas 31 veces en SGLang y 36 veces en vLLM. Dio 4.2 veces la salida en SGLang y 4.4 veces en vLLM. Sin caché, los dos motores empataron en rendimiento dentro del 7 por ciento.

Sin caché, vLLM entregó antes el primer token cuando se compartían entre 256 y 2,048 tokens. Probamos SGLang otro día. La medición de vLLM sin caché fue el 2026-10-21, cuatro días después de la prueba con caché. Con 4,096 tokens compartidos, las frecuencias siguieron por debajo del umbral tras tres intentos: 930 y 675 MHz. Usa esa fila para estimar la magnitud de la diferencia, no su valor exacto.

### El mismo par con una tasa de llegada fija

Un lazo cerrado envía una petición nueva solo cuando una regresa, así que el motor marca el ritmo. El tráfico de producción no espera al motor. Corrimos el barrido de rate de [la sección 5.1](#s-sglang-benchmark-serving) en el mismo par, con los mismos pools y reglas de calor y reloj. Las peticiones llegaron con una rate de Poisson de 0.5 a 16 por segundo, con 512 tokens de entrada y 128 de salida. Cada ejecución envió al menos 32 prompts, o 30 segundos de llegadas.

```listing
title: la misma elección de admisión bajo una rate fija
source: capture/gpu/out-l4/server-h2h-rate-sglang.log
lang: text
note: El pool de SGLang al arrancar, y una línea de decode con peticiones esperando.
---
[2026-10-18 00:43:57] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 24094, K size: 1.65 GB, V size: 1.65 GB
[2026-10-18 03:13:55] Decode batch, #running-req: 37, #token: 22424, token usage: 0.93, cuda graph: True, gen throughput (token/s): 370.33, #queue-req: 71
```

```listing
title: vLLM admite más con la misma rate
source: capture/gpu/out-l4/server-h2h-rate-vllm.log
lang: text
note: El pool de vLLM al arrancar, y una línea de stats con peticiones esperando.
---
INFO 10-18 03:15:35 [kv_cache_utils.py:2464] GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x
INFO 10-18 06:10:22 [loggers.py:320] Engine 000: Avg prompt throughput: 1326.7 tokens/s, Avg generation throughput: 158.4 tokens/s, Running: 43 reqs, Waiting: 30 reqs, GPU KV cache usage: 99.7%, Prefix cache hit rate: 0.6%
```

| Peticiones por segundo | Salida tok/s, SGLang / vLLM | TTFT mediano, SGLang / vLLM | TPOT mediano, SGLang / vLLM | TPOT P99, SGLang / vLLM | Reloj SM mediano, SGLang / vLLM |
|---|---|---|---|---|---|
| 0.5 | 70.6 / 70.6 | 284 / 317 ms | 74.7 / 72.7 ms | 81 / 78 ms | 1,485 / 1,485 MHz |
| 1 | 123.3 / 123.6 | 166 / 180 ms | 74.0 / 68.2 ms | 76 / 69 ms | 1,500 / 1,485 MHz |
| 2 | 226.3 / 227.8 | 221 / 233 ms | 99.9 / 88.7 ms | 120 / 109 ms | 1,433 / 1,418 MHz |
| 4 | 257.5 / 286.6 | 9,575 / 8,304 ms | 115.1 / 126.9 ms | 127 / 187 ms | 1,350 / 1,245 MHz |
| 8 | 253.9 / 261.8 | 37,211 / 27,510 ms | 105.2 / 126.0 ms | 151 / 248 ms | 1,215 / 1,035 MHz |
| 16 | 218.2 / 205.8 | 97,542 / 94,322 ms | 115.2 / 185.2 ms | 189 / 322 ms | 600 / 450 MHz |

```figure
id: fig-5-3e
kind: chart
title: La misma elección con una rate de llegada fija
claim: A 4 peticiones por segundo en la L4, vLLM dio 11 por ciento más salida y SGLang mantuvo su tiempo por token P99 32 por ciento menor.
caption: Las líneas sólidas son TTFT mediano, y las discontinuas, tiempo por token de salida P99, tres seeds por punto, en escala logarítmica. El azul es SGLang y el ámbar es vLLM. De capture/gpu/summary/l4.json.
```

**Medimos** un empate hasta 2 peticiones por segundo. Ambos motores siguieron las llegadas, así que el rendimiento estuvo dentro del 1 por ciento. SGLang dio el primer token antes con 0.5 y 1 por segundo, fuera de la dispersión de las seeds. Las medianas fueron 284 contra 317 ms y 166 contra 180 ms. vLLM tuvo el tiempo por token más corto. Fueron 68 contra 74 ms con 1 por segundo, fuera de la dispersión, y 89 contra 100 ms con 2.

El goodput muestra lo que eso significa para una meta. Fijamos la meta en 1 s hasta el primer token y 100 ms por token. Con 2 peticiones por segundo, vLLM sirvió una mediana de 1.36 peticiones por segundo dentro de la meta, y SGLang 0.88. Los rangos de las seeds se solaparon, 1.09 a 1.44 contra 0.54 a 1.18. El tiempo por token mediano de SGLang fue de 99.9 ms, sobre la línea de la meta.

Desde 4 peticiones por segundo, ambos motores quedaron detrás de las llegadas, y ninguna petición cumplió la meta. Las líneas de stats muestran la misma elección de admisión que en el lazo cerrado. SGLang corrió 37 peticiones con el pool 93 por ciento lleno. El servidor vLLM corrió 43 peticiones y llenó el 99.7 por ciento de su pool.

Con 4 por segundo, vLLM dio 286.6 contra 257.5 tok/s, 11 por ciento más y fuera de la dispersión de las seeds. Su primer token mediano llegó en 8.3 contra 9.6 s, pero esos rangos de seeds se solaparon. El costo fue el stream: su tiempo por token P99 fue de 187 contra 127 ms, fuera de la dispersión.

La frecuencia de reloj no explica la diferencia con 4. La mediana de vLLM fue menor: 1,245 frente a 1,350 MHz. Con 8 solicitudes por segundo, los intervalos de rendimiento se superpusieron. Con 16 por segundo, ambos motores siguieron por debajo de 1,000 MHz tras tres intentos. Por eso excluimos esa fila de la comparación.

### El mismo par en waves

La última carga de trabajo es la de [la sección 5.1](#s-sglang-benchmark-serving) que hace que las peticiones lleguen en olas. Cada ejecución envió 64 prompts de 512 tokens con 128 tokens de salida, con un tope de 16 usuarios. Solo cambió `--random-range-ratio`. En 1.0 cada prompt tiene la misma longitud, así que las peticiones terminan juntas y sus reemplazos llegan juntos. En 0.5 y 0.0 las longitudes están mixtas, así que las peticiones llegan una por una.

```listing
title: vLLM en medio de una ola
source: capture/gpu/out-l4/server-h2h-waves-vllm.log
lang: text
note: El pool de vLLM al arrancar, y una línea de stats con 16 peticiones corriendo.
---
INFO 10-18 18:38:07 [kv_cache_utils.py:2464] GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x
INFO 10-18 19:14:22 [loggers.py:320] Engine 000: Avg prompt throughput: 960.0 tokens/s, Avg generation throughput: 187.3 tokens/s, Running: 16 reqs, Waiting: 0 reqs, GPU KV cache usage: 22.6%, Prefix cache hit rate: 8.5%
```

| Ratio de longitud | Salida tok/s, SGLang / vLLM | TTFT mediano, SGLang / vLLM | TPOT mediano, SGLang / vLLM | P99 ITL, SGLang / vLLM |
|---|---|---|---|---|
| 1.0, longitudes fijas | 182.3 / 181.7 | 1,775 / 1,499 ms | 74.7 / 76.8 ms | 81 / 502 ms |
| 0.5, mixtas | 159.6 / 169.6 | 325 / 353 ms | 87.8 / 81.4 ms | 363 / 191 ms |
| 0.0, mixtas | 158.2 / 174.4 | 283 / 284 ms | 86.7 / 75.0 ms | 302 / 202 ms |

**Medimos** un ganador distinto para cada forma de tráfico. Con longitudes fijas, los dos motores empataron en rendimiento. Hicieron el mismo intercambio que con un pool lleno. El servidor vLLM dio el primer token antes, 1,499 contra 1,775 ms, fuera de la dispersión de las seeds. SGLang mantuvo el stream suave, con un P99 ITL de 81 contra 502 ms.

Con longitudes mixtas, vLLM iba adelante. Con una ratio de 0.5 dio 169.6 contra 159.6 tok/s, 6 por ciento más y fuera de la dispersión de las seeds. Su tiempo por token mediano fue de 81.4 contra 87.8 ms, y su P99 ITL de 191 contra 363 ms. Con 0.0 los rangos de rendimiento se solaparon, y vLLM aun tuvo tiempo por token más bajo y el P99 ITL más bajo. Cada reloj mediano fue de 1,410 MHz o más.

Nuestra lectura: cuando llegan prompts nuevos uno por uno, cada prefill comparte un paso con los decodes en marcha. El servidor vLLM repartió ese trabajo para que el stream se pausara menos.

Para probar esa lectura, corrimos SGLang de nuevo con `--enable-mixed-chunk` el 2026-10-21, con el mismo barrido y el mismo pool. Este flag pone los decodes en marcha dentro del lote de prefill, así que un prompt nuevo no detiene el stream. El log muestra un prefill de 514 tokens con 15 peticiones corriendo en el mismo lote.

```listing
title: SGLang con el mixed chunk en medio de una ola
source: capture/gpu/out-l4/server-waves-mixed-chunk.log
lang: text
note: El pool al arrancar, un paso de decode con 16 usuarios, y un prefill que corrió junto con 15 decodes.
---
[2026-10-21 08:34:19] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 24094, K size: 1.65 GB, V size: 1.65 GB
[2026-10-21 08:39:51] Decode batch, #running-req: 16, #token: 8889, token usage: 0.37, cuda graph: True, gen throughput (token/s): 231.46, #queue-req: 0
[2026-10-21 08:40:22] Prefill batch, #new-seq: 1, #new-token: 514, #cached-token: 0, token usage: 0.34, #running-req: 15, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 2569.89
```

| Ratio de longitud | Salida tok/s, SGLang mixed chunk / vLLM | TPOT mediano, SGLang mixed chunk / vLLM | P99 ITL, SGLang por defecto / mixed chunk / vLLM |
|---|---|---|---|
| 1.0, longitudes fijas | 182.3 / 181.7 | 73.1 / 76.8 ms | 81 / 203 / 502 ms |
| 0.5, mixtas | 171.8 / 169.6 | 80.8 / 81.4 ms | 363 / 193 / 191 ms |
| 0.0, mixtas | 171.9 / 174.4 | 76.8 / 75.0 ms | 302 / 196 / 202 ms |

**Medimos** que el mixed chunk cerró la brecha. Con longitudes mixtas, SGLang ahora empató con vLLM en rendimiento, tiempo por token, y P99 ITL, y todos los rangos de seeds se solaparon. Contra SGLang sin el flag, el P99 ITL cayó de 363 a 193 ms con 0.5 y de 302 a 196 ms con 0.0. La salida subió cerca de un 8 por ciento.

El flag tuvo un costo con longitudes fijas. El P99 ITL mediano subió de 81 a 203 ms, y las tres seeds se dispersaron de 83 a 349 ms. Cuando llega una ola completa junto, los prefills ahora comparten pasos con los decodes, así que el stream pierde los huecos limpios de antes. El servidor vLLM se quedó peor allí, en 502 ms.

El GB10 con Qwen3-30B-A3B, contra una ejecución por defecto del mismo día, se movió en la misma dirección. Pero cada cambio estuvo dentro de la dispersión de las seeds. Con longitudes mixtas, el P99 ITL mediano fue de 198 a 164 ms con 0.5 y de 214 a 202 ms con 0.0. Con longitudes fijas, fue de 159 a 210 ms. El flag también subió el TTFT mediano con 0.0 de 324 a 442 ms, fuera de la dispersión. Lee el GB10 como una segunda señal débil, no como una segunda prueba.

Aplica una advertencia. La ejecución por defecto de SGLang en la L4 era del 2026-10-18, tres días antes de la ejecución con mixed chunk. Los relojes medianos fueron de 1,425 a 1,508 MHz con el flag y de 1,440 a 1,485 MHz sin él. El reloj no explica la brecha.

Este es un modelo, una GPU, y cuatro cargas de trabajo. Concuerda con los reportes de campo en el punto principal. En un modelo denso con prompts únicos, los motores estuvieron dentro del 3 por ciento en rendimiento en el lazo cerrado hasta 32 usuarios. Bajo carga estuvieron hasta 11 por ciento separados. 

El barrido agrega la parte que una gráfica de rendimiento esconde. Cuando el pool está lleno, eliges entre un primer token rápido y un stream suave, y los dos motores eligieron distinto por defecto. Con longitudes de prompt mixtas, vLLM iba adelante por defecto en rendimiento y suavidad del stream. SGLang aun dio el primer token al mismo tiempo o antes. Un flag de SGLang, `--enable-mixed-chunk`, eliminó esa ventaja.

Para ver por qué un número de GPU difiere de otro, corre la máquina [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu). Lee sus tamaños de pool, tiempos de paso y rendimientos de los resúmenes de esta sección, para la L4 y el GB10. Dice cuándo un ajuste no se midió.

## Nuestra posición

En nuestra L4 con Qwen3-8B y prompts únicos, la elección de motor fue mayormente no una decisión de rendimiento. Fue una decisión de latencia, y la forma del tráfico eligió al ganador. Cuando las peticiones llegaron juntas, con un pool lleno o en olas, SGLang protegió el stream y vLLM el primer token. Cuando llegan prompts de longitudes mixtas una por una, vLLM iba adelante por defecto en rendimiento y suavidad del stream. Con el mixed chunk encendido, SGLang empató.

A 4 peticiones por segundo, más allá del pool lleno, vLLM también dio 11 por ciento más salida en nuestra L4. A 8 por segundo los rangos de las seeds se solaparon. Decide por soporte de modelos, tiempo de arranque, y el hardware que tienes, luego mide tu propia mezcla de longitudes.

Para prefijos repetidos, comprueba que la caché de prefijos esté encendida, luego mide. En nuestra L4, con prefijos que caben en el pool, las dos cachés empataron por debajo de 500 ms. Con la caché apagada, SGLang tomó 14,706 ms y vLLM 13,353 ms. La caché es el resultado, no el motor. Para modelos MoE clase DeepSeek en muchas GPUs, empieza por SGLang, porque ahí es donde los hacen correr en el campo.

Sobre todo, no importes un resultado. Corre el barrido de [la sección 5.1](#s-sglang-benchmark-serving) en tu propia carga de trabajo. Un número publicado te dice qué mecanismo probar, y nada más.

## Los incidentes

**Un resultado de memoria que fue un error de flag.** En [la discusión #17221 de vLLM](https://github.com/vllm-project/vllm/discussions/17221), un usuario vio primero que SGLang usaba 7 GB contra los 21 de vLLM en la A10 {{field vLLM-discussion 2025-04}}. Luego el usuario encontró que el flag que equivale a `--max-model-len` de vLLM es `--context-length`, no `--max-total-tokens`. Con el flag correcto, el uso de memoria fue casi el mismo.

**Un consejo que ya no se parsea.** Reportes de campo de 2026 aconsejan subir el límite del graph de decode con `--cuda-graph-max-bs`. En v0.5.22 ese flag se divide en `--cuda-graph-max-bs-decode` y `--cuda-graph-max-bs-prefill`. **El código** rechaza la ortografía vieja. El parser de argumentos de `sglang serve` se detiene con `ambiguous option: --cuda-graph-max-bs could match --cuda-graph-max-bs-decode, --cuda-graph-max-bs-prefill`. Una receta de tuning está ligada a su versión tan estrechamente como un benchmark.

**El número reciclado.** El par del 29 por ciento del inicio de esta sección fue criticado por DeepInfra el 2026-08-04 por su brecha de versiones {{field DeepInfra 2026-08}}. El autor respondió el 2026-10-14 a que el resultado no transfiere a contexto largo {{field AIMultiple 2026-10}}. El equipo de SGLang hizo una afirmación más grande en 2024: hasta 3.1 veces el rendimiento en Llama-70B {{team 2024-07}}. Ningún reporte independiente encontrado en esta investigación reprodujo una brecha de ese tamaño en un modelo denso con prompts únicos.

```takeaways
- Compara motores con pools KV igualados y relojes de GPU igualados, o nada.
- Lee el P99 ITL junto al TTFT, porque un pool lleno cambia uno por el otro.
- Encuentra la versión y la fecha de SGLang antes de leer cualquier número.
- Casa la forma de la carga de trabajo con la tuya, incluida la parte de prefijo repetido.
- Comprueba que el prefix caching esté encendido en ambos motores antes de compararlos con prompts repetidos.
- Prueba también una rate de llegada fija, porque un lazo cerrado nunca se queda atrás.
- Comprueba que ambos motores corrieron con presupuestos de memoria y flags de contexto igualados.
- Compara la concurrencia de la prueba con el límite del graph de decode para esa GPU.
- Enciende --enable-mixed-chunk en SGLang antes de compararlo con longitudes de prompt mixtas, y prueba también longitudes fijas.
- Etiqueta cada fuente como independiente, nube de GPU, proveedor, competidor, o equipo de SGLang.
- Usa `--cuda-graph-max-bs-decode` en v0.5.22, porque el flag viejo es ambiguo.
```

Sources: python/sglang/srt/arg_groups/memory_hook.py (GPU memory tiers), python/sglang/srt/arg_groups/fields/exec_.py (cuda_graph_max_bs_decode), python/sglang/srt/arg_groups/fields/schedule.py, all at v0.5.22 (baa9befa); the field reports linked in the text, fetched 2026-10-16; aimultiple.com/inference-engines; deepinfra.com/blog/vllm-vs-sglang; lmsys.org/blog/2024-07-25-sglang-llama3; inferencex.semianalysis.com/blog/mi355x-deepseek-v4-pro-sglang-110x-in-26-days. capture/gpu/out-l4/server-h2h-sglang.log, capture/gpu/out-l4/server-h2h-vllm.log, capture/gpu/out-l4/server-h2h-prefix-sglang.log, capture/gpu/out-l4/server-h2h-prefix-vllm.log, capture/gpu/out-l4/server-h2h-rate-sglang.log, capture/gpu/out-l4/server-h2h-rate-vllm.log, capture/gpu/out-l4/server-h2h-waves-vllm.log, capture/gpu/summary/l4.json, capture/gpu/sweep.py (vllm and sglang-h2h configs), capture/gpu/incidents/l4-vllm-flashinfer-jit.txt; capture/gpu/out-l4/server-h2h-prefix-vllm-no-cache.log, capture/gpu/summary/l4.json (prefix.vllm-no-prefix-cache); capture/gpu/out-l4/server-waves-mixed-chunk.log, capture/gpu/summary/l4.json (waves.mixed-chunk), capture/gpu/summary/gb10.json (waves.mixed-chunk, waves.graphs-on-b).
