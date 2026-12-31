---
id: heads-are-nearly-free
title: What eight heads cost that one head does not
card: transformers
kind: concept
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, screen]
tags: [multi-head-attention, head-dimension, output-projection, fused-qkv]
minutes: 8
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention, phases/19-capstone-projects/33-multihead-self-attention]
manuals: []
practice: [multi-head-split-merge]
cheatsheet: [transformers-attention, attention-variants]
related: [transformers/why-scale-by-sqrt-dk]
updated: 2026-11-03
---

Cambias una capa de atención de una cabeza a ocho cabezas y mantienes el ancho del modelo fijo. ¿Qué pasa con el conteo de parámetros, con el cómputo, y con lo que la capa puede representar? ¿Y por qué los practicantes se niegan a hacer cabezas más estrechas que ~32?

## Respuesta corta

Los parámetros no cambian: las cuatro proyecciones siguen siendo `d_model` por `d_model`, y las cabezas son solo un reshape de las mismas matrices en rebanadas de ancho `d_model / n_heads`. El cómputo se queda casi igual porque la atención por cabeza corre como un solo matmul batcheado sobre el eje de cabezas. Cada cabeza puede especializarse en su propia relación, y la proyección de salida es donde las cabezas se mezclan. La regla práctica de la lección mantiene una cabeza en un ancho de 32 o más, porque una cabeza más estrecha ve muy pocas dimensiones, y arriba de 256 pierdes el beneficio de muchos pequeños especialistas, mientras la escala por `sqrt` misma mantiene la varianza de la puntuación constante a cualquier ancho.

## Respuesta completa

### Split, attend, combine

```python
def split_heads(X, n_heads):
    n, d = X.shape
    d_head = d // n_heads
    return X.reshape(n, n_heads, d_head).transpose(1, 0, 2)

def combine_heads(H):
    h, n, d_head = H.shape
    return H.transpose(1, 0, 2).reshape(n, h * d_head)
```

Proyecta X a Q, K y V, parte cada uno en cabezas, corre la atención de producto punto escalada por cabeza, apila las cabezas de vuelta y multiplica por la matriz de salida `W_o`. La GPU ve las puntuaciones por cabeza como un solo matmul batcheado de forma `(heads, N, d_head)` por `(heads, d_head, N)`. Agregar cabezas agrega entradas de lote, no pesos.

### Por qué importa la proyección de salida

Las cabezas nunca hablan durante el paso de atención mismo; trabajan en subespacios distintos. `W_o`, de forma `(d_model, d_model)`, es donde sus salidas se mezclan. Sin él las cabezas solo podrían recombinarse a través de capas posteriores y el bloque quedaría artificialmente restringido.

### Qué aprenden las cabezas

El trabajo de probing de 2019 a 2024 encontró roles distintos: cabezas que atienden al token anterior, cabezas de copia, cabezas que rastrean entidades nombradas, e induction heads, las cabezas que detectan una ocurrencia anterior del token corriente y copian lo que lo siguió, que subyacen al in-context learning. Una sola cabeza tendría que untar todo esto en un solo softmax.

### Elegir el ancho de la cabeza

| Tamaño de modelo | d_model | n_heads | d_head |
|---|---|---|---|
| Pequeño (~125M) | 768 | 12 | 64 |
| Base (~350M) | 1024 | 16 | 64 |
| Grande (~1B) | 2048 | 16 | 128 |
| Frontier (~70B) | 8192 | 64 | 128 |

El ancho de la cabeza aterriza en 64 o 128 casi siempre. Es la unidad de cuánto puede ver una cabeza.

### La implementación de producción

Una capa lineal mapea D a 3D y se rebanza en Q, K y V. Tres capas separadas computan lo mismo, porque tres matmuls por pesos `(D, D)` equivalen a un matmul por un peso apilado `(3D, D)`, pero la capa fusionada lanza un kernel en vez de tres.

## Seguimientos

- **Nivel 2:** ¿Por qué la proyección QKV fusionada es más rápida si la matemática es idéntica? Esperado: un lanzamiento de kernel y un matmul en vez de tres; el peso apilado da el mismo resultado.
- **Nivel 3:** ¿Qué sale mal si quitas la proyección de salida? Esperado: las cabezas solo pueden mezclarse a través de capas posteriores, así que el bloque pierde poder expresivo aunque las formas aún funcionen.
- **Nivel 3:** ¿Qué es una induction head? Esperado: una cabeza que encuentra una ocurrencia previa del token corriente y copia el token que lo siguió, en pareja con otra; el circuito detrás del in-context learning.
- **Nivel 4:** Grouped-query attention mantiene las cabezas de consulta y encoge otra cosa. ¿Qué y por qué? Esperado: las cabezas de clave y valor, porque solo ellas viven en la caché en tiempo de decodificación; menos de ellas recorta la memoria de la caché mientras las cabezas de consulta mantienen la calidad.

## Respuestas equivocadas

- "Más cabezas significan más parámetros." Las proyecciones mantienen su tamaño; las cabezas son un reshape de las mismas matrices.
- "Las cabezas intercambian información mientras atienden." Trabajan en subespacios separados; la mezcla pasa solo en la proyección de salida y en capas posteriores.
- "Usa tantas cabezas como el ancho permita." Cabezas más estrechas que la regla práctica de 32 de la lección ven demasiado poco; los anchos comunes son 64 y 128.

## Enseñado en

La [lección de atención multi-cabeza](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) construye el split y la tabla de anchos, y el [capstone de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) fusiona la proyección y explica la matriz de salida.