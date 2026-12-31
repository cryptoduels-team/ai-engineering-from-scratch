---
id: stacking-without-leakage
title: Build a stacking ensemble whose meta-learner never cheats
card: math-classical-ml
kind: take-home
level: 4
roles: [ai-data-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [take-home, system-design]
tags: [ensembles, stacking, cross-validation, leakage, meta-learner]
minutes: 25
lessons: [phases/02-ml-fundamentals/11-ensemble-methods, phases/02-ml-fundamentals/09-model-evaluation]
manuals: []
practice: []
cheatsheet: [ml-model-comparison]
related: [math-classical-ml/bag-or-boost-the-base-model, math-classical-ml/scaler-fit-before-split]
updated: 2026-11-03
---

Take-home. Construye un ensemble de stacking sobre un dataset de clasificación tabular con tres modelos base de familias distintas y un meta-learner de regresión logística. Entrega el código de entrenamiento, una comparación con cada modelo base solo, y un argumento escrito de que el meta-learner nunca fue entrenado con una predicción hecha para una fila que el modelo base ya había visto. Describe cómo estructuras el trabajo y qué compruebas antes de enviarlo.

## Respuesta corta

Genera las meta-features con validación cruzada k-fold: para cada fold, ajusta los modelos base con los otros folds y predice el fold held-out, de modo que cada fila de entrenamiento recibe predicciones base de modelos que no entrenaron con ella. Ajusta el meta-learner con esas predicciones out-of-fold, luego reajusta los modelos base sobre todas las filas de entrenamiento para el tiempo de test. Compara en un set de test que ningún nivel tocó, y reporta los modelos base y el stack lado a lado con las dispersiones por fold.

## Respuesta completa

### Estructura

1. **Parte primero.** Deja fuera un set de test antes que nada. Haz todo el preprocesamiento dentro de los folds, ajustando solo con la parte de entrenamiento de cada fold.
2. **Predicciones out-of-fold.** Con K folds, entrena cada modelo base K veces. Cada fila del set de entrenamiento recibe una predicción de la única corrida que no la vio. Guarda las probabilidades predichas, no etiquetas duras, porque las salidas blandas llevan confianza y el soft voting de la lección le gana al hard voting por la misma razón.
3. **Meta-learner.** Ajusta la regresión logística sobre las probabilidades out-of-fold, tres columnas por clase, con las etiquetas verdaderas como targets. Aprende cuál modelo base confiar y dónde.
4. **Reajuste para el tiempo de test.** Ajusta cada modelo base sobre todas las filas de entrenamiento, predice el set de test, y pasa esas predicciones por el meta-learner.
5. **Compara.** Pontúa cada modelo base por su cuenta, un promedio simple de los tres, y el stack. Reporta medias y dispersiones de validación cruzada en los folds de entrenamiento, y un solo número de test para cada uno al final.

### El argumento de leakage

Escríbelo como una tabla: para cada fila de entrenamiento, a qué fold perteneció, y qué corrida del modelo base produjo su meta-feature. Toda meta-feature debe venir de una ejecución cuyos folds de entrenamiento excluyan esa fila. Si algún modelo base se ajusta sobre todas las filas de entrenamiento y luego predice esas filas, las predicciones son in-sample y demasiado buenas, y el meta-learner aprende a confiar en el modelo base que más sobreajusta. La lección enuncia la regla en una línea: nunca entrenes modelos base y generes meta-features sobre los mismos datos.

### Comprobaciones antes de enviar

- Diversidad: compara los errores de los modelos base en los folds de validación. Tres variantes de una misma familia fallan en las mismas filas y no le dan nada al stack. El ejemplo de la lección usa un forest, una máquina de vectores de soporte y un clasificador lineal.
- Ganancia honesta: el stack debe ganarle al mejor modelo base en más de la dispersión por fold. La lección coloca el stacking en el último 1 al 2 por ciento de precisión, así que una ganancia pequeña o ruidosa es el resultado esperado, y el escrito debería decir si los modelos extra valen la pena.
- Preprocesamiento dentro de los folds, ninguna transformación ajustada sobre la tabla completa.
- El set de test aparece una sola vez, en la tabla final.

## Seguimientos

- **Nivel 3:** ¿Por qué predicciones blandas en vez de etiquetas duras como meta-features? Esperado: las probabilidades llevan confianza, así que el meta-learner puede ponderar un modelo base seguro por encima de uno inseguro.
- **Nivel 4:** El stack le gana a cada modelo base en los folds de entrenamiento pero no en el set de test. ¿Cuál es la primera comprobación? Esperado: si alguna meta-feature vino de un modelo base que había visto esa fila; una predicción in-sample le enseña al meta-learner a confiar en un modelo sobreajustado.
- **Nivel 4:** ¿Cómo muestras que los modelos base son lo bastante diversos para ayudar? Esperado: compara sus errores en los folds de validación; los modelos que fallan en las mismas filas no agregan nada.
- **Nivel 4:** ¿Cuándo no enviarías el stack? Esperado: cuando la ganancia sobre el mejor modelo base esté dentro de la dispersión por fold, o por debajo del costo de correr tres modelos.

## Respuestas incorrectas

- "Ajusta los modelos base sobre todas las filas de entrenamiento, predice esas filas, y entrena el meta-learner con eso." Esas predicciones son in-sample y demasiado buenas; el meta-learner aprende a confiar en el modelo base que más sobreajusta.
- "Usa tres random forests con seeds distintas." Misma familia, errores similares; el stack necesita modelos que fallen en filas distintas.
- "Fija los pesos del meta-learner a mano." El punto del stacking es aprender cuál modelo base confiar y dónde; pesos fijos son un ensemble de votación.

## Enseñado en

La [lección de métodos de ensemble](../../../phases/02-ml-fundamentals/11-ensemble-methods/) describe el stacking y su regla de leakage, y la [lección de evaluación de modelos](../../../phases/02-ml-fundamentals/09-model-evaluation/) construye los folds detrás de las meta-features.