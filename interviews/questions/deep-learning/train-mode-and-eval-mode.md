---
id: train-mode-and-eval-mode
title: Test accuracy that changes with the same weights
card: deep-learning
kind: concept
level: 1
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, inference-engineer]
rounds: [screen, debugging]
tags: [dropout, batch-norm, eval-mode, inference]
minutes: 5
lessons: [phases/03-deep-learning-core/07-regularization, phases/03-deep-learning-core/10-mini-framework]
manuals: []
practice: [inverted-dropout, batch-norm]
cheatsheet: [deep-learning-training]
related: [deep-learning/inverted-dropout-scale, deep-learning/layernorm-not-batchnorm]
updated: 2026-11-03
---

Un modelo guardado da una precisión de test distinta cada vez que lo evalúas sobre el mismo set de test con los mismos pesos. El data loader no hace shuffle. ¿Cuál es la causa más probable, y qué dos tipos de capa están involucrados?

## Respuesta corta

El modelo aún está en modo de entrenamiento a tiempo de test. Dropout sigue poniendo en cero unidades aleatorias, así que cada forward pass corre una subred distinta, y batch normalization sigue usando la media y la varianza del batch actual en vez de sus promedios corridos. Cambia a modo de evaluación antes de la inferencia y apaga el rastreo de gradientes.

## Respuesta completa

### Dos capas que se comportan distinto según el modo

| Capa | Modo de entrenamiento | Modo de evaluación |
|---|---|---|
| Dropout | pone en cero cada unidad con probabilidad p, escala el resto por 1 sobre (1 - p) | deja pasar todo sin cambio |
| Batch normalization | normaliza con la media y la varianza del batch, actualiza los promedios corridos | normaliza con los promedios corridos |

Ambas capas leen una sola bandera, la bandera de entrenamiento del módulo. En el mini framework, los métodos train y eval de un contenedor Sequential fijan la bandera en el contenedor y en cada módulo dentro de él. Un framework hace lo mismo con model.train() y model.eval().

### Por qué se mueve la precisión

Con dropout activo, cada forward pass dibuja un mask nuevo, así que el mismo input da una salida distinta y algunas predicciones cruzan el umbral. Con estadísticas de batch activas, cada predicción depende de qué otras filas se sientan en su batch, y un batch de uno tiene varianza cero, lo que hace que la normalización carezca de sentido. La lección llama a una llamada eval olvidada uno de los bugs más comunes en deep learning, y este síntoma es su firma.

### La corrección y su imagen espejo

Llama a eval antes de la inferencia y envuelve el pase en no_grad, lo que además ahorra memoria. Luego llama a train de nuevo antes del siguiente epoch. El bug espejo es igual de común: un modelo dejado en modo de evaluación después de la validación entrena con dropout apagado y con los promedios corridos de batch norm congelados, así que pierde su regularización y sus estadísticas de inferencia se vuelven rancias.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué hace dropout en modo de evaluación? Expected: nada; deja pasar cada valor sin cambio, porque el escalado se aplicó durante el entrenamiento.
- **Nivel 2:** ¿Por qué batch normalization no puede usar estadísticas de batch para un batch de uno a tiempo de test? Expected: la varianza de una sola muestra es cero, así que las estadísticas carecen de sentido; deben usarse los promedios corridos.
- **Nivel 2:** ¿Cómo pasa un contenedor el modo a sus hijos? Expected: sus métodos train y eval fijan la bandera en el contenedor y en cada módulo dentro de él.
- **Nivel 3:** Olvidas cambiar de vuelta al modo de entrenamiento después de la validación. ¿Qué pasa en el siguiente epoch? Expected: dropout se queda apagado y batch norm deja de actualizar sus estadísticas corridas, así que el modelo entrena sin regularización y sus estadísticas de inferencia se vuelven rancias.

## Respuestas equivocadas

- "Fija una semilla aleatoria antes de cada evaluación." Eso esconde el síntoma; el modelo aún evalúa con dropout y estadísticas de batch activos, así que la precisión está mal, solo de forma repetible.
- "La aritmética de la GPU es no determinista, esto es normal." Eso da diferencias muy por debajo de una predicción cambiada, no una precisión que se mueve.
- "Quita dropout de la arquitectura." Dropout es un regularizador de tiempo de entrenamiento; la corrección es cambiar de modo, no borrar la capa.

## Enseñado en

La [lección de regularización](../../../phases/03-deep-learning-core/07-regularization/) construye ambas capas en ambos modos, y la [lección del mini framework](../../../phases/03-deep-learning-core/10-mini-framework/) agrega la bandera de entrenamiento a cada módulo.