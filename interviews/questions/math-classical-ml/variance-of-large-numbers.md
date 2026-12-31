---
id: variance-of-large-numbers
title: A variance that comes out wrong on large values
card: math-classical-ml
kind: debug
level: 3
roles: [ai-data-engineer, applied-ai-engineer, inference-engineer]
rounds: [debugging, ml-depth]
tags: [numerical-stability, catastrophic-cancellation, float32, variance]
minutes: 10
lessons: [phases/01-math-foundations/13-numerical-stability]
manuals: []
practice: []
cheatsheet: [information-numerics]
related: [math-classical-ml/softmax-inf-at-large-logits, math-classical-ml/gradient-check-step-size]
updated: 2026-11-03
---

Un pipeline de características computa la varianza de una columna con la fórmula media de x al cuadrado menos el cuadrado de la media, en float32. En una columna con valores cerca de un millón el resultado está lejos del valor verdadero y a veces es negativo. Explica la causa y propón una fórmula que se sostenga.

## Respuesta corta

Los dos términos son cada uno de unos 10 a la 12 y casi iguales, y su diferencia es la pequeña varianza verdadera. En float32 el espaciado entre números vecinos a ese tamaño es mucho más grande que la varianza, así que la resta devuelve ruido de redondeo, que puede ser negativo. Computa la varianza desde valores centrados en su lugar: resta la media primero, o usa el update en corrida que la lección llama algoritmo de Welford.

## Respuesta completa

### Cancelación catastrófica

Cuando se restan dos números de punto flotante casi iguales, sus dígitos principales se cancelan y el error de redondeo de cada operando se vuelve los dígitos principales del resultado. El pequeño ejemplo de la lección resta 1.0000001 y 1.0 en float32 y obtiene un error relativo de 19.2 por ciento de una sola operación. La fórmula de la varianza hace esto a una escala mucho mayor.

### Los números en la pregunta

float32 conserva unos 7 dígitos decimales. Para valores cerca de un millón, x al cuadrado está cerca de 10 a la 12, y la brecha entre números representables ahí está muy por encima de 1. La varianza verdadera de los valores del ejercicio de la lección, 1000000.0, 1000001.0 y 1000002.0, es 0.6667. Ambos términos de la fórmula redondean al valor representable más cercano, y la diferencia lleva el redondeo, no la varianza. Un resultado negativo es posible porque nada en la fórmula impide que el redondeo voltee el signo.

### Una fórmula que se sostiene

Céntra primero, luego eleva al cuadrado:

```text
mean = sum(x) / n
variance = sum((x - mean)^2) / n
```

Las desviaciones son números pequeños, sus cuadrados son pequeños, y no se resta ningún término grande casi igual. Para un flujo de valores donde dos pasadas sobre los datos cuestan demasiado, el update de Welford mantiene una media en corrida y una suma en corrida de desviaciones al cuadrado, y actualiza ambas con cada valor nuevo. Ambos enfoques dan un resultado cercano a 0.6667 para los valores del ejercicio donde la fórmula ingenua falla.

### La misma forma en otro lugar

La lección lista los otros lugares donde aparece este patrón: restar log-probabilidades casi iguales, y una diferencia finita con un paso demasiado pequeño. La cura es la misma cada vez: reordena la aritmética para que los términos grandes casi iguales nunca se resta.

## Seguimientos

- **Nivel 3:** ¿Por qué el resultado ingenuo puede ser negativo cuando una varianza no puede? Esperado: el resultado es ruido de redondeo, y nada en la fórmula acota el signo del ruido.
- **Nivel 3:** ¿Arreglaría float64 el pipeline? Esperado: mueve el problema a valores más grandes, alrededor de 10 a la 15 dígitos de precisión, pero los mismos inputs escalados hacia arriba lo rompen de nuevo; la fórmula centrada lo arregla a cualquier escala.
- **Nivel 4:** La columna llega como un flujo y no puedes sostenerla en memoria para dos pasadas. ¿Qué haces? Esperado: usa el update de Welford, que mantiene una media en corrida y una suma en corrida de desviaciones al cuadrado en una sola pasada.
- **Nivel 4:** ¿Dónde se esconde esta misma cancelación dentro de una capa de normalización? Esperado: una layer norm o batch norm que computa la varianza como media de cuadrados menos cuadrado de la media sobre activaciones con una media grande; las implementaciones céntran primero por esta razón.

## Respuestas incorrectas

- "La fórmula es álgebra correcta, así que el código debe tener un typo." El álgebra es exacta y la aritmética no. Los dos términos son correctos a unos 7 dígitos cada uno, y la varianza vive por debajo de eso.
- "Recorta el resultado en cero." Eso esconde el signo y conserva la magnitud equivocada.
- "Divide la columna entre un millón primero y multiplica la varianza de vuelta." Escalar ayuda aquí, pero mueve la media, no el problema; una columna con una media grande y una dispersión diminuta aun se cancela. Céntra primero.

## Enseñado en

La [lección de estabilidad numérica](../../../phases/01-math-foundations/13-numerical-stability/) explica cómo se cancelan los números casi iguales y fija esta varianza como su primer ejercicio.