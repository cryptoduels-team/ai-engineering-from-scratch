# --mem-fraction-static y el dimensionado al arrancar

> SGLang dimensiona la caché KV una vez al arrancar, desde una instantánea de la memoria libre, así que una máquina que cambia después puede matar el servidor.

Uno de nuestros primeros servidores SGLang en el Mac de la captura corrió durante cuatro minutos. Luego un benchmark con 32 peticiones concurrentes lo tumbaró con un error de memoria Metal, y todos los procesos del servidor salieron. La caché KV en ese momento estaba 95 por ciento vacía. La memoria se había ido al pool, y el siguiente prefill no tenía dónde correr.

Al terminar esta sección puedes leer cómo divide SGLang la memoria al arrancar y predecir cuándo falla esa división. También puedes fijar `--mem-fraction-static` de forma deliberada.

## La caída que registramos

Iniciamos el servidor dos veces antes de que existiera el kit de captura, con el mismo comando y sin `--mem-fraction-static`. Los dos arranques dimensionaron la caché de maneras muy distintas.

```listing
title: dos arranques, dos tamaños de caché
source: capture/out/oom-exploratory.log
lang: text
note: Líneas de dos runs exploratorios en el mismo Mac, antes del kit de captura. Las líneas de comentario son nuestras.
---
# run 1 startup
[2026-10-16 13:30:31] Auto-sized attention KV pool: sys_available=27.81 GB, mlx_limit=51.8 GB, mlx_used=0.31 GB, kv_budget=24.25 GB, bytes_per_slot=114688, pool_size=227022
# run 2 startup
'mem_fraction_static': 0.872
[2026-10-16 13:38:58] Auto-sized attention KV pool: sys_available=38.29 GB, mlx_limit=51.8 GB, mlx_used=0.31 GB, kv_budget=33.39 GB, bytes_per_slot=114688, pool_size=312581
```

Nada cambió en SGLang entre las ejecuciones. Otros programas en el Mac usaron menos memoria en el segundo arranque, así que `sys_available` creció de 27.81 GB a 38.29 GB. El pool creció con él, de 24.25 GB a 33.39 GB. Ambos presupuestos son el 87.2 por ciento de la memoria libre, porque el `mem_fraction_static` automático resolvió a 0.872.

```listing
title: la caída con concurrencia 32
source: capture/out/oom-exploratory.log
lang: text
note: Líneas del run 2. El traceback sobre la línea RuntimeError está recortado.
---
[2026-10-16 13:42:53] Decode batch, #running-req: 32, #token: 16095, token usage: 0.05, cuda graph: False, gen throughput (token/s): 564.55, #queue-req: 0
[2026-10-16 13:42:55] Prefill batch, #new-seq: 1, #new-token: 511, #cached-token: 0, token usage: 0.00, #running-req: 0, #queue-req: 9, #pending-token: 0, cuda graph: False, input throughput (token/s): 66.85
RuntimeError: [METAL] Command buffer execution failed: Insufficient Memory (00000008:kIOGPUCommandBufferCallbackErrorOutOfMemory).

[2026-10-16 13:42:57] SIGQUIT received. signum=None, frame=None. It usually means one child failed.
…
[2026-10-16 13:43:02] kill_process_tree called: parent_pid=81559, include_parent=True, pid=81559
```

Lee primero `token usage: 0.05`. Treinta y dos peticiones retenían 16,095 tokens, el 5 por ciento de un pool de 312,581 tokens. El pool reservó 33 GB y usó menos de 2 GB de él. Las activaciones del siguiente forward pass necesitaban memoria fuera del pool, y el sistema operativo no tenía nada. Un command buffer fallido tumbó el scheduler, y el servidor mató todo su árbol de procesos.

```figure
id: fig-3-2
kind: comparison
title: el mismo Mac, dos divisiones de memoria
claim: Una caché dimensionada al 87 por ciento de la memoria libre dejó muy poco para las activaciones, y una fracción de 0.4 mantuvo el servidor con vida.
caption: Lee cada barra de izquierda a derecha. La parte verde es la caché KV, y la parte gris es todo lo demás. De capture/out/oom-exploratory.log y capture/out/server-default.log.
```

## Cómo decide SGLang la división

**--mem-fraction-static:** la porción de memoria que SGLang da a los pesos del modelo más el pool KV. Todo lo que queda fuera de esa porción es para activaciones, CUDA graphs, y otros programas. La flag vale `None` por defecto, y SGLang calcula un valor al arrancar {{code}}.

En una GPU, el valor automático viene de una reserva. SGLang empieza con 512 MB y agrega 1.5 MB por cada token del chunk de prefill {{code}}. Luego agrega más por el tensor y pipeline parallelism y por los CUDA graphs. En una GPU con más de 60 GB, la reserva es de al menos 10 GiB. La fracción es entonces la memoria de GPU menos la reserva, dividida entre la memoria de GPU. Cuando SGLang no puede leer la capacidad del dispositivo, usa 0.95.

Después de cargar los pesos, SGLang vuelve a medir la memoria libre. El presupuesto KV es la memoria libre menos la porción `1 - fraction` de la memoria que estaba libre antes de cargar {{code}}. El pool guarda ese presupuesto dividido entre los bytes por token de [la sección 3.1](#s-kv-bytes-per-token-and-the-kv-pool). Si el presupuesto no es positivo, el arranque se detiene e imprime la fracción más pequeña que serviría.

El backend MLX en Apple silicon usa una regla más simple {{code}}. Toma el menor de dos números. El primero es la fracción del working set de Metal, menos la memoria ya en uso. El segundo es la fracción de memoria del sistema disponible ahora mismo. El segundo término es la instantánea que cambió entre nuestras dos ejecuciones.

Lee la fracción como la fracción para los pesos y la caché KV juntos. Eso es lo que hace el código.

## El valor por defecto asume que la máquina pertenece a SGLang

La regla automática es razonable en una GPU dedicada. Nada más asigna memoria ahí, y la reserva cubre las activaciones de un chunk de prefill y los CUDA graphs. La regla falla en tres casos comunes.

- **Una máquina compartida.** Una laptop, una workstation, o un nodo con otros trabajos. La instantánea al arrancar no se sostiene durante la vida del servidor.
- **Capacidad desconocida.** En un dispositivo donde SGLang no puede leer el tamaño de memoria, la fracción se vuelve 0.95. Queda un 5 por ciento para activaciones. El issue #39675 reporta exactamente esa falla en Apple MPS, un error de memoria agotada en el primer prefill {{issue #39675}}.
- **Memoria extra que la estimación no conoce.** El issue #42510 muestra copias del modelo draft en memoria mientras se dimensiona la caché objetivo, y la asignación del pool draft falla {{issue #42510}}. El issue #6027 muestra un prompt de DeepSeek-V3 de 64K tokens sin memoria en atención, aunque el log reportaba 274,934 tokens KV {{issue #6027}}.

## Memoria unificada en un GB10

**Medimos** la misma regla en una NVIDIA GB10, el chip de un DGX Spark. Su CPU y GPU comparten 121.7 GiB de memoria. No hay memoria de GPU separada, y eso cambia el significado de cada número del log de arranque.

```listing
title: un arranque del GB10, de la capacidad al pool
source: capture/gpu/out-gb10/server-default.log
lang: text
note: Líneas recortadas del arranque de la configuración GPU por defecto, Qwen3-30B-A3B en BF16 con una fracción de 0.7.
---
[2026-10-17 14:12:57] Failed to get GPU memory capacity from nvidia-smi. Falling back to torch.cuda.mem_get_info(). Reported total GPU memory per device (MiB): [124610], using min: 124610 MiB.
…
[2026-10-17 14:13:05] Load weight begin. avail mem=112.59 GB
…
[2026-10-17 14:18:29] Load weight end. elapsed=323.61 s, type=Qwen3MoeForCausalLM, avail mem=54.84 GB, mem usage=57.75 GB.
[2026-10-17 14:18:32] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 227243, K size: 10.40 GB, V size: 10.40 GB
[2026-10-17 14:18:32] Memory pool end. avail mem=31.22 GB
```

La primera línea es la capacidad. `nvidia-smi` no reporta tamaño de memoria para el GB10, así que SGLang toma el total de PyTorch.

La segunda línea es la memoria libre, y aquí el código tiene cuidado. En un dispositivo que comparte memoria del sistema, `torch.cuda.mem_get_info()` cuenta la caché de archivos del kernel como en uso. En un día con una caché de archivos grande, esa lectura puede quedar muy por debajo de lo que la máquina puede dar. SGLang comprueba si el dispositivo es integrado, y entonces lee en su lugar la memoria disponible del sistema operativo {{code}}. Ese número cuenta la caché que el kernel puede liberar. En nuestra grabación después de un reinicio, los dos números coincidieron: 112.1 GiB desde PyTorch y 112.59 GB desde SGLang.

El costo de esa decisión es que el tamaño del pool se mueve con el resto de la máquina. Seis arranques en BF16 usaron el mismo comando y los mismos pesos:

| Configuración | Disponible antes de los pesos | Pesos, como los midió SGLang | Caché KV, tokens |
|---|---|---|---|
| por defecto | 112.59 GB | 57.75 GB | 227,243 |
| sin CUDA graph | 113.21 GB | 54.78 GB | 258,017 |
| determinista | 113.44 GB | 57.90 GB | 234,517 |
| sin radix cache | 113.17 GB | 57.34 GB | 236,315 |
| sin overlap | 113.37 GB | 57.92 GB | 233,822 |
| EAGLE-3, con un modelo draft | 113.45 GB | 57.49 GB | 216,775 |

Los pesos no cambiaron, y aun así su tamaño medido fue de 54.78 GB a 57.92 GB. SGLang los mide como la caída de la memoria disponible, y la caché del kernel cambió durante cada carga. Entre los cinco arranques sin modelo draft, la caché difiere en un 14 por ciento. Los flags no explican la dispersión, porque los mismos pesos se midieron con 3 GB de diferencia. En memoria unificada, el tamaño del pool de un arranque es una estimación para el siguiente arranque, no una constante.

## Un pool que otros programas ven

En un GB10, la caché KV son decenas de GB, y SGLang la asigna en unos pocos segundos. Cada otro programa de la máquina ve irse esa memoria. Nuestro GB10 también corría un daemon de garde de memoria para sus otros usuarios. Detiene el proceso que más rápido crece cuando la memoria libre baja. Detuvo nuestro scheduler tres veces durante el arranque:

```listing
title: el garde de memoria detiene el scheduler
source: capture/gpu/incidents/gb10-memory-guard-pauses.txt
lang: text
note: Las dos primeras líneas del log del garde para nuestros runs en el GB10.
---
2026-10-16T12:53:16+00:00 2026/10/16 12:53:16 guardian level: Critical: 34.2 GiB left before the freeze zone.
2026-10-16T12:53:16+00:00 2026/10/16 12:53:16 guardian pause: Paused sglang::schedul (pid 2983880, rohit): it grew 36.7 GiB in 5s with 34.2 GiB left. Resume or stop it from the app.
```

No conservamos los logs del servidor de esos tres arranques. El log del garde muestra al scheduler creciendo 36.7 GiB en 5 segundos, que es el tamaño de una asignación del pool KV. El garde tuvo razón por su propia regla: el scheduler era el proceso que más crecía. Segundos después el garde registró "Back to normal", porque el pool estaba completo. Acordamos con el dueño de la máquina detener el garde durante el tiempo de nuestras ejecuciones.

El driver de NVIDIA también reporta errores de memoria al arrancar. El log del kernel del GB10 guarda ráfagas de esta línea:

```listing
title: la línea del driver al arrancar el servidor
source: capture/gpu/incidents/gb10-driver-no-memory.txt
lang: text
note: La última línea del archivo. Las líneas de arriba cuentan las ráfagas por minuto.
---
NVRM: nvCheckOkFailedNoLog: Check failed: Out of memory [NV_ERR_NO_MEMORY] (0x00000051) returned from _memdescAllocInternal(pMemDesc) @ mem_desc.c:1359
```

Las ráfagas están fechadas el 2026-10-16, el día de nuestros primeros tests y arranques de barrido en el GB10. No conservamos los logs del servidor de ese día, así que no podemos emparejar cada ráfaga con un arranque. Cada servidor de nuestras capturas posteriores se volvió sano y terminó sus benchmarks.

**Nuestra posición:** en memoria unificada, el pool KV es memoria que toda la máquina cede. Pasa `--mem-fraction-static` a propósito, y avisa a los otros usuarios de la máquina antes de arrancar. No alertes por la línea del driver sola. Alerta cuando un servidor no se vuelve sano.

### Memoria fuera de la fracción

La fracción no acota toda la memoria que SGLang toma al arrancar. Un usuario servía un modelo 27B con SGLang en un DGX Spark. El usuario reportó de 25 a 40 GB de asignaciones de corta duración fuera de la contabilidad de memoria de SGLang. Las hacían el autotuner de FlashInfer y la captura de CUDA graphs. Corrido directamente en el host, el servidor congeló la máquina, y necesitó un corte de energía. El usuario luego lo corrió en un contenedor con un tope de memoria y `--mem-fraction-static 0.50`.

Eso es un reporte de campo anterior a v0.5.22, y no nombra su versión de SGLang. Trátalo como una advertencia, no como un hecho sobre v0.5.22. No lo medimos nosotros mismos. Nuestro log del garde de arriba muestra un crecimiento rápido al arrancar, pero no separa el pool de las otras asignaciones.

En un GB10 que otros programas comparten, inicia SGLang en un contenedor con un límite de memoria. Empieza debajo de la fracción de 0.7 que usó nuestro kit. Registra la memoria libre de la máquina una vez por segundo durante el arranque. Sube la fracción solo después de haber visto el pico.

## Nuestra posición: fija la fracción tú mismo en cualquier máquina compartida

En una máquina que corre cualquier cosa además de SGLang, pasa `--mem-fraction-static` tú mismo. El kit de captura usa 0.4 en el Mac. Con ese valor, el mismo benchmark que tumbó la ejecución 2 terminó las 128 peticiones con concurrencia 32.

```listing
title: el servidor del kit, con una fracción explícita
source: capture/out/server-default.log
lang: text
note: Una línea de arranque de la configuración por defecto del kit.
---
[2026-10-16 13:58:03] Auto-sized attention KV pool: sys_available=48.49 GB, mlx_limit=51.8 GB, mlx_used=0.31 GB, kv_budget=19.39 GB, bytes_per_slot=114688, pool_size=181574
```

El presupuesto ahora es 19.39 GB, que es 0.4 de la instantánea de 48.49 GB. La caché aun así contiene 181,574 tokens, mucho más de lo que necesitan 32 peticiones de 640 tokens. Una caché más pequeña no costó nada en esta carga de trabajo, porque la carga nunca llenó la caché.

Probamos la otra dirección en el GB10. El barrido de carga de [la sección 5.1](#s-sglang-benchmark-serving) corrió dos veces. Con la fracción del kit de 0.7 fue el 2026-10-16, y con 0.82 el 2026-10-17, tres seeds por punto.

```listing
title: una caché más grande en el GB10, en su punto más lleno
source: capture/gpu/out-gb10/server-load-default-kv-max.log
lang: text
note: La caché con una fracción de 0.82, y la línea de decode con el mayor token usage de todo el barrido.
---
[2026-10-17 16:35:26] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 383065, K size: 17.54 GB, V size: 17.54 GB
[2026-10-17 16:47:45] Decode batch, #running-req: 64, #token: 40751, token usage: 0.11, cuda graph: True, gen throughput (token/s): 263.88, #queue-req: 0
```

**Medimos** una caché BF16 de 383,065 tokens contra 234,600, un 63 por ciento más. La caché FP8 creció de 1,084,458 a 1,378,545 tokens. El rendimiento no se movió. Con 64 usuarios, BF16 dio 238.72 contra 235.38 tok/s, y FP8 dio 442.71 contra 440.86. A toda concurrencia, las dos medianas quedaron dentro del 2 por ciento una de otra.

```figure
id: fig-3-2c
kind: chart
title: Una caché más grande no compró nada cuando la caché nunca se llenó
claim: Subir la fracción de 0.7 a 0.82 en el GB10 creció la caché BF16 63 por ciento y movió el rendimiento en circuito cerrado <2 por ciento.
caption: Rendimiento de salida contra concurrencia máxima, tres seeds por punto. Las líneas sólidas son 0.7 y las discontinuas son 0.82. El ciruelo es BF16 y el verde es FP8 con caché KV en FP8. De capture/gpu/summary/gb10.json.
```

La línea del log lo explica. Sesenta y cuatro peticiones retuvieron 40,751 tokens, un 11 por ciento de la caché. En el servidor del kit con 0.7, el mayor token usage fue 18 por ciento. La caché nunca fue el límite, así que una caché más grande no tenía nada que hacer. Compara la L4 en [la sección 4.3](#s-quantization), donde la caché BF16 estaba llena con 64 usuarios y FP8 casi triplicó el rendimiento.

El barrido en circuito abierto de [la sección 5.1](#s-sglang-benchmark-serving) dio la otra mitad de la respuesta. A 16 peticiones por segundo, más de las que sirve el GB10, las peticiones seguían llegando mientras las anteriores aún corrían. Ahí la caché más grande sí importó.

```listing
title: la caché con 0.7 bajo una sobrecarga en circuito abierto
source: capture/gpu/out-gb10/server-rate-default-full.log
lang: text
note: Una línea de decode con 16 peticiones ofrecidas por segundo, con una fracción de 0.7.
---
[2026-10-16 19:08:23] Decode batch, #running-req: 374, #token: 227530, token usage: 0.96, cuda graph: False, gen throughput (token/s): 866.37, #queue-req: 101
```

```listing
title: la caché con 0.82 bajo la misma sobrecarga
source: capture/gpu/out-gb10/server-rate-default-kv-max.log
lang: text
note: La línea de decode con el mayor token usage a 16 peticiones ofrecidas por segundo, con una fracción de 0.82.
---
[2026-10-17 18:00:45] Decode batch, #running-req: 480, #token: 289721, token usage: 0.75, cuda graph: False, gen throughput (token/s): 994.20, #queue-req: 0
```

Con 0.7 la caché estaba 96 por ciento llena, y 101 peticiones esperaban fuera de ella. Con 0.82 las 480 peticiones de la ejecución cabieron a la vez. **Medimos** 5.19 peticiones completadas por segundo contra 3.88, un 34 por ciento más, y 664 contra 497 tok/s de salida, tres seeds cada uno. Las dos ejecuciones fueron con un día de diferencia, así que parte de la brecha puede ser la máquina. Las líneas del log muestran el mecanismo, y el tamaño de la ganancia pertenece a esta ejecución. FP8 tenía una caché de más de un millón de tokens en ambas fracciones, y su tasa no cambió: 8.29 contra 8.26.

Así que los 13.6 GB extra no compraron nada con 64 usuarios y un tercio más de rendimiento en una sobrecarga. Dimensiona la caché desde tu token usage en la carga pico, incluyendo la ráfaga que llega más rápido de lo que sirves. En una máquina que el GB10 comparte con otros programas, la memoria que no necesitas es memoria que otro programa no puede usar.

En una GPU dedicada, confía primero en el valor automático. Sube la fracción en pasos de 0.02 solo cuando el log del scheduler muestre una caché llena y retracciones. Encuentra el límite superior en staging con tus prompts más largos, y luego corre producción uno o dos pasos por debajo. Bájala cuando los prompts largos fallen en atención, como en el issue #6027.

La fracción también cambia las comparaciones. Un benchmark independiente corrió SGLang con su fracción automática y vLLM con su valor por defecto de 0.9 {{field Rawlinson 2025-12}}. Los dos motores tenían cachés KV de tamaños muy distintos. Lee [la sección 5.3](#s-reading-other-peoples-benchmarks) antes de confiar en una comparación que no declara ambos valores.

## Qué medir

- La línea `max_total_num_tokens` al arrancar. Es el resultado de todo el cálculo.
- `token usage` en las líneas de decode. Un valor cerca de 1.0 significa que la caché está llena.
- La memoria libre de la máquina durante el prefill más pesado, desde el sistema operativo.

Una advertencia más para Apple silicon. La métrica `kv_cache_memory_usage_gb` leyó 0.0 en nuestra captura, porque el backend MLX asigna su propio pool fuera de esa contabilidad. Usa la línea del log `MlxAttentionKVPool`, que reportó unos 19,860 MB.

```takeaways
- Dimensiona la caché KV desde el token usage en la carga pico, ráfagas incluidas, no desde la memoria libre.
- Pasa --mem-fraction-static tú mismo en cualquier máquina que corra otros programas.
- Lee kv_budget y max_total_num_tokens en el log de arranque después de cada cambio.
- Sube la fracción en pasos pequeños solo cuando la caché está llena y las peticiones se retraen.
- Baja la fracción cuando los prompts largos fallen con errores de memoria agotada en atención.
- Compara motores solo cuando ambos reporten el tamaño de su caché KV.
- En un GB10, lee el tamaño del pool en cada log de arranque, porque cambia entre arranques.
- En un GB10 compartido, corre en contenedor con tope de memoria y fracción baja, y registra la memoria libre.
```

Sources: python/sglang/srt/arg_groups/memory_hook.py (handle_gpu_memory_settings), python/sglang/srt/mem_cache/kv_cache_configurator.py (_profile_available_bytes), python/sglang/srt/hardware_backend/mlx/model_runner.py (_compute_pool_size), python/sglang/srt/arg_groups/fields/schedule.py (mem_fraction_static) at v0.5.22, capture/out/oom-exploratory.log, capture/out/server-default.log, capture/out/metrics.txt, python/sglang/srt/utils/common.py (get_available_gpu_memory) at v0.5.22, capture/gpu/out-gb10/server-*.log, capture/gpu/out-gb10/environment.json, capture/gpu/incidents/gb10-memory-guard-pauses.txt, capture/gpu/incidents/gb10-driver-no-memory.txt, issues #39675, #42510, and #6027, the Rawlinson benchmark of 2025-12-05. capture/gpu/out-gb10/server-load-default-kv-max.log, capture/gpu/summary/gb10.json. capture/gpu/out-gb10/server-rate-default-full.log, capture/gpu/out-gb10/server-rate-default-kv-max.log, capture/gpu/out-gb10/server-default.log, capture/gpu/out-gb10/server-pools.log, basbunarhasan, Qwen3.8-27B at 34-38 tok/s on DGX Spark, open-source one-command setup (SGLang + NVFP4 + DSpark), NVIDIA developer forum (2026-08-15)
