---
id: smaller-prefill-chunks
title: Should the prefill chunk be smaller
card: inference-serving
kind: tradeoff
level: 3
roles: [inference-engineer]
rounds: [design-review, ml-depth]
tags: [chunked-prefill, mixed-chunk, p99-itl, moe, scheduler]
minutes: 10
lessons: []
manuals: [sglang-101#s-the-scheduler-loop-and-schedule-policy, vllm-101#s-keep-long-prompts-from-stalling-short-ones]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Los prompts largos hacen que el flujo se pause para los otros usuarios de tu servidor SGLang. Una página de tuning dice que bajes `--chunked-prefill-size`, para que los pasos de decodificación corran más a menudo entre las piezas de un prompt largo. ¿Lo seguirías? ¿Qué encontró el manual cuando lo probó, y qué probarías en su lugar?

## Respuesta corta

No sin una medición, porque el fragmento pequeño no ayudó en ninguna de las dos tarjetas en las ejecuciones del manual. En la GB10 con una tasa de llegada baja un fragmento de 1,024 empeoró el P99 ITL, 1,977 contra 929 ms con el valor predeterminado de 8,192, y a tasas más altas todos los tamaños de fragmento empataron. Probaría primero `--enable-mixed-chunk`, que pone los tokens de decodificación dentro del procesamiento inicial del prompt batch, y mediría su intercambio: en la GB10 recortó el P99 ITL 15 a 19 por ciento y a 1 y 2 solicitudes por segundo subió el primer token mediano 49 a 74 por ciento.

## Respuesta completa

### La regla detrás del consejo

El planificador corre un lote de precarga cuando puede admitir algo, y si no un paso de decodificación. El procesamiento del prompt por bloques parte un prompt largo en piezas de a lo más el tamaño del fragmento, una pieza por precarga batch. El valor predeterminado depende de la memoria de GPU: 4,096 en una L4 de 22 GB y 8,192 en la GB10. El consejo asume que más piezas dan más turnos a los pasos de decodificación.

### Lo que midió el manual

Cada ejecución envió 48 prompts de 1,024 a 4,096 tokens con 256 tokens de salida, a una tasa Poisson de 0.5, 1 o 2 por segundo, tres semillas:

| GPU, modelo | Chunk | Tasa por segundo | Salida tok/s | TTFT mediano | P99 ITL |
|---|---|---|---|---|---|
| GB10, Qwen3-30B-A3B | 8,192 | 0.5 | 70.1 | 892 ms | 929 ms |
| GB10, Qwen3-30B-A3B | 1,024 | 0.5 | 68.1 | 1,253 ms | 1,977 ms |
| GB10, Qwen3-30B-A3B | 8,192 | 2 | 129.3 | 269 ms | 312 ms |
| GB10, Qwen3-30B-A3B | 1,024 | 2 | 130.1 | 256 ms | 260 ms |
| L4, Qwen3-8B | 4,096 | 0.5 | 44.1 | 36.0 s | 2,579 ms |
| L4, Qwen3-8B | 1,024 | 0.5 | 43.3 | 37.4 s | 2,922 ms |

A 1 y 2 por segundo en la GB10 los tamaños estaban dentro de la dispersión de semillas uno del otro. A 0.5 por segundo el fragmento pequeño perdió, y los rangos de semillas no se solaparon. En la L4 el workload era más de lo que la tarjeta podía servir a ninguna tasa: la salida se quedó cerca de 44 tokens por segundo, el primer token tomó 36 a 62 segundos, y la peor brecha se quedó entre 2.5 y 2.9 s con cualquier chunk.

### Por qué perdió el fragmento pequeño en un modelo de mixture-of-experts

Cada fragmento de un prompt vuelve a cargar los pesos del experto elegido. Un estudio de 2025 sobre procesamiento del prompt por bloques en tales modelos midió hasta 39 por ciento más tráfico de memoria por las cargas extra. Con un fragmento de 1,024 un prompt de 4,096 tokens corre como hasta cuatro fragmentos, y cada uno lee los expertos de nuevo. El manual no midió el tráfico de expertos, así que esto es una lectura y no un resultado.

### Por qué nada ayudó en la L4

El procesamiento inicial del prompt gana cuando el planificador puede admitir algo. Con la cola llena, un fragmento más pequeño solo agrega más turnos de precarga delante de los pasos de decodificación, y el flujo aun espera. El manual espera que el arreglo sea más capacidad de precarga o menos prompts largos por segundo, y no lo probó.

### El fragmento mixto

`--enable-mixed-chunk` pone los tokens de decodificación dentro del procesamiento inicial del prompt batch, de modo que un paso de decodificación no espera un turno de precarga. En la GB10, contra una ejecución por defecto del mismo día:

| Tasa por segundo | P99 ITL, por defecto / mixto | TTFT mediano, por defecto / mixto | Salida tok/s, por defecto / mixto |
|---|---|---|---|
| 0.5 | 922 / 781 ms | 841 / 910 ms | 70.9 / 72.1 |
| 1 | 219 / 177 ms | 244 / 362 ms | 108.8 / 112.6 |
| 2 | 261 / 221 ms | 238 / 416 ms | 133.2 / 138.1 |

Un flujo más suave y un primer token más lento. El P99 ITL cayó 15 a 19 por ciento, fuera de la dispersión de semillas a 0.5 y 2 por segundo. El TTFT mediano subió 49 a 74 por ciento a 1 y 2 por segundo, fuera de la dispersión. En la L4 la opción cambió el P99 ITL 5 a 8 por ciento, dentro de la dispersión, porque la cola fijaba el ritmo. La tarjeta decidió si obtenías el intercambio.

### La otra dirección falla en el arranque

Con un fragmento de 8,192 en la L4 el servidor salió durante la captura de graphs. El espacio de caché tomó los mismos 24,094 tokens de antes, y el graph de precarga para 8,192 tokens necesitó más de los 2.33 GB que quedaban. La última línea del registro es un assert interno de PyTorch que pide un bug report. El error real es la línea de out-of-memory dos líneas arriba.

### El mismo intercambio en vLLM

vLLM no tiene un tamaño de fragmento separado. Su presupuesto de tokens juega el mismo rol, y con carga baja un presupuesto de 16,384 subió el P99 ITL 39 por ciento contra 2,048 en la GB10. Ambos engines intercambian el primer token de los prompts largos contra las brechas en el flujo, y el mejor valor se mueve con la carga.

## Seguimientos

- **Nivel 3:** ¿Por qué un fragmento pequeño costaría más cuando el modelo dirige cada token a unos cuantos expertos que en un modelo dense? Esperado: cada chunk vuelve a leer los pesos del experto elegido, así que cuatro fragmentos pueden leer los expertos cuatro veces; un modelo dense lee los mismos pesos una vez por paso en cualquier caso.
- **Nivel 3:** En la L4 ningún flag movió el flujo. ¿Por qué no? Esperado: la tarjeta no podía seguir el ritmo de los prompts, así que el procesamiento inicial del prompt ganaba cada turno que podía; un fragmento más pequeño solo agregó turnos de precarga delante de los pasos de decodificación, y el arreglo es más capacidad de precarga o menos prompts largos por segundo.
- **Nivel 4:** Subes el fragmento a 8,192 en la L4 y el servidor muere en el arranque con un assert que te pide reportar un bug. ¿Qué pasó? Esperado: el graph de precarga para 8,192 tokens necesitó más memoria de la que el espacio de caché dejó, 2.33 GB; el assert es la última línea, y la línea de out-of-memory arriba de él es la causa.

## Respuestas incorrectas

- "Los chunks más pequeños siempre suavizan el stream." En la GB10 a 0.5 solicitudes por segundo el fragmento de 1,024 subió el P99 ITL de 929 a 1,977 ms, y a tasas más altas los tamaños empataron.
- "El chunk mixto es gratis." Intercambió un flujo más suave por un primer token más lento: el TTFT mediano subió 49 a 74 por ciento a 1 y 2 solicitudes por segundo en la GB10.
- "El assert de PyTorch en el arranque es un bug de PyTorch." El error real es la línea de out-of-memory dos líneas arriba; el graph de precarga para el fragmento más grande no cabía en la memoria que el espacio de caché dejó.
- "Un chunk más grande no necesita más memoria porque el pool es el mismo." El espacio de caché se quedó en 24,094 tokens, pero el graph de precarga capturado para 8,192 tokens necesitó más de los 2.33 GB que quedaban.

## Enseñado en

[The scheduler loop and --schedule-policy](../../../manuals/sglang-101/sections/2-2-the-scheduler-loop-and-schedule-policy.md) tiene los sweeps de chunk y mixed-chunk, y [Keep long prompts from stalling short ones](../../../manuals/vllm-101/sections/3-3-keep-long-prompts-from-stalling-short-ones.md) mide el mismo intercambio en vLLM.