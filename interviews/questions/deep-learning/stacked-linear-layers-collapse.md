---
id: stacked-linear-layers-collapse
title: Ten layers with no activation are one layer
card: deep-learning
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [screen, ml-breadth]
tags: [activation-functions, nonlinearity, linear-layers, depth]
minutes: 5
lessons: [phases/03-deep-learning-core/04-activation-functions]
manuals: []
practice: []
cheatsheet: [neural-net-basics]
related: [deep-learning/xor-needs-a-hidden-layer, deep-learning/sigmoid-gradient-after-ten-layers]
updated: 2026-11-03
---

Un ingeniero junior quita toda función de activación de una red de 10 capas para hacerla más rápida, y reporta que el entrenamiento aún corre y la pérdida aún baja. ¿Qué construyó, y por qué fallará en XOR o en un dataset en espiral?

## Respuesta corta

Dos capas lineales se componen en una: W2 (W1 x + b1) + b2 iguala (W2 W1) x + (W2 b1 + b2), que es una sola matriz y un solo sesgo. Diez capas lineales son una capa lineal con parámetros extra y la misma frontera de decisión, un hiperplano. XOR y una espiral necesitan una frontera curva, así que la red no puede ajustarlas a ningún ancho ni profundidad.

## Respuesta completa

### La sustitución

```text
h = W1 x + b1
y = W2 h + b2 = W2 W1 x + W2 b1 + b2 = A x + c
```

Los productos de matrices se componen, así que un stack de mapas lineales es un solo mapa lineal. Repite la sustitución y diez capas se pliegan en una matriz A y un vector c. La profundidad sin una no linealidad es una ilusión: el modelo tiene la capacidad de una sola capa lineal, solo que cuesta más correrla.

### Qué cambia una activación

Inserta una función no lineal g entre las capas, de modo que h = g(W1 x + b1). La sustitución falla, porque W2 g(W1 x + b1) + b2 no se reduce a A x + c. Cada capa extra con una activación agrega capacidad representacional. Eso es lo que le permite a una red doblar su frontera alrededor de una espiral o separar los puntos de XOR.

### Qué agregar de vuelta

Los defectos de la lección: ReLU para un MLP o una CNN simple, GELU para un transformer, tanh dentro de celdas recurrentes. La capa de salida es el único lugar donde una activación faltante es correcta: una cabeza de regresión emite cualquier número real, una cabeza binaria usa un sigmoid, y una cabeza multi-clase usa un softmax.

### Por qué la pérdida aún bajó

Un stack de capas lineales solo encuentra el mejor ajuste lineal a los datos. En XOR o una espiral ese ajuste está cerca del azar, pero es mejor que pesos aleatorios, así que la pérdida se mueve. Una pérdida que baja no es evidencia de que el modelo pueda representar el objetivo.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué capa tiene permitido no tener activación? Esperado: la capa de salida de un modelo de regresión, que debe producir cualquier número real.
- **Nivel 2:** ¿La red lineal profunda entrena más rápido que una capa? Esperado: no; computa la misma función con más parámetros y más multiplicaciones matriciales.
- **Nivel 2:** ¿Qué activación agregarías de vuelta para un MLP simple y para un transformer? Esperado: ReLU para el MLP y GELU para el transformer.
- **Nivel 3:** ¿Por qué el colapso no es una prueba de que la profundidad es inútil? Esperado: con una no linealidad entre las capas la sustitución falla y cada capa agrega capacidad; las redes profundas ajustan las mismas funciones con menos parámetros que las anchas y superficiales.

## Respuestas equivocadas

- "Diez capas son más profundas, así que representan más." Sin una no linealidad el producto de las matrices es una matriz; la profundidad no agrega nada.
- "Los sesgos la hacen no lineal." Un sesgo desplaza el hiperplano; no lo dobla.
- "La loss bajó, así que está aprendiendo bien." Aprende el mejor ajuste lineal, que para XOR o una espiral está cerca del azar.

## Enseñado en

La [lección de funciones de activación](../../../phases/03-deep-learning-core/04-activation-functions/) prueba el colapso y da la activación por defecto para cada arquitectura.