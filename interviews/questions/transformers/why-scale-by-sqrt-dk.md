---
id: why-scale-by-sqrt-dk
title: Why the attention scores are divided before the softmax
card: transformers
kind: concept
level: 1
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [screen, ml-depth]
tags: [attention, softmax, scaling, gradients]
minutes: 6
lessons: [phases/07-transformers-deep-dive/02-self-attention-from-scratch, phases/07-transformers-deep-dive/03-multi-head-attention, phases/19-capstone-projects/33-multihead-self-attention]
manuals: []
practice: [scaled-dot-product-attention]
cheatsheet: [transformers-attention]
related: []
updated: 2026-11-03
---

En la fórmula de la atención las puntuaciones crudas pasan por una división antes del softmax. Un ingeniero nuevo llama a la división una convención y la quita para ahorrar una multiplicación. ¿Qué le pasa al entrenamiento, y cómo mostrarías el efecto en diez minutos?

## Respuesta corta

Un producto punto de dos vectores crece con su longitud, así que sin la división las puntuaciones crecen con la dimensión de la clave. Puntuaciones grandes empujan el softmax a una región donde una clave se lleva casi todo el peso y el gradiente hacia cada otra clave está cercano a cero, así que el aprendizaje se estanca. La división por `sqrt(d_k)` mantiene la varianza de las puntuaciones casi constante para cualquier tamaño de cabeza. Muéstralo con Q y K aleatorios en `d_k = 64`: imprime el rango de puntuaciones y los pesos del softmax con y sin la división.

## Respuesta completa

### El tamaño de una puntuación

Una puntuación es la suma de `d_k` productos. Cuando las componentes de Q y K tienen varianza unitaria, la suma tiene varianza `d_k`, así que una puntuación típica está en el tamaño de `sqrt(d_k)`. En `d_k = 64` las puntuaciones crudas se sientan en el rango de decenas. Un softmax sobre puntuaciones en las decenas pone casi toda su masa en la entrada más grande.

### Por qué el modelo deja de aprender

El gradiente del softmax con respecto a una puntuación es pequeño cuando un peso está cerca de uno y los otros cerca de cero. La capa de atención entonces se comporta como una búsqueda fija. La pérdida se aplana, y nada falla estruendosamente. La lección llama a este régimen uno donde "una entrada tiene casi toda la masa y las otras son minúsculas".

### La corrección y su rango

Divide las puntuaciones por `sqrt(d_k)` antes del softmax:

```text
weights = softmax(Q @ K.T / sqrt(d_k))
output  = weights @ V
```

En la atención multi-cabeza la dimensión bajo la raíz es el ancho de la cabeza, `d_head = d_model / n_heads`, no el ancho del modelo. Los modelos de producción sitúan `d_head` en 64 o 128. La escala mantiene la varianza de la puntuación constante a cualquier ancho. La regla práctica de la lección mantiene las cabezas en 32 o más de ancho, porque una cabeza más estrecha ve muy pocas dimensiones, y por debajo de 256, porque las cabezas más anchas pierden el beneficio de muchos pequeños especialistas.

### La demostración de diez minutos

1. Dibuja Q y K de una normal estándar con `d_k = 64`.
2. Imprime `(Q @ K.T).max()` con y sin la división.
3. Imprime el mayor peso del softmax en una fila para ambos casos. Sin la división se sienta cerca de uno.

## Seguimientos

- **Nivel 1:** ¿Qué forma tiene la matriz de puntuación para una secuencia de n tokens? Esperado: (n, n), una fila por consulta y una columna por clave.
- **Nivel 2:** ¿Por qué la división faltante causa una falla silenciosa en vez de una excepción? Esperado: el softmax se satura, los gradientes se vuelven diminutos, y la pérdida se aplana sin ningún error.
- **Nivel 2:** ¿Cambiar la división lo que la capa puede representar? Esperado: no, las proyecciones pueden absorber una constante; cambia la escala de las puntuaciones en la inicialización, que es donde el entrenamiento pasa o se estanca.
- **Nivel 3:** Con ocho cabezas de ancho 64 en un modelo de ancho 512, ¿qué número va bajo la raíz? Esperado: 64, el ancho de la cabeza, porque cada cabeza computa su propio softmax sobre sus propias puntuaciones.

## Respuestas equivocadas

- "La división hace que los pesos de atención sumen uno." El softmax normaliza cualquier puntuación para que sume uno; la división controla su dispersión, no su suma.
- "Una tasa de aprendizaje más grande recupera el gradiente perdido." Cuando el softmax está saturado el gradiente porta casi ninguna información sobre las otras claves, y un paso más grande no crea información.
- "Escala los valores en vez de las puntuaciones." Los valores se suman después de que los pesos se fijan, así que su escala no toca el softmax.

## Enseñado en

La [lección de self-attention](../../../phases/07-transformers-deep-dive/02-self-attention-from-scratch/) explica la saturación, la [lección de multi-cabeza](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da los anchos de cabeza, y el [capstone de bloque de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) aplica la escala dentro del bloque batcheado.