# RadixCache

> RadixCache indexa cada ejecución de tokens en caché en un árbol, y una petición nueva reutiliza el prefijo más largo que coincide y hace prefill del resto.

Un producto de chat envía el mismo system prompt de 2,000 tokens con cada pregunta. Un servidor sin reutilización de prefijos computa esos 2,000 tokens para cada petición, y cada usuario espera de nuevo el mismo trabajo. En nuestro Mac, ese trabajo repetido hizo que un benchmark de prefijo compartido tomara 129.7 segundos. Con la radix cache encendida, el mismo benchmark tomó 48.8 segundos.

Al terminar esta sección puedes explicar cómo el árbol encuentra un prefijo y por qué una petición en marcha conserva su prefijo. También puedes decir cómo el desalojo quita tokens de caché. Y puedes leer las líneas del log del scheduler que prueban un acierto.

## La misma carga de trabajo con y sin el árbol

El kit de captura corre dos veces el benchmark de prefijo compartido propio de SGLang. Cuatro grupos de 16 prompts comparten un system prompt de 2,048 tokens por grupo, y cada prompt agrega una pregunta de 128 tokens. El segundo servidor inicia con `--disable-radix-cache`.

| Resultado | Radix cache encendida | --disable-radix-cache |
|---|---|---|
| Duración del benchmark | 48.81 s | 129.68 s |
| Mediana del tiempo hasta el primer token | 1,358 ms | 7,222 ms |
| P99 del tiempo hasta el primer token | 3,277 ms | 13,548 ms |
| Tokens de salida por segundo | 83.91 | 31.59 |

Medimos una ejecución 2.7 veces más corto y una espera mediana del primer token 5.3 veces más corta. El log del scheduler muestra a dónde fue el tiempo.

```listing
title: un lote de prefill con la radix cache
source: capture/out/server-default.log
lang: text
note: Una línea del benchmark de prefijo compartido en la configuración por defecto.
---
[2026-10-16 14:01:00] Prefill batch, #new-seq: 7, #new-token: 955, #cached-token: 15102, token usage: 0.05, #running-req: 1, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 1472.94
```

```listing
title: lotes de prefill sin la radix cache
source: capture/out/server-no-radix-cache.log
lang: text
note: Tres líneas consecutivas del mismo benchmark con --disable-radix-cache.
---
[2026-10-16 14:02:34] Prefill batch, #new-seq: 3, #new-token: 4096, #cached-token: 0, token usage: 0.06, #running-req: 2, #queue-req: 3, #pending-token: 7883, cuda graph: False, input throughput (token/s): 2261.21
[2026-10-16 14:02:36] Prefill batch, #new-seq: 3, #new-token: 4096, #cached-token: 0, token usage: 0.08, #running-req: 4, #queue-req: 1, #pending-token: 3787, cuda graph: False, input throughput (token/s): 2245.89
[2026-10-16 14:02:38] Prefill batch, #new-seq: 2, #new-token: 3787, #cached-token: 0, token usage: 0.10, #running-req: 6, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 1626.02
```

Con el árbol, siete peticiones nuevas necesitaron 955 tokens nuevos, y 15,102 tokens vinieron de la caché. Sin el árbol, el scheduler llenó tres lotes de hasta 4,096 tokens para ocho peticiones, todos computados desde cero. El 4,096 es el tamaño de chunked prefill de [la sección 2.2](#s-the-scheduler-loop-and-schedule-policy).

```figure
id: fig-3-3
kind: comparison
title: un benchmark, dos ajustes de caché
claim: La radix cache recortó el benchmark de prefijo compartido de 129.7 a 48.8 segundos, y la espera mediana del primer token de 7,222 a 1,358 ms.
caption: Lee cada par de barras de izquierda a derecha. Ambos runs usaron los mismos 64 prompts en el mismo Mac. De capture/out/bench-shared-prefix.txt y capture/out/no-radix-cache-bench-shared-prefix.txt.
```

## La misma prueba en una L4 de 24 GB

Un Mac hace lento cada prefill, así que repetimos la prueba en una NVIDIA L4 con `Qwen/Qwen3-8B`. Esta vez cambiamos la longitud del system prompt compartido de 0 a 4,096 tokens. Cada ejecución tuvo cuatro grupos de 16 prompts, una pregunta de 128 tokens, 64 tokens de salida, y un tope de ocho peticiones concurrentes. Corrimos tres seeds por longitud.

```listing
title: prefill en la L4 con la radix cache
source: capture/gpu/out-l4/server-prefix-default.log
lang: text
note: Dos líneas del run con un prompt compartido de 2,048 tokens. Los timestamps están recortados.
---
… Prefill batch, #new-seq: 3, #new-token: 405, #cached-token: 12952, token usage: 0.58, #running-req: 1, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 1452.28
… Prefill batch, #new-seq: 4, #new-token: 546, #cached-token: 17269, token usage: 0.58, #running-req: 4, #queue-req: 0, #pending-token: 0, cuda graph: True, input throughput (token/s): 2532.09
```

```listing
title: prefill en la L4 sin la radix cache
source: capture/gpu/out-l4/server-prefix-no-radix-cache.log
lang: text
note: Dos líneas del run con un prompt compartido de 4,096 tokens. Los timestamps están recortados.
---
… Prefill batch, #new-seq: 2, #new-token: 4096, #cached-token: 0, token usage: 0.68, #running-req: 1, #queue-req: 0, #pending-token: 5527, cuda graph: True, input throughput (token/s): 1632.42
… Prefill batch, #new-seq: 2, #new-token: 4096, #cached-token: 0, token usage: 0.74, #running-req: 2, #queue-req: 0, #pending-token: 1431, cuda graph: True, input throughput (token/s): 1634.70
```

En esta ejecución la L4 hizo prefill de unos 1,600 tokens por segundo, en una tarjeta que estaba haciendo throttling. Cada lote de 4,096 tokens costó unos 2.5 segundos, y sin el árbol cada petición pagaba su prompt completo.

```figure
id: fig-3-3c
kind: chart
title: Cuanto más largo el prompt compartido, más ahorra el árbol
claim: Con un prompt compartido de 4,096 tokens en la L4, la radix cache recortó el TTFT mediano de 14,706 a 479 ms.
caption: TTFT mediano contra la longitud del prompt compartido, tres seeds por punto, en escala logarítmica. El verde es el valor por defecto y el rosa es --disable-radix-cache. De capture/gpu/summary/l4.json.
```

| Prompt compartido | TTFT mediano, caché encendida | TTFT mediano, caché apagada | Salida tok/s, caché encendida | Salida tok/s, caché apagada |
|---|---|---|---|---|
| 0 | 349 ms | 379 ms | 113.56 | 113.33 |
| 1,024 | 462 ms | 2,202 ms | 105.76 | 70.15 |
| 4,096 | 479 ms | 14,706 ms | 88.87 | 20.80 |

El reloj SM mediano fue de 1,440 MHz con la caché y de 930 MHz sin ella con 4,096 tokens compartidos. Cada seed de la ejecución sin la caché se quedó debajo de nuestro piso de 1,000 MHz.

**Medimos** una espera mediana 30.7 veces más corta y un rendimiento 4.3 veces mayor con 4,096 tokens compartidos. Toma ambos factores como límites superiores. La ejecución sin la caché tuvo una bandera de throttle térmico en el 62 por ciento de sus muestras. Su reloj fue un 35 por ciento más bajo. Una tarjeta fría reduciría el factor, pero una brecha de reloj del 35 por ciento no puede explicar un factor de 30. Sin prompt compartido, el TTFT mediano diferó en un 8 por ciento, dentro de la dispersión entre seeds, y el rendimiento fue el mismo.

El mismo barrido en el GB10 con `Qwen/Qwen3-30B-A3B-Instruct-2507` dio un factor más pequeño. A 4,096 tokens compartidos, el TTFT mediano fue 589 ms con el árbol y 5,208 ms sin él, 8.8 veces. La tasa de salida fue 120.66 contra 49.73 tok/s. El servidor sin el árbol corrió un día después del otro. Corrió con un reloj mediano de 2,376 MHz, con una bandera de throttle en el 37 por ciento de sus muestras. El servidor con el árbol corrió a 2,496 MHz.

Nuestra hipótesis para estas dos tarjetas es que el prefill era más barato en el GB10. Ese modelo activa unos 3 mil millones de parámetros por token, así que cada prompt repetido costaba menos de computar de nuevo. Quedan dos confusores. La ejecución de la L4 con throttling sin la caché infla el factor de la L4. El par del GB10 corrió en dos días con relojes distintos.

## El árbol

**RadixCache:** un radix tree sobre secuencias de tokens, cuyos nodos guardan los índices de ranuras KV de los tokens en sus aristas. El diseño viene del paper de SGLang, que llama al mecanismo RadixAttention {{paper}}. Un radix tree guarda runs de tokens en sus aristas, así que un nodo puede contener un system prompt entero.

**TreeNode:** un nodo del árbol. Guarda sus hijos, indexados por su primer token, y la ejecución de tokens en su arista {{code}}. También guarda los índices de ranuras KV de esos tokens, un conteo de bloqueos, una hora de último acceso, y un conteo de aciertos.

Cuatro operaciones hacen todo el trabajo.

1. **match_prefix** camina desde la raíz y sigue el hijo cuyo primer token coincide. Si la coincidencia termina dentro de una arista, parte ese nodo para que el límite sea exacto. Cada nodo del camino recibe una nueva hora de acceso.
2. **insert** camina igual y agrega una hoja para los tokens que no coincidieron. Si otra petición ya insertó los mismos tokens, SGLang libera las ranuras duplicadas y apunta la petición a la copia del árbol.
3. **inc_lock_ref** y **dec_lock_ref** cuentan las peticiones en marcha que usan un nodo. Un conteo por encima de cero protege todo el camino hasta la raíz.
4. **evict** libera hojas que ninguna petición bloquea, las más viejas primero, y sube por la rama a medida que las hojas desaparecen.

Una regla sorprende a la gente. Una coincidencia cubre a lo más la longitud del prompt menos uno {{code}}. El último token del prompt siempre pasa por prefill, porque el modelo necesita sus logits para muestrear el primer token de salida. Nuestro experimento de caché muestra esa regla: un prompt de 2,999 tokens reportó 2,998 tokens en caché y 1 token nuevo.

```figure
id: fig-3-3b
kind: tree
title: dos grupos del benchmark de prefijo compartido en un árbol
claim: Dos peticiones en marcha comparten un nodo de system prompt, y el árbol parte exactamente donde empiezan sus preguntas.
caption: Lee desde la raíz hacia abajo. Los números en los nodos son conteos de bloqueo mientras corren dos peticiones del grupo 1. Mecanismo de RadixCache en v0.5.22, conteos de tokens de los ajustes de nuestro benchmark de prefijo compartido.
```

## Qué árbol obtienes en v0.5.22

El nombre de clase en posts viejos y issues es `RadixCache`. En v0.5.22 el valor por defecto es `UnifiedRadixCache`, un árbol que también maneja estados de ventana deslizante y Mamba {{code}}. Los recorridos del árbol corren en un core de Rust por defecto desde v0.5.21. El log en nuestro Mac muestra la excepción.

```listing
title: el árbol en el Mac de la captura
source: capture/out/server-default.log
lang: text
note: Tres líneas del log de arranque de la configuración por defecto.
---
[2026-10-16 13:58:06] Using the Python TreeCore: the Rust TreeCore supports Linux only
[2026-10-16 13:58:06] Init Unified Radix Cache. Components: (<ComponentType.FULL: 0>,). Tree Core: UnifiedTreeCore
[2026-10-16 13:58:06] Tree cache initialized: source=default impl=UnifiedRadixCache hybrid_swa=False hybrid_ssm=False hicache_attached=False
```

El servidor sin caché imprimió las mismas tres líneas. `--disable-radix-cache` aun así construye `UnifiedRadixCache`, en un modo desactivado que no coincide con nada y no inserta nada. La clase separada `ChunkCache` que describen posts más viejos fue eliminada el 2026-10-08 {{issue #43201}}.

## Cómo usa el árbol el scheduler

La `--schedule-policy` por defecto es `fcfs`, primero en llegar, primero en ser servido {{code}}. El orden de longest-prefix-match del paper, `lpm`, es una elección que tú haces. El código ordena por longitud de prefijo solo mientras esperen 128 peticiones o menos, porque comparar cada petición en espera cuesta tiempo {{code}}. Por encima de eso, `lpm` usa el orden FCFS.

El scheduler también evita un desperdicio dentro de una ronda. Cuando varias peticiones en espera comparten un prefijo que aún no está en caché, deja que una haga prefill de la parte compartida primero. Las otras la reutilizan en la siguiente ronda. [La sección 2.2](#s-the-scheduler-loop-and-schedule-policy) cubre las políticas completas.

## Nuestra posición: deja la radix cache encendida

En nuestras ejecuciones sin un prompt compartido, en la L4 y en el GB10, la caché no costó nada medible. No probamos su costo bajo desalojo pesado. Los tokens en caché viven en el mismo pool que las peticiones en marcha, y el desalojo los libera a demanda. Conocemos una razón para apagarla: probar si una respuesta incorrecta viene de KV reutilizado. Incluso así, prueba primero `--kv-canary log`, que comprueba las ranuras KV buscando corrupción mientras la caché sigue encendida {{code}}.

Luego mide el hit rate junto con cada otra función que agregues. El issue #32459 es la advertencia {{issue #32459}}. Un equipo con tráfico de agente multivuelta vio un hit rate de prompts profundos de 97 por ciento sin speculative decoding. Con EAGLE fue de 40 a 53 por ciento. El rendimiento de entrada cayó de 43,981 a 12,881 tokens por segundo, sin ningún error en los logs. La causa candidate era el KV extra que reserva el speculative decoding, que obligó al árbol a desalojar prompts en caché.

Los reportes de campo ponen el folclore en proporción. vLLM reutiliza prefijos, así que comparar motores mide dos cachés una contra otra. Una prueba independiente de 16 modelos en una A10G encontró a SGLang adelante en prefijos repetidos {{field Varad More 2026-04}}. La ganancia fue de 20 a 40 ms de tiempo hasta el primer token en modelos de 7B a 9B. Una prueba de RunPod de un modelo 70B con 7,000 tokens en caché midió 35.0 contra 32.8 tokens por segundo por stream {{field RunPod 2025-06}}. El paper de SGLang reporta hasta 6.4 veces más rendimiento {{paper}}, que es el mejor caso de los autores contra los sistemas de 2024.

```takeaways
- Deja la radix cache encendida, y apágala solo para aislar un bug de KV.
- Espera que la ganancia crezca con la longitud del prompt compartido.
- Lee #cached-token y #new-token en las líneas de prefill para probar un acierto.
- Espera que el último token del prompt haga prefill, incluso con un acierto completo.
- Elige lpm solo para lotes offline con prefijos compartidos y colas cortas.
- Mide el hit rate de nuevo después de agregar speculative decoding.
```

Sources: python/sglang/srt/mem_cache/radix_cache.py (TreeNode, match_prefix, insert, evict, inc_lock_ref), python/sglang/srt/mem_cache/unified_radix_cache.py, python/sglang/srt/mem_cache/unified_cache/tree_core_registry.py, python/sglang/srt/mem_cache/registry.py, python/sglang/srt/managers/schedule_batch.py (_compute_max_prefix_len), python/sglang/srt/managers/schedule_policy.py, python/sglang/srt/arg_groups/fields/schedule.py at v0.5.22, capture/out/bench-shared-prefix.txt, capture/out/no-radix-cache-bench-shared-prefix.txt, capture/out/server-default.log, capture/out/server-no-radix-cache.log, capture/out/cache-experiment.txt, the SGLang paper (arXiv 2312.07104), issues #32459 and #43201, the RunPod report of 2025-06-15, the Varad More benchmark of 2026-04-22. capture/gpu/out-l4/server-prefix-default.log, capture/gpu/out-l4/server-prefix-no-radix-cache.log, capture/gpu/summary/l4.json. capture/gpu/summary/gb10.json.
