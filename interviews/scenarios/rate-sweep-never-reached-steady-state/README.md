---
id: rate-sweep-never-reached-steady-state
title: A rate sweep that never reached steady state
card: scenarios
kind: incident
level: 4
roles: [inference-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [system-design, debugging, ml-depth]
tags: [capacity, request-rate, open-loop, queue, goodput, ttft]
minutes: 30
lessons: [phases/17-infrastructure-and-production/08-inference-metrics-goodput, phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [vllm-101#s-ref-lab-notes, vllm-101#s-benchmark-your-server-in-15-minutes, sglang-101#s-reading-other-peoples-benchmarks, sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: [inference-load-testing]
related: [scenarios/load-knee-and-admission-cap, inference-serving/goodput-sets-the-cap]
updated: 2026-11-03
system:
  version: vLLM 0.31.0 and SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: una L4 con 24 GB de memoria
source:
  - manuals/vllm-101/sections/r-7-lab-notes.md
  - manuals/vllm-101/sections/5-1-benchmark-your-server-in-15-minutes.md
  - manuals/sglang-101/sections/5-3-reading-other-peoples-benchmarks.md
  - manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md
  - manuals/sglang-101/capture/gpu/out-l4/server-h2h-rate-sglang.log
  - manuals/sglang-101/capture/gpu/out-l4/server-h2h-rate-vllm.log
---

## Situación

Un equipo de plataforma debe dimensionar una flota de tarjetas L4 para una nueva API de chat. Corren un rate sweep contra una tarjeta con `Qwen/Qwen3-8B`: los requests llegan a una rate fija de 0.5 a 16 por segundo, cada solicitud con un prompt de 512 tokens y una respuesta de 128 tokens. Cada ejecución completa y ninguna solicitud falla. El output sube a 286.6 tokens por segundo a 4 por segundo y aún está en 205.8 a 16. El reporte de capacidad concluye que una tarjeta puede tomar 16 requests cada segundo, así que el plan de flota divide el pico esperado entre 16.

Obtienes el reporte la noche antes de que salga la orden de compra. Muestra throughput por rate y la espera mediana por el primer token en cada rate, y etiqueta esa columna "latency under load, expected". Nada en el reporte dice cuánto duró cada ejecución ni qué hizo el clock de la GPU.

## Evidencia

- [el rate sweep de la L4 de 0.5 a 16 requests por segundo](evidence/rate-sweep-table.txt)
- [lo que hace una rate de requests fija que un loop cerrado no puede](evidence/closed-loop-against-fixed-rate.txt)
- [la longitud de la corrida del rate sweep](evidence/how-long-each-run-lasted.txt)
- [el pool de SGLang y una línea de decode con requests esperando](evidence/sglang-under-the-rate.txt)
- [el pool de vLLM y una línea de stats con requests esperando](evidence/vllm-under-the-rate.txt)
- [qué rates siguieron el paso, cuáles matchearon el target, y qué fila rehúsa comparar el manual](evidence/goodput-by-rate.txt)
- [requests completados por segundo a medida que la rate ofrecida subía pasado el pico](evidence/overload-cost-throughput.txt)

## Preguntas

1. ¿Qué columna del reporte prueba que la tarjeta siguió el paso de las llegadas, y en qué rate esa prueba se detiene?
2. Un bucle cerrado con 64 usuarios y un bucle abierto a 16 por segundo completan ambos. ¿Qué es diferente sobre la cola en los dos casos?
3. El primer token mediano a 16 por segundo fue 94,322 ms. ¿Qué sería ese número si la ejecución hubiera durado el doble, y por qué?
4. Lee las dos líneas de log. ¿Cuántos requests corrieron y cuántos esperaron en cada motor, y qué fijó ese límite?
5. Define la capacidad de esta tarjeta para un target de un segundo y 100 ms, desde la evidencia.
6. Escribe el test de rate que correrías en vez de ese, y la regla de parada que te dice que un punto está arriba de la capacidad.

## Recorrido

1. **Lee la tabla como una serie de tiempo, no como una lista de puntos.** Hasta 2 por segundo el output crece con la rate: 70.6 a 0.5, 123.6 a 1 y 227.8 a 2 para vLLM, y el TTFT mediano se queda entre 180 y 317 ms. El servidor termina trabajo tan rápido como llega. A 4 por segundo la salida es 286.6 y el TTFT mediano es 8,304 ms. A 8 la pareja es 261.8 y 27,510 ms, y a 16 es 205.8 y 94,322 ms. El output picó a 4 y luego cayó, mientras cada duplicación de la rate multiplicó el primer token por más de tres. La columna de clock cae de 1,245 MHz a 4 a 450 MHz a 16.
2. **Nombra el bucle.** El segundo listado separa los dos tipos de load test. Un bucle cerrado con un número fijo de usuarios nunca se queda atrás, porque un usuario envía el siguiente request solo después de la respuesta. Una rate fija sigue enviando ya sea que el servidor siga el paso o no. Pasada la rate que el servidor puede servir, la cola crece, y el primer token toma más tiempo con cada solicitud. Desde 4 por segundo, la columna de primer token del reporte mide tiempo de cola.
3. **Pregunta cuánto duró la ejecución.** El tercer listado da la longitud de la ejecución: al menos 32 prompts, o 30 segundos de llegadas. Un TTFT mediano de 94,322 ms desde una ejecución con 30 segundos de llegadas significa que el request típico esperó más que toda la ventana de llegadas. La cola aún estaba creciendo cuando llegó la última solicitud. Corre la misma rate el doble de tiempo y la mediana crece, porque cada segundo extra de llegadas agrega trabajo que el servidor no puede drenar. El número es una propiedad de la longitud de la ejecución, no de la tarjeta. Así es como se ve un punto arriba de la capacidad: la latencia nunca se asienta.
4. **Cuenta quién corrió y quién esperó.** SGLang corrió 37 requests con 71 en su cola y el pool 93 percent lleno. vLLM corrió 43 requests con 30 esperando y 99.7 percent de su pool en uso. Los pools contienen 24,094 y 24,096 tokens, así que unos cuarenta requests de 512 más 128 tokens caben a la vez. Todo lo que llega más rápido de lo que esos slots se liberan espera. Los motores solo difieren en cuántos admiten antes de encolar.
5. **Define capacidad desde goodput.** El manual fijó dos límites, 1 s al primer token y 100 ms por token. A 2 por segundo, vLLM sirvió una mediana de 1.36 requests por segundo dentro de esos límites y SGLang 0.88, con rangos de semilla overlapando. Desde 4 por segundo, ninguna solicitud los cumplió en ninguno de los dos motores. Así que la tarjeta sostiene ese target en algún lugar entre 2 y 4 por segundo, y el número con el que planear es 2. La fila a 16 ni siquiera es comparable: cada ejecución de ambos motores se quedó bajo 1,000 MHz después de tres intentos, así que el manual no la compara.
6. **Cuenta lo que costó la sobrecarga.** El último listado es la misma tarjeta en el bucle abierto del manual de SGLang. Pasado su pico, el servidor BF16 completó menos requests a medida que se ofrecían más: 2.01 por segundo con 4 ofrecidos, 1.91 a 8 y 1.62 a 16. El clock SM mediano cayó de 1,320 MHz con 4 ofrecidos a 465 MHz con 16, y el 70 percent de los samples mostró slowdown térmico. En esta tarjeta enfriada pasivamente, la sobrecarga no es gratis. Calienta la GPU, el clock cae, y el servidor completa menos de lo que hacía a una rate más baja.

## Resolución

El reporte confundió completación con capacidad. Una ejecución de rate fija siempre completa, porque el client deja de enviar al final de su ventana de llegadas y el servidor drena la cola después. La columna de primer token desde 4 por segundo arriba es la longitud de esa cola, y a 16 por segundo alcanzó 94,322 ms después de 30 segundos de llegadas. La tarjeta nunca sirvió 16 requests por segundo dentro de ningún target de latencia. Sirvió unos 2 por segundo dentro del target de 1 s y 100 ms, con vLLM en 1.36 y SGLang en 0.88 requests por segundo de goodput con 2 ofrecidos.

El pico se divide entre 2, no entre 16, antes de cualquier headroom. El test cambia de cuatro maneras. Corre cada rate lo bastante largo para ver si el primer token se asienta; si el TTFT mediano sube cuando extiendes la ejecución, la rate está arriba de la capacidad y el número no significa nada. Reporta goodput por rate ofrecida contra tu propio target, al lado del rendimiento. Registra el clock SM y la temperatura, y repite o descarta cualquier punto que cayó bajo el piso de clock, como hizo el manual para la fila a 16. Corre el bucle cerrado también, porque el bucle cerrado encuentra la rodilla por conteo de usuarios y el bucle abierto encuentra la rate que la tarjeta sostiene, y un plan necesita ambos.

## Desvíos

- "Cada corrida terminó, así que la tarjeta maneja 16 por segundo." Un client de rate fija deja de enviar al final de su ventana y el servidor drena la cola después. La completación está garantizada. El mediano de 94,322 ms de primer token es la cola, no el servicio.
- "El output aún era 205.8 tokens por segundo a 16, así que el throughput sostuvo." El output cayó de 286.6 a 4 por segundo a 205.8 a 16 mientras el clock caía de 1,245 a 450 MHz. El servidor hizo menos trabajo a la rate más alta, y el bucle abierto del manual de SGLang muestra la misma caída en requests completados por segundo.
- "Toma el TTFT a 16 como el peor caso que verán los usuarios." Ese valor depende de cuánto corrió el test. Extiende la ejecución y crece. Un número que crece con la longitud de la ejecución describe el test, no al servidor.
- "Cambia al engine con el TTFT más bajo a 8 por segundo." A 8 por segundo ambos motores estaban muy pasado su capacidad, 27,510 contra 37,211 ms. Elegir entre dos servidores sobrecargados por su longitud de cola no es una decisión de capacidad.

## Generaliza

Un sistema arriba de su rate de servicio no tiene steady state, así que toda latencia que midas ahí es una función de cuánto mediste. La capacidad es la rate ofrecida más alta en la que la latencia se asienta y el goodput sostiene, encontrada con un bucle abierto que corre lo bastante largo para probar el asentamiento, y confirmada con un bucle cerrado para el conteo de usuarios. La completación, el rendimiento y una mediana tomada de una cola creciente no son capacidad.

## Enseñado en

El manual de vLLM da el sweep en [las lab notes](../../../manuals/vllm-101/sections/r-7-lab-notes.md) y los dos loops en [la página de benchmark](../../../manuals/vllm-101/sections/5-1-benchmark-your-server-in-15-minutes.md#elige-un-lazo-cerrado-o-una-tasa-fija), el manual de SGLang lee la misma pareja a [una rate de llegadas fija](../../../manuals/sglang-101/sections/5-3-reading-other-peoples-benchmarks.md#el-mismo-par-con-una-tasa-de-llegada-fija) y corre su propio loop abierto en [la página de benchmark serving](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md), y [la lección de inference metrics](../../../phases/17-infrastructure-and-production/08-inference-metrics-goodput/docs/en.md) define goodput mientras [la lección de load testing](../../../phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md) nombra los cuatro patrones de carga.