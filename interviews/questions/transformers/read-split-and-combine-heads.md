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

Dos versiones de un split de cabezas llegaron a revisión. `X` tiene forma `(n, d)` con `n` tokens y `d` características.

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

Ambas devuelven un tensor de forma `(n_heads, n, d_head)` y ambas corren sin error. ¿Cuál está bien, qué le hace la otra a los datos, y qué prueba la habría atrapado?

## Respuesta corta

La primera versión es la correcta: `split_a` agrupa las `d` características de cada token en `n_heads` rebanadas de ancho `d_head` y luego mueve el eje de cabezas al frente. `split_b` lee la misma memoria en el orden equivocado: corta el búfer plano en `n_heads` trozos iguales y llama a cada trozo una cabeza, de modo que una cabeza ahora porta corridas de tokens consecutivos, un fragmento puede terminar dentro de un token, y las columnas ya no alinean con la proyección que las produjo. La prueba es el viaje de ida y vuelta: combinar el split debe devolver `X` exactamente, y la cabeza `h` debe igualar la rebanada de columnas `X[:, h * d_head:(h + 1) * d_head]`.

## Respuesta completa

### Qué significan las formas

Después de la proyección, las `d` características de cada token son la concatenación de `n_heads` grupos de `d_head` características. Una cabeza es una rebanada de columnas a través de cada token. El reshape `(n, n_heads, d_head)` deja la fila de cada token intacta y solo reagrupa sus columnas; el transpose luego pone el eje de cabezas primero para que la atención por cabeza se vuelva una operación batcheada sobre cabezas.

### Por qué la versión equivocada aún corre

Ambos tensores tienen `n * d` elementos, así que NumPy y PyTorch están felices de reinterpretar la memoria. Un reshape de un arreglo contiguo no mueve datos; solo cambia cómo se indexa el búfer plano. `split_b` por lo tanto corta el búfer en `n_heads` trozos iguales. Cuando `n` es divisible por `n_heads`, la cabeza cero porta los primeros `n / n_heads` tokens con todas sus características; si no, un trozo termina dentro de un token. Las puntuaciones dentro de esa cabeza comparan los vectores equivocados, y el modelo entrena a algo, que es por lo que este bug puede sobrevivir semanas.

### El combine debe ser la inversa exacta

```python
def combine_heads(H):
    h, n, d_head = H.shape
    return H.transpose(1, 0, 2).reshape(n, h * d_head)
```

Transpuesta de vuelta primero, luego reshape. Reshapear directamente de `(h, n, d_head)` a `(n, h * d_head)` hace el mismo error al revés, y la proyección de salida ve características revueltas.

### El contrato de forma de producción

Con una dimensión de lote los tensores intermedios son `(B, H, T, d_head)`. La dimensión de cabeza se sienta junto al lote para que el acelerador trate la atención por cabeza como `B * H` problemas independientes, y `d_head` se queda al final para que `Q @ K.transpose(-2, -1)` lo contraiga. La restricción es `D % H == 0`.

### Pruebas que lo atrapan

1. `combine_heads(split_heads(X)) == X`.
2. `split_heads(X)[h] == X[:, h * d_head:(h + 1) * d_head]` para cada cabeza.
3. La atención de una sola cabeza sobre la rebanada iguala la salida de la cabeza desde la ruta batcheada.

## Seguimientos

- **Nivel 2:** ¿Por qué un reshape nunca lanza una excepción aquí? Esperado: solo reinterpreta un búfer con el mismo número de elementos; los datos no se revisan por significado.
- **Nivel 2:** ¿Por qué `d_head` debe quedarse como último eje? Esperado: el matmul de puntuación contrae el último eje de Q con el penúltimo de la K transpuesta.
- **Nivel 3:** ¿Cómo reusa grouped-query attention este código? Esperado: parte K y V en `n_kv_heads` cabezas y repite cada una a lo largo del eje de cabezas `n_heads // n_kv_heads` veces para igualar Q.
- **Nivel 3:** Un modelo entrenado con el split equivocado alcanza una pérdida decente. ¿Por qué eso no limpia el bug? Esperado: las proyecciones aprendieron a trabajar con la disposición revuelta, pero las cabezas ya no corresponden a subespacios de la entrada y cualquier peso preentrenado o checkpoint exportado estará mal.

## Respuestas equivocadas

- "Reshape y transpose son intercambiables cuando las formas coinciden." Un reshape solo reinterpreta la memoria y un transpose mueve ejes; el orden decide qué elementos aterrizan juntos.
- "Si corre y la pérdida baja, está correcto." La pérdida baja también para la disposición equivocada; solo las pruebas de viaje de ida y vuelta y de rebanada prueban la disposición.
- "Cada cabeza necesita su propia matriz de peso, así que el split es irrelevante." Las cabezas son rebanadas de una proyección; el split es lo que las define.

## Enseñado en

La [lección de atención multi-cabeza](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da el par de split y combine, y el [capstone de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) fija el contrato de forma batcheada.