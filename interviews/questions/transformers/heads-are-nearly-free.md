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

Cambias una capa de atención de un head a ocho heads y mantienes el ancho del modelo fijo. ¿Qué pasa con el conteo de parámetros, con el cómputo, y con lo que la capa puede representar? ¿Y por qué los practicantes se niegan a hacer heads más estrechos que ~32?

## Respuesta corta

Los parámetros no cambian: las cuatro proyecciones siguen siendo `d_model` por `d_model`, y los heads son solo un reshape de las mismas matrices en rebanadas de ancho `d_model / n_heads`. El cómputo se queda casi igual porque la atención por head corre como un solo matmul batcheado sobre el eje de heads. Cada head puede especializarse en su propia relación, y la proyección de salida es donde los heads se mezclan. La regla práctica de la lección mantiene un head en un ancho de 32 o más, porque un head más estrecho ve muy pocas dimensiones, y arriba de 256 pierdes el beneficio de muchos pequeños especialistas, mientras el scaling `sqrt` mismo mantiene la varianza del score constante a cualquier ancho.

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

Proyecta X a Q, K y V, parte cada uno en heads, corre scaled dot-product attention por head, apila los heads de vuelta y multiplica por la matriz de salida `W_o`. La GPU ve los scores por head como un solo matmul batcheado de forma `(heads, N, d_head)` por `(heads, d_head, N)`. Agregar heads agrega entradas de batch, no pesos.

### Por qué importa la proyección de salida

Los heads nunca hablan durante el paso de atención mismo; trabajan en subespacios distintos. `W_o`, de forma `(d_model, d_model)`, es donde sus salidas se mezclan. Sin él los heads solo podrían recombinarse a través de capas posteriores y el bloque quedaría artificialmente restringido.

### Qué aprenden los heads

El trabajo de probing de 2019 a 2024 encontró roles distintos: heads que atienden al token anterior, copy heads, heads que rastrean entidades nombradas, e induction heads, los pares que detectan una ocurrencia anterior del token corriente y copian lo que lo siguió, los cuales subyacen al in-context learning. Un head tendría que untar todo esto en un solo softmax.

### Elegir el ancho del head

| Tamaño de modelo | d_model | n_heads | d_head |
|---|---|---|---|
| Pequeño (~125M) | 768 | 12 | 64 |
| Base (~350M) | 1024 | 16 | 64 |
| Grande (~1B) | 2048 | 16 | 128 |
| Frontier (~70B) | 8192 | 64 | 128 |

El ancho del head aterriza en 64 o 128 casi siempre. Es la unidad de cuánto puede ver un head.

### La implementación de producción

Una capa lineal mapea D a 3D y se rebanza en Q, K y V. Tres capas separadas computan lo mismo, porque tres matmuls por pesos `(D, D)` equivalen a un matmul por un peso apilado `(3D, D)`, pero la capa fusionada lanza un kernel en vez de tres.

## Seguimientos

- **Nivel 2:** ¿Por qué la proyección QKV fusionada es más rápida si la matemática es idéntica? Esperado: un lanzamiento de kernel y un matmul en vez de tres; el peso apilado da el mismo resultado.
- **Nivel 3:** ¿Qué sale mal si remove la proyección de salida? Esperado: los heads solo pueden mezclarse a través de capas posteriores, así que el bloque pierde poder expresivo aunque las formas aún funcionen.
- **Nivel 3:** ¿Qué es un induction head? Esperado: un par de heads que encuentra una ocurrencia previa del token corriente y copia el token que lo siguió; el circuito detrás del in-context learning.
- **Nivel 4:** Grouped-query attention mantiene los query heads y encoge otra cosa. ¿Qué y por qué? Esperado: los key y value heads, porque solo ellos viven en el cache en tiempo de decode; menos de ellos recorta la memoria de cache mientras los query heads mantienen la calidad.

## Respuestas equivocadas

- "Más heads significan más parámetros." Las proyecciones mantienen su tamaño; los heads son un reshape de las mismas matrices.
- "Los heads intercambian información mientras atienden." Trabajan en subespacios separados; el mezclado pasa solo en la proyección de salida y en capas posteriores.
- "Usa tantos heads como el ancho permita." Heads más estrechos que la regla práctica de 32 de la lección ven demasiado poco; los anchos comunes son 64 y 128.

## Enseñado en

La [lección de multi-head attention](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) construye el split y la tabla de anchos, y el [capstone de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) fusiona la proyección y explica la matriz de salida.