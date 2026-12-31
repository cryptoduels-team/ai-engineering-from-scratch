---
id: small-pool-lru-thrash
title: LRU thrash in a small pool, then a crash
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, agentic-ai-engineer]
rounds: [debugging, ml-depth]
tags: [eviction, radix-cache, kv-pool, lru, cuda-graphs, multi-turn]
minutes: 25
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-eviction-policies-and-hicache, sglang-101#s-operating-sglang, sglang-101#s-mem-fraction-static-and-startup-sizing, sglang-101#s-forwardmode-and-cuda-graphs]
practice: []
cheatsheet: []
related: [scenarios/request-id-at-prompt-start]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-0.6B
  hardware: la segunda L4 compartida de un nodo de dos GPU, sin bloqueo de reloj
source:
  - manuals/sglang-101/capture/gpu/out-l4/eviction-multiturn.txt
  - manuals/sglang-101/capture/gpu/out-l4/small-pool-crash.txt
  - manuals/sglang-101/sections/3-5-eviction-policies-and-hicache.md
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situación

Un coding assistant mantiene una sesión para cada usuario y reenvía todo el historial en cada turno. El equipo sirve un modelo pequeño con SGLang en una GPU que otro equipo también usa, así que setean `--max-total-tokens 8192` para dejarle espacio al vecino. En un load test con 24 sesiones de 6 turnos con 8 usuarios a la vez, los primeros turnos son rápidos. Desde el cuarto turno el primer token toma hasta 716 ms, y el punto de acceso de métricas muestra el cache hit rate cayendo hacia cero.

Luego aparecen dos tipos de fallo. En algunas corridas el servidor se para con `CUDA error: an illegal memory access was encountered`. En otras corridas el log se para sin error mientras la GPU se queda en 100 percent y cada client espera. El equipo sospecha la política de eviction y pregunta si cambiar de `lru` a `lfu`.

## Evidencia

- [el engine, el modelo y el trace multi-turn](evidence/trace-and-pool.txt)
- [el hit rate sobre todo el trace y por turno, por tamaño de pool y política](evidence/hit-rate-by-turn.txt)
- [el tiempo mediano al primer token en los turnos 5 y 6](evidence/ttft-at-late-turns.txt)
- [el comando del servidor, el trace, y el conteo de aborts y hangs por variante](evidence/aborts-and-hangs.txt)
- [el abort, el hang, y lo que escondió la falla](evidence/where-it-stopped.txt)

## Preguntas

1. ¿Qué remueve la eviction, qué nunca remueve, y cómo `lru` escoge la víctima?
2. Lee los hit rates por turno de la primera fila. Describe el patrón en palabras y nombra el mecanismo detrás.
3. Con el mismo tamaño de pool, `lfu` y `slru` mantuvieron vivos los turnos tardíos. ¿Qué te dice eso sobre el working set, y qué más lo arregla?
4. Ambos fallos se paran en una llamada del planificador. ¿Qué dos cambios hicieron desaparecer la falla, y qué cuesta cada uno?
5. Ordena los fixes: un pool más grande, una política diferente, graphs off, launch blocking. ¿Cuál envías, cuál pruebas, y cuál nunca va a producción?

## Recorrido

La eviction remueve tokens en caché que ninguna solicitud en corrida sostiene, desde las hojas del árbol radix. Nunca remueve el KV de una solicitud en corrida. Con la política default la hoja con el último acceso más viejo va primero. Esa regla asume que el próximo request se parece a los recientes.

El trace en el primer listado rompe esa asunción. Veinticuatro sesiones toman turnos a una concurrencia de 8, y cada turno reenvía un historial que crece. El segundo listado muestra qué hizo el pool con eso. Con 8,192 tokens y `lru`, el hit rate por turno fue 0.11, 0.31 y 0.58 para los primeros tres turnos, luego 0.39, 0.016 y 0.013. Al turno 5 el ciclo de 24 historiales crecientes era más grande que el pool. La política evicted el prefijo de cada sesión justo antes de que esa sesión volviera, así que casi cada turno tardío pagó un prefill completo. Sobre todo el trace el hit rate fue 0.19 en ambas corridas limpias.

El mismo pool con `lfu` alcanzó 0.375 sobre el trace y mantuvo 0.34 y 0.25 en los turnos 5 y 6. Con `slru` fue 0.367, con 0.31 y 0.26. Así que las políticas de frecuencia ayudaron exactamente donde el pool era demasiado pequeño para las sesiones que regresan. Las filas de abajo muestran el fix real. A 16,384 tokens, `lru` alcanzó 0.685 y el hit rate subió a 0.83 en el turno 6. El pool default dio 0.687. Cada política que corremos en los pools más grandes aterrizó cerca de 0.69. El tercer listado convierte esto en tiempo. En los turnos 5 y 6 el primer token mediano fue 699 y 449 ms en una ejecución `lru` y 716 y 355 ms en la otra, 143 a 214 ms con `lfu` o `slru`, y 56 a 160 ms con los pools más grandes. La tarjeta no tenía clock lock, así que compara estos números solo entre sí.

El cuarto listado es el conteo de fallos. Con los valores predeterminados, CUDA graphs y el overlap scheduler encendidos, 6 corridas dieron 1 abort, 3 hangs y 2 corridas limpias. Con `CUDA_LAUNCH_BLOCKING=1`, 3 de 3 fueron limpias. Con `--disable-cuda-graph`, 4 de 4 fueron limpias. Cuando hierarchical caching estaba encendido, 1 de 3 aún abortó. El quinto listado muestra que el abort y cada hang se pararon en el mismo lugar, la llamada synchronize que espera la copia de un resultado de decode, bajo el overlap event loop. La falla no apareció con launches serializados o con graphs off, así que ningún traceback nombra el kernel. Nada se archivó upstream.

## Resolución

Dos problemas se sentaron uno sobre otro. El pool era más pequeño que el working set de las sesiones que regresan, así que `lru` thrashó desde el turno 4 en adelante. Bajo esa eviction pesada, el path default con CUDA graphs y el overlap scheduler pegó en la falla de memoria o se colgó en 4 de 6 corridas.

Haz crecer el pool primero. A 16,384 tokens el mismo trace alcanzó un hit rate de 0.685 con la política default, y los turnos tardíos mantuvieron 56 a 160 ms al primer token. Si un límite como `--max-total-tokens` configura el pool, sube el límite. Si la memoria lo configura, en una tarjeta compartida eso significa un `--mem-fraction-static` más grande o una caché KV FP8, no una política nueva. Luego lee `max_total_num_tokens` en el registro de arranque para confirmar el nuevo tamaño. Luego mide la política de nuevo. En este trace una política diferente pagó solo en el tamaño de pool que era demasiado pequeño.

Para el crash, envía `--disable-cuda-graph` como el workaround mientras el pool es pequeño. En nuestra L4 con un modelo 8B, los graphs ahorraron cerca de 1 percent de cada paso de decode, así que mide el costo en tu modelo. Un pool más grande detuvo el thrash, pero no contabilizamos crashes en los pools más grandes, así que trátalo como no probado para la falla. Mantén `CUDA_LAUNCH_BLOCKING=1` solo para debugging.

## Desvíos

- "Cambia a lfu y envíalo." Una política de frecuencia mantiene en memoria el prompt popular de ayer y hace que el prompt de hoy pague por él. Ayudó aquí solo porque el pool era demasiado pequeño, y el pool más grande hizo igual a cada política.
- "Setea CUDA_LAUNCH_BLOCKING=1 en producción." Escondió la falla en 5 de 5 corridas, y hace que cada kernel launch espere al anterior. Úsalo para debuggear, nunca para servir.
- "Enciende hierarchical caching para detener el crash." Con el tier de host encendido, 1 de 3 corridas aún abortó. El tier de host mantiene prefijos evicted, no cambia el path que falló.
- "Sube el cap de requests en corrida para que las sesiones no esperen." Más requests en corrida sostienen más del pool, así que la eviction se pone más pesada, y el hit rate cae más.

## Generaliza

Cuando un hit rate cae en turnos posteriores mientras los tempranos están bien, el working set ha crecido pasado la caché. Dimensiona la caché antes de tunear su política, porque una política solo escoge qué parte de un set demasiado pequeño perder. Y cuando una falla aparece solo bajo una forma de carga, cambia el path de ejecución un switch a la vez, y mantén el switch que serializa trabajo para el debugger, no para los usuarios.

## Enseñado en

El manual de SGLang mide el trace y las políticas en [la página de eviction y HiCache](../../../manuals/sglang-101/sections/3-5-eviction-policies-and-hicache.md), registra el crash en [la página de operación](../../../manuals/sglang-101/sections/7-1-operating-sglang.md), dimensiona el pool en [la página de fracción de memoria](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md) y pesa los graphs en [la página de CUDA graphs](../../../manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md), y [la lección de RadixAttention](../../../phases/17-infrastructure-and-production/06-sglang-radixattention/docs/en.md) construye el árbol que las políticas caminan.