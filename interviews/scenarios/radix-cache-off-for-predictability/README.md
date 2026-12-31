---
id: radix-cache-off-for-predictability
title: The radix cache turned off for predictability
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, screen, ml-breadth]
tags: [prefix-cache, radix-cache, ttft, shared-prefix, system-prompt]
minutes: 20
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-radixcache, vllm-101#s-make-repeated-prompts-hit-the-prefix-cache, vllm-101#s-ref-lab-notes]
practice: []
cheatsheet: [sglang-serving]
related: [scenarios/prefix-cache-inflated-benchmark, scenarios/request-id-at-prompt-start, inference-serving/prefix-cache-order]
updated: 2026-11-03
system:
  version: SGLang 0.5.22, with vLLM 0.31.0 as the second engine
  model: Qwen/Qwen3-30B-A3B-Instruct-2507 on the GB10, and Qwen/Qwen3-8B on the L4
  hardware: un GB10 con 128 GB de memoria unificada, y una L4 con 24 GB de memoria
source:
  - manuals/sglang-101/sections/3-3-radixcache.md
  - manuals/sglang-101/capture/gpu/out-gb10/bench-shared-prefix.txt
  - manuals/sglang-101/capture/gpu/out-gb10/no-radix-cache-bench-shared-prefix.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-prefix-default.log
  - manuals/sglang-101/capture/gpu/out-l4/server-prefix-no-radix-cache.log
  - manuals/vllm-101/sections/3-2-make-repeated-prompts-hit-the-prefix-cache.md
  - manuals/vllm-101/sections/r-7-lab-notes.md
---

## Situación

Después de un incidente de benchmark donde una prefix cache caliente hizo que un servidor cargado pareciera más rápido, un equipo de plataforma escribe una nueva política: producción y benchmarks deben acordar, así que cada servidor SGLang arranca con `--disable-radix-cache`, y las réplicas de vLLM arrancan con `--no-enable-prefix-caching`. El rollout sale un viernes.

El lunes un cliente cuyo asistente envía un system prompt de unos dos mil tokens con cada pregunta reporta que el primer token ahora toma varios segundos en vez de menos de uno, y que el servicio responde menos preguntas por minuto con el mismo conteo de usuarios. El equipo de plataforma responde que nada cambió en el modelo ni en el hardware, y que los números nuevos son los "verdaderos". Te piden que zanje.

## Evidencia

- [el benchmark de shared prefix: cuatro grupos de 16 prompts con un system prompt cada uno](evidence/the-shared-prefix-workload.txt)
- [la corrida de shared prefix en la GB10 con la radix cache encendida](evidence/gb10-with-the-cache.txt)
- [la misma corrida en la GB10 con --disable-radix-cache](evidence/gb10-without-the-cache.txt)
- [dos líneas de prefill en la L4 con la cache, 2,048 tokens compartidos](evidence/l4-prefill-with-the-cache.txt)
- [dos líneas de prefill en la L4 sin la cache, 4,096 tokens compartidos](evidence/l4-prefill-without-the-cache.txt)
- [el mismo test en el otro motor, cache encendida y apagada por longitud compartida](evidence/the-other-engine.txt)
- [la tabla de SGLang en la L4 por longitud compartida, con la salvedad del clock](evidence/the-factor-and-its-caveat.txt)

## Preguntas

1. ¿Qué cambia una prefix cache sobre el trabajo que hace un servidor, y qué deja igual?
2. De las dos ejecuciones de la GB10, cuánto se movieron el primer token y el rendimiento, y qué línea prueba que se pidió el mismo trabajo?
3. Lee las cuatro líneas de prefill de la L4. ¿Qué dicen `#new-token`, `#cached-token` y `#pending-token` sobre cada configuración?
4. Ambos motores fueron medidos. ¿El efecto pertenece a un motor, y cómo depende su tamaño de la longitud compartida?
5. La política quería números predecibles. ¿Qué fix da eso sin el costo?

## Recorrido

1. **Sabe lo que ahorra la caché.** El árbol indexa las entradas KV de cada prompt que el servidor ha visto. Un request nuevo reusa el prefijo matcheado más largo y prefillea solo los tokens después de él. El trabajo de decode se queda igual, así que un hit de caché remueve tiempo de prefill y nada más. Un system prompt que cada solicitud repite es el mejor caso: toda la parte compartida viene del árbol.
2. **Lee el workload.** El kit corre el benchmark de shared prefix del propio motor: cuatro grupos de 16 prompts, un system prompt de 2,048 tokens por grupo, una pregunta de 128 tokens en cada prompt, y un límite de ocho requests a la vez. El segundo servidor arranca con la caché deshabilitada.
3. **Compara las dos ejecuciones de la GB10.** Ambas reportan 146646 tokens de entrada sobre 64 requests, así que el client pidió el mismo trabajo. Con la caché la ejecución tomó 28.97 s y dio 141.38 tokens de salida por segundo con un TTFT mediano de 690.96 ms. Sin ella la ejecución tomó 50.26 s, el output cayó a 81.49, y el TTFT mediano subió a 2542.06 ms, con un P99 de 3304.86 ms contra 2051.54. Los tokens de entrada por segundo cuentan la misma historia: 5061.63 con el árbol y 2917.46 sin él. Las dos quejas del cliente, un primer token más lento y menos respuestas por minuto, están ambas en esta pareja.
4. **Lee las líneas de prefill de la L4.** Con la caché y un prompt compartido de 2,048 tokens, un lote prefilleó 405 tokens nuevos y tomó 12952 de la caché, y el siguiente prefilleó 546 nuevos con 17269 en caché. Sin la caché y un prompt compartido de 4,096 tokens, cada lote prefilleó 4096 tokens nuevos con 0 en caché, y 5527 tokens quedaron pendientes para el siguiente chunk. Cada solicitud pagó por su prompt entero, en fragmentos del tamaño de prefill, mientras los otros esperaban.
5. **Comprueba el otro motor.** En la L4 con vLLM, la caché mantuvo el primer token mediano cerca de 400 ms en cada longitud compartida: 408, 488, 396, 410 y 375 ms. Sin ella el primer token creció con la parte compartida: 392, 753, 1,213, 2,550 y 13,353 ms, y el output cayó de 113.6 a 19.6 tokens por segundo. El manual pide leer las últimas dos filas con cuidado, porque la GPU hizo throttle ahí, y nombra la fila de 1,024 tokens como la comparación limpia: cerca de tres veces el primer token y 50 percent más output con la caché. El efecto es el mismo en ambos motores, y crece con la longitud compartida.
6. **Acota el factor.** La tabla de SGLang en la L4 lee 479 ms contra 14,706 ms con 4,096 tokens compartidos, 30.7 veces, y 4.3 veces el rendimiento. La ejecución sin la caché corrió a 930 MHz contra 1,440 con ella, con una thermal flag en el 62 percent de sus samples, así que el manual trata ambos factores como upper bounds y nota que un gap de clock del 35 percent no puede explicar un factor de 30. Lee la pareja de la GB10, que no tuvo tal gap, para el tamaño que puedes confiar.

## Resolución

La política causó el incidente. La caché nunca fue lo que hizo mentir al benchmark; el método sí, porque el kit reusó una semilla en un servidor y nunca hizo flush entre corridas. Quitar la caché de producción quitó el ahorro de trabajo del que depende el tráfico del cliente. En la GB10, la ejecución de shared prefix vio su TTFT mediano ir de 690.96 ms a 2542.06 ms, y su output ir de 141.38 a 81.49 tokens por segundo, para los mismos 146646 tokens de entrada.

El fix es encender la caché de vuelta, en ambos motores, y hacer los benchmarks predecibles por protocolo: haz flush a la caché antes de cada ejecución que compares, usa una semilla nueva por corrida, y registra los tokens en caché al lado del resultado. Prueba el fix de producción con `#cached-token` en las líneas de prefill, que deben llevar la mayor parte de cada prompt compartido, y con el TTFT mediano del tráfico del cliente de vuelta cerca del nivel con cache. Mantén la única excepción del manual: apaga la caché solo para probar si una respuesta errónea viene de KV reusada, y prueba `--kv-canary log` primero.

## Desvíos

- "La cache hizo mentir al benchmark, así que no tiene lugar en producción." El benchmark mintió porque reusó sus prompts sin un flush. La caché en producción sirve prompts que realmente se repiten, y el system prompt del cliente es exactamente eso.
- "Solo el primer token está afectado, el throughput no cambia." En la GB10 el output cayó de 141.38 a 81.49 tokens por segundo y la ejecución tomó 50.26 s en vez de 28.97. El prefill que se computa de nuevo ocupa pasos que decode habría usado.
- "El efecto es un detalle de SGLang." El otro motor se movió de 396 a 1,213 ms con 1,024 tokens compartidos y de 375 a 13,353 ms con 4,096, en la misma tarjeta.
- "Acorta el system prompt del cliente en vez de eso." El prompt es el producto del cliente. Una característica del servidor que remueve el trabajo repetido es el fix más barato, y el manual no midió ningún costo de la caché cuando nada se comparte.
- "Déjala apagada, porque una respuesta errónea podría venir de KV reusada." Esa es la única razón que el manual acepta, e incluso ahí pide que pruebes `--kv-canary log` primero y que apagues la caché solo para el test.

## Generaliza

Un artifact de medición se arregla en la medición, no en el sistema. Cuando una caché o cualquier otro estado se arrastra entre corridas de benchmark, reseta el estado entre corridas y regístralo; no remuevas el mecanismo de producción, donde el mismo estado es el punto. Antes de cambiar un valor predeterminado que ahorra trabajo, mide el tráfico que se repite y cuenta lo que el valor predeterminado ahorra ahí.

## Enseñado en

El manual de SGLang mide la pareja en [la página de RadixCache](../../../manuals/sglang-101/sections/3-3-radixcache.md#la-misma-prueba-en-una-l4-de-24-gb), el manual de vLLM mide el otro motor en [la página de prefix cache](../../../manuals/vllm-101/sections/3-2-make-repeated-prompts-hit-the-prefix-cache.md) con la tabla completa en [las lab notes](../../../manuals/vllm-101/sections/r-7-lab-notes.md), y [la lección de RadixAttention](../../../phases/17-infrastructure-and-production/06-sglang-radixattention/docs/en.md) enseña el árbol y dónde gana y pierde.