---
id: output-projection-missing
title: Attention heads that never mix
card: coding
kind: debug
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, debugging, ml-depth]
tags: [multi-head-attention, output-projection, softmax-axis]
minutes: 10
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention]
manuals: []
practice: [multi-head-split-merge]
cheatsheet: [transformers-attention]
related: [coding/split-heads-reshape, coding/gqa-repeat-not-tile]
updated: 2026-11-03
---

Un forward de multi-head attention pasa los tests de split y merge pero falla el test end-to-end contra una referencia, y un checkpoint entrenado cargado en él genera nonsense:

```python
def multi_head_attention(x, w_q, w_k, w_v, w_o, n_heads):
    Q, K, V = split_heads(x @ w_q, n_heads), split_heads(x @ w_k, n_heads), split_heads(x @ w_v, n_heads)
    d_head = Q.shape[-1]
    scores = Q @ K.swapaxes(-1, -2) / np.sqrt(d_head)
    weights = softmax(scores, axis=-2)
    return merge_heads(weights @ V), weights
```

Encuentra ambos defectos y explica qué le hace cada uno al modelo.

## Respuesta corta

El softmax normaliza sobre el eje de consultas en vez del eje de claves, así que cada columna suma uno y los pesos de una consulta ya no forman una distribución sobre las claves. También falta la proyección de salida: los heads fusionados se devuelven sin la multiplicación por `w_o`, que es el único lugar donde los heads intercambian información. Normaliza sobre el último eje y multiplica el resultado fusionado por la matriz de salida.

## Respuesta completa

### Defecto uno: el eje del softmax

Las puntuaciones tienen forma batch, heads, queries, keys. Cada fila de query debe volverse una distribución sobre las claves, así que el softmax corre sobre el último eje. Sobre el penúltimo eje cada columna de key suma uno a través de las consultas en vez de eso, y la suma ponderada de valores ya no significa "a qué atiende este token".

### Defecto dos: la proyección de salida

Cada head calcula atención en su propio subespacio y los heads nunca interactúan durante el cálculo de atención mismo. La concatenación seguida de la matriz de salida es donde los heads se mezclan. Sin ella, la salida del modelo es una pila de resultados independientes por head, la siguiente capa ve una función distinta de la que los pesos fueron entrenados, y un checkpoint cargado produce ruido.

### La función corregida

```python
def multi_head_attention(x, w_q, w_k, w_v, w_o, n_heads):
    Q = split_heads(x @ w_q, n_heads)
    K = split_heads(x @ w_k, n_heads)
    V = split_heads(x @ w_v, n_heads)
    d_head = Q.shape[-1]
    scores = Q @ K.swapaxes(-1, -2) / np.sqrt(d_head)
    weights = softmax(scores, axis=-1)
    return merge_heads(weights @ V) @ w_o, weights
```

### Por qué pasaron los tests de reshape

Ambos defectos viven después del split y antes del merge, o después del merge. Los helpers de reshape son correctos, y las formas de la salida final coinciden con la referencia porque `w_o` es cuadrada. Solo una comparación de valores contra una referencia, o un checkpoint real, los expone.

### Por qué la escala sigue siendo correcta

La división usa el tamaño de head, no el ancho completo. Esa parte de la entrega es correcta; dividir por la raíz cuadrada del ancho completo es un tercer error común que la práctica también prueba.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué la proyección de salida tiene forma ancho completo por ancho completo? Esperado: mapea la concatenación de todos los heads, que tiene el ancho completo, de vuelta al ancho del modelo, y es la única matriz que lee desde cada head.
- **Nivel 3:** ¿Qué test agregarías para atrapar la proyección faltante temprano? Esperado: un caso donde `w_o` no sea la identidad, para que las salidas proyectada y no proyectada difieran.
- **Nivel 4:** Un estudio de probing encuentra que un head atiende al token anterior. ¿Dónde en este código llega el resultado de ese head al residual stream? Esperado: solo a través de su bloque de columnas en la concatenación y las filas de `w_o` que lo leen; `w_o` decide cuánto de ese head ve la siguiente capa.

## Respuestas equivocadas

- "El eje del softmax no importa porque los scores son simétricos." Las puntuaciones son query por clave y no son simétricos; las dos normalizaciones difieren para cada entrada real.
- "Salta la proyección de salida para ahorrar parámetros; el merge ya recombina los heads." El merge solo concatena; sin la proyección los heads nunca interactúan.
- "Usa la identidad como proyección de salida cuando un checkpoint no tiene una." Un checkpoint entrenado siempre tiene una; un tensor faltante significa que el mapa de nombres está mal.

## Enseñado en

La [lección de multi-head attention](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) explica que los heads solo se mezclan a través de la proyección de salida, y la [práctica de split y merge](../../../practice/multi-head-split-merge/) revisa el eje del softmax y la proyección.