---
id: sigmoid-gradient-after-ten-layers
title: How much gradient survives ten sigmoid layers
card: deep-learning
kind: estimate
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [ml-depth, screen]
tags: [vanishing-gradient, sigmoid, backpropagation, activation-functions]
minutes: 8
lessons: [phases/03-deep-learning-core/03-backpropagation, phases/03-deep-learning-core/04-activation-functions]
manuals: []
practice: [mlp-backprop]
cheatsheet: [neural-net-basics]
related: [deep-learning/stacked-linear-layers-collapse, deep-learning/half-the-relus-are-dead]
updated: 2026-11-03
---

Una red tiene diez capas ocultas, cada una con activación sigmoid. Estima el factor más grande que las derivadas del sigmoid sola permiten que conserve un gradiente en el camino desde la pérdida hasta la primera capa, y di qué significa ese número para el entrenamiento.

## Respuesta corta

La derivada del sigmoid es s por (1 - s), que hace pico en 0.25 cuando la salida es 0.5. Backpropagation multiplica por esa derivada una vez por capa, así que después de diez capas los factores de activación se multiplican a lo más en 0.25 a la décima potencia, cerca de una millonésima parte. Cada capa también multiplica por su matriz de pesos transpuesta, y pesos con norma por encima de 1 pueden agrandar el gradiente, así que la cifra acota solo la parte de activación. Con los pesos iniciales pequeños de la lección, las primeras capas reciben casi ninguna señal y se quedan cerca de su inicialización mientras las últimas capas aprenden, que es el problema del gradiente que se desvanece.

## Respuesta completa

### La cadena a través de las capas

En cada capa el backward pass computa el gradiente de la pérdida con respecto a la pre-activación como el gradiente entrante por la derivada de la activación en ese punto. Con un sigmoid esa derivada es a(1 - a) para una salida a. Su máximo es 0.25, en a igual a 0.5. Tres capas de profundidad el producto es como máximo 0.25 al cubo, que es 0.0156. Diez capas de profundidad es 0.25 a la décima, que las lecciones escriben como 0.000001 y como 0.000000953674.

### Por qué la cota es optimista

El 0.25 se sostiene solo para una unidad cuya salida es exactamente 0.5. Una unidad cerca de 0 o cerca de 1 está saturada y tiene una derivada cerca de 0. Las redes reales tienen muchas unidades saturadas, así que la parte de activación se encoge más de una millonésima parte. La cota también deja fuera las matrices de pesos. Backpropagation multiplica por los pesos transpuestos de cada capa, y pesos con norma por encima de 1 pueden agrandar el gradiente, mientras que pesos pequeños lo encogen más. Un segundo costo: las salidas del sigmoid son siempre positivas, así que los gradientes sobre los pesos de una capa comparten signo y el descenso zigzaguea.

### Qué cambia la aritmética

- Tanh tiene una derivada que hace pico en 1.0, cuatro veces la del sigmoid, pero aún cae hacia 0 para entradas grandes, así que los stacks profundos de tanh también se desvanecen, solo más lento.
- ReLU tiene una derivada de exactamente 1 para inputs positivos. El gradiente pasa sin cambio y el producto no se encoge. Este es el cambio que hizo entrenables a las redes profundas.
- GELU mantiene un gradiente suave y evita la falla de unidad muerta de ReLU, que es por eso que los transformers lo usan.
- La red propia de la lección escala sus pesos iniciales por la raíz cuadrada de 2 sobre el conteo de entradas, para mantener las unidades sigmoid tempranas fuera de saturación.

### Cómo verlo en una ejecución

Registra el gradiente absoluto medio por capa. En una red sana las capas se sientan dentro de un pequeño factor una de la otra. En una red con gradiente que se desvanece la primera capa está órdenes de magnitud por debajo de la última.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué 0.25 es una cota superior y no el valor típico? Esperado: la derivada es 0.25 solo con una salida de 0.5; las unidades saturadas cerca de 0 o 1 tienen derivadas cerca de 0, así que el encogimiento real es peor.
- **Nivel 2:** ¿Cómo se compara tanh? Esperado: su derivada hace pico en 1.0, cuatro veces mejor, pero aún cae hacia 0 para entradas grandes, así que los stacks profundos de tanh también se desvanecen.
- **Nivel 3:** ¿Qué cambia ReLU en el cálculo? Esperado: la derivada es exactamente 1 para inputs positivos, así que el gradiente pasa sin cambio y el producto no se encoge.
- **Nivel 3:** ¿Cómo observas el problema sin la fórmula? Esperado: registra el gradiente absoluto medio por capa; las primeras capas muestran valores órdenes de magnitud por debajo de la última.

## Respuestas equivocadas

- "El gradiente se desvanece porque la learning rate es demasiado pequeña." Una tasa de aprendizaje más grande escala todas las capas; la razón entre la primera y la última capa se queda cerca de una millonésima parte.
- "Las salidas del sigmoid están entre 0 y 1, así que el gradiente está entre 0 y 1 y eso está bien." La derivada, no la salida, multiplica a través de las capas, y su máximo es 0.25.
- "Backpropagation está roto para redes profundas." Backpropagation computa el gradiente exacto; el gradiente mismo es diminuto por lo que atraviesa.

## Enseñado en

La [lección de backpropagation](../../../phases/03-deep-learning-core/03-backpropagation/) computa el producto a través de las capas, y la [lección de funciones de activación](../../../phases/03-deep-learning-core/04-activation-functions/) compara las derivadas de sigmoid, tanh, ReLU y GELU.