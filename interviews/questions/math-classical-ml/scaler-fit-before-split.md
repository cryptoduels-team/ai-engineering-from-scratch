---
id: scaler-fit-before-split
title: A test score that production never reaches
card: math-classical-ml
kind: debug
level: 2
roles: [ai-data-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, ml-breadth]
tags: [data-leakage, train-test-split, cross-validation, preprocessing]
minutes: 8
lessons: [phases/02-ml-fundamentals/09-model-evaluation]
manuals: []
practice: []
cheatsheet: [classical-ml]
related: [math-classical-ml/negative-r-squared, math-classical-ml/compare-two-models-with-folds]
updated: 2026-11-03
---

Un compañero estandariza toda la tabla con un scaler, luego la parte en filas de entrenamiento, validación y test, y reporta una puntuación de test. En producción el score está muy por debajo de ese número. Nombra la falla en el pipeline y describe un setup donde el número de test prediga producción.

## Respuesta corta

El scaler vio las filas de test, así que la media y la desviación estándar llevaron información del set de test hacia entrenamiento. Eso es data leakage, y hace que el score reportado sea optimista. Parte primero, ajusta cada paso de preprocesamiento solo con las filas de entrenamiento, y aplica la transformación ajustada a los otros dos sets.

## Respuesta completa

### Qué se filtró

La estandarización resta una media y divide entre una desviación estándar. Ambas son estadísticas de las filas que vio el scaler. Cuando esas filas incluyen el set de test, los datos de entrenamiento han sido moldeados por los datos de test. La lección de evaluación nombra esto como su primer ejemplo de leakage, junto a otros dos que se esconden detrás del mismo hábito: filas futuras en una serie de tiempo que fue barajada antes del split, y un feature computado desde el target.

### Los tres sets y sus trabajos

| Set | Porción | Trabajo |
|---|---|---|
| Entrenamiento | 60-70 por ciento | el modelo ajusta estas filas |
| Validación | 15-20 por ciento | elegir hiperparámetros y modelos |
| Test | 15-20 por ciento | reportar la puntuación final, una sola vez |

El set de test es una garantía de reserva. Después de mirar su puntuación y cambiar el modelo, es un segundo set de validación, y su puntuación ya no predice datos no vistos.

### Un pipeline que se sostiene

1. Parte antes de que se compute ninguna estadística. Para una serie de tiempo, parte por tiempo.
2. Ajusta el scaler, el codificador y cualquier imputación con las filas de entrenamiento. Transforma las otras filas con esos valores ajustados.
3. Dentro de la validación cruzada, repite el ajuste dentro de cada fold de entrenamiento. Una transformación ajustada sobre todas las filas antes de los folds filtra a través de cada fold.
4. Usa un split estratificado cuando las clases están desbalanceadas, para que cada fold conserve la proporción de clases.
5. Busca filas duplicadas a través de los splits.
6. Toca el set de test una sola vez, al final.

## Seguimientos

- **Nivel 2:** ¿Cómo aparece la misma falla dentro de la validación cruzada k-fold? Esperado: una transformación ajustada sobre todas las filas antes de los folds filtra a través de cada fold; ajústala dentro de cada fold de entrenamiento.
- **Nivel 2:** ¿Por qué leer la puntuación de test muchas veces también lo infla? Esperado: cada cambio tras una mirada ajusta el set de test, así que se convierte en un segundo set de validación.
- **Nivel 3:** Los datos tienen un eje de tiempo. ¿Qué cambia en el split? Esperado: parte por tiempo, para que el modelo nunca entrene con filas posteriores a las que predice; un split barajado deja entrar filas futuras al entrenamiento.
- **Nivel 4:** ¿Cómo sintonizas hiperparámetros y aun reportas un número honesto? Esperado: validación cruzada anidada con un bucle interno para sintonizar y un bucle externo para la estimación, o un set de validación para sintonizar y un set de test usado una sola vez.

## Respuestas incorrectas

- "Scaling es una transformación inofensiva, así que el orden no importa." La media y la desviación estándar son estadísticas de los datos. Ajustarlas con filas de test mueve información de test hacia entrenamiento.
- "Un leak tan pequeño no puede mover mucho el score." El tamaño es desconocido hasta que lo eliminas, y otros leaks, como un feature derivado del target, se esconden detrás del mismo hábito.
- "Corre el set de test tras cada cambio por seguridad." Cada mirada y cambio ajusta el set de test, y el número deja de predecir producción.

## Enseñado en

La [lección de evaluación de modelos](../../../phases/02-ml-fundamentals/09-model-evaluation/) lista los errores comunes de evaluación y construye los splits y los folds desde cero.