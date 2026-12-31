---
id: softmax-shift-max
title: Why softmax subtracts the row maximum first
card: coding
kind: code-reading
level: 1
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, screen]
tags: [softmax, numerical-stability, numpy]
minutes: 6
lessons: [phases/07-transformers-deep-dive/02-self-attention-from-scratch]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [transformers-attention]
related: [coding/loss-shift-flatten, coding/scale-by-sqrt-dk]
updated: 2026-11-03
---

Un candidato escribe este softmax para un lote de logits y los tests pasan con inputs pequeños pero devuelven NaN en una fila real de atención:

```python
def softmax(x):
    e = np.exp(x)
    return e / e.sum(axis=-1, keepdims=True)
```

¿Qué está mal, cómo lo corriges, y por qué la corrección no cambia el resultado?

## Respuesta corta

Un logit grande desborda la exponencial hacia el infinito, y infinito dividido infinito es NaN. Resta el máximo de cada fila antes de la exponencial. El softmax de una fila no cambia cuando se resta la misma constante de cada entrada, porque la constante se cancela entre el numerador y el denominador.

## Respuesta completa

### La falla

Las puntuaciones de atención y los logits de modelos de lenguaje pueden alcanzar valores en las decenas o centenas. La exponencial de un valor así no cabe en un float, así que la fila se vuelve infinita y la división da NaN. Los inputs pequeños de test nunca lo muestran.

### La corrección

```python
def softmax(x):
    shifted = x - np.max(x, axis=-1, keepdims=True)
    e = np.exp(shifted)
    return e / e.sum(axis=-1, keepdims=True)
```

Después del shift la entrada más grande de cada fila es cero, así que la exponencial más grande es uno y nada desborda. Las entradas muy por debajo del máximo hacen underflow a cero, que es el límite correcto.

### Por qué el resultado es el mismo

El softmax de una fila divide cada exponencial por la suma de todas las exponenciales de esa fila. Restar una constante multiplica cada exponencial por el mismo factor, y ese factor se cancela en la razón. El shift debe ser por fila, sobre el último eje. Un máximo único tomado a través de todo el lote no cambia nada sobre la corrección pero deja que una fila one hot empuje todas las demás filas al underflow.

### Dos detalles más que muerden

- Mantén la dimensión con `keepdims=True` para que la resta se propague a lo largo de la fila y no a lo largo del lote.
- No restes in situ cuando quien hace la llamada aún necesita los logits.

## Preguntas de seguimiento

- **Nivel 1:** ¿Dónde aparece este mismo shift dentro de la atención? Esperado: en el softmax sobre los scores escalados, que es por eso que la lección de atención escribe primero la versión desplazada.
- **Nivel 2:** ¿Por qué un máximo global sobre todo el lote es un bug? Esperado: una fila con un logit muy grande desplaza todas las demás filas mucho por debajo de cero, así que esas filas hacen underflow a ceros y dividen por cero.
- **Nivel 2:** La tarea de práctica también pide el gradiente de la cross-entropy media. ¿Cuál es? Esperado: el softmax menos el target one-hot, dividido por el tamaño del lote.

## Respuestas equivocadas

- "Recorta los logits a un rango seguro." El recorte cambia la distribución; el shift no.
- "Usa float64 y el problema se va." Mueve el umbral, y las puntuaciones de atención aún desbordan en filas largas.
- "Resta la media en vez del máximo." La media no acota la entrada más grande, así que una fila aún puede desbordar.

## Enseñado en

La [lección de self-attention](../../../phases/07-transformers-deep-dive/02-self-attention-from-scratch/) construye el softmax desplazado como su primer paso, y la [práctica de softmax y cross-entropy](../../../practice/softmax-cross-entropy/) lo revisa con logits grandes.