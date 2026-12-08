---
id: temperature-knob
title: What temperature does to sampling
card: coding
kind: concept
level: 1
roles: [applied-ai-engineer, inference-engineer, ai-developer-relations-engineer]
rounds: [coding, screen]
tags: [sampling, temperature, generation]
minutes: 6
lessons: [phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [lab-sampling-temperature]
cheatsheet: [bert-gpt-t5]
related: [coding/top-k-then-sample, coding/top-p-crossing-token]
updated: 2026-11-03
---

Escribe la línea que aplica una temperature de muestreo a un vector de logits, y luego dime qué pasa con la distribución cuando la temperature tiende a cero, es igual a uno, y sube por encima de uno.

## Respuesta corta

Divide los logits por la temperature antes del softmax. Cerca de cero la división estira las brechas entre logits, así que el más grande toma casi toda la masa y el muestreo se vuelve greedy. En uno se usa la distribución propia del modelo, y por encima de uno las brechas se encogen, la distribución se aplana y los tokens raros se dibujan más seguido.

## Respuesta completa

### La línea

```python
probs = softmax(logits / temperature)
```

El orden importa en un sampler completo: el loop de generación lee los logits de la última posición, divide por la temperature, aplica cualquier filtro top-k o top-p, toma el softmax y dibuja un token.

### Tres regímenes

| Temperature | Efecto sobre las brechas entre logits | Comportamiento |
|---|---|---|
| Hacia cero | Las brechas crecen sin límite | Argmax; el mismo token cada vez |
| Igual a uno | Sin cambio | La distribución natural del modelo |
| Por encima de uno | Las brechas se encogen | Distribución más plana, más sorpresa, más errores |

### Por qué división y no multiplicación

Multiplicar los logits por la temperature hace lo contrario de lo que la gente espera: un valor más alto agudiza la distribución. El lab de práctica tiene un mutante que comete este error, y el signo del efecto es lo primero que sus tests revisan.

### Leyendo el efecto

Dos mediciones muestran qué hizo una temperature: la probabilidad del token top y la entropía de la distribución. A medida que sube la temperature cae la probabilidad top y sube la entropía. Un barrido sobre temperatures con logits fijos hace visibles ambas curvas sin un modelo en el loop.

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué la temperature cero necesita un caso especial en el código? Expected: división por cero; implémenlo como argmax en vez de dividir.
- **Nivel 2:** Un producto quiere salida determinista. ¿Basta la temperature cero? Expected: elimina la aleatoriedad del muestreo, pero los empates y las diferencias numéricas entre batches aún pueden cambiar el argmax.
- **Nivel 2:** ¿Cómo interactúa la temperature con un corte top-p? Expected: el corte debe correr sobre las probabilidades escaladas por la temperature, de lo contrario corta la distribución en temperature uno y el ajuste hace menos de lo esperado.

## Respuestas equivocadas

- "La temperature escala las probabilidades después del softmax." Escalar probabilidades y renormalizar no cambia nada; la división ocurre sobre los logits.
- "Una temperature más alta hace al modelo más listo." Solo aplana la distribución, lo que cambia repetición por más errores.
- "Temperature uno significa sin muestreo." Significa muestrear desde la distribución sin cambios; greedy es temperature cero o argmax.

## Enseñado en

La [lección de ensamblaje del GPT](../../../phases/19-capstone-projects/35-gpt-model-assembly/) describe los tres regímenes de temperature en su loop de generación, y el [lab de temperature](../../../practice/lab-sampling-temperature/) los barre sobre logits fijos.