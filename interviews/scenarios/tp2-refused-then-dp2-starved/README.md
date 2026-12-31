---
id: tp2-refused-then-dp2-starved
title: Tensor parallel refused, data parallel starved
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [tensor-parallel, data-parallel, shared-gpu, kv-pool, load-balancing, round-robin]
minutes: 25
lessons: []
manuals: [sglang-101#s-tp-size-dp-size-and-attn-dp-size, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu, scenarios/load-knee-and-admission-cap]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: un nodo con dos GPU L4, la segunda compartida con pods de otro equipo
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-tp-unbalanced-memory.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-dp2.log
  - manuals/sglang-101/capture/gpu/out-l4/server-dp2-tokens.log
  - manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
---

## Situación

Un equipo sirve `Qwen/Qwen3-8B` desde una L4 y quiere más capacidad. El nodo tiene una segunda L4, así que el plan es usar ambas. El primer intento es `--tp-size 2`. El servidor muere dos segundos después de que NCCL se levanta, con un `RuntimeError` que dice que la capacidad de memoria está desbalanceada y que algunas GPUs pueden estar ocupadas por otros procesos. Una mirada rápida al nodo muestra dos pods pequeños de otro equipo en la segunda tarjeta.

El segundo intento es `--dp-size 2`, dos copias del modelo detrás de un controller. Arranca, y el equipo corre su sweep de carga. Con 64 usuarios la pareja entrega menos output cada segundo de lo que hacía la tarjeta sola, y cada primer token toma muchos segundos. Un ingeniero del otro equipo sugiere que el nodo mismo está medio roto y pide un ticket de hardware. Te piden que leas los registros primero.

## Evidencia

- [lo que sostenía la segunda GPU minutos antes del arranque](evidence/the-other-tenant.txt)
- [el arranque de tensor parallel, dos segundos después de que NCCL se levantó](evidence/tp2-refused.txt)
- [el arranque de data parallel: los pesos y el pool de cada rank](evidence/dp2-two-pools.txt)
- [cuatro líneas de decode de los dos ranks bajo una carga de 64 requests](evidence/dp2-under-load.txt)
- [lo que hace el chequeo de tensor parallel, y por qué está correcto](evidence/the-check-and-the-rule.txt)
- [cómo el método default de load balancing llenó la copia pequeña](evidence/what-round-robin-did.txt)
- [la misma pareja con requests ruteados por conteo de tokens](evidence/routed-by-tokens.txt)

## Preguntas

1. ¿Qué compara el chequeo de tensor parallel, y por qué pasó el arranque de data parallel donde falló?
2. Las dos copias cargaron los mismos pesos. ¿Por qué un pool es un octavo del otro?
3. Bajo carga, ¿qué rank sostuvo la cola y cuál se quedó cerca de idle? ¿Qué default mandó el trabajo ahí?
4. ¿Habrían dos copias con pools iguales doblado la capacidad? ¿Qué leerías antes de reclamarlo?
5. Nombra dos fixes que mantienen ambas tarjetas y uno que no, y di cuál de ellos midió el manual.

## Recorrido

1. **Lee el chequeo en el error de tensor parallel.** Antes de cargar pesos, cada rank mide su memoria libre, y el grupo mantiene el valor más pequeño. Si ese valor está bajo 90 percent de la memoria libre local, el servidor se para. El error imprime los tres números: la memoria libre antes de cargar, 18.28 GB, la memoria local de la tarjeta, y 90 percent de esa memoria local, 19.53 GB, como la línea. La segunda tarjeta tenía 3,506 MiB en uso por dos pods de 1,746 MiB cada uno, y eso la puso bajo la línea. Ninguna flag apaga el chequeo en esta versión. El chequeo está correcto para parar, porque cada rank de un grupo de tensor parallel sostiene la misma porción de los pesos y el mismo pool, así que la tarjeta más pequeña setearía el pool para ambos.
2. **Lee por qué data parallel arrancó.** Cada copia dimensiona su propio pool, así que no hay chequeo de balance. Ambos ranks cargaron 15.28 GB de pesos. El rank 0 tuvo entonces 6.59 GB libres y el rank 1 tuvo 3.17 GB, porque los pods sostenían el resto. Los pools salieron en 24,094 tokens contra 2,925. Cuatro solicitudes de 640 tokens llenan el pequeño.
3. **Lee las cuatro líneas de decode.** El rank 1 corrió 4 requests con un token usage de 0.82 a 0.87, escribió unos 25 tokens por segundo, y tenía 59 requests en su cola. El rank 0 corrió 1 a 3 requests con un usage de 0.02 a 0.07, escribió bajo 10 tokens por segundo, y no tenía cola. El método default del controller, `auto`, resuelve a `round_robin` fuera de disaggregation, y round robin no mira pools ni colas. El benchmark mantiene 64 requests abiertos, así que 63 de ellos se sentaron en la copia pequeña, 4 corriendo y 59 esperando, y el client no podía enviarle más trabajo a la copia grande hasta que la copia pequeña devolviera un slot.
4. **Pon un número a la pérdida.** Con 64 usuarios la pareja dio 41.7 tokens por segundo contra 250.9 en una L4, y el P99 mediano al primer token sobre tres semillas fue 391 segundos para la pareja y 33.4 para una L4. La pareja también corrió a 765 y 675 MHz en las dos cargas más altas, bajo el piso de clock, mientras la tarjeta sola corrió a 1,320 y 1,080 MHz, así que parte de la pérdida es el clock. Hasta 4 usuarios la pareja ya era 16 a 41 percent más lenta, por una razón que el manual no aisló.
5. **Lee el único fix que fue medido.** Con `--load-balance-method total_tokens`, cada solicitud va a la copia que sostiene los menos tokens. La misma pareja desbalanceada entonces dio 114.7 tokens por segundo con 64 usuarios, contra 41.7 con round robin y 250.9 en una tarjeta, y el primer token mediano cayó de 4,763 a 3,977 ms. El clock fue 1,020 MHz en esa corrida contra 675 antes, así que parte de ese gain puede ser la tarjeta. El manual no midió una pareja con pools iguales, y no midió dos servidores detrás de un gateway con pesos. Su expectativa es que el data parallelism agrega capacidad solo cuando cada copia tiene aproximadamente el mismo pool.

## Resolución

El nodo no está roto. La segunda tarjeta carga otro tenant, y ambos layouts respondieron ese hecho a su manera: el chequeo de balance paró el primer layout antes de cargar, y el segundo layout le dio a una copia un pool de 2,925 tokens y luego le alimentó cada segundo request. El equipo volvió a una L4 para tráfico de producción, porque ganó a la pareja en cada carga, y pidió que los pods se movieran. Con dos tarjetas enteras, arrancarán `--dp-size 2` de nuevo y lo aceptarán solo después de que las dos líneas `#tokens` de los ranks `DP0` y `DP1` lean aproximadamente lo mismo.

La pareja de líneas de decode es la evidencia para esta lectura: el rank con el pool pequeño sostuvo 59 requests esperando mientras el rank con el pool grande usó 2 a 7 percent de su pool. Ruteando por conteo de tokens subió a la pareja de 41.7 a 114.7 tokens por segundo con 64 usuarios y aún perdió contra la tarjeta sola, así que el pool, y no el router, es el límite a arreglar.

## Desvíos

- "Tensor parallel es rechazado, así que usa data parallel, que arranca." Arrancar no es servir. Lee la línea `#tokens` de cada rank antes del load test, porque cada copia dimensiona su propio pool y nadie los comprueba entre sí.
- "Baja la fracción de memoria para que pase el chequeo de tensor parallel." El chequeo compara memoria libre antes de cargar los pesos, no la fracción. La tarjeta más pequeña aún setearía el pool para ambos ranks.
- "Round robin es justo, así que la pérdida debe ser el hardware." Round robin no lee pools ni colas. Con 64 requests abiertos, 63 se sentaron en la copia con el pool pequeño.
- "Arregla el routing y las dos copias doblarán el throughput." Ruteado por tokens, la pareja dio 114.7 tokens por segundo contra 250.9 para una tarjeta. El pool pequeño aún está ahí, y parte del gain fue un clock más alto.

## Generaliza

Un layout de paralelismo es una promesa de que cada miembro carga una porción igual. El tensor parallelism comprueba esa promesa antes de cargar y se para cuando una tarjeta está corta. El data parallelism no hace chequeo y le da a cada copia lo que su tarjeta tiene de sobra, así que una tarjeta compartida se convierte en una copia pequeña que un router ciego llena primero. Antes de agregar una GPU, lee qué más vive en ella, y después del arranque, lee la línea del pool de cada rank. La capacidad que no verificaste por rank es una suma que no suma.

## Enseñado en

La página de paralelismo de SGLang 101 registra ambos arranques y el fix de routing en [lo que pasó en dos L4s](../../../manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md#lo-que-pasó-en-dos-l4) y [data parallelism en la misma pareja](../../../manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md#el-data-parallelism-en-el-mismo-par-perdió), y la página de memoria explica por qué un pool se dimensiona desde la memoria libre de su propia tarjeta en [cómo SGLang decide el split](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md#cómo-decide-sglang-la-división).