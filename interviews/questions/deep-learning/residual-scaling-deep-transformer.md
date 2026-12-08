---
id: residual-scaling-deep-transformer
title: Why a deep residual stack needs more than Kaiming
card: deep-learning
kind: concept
level: 3
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, design-review]
tags: [weight-initialization, residual-connections, transformers, variance]
minutes: 12
lessons: [phases/03-deep-learning-core/08-weight-initialization]
manuals: []
practice: []
cheatsheet: [deep-learning-training]
related: [deep-learning/kaiming-factor-of-two, deep-learning/layernorm-not-batchnorm]
updated: 2026-11-03
---

Un transformer con pesos inicializados con Kaiming entrena sin problema a 20 capas y diverge a 126 capas con la misma receta. Nada más cambió. Explica por qué la profundidad lo rompe incluso con una inicialización de varianza preservada, y qué hace la corrección estilo GPT-2.

## Respuesta corta

Kaiming mantiene la varianza constante a través de cada subcapa, pero un bloque residual suma la salida del subcapa de vuelta sobre su entrada, y la varianza de una suma de términos independientes se suma. Con N sumas residuales la varianza del stream crece en proporción a N, así que un stack más profundo lleva una señal residual más grande, y los logits de atención y las activaciones feed-forward construidos con ella crecen con él. La corrección GPT-2 escala los pesos de las capas que escriben en el residual stream por 1 sobre la raíz cuadrada de 2N, para que la varianza acumulada se mantenga igual a cualquier profundidad.

## Respuesta completa

### Dos tipos de preservación de varianza

Kaiming responde una pregunta: cómo dibujar pesos para que una multiplicación matricial seguida de una ReLU devuelva una señal con la misma varianza que recibió. No sabe nada de lo que pasa después. En un bloque residual lo siguiente es una suma:

```text
x = x + sublayer(x)
```

Si la salida del subcapa tiene varianza parecida a la de x y es aproximadamente independiente de ella, la suma tiene el doble de varianza. Cada bloque suma de nuevo. Después de N sumas el stream ha crecido en proporción a N. La lección lo enuncia directamente: cada suma incrementa la varianza, y con N capas residuales la varianza crece proporcionalmente a N.

### Por qué se muestra como profundidad

A 20 capas el crecimiento es un factor modesto y el optimizador lo maneja. A 126 capas, la profundidad que la lección cita para un modelo de 405B parámetros, el stream es lo bastante grande en la inicialización para que el softmax dentro de la atención y las activaciones en los bloques feed-forward corran lejos de su rango previsto, y los primeros updates son desmedidos. Sin una corrección, dice la lección, el residual stream crecería sin cota a través del stack.

### La corrección

GPT-2 escala los pesos de las proyecciones residuales, las capas que escriben en el stream, por 1 sobre la raíz cuadrada de 2N, donde N es el número de capas. El 2 cuenta las dos escrituras por capa, una de la atención y una del bloque feed-forward. La suma de 2N contribuciones cada una escalada por ese factor tiene la misma varianza que una, así que el stream se mantiene en rango a cualquier profundidad. La lección nota que el modelo 405B usa un esquema similar y que un transformer construido desde cero debe agregar este scale por su cuenta.

### Cómo confirmar antes de cambiar nada

Empuja tokens aleatorios por el modelo sin entrenar y registra la magnitud del residual stream en cada capa. El crecimiento con la profundidad confirma el diagnóstico. Correrlo de nuevo con el scale y la curva debería quedar plana. El ejercicio de la lección hace exactamente esto sobre 50 capas.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué Kaiming no contempla esto? Expected: preserva la varianza a través de una multiplicación matricial seguida de ReLU; no sabe nada de la suma que sigue.
- **Nivel 3:** ¿Por qué 2N y no N? Expected: cada capa de transformer escribe en el stream dos veces, una desde la atención y una desde el bloque feed-forward, así que N capas hacen 2N sumas.
- **Nivel 4:** ¿Cómo confirmarías el diagnóstico antes de cambiar la inicialización? Expected: empuja input aleatorio por el modelo sin entrenar y registra la magnitud del residual stream por capa; el crecimiento con la profundidad lo confirma, y la versión escalada debería quedar plana.
- **Nivel 4:** ¿Un layout Pre-LN elimina la necesidad del scale? Expected: normaliza lo que entra a cada subcapa y ayuda a la estabilidad, pero las sumas hacia el stream se sientan fuera de la norma, así que la lección aún aplica el scale a los escritores.

## Respuestas equivocadas

- "Los modelos más profundos solo necesitan una learning rate más pequeña." Una rate más pequeña retrasa el crecimiento de los pesos; no hace nada por la varianza que se acumula en el forward pass en la inicialización.
- "Kaiming preserva la varianza, así que la profundidad no puede ser el problema." Preserva la varianza a través de cada subcapa, no a través de la suma de un subcapa con su entrada.
- "Divide el residual stream por N en la salida." La corrección debe actuar donde se acumula la varianza; escalar los escritores mantiene cada capa intermedia en rango, no solo la última.

## Enseñado en

La [lección de inicialización de pesos](../../../phases/03-deep-learning-core/08-weight-initialization/) explica el crecimiento de varianza residual y el esquema de scale de GPT-2.