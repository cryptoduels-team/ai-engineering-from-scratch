---
id: scale-by-sqrt-dk
title: The scale factor in dot-product attention
card: coding
kind: code-reading
level: 1
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, screen, ml-depth]
tags: [attention, scaling, softmax-saturation]
minutes: 6
lessons: [phases/07-transformers-deep-dive/02-self-attention-from-scratch]
manuals: []
practice: [scaled-dot-product-attention]
cheatsheet: [transformers-attention]
related: [coding/softmax-shift-max, coding/causal-mask-off-by-one]
updated: 2026-11-03
---

Aquí hay una función de atención de una entrega take-home:

```python
def attention(Q, K, V):
    scores = Q @ K.T / Q.shape[-1]
    return softmax(scores) @ V
```

Los tests de forma pasan y los tests de los pesos de atención fallan. Encuentra el bug y explica contra qué protege el factor correcto.

## Respuesta corta

Las puntuaciones se dividen por la dimensión de la clave en vez de por su raíz cuadrada. Los productos punto de vectores aleatorios crecen con la dimensión, así que sin la raíz cuadrada la entrada del softmax es demasiado grande, lo que lo satura y mata el gradiente, o demasiado pequeña, lo que aplasta cada fila hacia lo uniforme. La línea correcta divide por la raíz cuadrada de la última dimensión de las claves.

## Respuesta completa

### La corrección

```python
def attention(Q, K, V):
    d_k = Q.shape[-1]
    scores = Q @ K.T / np.sqrt(d_k)
    return softmax(scores) @ V
```

### Por qué la raíz cuadrada

Cuando las entradas de una consulta y una clave tienen varianza unitaria, su producto punto tiene una varianza igual a la dimensión. Su tamaño típico es por tanto la raíz cuadrada de la dimensión. Dividir por ese tamaño trae las puntuaciones de vuelta a escala unitaria, donde el softmax tiene gradientes útiles. Dividir por la dimensión misma corrige de más y hace que cada fila quede cerca de lo uniforme, así que la salida es casi la media de los valores sin importar la consulta.

### Dos vecinos de este bug

- Ningún scale: con un tamaño de head de 64 los scores crudos llegan a las decenas y el softmax satura a filas one hot.
- `K.T` sobre un tensor en lote: `.T` invierte todos los ejes, así que una forma batch por tokens por características se vuelve features por tokens por lote. Con tamaños distintos el matmul lanza un error de forma, y cuando los tamaños resultan coincidir, mezcla batches sin error. Intercambia solo los dos últimos ejes.

### Cómo lo revisa la práctica

La tarea de práctica compara los pesos, no solo la forma de la salida. Un scale incorrecto cambia cada peso, así que una matriz de pesos de referencia lo atrapa al instante.

## Preguntas de seguimiento

- **Nivel 1:** ¿Cuál es la forma de las puntuaciones para una secuencia? Esperado: tokens por tokens, una fila por consulta sobre todas las claves.
- **Nivel 2:** ¿Por qué pasan los tests de forma con el factor incorrecto? Esperado: el scaling no cambia las formas; solo se mueven los valores.
- **Nivel 2:** ¿Cómo transpones las claves para una entrada en lote? Esperado: intercambia solo los dos últimos ejes, por ejemplo con `swapaxes(-1, -2)`.

## Respuestas equivocadas

- "Cualquier constante sirve, el modelo aprende a rodearla." Las proyecciones aprendidas pueden compensar en entrenamiento, pero la práctica revisa una referencia fija, y en un modelo entrenado el factor incorrecto cambia cada head.
- "Divide por la longitud de la secuencia." El crecimiento viene de la dimensión de características, no del número de tokens.
- "El scaling es solo para desborde numérico." El max shift dentro del softmax maneja el desborde; el scale mantiene al softmax fuera de sus regiones saturada y plana.

## Enseñado en

La [lección de self-attention](../../../phases/07-transformers-deep-dive/02-self-attention-from-scratch/) explica el factor de escala de raíz cuadrada, y la [práctica de atención](../../../practice/scaled-dot-product-attention/) revisa los pesos contra una referencia.