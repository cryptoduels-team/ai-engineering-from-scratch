---
id: xor-needs-a-hidden-layer
title: Why one perceptron never learns XOR
card: deep-learning
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, ml-breadth]
tags: [perceptron, xor, linear-separability, hidden-layer]
minutes: 5
lessons: [phases/03-deep-learning-core/01-the-perceptron, phases/03-deep-learning-core/02-multi-layer-networks]
manuals: []
practice: [train-xor-mlp]
cheatsheet: [neural-net-basics]
related: [deep-learning/stacked-linear-layers-collapse, deep-learning/weight-matrix-rows-and-columns]
updated: 2026-11-03
---

Un perceptron único aprende las compuertas AND y OR en unos cuantos epochs. En la compuerta XOR nunca converge, ni siquiera después de 1000 epochs. ¿Por qué no, y cuál es el cambio más pequeño al modelo que hace que XOR sea aprendible?

## Respuesta corta

Un perceptron toma una suma ponderada, suma un sesgo y aplica un umbral, así que su frontera de decisión es una sola línea recta. AND y OR ponen sus unos de un lado de una línea. XOR pone los unos en (0, 1) y (1, 0), y los ceros en (0, 0) y (1, 1), y ninguna línea sola separa esos dos pares. Agrega una capa oculta: dos neuronas que computen OR y NAND, y una neurona de salida que aplica AND sobre ellas, dan XOR exactamente.

## Respuesta completa

### Lo que un perceptron puede dibujar

La salida es 1 cuando w1 x1 + w2 x2 + b es al menos 0, y 0 en otro caso. El conjunto de puntos donde la suma iguala 0 es una línea, y el entrenamiento mueve esa línea. La regla de aprendizaje es pequeña: cuando una predicción está mal, suma la tasa de aprendizaje por el error por la entrada a cada peso, y el error al sesgo. Cuando la predicción está bien, el error es 0 y nada se mueve. Sobre un dataset linealmente separable esto encuentra una línea separadora. En XOR no hay ninguna, así que los pesos siguen cambiando para siempre. La ejecución de la lección con 1000 epochs reporta que no convergió.

### La corrección

XOR iguala (x1 OR x2) AND NOT (x1 AND x2). Tres perceptrones en dos capas lo computan:

```text
OR neuron:    weights [1.0, 1.0],   bias -0.5
NAND neuron:  weights [-1.0, -1.0], bias 1.5
AND neuron:   weights [1.0, 1.0],   bias -1.5   on the two hidden outputs
```

La primera capa convierte los cuatro puntos de entrada en nuevas features. En ese espacio de características las dos clases son separables, y la neurona de salida dibuja allí una línea.

### De cableado a mano a aprendido

La función escalón no tiene un gradiente útil, así que los pesos ocultos no pueden aprenderse por backpropagation. Reemplázala por un sigmoid, que es suave, y la misma forma 2-2-1 aprende XOR desde pesos aleatorios. La lección de multi-capas muestra la versión sigmoid cableada a mano, con pesos de 20 y -20 y sesgos de -10, 30 y -30, donde los pesos grandes hacen que el sigmoid actúe como un escalón. Este es el punto donde un perceptron se vuelve una red neuronal.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué hace la regla de aprendizaje cuando una predicción está bien? Esperado: el error es 0, así que ningún peso cambia.
- **Nivel 2:** ¿Por qué la función escalón bloquea el aprendizaje en la versión de dos capas? Esperado: no tiene un gradiente útil, así que backpropagation no puede repartir culpa a los pesos ocultos; el sigmoid es suave y tiene gradiente en todas partes.
- **Nivel 2:** ¿Por qué funcionan pesos de 20 y -20 en la versión sigmoid? Esperado: los pesos grandes hacen que el sigmoid actúe como un escalón, así que cada neurona oculta es un OR o un NAND nítido.
- **Nivel 3:** ¿La función mayoría de tres entradas es linealmente separable? Esperado: sí; producir 1 cuando al menos dos entradas son 1 es un semiespacio, así que un perceptron lo aprende.

## Respuestas equivocadas

- "Entrena más o sube la learning rate." Ninguna línea separa los puntos de XOR, así que ningún número de epochs encuentra una.
- "Agrega más inputs o más neuronas en la misma capa." Una capa única más ancha aún dibuja una línea en el mismo plano.
- "Una capa oculta sin activación lo arregla." Dos capas lineales se componen en un mapa lineal, que es una línea de nuevo. La capa oculta necesita una no linealidad.

## Enseñado en

La [lección del perceptron](../../../phases/03-deep-learning-core/01-the-perceptron/) muestra la falla de XOR y la solución de las tres compuertas, y la [lección de redes multi-capas](../../../phases/03-deep-learning-core/02-multi-layer-networks/) construye la versión sigmoid.