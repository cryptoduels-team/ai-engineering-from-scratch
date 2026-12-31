---
id: emergence-or-scorer-artifact
title: A benchmark jumps between two model sizes
card: transformers
kind: concept
level: 4
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, inference-engineer]
rounds: [ml-depth, design-review]
tags: [scaling-laws, emergence, metrics, cross-entropy, evaluation]
minutes: 12
lessons: [phases/07-transformers-deep-dive/13-scaling-laws, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling]
manuals: []
practice: []
cheatsheet: [scaling-laws-pretraining]
related: [transformers/compute-split-params-tokens]
updated: 2026-11-03
---

Entre dos tamaños de modelo una precisión de benchmark pasa de cercano a cero a alta. El equipo lo llama una habilidad emergente y pide un presupuesto más grande para encontrar el siguiente salto. ¿Cómo evalúas la afirmación antes de firmar?

## Respuesta corta

Pregunta qué es el scorer. El exact match y la precisión con umbral son discontinuos: un modelo que acierta la mayoría de los dígitos puntúa cero hasta que acierta todos, así que una ganancia suave en las probabilidades subyacentes aparece como un acantilado. Re-puntúa los mismos checkpoints con una métrica continua como la entropía cruzada de las respuestas objetivo; si esa curva es suave, el salto pertenece al scorer y no al modelo. Planifica el presupuesto contra la curva continua, que la ley de escala predice de manera confiable.

## Respuesta completa

### El argumento

El análisis de 2023 sobre la emergencia mostró que las habilidades usualmente citadas, aritmética y razonamiento multi-paso entre ellas, se medían con scoring discontinuo. Bajo una métrica continua los mismos modelos mejoran suavemente con la escala. En 2026 el consenso de trabajo es: las predicciones desde la pérdida continua son confiables, y los saltos de benchmark a menudo son artefactos del scorer.

### Qué hacer con los checkpoints que tienes

1. Mantén los prompts y los objetivos fijos.
2. Para cada checkpoint, registra la probabilidad por token de la respuesta correcta y la entropía cruzada sobre los tokens de la respuesta.
3. Grafica ambas contra el conteo de parámetros y contra el cómputo de entrenamiento.
4. Agrega un scorer de crédito parcial, como la parte de dígitos correctos, para ver dónde desaparece el acantilado.

Si la curva de probabilidad es suave, el modelo se estuvo acercando todo el tiempo y el benchmark lo escondió.

### Qué significa para el presupuesto

Ajusta la pérdida en los checkpoints y lee dónde aterriza el siguiente tamaño en la curva continua. Luego calibra el benchmark discontinuo contra esa curva: ¿a qué pérdida la precisión cruza el umbral del producto? Muestrea más tamaños cerca de ese punto en vez de apostar a una sorpresa. Un umbral de producto puede ser real para el usuario y aun así ser predecible para el planificador.

### Dónde sí aparecen cambios reales de régimen

El in-context learning, seguir unos pocos ejemplos sin ajuste fino, usualmente se describe como apareciendo alrededor del rango de 6B a 13B. La posición de la lección sigue siendo medirlo con una métrica continua antes de llamarlo una discontinuidad, porque el mismo problema del scorer aplica.

## Seguimientos

- **Nivel 3:** Da un ejemplo de un scorer discontinuo y su contraparte continua. Esperado: exact match sobre una respuesta multi-dígito contra la log-probabilidad o la precisión a nivel de dígito de la misma respuesta.
- **Nivel 4:** ¿Cómo cambia esto la forma de planificar un presupuesto de entrenamiento? Esperado: predice la pérdida desde la ley, calibra el benchmark contra la pérdida, y coloca corridas cerca del umbral en vez de esperar un salto.
- **Nivel 4:** El umbral del producto realmente es binario para el usuario. ¿Aún importa el argumento del artefacto? Esperado: sí; el umbral es real para el producto, pero su posición es predecible desde la curva suave, que es lo que necesitas para el presupuesto.
- **Nivel 4:** ¿Qué te convencería de que un salto no es un artefacto del scorer? Esperado: la métrica continua también muestra un quiebre en la misma escala, replicado a través de seeds y ordenamientos de datos.

## Respuestas equivocadas

- "La precisión es la verdad fundamental y la pérdida es un proxy." La precisión con umbral duro tira la información que muestra la tendencia; la pérdida es lo que el modelo optimiza y lo que la ley predice.
- "Emergencia significa que la ley de escala se rompió." La ley describe la pérdida continua, que mantiene su forma mientras el puntaje con umbral salta.
- "Entrena el modelo más grande y mira." Ese es el experimento caro que el análisis te permite evitar; re-puntúa primero lo que ya tienes.

## Enseñado en

La [lección de leyes de escala](../../../phases/07-transformers-deep-dive/13-scaling-laws/) cubre la emergencia contra la pérdida suave, y la [lección de modelado causal de lenguaje](../../../phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/) sitúa el in-context learning en el eje de escala.