---
id: token-budget-at-low-load
title: A larger token budget at low load
card: inference-serving
kind: tradeoff
level: 3
roles: [inference-engineer]
rounds: [design-review, ml-depth]
tags: [token-budget, chunked-prefill, p99-itl, ttft]
minutes: 10
lessons: []
manuals: [vllm-101#s-keep-long-prompts-from-stalling-short-ones]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un compañero propone `--max-num-batched-tokens 16384` para que los prompts largos obtengan su primer token antes. El servidor corre un modelo con capas de mixture-of-experts en una tarjeta. Las solicitudes llegan a media solicitud por segundo, con prompts entre 1,024 y 4,096 tokens. ¿Qué esperas que cambie, y qué medirías antes de aceptar el cambio?

## Respuesta corta

Un presupuesto más grande deja que un prompt largo termine su precarga en menos pasos, pero cada uno de esos pasos toma más tiempo, y cada stream en corrida lo espera. Con carga baja espero un primer token más rápido y un P99 ITL peor, y mediría ambos con varias semillas a la tasa real de solicitudes. En nuestra GB10 a 0.5 solicitudes por segundo, 16,384 subió el P99 ITL de 574 a 798 ms, mientras que la ganancia del primer token no superó la dispersión de semillas.

## Respuesta completa

### Lo que midió el manual

Presupuestos de 2,048 y 16,384 tokens en la GB10 con Qwen3-30B-A3B, solicitudes a una tasa fija, tres semillas por punto, cada solicitud pidiendo 64 a 256 tokens:

| Solicitudes por segundo | Presupuesto | TTFT mediano | TPOT mediano | P99 ITL |
|---|---|---|---|---|
| 0.5 | 2,048 | 1,145 ms | 149.3 ms | 574 ms |
| 0.5 | 16,384 | 906 ms | 139.4 ms | 798 ms |
| 1 | 2,048 | 454 ms | 156.5 ms | 405 ms |
| 1 | 16,384 | 477 ms | 156.9 ms | 395 ms |
| 2 | 2,048 | 560 ms | 205.5 ms | 587 ms |
| 2 | 16,384 | 595 ms | 205.1 ms | 586 ms |

A 0.5 solicitudes por segundo el presupuesto más grande subió el P99 ITL 39 por ciento, y los rangos de semillas no se solaparon. El primer token llegó antes, pero los rangos de semillas del primer token se solaparon. Así que el costo es claro y la ganancia no está confirmada. A 1 y 2 solicitudes por segundo los dos presupuestos dieron los mismos números dentro de los rangos de semillas. Todas las ejecuciones sostuvieron un reloj mediano de 2,398 a 2,411 MHz, de modo que el reloj no explica ninguna fila.

### Por qué el efecto se apaga con la tasa

A una tasa más alta más solicitudes comparten cada paso. Un prompt largo entonces llena una porción más pequeña del presupuesto, y cómo se parte en chunks importa menos. El resultado es estrecho: dos presupuestos, tres tasas bajas, un modelo, una máquina. El paper P-PAS encontró que ningún presupuesto fijo único fue el mejor en toda carga: un presupuesto grande ganó con baja presión de precarga, y uno pequeño cuando varios prefijos competían con streams en corrida.

### Un resultado abierto

El primer token mediano a 0.5 solicitudes por segundo fue más lento que a 1 solicitud por segundo para ambos presupuestos. Las tres semillas a 0.5 estuvieron por encima de 900 ms con el presupuesto de 2,048, y las tres a 1 estuvieron bajo 600 ms. Una semilla lenta no lo explica. El manual no encontró la causa y lo dice.

### Cómo decidir

1. Lee el presupuesto que usa tu servidor. La ejecución sin opciones adicionales coincidió con 2,048 en esta máquina.
2. Si el P99 ITL está demasiado alto y llegan prompts largos, baja el presupuesto.
3. Si el primer token de los prompts largos es demasiado lento y el P99 ITL tiene margen, súbelo.
4. Mide a tu tasa real de solicitudes, y otra vez cuando cambie tu carga.

`--long-prefill-token-threshold` topa los tokens que un prompt largo recibe en un paso cuando otras solicitudes esperan. Está apagado por defecto y el manual no lo probó.

## Seguimientos

- **Nivel 3:** A las dos tasas más altas los presupuestos empataron. ¿Por qué desaparece la diferencia a medida que sube la tasa? Esperado: más solicitudes comparten cada paso, de modo que un prompt largo llena una porción más pequeña del presupuesto y su chunking importa menos.
- **Nivel 3:** Ambos presupuestos dieron un primer token más tardío en la tasa más baja que en la siguiente tasa. ¿Cómo reportas eso? Esperado: las tres semillas coincidieron, así que no es una semilla lenta; la causa no se encontró, de modo que queda como un resultado abierto y ninguna regla se construye sobre él.
- **Nivel 4:** ¿Existe un presupuesto que gane en toda carga? Esperado: no; un presupuesto grande gana cuando la presión de precarga es baja y uno pequeño cuando varios prefijos compiten con streams, de modo que el valor debe moverse con la carga.

## Respuestas incorrectas

- "Un presupuesto más grande es gratis porque la GPU tiene cómputo de sobra con carga baja." Cada paso con un fragmento más grande toma más tiempo y cada stream en corrida lo espera; el P99 ITL subió 39 por ciento a 0.5 solicitudes por segundo.
- "Fija el presupuesto una vez desde el tamaño de la GPU y déjalo." El mejor valor se movió con la tasa de solicitudes en estas corridas, así que mide a tu tasa real y otra vez cuando cambie la carga.
- "La caída de 1,145 a 906 ms prueba la ganancia del primer token." Los rangos de semillas del primer token se solaparon, de modo que el costo está confirmado y la ganancia no.

## Enseñado en

[Keep long prompts from stalling short ones](../../../manuals/vllm-101/sections/3-3-keep-long-prompts-from-stalling-short-ones.md) tiene las seis filas medidas y el orden de tuning.