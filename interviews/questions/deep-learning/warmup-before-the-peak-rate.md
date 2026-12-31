---
id: warmup-before-the-peak-rate
title: What a learning rate warmup protects
card: deep-learning
kind: concept
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [ml-depth, design-review]
tags: [learning-rate, warmup, schedules, adam]
minutes: 10
lessons: [phases/03-deep-learning-core/09-learning-rate-schedules, phases/19-capstone-projects/44-cosine-lr-warmup]
manuals: []
practice: [lab-learning-rate-sweep]
cheatsheet: [optimizers-schedules]
related: [deep-learning/adam-bias-correction-first-steps, deep-learning/cosine-warmup-schedule-boundaries]
updated: 2026-11-03
---

Una receta de transformer arranca la tasa de aprendizaje en cero y la sube en rampa lineal hasta el pico durante los primeros pasos, luego la decae con un cosine. Un compañero quiere arrancar en el pico para ahorrar esos pasos. Explica qué protege la rampa, cuánto debe durar, y cómo escriturarlo para que la receta escale a una ejecución más larga.

## Respuesta corta

Los primeros updates son los frágiles: los pesos se sientan cerca de su inicialización, las estimaciones corridas de Adam de la media y la varianza del gradiente están construidas con un puñado de muestras, y la norma del gradiente es grande y ruidosa. Un paso a tamaño completo sobre esa base diverge o deja al modelo en una meseta de la que nunca sale. El warmup mantiene el paso efectivo pequeño hasta que las estadísticas se estabilicen, sobre el 1 a 5 por ciento de los pasos totales, y el schedule debería expresar esa longitud como una fracción de la ejecución en vez de como un conteo de pasos fijo.

## Respuesta completa

### Qué está mal en el paso cero

Las dos estimaciones de momento de Adam arrancan en cero. La corrección de sesgo arregla su escala, pero los primeros pasos aún usan estadísticas de uno o dos gradientes, a las que la lección de schedules llama estadísticas basura. Al mismo tiempo los pesos están en su inicialización aleatoria y la norma del gradiente está en su punto más grande y ruidoso. Un paso pico sobre esa mezcla es un movimiento grande y mal dirigido. La lección del capstone da los dos desenlaces: la ejecución diverge de inmediato, o se asienta en una meseta de loss de la que nunca escapa.

### Qué hace el warmup

```text
lr(t) = lr_max * t / warmup_steps     for t below warmup_steps
```

La rate sube desde cero hasta el pico a lo largo de los pasos de warmup. Para cuando la rate completa llega, las estimaciones de momento ya vieron cientos de gradientes y los pesos se movieron de su punto de partida. Los ejemplos de ejecuciones publicadas de la lección de schedules usan un warmup de 2000 pasos hacia un pico de 3e-4 seguido de un decaimiento cosine hasta 3e-5, y un warmup sobre 375 millones de tokens hacia un pico de 6e-4.

### Cuánto dura

La lección de schedules da 1 a 5 por ciento de los pasos totales y, en caso de duda, 3 a 5 por ciento. La lección del capstone da 1 a 3 por ciento y hace el punto más fuerte: escribe el warmup como una fracción. Una ejecución de 200 millones de pasos con 2,000 pasos de warmup está en el pico casi de inmediato, y una ejecución de 20,000 pasos con el mismo conteo se calienta durante el 10 por ciento. El mismo número describe dos schedules distintos.

### Cómo ver que funcionó

Registra la norma del gradiente junto a la tasa de aprendizaje en cada paso. En un warmup bien ajustado la norma sube más o menos al mismo paso que la rate y se estabiliza después del pico. Una norma que se queda alta después de que termina la rampa dice que el pico es demasiado agresivo. Una ejecución divergente muestra el spike de la norma antes que la pérdida.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué Adam es sensible en particular en el paso cero? Esperado: sus estimaciones de momento arrancan en cero y los primeros pasos usan estadísticas de uno o dos gradientes; la corrección de sesgo arregla su escala pero no su ruido.
- **Nivel 3:** ¿Cómo se ve la norma del gradiente durante un warmup sano? Esperado: sube más o menos al mismo paso que la tasa de aprendizaje y se estabiliza después del pico; una norma que se queda alta después de la rampa dice que el pico es demasiado agresivo.
- **Nivel 4:** ¿Por qué un conteo fijo de pasos de warmup se rompe cuando la ejecución se alarga? Esperado: 2000 pasos son el 10 por ciento de una ejecución de 20,000 pasos y una porción diminuta de una ejecución de 200 millones, así que el mismo conteo da dos schedules distintos; una fracción conserva la forma.
- **Nivel 4:** Cambias el tamaño de lote. ¿Qué revisas? Esperado: la longitud del warmup y el pico; la lección de schedules lista el período de warmup como el ajuste que debe cambiar cuando cambia el tamaño de lote.

## Respuestas equivocadas

- "El warmup desperdicia pasos a una rate baja." Las lecciones le dedican 1 a 5 por ciento del entrenamiento, y una ejecución que diverge en sus primeros pasos desperdicia todos ellos.
- "La corrección de sesgo ya maneja el arranque en frío de Adam, así que el warmup es redundante." La corrección reescala los promedios; no puede convertir dos muestras en una buena estimación.
- "Fija el warmup en 2000 pasos, los runs grandes usan eso." Ese conteo era una fracción de una ejecución específica; en una ejecución corta es la mayor parte del entrenamiento, y en uno más largo no es nada.

## Enseñado en

La [lección de schedules de learning rate](../../../phases/03-deep-learning-core/09-learning-rate-schedules/) explica el warmup y da las configuraciones publicadas, y el [capstone de warmup cosine](../../../phases/19-capstone-projects/44-cosine-lr-warmup/) argumenta por un warmup fraccional y registra la norma del gradiente junto a la rate.