# Operar SGLang

> Corre SGLang de manera que un reinicio cueste segundos y no tire ninguna petición: fija la imagen, conserva los kernels compilados, señaliza solo el proceso principal, y ajusta en un orden medido.

El primer incidente de producción con un motor de serving nuevo rara vez trata de tokens por segundo. Una actualización rodante mata diez peticiones a mitad de sus respuestas. Un pod nuevo tarda cuatro minutos en estar listo, así que el autoscaler arranca tres más. Una sonda de liveness se agota bajo carga y reinicia el pod más ocupado. Ninguna de estas aparece en un benchmark, y todas cuestan más que un kernel lento.

Al terminar esta sección puedes elegir una etiqueta de imagen y mantener el arranque corto. Puedes conectar las sondas de salud a los endpoints correctos y detener un servidor sin perder trabajo. También puedes cambiar ajustes en el orden que midió este manual, y leer tres reportes de producción por lo que cada uno enseña.

## Fija la imagen que corres

El equipo de SGLang publica imágenes en Docker Hub como `lmsysorg/sglang`. En v0.5.22 la etiqueta `latest` contiene el lanzamiento estable más nuevo, y `latest-runtime` contiene una imagen más pequeña del mismo lanzamiento {{docs}}. Las etiquetas nightly siguen `main`. Las imágenes contienen solo CUDA 13. La documentación nombra `lmsysorg/sglang:v0.5.19-cu129` como la última etiqueta CUDA 12, así que un host con un driver más viejo necesita esa etiqueta o una actualización de driver.

El comando de arranque documentado le da al contenedor un segmento de memoria compartida grande y el namespace IPC del host:

```bash
docker run -it --gpus all \
  --shm-size 32g \
  -p 30000:30000 \
  -v "$HF_CACHE_DIR:/root/.cache/huggingface" \
  --ipc=host \
  lmsysorg/sglang:latest bash
```

**Nuestra posición:** nunca despliegues `latest`. SGLang etiquetó v0.5.20, v0.5.21, y v0.5.22 dentro de cuatro semanas, del 2026-09-18 al 2026-10-13, y cada lanzamiento cambió valores por defecto que este manual mide. Una etiqueta fijada como `v0.5.22` convierte una regresión en una elección que hiciste. La etiqueta `latest` la convierte en algo que te pasó en un reinicio.

## What pip install leaves out

La imagen existe por una razón que un pip install esconde. **Medimos** esto en un host con dos GPUs NVIDIA L4, Ubuntu 24.04, un driver, y sin toolkit CUDA. `pip install sglang==0.5.22` terminó sin error. El primer `sglang serve` falló entonces, y también los siguientes tres, cada uno por una razón nueva:

```listing
title: cuatro arranques, cuatro piezas faltantes
source: capture/gpu/incidents/l4-toolchain-failures.txt
lang: text
note: La primera línea de error de cada intento. Las líneas repetidas y las barras de progreso están recortadas.
---
=== attempt: out-l4-nopyheaders/server-default.log
<site-packages>/triton/backends/nvidia/driver.c:9:10: fatal error: Python.h: No such file or directory
…
=== attempt: out-l4-nonvcc/server-default.log
[2026-10-16 14:21:19] RuntimeError: Could not find nvcc and default cuda_home='/usr/local/cuda' doesn't exist
…
=== attempt: out-l4-jitmismatch/server-default.log
…
<site-packages>/flashinfer/data/cccl/libcudacxx/include/cuda/std/__cccl/cuda_toolkit.h:41:8: error: #error "CUDA compiler and CUDA toolkit headers are incompatible, please check your include paths"
…
=== attempt: out-l4-nolibcudart/server-default.log
/usr/bin/ld: cannot find -lcudart: No such file or directory
```

All four failures come from one fact. SGLang, Triton, and FlashInfer compile kernels on the target machine at startup, and a compiler needs a complete toolchain.

1. Triton compiles a small C helper against the Python headers. The system Python of Ubuntu has no `Python.h`. We changed to a Python build that includes its headers, from `uv`.
2. SGLang looks for `nvcc` under `/usr/local/cuda`. The pip wheels include `nvcc` 13.4 under `nvidia/cu13` in site-packages, but nothing points to it. We set `CUDA_HOME` to that directory.
3. FlashInfer then compiled its attention kernels with that `nvcc` against its own bundled headers, and the versions did not match. We installed `flashinfer-jit-cache`, which holds kernels compiled in advance for SM 8.9.
4. The JIT kernels of SGLang link with `-lcudart` from `$CUDA_HOME/lib64`. The wheel has only `lib/libcudart.so.13`. We made a `CUDA_HOME` with a `lib64` directory that holds `libcudart.so`.

The fifth start served requests. Our GB10 never had this problem, because its DGX operating system has a full toolkit in `/usr/local/cuda`.

El cliente de benchmark tiene una dependencia más que un firewall expone. Su dataset `random` toma su texto de ShareGPT y descarga ese archivo desde el Hugging Face Hub {{code}}. Con `HF_HUB_OFFLINE=1`, nuestro primer benchmark de GPU falló aunque todos los modelos estaban en disco. No conservamos ese log. Usa `--dataset-name random-ids` en una máquina sin acceso a la red, o pasa un archivo ShareGPT local con `--dataset-path`.

**Nuestra posición:** corre SGLang desde la imagen fijada o en un host con un toolkit CUDA completo. Un pip install en un host que solo tiene un driver funciona después de nuestras cuatro reparaciones. Cada actualización de SGLang puede necesitarlas de nuevo.

## Cold start is weights plus compilers

Un proceso nuevo de SGLang carga los pesos, compila o carga kernels, dimensiona el pool KV, y captura graphs. Nuestros logs de captura registran cada fase en una línea. Este run usó un modelo que ya estaba en disco:

```listing
title: las fases de arranque del servidor por defecto
source: capture/out/server-default.log
lang: text
note: Una línea del log de arranque. Los campos de CUDA graph son todos 0.00 porque la ruta MLX no captura CUDA graphs.
---
[2026-10-16 13:58:06] Engine startup timings (s): load_weight=0.00, kv_cache_allocation=0.00, scheduler_e2e=7.01, cuda_graph={prefill=0.00, decode=0.00, target_verify=0.00, draft_prefill=0.00, draft_decode=0.00, draft_extend=0.00}, tokenizer_e2e=11.92
```

**Medimos** 18 s desde la primera línea del log hasta "The server is fired up and ready to roll!" para un modelo 0.6B en el Mac. Un modelo grande en GPUs es un problema distinto. **Un reporte de campo** de Doubleword, un blog de ingeniería fechado 2026-04, cronometró SGLang v0.5.10 con Qwen3.5-122B-A10B-FP8 en 8 GPUs B200 {{field Doubleword 2026-04}}. Un arranque en frío tomó 695 s, y 531 s de eso fue carga de pesos. Con cachés de kernels conservadas entre runs, un arranque caliente tomó 88 s. Con un checkpoint de proceso y los pesos preparados en memoria del host, tomó 9.6 s.

El código ayuda con la parte barata de ese trabajo. Cuando Python importa `sglang`, apunta las cachés de Triton, TorchInductor, CUDA, TileLang, y FlashInfer a un solo directorio, `SGLANG_CACHE_DIR`, que por defecto es `~/.cache/sglang` {{code}}. Monta ese directorio y la caché de Hugging Face en volúmenes que sobrevivan al pod. Luego un reinicio reusa los kernels compilados y los pesos descargados.

El mismo reporte de campo defiende el arranque lento. Para ellos, 10 por ciento más de tokens por segundo vale más que un arranque 10 segundos más rápido {{field Doubleword 2026-04}}. Estamos de acuerdo para una flota que corre por días. Para una flota que escala a cero cada noche, el tiempo de arranque es un costo real, y las cachés persistentes son el primer arreglo.

## Comprobaciones de salud: /ready, /health, y /health_generate

SGLang tiene dos tipos de endpoint de salud {{code}}:

- `/ready` returns 200 when the tokenizer manager is ready and 503 before that.
- `/health` and `/health_generate` share one handler. They return 503 while the server starts and while it shuts down.
- Otherwise the handler sends a one-token request with `max_new_tokens` 1 and waits for any output from the detokenizer.
- `SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION` defaults to true, so a plain `/health` also generates that token.
- The wait is `SGLANG_HEALTH_CHECK_TIMEOUT`, 20 s by default. With no output in that time, the handler marks the server `UnHealthy` and returns 503.

The docstring says that the probe request costs nothing when the server is busy, because any output from the scheduler counts as proof of life. That is true for the work, and false for the timing. **A real incident:** issue #22511 reports "health check failed. server could not get a response from detokenizer for last 20 seconds" on GLM-5 with 2 H800 GPUs under high load, on v0.5.10 {{issue #22511}}. A related issue, #35884, found that a timed-out probe left its request in the scheduler, so failed probes accumulated {{issue #35884}}.

**Nuestra posición:** usa `/ready` para la sonda de preparación. Mantén la sonda de liveness sin generar. Fija `SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION=false`, y `/health` entonces devuelve 200 sin una petición al scheduler {{code}}. Usa `/health_generate` para una comprobación profunda más lenta que alerta a una persona y no reinicia nada. Un servidor ocupado entonces no pierde su pod más ocupado por una sonda que esperó en la cola.

## Graceful shutdown: signal the main process only

On SIGTERM, the HTTP server sets `gracefully_exit`, and `/health` starts to return 503. A watchdog in the tokenizer manager checks the flag every 5 s {{code}}. It then logs the remaining requests every 5 s until none remain. Then it sends `ShutdownReq` to the schedulers and gives them 15 s to exit before it kills them. [Figure 7.1](#fig-7-1) shows this path and the two paths that skip the drain.

```figure
id: fig-7-1
kind: state
title: tres maneras en que se detiene un servidor SGLang
claim: Solo un SIGTERM al proceso principal drena las peticiones en marcha, y una salida forzada o una señal al grupo de procesos detiene el trabajo en progreso.
caption: Lee de izquierda a derecha por la parte de arriba para la ruta graceful, luego abajo para las otras dos rutas. Los números coinciden con la clave. De capture/out/shutdown-exploratory.log, capture/out/server-default.log, y el código de shutdown en v0.5.22.
```

**Medimos** ambos casos en el Mac. Nuestro kit de captura detuvo cada servidor enviando SIGTERM a su grupo de procesos completo. El hijo del scheduler recibió la señal también y murió primero:

```listing
title: SIGTERM al grupo de procesos
source: capture/out/server-default.log
lang: text
note: Cuatro líneas consecutivas del final del run por defecto.
---
[2026-10-16 14:01:45] SIGTERM received. signum=None frame=None. Draining requests and shutting down...
[2026-10-16 14:01:45] Subprocess scheduler_0 (pid=5909) crashed with exit code -15. Triggering SIGQUIT for cleanup...
[2026-10-16 14:01:45] SIGQUIT received. signum=None, frame=None. It usually means one child failed.
[2026-10-16 14:01:46] Sleeping 5 seconds before crash diagnostics to let GPU activity settle.
```

El padre vio un hijo caído, tomó la ruta de crash, y mató el árbol de procesos. Ninguna petición estaba corriendo en ese momento, así que no se perdió nada. Bajo carga, cada petición en marcha habría fallado. Luego arrancamos un servidor, le enviamos una petición de 3,000 tokens de salida, y enviamos SIGTERM solo al proceso principal:

```listing
title: SIGTERM al proceso principal, con una petición corriendo
source: capture/out/shutdown-exploratory.log
lang: text
note: Líneas recortadas del log de un run aparte. Las líneas de Decode batch entre medias están recortadas.
---
[2026-10-16 14:13:54] SIGTERM received. signum=None frame=None. Draining requests and shutting down...
…
[2026-10-16 14:13:55] INFO:     127.0.0.1:53237 - "GET /health HTTP/1.1" 503 Service Unavailable
…
[2026-10-16 14:13:57] Gracefully exiting... Remaining number of requests 1. Remaining requests remaining_rids=['ef12359aaaaf40d78fedb4e7f7aaed25'].
…
[2026-10-16 14:14:04] INFO:     127.0.0.1:53209 - "POST /generate HTTP/1.1" 200 OK
[2026-10-16 14:14:07] Gracefully exiting... Remaining number of requests 0. Remaining requests remaining_rids=[].
…
[2026-10-16 14:14:07] INFO:     Finished server process [53853]
```

```listing
title: lo que vio el cliente
source: capture/out/shutdown-exploratory.txt
lang: text
note: Toda la salida del script de sonda.
---
health before SIGTERM: 200
sent SIGTERM to the server process only
health during drain: 503
in-flight request: {"status": 200, "completion_tokens": 3000, "finish_reason": {"type": "length", "length": 3000}, "seconds": 14.2}
server exit code: 0
```

La petición terminó con los 3,000 tokens completos, y `/health` devolvió 503 durante el drenado. El servidor salió con código 0, trece segundos después de la señal. `docker stop` y Kubernetes envían SIGTERM al proceso principal del contenedor. Ese es el objetivo correcto cuando `sglang serve` es el proceso principal, así que arráncalo con `exec` o como el entrypoint. El comando interactivo de arriba hace que `bash` sea el proceso principal, y `bash` no pasa la señal. Un script wrapper que reenvíe la señal a un grupo de procesos, o un supervisor que mate el grupo, te da el primer log en cambio.

The code has two exits that skip the drain. If the server is already `UnHealthy`, the watchdog exits at once. It also exits at once if the environment variable `SGL_FORCE_SHUTDOWN` is true. At v0.5.22 the watchdog reads that old name directly {{code}}.

The environment module declares the new name `SGLANG_FORCE_SHUTDOWN`. Its compatibility code copies `SGL_` variables to `SGLANG_` names, never the other way. **The code shows** that setting only `SGLANG_FORCE_SHUTDOWN` does not reach the watchdog. We read this in the code and did not run it, so we call it a likely bug. If you need a forced stop, set `SGL_FORCE_SHUTDOWN=1`.

**Our position:** set the termination grace period longer than your longest request at your output cap. A 32K-token answer at 30 tokens per second needs more than 18 minutes. Cap `max_tokens` before you set the grace period, or a drain can never finish in time.

## Antes de confiar en una medición

Tres comprobaciones previenen la mayoría de los resultados falsos que encontramos en nuestras propias máquinas:

1. Limpia la caché de prefijos antes de cada run que compares, y registra los tokens en caché, como en [la sección 5.1](#s-sglang-benchmark-serving). En nuestro kit, una caché caliente hizo que un run con mayor carga pareciera más rápido. En una prueba posterior con `Qwen/Qwen3-0.6B` con un tope de 16, un repetido sin flush leyó un TTFT mediano cerca de 4.8 veces más bajo.
2. Registra el reloj SM y la temperatura con cada run, como en [la sección 5.1](#s-sglang-benchmark-serving). Una L4 caliente reportó hasta 28 por ciento menos rendimiento.
3. En un GB10 compartido, corre SGLang en un contenedor con un límite de memoria, y registra la memoria libre durante el arranque, como en [la sección 3.2](#s-mem-fraction-static-and-startup-sizing).

Cuando una salida greedy cambia entre dos runs, comprueba la caché primero. Una petición que encuentra su prompt en la caché corre otra ruta de prefill, como muestra [la sección 4.6](#s-deterministic-inference-and-logprobs). Una petición a la vez, una caché caliente cambió 21 de 32 de nuestras salidas greedy, y un flush trajo de vuelta los repetidos exactos. Estas dos pruebas corrieron en una GPU L4 compartida sin reloj fijado, así que confía en la razón y en los conteos, no en los tiempos.

## El servidor aborta o se cuelga bajo desalojo intenso

**Síntoma:** a mitad de una carga multi-turno, el servidor se detiene con `CUDA error: an illegal memory access was encountered`. O el log se detiene sin error mientras la GPU se queda en 100 por ciento.

Vimos esto en SGLang 0.5.22 con `Qwen/Qwen3-0.6B`, un pool de 8,192 tokens, y la traza de [la sección 3.5](#s-eviction-policies-and-hicache). Desde el cuarto turno, el pool desalojó prefijos en casi cada paso. Los CUDA graphs y el overlap scheduler estaban encendidos, que es el valor por defecto. Los runs fueron en la segunda GPU de nuestro nodo L4 el 2026-10-23, que su dueño comparte y que no tenía reloj fijado.

```listing
title: abortos y cuelgues por variante, mismo servidor y traza
source: capture/gpu/out-l4/small-pool-crash.txt
lang: text
note: El conteo del resumen. Un cuelgue es un log sin nueva línea durante 5 minutos, o un run de más de 15 minutos.
---
variant                                          runs   aborts   hangs   clean
lru, CUDA graph and overlap on (default)         6      1        3       2
lru, CUDA_LAUNCH_BLOCKING=1                      3      0        0       3
lru, --disable-cuda-graph                        4      0        0       4
lru, --enable-hierarchical-cache                 3      1        0       2
lru, HiCache, CUDA_LAUNCH_BLOCKING=1             2      0        0       2
```

Con los valores por defecto, 4 de 6 runs fallaron. HiCache no lo previno, y 1 de sus 3 runs abortó. El aborto y cada cuelgue se detuvieron en el mismo lugar: el scheduler esperaba a que terminara la copia de un resultado de decode. Con CUDA graphs apagados, 0 de 4 runs fallaron. Con `CUDA_LAUNCH_BLOCKING=1`, 0 de 3 fallaron.

No encontramos el kernel que falla, porque la falla no ocurrió con lanzamientos bloqueantes. Nada se reportó upstream.

**Workaround:** agrega `--disable-cuda-graph`. En nuestra L4 con un modelo 8B, los graphs ahorraron cerca de 1 por ciento de cada paso de decode, como muestra [la sección 4.1](#s-forwardmode-and-cuda-graphs). Un modelo pequeño gasta una parte mayor de cada paso en lanzamientos, así que mide el costo en tu modelo. `CUDA_LAUNCH_BLOCKING=1` también ocultó la falla, pero hace que cada lanzamiento de kernel espere al anterior. Úsalo para depurar, nunca para servir.

**Prueba también:** un pool más grande. Con un pool de 16,384 tokens o más, la misma traza dejó de hacer thrashing, como muestra la sección 3.5. No contamos crashes con los pools más grandes, así que esta no es una solución probada.

## El orden para cambiar ajustes

La mayoría de los consejos de tuning listan flags. El orden importa más que la lista, porque cada paso cambia lo que el siguiente paso mide. [La figura 7.1b](#fig-7-1b) muestra el orden que usa este manual, y cada fila enlaza a la sección que lo mide.

```figure
id: fig-7-1b
kind: flow
title: el orden para cambiar ajustes de SGLang
claim: Mide primero, luego arregla memoria, prompts, y concurrencia, y solo entonces toca kernels, paralelismo, y disagregación.
caption: Lee de arriba abajo. Cada fila es un ajuste o acción, con la medición que lo justifica y la sección que muestra esa medición.
```

1. Mide con `sglang.benchmark.serving` con tres niveles de concurrencia, como en [la sección 5.1](#s-sglang-benchmark-serving). Sin una línea base, ningún cambio posterior tiene un número.
2. Fija `--mem-fraction-static` para la máquina que compartes, como en [la sección 3.2](#s-mem-fraction-static-and-startup-sizing). En nuestro Mac el valor automático cayó al servidor con concurrencia 32.
3. Pon el texto compartido primero en cada prompt, como en [la sección 3.4](#s-prefix-friendly-prompts). Un id de petición al inicio de un system prompt nos costó cerca de 14 veces el tiempo hasta el primer token.
4. Topa `--max-running-requests` en la rodilla que mediste. Más allá de la rodilla en nuestra L4, el rendimiento cayó mientras el tiempo hasta el primer token creció. Nuestro GB10 seguía subiendo hasta 64 usuarios, y no medimos un tope en sí.
5. Solo ahora cambia los ajustes de CUDA graph y `--attention-backend`, un cambio por run, como en [la sección 4.1](#s-forwardmode-and-cuda-graphs) y [la sección 4.2](#s-attention-backend). En v0.5.22 `--disable-cuda-graph` está obsoleto a favor de `--cuda-graph-backend-decode` y `--cuda-graph-backend-prefill`.
6. Agrega paralelismo tensorial, de datos, o de datos de atención cuando una réplica está saturada, como en [la sección 6.1](#s-tp-size-dp-size-and-attn-dp-size).
7. Divide prefill de decode al final, y solo después de haber medido que el prefill retrasa el decode, como en [la sección 6.3](#s-prefill-decode-disaggregation).

## Qué reportan los equipos de producción

Tres reportes de equipos fuera de SGLang muestran adónde va el esfuerzo de operación.

**LinkedIn**, un blog de ingeniería independiente fechado 2026-02-20, sirve modelos de ranking de 375M a 0.6B parámetros en GPUs H100 {{field LinkedIn 2026-02}}. La carga de trabajo necesita solo prefill y los logits del último token. Sus cuellos de botella eran el tokenizador, los mensajes ZMQ, la recolección de basura de Python, el GIL, y el scheduler, y ninguno era un kernel de GPU.

La tokenización por lote llevó la latencia P99 de 4,583 ms a 464 ms. Una ruta de puntuación que se salta el decode llevó el P99 de 6,220 ms a 454 ms. Las pausas de recolección de basura de 100 a 300 ms desaparecieron con un calentamiento y `gc.freeze()`. El ranker de 375M pasó de 750 a 2,200 ítems por segundo por GPU. LinkedIn escribió la mayoría de los pull requests involucrados, así que su "antes" es un SGLang más viejo.

**CERIT-SC**, un servicio académico checo, migró de vLLM a SGLang en 2025 y reportó 100 mil millones de tokens servidos para 2026-04 {{field CERIT-SC 2026-04}}. La forma de su tráfico es la lección. Para Kimi K2.6 el prompt mediano fue 2,179 tokens y el percentil 95 fue 99,746 tokens, que atribuyen a herramientas de coding agénticas. Sus problemas con SGLang eran llamadas a herramientas que se filtraban a la salida de razonamiento, cuelgues raros, y bucles de modelo que sostenían caché KV. Su arreglo fue operativo: un tope de salida de 32K tokens y un presence penalty para cargas que bucleaban. Aun corren ambos motores, elegidos por modelo.

**Ant Group** publicó un despliegue de DeepSeek-R1 en GPUs H20 con SGLang v0.5.2 en el blog de LMSYS, fechado 2025-09-26 {{field Ant Group 2025-09}}. Eligieron expert parallelism de 16 sobre 32 porque con batch 32 EP16 dio 675 tokens por segundo contra 585 de EP32. Más tokens de draft especulativos ganaron 21% con batch 1 y perdieron cerca de 18% con batch 32. Venden tres niveles de latencia, y el nivel más estricto, bajo 30 ms de TPOT, corre con batch 12. La tabla de niveles medida es una decisión de producto, que es el punto.

**Nuestra posición:** lee un reporte de producción por su forma de tráfico y su orden de arreglos, nunca por su número de rendimiento. LinkedIn arregló trabajo de CPU antes que trabajo de GPU. CERIT-SC topó la salida antes de ajustar nada. Ant Group eligió el grupo de expertos más pequeño porque el radio de fallo y el tamaño de batch que vendía importaban más que el rendimiento pico.

```takeaways
- Fija una etiqueta de imagen como `lmsysorg/sglang:v0.5.22` y actualiza a propósito.
- Corre fuera de la imagen solo en un host con un toolkit CUDA completo.
- Monta `~/.cache/sglang` y la caché de Hugging Face en volúmenes persistentes.
- Sondea la preparación con `/ready`, y la liveness con `/health` con la generación apagada.
- Envía SIGTERM solo al proceso principal, y comprueba el log por las líneas de drenado.
- Fija `SGL_FORCE_SHUTDOWN` para una parada forzada en v0.5.22, nunca solo `SGLANG_FORCE_SHUTDOWN`.
- Topa la longitud de salida antes de elegir el período de gracia de terminación.
- Cambia ajustes en el orden de la figura 7.1b, un cambio por run medido.
- Limpia la caché de prefijos y registra el reloj antes de cada run que compares.
- Ante un acceso ilegal a memoria bajo desalojo intenso, haz crecer el pool o agrega --disable-cuda-graph.
```

Sources: python/sglang/srt/entrypoints/http_server.py (ready, health_generate, HEALTH_CHECK_TIMEOUT), python/sglang/srt/managers/tokenizer_manager.py (sigterm_watchdog, _SCHEDULER_EXIT_TIMEOUT_SECS), python/sglang/srt/environ.py (SGLANG_FORCE_SHUTDOWN, SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION, SGLANG_CACHE_DIR, redirect_third_party_caches, _handle_deprecated_envs) and python/sglang/__init__.py at v0.5.22; docs/docs/get-started/install.mdx at v0.5.22; capture/out/server-default.log, capture/out/server-default.command.txt, capture/out/shutdown-exploratory.log, capture/out/shutdown-exploratory.txt, capture/shutdown_probe.py, capture/gpu/incidents/l4-toolchain-failures.txt; python/sglang/benchmark/datasets/random.py at v0.5.22; issues #22511 and #35884; field reports: Doubleword, fergusfinn.com/blog/fast-sglang-starts (2026-04-06), LinkedIn Engineering, linkedin.com/blog/engineering/ai/scaling-llm-based-ranking-systems-with-sglang-at-linkedin (2026-02-20), CERIT-SC, blog.cerit.io/blog/run-llm2 (2025-10-19) and blog-dev.cerit.io/blog/llm3 (2026-04-27), Ant Group on the LMSYS blog, lmsys.org/blog/2025-09-26-sglang-ant-group (2025-09-26), capture/gpu/out-l4/os-release.txt, sections 3.2, 4.6, and 5.1 of this manual (the cache, clock, and memory checks), capture/gpu/out-l4/prefix-cache-flush.txt, capture/gpu/out-l4/greedy-output-cache-batch-dtype.txt, capture/gpu/out-l4/small-pool-crash.txt, capture/gpu/out-l4/eviction-multiturn.txt, section 4.1 of this manual (the cost of CUDA graphs on the L4).
