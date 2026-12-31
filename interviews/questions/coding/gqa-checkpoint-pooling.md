---
id: gqa-checkpoint-pooling
title: Convert a multi-head checkpoint to grouped-query heads
card: coding
kind: estimate
level: 4
roles: [inference-engineer, applied-ai-engineer]
rounds: [coding, ml-depth]
tags: [gqa, kv-cache, checkpoint-conversion, memory]
minutes: 15
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention]
manuals: []
practice: [grouped-query-attention]
cheatsheet: [attention-variants, inference-optimization]
related: [coding/gqa-repeat-not-tile, coding/split-heads-reshape]
updated: 2026-11-03
---

Tienes un modelo entrenado con 64 query heads y 64 key y value heads, y quieres servirlo con 8 key y value heads para encoger el cache. Escribe la función que agrupa la proyección de clave del checkpoint en grupos, di por qué factor cae la memoria del cache para claves y values, y explica por qué el modelo agrupado necesita más entrenamiento antes de ser usable.

## Respuesta corta

El grupo `g` de la nueva proyección es la media de los heads consecutivos `g r` hasta `g r + r - 1`, donde `r` es el número de cabezas de consulta por grupo, tomada sobre las columnas de la matriz de proyección. El cache sostiene keys y values de 8 heads en vez de 64, así que esa memoria cae por un factor de ocho. La media de varios heads no es un head con el que el modelo fue entrenado, así que la calidad baja hasta que un cortísimo run de entrenamiento continuado adapta las cabezas de consulta a su grupo compartido.

## Respuesta completa

### El pooling

```python
def mean_pool_kv_heads(w, n_heads, n_kv_heads):
    if n_heads % n_kv_heads:
        raise ValueError("query heads must be a multiple of kv heads")
    D, cols = w.shape
    d_head = cols // n_heads
    r = n_heads // n_kv_heads
    grouped = w.reshape(D, n_kv_heads, r, d_head)
    return grouped.mean(axis=2).reshape(D, n_kv_heads * d_head)
```

El reshape pone los grupos primero y los heads dentro de un grupo después, porque los heads de un grupo son bloques consecutivos de columnas. Redimensionar como `(D, r, G, d_head)` agrupa heads que están `G` separados, lo que da una forma correcta con los grupos incorrectos. La media, no la suma, mantiene la escala de las claves proyectadas cerca de la original, así que las puntuaciones de atención permanecen en rango.

### El factor de memoria

El cache almacena un vector de clave y uno de valor por capa, por head, por token. El número de cabezas de consulta no entra. Pasar de 64 a 8 key y value heads divide los bytes almacenados por token por ocho, que es el ejemplo que da la lección de multi-head para un modelo abierto grande. Los pesos bajan mucho menos, porque las proyecciones de consulta y de salida no cambian y solo se encogen las de clave y value.

### Por qué necesita entrenamiento

Los query heads fueron entrenados contra sus propios key heads. Después del pooling, ocho query heads leen una clave head promediada que ninguno de ellos vio en entrenamiento. El linaje de la lección describe convertir checkpoints multi-head a checkpoints grouped-query como una receta con un paso de entrenamiento continuado; el pooling da un punto de partida cercano al original, y el uptraining recupera la mayor parte de la calidad. Servir los pesos agrupados directamente funciona, pero el eval debe re-correrse antes de lanzar.

### Lo que no cambia

El tamaño de head, la proyección de consulta, la proyección de salida y la función de atención misma son los mismos. Solo cambian las proyecciones de clave y value y el repeat dentro de la atención, así que el resto del loader y del bloque quedan intactos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué agrupas heads consecutivos y no cada octavo head? Esperado: la atención lee el grupo `h` dividido piso por `r` para el query head `h`, así que los heads agrupados deben ser los que compartirán grupo.
- **Nivel 4:** ¿Cómo cambia el ahorro del cache cuando el modelo se sirve con contexto más largo? Esperado: no cambia como factor; el ahorro es por token, así que los bytes absolutos ahorrados crecen con el número de tokens retenidos.
- **Nivel 4:** La variante multi-head latent comprime keys y values en un latent de bajo rango. ¿A qué cambia por el ahorro extra? Esperado: a cómputo, porque el latent debe proyectarse de vuelta a keys y values completas en tiempo de atención.

## Respuestas equivocadas

- "El pooling es sin pérdida ya que la media conserva la key promedio." Los heads individuales se pierden; los queries fueron entrenados contra ellos, así que la calidad baja hasta que el modelo se adapta.
- "El cache se encoge por la razón de query heads sobre heads totales." Solo las clave y value heads viven en el cache; el factor es el conteo viejo de clave y value heads sobre el nuevo.
- "Suma los heads para no perder información." La suma escala las claves por el tamaño del grupo y empuja los scores fuera del rango para el que fue entrenado el softmax.

## Enseñado en

La [lección de multi-head attention](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da el linaje grouped-query y el factor del cache, y la [práctica de grouped-query](../../../practice/grouped-query-attention/) implementa el pooling de un checkpoint multi-head.