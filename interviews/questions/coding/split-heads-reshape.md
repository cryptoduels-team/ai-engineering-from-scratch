---
id: split-heads-reshape
title: Split heads with the right shape and the wrong numbers
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, debugging]
tags: [multi-head-attention, reshape, transpose]
minutes: 8
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention]
manuals: []
practice: [multi-head-split-merge]
cheatsheet: [transformers-attention]
related: [coding/output-projection-missing, coding/gqa-repeat-not-tile]
updated: 2026-11-03
---

Una entrega divide un tensor de forma batch, tokens, features en heads con una sola llamada:

```python
def split_heads(x, n_heads):
    B, T, D = x.shape
    return x.reshape(B, n_heads, T, D // n_heads)
```

El test de forma pasa y todos los tests de atención fallan. Explica qué le hizo la función realmente a los datos y escribe la versión correcta.

## Respuesta corta

El reshape solo reinterpreta la memoria. Mantiene los bytes en orden y los renombra, así que el eje de heads corta a través de tokens y features en vez de rebanar el eje de características. El split correcto redimensiona a batch, tokens, heads, tamaño de head y luego transpone los ejes de token y head, para que el head `h` sostenga un bloque contiguo de `d_head` columnas vecinas por cada token.

## Respuesta completa

### Qué hace el bug

La memoria row-major lista las características del token cero, luego las del token uno, y así. Redimensionar directo a batch, heads, tokens, tamaño de head corta esa lista plana en piezas iguales. El primer "head" entonces sostiene los primeros `T` por `d_head` números, que son los vectores de características completos de los primeros tokens, no una rebanada de cada token. Las formas coinciden. Los números están revueltos.

### La corrección

```python
def split_heads(x, n_heads):
    B, T, D = x.shape
    if D % n_heads:
        raise ValueError("features must divide into heads")
    d_head = D // n_heads
    return x.reshape(B, T, n_heads, d_head).transpose(0, 2, 1, 3)


def merge_heads(x):
    B, H, T, d_head = x.shape
    return x.transpose(0, 2, 1, 3).reshape(B, T, H * d_head)
```

Primero redimensiona a batch, tokens, heads, tamaño de head, lo que solo divide el último eje. Luego transpone para que el eje de heads venga antes que el eje de tokens. El merge son las mismas dos operaciones al revés. Un reshape y una transposición, sin loop; eso es también lo que hace la versión de framework por debajo.

### La variante del bug con strided

Una segunda versión incorrecta le da al head `h` las columnas `h`, `h + H`, `h + 2H` y así. Eso sí rebanada el eje de características, así que la atención por head corre, pero no coincide con la convención de que un head es dueño de un bloque contiguo de columnas, y un checkpoint entrenado con el layout estándar ya no carga en él.

### Cómo comprobarlo

`merge_heads(split_heads(x, H))` debe devolver `x` exactamente, y `split_heads(x, H)[b, h, t, j]` debe igualar `x[b, t, h * d_head + j]`. La segunda comprobación es la que falla para ambas versiones incorrectas.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el test de round-trip atrapa el bug del reshape simple? Esperado: `merge_heads` transpone los ejes de head y token antes de redimensionar, así que no deshace un reshape simple y las características vuelven en un orden distinto; solo un merge escrito como reshape simple escondería el bug.
- **Nivel 2:** ¿En qué se convierte el factor de escala después del split? Esperado: en la raíz cuadrada del tamaño de head, no de la dimensión completa de características.
- **Nivel 3:** Después del split, ¿cómo corre la atención para todos los heads a la vez? Esperado: como un matmul en lote sobre los ejes líderes de lote y head, así que agregar heads no cuesta kernel launches extra.

## Respuestas equivocadas

- "Reshape es lo mismo que transpose para tamaños iguales." El reshape renombra la memoria in situ; la transposición la reordena.
- "Cualquier split sirve mientras el merge lo deshaga." Los tests de atención y cualquier checkpoint cargado dependen de que cada head sea dueño de un bloque de columnas vecinas.
- "Haz loop sobre los heads y corta columnas." Es correcto pero lento; el reshape y la transposición dan el mismo resultado en dos operaciones.

## Enseñado en

La [lección de multi-head attention](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da el par de split y combine como un reshape seguido de una transposición, y la [práctica de split y merge](../../../practice/multi-head-split-merge/) revisa cada elemento del split.