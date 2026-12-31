---
id: bigram-beats-unigram
title: Train the smallest language model past its baseline
card: coding
kind: take-home
level: 3
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, take-home]
tags: [training-loop, baseline, held-out-loss, bigram]
minutes: 30
lessons: [phases/19-capstone-projects/36-training-loop-eval]
manuals: []
practice: [train-char-bigram]
cheatsheet: [gpt-from-scratch-training, text-processing-classic]
related: [coding/loss-shift-flatten, coding/lr-peak-sweep]
updated: 2026-11-03
---

Escribe un training loop para una tabla de logits de siguiente carácter: una fila por carácter de contexto, una columna por siguiente carácter. Entrénala con gradient descent sobre un texto, bajo un presupuesto de pasos fijo y un generador con semilla, hasta que su NLL held-out sea menor que la de un modelo que ignora el contexto. Cuéntame cómo debe verse la comprobación held-out para que la comparación signifique algo.

## Respuesta corta

Construye los pares de modo que el carácter actual sea el contexto y el siguiente sea el target, calcula el log-softmax sobre cada fila, y desciende la media de los log-probs negativos del target sobre los pares de entrenamiento dentro del presupuesto de pasos. La comprobación held-out puntúa un split fijo que el entrenamiento nunca vio, con la misma definición de loss para el bigram y el baseline unigram, y el modelo solo pasa cuando su valor held-out es menor que el del baseline. La reproducibilidad viene de dibujar la tabla inicial del generador que pasa quien hace la llamada, no de uno global.

## Respuesta completa

### El modelo y el bucle

```python
def train(text, rng, steps, lr):
    pairs = [(ord(a), ord(b)) for a, b in zip(text, text[1:])]
    W = rng.normal(0, 1, (V, V))
    for _ in range(steps):
        logits = W[[a for a, _ in pairs]]
        logp = log_softmax(logits)
        grad = softmax(logits)
        grad[np.arange(len(pairs)), [b for _, b in pairs]] -= 1
        gW = np.zeros_like(W)
        np.add.at(gW, [a for a, _ in pairs], grad / len(pairs))
        W = W - lr * gW
    return W


def next_log_probs(W, context):
    return log_softmax(W[context])
```

La dirección del par es todo el modelo: contexto primero, target segundo. Invertirlos entrena un modelo que predice el carácter anterior, y contar cada siguiente carácter como su propio contexto no entrena nada sobre lo que sigue a qué.

### El signo del gradiente

El update resta el gradiente. Sumarlo sube la pérdida, lo cual es visible en la primera evaluación, y es el primer mutante que revisa la práctica.

### La comprobación held-out

La regla de la lección del bucle es que la evaluación corre sobre un slice held-out fijo sin gradiente, y el número debe ser comparable entre corridas. Para esta tarea eso significa tres cosas. El split se fija antes del entrenamiento y el bucle nunca lo toca. El baseline unigram, que asigna a cada carácter su frecuencia en el texto de entrenamiento sin importar el contexto, se puntúa sobre los mismos caracteres held-out con la misma definición de loss. El bigram pasa solo cuando su valor held-out es estrictamente menor. Un modelo que gana en el texto de entrenamiento y no en el held-out memorizó el texto de entrenamiento.

### El presupuesto

Un presupuesto de pasos es parte del contrato. Un bucle que corre más pasos de los presupuestados puede alcanzar el target pero falla la tarea, y en una ejecución real es la diferencia entre un trabajo planificado y un desborde.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué devolver log-probabilidades y no logits crudos de la función de scoring? Esperado: la pérdida necesita una distribución normalizada por fila; los logits crudos no son comparables entre contextos.
- **Nivel 3:** El modelo gana a la referencia en el texto de entrenamiento y pierde en el held-out. ¿Qué pasó? Esperado: memorizó los pares de entrenamiento; un split held-out existe justamente para atrapar eso.
- **Nivel 4:** ¿Cómo mapea este loop de juguete al training loop completo de la lección? Esperado: la construcción de pares es el shift-by-one, la búsqueda por fila es el forward, la comprobación held-out es la evaluación fija, y el presupuesto es el conteo de pasos del schedule.

## Respuestas equivocadas

- "Evalúa sobre el texto de entrenamiento para ahorrar tiempo." La comparación entonces mide memorización y la comparación contra la referencia no significa nada.
- "Dibuja la tabla inicial del estado aleatorio global." Dos ejecuciones con una misma semilla entonces difieren, y el test de reproducibilidad falla.
- "Entrena hasta que la loss deje de mejorar." El presupuesto es parte del contrato y un bucle abierto esconde una ejecución lenta o estancada.

## Enseñado en

La [lección del training loop](../../../phases/19-capstone-projects/36-training-loop-eval/) fija las reglas de evaluación held-out y alineación de loss, y la [práctica del bigram de caracteres](../../../practice/train-char-bigram/) entrena el modelo más pequeño bajo un presupuesto de pasos.