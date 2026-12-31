# Ajusta el chat para muchos usuarios

> En el chat, la peor brecha entre tokens importa más que el rendimiento, así que vigila el P99 ITL a medida que crecen los usuarios.

Tu servicio de chat transmite sin problemas con pocos usuarios, y tiene brechas largas entre tokens con muchos. Al terminar esta sección puedes mantener el stream estable a medida que crece el número de usuarios.

**Nuestro resultado:** en nuestra L4, unas dos de cada tres peticiones cumplieron nuestra meta de latencia a 16 usuarios, y ninguna a 32. Poner un tope al lote no lo arregló.

## Conoce lo que siente un usuario de chat

Un usuario de chat siente dos números. El primero es el tiempo hasta el primer token (TTFT). El segundo es la brecha entre tokens mientras la respuesta se transmite (ITL). El rendimiento es lo que pagas, pero los usuarios no lo ven.

Vigila el P99 ITL, la peor brecha de cada 100. Una pausa larga en un stream se siente peor que un stream apenas más lento. Fija una meta para los dos números. Nuestra meta era un primer token en menos de 1 segundo y 100 ms o menos por token.

## Ve dónde se rompe el stream

**Medimos** de 1 a 64 usuarios a la vez en nuestra L4 con `Qwen/Qwen3-8B` el 2026-10-21, en [la sesión a clock completo](#l4-sessions). Cada petición enviaba 512 tokens de prompt y pedía 128 tokens, con tres semillas por punto.

| Usuarios, sesión L4 a clock completo | Salida tok/s | TTFT mediano | P99 ITL | Parte de peticiones que cumplieron la meta | Reloj SM mediano |
|---|---|---|---|---|---|
| 8 | 112.8 | 0.25 s | 67 ms | 75% | 1,485 MHz |
| 16 | 201.3 | 0.29 s | 85 ms | 64% | 1,455 MHz |
| 32 | 275.1 | 1.80 s | 613 ms | 0% | 1,275 MHz |
| 64 | 242.3 | 11.18 s | 1,233 ms | 0% | 1,005 MHz |

Hasta 16 usuarios, cada usuario nuevo sumaba salida, y el stream se mantenía estable. Pero a 16 usuarios, una petición de cada tres ya recibía su primer token demasiado tarde. A 32 usuarios, la salida aún subía, pero el P99 ITL creció siete veces y ninguna petición cumplió la meta. El servidor estaba ocupado, y los usuarios esperaron.

### Trata los resultados por debajo de 32 usuarios como afectados por la reutilización de la caché de prefijos

En este barrido usamos un único servidor para todos los niveles de concurrencia sin vaciar la caché de prefijos entre pruebas. Con cada semilla se enviaban primero los mismos prompts. Muchas solicitudes encontraban su prompt en caché y omitían la precarga. El 2026-10-23 repetimos el barrido en la misma L4. Vaciamos la caché antes de cada ejecución y fijamos la frecuencia en 900 MHz. Comparamos los resultados con otra ejecución de la misma sesión sin vaciar la caché:

```listing
title: TTFT mediano con y sin flush de caché, Qwen3-8B en nuestra L4 a 900 MHz
source: capture/gpu/out-l4/load-flushed-vs-unflushed.txt
lang: text
note: Las filas de TTFT mediano. Las líneas de la proporción que cumplió la meta y del P99 ITL están cortadas.
---
median TTFT, flushed against unflushed
users   vLLM                                   SGLang
4       650 / 145 ms (4.5x)                    532 to 645 / 141 ms (3.8 to 4.6x)
8       951 to 978 / 264 to 274 ms (3.6x)      1,174 to 1,273 / 173 to 178 ms (6.6 to 7.3x)
16      1,550 to 1,587 / 294 to 295 ms (5.3x)  1,804 to 1,944 / 218 ms (8.3 to 8.9x)
32      1,982 to 2,084 / 2,012 to 3,091 ms     3,216 to 3,228 / 2,710 to 2,917 ms
…
```

Con el reinicio, el 50 por ciento de las peticiones cumplió nuestra meta a 8 usuarios, contra 75 a 81 por ciento sin él. A 16 usuarios la proporción cayó de unos 65 por ciento a 25 por ciento. El P99 ITL a 16 usuarios fue de 522 ms con el reinicio. En la ejecución sin flush de la misma sesión fue de 82 a 84 ms. A partir de 32 usuarios la cola dominaba, y el reinicio cambiaba poco. Así que el stream se rompe entre 8 y 16 usuarios en esta tarjeta, no entre 16 y 32.

La tabla de arriba se queda como registro de la sesión a clock completo.

Cada paso tiene un presupuesto de 2,048 tokens en esta GPU. Cuando llegan prompts nuevos, sus chunks comparten el paso con los streams activos, así que los streams activos se pausan. [La página del token budget](#s-why-one-token-budget-replaces-a-prefill-phase) explica el orden.

## Conoce lo que hace un tope de secuencias

`--max-num-seqs` fija cuántas peticiones corren a la vez. En la L4 el valor por defecto es 256, y [la página del token budget](#s-keep-long-prompts-from-stalling-short-ones) da la regla para otras GPUs. Lo fijamos en 16 y corrimos la misma barrida:

```figure
id: fig-3-1
kind: chart
title: un tope de 16 secuencias a medida que crecen los usuarios
claim: Un tope de 16 secuencias igualó el valor por defecto hasta 16 usuarios, y a 32 usuarios recortó la salida de 275 a 172 tokens por segundo.
caption: Cada punto es la mediana de tres semillas, y las bandas las abarcan. El tiempo hasta el primer token usa escala log. De capture/gpu/summary/l4.json.
```

| Usuarios, sesión L4 a clock completo | Config | Salida tok/s | TTFT mediano | ITL mediano | P99 ITL | Reloj SM mediano |
|---|---|---|---|---|---|---|
| 32 | default | 275.1 | 1.8 s | 80.5 ms | 613 ms | 1,275 MHz |
| 32 | `--max-num-seqs 16` | 171.8 | 12.3 s | 69.8 ms | 595 ms | 1,365 MHz |

El tope hizo cada stream un poco más suave. Pero la mitad de los usuarios esperó en la cola su primer token, y la salida cayó un 38 por ciento. La ejecución con tope tenía el clock más alto, así que el clock no explica la pérdida. A 64 usuarios, la ejecución con tope cayó a 630 MHz, así que no comparamos esa fila.

Un tope no abre espacio para más usuarios. Solo elige quién espera.

### Prueba un tope a 64 usuarios

A 64 usuarios, el P99 ITL de vLLM en nuestra L4 era de más de un segundo, contra unos 150 ms de SGLang. El 2026-10-23 intentamos cerrar esa brecha con un tope. El clock estaba fijado en 900 MHz, y cada ejecución tenía dos semillas y un reinicio de caché. `--max-num-active-seqs` es un segundo tope en 0.31.0, sobre las peticiones que corren en un paso.

```listing
title: topes a 64 usuarios en nuestra L4, vLLM 0.31.0 contra SGLang 0.5.22
source: capture/gpu/out-l4/admission-cap-64-users.txt
lang: text
note: Filas del archivo de evidencia. Las filas que corrieron muy por debajo del lock están cortadas.
---
config                        median SM clock (s1/s2)   median TTFT       P99 ITL               output tok/s
SGLang default                900 / 900                 19.4 s            143 to 153 ms         225 to 231
…
vLLM default, earlier run     900                       11.8 s            1,359 ms              220
…
--max-num-seqs 32             900 / 795                 17.2 to 20.6 s    1,163 to 1,399 ms     196 to 230
…
--max-num-active-seqs 48      900 / 900                 11.8 s            1,329 to 1,373 ms     215 to 218
…
--max-num-active-seqs 16      795 / 683                 44.8 to 48.8 s    1,133 to 1,139 ms     129 to 136
```

Ningún tope que probamos acercó el P99 ITL de vLLM al valor de SGLang. Con 16 o 32 peticiones activas, el P99 ITL se quedó por encima de 1.1 s. El primer token esperó de 17 a 65 s. Muchas ejecuciones de este bloque corrieron por debajo del lock, y el archivo los lista todos. Así que en esta tarjeta, un tope no arregla las brechas largas a 64 usuarios. Sí lo arregla menos usuarios por réplica.

## Ve lo que hace un pool pequeño

El pool KV también limita a los usuarios. **Medimos** un pool de 6,560 tokens, con `--num-gpu-blocks-override 410` y `--max-model-len 4096`, contra nuestro pool de 24,096 tokens. Ambos corrieron en nuestra L4 el 2026-10-22, en [la sesión con el clock fijado a 900 MHz](#l4-sessions). Fue a 32 usuarios y con dos semillas cada uno.

| Pool, sesión L4 con clock fijo | TTFT mediano | P99 TTFT | Clock SM mediano |
|---|---|---|---|
| 24,096 tokens | 3.1 s | 7.1 s | 881 MHz |
| 6,560 tokens | 31.6 s | 48.0 s | 248 MHz |

Una petición de 640 tokens necesita 640 tokens de pool al final. Así que solo caben unas 10 peticiones a la vez en 6,560 tokens. Las otras 22 esperaron a que terminara una petición activa.

vLLM inicia una petición nueva solo cuando sus bloques caben en el pool. Una petición activa que necesita un bloque nuevo puede expulsar a otra, lo que vLLM cuenta como una preemption. Así que la mayoría de las 32 peticiones esperaron en la cola antes de empezar.

La ejecución con el pool pequeño cayó a unos 250 MHz, por debajo del lock. Un clock 3.6 veces más bajo puede hacer un paso hasta 3.6 veces más lento. El primer token llegó 10 veces más tarde, así que la cola causó la mayor parte de la espera. No compares el rendimiento ni el tiempo por token de estas dos ejecuciones.

## Ajústalo

1. Fija tus metas para el primer token y el tiempo por token.
2. Corre tu propia carga con cada vez más usuarios, y encuentra el último conteo que cumple las dos.
3. Si el uso de la caché KV está cerca de 100 por ciento y las peticiones esperan, el pool es demasiado pequeño. Agrega espacio con [una caché KV FP8](#s-fit-more-users-with-an-fp8-kv-cache), o con [pesos FP8](#s-fit-a-bigger-model-with-fp8-weights). Una longitud máxima más corta no ayuda aquí, porque el pool se queda del mismo tamaño.
4. Si el pool tiene espacio pero el P99 ITL es demasiado alto, la GPU está llena. Agrega una GPU o una réplica. Un tope de secuencias mueve la espera al primer token.

En nuestro DGX Spark, vLLM y SGLang dieron la misma salida a 32 y 64 usuarios. Pero el P99 ITL de vLLM era unas dos veces más alto, 478 contra 220 ms a 32 usuarios. Así que compara también el P99 ITL cuando elijas un engine para chat.

```takeaways
- Vigila el P99 ITL y el primer token, no solo el rendimiento, en el chat.
- En nuestra L4, el stream se rompió entre 16 y 32 usuarios, mientras la salida aún subía.
- Un tope de secuencias mueve la espera al primer token y cuesta salida.
- Un pool KV pequeño hace encolar las peticiones, así que el primer token llega tarde.
```

Sources: capture/gpu/summary/l4.json (load.vllm-b, load.vllm-seqs-16, load.vllm-lock-b, load.vllm-lock-small-pool), capture/gpu/summary/gb10.json (load.vllm, load.sglang), the vLLM source at v0.31.0 (vllm/engine/arg_utils.py, vllm/v1/core/sched/scheduler.py, vllm/v1/metrics/loggers.py), capture/gpu/out-l4/load-flushed-vs-unflushed.txt, capture/gpu/out-l4/admission-cap-64-users.txt.
