# Haz un benchmark de tu servidor en 15 minutos

> Un solo sweep de concurrencia encuentra el punto donde tu latencia empieza a crecer, y cuatro valores por defecto cambian el resultado.

Cambiaste un flag y quieres saber si ayudó. Al terminar esta sección puedes correr un sweep de concurrencia, encontrar el salto de latencia, y evitar los cuatro errores que hacen que dos runs no coincidan.

**Nuestro resultado:** en nuestra L4, la salida alcanzó su pico cerca de 275 tokens por segundo a 32 usuarios y cayó a 64 usuarios.

## Corre un sweep

Nuestras tablas vinieron del benchmark client de SGLang 0.5.22, no del client de vLLM, a temperature 0. Usamos un solo client para los dos engines, para que [la página de engines](#s-decide-between-vllm-and-sglang) compare los engines con un solo método. Para comparar tu GPU con nuestra tabla, usa el mismo client. Instálalo en un entorno virtual aparte, para que no cambie tu instalación de vLLM:

```bash
uv venv bench --python 3.12 --seed
source bench/bin/activate
uv pip install sglang==0.5.22
```

Arranca el servidor vLLM en un terminal. En un segundo terminal, corre el client una vez por cada concurrencia. Este es el comando que hizo nuestra tabla:

```bash
for c in 1 2 4 8 16 32 64; do
  python -m sglang.benchmark.serving --backend vllm --port 8000 \
    --dataset-name random --random-input-len 512 --random-output-len 128 --random-range-ratio 1.0 \
    --max-concurrency $c --num-prompts $((c * 4 > 16 ? c * 4 : 16)) --seed 1 \
    --output-file sweep-c$c.jsonl --output-details
done
```

Corrimos el loop tres veces, con `--seed 1`, `2`, y `3`, y reportamos la mediana. Con `--backend vllm`, el client envía cada petición a `/v1/completions`. Envía primero una petición de warmup, y le dice al servidor que ignore el token de fin de secuencia, así cada respuesta tiene los 128 tokens completos.

Cada run imprime un resumen con cuatro números. Son el rendimiento de salida, el tiempo hasta el primer token (TTFT), el tiempo por token de salida (TPOT), y la latencia entre tokens (ITL). Mantén los cuatro números juntos. Un número de rendimiento solo esconde la latencia que sienten tus usuarios.

## Lee la rodilla

**Rodilla (knee):** la concurrencia donde la latencia empieza a subir rápido mientras la salida deja de subir. Pasada la rodilla, más usuarios reciben respuestas más lentas y el servidor escribe casi ningún token extra.

Aquí está el sweep de nuestra L4 con `Qwen/Qwen3-8B` en BF16, corrido el 2026-10-21 en [la sesión a clock completo](#l4-sessions). Cada número es la mediana de tres semillas. El pool era de 24,096 tokens.

| Usuarios, sesión L4 a clock completo | Salida tok/s | TTFT mediano | TPOT mediano | P99 ITL | Clock SM mediano |
|---|---|---|---|---|---|
| 1 | 13.5 | 191 ms | 60.4 ms | 105 ms | 1,275 MHz |
| 8 | 112.8 | 253 ms | 65.8 ms | 67 ms | 1,485 MHz |
| 16 | 201.3 | 288 ms | 69.5 ms | 85 ms | 1,455 MHz |
| 32 | 275.1 | 1,800 ms | 101.8 ms | 613 ms | 1,275 MHz |
| 64 | 242.3 | 11,181 ms | 129.2 ms | 1,233 ms | 1,005 MHz |

Hasta 16 usuarios, cada usuario nuevo suma salida, y el tiempo por token sube solo de 60 a 70 ms. En esta tabla, el primer token mediano va de 0.3 s a 1.8 s entre 16 y 32 usuarios. El P99 ITL va de 85 a 613 ms.

No tomes ese salto como la rodilla. Este sweep no reinició la caché de prefijos entre conteos de usuarios, y cada semilla enviaba los mismos prompts primeras en cada conteo. Por debajo de 32 usuarios, muchas peticiones encontraron su prompt en la caché. Corrimos el sweep de nuevo el 2026-10-23 con un reinicio antes de cada run, con el clock fijado en 900 MHz:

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

Con el reinicio, el primer token mediano subió en cada paso. Fue de unos 0.65 s a 4 usuarios, 1.0 s a 8, y 1.6 s a 16. El P99 ITL saltó de unos 70 ms a 8 usuarios a 522 ms a 16. Así que en esta tarjeta la rodilla está entre 8 y 16 usuarios. La caché la escondía. Escoge tu concurrencia de producción por debajo de la rodilla que midas con un reinicio.

A 64 usuarios, la salida cayó. Dos causas se solapan aquí. Con 640 tokens cada uno, 64 usuarios necesitan más del pool de 24,096 tokens, así que las peticiones esperaron. La GPU también hizo throttle, con un clock mediano de 1,005 MHz contra 1,455 a 16 usuarios. Nuestro sweep no puede separar las dos.

```figure
id: fig-5-1
kind: chart
title: el pico de rendimiento del sweep viejo
claim: Sin un reinicio de caché, la salida alcanzó su pico en 275 tokens por segundo a 32 usuarios, que es el pico de rendimiento y no la rodilla de latencia.
caption: Los usuarios se duplican en cada paso del eje. La banda abarca el run más bajo y el más alto de tres runs. La figura y la tabla muestran el mismo sweep del 2026-10-21, que no tuvo reinicio de caché. La rodilla de latencia con un reinicio está entre 8 y 16 usuarios, como dice el texto. De capture/gpu/summary/l4.json.
```

## Avoid the four mistakes

1. **Reusing a warm cache.** With the random dataset and a fixed seed, a second run sends the same prompts. The prefix cache then serves part of them, and the second run looks faster. The next section gives the protocol.
2. **Letting the model stop early.** Without `--ignore-eos`, some answers end before the output length. The run then measures fewer tokens than you asked for.
3. **Skipping the warmup.** The first requests after a start pay for compiled kernels and cold caches. Use `--num-warmups` or send a few requests before you measure.
4. **Ignoring the clock.** A GPU that throttles or that other work shares runs slower. Record `nvidia-smi --query-gpu=clocks.sm,temperature.gpu --format=csv -l 1` during the run. Compare two runs only at similar clocks.

## Reinicia la caché de prefijos entre runs

La caché de prefijos conserva los bloques KV de prompts anteriores. Cambia dos cosas entre runs: la velocidad, y a veces la salida de una petición greedy. [La página de reproducibilidad](#s-get-reproducible-outputs) muestra el efecto en la salida.

Para ver el efecto de velocidad, corrimos una carga dos veces con la misma semilla y sin reinicio. Fue en la segunda GPU de nuestro nodo L4 el 2026-10-22 y 2026-10-23. Usamos `Qwen/Qwen3-0.6B`, 64 prompts a 16 usuarios, 512 tokens de entrada y 128 de salida. Esa GPU se comparte con su dueño y no tenía clock lock, así que confía en la razón y no en los tiempos.

```listing
title: TTFT mediano en ms, la misma carga cuatro veces seguidas
source: capture/gpu/out-l4/prefix-cache-flush.txt
lang: text
note: La fila de vLLM del resumen. La fila de SGLang está cortada.
---
engine        fresh   repeat, not flushed   repeat after a flush   repeat, not flushed
…
vLLM 0.6B     925     148                   1,163                  184
```

La repetición sin reinicio leyó un TTFT mediano unas 6 veces más bajo que el run fresco. Después de un reinicio, el TTFT volvió al nivel del run fresco. El tiempo por token cambió menos de 15 por ciento, porque un acierto de caché quita trabajo de prefill y deja el trabajo de decode igual.

Usa este protocolo para cada run que compares:

1. Arranca cada run con la caché vacía. Reinicia el servidor, o llama a `POST /reset_prefix_cache`. Esa ruta existe solo con `VLLM_SERVER_DEV_MODE=1`, y un servidor en ese modo no se debe exponer.
2. Usa una `--seed` nueva para cada run, para que el dataset random envíe prompts nuevos.
3. Registra los tokens en caché. Lee `vllm:prefix_cache_hits_total` y `vllm:prefix_cache_queries_total` antes y después del run.
4. Para un conteo en cada respuesta, arranca el servidor con `--enable-prompt-tokens-details`. Luego lee `usage.prompt_tokens_details.cached_tokens` en cada respuesta.
5. Escribe la opción de caché y los tokens en caché junto al resultado.

`vllm bench sweep serve` reinicia las cachés del servidor entre sus runs por ti.

## Choose a closed loop or a fixed rate

`--max-concurrency` keeps a fixed number of users busy. When the server slows down, the users send their next request later, so the load drops by itself. This closed loop never falls behind.

`--request-rate` sends requests at a fixed rate, whether the server keeps up or not. Past the rate the server can serve, the queue grows, and the first token takes longer with every request. Real traffic behaves more like a fixed rate. Run both before you set a capacity limit.

## Use the vLLM client

vLLM tiene su propio client, `vllm bench serve`. Reporta los mismos cuatro números, y no necesita una segunda instalación. En 0.31.0, `VLLM_USE_RUST_BENCH=1` corre una versión en Rust del mismo client. Este loop corre el mismo sweep con él:

```bash
for c in 1 2 4 8 16 32 64; do
  vllm bench serve --model Qwen/Qwen3-8B \
    --dataset-name random --random-input-len 512 --random-output-len 128 \
    --max-concurrency $c --num-prompts $((c * 4 > 16 ? c * 4 : 16)) \
    --seed $c --ignore-eos --num-warmups 2 \
    --save-result --result-filename sweep-c$c.json
done
```

Corrimos este loop tal como está escrito el 2026-10-23, con `Qwen/Qwen3-8B-FP8` en la segunda GPU compartida de nuestro nodo L4. Cada run terminó y escribió su archivo de resultado. La GPU hizo throttle, así que no damos números de ese run.

Corrimos tres clients contra un servidor vLLM con `Qwen/Qwen3-0.6B` el 2026-10-23: el client de SGLang, `vllm bench serve`, y su versión en Rust. Fue la segunda GPU compartida de nuestro nodo L4. Su clock hizo throttle, pero se quedó en 420 a 495 MHz en cada run. Reiniciamos la caché antes de cada run y alternamos los clients en dos rondas.

```listing
title: salida tok/s de tres clients, dos rondas cada uno
source: capture/gpu/out-l4/bench-client-bias.txt
lang: text
note: Las filas a 64 usuarios de la tabla de rendimiento. Las otras filas y la tabla de TTFT están cortadas.
---
users   temperature   SGLang client    vllm bench       vllm bench, Rust
…
64      0             359, 348         379, 377         371, 365
64      0.7           331, 343         360, 363         356, 353
```

- **Los dos clients de vLLM coincidieron.** Las versiones en Python y en Rust de `vllm bench serve` dieron los mismos números dentro del ruido a 1, 16, y 64 usuarios.
- **El client de SGLang leyó un servidor más lento.** Su TTFT mediano fue 3 a 10 por ciento más alto que `vllm bench serve`. A 16 y 64 usuarios, su rendimiento de salida fue 2 a 8 por ciento más bajo. Con un usuario, una de sus rondas leyó un rendimiento más alto que todas las demás rondas, así que no damos una brecha de rendimiento ahí.
- **Los prompts difieren.** Los dos clients envían tokens de prompt diferentes desde sus datasets random, así que parte de una brecha pequeña puede venir de los prompts.
- **La temperature cambia el resultado.** La temperature 0.7 subió el TPOT mediano sobre la temperature 0. Fue 10 a 13 por ciento más alta con un usuario, y 3 a 6 por ciento más alta a 16 y 64 usuarios.

Así que nuestras tablas, del client de SGLang a temperature 0, pueden leer unos pocos puntos más lento que un run con `vllm bench serve`. Escoge un client y una temperature, y mantenlos para cada run que compares.

```takeaways
- Barre la concurrencia con un solo client, y lee rendimiento, TTFT, TPOT, e ITL juntos.
- Usa una semilla nueva para cada run, ignora el token de fin, y calienta primero.
- Reinicia la caché de prefijos y registra los tokens en caché para cada run que compares.
- Registra el clock de GPU, y compara runs solo con clocks similares.
- Corre una rate de peticiones fija además de un loop cerrado antes de fijar un límite de capacidad.
- Escribe el client y la temperature junto a cada resultado.
```

Sources: vLLM documentation at v0.31.0 (docs/benchmarking/cli.md, docs/benchmarking/sweeps.md), the vLLM source at v0.31.0 (vllm/benchmarks/serve.py), capture/gpu/summary/l4.json (load.vllm-b), the sweep tool of the SGLang 101 manual (capture/gpu/sweep.py), the SGLang 0.5.22 benchmark client source (python/sglang/benchmark/serving.py, python/sglang/benchmark/datasets/random.py), capture/gpu/out-l4/prefix-cache-flush.txt, capture/gpu/out-l4/bench-client-bias.txt, capture/gpu/out-l4/livecheck-2026-10-23.txt, capture/gpu/out-l4/load-flushed-vs-unflushed.txt.
