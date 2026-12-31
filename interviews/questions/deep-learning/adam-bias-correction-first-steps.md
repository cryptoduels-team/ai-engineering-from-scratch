---
id: adam-bias-correction-first-steps
title: What Adam's bias correction does in the first steps
card: deep-learning
kind: concept
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [optimizers, adam, bias-correction, learning-rate]
minutes: 8
lessons: [phases/03-deep-learning-core/06-optimizers]
manuals: []
practice: [adam-step]
cheatsheet: [optimizers-schedules]
related: [deep-learning/adamw-not-adam-plus-l2, deep-learning/warmup-before-the-peak-rate]
updated: 2026-11-03
---

Adam sostiene un promedio corrido del gradiente y un promedio corrido de su cuadrado, y divide cada uno por uno menos beta elevado a la t antes del update. Un compañero borra esas dos divisiones para simplificar el código. ¿Qué cambia en los primeros pasos del entrenamiento, y cuándo deja de importar el cambio?

## Respuesta corta

Ambos promedios empiezan en cero, así que en el paso uno el primer momento es solo (1 - beta1) veces el gradiente, una décima parte con beta1 en 0.9, y el segundo momento es la millésima parte del gradiente al cuadrado con beta2 en 0.999. Las divisiones reescalan ambos a estimaciones insesgadas. Sin ellas la raíz cuadrada del segundo momento se encoge más que el primer momento, así que la razón y el paso salen demasiado grandes mientras los promedios se calientan. El factor del primer momento está cerca de 1 después de unos 50 pasos, pero el factor del segundo momento, 1 - 0.999 elevado a la t, se queda muy por debajo de 1 durante miles de pasos, así que sin la división el paso permanece demasiado grande por ese tiempo.

## Respuesta completa

### Los dos promedios

```text
m = beta1 * m + (1 - beta1) * g        first moment, the mean gradient
v = beta2 * v + (1 - beta2) * g^2      second moment, the mean squared gradient
m_hat = m / (1 - beta1^t)
v_hat = v / (1 - beta2^t)
w = w - lr * m_hat / (sqrt(v_hat) + eps)
```

El primer momento es momentum: con beta1 en 0.9 promedia los últimos diez gradientes, de 1 entre (1 - 0.9). El segundo momento fija un tamaño de paso por parámetro: un peso con gradientes grandes se divide entre un número grande y se mueve menos, un peso con gradientes pequeños se mueve más.

### Por qué los promedios empiezan mal

En el paso uno, m es 0.1 veces el gradiente. El promedio no se ha calentado, y la lección lo llama diez veces demasiado pequeño. Lo mismo vale para v con un factor de 0.001. Dividir m por (1 - 0.9) en el paso uno devuelve el gradiente. En el paso 100 el factor (1 - 0.9 elevado a 100) es cerca de 1.0, así que la corrección desaparece. La regla de la lección para el primer momento: importa durante los primeros 10 pasos o así e es irrelevante después de 50. El segundo momento es más lento. Con beta2 en 0.999 su factor se acerca a 1 solo después de miles de pasos, así que su corrección dura mucho más.

### Qué hace la eliminación

Los dos momentos se encogen por factores distintos, y el update toma su razón después de una raíz cuadrada. El primer momento se encoge por 0.1. El segundo momento se encoge por 0.001, y su raíz cuadrada por menos de 0.1, así que el denominador es demasiado pequeño y el paso demasiado grande. Los updates tempranos dan pasos desmedidos sobre estadísticas construidas con uno o dos gradientes. El síntoma es una pérdida que salta en los primeros pasos y una ejecución que a veces diverge antes de estabilizarse.

### Qué más protege los primeros pasos

El warmup, una learning rate pequeña que sube en rampa durante los primeros pasos, protege el mismo periodo por una razón distinta: la corrección arregla la escala de los promedios, no su ruido. El consejo de la lección sobre ajuste: cambia primero la tasa de aprendizaje, luego beta2, casi nunca beta1 ni epsilon.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué estima el primer momento y qué el segundo? Esperado: la media corrida del gradiente, que es momentum, y la media corrida del gradiente al cuadrado, que fija un tamaño de paso por parámetro.
- **Nivel 2:** Con beta1 en 0.9, ¿cuántos gradientes pasados promedia aproximadamente el primer momento? Esperado: unos diez, de 1 entre (1 - 0.9).
- **Nivel 3:** ¿Por qué Adam aún quiere un warmup si existe la corrección de sesgo? Esperado: la corrección arregla la escala de los promedios, no su ruido; unos cuantos pasos de estadística son una mala estimación, así que una learning rate pequeña al inicio limita el daño.
- **Nivel 3:** ¿Qué hiperparámetro de Adam cambias primero cuando el entrenamiento es inestable? Esperado: la tasa de aprendizaje, luego beta2; casi nunca beta1 ni epsilon.

## Respuestas equivocadas

- "La división es un término de seguridad numérica como epsilon." Epsilon protege un denominador cero; la división por uno menos beta elevado a la t corrige la inicialización en cero de los promedios.
- "Sin ella los primeros pasos son demasiado pequeños, así que el entrenamiento solo es más lento." La raíz del segundo momento se encoge más que el primer momento, así que la razón y el paso salen demasiado grandes.
- "Ambas correcciones dejan de importar después de unos 50 pasos." Eso vale solo para el primer momento. Con beta2 en 0.999 el factor del segundo momento se queda muy por debajo de 1 durante miles de pasos.

## Enseñado en

La [lección de optimizers](../../../phases/03-deep-learning-core/06-optimizers/) construye Adam desde cero y trabaja el ejemplo del paso uno.