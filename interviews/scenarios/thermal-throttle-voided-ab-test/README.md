---
id: thermal-throttle-voided-ab-test
title: A thermal throttle that voided an A/B test
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [thermal-throttle, sm-clock, cuda-graphs, benchmark, methodology]
minutes: 20
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [sglang-101#s-forwardmode-and-cuda-graphs, sglang-101#s-sglang-benchmark-serving, vllm-101#s-speed-up-decode-with-eagle3, vllm-101#s-ref-lab-notes]
practice: []
cheatsheet: [inference-load-testing]
related: [scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: una L4 con 24 GB de memoria, en un nodo cuya segunda L4 corría otros inquilinos
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-thermal-throttle.txt
  - manuals/sglang-101/capture/gpu/out-l4/graphs-sameday-starts.log
  - manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md
  - manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md
---

## Situación

Un equipo quiere saber si los CUDA graphs ayudan a su servidor `Qwen/Qwen3-8B` en una L4. Corren el sweep de concurrencia con graphs encendidos, luego el mismo sweep con graphs apagados, uno después del otro la misma tarde, tres semillas cada uno. Las dos tablas concuerdan dentro de unos pocos percent, y en varios puntos la ejecución con graphs apagados lee un poco más rápido. Concluyen que los graphs no hacen nada en esta tarjeta y planean apagarlos en producción para arrancar más rápido y ahorrar memoria.

Un compañero menciona que los fans del nodo fueron ruidosos toda la tarde, y que la otra L4 en el nodo estaba corriendo los test pods de otro equipo y un sweep FP8 al mismo tiempo.

## Evidencia

- [la primera comparación de CUDA graphs encendidos y apagados, como la leyó el equipo](evidence/first-ab-table.txt)
- [el estado de ambas GPUs en el nodo durante ese sweep](evidence/gpu-state-during-sweep.txt)
- [el arranque de cada corrida en el sweep repetido, con la espera antes de él](evidence/cooled-restarts.txt)
- [la misma comparación en una tarjeta enfriada, ambos servidores en un día](evidence/same-day-pair.txt)
- [el mismo error en un test de speculative decoding en el otro motor](evidence/the-other-engine.txt)

## Preguntas

1. Los dos sweeps concuerdan dentro de unos pocos percent. ¿Por qué esa concordancia no es evidencia de que los graphs no hacen nada?
2. Lee la línea de estado de GPU. ¿Qué flag de slowdown está set, a qué clock corre la tarjeta, y qué porción de su máximo es esa?
3. ¿Qué le hace un clock lento a un paso launch-bound y a un paso memory-bound, y por qué eso esconde un efecto de graphs en particular?
4. Diseña el protocolo que hace comparable una pareja A/B en esta tarjeta. Da la condición de arranque, la regla de repetición y lo que registras.
5. Con ese protocolo, ¿qué cambiaron los graphs en esta tarjeta, y dónde nos sorprendió el resultado?
6. El mismo error apareció en un test de speculative decoding en otro motor. ¿Cuál fue el gap de clock ahí, y qué hizo el equipo con esas corridas?

## Recorrido

Empieza con la primera tabla. El servidor default y el servidor sin graphs se sientan dentro de unos pocos percent en cada concurrencia, y los rangos de semilla overlapan. Con un usuario los rangos son 10.0 a 14.9 y 10.2 a 12.3 tokens por segundo, que es ancho para un punto que debería ser estable. El sweep no tenía telemetría de GPU, así que nada en la tabla dice qué hacía la tarjeta.

La línea de estado de GPU lo dice. La primera GPU, la que corrió el sweep, estaba a 87 C, su SM clock era 360 MHz contra un máximo de 2,040, y el flag de software thermal slowdown estaba activo mientras la tarjeta reportaba 100 percent de utilización. La segunda GPU, a 81 C, mantenía 2,025 MHz mientras corría los pods de los otros tenants. La tarjeta bajo test estaba corriendo a unas seis partes de su clock por una razón que no tiene nada que ver con las opciones del servidor.

Un CUDA graph remueve el tiempo de launch de los kernels en un paso de decode. En esta tarjeta y modelo ese ahorro es unos medio milisegundo de un paso de 60 a 70 ms, y una GPU throttleada es lenta en cada paso, así que el ahorro desaparece en el ruido. Al mismo tiempo el throttle se mueve con la temperatura y con la carga del vecino, así que dos sweeps que corrieron uno después del otro no corrieron a la misma velocidad. Concordancia dentro de unos pocos percent en una tarjeta cuyo clock vagó no es evidencia en absoluto. El equipo removió esos números.

El tercer listado muestra el método reparado. Cada ejecución del sweep repetido arrancó a 72 C o abajo, y el kit esperó esa temperatura antes de cada arranque, de 116 a 287 s. Una ejecución cuyo SM clock mediano cayó bajo 1,000 MHz fue apartada y repetida, hasta tres veces. Ambos servidores corrieron en un día, uno después del otro, con el mismo pool de 24,094 tokens, y un sampler registró el clock y la temperatura cada segundo.

La pareja del mismo día es el resultado. Hasta 16 usuarios los graphs ahorraron 0.5 a 0.7 ms de un paso, unos 1 percent, 60.15 contra 60.64 ms con un usuario. El rendimiento estuvo dentro de 1.2 percent desde 2 usuarios arriba. Con 16 y 32 usuarios el servidor sin graphs tuvo el P99 ITL más bajo, 73 contra 80 ms y 87 contra 103 ms, sin overlap de semilla, y el manual reporta ese gap sin un mecanismo para él. Con 64 usuarios batches arriba de 48 corrieron eager en ambos servidores, así que esa fila no mide graphs en absoluto.

El último listado es el otro motor. Sus primeras corridas de speculative decoding no tenían clock lock. Con un usuario la ejecución sin speculation corrió a 210 MHz y la ejecución con speculation a unos 1,400 MHz. Un gap tan grande esconde cualquier efecto de la característica, así que el equipo apartó esas corridas y lockeó el clock a 900 MHz antes de comparar de nuevo.

## Resolución

El primer A/B fue nulo. La tarjeta corrió a 360 MHz con el thermal slowdown activo, el clock no fue registrado, y los dos sweeps no compartieron clock. Cualquier conclusión sobre graphs desde esas tablas es una conclusión sobre calor.

La comparación reparada mantuvo graphs encendidos. Ahorraron unos 1 percent de cada paso de decode en este modelo dense, el empate de rendimiento sostuvo dentro de 1.2 percent, y la cola más baja inexplicable sin graphs con 16 y 32 usuarios es una razón para medir la cola en tu modelo, no una razón para apagar graphs por memoria. Dimensiona los graphs a tu tráfico en vez de eso. El método es el fix real: registra `clocks.sm` y la temperatura cada segundo durante cada benchmark, arranca cada ejecución a una temperatura que la tarjeta pueda sostener, repite cualquier corrida cuyo clock mediano cae bajo tu piso, y compara dos ejecuciones solo a clocks similares. Las lab notes del manual de vLLM nombran cuatro sesiones L4 por la misma razón, y comparan números solo dentro de una sesión.

## Desvíos

- "Ambas configs corrieron en la misma tarjeta caliente, así que el calor se cancela." El throttle se movió con la temperatura y con la carga del vecino. Dos ejecuciones una hora apartadas no compartieron clock, y una tarjeta a seis partes de su clock esconde un efecto de medio milisegundo en cualquier caso.
- "Lockea el clock en el máximo y el problema se fue." Un lock configura el clock más alto, y una GPU a alta temperatura aún se ralentiza bajo él. Lockamos a 900 MHz, un valor que la tarjeta podía sostener, y aun así apartamos corridas que cayeron bajo él.
- "Corre las dos configs en el otro orden." La segunda ejecución aún hereda el calor de la primera. Alterna las configs, enfría la tarjeta a la misma temperatura antes de cada ejecución, y registra el clock.
- "Espera un minuto entre corridas." El sweep repetido necesitó 116 a 287 s para alcanzar 72 C antes de un arranque. Espera una temperatura, no un tiempo.

## Generaliza

Cada A/B en hardware necesita un control para el hardware. Un clock que cambia con el calor o con un vecino es una variable escondida que mueve cada número por el mismo factor, y ese factor traga efectos pequeños e inventa grandes. Registra el clock con cada medición, mantén la condición de arranque fija, y trata dos números de clocks diferentes como dos números de máquinas diferentes.

## Enseñado en

El manual de SGLang registra el primer sweep y la pareja reparada en [la página de CUDA graphs](../../../manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md) y setea la regla del clock en [su página de benchmark](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md), el manual de vLLM cuenta la versión de speculative decoding en [la página de EAGLE3](../../../manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md) y nombra las sesiones en [las lab notes](../../../manuals/vllm-101/sections/r-7-lab-notes.md), y [la lección de load testing](../../../phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md) cubre lo que un client no puede ver.