---
id: negative-r-squared
title: An R-squared below zero on the test set
card: math-classical-ml
kind: concept
level: 1
roles: [ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, ml-breadth]
tags: [regression, r-squared, metrics, baseline]
minutes: 5
lessons: [phases/02-ml-fundamentals/02-linear-regression, phases/02-ml-fundamentals/09-model-evaluation]
manuals: []
practice: [gradient-descent-linear-regression]
cheatsheet: [classical-ml]
related: [math-classical-ml/scaler-fit-before-split]
updated: 2026-11-03
---

Un reporte de regresión muestra un R-squared negativo en el set de test. Un compañero dice que el código de la métrica debe estar roto, porque R-squared vive entre 0 y 1. ¿Cómo respondes?

## Respuesta corta

R-squared es uno menos la razón entre la suma de cuadrados de los residuales y la suma total de cuadrados alrededor de la media. Vale 1 para un ajuste perfecto, 0 para un modelo que solo predice la media, y por debajo de cero cuando el modelo hace peor que esa constante. Un valor negativo es un resultado real, y dice que el modelo ajustado perjudica en estos datos.

## Respuesta completa

### La fórmula

```text
R-squared = 1 - SS_res / SS_tot
SS_res = sum of (y_true - y_pred)^2
SS_tot = sum of (y_true - y_mean)^2
```

La suma total de cuadrados es el error del modelo más simple: predecir la media cada vez. Cuando los residuales del modelo son más grandes que eso, la razón está por encima de 1 y la métrica se vuelve negativa. No hay cota inferior.

### Cómo ocurre en un conjunto de prueba

El modelo se ajustó en el set de entrenamiento. En el set de test, un modelo que sobreajustó los datos de entrenamiento, o datos cuya distribución se movió, puede dar predicciones más lejos de los targets que la media del test. La lección de evaluación imprime una línea base de la media junto al modelo por esta razón, y un modelo debe ganarle. Esa línea base usa la media de los targets de entrenamiento. Pontúa cerca de 0 solo cuando la media del test está cerca de la media de entrenamiento, y por debajo de 0 cuando las dos medias difieren.

### Qué hacer con el número

1. Compara con el R-squared de entrenamiento. Un valor alto de entrenamiento y un valor negativo de test apunta a sobreajuste o a un shift entre los dos sets.
2. Revisa el split. Una serie de tiempo barajada antes del split, o un scaler ajustado sobre todos los datos, da un par de números muy diferente.
3. Reporta RMSE y MAE junto a él. RMSE está en las unidades del target. R-squared es una fracción de la varianza sin escala. Cada uno responde una pregunta distinta.

## Seguimientos

- **Nivel 1:** ¿Qué valor obtiene en el set de test un modelo que predice la media de entrenamiento? Esperado: cerca de 0 cuando la media del test está cerca de la media de entrenamiento, porque las sumas de residual y total son casi las mismas; por debajo de 0 cuando las dos medias difieren.
- **Nivel 2:** El R-squared de entrenamiento es alto y el valor de test es negativo. ¿Qué dice la brecha? Esperado: el modelo ajustó los datos de entrenamiento y no transfiere; sospecha sobreajuste o un shift entre los sets.
- **Nivel 2:** ¿Por qué reportar R-squared junto a RMSE? Esperado: RMSE está en las unidades del target y muestra el tamaño de un error típico; R-squared es una fracción de varianza y no tiene unidades.
- **Nivel 3:** El target tiene una cola pesada. ¿Qué otra cosa revisas? Esperado: MAE junto a MSE, porque los errores al cuadrado dejan que unos cuantos outliers dominen tanto MSE como R-squared.

## Respuestas incorrectas

- "R-squared no puede ser negativo, así que el código tiene un bug." La fórmula no tiene cota inferior. Un modelo que predice peor que la media da un valor negativo.
- "Negativo significa que la pendiente es negativa." R-squared compara residuales con la varianza alrededor de la media. No lleva ningún signo de una pendiente.
- "Recórtalo a cero en el reporte." Eso esconde el hecho de que la media le ganaría al modelo.

## Enseñado en

La [lección de regresión lineal](../../../phases/02-ml-fundamentals/02-linear-regression/) define R-squared, y la [lección de evaluación de modelos](../../../phases/02-ml-fundamentals/09-model-evaluation/) compara un modelo con la línea base de la media.