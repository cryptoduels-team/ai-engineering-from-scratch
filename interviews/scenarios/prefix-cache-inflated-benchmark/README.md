---
id: prefix-cache-inflated-benchmark
title: More load gave a faster first token
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [benchmark, prefix-cache, ttft, experiment-hygiene]
minutes: 25
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [sglang-101#s-sglang-benchmark-serving, vllm-101#s-benchmark-your-server-in-15-minutes]
practice: []
cheatsheet: [inference-load-testing, sglang-serving]
related: [inference-serving/prefix-cache-order, inference-serving/goodput-sets-the-cap]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: un GB10 (DGX Spark)
source:
  - manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.command.txt
  - manuals/sglang-101/capture/gpu/out-gb10/bench-random-c8.txt
  - manuals/sglang-101/capture/gpu/out-gb10/bench-random-c32.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.log
  - manuals/sglang-101/capture/gpu/out-l4/prefix-cache-flush.txt
---

## Situación

Un benchmark kit arranca un servidor SGLang con `Qwen/Qwen3-30B-A3B-Instruct-2507` y corre un sweep de carga contra él. Cada ejecución envía prompts aleatorios de 512 tokens y pide 128 tokens de vuelta. El kit corre cada cap de concurrencia una vez, una después de la otra, en el mismo servidor.

El reporte dice que un límite de 8 dio un primer token mediano de 677.61 ms, y un límite de 32 dio 390.38 ms. Cuatro veces la carga dio un primer token más rápido. Un compañero quiere publicar el resultado como "el scheduler se vuelve más eficiente bajo carga". Revisas la ejecución antes de que salga.

## Evidencia

- [el comando del servidor](evidence/server-command.txt)
- [el bloque de primer token con un cap de 8](evidence/ttft-cap-8.txt)
- [el bloque de primer token con un cap de 32](evidence/ttft-cap-32.txt)
- [los argumentos del client](evidence/client-arguments.txt)
- [dos líneas de prefill de la corrida con un cap de 32](evidence/prefill-lines.txt)
- [los mismos caps con tres semillas](evidence/three-seed-rerun.txt)
- [una carga cuatro veces seguidas](evidence/flush-test.txt)

## Preguntas

1. ¿Qué explicaciones calzan con un primer token mediano que cae cuando la carga sube? Nombra al menos dos antes de leer los registros.
2. La media y el P99 con un límite de 32 son mucho más altos que la mediana. ¿Qué te dice esa forma?
3. ¿Qué en los argumentos del client hace que dos ejecuciones envíen los mismos prompts?
4. ¿Qué prueban las líneas de prefill, y qué no prueban?
5. ¿Cómo corres el sweep de nuevo para que el resultado sea confiable?

## Recorrido

1. **Duda una muestra.** Ningún modelo de cola hace que el primer token sea más rápido bajo más carga. Cada cap corrió una vez, así que el primer sospechoso es el método, no el planificador. Escribe las causas candidatas: una caché caliente, un clock de GPU diferente, un pool diferente, o ruido en una ejecución.
2. **Lee toda la distribución.** Con un límite de 32 la mediana fue 390.38 ms, pero la media fue 1166.51 ms y el P99 fue 2910.22 ms. Una mediana muy abajo de la media dice que las solicitudes se parten en un grupo rápido y un grupo lento. Algo hizo que parte de los requests fuera barato.
3. **Lee los argumentos del client.** La ejecución usó el dataset random con `seed=7` y `flush_cache=False`. La misma semilla envía los mismos primeros prompts en cada ejecución. Nada limpió la caché entre corridas en el mismo servidor.
4. **Lee el registro del servidor.** Dos lotes de prefill admitieron 14 y 15 requests que necesitaban un token nuevo cada uno, con 6879 y 7634 tokens en caché. Esos prompts ya estaban en la caché desde la ejecución anterior. Un prompt en caché se salta su prefill, así que su primer token llega rápido.
5. **Cuenta, luego prueba.** El manual contó las líneas de prefill de cada ejecución. Con un límite de 32, 64 de los 128 prompts estaban en la caché antes de que la ejecución empezara. Con un límite de 8, 16 de los 64. La mitad de los requests tenía la ventaja con 32, y un cuarto con 8. Luego cambia la variable que la lectura culpa: corre cada cap con tres semillas, y el resultado de 677.61 ms no vuelve.

## Resolución

La prefix cache hizo el resultado. El kit reusó una semilla y un servidor y nunca hizo flush a la caché, así que cada ejecución encontró los prompts de la ejecución anterior. El sweep con semillas 1, 2 y 3 dio una mediana de 209.98 ms con un límite de 8 y 416.37 ms con un límite de 32. Con corridas limpias, el primer token se pone más lento a medida que el límite crece, como predice la cola.

El fix es un protocolo, no una opción del servidor:

1. Arranca cada ejecución con una caché vacía. Pasa `--flush-cache` al benchmark client, llama `POST /flush_cache`, o reinicia el servidor.
2. Comprueba que el flush corrió. El servidor hace flush solo cuando ninguna solicitud corre o espera.
3. Usa una semilla nueva para cada ejecución, para que el client envíe prompts nuevos.
4. Registra `sglang:cached_tokens_total` antes y después de cada ejecución, y escribe los tokens en caché al lado del resultado.

Una prueba separada en una L4 midió el tamaño del efecto. Una repetición sin flush leyó un primer token mediano unas 4.8 veces más bajo que la ejecución fresca. Después de un flush, volvió cerca de la ejecución fresca.

## Desvíos

- "El scheduler hace mejor batching con un cap alto." Una cola solo puede agregar tiempo de espera. La mediana cayó porque la caché removió trabajo de prefill.
- "Apaga la prefix cache para el benchmark." Producción corre con la caché encendida. Resétala entre corridas y registra los hits, para que el test mida el servidor real.
- "Corre más requests en cada cap con la misma semilla." Más requests con la misma semilla repiten los mismos prompts y mantienen la caché caliente.
- "Culpa al clock de la GPU." Un cambio de clock puede mover un resultado, pero las líneas de prefill muestran tokens en caché, que un cambio de clock no puede hacer.

## Generaliza

Un benchmark que repite sus inputs mide su propia cache. Antes de confiar en un resultado que corre contra la dirección esperada, lee la distribución completa, comprueba qué estado se arrastra entre corridas, y cambia la única variable que tu explicación culpa. Corre tres semillas por punto y reporta el rango. El tiempo por token está menos expuesto a este error que el primer token, porque un hit de caché remueve trabajo de prefill y deja el trabajo de decode igual.

## Enseñado en

[La sección sobre pruebas de rendimiento de SGLang 101](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md#reinicia-la-caché-de-prefijos-entre-ejecuciones) encuentra este resultado y su causa, y [la lección de load testing](../../../phases/17-infrastructure-and-production/22-load-testing-llm-apis/) explica por qué prompts idénticos en un loop test solo miden un punto.