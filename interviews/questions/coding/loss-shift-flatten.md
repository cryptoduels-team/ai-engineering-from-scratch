---
id: loss-shift-flatten
title: A training loss that reaches zero and learns nothing
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, debugging]
tags: [cross-entropy, loss-alignment, training-loop]
minutes: 8
lessons: [phases/19-capstone-projects/36-training-loop-eval]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [gpt-from-scratch-training]
related: [coding/softmax-shift-max, coding/bigram-beats-unigram]
updated: 2026-11-03
---

Un colega reporta que su modelo de lenguaje llega a una pérdida cercana a cero muy temprano en el entrenamiento, y las muestras generadas son basura. El código del lote es:

```python
def calc_loss_batch(model, tokens):
    logits = model(tokens)
    return cross_entropy(logits.reshape(-1, logits.shape[-1]), tokens.reshape(-1))
```

¿Qué salió mal y cómo se ve la versión correcta?

## Respuesta corta

Los targets son las entradas, así que el modelo aprende a predecir el token que acaba de recibir, lo cual es trivial y converge a loss cero sin aprender nada. El target en la posición `t` debe ser la entrada en la posición `t + 1`. Corta las entradas para quitar el último token y los targets para quitar el primero, luego aplana ambos a batch por tiempo por vocabulario y batch por tiempo.

## Respuesta completa

### La alineación

Para los tokens de entrada `t0, t1, t2, t3` los targets son `t1, t2, t3, t4`. Cada posición predice el siguiente token, que es por eso un ejemplo de entrenamiento cubre la longitud de contexto más un id crudo. El fabricante de batches produce los dos tensors ya desplazados, o la función de loss los desplaza:

```python
def calc_loss_batch(model, inputs, targets):
    logits = model(inputs)
    V = logits.shape[-1]
    return cross_entropy(logits.reshape(-1, V), targets.reshape(-1))
```

con `inputs = window[:-1]` y `targets = window[1:]`.

### Por qué el flatten

La cross-entropy toma una matriz de filas por clases y un vector de ids de clase. Aplanar batch y tiempo en un eje convierte los logits tridimensionales en esa matriz y los targets bidimensionales en ese vector, y la media sobre filas es la media sobre cada posición predicha. El flatten no es el bug; el shift faltante lo es.

### Por qué el síntoma es una pérdida cercana a cero

Predecir el token actual desde el token actual solo necesita una identidad a través del embedding y la cabecera de salida, la cual una cabecera atada da gratis. La pérdida colapsa, la eval loss colapsa también, y solo la muestra cualitativa revela que no se aprendió nada. Por eso el training loop imprime una continuación generada en cada paso de probe y no solo las dos losses.

### El lado numérico

La tarea de práctica también revisa que la cross-entropy se calcule desde un softmax desplazado, para que logits grandes no desborden, y que la pérdida sea la media sobre ejemplos y no la suma.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué señal del training loop atrapa este bug primero? Esperado: la muestra generada en el paso de probe; ambas losses se ven excelentes.
- **Nivel 2:** La pérdida de validación también está cercana a cero. ¿Por qué los datos held-out no lo detectan? Esperado: la fuga del target está en la definición de la pérdida, que es la misma en ambos splits.
- **Nivel 3:** ¿Cómo evita el dataset de ventana deslizante esto en el origen? Esperado: devuelve una ventana de la longitud de contexto más uno y la divide en entrada y target dentro del dataset mismo, así que el bucle nunca ve pares sin desplazar.
- **Nivel 3:** Tus datos de supervised fine-tuning enmascaran los tokens de instrucción. ¿Dónde va el mask respecto al shift? Esperado: después del shift, para que las posiciones ignoradas queden alineadas con los targets desplazados.

## Respuestas equivocadas

- "La learning rate es muy alta." Una learning rate alta diverge u oscila; un colapso a loss cero apunta a una fuga en el objetivo.
- "El flatten mezcla los ejes de batch y tiempo." El flatten es necesario; las filas son predicciones independientes y su orden no importa para la media.
- "El modelo hace overfit del set de entrenamiento." El overfit muestra una brecha entre las pérdidas de entrenamiento y validación; aquí ambas colapsan.

## Enseñado en

La [lección del training loop](../../../phases/19-capstone-projects/36-training-loop-eval/) explica la alineación de la loss y el probe cualitativo, y la [práctica de softmax y cross-entropy](../../../practice/softmax-cross-entropy/) revisa la loss en batch.