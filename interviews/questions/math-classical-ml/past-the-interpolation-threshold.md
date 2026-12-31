---
id: past-the-interpolation-threshold
title: Test error that falls, spikes and falls again
card: math-classical-ml
kind: concept
level: 4
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [ml-depth, system-design]
tags: [bias-variance, double-descent, overparameterization, regularization]
minutes: 15
lessons: [phases/02-ml-fundamentals/10-bias-variance]
manuals: []
practice: [lab-bias-variance]
cheatsheet: [ml-model-comparison]
related: [math-classical-ml/bag-or-boost-the-base-model, math-classical-ml/compare-two-models-with-folds]
updated: 2026-11-03
---

Un equipo sigue haciendo crecer un modelo. El error de test baja, luego se dispara cuando el conteo de parámetros se acerca al número de filas de entrenamiento, y luego vuelve a bajar mientras siguen. La curva clásica en U predice el disparo pero no la segunda caída. Explica qué muestra la curva, y dale al equipo una regla sobre el tamaño del modelo.

## Respuesta corta

El disparo está en el umbral de interpolación, donde el modelo tiene justo suficiente capacidad para ajustar cada fila de entrenamiento y queda forzado a una solución específica y sensible al ruido, así que la varianza alcanza su pico. Pasado eso, muchas soluciones ajustan los datos de entrenamiento y la regularización implícita del gradient descent elige una simple, así que el error vuelve a bajar. Eso es double descent. La regla: quédate mucho por debajo del umbral con regularización explícita, o pasa mucho más allá; el peor lugar para estar es sobre él.

## Respuesta completa

### La imagen clásica

El error esperado es bias al cuadrado más varianza más ruido irreducible. A medida que crece la capacidad, el bias baja y la varianza sube, y la suma tiene un mínimo. La regla clásica era que más capacidad pasado ese punto siempre perjudica.

### Los tres regímenes

| Régimen | Parámetros contra filas | Comportamiento |
|---|---|---|
| Subparametrizado | muy menos | aplica el trade-off clásico |
| Umbral de interpolación | aproximadamente iguales | la varianza alcanza el pico, el error de test se dispara |
| Sobreparametrizado | mucho más | regularización implícita, el error de test baja |

En el umbral el modelo apenas puede hilvanar cada punto de entrenamiento, y un cambio pequeño en los datos mueve mucho el ajuste. Pasado eso, los datos de entrenamiento ya no fijan una solución, y el algoritmo de aprendizaje elige entre las muchas que ajustan. El gradient descent tiende a elegir una simple, y ese sesgo hacia la simplicidad es por lo que las redes fuertemente sobreparametrizadas generalizan.

### Qué agrega la lección

- El patrón aparece en modelos lineales, árboles de decisión y redes neuronales.
- Más datos puede perjudicar cerca del umbral, porque agregar filas mueve el umbral bajo un modelo fijo. Esa es la forma sample-wise. Entrenar más tiempo puede producir la misma curva a través de las épocas.
- La regularización suaviza y baja el pico pero no lo elimina.

### La regla para el equipo

Mide dónde está el umbral: el error de entrenamiento llega a cero y el error de test alcanza su peor valor a aproximadamente el mismo tamaño. Luego dimensiona el modelo lejos de él, de un lado o del otro. Por debajo, usa regularización explícita y los diagnósticos clásicos. Por encima, sigue y verifica con curvas de aprendizaje en vez de con la intuición clásica.

## Seguimientos

- **Nivel 3:** ¿Cómo reconoces el umbral en un registro de entrenamiento? Esperado: el error de entrenamiento llega a cero y el error de test está en su peor momento a aproximadamente el mismo tamaño de modelo o época.
- **Nivel 4:** ¿Por qué agregar datos puede perjudicar en este régimen? Esperado: más filas mueven el umbral; un modelo fijo que estaba pasado él puede caer sobre él, que es la forma sample-wise.
- **Nivel 4:** ¿Qué le hace la regularización al pico? Esperado: lo suaviza y lo baja pero no lo elimina.
- **Nivel 4:** ¿Esto hace que el trade-off bias-varianza esté mal? Esperado: no; se sostiene por debajo del umbral y es incompleto por encima, donde toma el control el sesgo implícito del optimizador.

## Respuestas incorrectas

- "La segunda caída es un error de medición." Aparece en modelos lineales, árboles y redes, y en ambas formas, la sample-wise y la epoch-wise.
- "Haz el modelo tan grande como lo permita el presupuesto y deja de pensar en eso." Más grande pasado el umbral funciona, pero sentarse sobre el umbral es el peor resultado; dimensiona el modelo a propósito lejos de él.
- "La regularización elimina el problema." Lo suaviza y baja el pico; no lo elimina.

## Enseñado en

La [lección de bias-varianza](../../../phases/02-ml-fundamentals/10-bias-variance/) deriva la descomposición y describe double descent y sus tres regímenes.