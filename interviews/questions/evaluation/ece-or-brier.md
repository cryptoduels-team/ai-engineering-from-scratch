---
id: ece-or-brier
title: An ECE of 0.02 on too few predictions
card: evaluation
kind: concept
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [ml-depth, design-review]
tags: [calibration, ece, brier, reliability-diagram]
minutes: 9
lessons: [phases/19-capstone-projects/73-perplexity-calibration]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/perplexity-health-check]
updated: 2026-11-03
---

Tu eval de opción múltiple reporta un expected calibration error de 0.02 sobre cien predicciones con diez bins, y el equipo llama al modelo bien calibrado. ¿Qué mide ese número, qué se le escapa, y qué segundo número agregas?

## Respuesta corta

El ECE agrupa las predicciones por confianza y promedia la brecha entre confianza y precisión, ponderada por el tamaño del bin. Con diez bins y cien predicciones no puedes distinguir 0.02 del ruido, y dentro de un bin las predicciones sobreconfiadas y subconfiadas pueden cancelarse en el promedio del bin. Agrega el Brier score, el error cuadrático medio entre confianza y resultado por predicción, y reporta cuántos bins fueron poblados.

## Respuesta completa

### Qué computa el ECE

Ordena las predicciones en bins de confianza de igual ancho, diez por la convención de publicación o 15 por la convención de comparación. En cada bin toma la confianza media y la precisión media. El ECE es la suma sobre bins de la brecha absoluta, ponderada por la porción de predicciones del bin. El capstone retorna el conteo de bins poblados junto con el valor, para que el runner pueda rehusarse a reportar un número único sobre muy pocas muestras.

### Qué se le escapa

El ECE tiene sesgo por conteo de bins y tamaño de muestra. La brecha absoluta por bin evita que las brechas de bins distintos se cancelen, pero las medias de bin pueden esconder dispersión: predicciones sobreconfiadas y subconfiadas en el mismo bin se cancelan, así que un ECE bajo puede esconder mala calibración a nivel de predicciones individuales.

### Qué agrega Brier

Brier es la media de la diferencia al cuadrado entre la confianza y el resultado, por predicción. Penaliza cada desvío directamente, así que la cancelación es imposible. Se descompone en confiabilidad, resolución e incertidumbre. Un predictor que dice medio en todo tiene un Brier score de exactamente 0.25, y un ECE igual a la brecha entre medio y la precisión.

### El diagrama

Mantén la confianza media, la precisión media y el conteo por bin. Graficado, la diagonal es calibración perfecta. Esos datos también permiten a un lector computar más adelante variantes adaptativas del ECE.

### De dónde viene la confianza

Para opción múltiple, un softmax sobre las log-verosimilitudes de las opciones. Para texto libre, la probabilidad declarada por el modelo o la exponencial de su log-verosimilitud media. El harness acepta cualquier número en el rango unitario por predicción; de dónde viene es trabajo del adapter. Un modelo que declara alta confianza y acierta mucho menos seguido muestra la brecha en ese bin.

## Preguntas de seguimiento

- **Nivel 3:** Un predictor dice medio en cada ítem. ¿Cuál es su Brier score, y por qué? Expected: exactamente 0.25, porque el error cuadrático es 0.25 tanto si el resultado es cero como uno.
- **Nivel 3:** ¿Por qué el ECE puede ser bajo mientras la calibración es mala? Expected: dentro de un bin, las predicciones sobreconfiadas y subconfiadas se cancelan en las medias del bin; la brecha absoluta solo evita la cancelación entre bins, y Brier penaliza el error de cada predicción.
- **Nivel 4:** ¿Por qué la calibración es un reporte por modelo y no una métrica por tarea? Expected: el runner acumula pares de confianza y corrección a lo largo de todo el eval y lo computa una vez; los bins por tarea estarían casi vacíos.
- **Nivel 4:** Un modelo tiene mayor precisión y un Brier score peor que un rival. ¿Cuál despliegas? Expected: el capstone argumenta por el mejor calibrado, porque reporta su incertidumbre de forma confiable; confírmalo con el reliability diagram.

## Respuestas equivocadas

- "Un ECE de 0.02 significa calibrado." Sobre cien predicciones con diez bins el valor está dentro del ruido; reporta los bins poblados y recolecta una muestra más grande.
- "La precisión basta." Dos modelos con igual precisión pueden diferir en si su confianza significa algo; el capstone llama a la calibración el eje más ignorado.
- "Brier reemplaza a ECE." Responden preguntas distintas; ECE muestra la forma por bin y Brier el error por predicción. Reporta ambos con los datos del diagrama.

## Enseñado en

El [capstone de perplexity y calibración](../../../phases/19-capstone-projects/73-perplexity-calibration/) define ECE, Brier y el reliability diagram, y explica la advertencia del tamaño de muestra.