# Políticas de desalojo y HiCache

> Cuando el pool de GPU se llena, SGLang desaloja por defecto el prefijo usado hace más tiempo, y HiCache guarda los prefijos desalojados en memoria del host y en storage opcional.

Un agente de código sostiene una sesión de ocho turnos, y su historial crece más allá de 25,000 tokens. El pool de GPU contiene noventa sesiones así. Llega el usuario noventa y uno, y SGLang debe desalojar un prefijo en caché para hacer espacio. Cuando el primer usuario regresa, su historial se fue, y el servidor computa los 25,000 tokens de nuevo.

Al terminar esta sección puedes elegir una política de desalojo a partir de un hit rate medido. También puedes decidir cuándo la caché jerárquica paga su costo y cuáles de sus ajustes cambiar primero.

## Qué quita el desalojo

El desalojo solo quita tokens en caché que ninguna petición en marcha bloquea, las hojas del [radix tree](#s-radixcache). Nunca quita el KV de una petición en marcha. Ese caso es la retracción, y [la sección 2.3](#s-admission-and-retraction) lo cubre. El desalojo empieza por las hojas con el puntaje más bajo y avanza hacia la raíz.

`--radix-eviction-policy` decide el puntaje {{code}}. El valor por defecto es `lru`.

| Política | Desaloja primero | Cuándo ayuda |
|---|---|---|
| `lru` | el prefijo con el último acceso más viejo | la mayoría de las cargas, el valor por defecto |
| `lfu` | el prefijo con menos aciertos, luego el más viejo | un conjunto caliente de prompts que se mantiene estable por horas |
| `slru` | prefijos con menos de 2 aciertos, luego los más viejos | un conjunto caliente estable con un flujo de prompts de un solo uso |
| `priority` | los prefijos de peticiones de menor prioridad | tráfico mixto con prioridades de petición |
| `tlru` | el historial que no puede cambiar el tiempo de prefill del siguiente turno | agentes multivuelta con un objetivo de latencia de cola |

**Tail-Optimized LRU (tlru):** una política que conserva solo la parte de una conversación que necesita el objetivo de latencia del siguiente turno, y desaloja el resto primero. Viene de un paper que el código nombra, arXiv 2510.15152. El equipo de SGLang reporta una latencia inter-token p99 un 43.9 por ciento menor en DeepSeek-V4-Pro con concurrencia 32 {{team 2026-10}}. Ese número viene de las notas de lanzamiento de v0.5.21, y no encontramos ninguna prueba independiente de él.

`tlru` no arranca sin `--radix-eviction-policy-config`. Esa config necesita un `threshold` mayor que su `next_prompt_estimate`. Lo iniciamos con `{"threshold": 512, "next_prompt_estimate": 256}`.

## Nuestra posición: mantén lru hasta que hayas medido una razón

La documentación de SGLang da el mismo consejo: empieza con `lru` y cámbiala solo contra un hit rate medido {{docs}}. Las políticas basadas en frecuencia perjudican cuando cambia la popularidad, porque el prompt popular de ayer se queda en memoria y el de hoy la paga. Cambia la política solo cuando puedas nombrar la carga de trabajo a la que sirve la nueva política, y mide el hit rate antes y después.

Un estudio de 2026 sobre trazas de producción de dos empresas apoya ese valor por defecto. Probó 14 políticas de desalojo, y las políticas construidas para otras cachés dieron poca ganancia sobre LRU. En esas trazas, las sesiones activas enviaban sus siguientes turnos a un ritmo regular, así que la recencia predecía bien la reutilización.

El estudio encontró ganancias en dos casos estrechos. Uno es el desalojo rápido de prefijos que se usan una sola vez, cuando esos prompts llenan la caché. El otro es el desalojo que pondera cuánto cuesta computar de nuevo un fallo. No medimos esos resultados nosotros mismos. De las políticas de SGLang, `slru` es la más cercana al primer caso.

## Lo que medimos con una traza multivuelta

Corrimos una traza de 24 sesiones de chat con `Qwen/Qwen3-0.6B` el 2026-10-23. Cada sesión tenía su propio system prompt y 6 turnos de preguntas de ShareGPT, con respuestas de 64 tokens. Las sesiones tomaban turnos con una concurrencia de 8, y cada turno enviaba todo el historial de nuevo. El hit rate es el cociente entre los tokens de prompt en caché y los tokens de prompt. Esto fue en la segunda GPU de nuestro nodo L4, que su dueño comparte y que no tenía reloj fijado. El reloj no cambia un hit rate, así que lee los hit rates y no los tiempos.

```listing
title: hit rate por tamaño de pool y política, sobre toda la traza y por turno
source: capture/gpu/out-l4/eviction-multiturn.txt
lang: text
note: Cuatro filas del resumen. El run con CUDA graphs apagados, el run LFU de 16,384 tokens, y el pool por defecto están recortados.
---
pool, policy                 whole trace   hit rate per turn 1 to 6                        median SM clock
8,192 tokens, lru            0.19, 0.19    0.11, 0.31, 0.58, 0.39, 0.016, 0.013            615 MHz
…
8,192 tokens, lfu            0.375         0.11, 0.31, 0.58, 0.53, 0.34, 0.25              1,140 MHz
8,192 tokens, slru           0.367         0.11, 0.31, 0.58, 0.53, 0.31, 0.26              960 MHz
16,384 tokens, lru           0.685         rises to 0.83 at turn 6                         810 MHz
```

- **Un pool pequeño hizo que LRU hiciera thrash.** A 8,192 tokens, el ciclo de 24 sesiones era más grande que el pool. LRU desalojaba el prefijo de cada sesión justo antes de su siguiente turno, y el hit rate cayó a cerca de 1.5 por ciento en los turnos 5 y 6.
- **LFU y SLRU ayudaron solo ahí.** En el mismo pool mantuvieron 25 a 34 por ciento en los turnos 5 y 6. Sobre toda la traza, eso fue cerca del doble del hit rate de LRU.
- **Un pool más grande lo arregló.** A 16,384 tokens y en el pool por defecto, cada política que corrimos alcanzó cerca de 0.69 sobre toda la traza.

Así que una política distinta ayuda solo cuando el pool es demasiado pequeño para las sesiones que regresan. Haz crecer el pool primero, con `--mem-fraction-static` o una caché KV en FP8, y luego mide la política de nuevo. Con este tamaño de pool el servidor también se cayó en algunos runs. [La sección 7.1](#s-operating-sglang) describe el síntoma.

## HiCache: tres niveles para un árbol

**HiCache:** la caché jerárquica de SGLang, que extiende el radix tree desde la memoria de GPU hasta la memoria del host y hasta un backend de storage. `--enable-hierarchical-cache` la enciende, y está apagada por defecto {{code}}. Los niveles tienen nombres en el código y en la documentación.

- **L1:** el pool de GPU de [la sección 3.1](#s-kv-bytes-per-token-and-the-kv-pool).
- **L2:** un pool en memoria del host fijada (pinned), privado a una instancia del servidor.
- **L3:** un backend de storage opcional compartido entre instancias, que se fija con `--hicache-storage-backend`. Las opciones incluyen `file`, `mooncake`, `hf3fs`, y `nixl`.

El árbol registra dónde vive el KV de cada nodo. Una coincidencia devuelve un acierto de GPU y una longitud de acierto de host. SGLang luego carga la parte del host de vuelta en ranuras frescas de GPU, un paso por delante del cómputo que la necesita {{docs}}.

`--hicache-write-policy` decide cuándo un nodo recibe una copia en memoria del host. El valor por defecto es `write_through`. El código fija un umbral de aciertos de 1 para `write_through` y 2 para `write_through_selective` {{code}}. Así que `write_through` copia un prefijo en su primer acierto, y `write_through_selective` espera un segundo acierto. `write_back` copia un nodo solo cuando la GPU lo desaloja.

```figure
id: fig-3-5
kind: flow
title: un prefijo a través de los tres niveles de HiCache
claim: Bajo write_through, un prefijo recibe una copia en el host en su primer acierto, así que el desalojo de GPU ya no fuerza un prefill completo.
caption: Lee de izquierda a derecha para las escrituras y de derecha a izquierda para la carga de vuelta. Umbrales y valores por defecto de UnifiedRadixCache en v0.5.22.
```

## Los ajustes que deciden si ayuda

El prefetch de L3 tiene sus propias reglas. SGLang salta un prefetch de storage cuando el acierto de storage es más corto que 256 tokens {{code}}. La política de prefetch por defecto es `timeout`, que deja de esperar al storage después de un tiempo que crece con el prompt.

La documentación y el código no coinciden en ese tiempo. La documentación da una base de 2 segundos, 0.1 segundos por cada 1,024 tokens, y un máximo de 30 segundos {{docs}}. El código en v0.5.22 usa una base de 1.0 segundo y 0.25 segundos por cada 1,024 tokens {{code}}. No encontramos ningún máximo en el código de la caché. Gana el código. Un prompt de 100,000 tokens puede esperar unos 25 segundos por el storage antes de que SGLang lo compute de nuevo.

El tamaño del pool del host viene de `--hicache-ratio` o `--hicache-size`. Sin ninguno de los dos, SGLang toma hasta `--hicache-host-memory-fraction`, que vale 0.8 de la memoria del host disponible por defecto {{code}}.

## Lo que midieron otros equipos

No pudimos correr HiCache en el Mac de la captura, y la evidencia de campo es escasa. La siguiente sección tiene nuestra propia prueba en una L4. Los números que encontramos vienen del equipo de SGLang y sus socios.

- El equipo RBG de SGLang y el equipo de Mooncake corrieron un benchmark multivuelta en Kubernetes {{field Alibaba Cloud 2026-03}}. El tiempo promedio hasta el primer token fue de 5.91 segundos solo con memoria de GPU. El nivel L2 lo bajó a 3.77 segundos, y un L3 de Mooncake lo bajó a 2.58 segundos.
- El post de SGLang sobre HiCache cita a Novita {{team 2025-09}}. Novita reportó un tiempo promedio hasta el primer token un 56 por ciento menor, y un hit rate que subió de 40 a 80 por ciento.

Los reportes de falla están mejor documentados que los éxitos. En el issue #35129, una carga de vuelta que no encontró espacio desalojó los prefijos de GPU de otras sesiones, con 250,000 llamadas de desalojo contra 376 cargas de vuelta completadas {{issue #35129}}. El issue #30760 muestra un rank de paralelismo tensorial esperando para siempre en una comprobación de prefetch mientras los otros ranks avanzaron {{issue #30760}}. El issue #42465 muestra ráfagas de prompts de 540,000 tokens que cuelan todos los ranks con HiCache encendido y corren sin él {{issue #42465}}.

## Lo que medimos en una L4

Probamos L2 en una L4 de 24 GB con `Qwen/Qwen3-8B`. Cada grupo de 8 peticiones compartía un system prompt de 2,048 tokens y agregaba una pregunta de 64 tokens. Cambiamos el número de grupos de 4 a 64, mantuvimos un tope de 8 peticiones concurrentes, y corrimos tres seeds por punto. El segundo servidor agregó `--enable-hierarchical-cache --hicache-ratio 4`.

El pool de GPU contenía 24,094 tokens, unos 11 system prompts. Así que a partir de 16 grupos, el servidor por defecto tenía que desalojar prompts que necesitaría de nuevo.

```listing
title: el nivel de host en la L4
source: capture/gpu/out-l4/server-working-set-hicache.log
lang: text
note: El pool del host al arrancar, luego dos líneas de prefill del run de 64 grupos.
---
[2026-10-17 17:35:15] Allocating kv hierarchical KV host pool: 96377 tokens, 14.21 GB host memory.
[2026-10-17 18:19:03] Prefill batch, #new-seq: 4, #new-token: 4096, #cached-token: 2196, token usage: 0.65, #running-req: 2, #queue-req: 0, #pending-token: 5234, cuda graph: True, input throughput (token/s): 1431.87
[2026-10-17 18:19:03] Prefill batch, #new-seq: 3, #new-token: 953, #cached-token: 4281, token usage: 0.65, #running-req: 5, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 1251.76
```

```listing
title: la misma carga de trabajo solo con el pool de GPU
source: capture/gpu/out-l4/server-working-set-default.log
lang: text
note: Dos líneas de prefill del run de 64 grupos del servidor por defecto.
---
[2026-10-17 17:34:02] Prefill batch, #new-seq: 3, #new-token: 4096, #cached-token: 0, token usage: 0.65, #running-req: 5, #queue-req: 0, #pending-token: 1138, cuda graph: True, input throughput (token/s): 1573.58
[2026-10-17 17:34:03] Prefill batch, #new-seq: 1, #new-token: 1138, #cached-token: 0, token usage: 0.65, #running-req: 7, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 1347.58
```

```figure
id: fig-3-5c
kind: chart
title: HiCache sostuvo los prompts que el pool de GPU desalojaba
claim: Con 32 system prompts distintos en la L4, HiCache recortó el TTFT mediano de 5,449 a 817 ms.
caption: TTFT mediano contra el número de system prompts distintos, tres seeds por punto, en escala logarítmica. El rosa es solo el pool de GPU y el verde agrega el nivel de host. De capture/gpu/summary/l4.json.
```

| Grupos | Tokens de prompt a conservar | TTFT mediano, solo GPU / HiCache | Salida tok/s, solo GPU / HiCache | Reloj SM mediano, solo GPU / HiCache |
|---|---|---|---|---|
| 4 | 8,192 | 360 / 361 ms | 82.39 / 81.64 | 1,455 / 1,440 MHz |
| 16 | 32,768 | 3,259 / 553 ms | 37.95 / 74.75 | 788 / 1,223 MHz |
| 32 | 65,536 | 5,449 / 817 ms | 25.72 / 69.29 | 465 / 765 MHz |
| 64 | 131,072 | 6,821 / 3,610 ms | 21.37 / 35.93 | 450 / 450 MHz |

**Medimos** ningún costo con 4 grupos, cuando cada prompt cabía en la GPU. Con 32 grupos el nivel de host recortó la espera mediana 6.7 veces y sirvió 2.7 veces el rendimiento. Ambos servidores corraron muy por debajo de nuestro piso de reloj de 1,000 MHz ahí. El servidor con HiCache corrió a 1.65 veces el reloj del servidor por defecto. Así que las 6.7 veces mezclan el efecto de la caché con una brecha de reloj.

Con 64 grupos, los prompts necesitaban más de lo que contenían juntos los pools de GPU y host, unos 120,000 tokens. HiCache aun así recortó la espera 1.9 veces, pero ya no estaba cerca del resultado de 4 grupos.

La tarjeta estaba caliente en estos runs. Desde 16 grupos hacia arriba, el 52 al 95 por ciento de las muestras tenía la bandera térmica activada, en ambos servidores. El servidor por defecto recomputaba más y corría más caliente, así que parte de su pérdida es el reloj. Las líneas de aciertos de caché de arriba no dependen del reloj, y son la evidencia más fuerte.

El GB10 corrió la misma carga de trabajo como control, con un modelo distinto, `Qwen/Qwen3-30B-A3B-Instruct-2507`, y sin HiCache. Dejamos el nivel de host apagado ahí. El GB10 tiene una sola memoria para la CPU y la GPU, así que una copia del host tomaría memoria del mismo lugar que el pool.

```listing
title: el pool del GB10 y dos líneas de prefill del run de 64 grupos
source: capture/gpu/out-gb10/server-working-set-default.log
lang: text
note: El pool al arrancar, luego dos líneas de prefill consecutivas. Las líneas largas están recortadas.
---
[2026-10-17 19:33:31] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 260013, K size: 11.90 GB, V size: 11.90 GB
[2026-10-17 19:52:36] Prefill batch, #new-seq: 1, #new-token: 67, #cached-token: 2196, token usage: 0.01, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 29.36
[2026-10-17 19:52:36] Prefill batch, #new-seq: 7, #new-token: 476, #cached-token: 15146, token usage: 0.06, #running-req: 1, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 1605.53
```

Su pool contenía 260,013 tokens, espacio para los 64 system prompts a la vez. La segunda línea de prefill encontró 15,146 tokens en la caché para 7 peticiones nuevas. El TTFT mediano se mantuvo entre 448 y 460 ms desde 4 grupos hasta 64. No se desalojó nada, así que no había nada que un nivel de host trajera de vuelta.

Nuestra prueba apunta a una regla: el tamaño de tu conjunto de trabajo. Suma los prefijos distintos a los que regresan tus usuarios en unos pocos minutos. En nuestra prueba, el nivel de host pagó cuando esa suma fue mayor que el pool de GPU y menor que los pools de GPU y host juntos. Cuando fue menor que el pool de GPU, el nivel de host no agregó nada.

## Nuestra posición: agrega HiCache para sesiones largas, y hazlo por pasos

HiCache paga su costo cuando las sesiones superan al pool de GPU: chat multivuelta, agentes de código, y documentos largos preguntados varias veces. Para prompts cortos de un solo uso agrega copias y cargas de vuelta sin nada que reutilizar. Agrégalo en este orden, y mide el hit rate y el tiempo p99 hasta el primer token en cada paso.

1. Haz primero los prompts estables en su prefijo, como en [la sección 3.4](#s-prefix-friendly-prompts).
2. Enciende solo L2, con el `write_through` por defecto.
3. Cambia a `write_through_selective` si las copias del host usan demasiado ancho de banda de PCIe.
4. Agrega un backend L3 cuando varias instancias deban compartir prefijos.
5. Cambia la política de desalojo al final.

```takeaways
- Agrega el nivel de host cuando tus prefijos repetidos son más grandes que el pool de GPU, y mide el resultado en tu tarjeta.
- Mantén lru hasta que un hit rate medido muestre una razón para cambiarlo.
- Haz crecer el pool antes de cambiar la política cuando el hit rate cae en los turnos posteriores.
- Enciende HiCache para sesiones largas multivuelta, no para prompts de un solo uso.
- Empieza HiCache solo con memoria del host, y agrega storage después de medir.
- Confía en los timeouts de prefetch del código más que en la documentación en v0.5.22.
- Observa las tormentas de desalojo y los ranks colgados en los issues antes de desplegar HiCache.
```

Sources: python/sglang/srt/mem_cache/evict_policy.py, python/sglang/srt/mem_cache/unified_radix_cache.py (write_through_threshold, prefetch_timeout_base), python/sglang/srt/mem_cache/hybrid_cache/hybrid_pool_assembler.py (prefetch_threshold), python/sglang/srt/arg_groups/fields/memory.py at v0.5.22, docs/docs/advanced_features/hicache_design.mdx and radix_eviction_policy.mdx at v0.5.22, the v0.5.21 release notes, Liu, Yu, and Yang, When Fancy Eviction Fails: Rethinking Cache Replacement For LLM Prefix Reuse, arXiv 2609.28870 (2026-09), the SGLang HiCache post of 2025-09-10, the RBG and Mooncake post on the Alibaba Cloud blog of 2026-03-10, issues #35129, #30760, and #42465, arXiv 2510.15152. capture/gpu/out-l4/server-working-set-hicache.log, capture/gpu/out-l4/server-working-set-default.log, capture/gpu/summary/l4.json. capture/gpu/summary/gb10.json. capture/gpu/out-gb10/server-working-set-default.log. capture/gpu/out-l4/eviction-multiturn.txt, capture/gpu/out-l4/small-pool-crash.txt.
