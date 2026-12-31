---
id: adamw-not-adam-plus-l2
title: Weight decay in the loss or in the optimizer
card: deep-learning
kind: tradeoff
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [ml-depth, design-review]
tags: [optimizers, adamw, weight-decay, regularization]
minutes: 8
lessons: [phases/03-deep-learning-core/06-optimizers, phases/03-deep-learning-core/07-regularization]
manuals: []
practice: [adam-step]
cheatsheet: [optimizers-schedules]
related: [deep-learning/adam-bias-correction-first-steps, deep-learning/train-mode-and-eval-mode]
updated: 2026-11-03
---

Quieres weight decay en un transformer entrenado con Adam. Un ingeniero agrega una penalización L2 sobre los pesos a la pérdida. Otro usa un optimizador AdamW con un argumento de weight decay. Ellos dicen que las dos son lo mismo. ¿Lo son, y cuál eliges?

## Respuesta corta

Son lo mismo solo bajo SGD simple. En Adam, una penalización dentro de la pérdida se vuelve parte del gradiente y se divide por el tamaño corrido del gradiente como cualquier otro término, así que los pesos con gran varianza de gradiente reciben menos decaimiento y los pesos con varianza pequeña reciben más. AdamW resta lr por lambda por w después del update adaptativo, así que cada peso se encoge en la misma fracción. Elige AdamW; la lección lo toma por defecto para transformers por esta razón.

## Respuesta completa

### Dónde coinciden

El término L2 lambda sobre 2 por la suma de w al cuadrado tiene gradiente lambda w. Bajo SGD el update resta lr por lambda w de cada peso, que es weight decay por definición. Ambos nombres describen una operación.

### Dónde Adam rompe la equivalencia

Adam no aplica el gradiente. Lo promedia en el primer momento, lo eleva al cuadrado en el segundo, y divide por la raíz del segundo momento. Una penalización que viaja dentro del gradiente se reescala por parámetro con esa división. Un peso con gradientes grandes y ruidosos tiene un segundo momento grande y recibe una porción pequeña del decaimiento. Un peso con gradientes tranquilos recibe una porción grande. La regularización es desigual, y la lección reporta que converge a soluciones peores que la forma desacoplada en casi toda tarea.

### Qué hace AdamW en vez de eso

```text
w = w - lr * m_hat / (sqrt(v_hat) + eps) - lr * lambda * w
```

El término de decaimiento se sienta fuera del factor adaptativo. Cada peso pierde la misma fracción lr por lambda en cada paso. En la clase desde cero de la lección esto es una línea extra después del update de Adam: resta lr por weight decay por el parámetro.

### Valores que dan las lecciones

- 0.01 para AdamW en transformers; el valor por defecto de fine-tuning también es 0.01.
- 1e-4 para SGD en CNNs, donde las dos formas coinciden.
- Hasta 0.1 para un modelo que hace overfit pesado.

### Una prueba que muestra la diferencia

El ejercicio de la lección: inicializa pesos con magnitudes grandes, entrena Adam con L2 y AdamW con el mismo decaimiento, y grafiquea la norma de los pesos a lo largo del entrenamiento. AdamW la encoge más rápido y más parejo.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el decaimiento es uniforme en AdamW? Esperado: se aplica a los pesos directamente, fuera de la división adaptativa, así que la fracción removida por paso es lr por lambda para cada peso.
- **Nivel 3:** ¿Dónde exactamente se va de malo la penalización dentro de Adam? Esperado: entra al gradiente, así que se promedia en el primer momento y se eleva al cuadrado en el segundo, y la división por la raíz del segundo momento lo reescala por parámetro.
- **Nivel 3:** ¿Qué valores de decaimiento da la lección? Esperado: 0.01 para AdamW en transformers, 1e-4 para SGD en CNNs, hasta 0.1 para un modelo con overfit pesado.
- **Nivel 4:** ¿Qué experimento muestra la diferencia en unas cuantas líneas? Esperado: parte de pesos de magnitud grande, entrena ambos con el mismo decaimiento, y grafiquea la norma de los pesos; AdamW la encoge más rápido y más parejo.

## Respuestas equivocadas

- "Weight decay y L2 son lo mismo por definición." Coinciden bajo SGD; bajo un optimizador adaptativo la penalización se reescala por parámetro.
- "Usa Adam con L2 y un lambda más grande para compensar." Un lambda más grande no arregla la desigualdad; algunos pesos aún reciben casi nada de decaimiento.
- "Adam se adapta, así que no necesita weight decay." La adaptación fija tamaños de paso; no encoge pesos. Los transformers con overfit aún necesitan decaimiento.

## Enseñado en

La [lección de optimizers](../../../phases/03-deep-learning-core/06-optimizers/) construye Adam y AdamW y explica el desacoplamiento, y la [lección de regularización](../../../phases/03-deep-learning-core/07-regularization/) da los valores de decaimiento.