# El bucle del scheduler y --schedule-policy

> El scheduler responde una pregunta cada pocos milisegundos, qué tokens calcula la GPU a continuación, y en v0.5.22 su respuesta por defecto es primero en llegar, primero en ser servido.

Ocho usuarios envían prompts en el mismo segundo. Uno de ellos pegó un documento de 4,000 tokens, y los otros escribieron una oración cada uno. ¿Debería ir primero el prompt largo, o los cortos? ¿Debería la petición que comparte system prompt con el tráfico de ayer saltarse la cola? Alguien tiene que decidirlo, en cada paso, y en SGLang ese alguien es el bucle del scheduler.

Al terminar esta sección puedes leer las líneas `Prefill batch` y `Decode batch` del log del scheduler. También puedes nombrar la política que ordena la cola de espera y decidir si cambiarla.

## El costo de un mal orden

Para un modelo denso en una GPU limitada por memoria, un paso de decode cuesta casi lo mismo si calcula tokens para 1 petición o para 8. En nuestro L4 con Qwen3-8B, un paso tomó 60 ms con 1 usuario y 66 ms con 8. Un modelo mixture-of-experts es distinto. En nuestro GB10 el paso creció de 33 ms a 102 ms, y un lote más grande puede leer más expertos.

Así que el scheduler quiere lotes grandes. Un usuario que espera en la cola no ve absolutamente nada. Así que el scheduler también quiere colas cortas. Cada política es un intercambio entre esos dos costos.

La solución obvia es un orden inteligente, por ejemplo la petición con más prefijo en caché primero. El paper de SGLang propuso exactamente eso, longest prefix match, y demostró que es óptimo para un lote offline {{paper}}. El tráfico online no es un lote offline, y el orden inteligente cuesta tiempo de CPU en cada paso.

## Un turno del bucle

**Scheduler loop:** la función que corre para siempre en el proceso del scheduler. Cada turno toma peticiones nuevas, elige el siguiente lote, lo corre en la GPU, y procesa los resultados.

Un turno hace cuatro cosas en orden {{code}}:

1. **Ingestar.** Vaciar el socket ZMQ de peticiones nuevas y agregarlas a la cola de espera.
2. **Elegir.** Si el último lote fue un prefill, fusionarlo con el lote de decode en marcha. Luego intentar construir un nuevo lote de prefill desde la cola de espera. Si existe, correrlo. Si no, correr un paso de decode por cada petición en marcha.
3. **Correr.** Construir un `ForwardBatch` desde el `ScheduleBatch` y correr el modelo.
4. **Procesar.** Agregar los tokens muestreados, comprobar las condiciones de parada, liberar o poner en caché el KV de las peticiones terminadas, y enviar los resultados al detokenizer.

Una petición viaja en un lote de prefill, posiblemente en varios chunks, y luego se une al lote de decode de larga duración hasta que termina. El prefill gana cuando el scheduler puede admitir algo. Esa regla mantiene bajo el tiempo hasta el primer token, y [la sección 2.3](#s-admission-and-retraction) muestra la comprobación de presupuesto que decide «¿se puede admitir?».

```figure
id: fig-2-2
kind: flow
title: un turno del bucle del scheduler
claim: Cada turno ingesta peticiones, ordena la cola por política, admite lo que cabe en el presupuesto, y corre o un lote de prefill o un paso de decode.
caption: Lee de arriba abajo. Las cajas ámbar son fases del scheduler, la caja verde es la comprobación del presupuesto KV, y las cajas ciruela son trabajo de GPU. Los nombres de función son del scheduler en v0.5.22.
```

## Las dos líneas del log

El scheduler imprime una línea por lote de prefill y una línea de decode cada 40 pasos de decode, el valor por defecto de `--decode-log-interval` {{code}}. Estas líneas son el texto más útil que escribe el servidor. Aquí hay tres líneas consecutivas de nuestro benchmark con concurrencia 8.

```listing
title: ocho peticiones, dos lotes de prefill, un lote de decode
source: capture/out/server-default.log
lang: text
note: Tres líneas consecutivas del benchmark con concurrencia 8.
---
[2026-10-16 13:59:07] Prefill batch, #new-seq: 1, #new-token: 511, #cached-token: 1, token usage: 0.00, #running-req: 0, #queue-req: 7, #pending-token: 0, cuda graph: False, input throughput (token/s): 155.03
[2026-10-16 13:59:09] Prefill batch, #new-seq: 7, #new-token: 3553, #cached-token: 2, token usage: 0.02, #running-req: 1, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 1914.13
[2026-10-16 13:59:09] Decode batch, #running-req: 8, #token: 4075, token usage: 0.02, cuda graph: False, gen throughput (token/s): 98.37, #queue-req: 0
```

Lee los campos:

- `#new-seq` es cuántas peticiones admite este prefill. `#new-token` es cuántos tokens de prompt calcula, y `#cached-token` es cuántos reutilizó de la radix cache.
- `token usage` es la fracción del pool KV en uso. Nuestro pool es grande, así que el uso se queda cerca de cero aquí.
- `#running-req` cuenta las peticiones que están decodificando. `#queue-req` cuenta las peticiones que están esperando.
- `cuda graph: False` es esperable en un Mac. En CUDA, `True` significa que el paso de decode reprodujo un grafo capturado, y [la sección 4.1](#s-forwardmode-and-cuda-graphs) explica por qué importa.

La primera línea admite una petición mientras siete esperan. El siguiente prefill admite las otras siete juntas, 3,553 tokens nuevos en un paso a 1,914 tokens por segundo. Luego las ocho decodifican como un solo lote. Agrupar el prefill en lotes es de donde viene el rendimiento, y el log lo muestra sucediendo.

## Las políticas

**Schedule policy:** la regla que ordena la cola de espera antes de la admisión. Se fija con `--schedule-policy`.

La opción por defecto en v0.5.22 es `fcfs` {{code}}. Las opciones se dividen en dos grupos.

| Grupo | Políticas | Qué usan |
|---|---|---|
| Conscientes de caché | `lpm`, `dfs-weight`, `hrrn`, `shortest-prefill-first` | el radix tree: cuánto de cada prompt ya está en caché |
| Insensibles a la caché | `fcfs`, `lof`, `random`, `routing-key` | orden de llegada, longitud de salida, o una clave de ruteo |

El parser también acepta `--schedule-policy priority`, pero el scheduler no tiene ese orden, y el servidor se detiene con "Unknown schedule_policy". Para ordenar por prioridad, usa `--enable-priority-scheduling` con `fcfs`.

Muchos lectores esperan `lpm`, porque el paper lo describe. Era la opción por defecto en v0.4.3 y se volvió `fcfs` en v0.4.6. La investigación de este manual no encontró el pull request que lo cambió.

Dos reglas en el código limitan las políticas conscientes de caché {{code}}:

- Cuando la cola de espera tiene más de 128 peticiones, `lpm` y `hrrn` cambian a FCFS durante ese turno. El comentario del código dice por qué: la coincidencia de prefijos y la ordenación cuestan demasiado cuando la cola es larga.
- Cuando la radix cache está apagada, `lpm`, `dfs-weight`, y `hrrn` se vuelven FCFS. `shortest-prefill-first` se niega a arrancar.

Así que `lpm` ayuda solo en una banda estrecha. La cola debe ser lo bastante larga para reordenar, lo bastante corta para quedarse bajo 128, y estar llena de prefijos compartidos.

## El tamaño del chunk con prompts largos

**Chunked prefill:** la regla que parte un prompt largo en piezas de a lo más `--chunked-prefill-size` tokens, una pieza por lote de prefill. El valor por defecto depende de la memoria de la GPU, como muestra la tabla en [la sección 4.1](#s-forwardmode-and-cuda-graphs). Es 4,096 en una L4 de 22 GB y 8,192 en el GB10.

El consejo común es hacer el chunk más pequeño, para que los pasos de decode corran con más frecuencia entre piezas de un prompt largo. Probamos ese consejo. Cada run envió 48 prompts de 1,024 a 4,096 tokens, con 256 tokens de salida. Las peticiones llegaron a una tasa Poisson de 0.5, 1, o 2 por segundo, con tres seeds.

| GPU, modelo | Chunk | Tasa, por segundo | Salida tok/s | TTFT mediano | P99 ITL | Reloj SM mediano |
|---|---|---|---|---|---|---|
| GB10, Qwen3-30B-A3B | 8,192, el por defecto | 0.5 | 70.1 | 892 ms | 929 ms | 2,411 MHz |
| GB10, Qwen3-30B-A3B | 1,024 | 0.5 | 68.1 | 1,253 ms | 1,977 ms | 2,398 MHz |
| GB10, Qwen3-30B-A3B | 8,192, el por defecto | 2 | 129.3 | 269 ms | 312 ms | 2,411 MHz |
| GB10, Qwen3-30B-A3B | 1,024 | 2 | 130.1 | 256 ms | 260 ms | 2,411 MHz |
| L4, Qwen3-8B | 4,096, el por defecto | 0.5 | 44.1 | 36.0 s | 2,579 ms | 773 MHz |
| L4, Qwen3-8B | 1,024 | 0.5 | 43.3 | 37.4 s | 2,922 ms | 690 MHz |
| L4, Qwen3-8B | 4,096, el por defecto | 2 | 46.2 | 59.8 s | 2,512 ms | 915 MHz |
| L4, Qwen3-8B | 1,024 | 2 | 44.0 | 62.5 s | 2,930 ms | 825 MHz |

**Medimos** ninguna ganancia de un chunk más pequeño en ninguna de las dos máquinas. En el GB10 corrimos el valor por defecto, un 8,192 explícito, y 1,024. A 1 y 2 peticiones por segundo, los tres estaban dentro de la dispersión entre seeds del otro. A 0.5 por segundo, el chunk de 1,024 fue peor. Su P99 ITL fue 1,977 contra 929 ms, y los rangos entre seeds no se solapaban.

Un estudio de 2025 sobre chunked prefill en modelos MoE da una razón probable para esa pérdida. Cada chunk de un prompt vuelve a cargar los pesos de los expertos, y en ese estudio las cargas extra elevaron el tráfico de memoria hasta en un 39 por ciento. Qwen3-30B-A3B es un modelo MoE. Con un chunk de 1,024, un prompt de hasta 4,096 tokens corre como hasta cuatro chunks. Cada chunk vuelve a leer los expertos. No medimos el tráfico de expertos, así que esto es una lectura, no un resultado.

Las tasas de 1 y 2 por segundo necesitan una segunda advertencia. En cada seed, el barrido envió los mismos 48 prompts a cada tasa a un solo servidor, y no limpió la caché. La tasa de 0.5 corrió primero. El pool del GB10 podía contener esos prompts, así que los runs posteriores pudieron encontrar muchos de ellos en la caché. Eso puede explicar por qué el primer token a 1 y 2 por segundo fue más rápido que a 0.5. [La sección 5.1](#s-sglang-benchmark-serving) da el protocolo que previene esto.

En la L4, esta carga de trabajo fue más de lo que la tarjeta podía servir a ninguna tasa. La salida se quedó cerca de 44 tokens por segundo, y el primer token mediano tomó de 36 a 62 segundos. La tarjeta hizo throttling, con un reloj mediano de 690 a 915 MHz, y este barrido no repitió runs con throttling. La peor separación entre tokens se mantuvo entre 2.5 y 2.9 s con cualquier chunk. Los runs de 1,024 también corrieron 80 a 90 MHz más lento que el valor por defecto a 0.5 y 2 por segundo. Así que la diferencia pequeña entre los dos chunks no es un efecto del chunk.

La regla del scheduler del inicio de esta sección encaja con el resultado de la L4. El prefill gana siempre que el scheduler pueda admitir algo. Con la cola llena, un chunk más pequeño agrega más turnos de prefill delante de los pasos de decode, y el stream aun así espera.

`--enable-mixed-chunk` pone los tokens de decode dentro del lote de prefill, así que un paso de decode no espera por un turno de prefill. Lo corrimos en la L4 contra un run nuevo por defecto en la misma sesión, con un reloj mediano de 953 a 1,095 MHz.

| Tasa, por segundo | Salida tok/s, por defecto / mixed chunk | P99 ITL, por defecto / mixed chunk |
|---|---|---|
| 0.5 | 46.5 / 46.5 | 2,521 / 2,406 ms |
| 1 | 46.6 / 47.5 | 2,491 / 2,289 ms |
| 2 | 47.3 / 47.6 | 2,572 / 2,418 ms |

El mixed chunk bajó el P99 ITL mediano en un 5 a 8 por ciento, y los rangos entre seeds se solapaban a todas las tasas. La peor separación entre tokens aun así tomó más de 2.2 s. En nuestra L4 con Qwen3-8B, una tarjeta que no sigue el ritmo de estos prompts, ningún flag le dio al stream un flujo suave. Esperamos que la solución sea más capacidad de prefill o menos prompts largos por segundo, pero no lo probamos.

El GB10 sigue el ritmo de esta carga de trabajo, y ahí el mixed chunk sí ayudó. Lo corrimos con el mismo barrido el 2026-10-21, contra un run nuevo por defecto del mismo día. El servidor por defecto tenía un pool de 251,910 tokens y el servidor con mixed chunk 236,751 tokens. Cada run tuvo un reloj mediano de 2,405 MHz o más.

```listing
title: el pool del GB10 con el mixed chunk
source: capture/gpu/out-gb10/server-mixed-chunk.log
lang: text
note: El pool al arrancar el servidor con --enable-mixed-chunk.
---
[2026-10-21 06:26:47] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 236751, K size: 10.84 GB, V size: 10.84 GB
```

| Tasa, por segundo | P99 ITL, por defecto / mixed chunk | TTFT mediano, por defecto / mixed chunk | Salida tok/s, por defecto / mixed chunk |
|---|---|---|---|
| 0.5 | 922 / 781 ms | 841 / 910 ms | 70.9 / 72.1 |
| 1 | 219 / 177 ms | 244 / 362 ms | 108.8 / 112.6 |
| 2 | 261 / 221 ms | 238 / 416 ms | 133.2 / 138.1 |

**Medimos** un stream más suave y un primer token más lento. El P99 ITL bajó un 15 a 19 por ciento, fuera de la dispersión entre seeds a 0.5 y a 2 por segundo. El TTFT mediano subió un 49 a 74 por ciento a 1 y 2 por segundo, fuera de la dispersión entre seeds. El rendimiento subió un 2 a 4 por ciento, dentro de la dispersión. 

El run por defecto del 2026-10-17 dio la misma dirección. Contra él, el P99 ITL bajó un 16 a 29 por ciento. El TTFT mediano subió un 35 y un 54 por ciento a 1 y 2 por segundo. La advertencia sobre la caché de arriba aplica a los dos servidores a 1 y 2 por segundo.

En nuestras dos tarjetas con esta carga de trabajo, el flag fue un intercambio, y la tarjeta decidió si lo lograbas. Cuando el prefill sigue el ritmo, los tokens de decode que viajan en el lote de prefill dejan de esperar, y cada prompt nuevo espera un poco más. Cuando el prefill no puede seguir el ritmo, como en la L4, la cola marca el paso y el flag cambia poco.

```listing
title: un chunk más grande que no arrancó
source: capture/gpu/incidents/l4-chunk-8192-prefill-graph-oom.txt
lang: text
note: SGLang 0.5.22 en la L4 con --chunked-prefill-size 8192. El último error nombra PyTorch, y la causa está dos líneas arriba.
---
[2026-10-18 07:27:15] Memory pool end. avail mem=2.90 GB
Capturing prefill shape (num_tokens=8192 avail_mem=2.33 GB)
torch.AcceleratorError: CUDA error: out of memory
[2026-10-18 07:28:44] RuntimeError: num_active_captures_ > 0 INTERNAL ASSERT FAILED at "/__w/pytorch/pytorch/c10/cuda/CUDACachingAllocator.cpp":3209, please report a bug to PyTorch. markCaptureEnd called with no captures in progress
```

The other direction failed on the L4 at startup. With a chunk of 8,192, the KV pool took the same 24,094 tokens as before. The prefill graph for 8,192 tokens then needed more than the 2.33 GB that remained. The last line of the log is a PyTorch assert that asks for a bug report. The real error is the out-of-memory line above it.

## Nuestra posición

Mantén `fcfs`. Es justa, no ordena la cola por prefijo, y la radix cache aun así te da los aciertos de caché. Un prefijo compartido que llegó primero ya está en el árbol cuando la siguiente petición lo coincide, sin importar el orden.

Cambia a `lpm` solo cuando tres cosas son verdad. Tu tráfico comparte prefijos largos. Tu cola suele tener entre unas pocas y 128 peticiones de profundidad. Mediste el hit rate de caché antes y después con `/metrics`. [La sección 5.2](#s-the-metrics-endpoint) muestra la serie `cache_hit_rate` para comparar.

Si necesitas niveles de usuarios, usa `--enable-priority-scheduling` en lugar de una política de caché. Una petición nueva puede entonces preemptar las peticiones en marcha cuando su prioridad supera la suya por `--priority-scheduling-preemption-threshold`, 10 por defecto {{code}}.

## Un incidente: el límite que fijaste no es el límite que obtienes

Un usuario servía un modelo híbrido Mamba y fijó `--max-running-requests 8` {{issue #36889}}. El servidor aceptó el flag y reportó 8. El rendimiento se aplanó en 2 streams de todos modos. Solo una línea de info en el log decía que la caché de estado de Mamba topaba `max_running_requests` en 2.

El bucle del scheduler admite contra todos los límites a la vez, y el más pequeño gana. La solución que usó quien reportó fue más caché de Mamba, `--max-mamba-cache-size 40` con estado en bf16 y `--mem-fraction-static 0.90`, para un 75 por ciento más de rendimiento con concurrencia 12. En v0.5.22 el tope es una advertencia. Lee el log para conocer el límite que el bucle usa de verdad, no el que escribiste.

```takeaways
- Lee las líneas Prefill batch y Decode batch para ver admisión, caché, y colas.
- Mantén el valor por defecto fcfs a menos que hayas medido una ganancia de caché con lpm.
- Espera que lpm cambie a FCFS por encima de 128 peticiones en espera.
- Revisa el log para conocer el límite efectivo después de fijar un límite.
- Mide el P99 ITL antes de hacer el chunk de prefill más pequeño, porque no ayudó en nuestros runs.
- En un modelo MoE, espera que un chunk pequeño cueste tiempo de prefill, porque cada chunk vuelve a leer los expertos.
- Prueba --enable-mixed-chunk para un stream más suave cuando el prefill sigue el ritmo, y espera un primer token más lento.
- Espera que un chunk por encima del valor por defecto para tu GPU necesite más memoria libre al arrancar.
```

Sources: python/sglang/srt/managers/scheduler.py (run_event_loop, event_loop_normal, get_next_batch_to_run, run_batch, process_batch_result), python/sglang/srt/managers/schedule_policy.py (CacheAwarePolicy, CacheAgnosticPolicy, WAITING_QUEUE_PREFIX_MATCH_MAX, _determine_active_policy, _validate_and_adjust_policy), python/sglang/srt/arg_groups/fields/schedule.py at v0.5.22; SGLang paper, arXiv 2312.07104; capture/out/server-default.log; issue https://github.com/sgl-project/sglang/issues/36889; capture/gpu/summary/gb10.json and capture/gpu/summary/l4.json (mixed); capture/gpu/sweep.py (mixed sweep); capture/gpu/incidents/l4-chunk-8192-prefill-graph-oom.txt; capture/gpu/out-gb10/server-mixed-chunk.log, capture/gpu/summary/gb10.json (mixed.mixed-chunk, mixed.graphs-on-b), capture/gpu/out-gb10/server-pools.log, Lee and others, From Tokens to Layers: Redefining Stall-Free Scheduling for MoE Serving with Layered Prefill, arXiv 2510.08055 (2025-10); capture/gpu/sweep.py (the mixed sweep plan).
