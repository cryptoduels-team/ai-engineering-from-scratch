---
id: read-split-and-combine-heads
title: One reshape is right and one scrambles the heads
card: transformers
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [multi-head-attention, reshape, transpose, shapes, code-reading]
minutes: 8
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention, phases/19-capstone-projects/33-multihead-self-attention]
manuals: []
practice: [multi-head-split-merge]
cheatsheet: [transformers-attention]
related: [transformers/heads-are-nearly-free]
updated: 2026-11-03
---

Dos versiones de un split de heads llegaron a revisión. `X` tiene forma `(n, d)` con `n` tokens y `d` features.

```python
def split_a(X, n_heads):
    n, d = X.shape
    d_head = d // n_heads
    return X.reshape(n, n_heads, d_head).transpose(1, 0, 2)

def split_b(X, n_heads):
    n, d = X.shape
    d_head = d // n_heads
    return X.reshape(n_heads, n, d_head)
```

Ambas devuelven un tensor de forma `(n_heads, n, d_head)` y ambas corren sin error. ¿Cuál está bien, qué le hace la otra a los datos, y qué test la habría atrapado?

## Respuesta corta

La primera versión es la correcta: `split_a` agrupa los `d` features de cada token en `n_heads` rebanadas de ancho `d_head` y luego mueve el eje de heads al frente. `split_b` lee la misma memoria en el orden equivocado: corta el buffer plano en `n_heads` chunks iguales y llama a cada chunk un head, de modo que un head ahora porta corridas de tokens consecutivos, un chunk puede terminar dentro de un token, y las columnas ya no alinean con la proyección que las produjo. El test es el round trip: combinar el split debe devolver `X` exactamente, y el head `h` debe igualar la rebanada de columnas `X[:, h * d_head:(h + 1) * d_head]`.

## Respuesta completa

### Qué significan las formas

Después de la proyección, los `d` features de cada token son la concatenación de `n_heads` grupos de `d_head` features. Un head es una rebanada de columnas a través de cada token. El reshape `(n, n_heads, d_head)` deja la fila de cada token intacta y solo reagrupa sus columnas; el transpose luego pone el eje de heads primero para que la atención por head se vuelva una operación batcheada sobre heads.

### Por qué la versión equivocada aún corre

Ambos tensors tienen `n * d` elementos, así que NumPy y PyTorch están felices de reinterpretar la memoria. Un reshape de un arreglo contiguo no mueve datos; solo cambia cómo se indexa el buffer plano. `split_b` por lo tanto corta el buffer en `n_heads` chunks iguales. Cuando `n` es divisible por `n_heads`, el head cero porta los primeros `n / n_heads` tokens con todos sus features; si no, un chunk termina dentro de un token. Los scores dentro de ese head comparan los vectores equivocados, y el modelo entrena a algo, que es por lo que este bug puede sobrevivir semanas.

### El combine debe ser la inversa exacta

```python
def combine_heads(H):
    h, n, d_head = H.shape
    return H.transpose(1, 0, 2).reshape(n, h * d_head)
```

Transpuesta de vuelta primero, luego reshape. Reshapear directamente de `(h, n, d_head)` a `(n, h * d_head)` hace el mismo error al revés, y la proyección de salida ve features revueltos.

### El contrato de forma de producción

Con una dimensión de batch los tensors intermedios son `(B, H, T, d_head)`. La dimensión de head se sienta junto al batch para que el acelerador trate la atención por head como `B * H` problemas independientes, y `d_head` se queda al final para que `Q @ K.transpose(-2, -1)` lo contraiga. La restricción es `D % H == 0`.

### Tests que lo atrapan

1. `combine_heads(split_heads(X)) == X`.
2. `split_heads(X)[h] == X[:, h * d_head:(h + 1) * d_head]` para cada head.
3. La atención de un solo head sobre la rebanada iguala la salida del head desde la ruta batcheada.

## Seguimientos

- **Nivel 2:** ¿Por qué un reshape nunca lanza aquí? Esperado: solo reinterpret a un buffer con el mismo número de elementos; los datos no se chequean por significado.
- **Nivel 2:** ¿Por qué `d_head` debe quedarse como último eje? Esperado: el matmul de score contrae el último eje de Q con el penúltimo de la K transpuesta.
- **Nivel 3:** ¿Cómo reusa grouped-query attention este código? Esperado: parte K y V en `n_kv_heads` heads y repite cada uno a lo largo del eje de heads `n_heads // n_kv_heads` veces para matchear Q.
- **Nivel 3:** Un modelo entrenado con el split equivocado alcanza una pérdida decente. ¿Por qué eso no limpia el bug? Esperado: las proyecciones aprendieron a trabajar con el layout revuelto, pero los heads ya no corresponden a subespacios del input y cualquier peso pretrained o checkpoint exportado estará mal.

## Respuestas equivocadas

- "Reshape y transpose son intercambiables cuando las formas matchean." Un reshape solo reinterpreta la memoria y un transpose mueve ejes; el orden decide qué elementos aterrizan juntos.
- "Si corre y la pérdida baja, está correcto." La pérdida baja también para el layout equivocado; solo los tests de round trip y de rebanada prueban el layout.
- "Cada head necesita su propia matriz de peso, así que el split es irrelevante." Los heads son rebanadas de una proyección; el split es lo que los define.

## Enseñado en

La [lección de multi-head attention](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da el par de split y combine, y el [capstone de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) fija el contrato de forma batcheada.