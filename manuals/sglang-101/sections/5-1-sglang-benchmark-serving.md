# sglang.benchmark.serving

> Una ejecución de benchmark mide una concurrencia, así que barre la concurrencia hasta que la carga extra deje de agregar rendimiento y solo agregue espera.

Un compañero publica "SGLang hace 255 tokens por segundo en mi laptop" en el canal del equipo. El número es cierto. Vino de nuestra captura. También es inútil por sí solo. El mismo servidor dio ese rendimiento con un primer token mediano de 0.8 s con una carga y 3.9 s con otra. Un número de rendimiento sin la latencia que vino con él no describe nada que un usuario sienta.

Al terminar esta sección puedes correr `sglang.benchmark.serving` con ajustes que puedas defender y leer cada línea de su reporte. Puedes encontrar la rodilla donde más concurrencia deja de pagar. También puedes decir cuáles de tus propios números transferirán a una GPU y cuáles no.

## El comando que corrimos

El servidor es un proceso con el modelo `mlx-community/Qwen3-0.6B-4bit` en el Mac de la captura. Cada ejecución de esta sección habla con este único servidor.

```listing
title: el servidor bajo prueba
source: capture/out/server-default.command.txt
lang: text
note: El comando completo, como lo arrancó el kit de captura.
---
SGLANG_USE_MLX=1 sglang serve --model-path mlx-community/Qwen3-0.6B-4bit --disable-cuda-graph --host 127.0.0.1 --port 30000 --enable-cache-report --enable-metrics --mem-fraction-static 0.4
```

Dos flags de ese comando necesitan una nota. La guía de Apple silicon de SGLang aun pasa `--disable-cuda-graph`, y la ayuda de v0.5.22 lo marca obsoleto a favor de `--cuda-graph-backend-{decode,prefill}=disabled`. En el backend MLX, el decode es greedy salvo que agregues `--mlx-enable-sampling`, así que nuestras ejecuciones midieron la ruta greedy. El benchmark envía temperatura 0 por defecto, así que el cliente y el servidor concuerdan aquí.

El cliente es el módulo de benchmark que viene con SGLang. Lo corrimos tres veces, con un tope de concurrencia de 1, 8, y 32. La ejecución con 8 se ve así:

```bash
python -m sglang.benchmark.serving --backend sglang --port 30000 \
  --dataset-name random --random-input-len 512 --random-output-len 128 \
  --random-range-ratio 1.0 --num-prompts 32 --max-concurrency 8 --seed 7
```

**La ruta cambió.** Las herramientas de benchmark se mudaron al paquete `sglang.benchmark` en 2026-06. `python -m sglang.bench_serving` aun corre como un alias obsoleto que importa el módulo nuevo. `python -m sglang.bench_one_batch` y `python -m sglang.bench_offline_throughput` no corren en v0.5.22. [PR #40795](https://github.com/sgl-project/sglang/pull/40795) eliminó ambos aliases el 2026-09-22 {{code}}. Si un tutorial usa esas dos rutas, fue escrito para un SGLang más viejo, y sus otros flags también son sospechosos.

## Cuatro valores por defecto que cambian el resultado

El cliente hace decisiones antes de medir nada. Cada una cambia el número que reportas, y la mayoría de los benchmarks publicados no dice cuáles conservó.

| Ajuste | Valor por defecto en v0.5.22 | Qué le hace al resultado |
|---|---|---|
| `--random-range-ratio` | 0.0 | Cada longitud se toma de 1 hasta la longitud que pediste, así que el prompt promedio es cerca de la mitad de `--random-input-len` |
| `ignore_eos` | encendido | El servidor ignora el token final, así que cada petición genera exactamente `--random-output-len` tokens |
| `--request-rate` | `inf` | Todas las peticiones se envían en el tiempo 0, y solo `--max-concurrency` las retiene |
| `--warmup-requests` | 1 | Una petición corre antes de que empiece el reloj |

La primera fila es la trampa. Con la ratio por defecto, `--random-input-len 512` da un prompt promedio cerca de 256 tokens. Tu reporte entonces dice 512 y describe la mitad del trabajo. Fijamos la ratio en 1.0, y el reporte lo confirma. 32 prompts de 512 tokens dan `Total input tokens: 16384`. Con `ignore_eos`, la ejecución da `Total generated tokens: 4096`, exactamente 32 veces 128.

**Nuestra posición:** pasa `--random-range-ratio 1.0` cada vez, o escribe la distribución de longitudes junto al resultado. Un benchmark que esconde sus longitudes no se puede comparar con nada.

## Lee el reporte, bloque por bloque

```listing
title: el reporte con un tope de concurrencia de 8
source: capture/out/bench-random-c8.txt
lang: text
note: Recortado de la salida completa. El volcado de argumentos, la barra de progreso, y las filas P90 y P95 están recortadas.
---
============ Serving Benchmark Result ============
Backend:                                 sglang
Traffic request rate:                    inf
Max request concurrency:                 8
Successful requests:                     32
Benchmark duration (s):                  16.02
Total input tokens:                      16384
Total generated tokens:                  4096
Request throughput (req/s):              2.00
Output token throughput (tok/s):         255.63
Peak output token throughput (tok/s):    440.00
Peak concurrent requests:                16
Total token throughput (tok/s):          1278.13
Concurrency:                             7.96
…
Median TTFT (ms):                        785.79
P99 TTFT (ms):                           2180.87
…
Mean TPOT (ms):                          23.02
Median TPOT (ms):                        22.52
…
Median ITL (ms):                         20.35
P99 ITL (ms):                            78.79
Max ITL (ms):                            1948.37
```

La función `calculate_metrics` en el módulo de benchmark computa cada línea. Cinco de ellas son fáciles de leer mal.

**Concurrency:** la suma de la latencia end-to-end de cada petición dividida entre la duración de la ejecución. Es el número promedio de peticiones en progreso, medido después del hecho. Aquí es 7.96 contra un tope de 8. Te dice que se alcanzó el tope, y nada más.

**Peak concurrent requests:** la ejecución se corta en cubos de un segundo, y cada petición cuenta en cada cubo que su intervalo toca. La línea reporta el conteo más grande de un cubo. Dos peticiones que corren una después de otra dentro del mismo segundo ambas cuentan, así que el número puede exceder el tope. Por eso el reporte dice 16 con un tope de 8, y 64 con un tope de 32.

**TTFT:** el tiempo desde enviar la petición hasta recibir el primer chunk en streaming. Contiene el encolamiento, el prefill, y la red.

**TPOT:** para cada petición, el tiempo después del primer token dividido entre los tokens restantes, `(latency - ttft) / (output_len - 1)`. El reporte da la media y los percentiles entre peticiones. **ITL:** cada hueco entre dos chunks en streaming, agrupados entre todas las peticiones. Un chunk con varios tokens cuenta como un hueco.

**Max ITL:** el hueco individual más largo, aquí 1,948 ms. Una petición esperó casi dos segundos entre dos tokens mientras prompts nuevos corrían su prefill. El ITL mediano de 20 ms esconde esa pausa. El P99 de 79 ms muestra parte de ella.

```figure
id: fig-5-1b
kind: structure
title: de qué se computa cada línea del reporte
claim: Concurrency y peak concurrent requests vienen de los timestamps de las peticiones después del run, así que ninguna línea repite el tope que fijaste.
caption: Lee cada fila de izquierda a derecha: la línea del reporte, la fórmula en calculate_metrics, y nuestro valor con un tope de 8. Las cajas oliva son mediciones del cliente. De capture/out/bench-random-c8.txt y el módulo de benchmark en v0.5.22.
```

## El barrido y la rodilla

Una ejecución te dice un punto. Tres ejecuciones con topes de 1, 8, y 32 te dicen la forma.

| Tope | Salida tok/s | TTFT mediano | TTFT P99 | TPOT mediano | Concurrencia |
|---|---|---|---|---|---|
| 1 | 175.15 | 162.98 ms | 270.18 ms | 4.38 ms | 0.99 |
| 8 | 255.63 | 785.79 ms | 2180.87 ms | 22.52 ms | 7.96 |
| 32 | 252.74 | 3917.54 ms | 8262.86 ms | 93.61 ms | 31.94 |

**Medimos** esto en el Mac de la captura. De 1 a 8, el rendimiento de salida sube 46 por ciento y el primer token mediano se vuelve 4.8 veces más lento. De 8 a 32, el rendimiento cae cerca de 1 por ciento. El primer token mediano se vuelve 5 veces más lento, y el tiempo mediano por token se vuelve 4.2 veces más lento.

```figure
id: fig-5-1
kind: comparison
title: el rendimiento se detiene en un tope de 8, la latencia no
claim: Subir el tope de 8 a 32 no agregó rendimiento y volvió el primer token mediano cinco veces más lento.
caption: Izquierda, tokens de salida por segundo en cada tope. Derecha, TTFT mediano en los mismos topes en una escala compartida. Las barras oliva son mediciones del cliente, y el rosa marca el run más allá de la rodilla. De capture/out/bench-random-c1.txt, c8.txt, y c32.txt.
```

La rodilla es el tope después del cual el rendimiento deja de subir. En esta máquina está en 8 o por debajo. Más allá de la rodilla, el servidor no tiene cómputo ocioso que dar. Las peticiones nuevas solo esperan una parte de los mismos pasos de decode. El scheduler en [la sección 2.2](#s-the-scheduler-loop-and-schedule-policy) las acepta de todos modos, porque su límite de admisión en este Mac era `max_running_requests=4096`.

**Lo que transfiere a una GPU.** Los números absolutos no. Un modelo 0.6B en Apple silicon no dice nada sobre un H100. La forma transfirió a los servidores que medimos. Cada uno tuvo una rodilla de latencia. Tras ella, la latencia creció más rápido que el rendimiento, y el límite de admisión por defecto quedó muy por encima.

## El mismo barrido en una GPU, corrido como experimento

Una ejecución en una GPU nos dijo algo falso. El kit de GPU arrancó el servidor por defecto en un NVIDIA GB10 con Qwen3-30B-A3B y corrió cada tope una sola vez.

```listing
title: el servidor bajo prueba en el GB10
source: capture/gpu/out-gb10/server-default.command.txt
lang: text
note: El comando completo, como lo arrancó el kit de GPU.
---
sglang serve --model-path Qwen/Qwen3-30B-A3B-Instruct-2507 --host 127.0.0.1 --port 30000 --enable-cache-report --enable-metrics --mem-fraction-static 0.7
```

Con un tope de 8 la ejecución única reportó un primer token mediano de 677.61 ms. Con un tope de 32 reportó 390.38 ms. Más carga dio un primer token más rápido, y ninguna cola explica eso. Una ejecución es una muestra, y una muestra puede estar mal por razones que nunca ves.

Así que corrimos el barrido como un equipo de modelos corre una comparación de entrenamiento. [Nuestro script de barrido](manuals/sglang-101/capture/gpu/sweep.py) corre cada tope de 1 a 64 tres veces, con seeds 1, 2, y 3. Pasa `--output-details`, así que cada ejecución conserva el TTFT y los huecos de tokens de cada petición. [Nuestro script de resumen](manuals/sglang-101/capture/gpu/summarize.py) reduce las tres ejecuciones de cada punto a la mediana, el valor más bajo, y el más alto.

| Tope | Run único del kit, TTFT mediano | Tres seeds, TTFT mediano (del más bajo al más alto) |
|---|---|---|
| 8 | 677.61 ms | 209.98 ms (de 185.25 a 216.02) |
| 32 | 390.38 ms | 416.37 ms (de 338.06 a 434.64) |

**Medimos** ambos casos en el mismo GB10 con dos servidores distintos. En la prueba individual del kit, la caché admitía 227,243 tokens el 2026-10-17. Durante el barrido admitía 234,600 tokens el 2026-10-16. No volvimos a observar los 677.61 ms en tres ejecuciones adicionales. A partir de un límite de 2, aumentar la concurrencia retrasa la llegada del primer token, como predice el modelo de colas.

Más tarde encontramos la causa del resultado falso en el log del servidor de la ejecución del kit. El kit envió cada ejecución con seed 7 a un servidor, y nunca limpió la caché de prefijos. Con una seed, el cliente envía los mismos primeros prompts en cada ejecución {{code}}. Así que cada ejecución encontró los prompts de la ejecución anterior en la caché:

```listing
title: un run que encontró sus prompts en la caché
source: capture/gpu/out-gb10/server-default.log
lang: text
note: Tres líneas de prefill del run del kit con un tope de 32. Las dos primeras admiten 29 peticiones que necesitan un token nuevo cada una. La tercera es el primer prompt que era nuevo en la caché. Los finales de las líneas están recortados.
---
[2026-10-17 14:23:00] Prefill batch, #new-seq: 14, #new-token: 14, #cached-token: 6879, token usage: 0.07, …
[2026-10-17 14:23:00] Prefill batch, #new-seq: 15, #new-token: 15, #cached-token: 7634, token usage: 0.07, …
[2026-10-17 14:23:47] Prefill batch, #new-seq: 1, #new-token: 510, #cached-token: 2, token usage: 0.01, …
```

**Contamos** las líneas de prefill de cada ejecución del kit. Con un tope de 8, 16 de los 64 prompts estaban en la caché antes de que la ejecución empezara. Con un tope de 32, lo estaban 64 de los 128 prompts, y con un tope de 64, 128 de los 256. Un prompt en caché se salta su prefill, así que su primer token llega rápido. La mitad de las peticiones con un tope de 32 tenía esa ventaja, y un cuarto con un tope de 8. Por eso cayó el primer token mediano.

```figure
id: fig-5-1c
kind: chart
title: rendimiento de salida contra concurrencia en un GB10
claim: Tres seeds por punto coinciden de cerca, así que cada línea es una medición y las brechas entre las líneas son reales.
caption: Lee cada línea de izquierda a derecha, una configuración de servidor por línea. La banda es la más baja y la más alta de tres seeds. Qwen3-30B-A3B, 512 tokens de entrada y 128 de salida. De capture/gpu/summary/gb10.json.
```

La banda más ancha en la figura es EAGLE-3 con un tope de 8, de 86.93 a 107.23 tok/s. Cada otra banda está dentro de cerca de 10 por ciento de su mediana. Con esa dispersión, una brecha de 1.9 veces es real. Con un tope de 64, FP8 dio 440.86 tok/s y BF16 dio 235.38 tok/s. La ejecución sin CUDA graphs yace sobre la línea por defecto, y [la sección 4.1](#s-forwardmode-and-cuda-graphs) explica por qué.

### Una mediana esconde dos poblaciones

`--output-details` escribe el tiempo del primer token de cada petición. Ordenamos todas las peticiones de las tres seeds con un tope de 16 y las graficamos.

```figure
id: fig-5-1e
kind: chart
title: cuantiles de TTFT de tres runs con un tope de 16
claim: Cerca de la mitad de las peticiones esperó varias veces más que la otra mitad, así que la mediana describe a ningún grupo.
caption: Cada línea se dibuja desde 51 cuantiles de las peticiones agrupadas, de la más rápida a la más lenta. La línea rosa marca P90. El eje del tiempo es logarítmico. De los registros por petición en capture/gpu/summary/gb10.json, el barrido de carga con un tope de 16.
```

**Medimos** dos grupos en el GB10. Para BF16, la mitad más rápida de las peticiones tuvo un primer token de 186.3 a 211.8 ms. Desde el percentil 68, las peticiones esperaron 1,639.8 a 1,743.4 ms. La mediana fue 237.6 ms y P90 fue 1,721.5 ms, 7.2 veces más. FP8 tuvo los mismos dos grupos: 122.7 a 139.5 ms para la mitad rápida, y 589.9 a 1,162.2 ms para la mitad lenta.

EAGLE-3 tuvo la mediana más lenta, 579.3 ms, y la cola más corta, 1,007.4 ms en P90. Su tiempo por token tuvo la dispersión más ancha en cambio: 82.8 ms en la mediana y 191.3 ms en P98. El número de tokens de draft aceptados cambia de paso a paso.

**Nuestra lectura de los dos grupos:** la carga de trabajo los hizo. Cada petición pidió exactamente 128 tokens, porque `--random-range-ratio 1.0` fija la longitud. Las peticiones que arrancan juntas terminan juntas, y sus reemplazos llegan juntos. Cada ola luego hace cola para el prefill detrás de las peticiones que le preceden. El tráfico real tiene longitudes mixtas. Si pruebas con longitudes fijas, lee P90 como el costo de una ráfaga, no como el costo de una petición normal.

La caché de prefijos da una segunda lectura, y no podemos descartarla. El barrido también mantuvo un servidor para todas las ejecuciones de una configuración, sin flush. Cada seed envió los mismos primeros prompts en cada tope. Con un tope de 16, 32 de los 64 prompts eran los prompts de la ejecución con tope de 8. Si seguían en el pool, la mitad de las peticiones se saltó su prefill. No conservamos los logs completos del servidor del barrido, así que no podemos contar los aciertos.

Probamos esta lectura en la L4, no en el GB10. El 2026-10-23 corrimos el barrido de carga de Qwen3-8B con un flush antes de cada ejecución y un bloqueo a 900 MHz. Lo comparamos con una ejecución de la misma sesión que no tenía flush:

```listing
title: TTFT mediano con y sin flush, Qwen3-8B en nuestra L4 a 900 MHz
source: capture/gpu/out-l4/load-flushed-vs-unflushed.txt
lang: text
note: Las filas de TTFT mediano. La parte de peticiones que cumplieron el objetivo y las líneas de P99 ITL están recortadas.
---
median TTFT, flushed against unflushed
users   vLLM                                   SGLang
4       650 / 145 ms (4.5x)                    532 to 645 / 141 ms (3.8 to 4.6x)
8       951 to 978 / 264 to 274 ms (3.6x)      1,174 to 1,273 / 173 to 178 ms (6.6 to 7.3x)
16      1,550 to 1,587 / 294 to 295 ms (5.3x)  1,804 to 1,944 / 218 ms (8.3 to 8.9x)
…
```

En la L4, el flush subió el TTFT mediano de SGLang de 4 a 9 veces con 4 a 16 usuarios. El tiempo por token cambió en menos del 10 por ciento. Así que en la L4, la caché hizo la mayor parte del grupo rápido. En el GB10 no repetimos el barrido, así que ambas lecturas quedan abiertas ahí.

### Probamos las waves en una L4

Una lectura es una hipótesis hasta que cambias la variable que culpa. Corrimos Qwen3-8B en una L4 con un tope de 16 y 64 prompts, tres seeds por punto. Solo cambió `--random-range-ratio`, de 1.0 a 0.5 a 0.0.

```listing
title: una ola en la L4 con longitudes fijas
source: capture/gpu/out-l4/server-waves-default.log
lang: text
note: Cinco líneas consecutivas de un run con una ratio de 1.0. Los timestamps se conservan, porque el timing es el punto.
---
[2026-10-17 15:54:33] Prefill batch, #new-seq: 8, #new-token: 4096, #cached-token: 1, token usage: 0.34, #running-req: 1, #queue-req: 0, #pending-token: 513, cuda graph: True, input throughput (token/s): 3509.80
[2026-10-17 15:54:34] Prefill batch, #new-seq: 8, #new-token: 3583, #cached-token: 0, token usage: 0.34, #running-req: 8, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 3503.78
[2026-10-17 15:54:35] Decode batch, #running-req: 16, #token: 8240, token usage: 0.34, cuda graph: True, gen throughput (token/s): 2.62, #queue-req: 0
[2026-10-17 15:54:37] Decode batch, #running-req: 16, #token: 8880, token usage: 0.37, cuda graph: True, gen throughput (token/s): 231.07, #queue-req: 0
[2026-10-17 15:54:40] Decode batch, #running-req: 16, #token: 9520, token usage: 0.40, cuda graph: True, gen throughput (token/s): 229.85, #queue-req: 0
```

La ola está en el log. Solo una petición estaba corriendo, así que quince acababan de terminar juntas, y sus reemplazos llegaron juntos. El scheduler hizo prefill de ellos como dos chunks de hasta 4,096 tokens, y luego los 16 decodificaron juntos.

```figure
id: fig-5-1h
kind: chart
title: Las longitudes fijas cambian un primer token lento por un decode suave
claim: Con longitudes fijas el TTFT mediano fue 1,996 ms y el P99 ITL 82 ms, y con longitudes mixtas fueron 291 ms y 300 ms.
caption: Las líneas sólidas son TTFT mediano y las discontinuas son latencia inter-token P99, tres seeds por punto, en escala logarítmica. El ciruelo es BF16 y el verde es FP8 con una caché KV FP8. De capture/gpu/summary/l4.json.
```

| Ratio | BF16 TTFT mediano | BF16 P99 ITL | FP8 TTFT mediano | FP8 P99 ITL |
|---|---|---|---|---|
| 1.0 | 1,996 ms | 82 ms | 1,526 ms | 55 ms |
| 0.5 | 364 ms | 396 ms | 130 ms | 95 ms |
| 0.0 | 291 ms | 300 ms | 129 ms | 95 ms |

**Medimos** un primer token 6.9 veces más lento con longitudes fijas en BF16, y 11.8 veces más lento en FP8. Las ejecuciones FP8 en las dos ratios tuvieron relojes medianos de 1,185 y 2,040 MHz. Así que parte del factor FP8 es el reloj. Las longitudes mixtas enviaron menos tokens. En la seed 1 enviaron 17,870 tokens de entrada con una ratio de 0.0, contra 32,768 con 1.0. Así que parte de la brecha es menos trabajo.

La caché puede explicar otra parte. En cada seed, la ejecución con 1.0 veio primero y arrancó con la caché vacía. Las ejecuciones con 0.5 y 0.0 vinieron después. Cada uno de sus prompts es la primera parte de un prompt de la ejecución con 1.0. El pool BF16 de 24,094 tokens solo contenía parte de los 32,768 tokens de esa ejecución. El pool FP8 de 142,369 tokens podía contenerlos todos.

Menos trabajo y la caché no explican la otra mitad del resultado. Con longitudes mixtas, el P99 ITL subió de 82 a 300 ms. Los prompts nuevos llegaron uno por uno, y cada prefill detuvo los decodes en marcha. Con longitudes fijas, el prefill ocurrió solo entre waves.

El GB10 dio la misma forma con Qwen3-30B-A3B, tres seeds por punto. Con longitudes fijas, el TTFT mediano BF16 fue de 1,650 ms y el P99 ITL de 169 ms. Con longitudes mixtas, fueron 320 ms y 230 ms. FP8 pasó de 1,050 ms y 92 ms a 188 ms y 127 ms. Dos GPUs y dos modelos muestran el mismo intercambio, así que en ambas máquinas vino de la carga de trabajo, no del hardware.

Las dos configuraciones miden dos servidores distintos. Las longitudes fijas miden ráfagas: un primer token lento y tokens suaves después. Las longitudes mixtas miden tráfico estable: un primer token rápido y paradas en el stream. Mantén `--random-range-ratio 1.0` cuando compares dos builds, porque se repite exactamente. Antes de fijar una meta de latencia a partir de él, corre también tu distribución de longitudes real.

## Reinicia la caché de prefijos entre ejecuciones

La caché de prefijos conserva el KV de prompts anteriores después de que termina una ejecución. Cambia dos cosas en la siguiente ejecución: la velocidad, y a veces la salida greedy, como muestra [la sección 4.6](#s-deterministic-inference-and-logprobs).

Para ver el tamaño del efecto de velocidad, corrimos una carga cuatro veces seguidas con la misma seed. Usamos `Qwen/Qwen3-0.6B`, 64 prompts con un tope de 16, 512 tokens de entrada y 128 de salida. Esto fue en la segunda GPU de nuestro nodo L4, que su dueño comparte y que no tenía reloj fijado. Así que confía en las ratios, no en los tiempos.

```listing
title: TTFT mediano en ms, la misma carga cuatro veces seguidas
source: capture/gpu/out-l4/prefix-cache-flush.txt
lang: text
note: La fila de SGLang del resumen. La fila de vLLM está recortada.
---
engine        fresh   repeat, not flushed   repeat after a flush   repeat, not flushed
SGLang 0.6B   394     82.5                  289                    77
…
```

El repetido sin flush leyó un TTFT mediano cerca de 4.8 veces más bajo que la ejecución nueva. Después de un flush, el TTFT volvió a estar cerca de la ejecución nueva. El tiempo por token cambió en menos del 15 por ciento.

Usa este protocolo para cada ejecución que compares:

1. Inicia cada ejecución con la caché vacía. Pasa `--flush-cache` a `sglang.benchmark.serving`, que llama a `/flush_cache` después de la petición de calentamiento {{code}}. También puedes llamar `POST /flush_cache` tú mismo, o reiniciar el servidor.
2. Comprueba que el flush corrió. El servidor solo hace flush cuando ninguna petición corre ni espera. Si no, la ruta responde con HTTP 400, y el log dice `Cache not flushed because there are pending requests` {{code}}.
3. Usa una `--seed` nueva para cada ejecución, para que el cliente envíe prompts nuevos.
4. Registra los tokens en caché. Lee `sglang:cached_tokens_total` desde `/metrics` antes y después de la ejecución. Con `--enable-cache-report`, cada respuesta estilo OpenAI también da `usage.prompt_tokens_details.cached_tokens`.
5. Escribe el ajuste de la caché y los tokens en caché junto al resultado.

Nuestro kit y nuestros barridos no siguieron este protocolo. Sola la primera ejecución de cada seed en cada servidor arrancó con la caché vacía. Los números de TTFT posteriores en esta página pueden ser demasiado bajos. Sobre todo en el GB10, cuyo pool contenía cada prompt que enviamos. El tiempo por token está menos expuesto, porque un acierto de caché quita el trabajo de prefill y deja el trabajo de decode igual.

## El goodput encuentra la rodilla que esconde el rendimiento

En el GB10, el rendimiento BF16 aun sube con un tope de 64, porque el pool KV contiene 234,600 tokens. Una curva de rendimiento sin rodilla no te dice dónde detenerte. Un objetivo de latencia sí.

**Goodput:** el número de peticiones por segundo que terminan dentro del objetivo de latencia. Nuestro script de resumen cuenta una petición cuando su primer token llega en menos de 1 s. También exige un tiempo medio por token por debajo de 100 ms.

| Tope | Goodput BF16 | TPOT mediano BF16 | Goodput FP8 | TPOT mediano FP8 |
|---|---|---|---|---|
| 4 | 0.44 req/s | 71.01 ms | 0.80 req/s | 38.60 ms |
| 8 | 0, y hasta 0.04 en una seed | 102.21 ms | 1.07 req/s | 54.96 ms |
| 16 | 0 | 154.24 ms | 1.10 req/s | 81.90 ms |
| 32 | 0 | 201.91 ms | 0 | 104.12 ms |

El goodput BF16 es más alto con un tope de 4. Desde un tope de 8, la petición mediana toma más de 100 ms por token, así que el goodput es 0. El rendimiento con ese tope es 74.11 tok/s y aun sube. FP8 sostiene el objetivo hasta un tope de 16. **Nuestra posición:** elige el tope desde el goodput con tu propio objetivo, y usa la curva de rendimiento solo para explicarlo.

Un tope es un lazo cerrado. Cada cliente espera su respuesta antes de enviar la siguiente petición, así que el servidor nunca puede recibir más trabajo del que termina. Los usuarios reales no se esperan entre sí. `--request-rate` envía peticiones con llegadas de Poisson en cambio, y la cola crece cuando el servidor es más lento que las llegadas. Corrimos el mismo modelo de 0.5 a 16 peticiones por segundo, tres seeds cada una.

```figure
id: fig-5-1d
kind: chart
title: peticiones servidas y peticiones servidas dentro del objetivo, contra la carga ofrecida
claim: FP8 sirvió 1.03 peticiones por segundo dentro del objetivo con 1 ofrecida, y BF16 sirvió casi ninguna petición dentro del objetivo en ninguna rate.
caption: Las líneas discontinuas son peticiones completadas por segundo. Las sólidas son peticiones que cumplieron el objetivo, con el rango de tres seeds como banda. El verde es FP8 con una caché KV FP8, el ciruelo es BF16. De capture/gpu/summary/gb10.json, el barrido de rate.
```

**Medimos** esto en el GB10. A 0.5 peticiones por segundo, BF16 ya tenía un tiempo mediano por token de 177.5 ms. Las llegadas se solapan: a 0.52 peticiones por segundo, con 128 tokens a 177.5 ms, cerca de 12 peticiones comparten cada paso de decode. Solo 0.07 peticiones por segundo cumplieron el objetivo. FP8 cumplió el objetivo en cada petición hasta 1 por segundo, luego cayó a 0.17 con 2.

A 16 por segundo, BF16 completó 3.88 peticiones por segundo, y su primer token P99 tomó 55,640.4 ms. FP8 completó 8.26. El reloj de GPU se mantuvo en 2,496 MHz hasta 4 peticiones por segundo. A 16, la GPU alcanzó 89 C y pasó el 7.3 por ciento de las muestras en frenado térmico. El último punto de BF16 mide una GPU caliente tanto como una cola llena.

Corrimos el mismo lazo abierto en una L4 de 24 GB con Qwen3-8B, con el enfriamiento hasta 72°C antes de cada ejecución.

```figure
id: fig-5-1g
kind: chart
title: el mismo lazo abierto en una L4 de 24 GB
claim: En la L4, FP8 sirvió 3.18 peticiones por segundo dentro del objetivo con 4 ofrecidas, y BF16 no sirvió ninguna dentro del objetivo desde 4 ofrecidas.
caption: Las líneas discontinuas son peticiones completadas por segundo. Las sólidas son peticiones que cumplieron el objetivo, con el rango de tres seeds como banda. El verde es FP8 con una caché KV FP8, el ciruelo es BF16. De capture/gpu/summary/l4.json, el barrido de rate.
```

**Medimos** una forma distinta en la tarjeta más pequeña. Ambos servidores cumplieron la meta para cada petición hasta 1 por segundo. BF16 sostuvo 0.88 dentro de la meta con 2 ofrecidas y ninguna desde 4. FP8 sostuvo 3.18 dentro de la meta con 4 ofrecidas, tres veces el mejor punto de BF16. El servidor FP8 también tenía un pool de 142,369 tokens contra 24,094 para BF16. Desde 4 ofrecidas, el pool BF16 era el límite.

Pasado su pico, BF16 completó menos peticiones conforme ofrecíamos más: 2.01 por segundo con 4, 1.91 con 8, y 1.62 con 16. La telemetría muestra por qué. El reloj SM mediano cayó de 1,320 MHz con 4 ofrecidas a 465 MHz con 16. Con 16, el 70 por ciento de las muestras mostró ralentización térmica. En nuestra L4 con enfriamiento pasivo, la sobrecarga costó rendimiento además de latencia.

## Comprueba al cliente con rates altas

`sglang.benchmark.serving` envía cada petición desde un solo proceso Python con asyncio {{code}}. Un estudio de 2026 sobre clientes de benchmark encontró que un cliente así agrega su propia cola con rates altas de petición. El cliente entonces reporta un TTFT y un TPOT más altos de lo que el servidor hizo. El estudio usa en cambio un cliente que corre en varios procesos.

No medimos este efecto. Nuestro lazo abierto se detuvo en 16 peticiones por segundo, y no registramos el uso de CPU del cliente. Antes de confiar en un TTFT con una rate alta, compara un proceso cliente con dos procesos que envíen la mitad de la rate.

## Compara dos clients en un servidor

Nuestras tablas de barrido vinieron de `sglang.benchmark.serving` con temperatura 0, su valor por defecto. Otro cliente puede leer un número distinto del mismo servidor. Corrimos tres clientes contra un servidor vLLM 0.31.0 con `Qwen/Qwen3-0.6B` el 2026-10-23. Eran este cliente con `--backend vllm`, `vllm bench serve`, y su versión en Rust. La GPU fue la segunda L4 compartida de nuestro nodo. Su reloj estaba con throttling, pero se mantuvo entre 420 y 495 MHz en cada ejecución.

```listing
title: TTFT mediano en ms de tres clientes, dos rondas cada uno
source: capture/gpu/out-l4/bench-client-bias.txt
lang: text
note: Las filas con temperatura 0 de la tabla de TTFT. Las filas con temperatura 0.7 y la tabla de rendimiento están recortadas.
---
users   temperature   SGLang client    vllm bench       vllm bench, Rust
1       0             154, 164         149, 150         144, 144
…
16      0             1,077, 1,045     1,033, 1,027     1,088, 1,038
…
64      0             1,688, 1,838     1,624, 1,667     1,674, 1,789
```

- Nuestro client leyó un TTFT mediano del 3 al 10 por ciento más alto que `vllm bench serve`. Con 16 y 64 usuarios, leyó un rendimiento de salida del 2 al 8 por ciento más bajo. Con un usuario, una de sus rondas leyó un rendimiento más alto que todas las demás, así que no damos allí brecha.
- Las versiones en Python y en Rust de `vllm bench serve` coincidieron dentro del ruido.
- Los clients envían tokens de prompt distintos desde sus conjuntos random, así que parte de una brecha pequeña puede venir de los prompts.
- La temperatura 0.7 elevó el TPOT mediano sobre la temperatura 0. Estuvo del 10 al 13 por ciento más alta con un usuario, y del 3 al 6 por ciento con 16 y 64 usuarios.

Así que una brecha de unos pocos puntos porcentuales entre dos números publicados puede venir solo del client. Reporta el client y la temperatura con cada resultado.

## Registra el reloj de GPU con cada ejecución

Nuestro primer barrido en una NVIDIA L4 reportó que los CUDA graphs no hacían nada. El tiempo mediano por token con un tope de 1 fue 103.4 ms con graphs y 103.4 ms sin ellos. Las tres seeds en ese tope dieron de 10.0 a 14.9 tok/s, una dispersión de la mitad de la mediana. Luego leímos `nvidia-smi` durante el barrido.

```listing
title: la L4 durante el primer barrido
source: capture/gpu/incidents/l4-thermal-throttle.txt
lang: text
note: La fila de encabezado y la fila de la GPU que corrió el barrido.
---
index, temperature.gpu, power.draw [W], power.limit [W], clocks.current.sm [MHz], clocks.max.sm [MHz], clocks_event_reasons.active, clocks_event_reasons.sw_thermal_slowdown, clocks_event_reasons.hw_thermal_slowdown, clocks_event_reasons.sw_power_cap, utilization.gpu [%]
0, 87, 58.36 W, 72.00 W, 360 MHz, 2040 MHz, 0x0000000000000020, Active, Not Active, Not Active, 100 %
```

La GPU estaba a 87 C con frenado térmico de software activo, y su reloj SM era 360 MHz de 2040. La L4 es una tarjeta de 72 W con enfriamiento pasivo, y la segunda tarjeta del chasis corría otro trabajo al mismo tiempo. Habíamos medido una GPU caliente, y el servidor debajo de ella no era la causa.

Ahora el script de barrido muestrea `nvidia-smi` una vez por segundo en un archivo `.gpu.csv` junto a cada ejecución. Antes de cada ejecución espera hasta 900 s a que la GPU enfríe por debajo del límite `--cool`, 65 C por defecto. La L4 en este chasis corre caliente, así que corrimos con `--cool 72`. El script de resumen agrega por punto el reloj SM mediano, la temperatura más alta y la parte con bit de frenado térmico. El barrido de carga del GB10 en [la figura 5.1c](#fig-5-1c) corrió antes de agregar el muestreador. Sus bandas cerradas son la única comprobación sobre él.

Corrimos el barrido de la L4 de nuevo con el mismo comando y el enfriamiento. El barrido con throttling es la línea rosa en la siguiente figura.

```figure
id: fig-5-1f
kind: chart
title: el mismo servidor en la misma L4, medido caliente y medido con enfriamiento
claim: El barrido caliente reportó hasta 28 por ciento menos rendimiento que el barrido enfriado, con el mismo comando en la misma tarjeta.
caption: El azul es el barrido con enfriamiento hasta 72 C y el reloj registrado, y el rosa es el primer barrido sin telemetría. Las bandas son el rango de tres seeds. Qwen3-8B, 512 tokens de entrada y 128 de salida. De capture/gpu/summary/l4.json y capture/gpu/summary/l4-throttled.json.
```

**Medimos** la diferencia en la L4. Con un tope de 32, el barrido enfriado dio 270.11 tok/s y el barrido caliente dio 194.16 tok/s. Con un tope de 1, el tiempo mediano por token fue 60.16 ms contra 103.38 ms.

Las ejecuciones enfriadas tampoco están a velocidad completa. Su reloj SM mediano fue de 1,080 a 1,515 MHz de 2,040. Con topes de 1 y 64, la peor seed aun tenía el 41 al 49 por ciento de muestras con bit térmico activado. El enfriamiento quita el peor error, y el reloj registrado te dice cuánto queda.

**Nuestra posición:** un benchmark sin el reloj y la temperatura de cada ejecución no es evidencia. Lee el reloj primero, luego el rendimiento.

## Nuestra posición

Reporta la concurrencia más alta que aun cumple tu objetivo de latencia, con su rendimiento, TTFT y TPOT p50 y p99. "255 tok/s con un tope de 8, con un primer token mediano de 0.79 s" es un resultado. "255 tok/s" es un eslogan.

Luego aplica la rodilla fuera del motor. El límite propio del motor se fija desde la memoria, y la memoria se agota mucho después de que la latencia es inaceptable. Pon el tope en tu cliente, tu gateway, o `--max-running-requests`, y dimensiona desde el barrido.

## El incidente: un script escrito a mano

[El issue #3196](https://github.com/sgl-project/sglang/issues/3196) reportó 13 tok/s para DeepSeek V3 en ocho GPUs H200, contra 60 tok/s de la API de DeepSeek {{issue #3196}}. Otro usuario alcanzó 33 tok/s en dos nodos H100. El script de medición contaba palabras divididas por espacios e incluía el tiempo del primer token en la rate. Una palabra no es un token, y el TTFT no es tiempo de decode. Así que el script reportó menos de lo que el servidor hacía. La solución fue medir con el cliente de benchmark, que cuenta tokens y mantiene el TTFT y el TPOT separados.

```takeaways
- Corre `python -m sglang.benchmark.serving`, nunca un bucle de timing escrito a mano.
- Pasa `--random-range-ratio 1.0` o declara la distribución de longitudes que usaste.
- Prueba tu mezcla real de longitudes antes de fijar un objetivo de latencia, porque las longitudes fijas forman olas.
- Barre al menos tres topes de concurrencia y grafica el rendimiento contra el TTFT mediano.
- Reporta el rendimiento solo junto con el TTFT y el TPOT p50 y p99 en el mismo tope.
- Lee Concurrency como un promedio alcanzado y Peak concurrent requests como un conteo por segundo.
- Aplica la rodilla en tu cliente o gateway, porque el motor admite mucha más.
- Corre cada punto con tres seeds y grafica el resultado más bajo y el más alto.
- Elige el tope de concurrencia desde el goodput con tu objetivo de latencia.
- Registra el reloj SM y la temperatura con cada run, y repórtalos.
- Deja de lado los runs por debajo de un piso de reloj.
- Pasa --flush-cache, o llama a POST /flush_cache, antes de cada run que compares, y registra los tokens en caché.
- Divide el cliente en varios procesos antes de confiar en el TTFT con una rate alta de petición.
- Reporta el cliente y la temperatura con cada resultado, y mantén ambos fijos.
```

Sources: python/sglang/benchmark/serving.py (calculate_metrics, argument defaults, flush_server_cache, --flush-cache, the asyncio client), python/sglang/benchmark/datasets/common.py (compute_random_lens), python/sglang/benchmark/datasets/random.py (sample_random_requests), python/sglang/srt/entrypoints/http_server.py (flush_cache), python/sglang/srt/managers/scheduler.py (flush_cache), python/sglang/srt/observability/metrics_collector.py (cached_tokens_total), python/sglang/srt/entrypoints/openai/usage_processor.py, python/sglang/bench_serving.py, PR #40795, all at v0.5.22 (baa9befa); capture/out/serve-help.txt, capture/out/server-default.command.txt, capture/out/server-default.log, capture/out/bench-random-c1.txt, capture/out/bench-random-c8.txt, capture/out/bench-random-c32.txt; capture/gpu/sweep.py, capture/gpu/summarize.py, capture/gpu/summary/gb10.json, capture/gpu/summary/l4.json, capture/gpu/summary/l4-throttled.json, capture/gpu/out-gb10/server-default.command.txt, capture/gpu/out-gb10/bench-random-c8.txt, capture/gpu/out-gb10/bench-random-c32.txt, capture/gpu/incidents/l4-thermal-throttle.txt; issue #3196. capture/gpu/out-l4/server-waves-default.log, capture/gpu/out-l4/waves-default-input-tokens.txt, capture/gpu/out-gb10/server-pools.log, capture/gpu/out-gb10/server-default.log, Chandrasekar and Kramberger, Identifying and Mitigating Systemic Measurement Bias in Production LLM Inference Benchmarks, arXiv 2605.24217 (2026-05), capture/gpu/out-l4/prefix-cache-flush.txt, capture/gpu/out-l4/bench-client-bias.txt, capture/gpu/out-l4/load-flushed-vs-unflushed.txt
