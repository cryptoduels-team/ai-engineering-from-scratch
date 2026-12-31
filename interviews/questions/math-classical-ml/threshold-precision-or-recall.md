---
id: threshold-precision-or-recall
title: Pick a threshold when 95 percent of the data is negative
card: math-classical-ml
kind: tradeoff
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-breadth, screen]
tags: [classification, precision, recall, threshold, imbalance]
minutes: 8
lessons: [phases/02-ml-fundamentals/03-logistic-regression, phases/02-ml-fundamentals/09-model-evaluation]
manuals: []
practice: [logistic-regression]
cheatsheet: [classical-ml]
related: [math-classical-ml/logistic-loss-on-separable-data, math-classical-ml/negative-r-squared]
updated: 2026-11-03
---

Un clasificador binario reporta 95 por ciento de precisión en un dataset donde el 95 por ciento de las filas son negativas. El product owner está contento. Tú no. ¿Qué números pides, y cómo eliges el umbral de decisión para este producto?

## Respuesta corta

Un modelo que siempre dice negativo también obtiene esa precisión, así que el número no prueba nada. Pide la matriz de confusión, luego precision, recall y F1 en el umbral actual, y el AUC-ROC para el ranking. Mueve el umbral desde el valor predeterminado de 0.5 hacia el error que le cuesta más al producto: súbelo cuando un falso positivo es caro, bájalo cuando un positivo perdido es caro.

## Respuesta completa

### Los cuatro conteos

| | Positivo predicho | Negativo predicho |
|---|---|---|
| Realmente positivo | verdadero positivo | falso negativo |
| Realmente negativo | falso positivo | verdadero negativo |

Precision es verdadero positivos sobre todos los positivos predichos. Recall es verdadero positivos sobre todos los positivos reales. F1 es su media armónica. Accuracy mezcla los dos tipos de error con los tamaños de clase, así que en datos desbalanceados sigue a la clase mayoritaria.

### Qué hace el umbral

El modelo produce una probabilidad. La decisión la compara con un umbral. Un umbral más alto predice positivo menos seguido: precision sube y recall baja. Un umbral más bajo hace lo contrario. La lección de regresión logística barre umbrales de 0.3, 0.4, 0.5, 0.6 y 0.7 sobre un modelo e imprime las cuatro métricas en cada uno, que es la tabla para mostrarle al product owner.

### Hacia dónde moverlo

- Cuando un falso positivo cuesta más, como un filtro que bloquea un mensaje real, favorece precision y sube el umbral.
- Cuando un falso negativo cuesta más, como una pantalla que se pierde una enfermedad, favorece recall y baja el umbral.
- Cuando ninguno domina claramente, reporta F1, y muestra la precision y el recall detrás de él.

### La vista sin umbral

AUC-ROC traza la tasa de verdadero positivos contra la tasa de falso positivos en cada umbral. Mide qué tan bien el modelo ordena positivos por encima de negativos: 0.5 es un ranking aleatorio, 1.0 es uno perfecto. Úsalo para comparar modelos, luego escoge el umbral desde los costos del producto.

## Seguimientos

- **Nivel 2:** ¿Qué precision y recall obtiene el modelo siempre-negativo? Esperado: recall es 0, porque no encuentra positivos, y precision es indefinida o se fija en 0 porque no predice ninguno.
- **Nivel 2:** ¿Por qué F1 es una media armónica y no aritmética? Esperado: la media armónica se jala hacia el valor menor, así que un modelo no puede esconder un recall casi en cero detrás de una precision alta.
- **Nivel 3:** ¿Cómo mantienes honesta la elección del umbral? Esperado: escógelo en el set de validación, no en el de test, y reporta las métricas de test en ese umbral fijo una sola vez.
- **Nivel 3:** ¿Cuándo AUC-ROC es el resumen equivocado? Esperado: cuando la clase positiva es rara y al producto le importa la precision de las predicciones del tope; una curva precision-recall muestra esa parte del cuadro.

## Respuestas incorrectas

- "La precisión es 95 por ciento, así que el modelo es bueno." El modelo siempre-negativo obtiene el mismo número. Accuracy esconde a la clase minoritaria.
- "Mantén el umbral en 0.5 porque es donde cruza el sigmoid." El valor predeterminado es solo el punto donde el modelo no está seguro. Los costos del producto deciden el corte.
- "Escoge el umbral que da el mejor F1 de test." Eso ajusta el set de test. Escógelo con datos de validación y reporta la puntuación de test una sola vez.

## Enseñado en

La [lección de regresión logística](../../../phases/02-ml-fundamentals/03-logistic-regression/) construye las métricas y barre el umbral, y la [lección de evaluación de modelos](../../../phases/02-ml-fundamentals/09-model-evaluation/) agrega AUC-ROC y el ejemplo de desbalance.