---
id: gqa-mla-cache-tradeoff
title: Pick the attention variant for a 70B decoder
card: transformers
kind: tradeoff
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, system-design]
tags: [grouped-query-attention, multi-query-attention, latent-attention, kv-cache]
minutes: 10
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention, phases/07-transformers-deep-dive/12-kv-cache-flash-attention]
manuals: []
practice: [grouped-query-attention]
cheatsheet: [attention-variants]
related: [transformers/heads-are-nearly-free, inference-serving/kv-pool-users-fit]
updated: 2026-11-03
---

Estás escogiendo la variante de atención para un decodificador nuevo de clase 70B: multi-cabeza completa, multi-query, grouped-query, o MLA con su latente comprimido. ¿Qué le hace cada uno a la memoria que la decodificación sostiene por token, y qué sacrificas con cada uno?

## Respuesta corta

Las cuatro mantienen el mismo número de cabezas de consulta; difieren en cuántas cabezas de clave y valor existen, y solo las claves y los valores se almacenan durante la decodificación. Multi-query comparte una cabeza de clave y valor entre todas las cabezas de consulta, la caché más pequeña y algo de pérdida de calidad. Grouped-query usa un grupo de cabezas de clave y valor, recorta la caché por `n_heads / n_kv_heads` y mantiene casi toda la calidad, que es por lo que es el valor predeterminado. La atención latente comprime claves y valores a un vector de bajo rango y los descomprime en tiempo de atención, de modo que ahorra aún más memoria y paga FLOPs extra.

## Respuesta completa

### El linaje

| Variante | Cabezas de consulta | Cabezas de clave y valor | Costo de la caché |
|---|---|---|---|
| Multi-cabeza | N | N | completo |
| Multi-query | N | 1 | más pequeño, pérdida de calidad |
| Grouped-query | N | G, por ejemplo N / 8 | se encoge por N / G |
| Multi-cabeza latente | N | comprimido a un latente de bajo rango | aún más pequeño, más cómputo |

### Qué porta la caché

Por capa y por token, los bytes almacenados son `2 * n_kv_heads * d_head * dtype_size`, donde el 2 cuenta la clave y el valor. La consulta de un token pasado nunca se necesita de nuevo, así que no se almacena. Un modelo de clase 70B con 80 capas, un tamaño de cabeza de 128 y 8 cabezas de clave y valor en un tipo de 16 bits sostiene 4096 bytes por token por capa, unos 10 GiB para un contexto de 32K y 40 GiB a 128K. El mismo modelo con 64 cabezas de clave y valor costaría 8 veces más, unos 80 GiB a 32K. Esa es toda la memoria de un acelerador grande gastada en una solicitud.

### El lado de la calidad

Grouped-query mantiene las cabezas de consulta, así que cada cabeza aún hace su propia pregunta; solo comparte las respuestas que puede buscar. El trabajo publicado convierte checkpoints multi-cabeza entrenados a grouped-query con un ajuste fino y reporta casi toda la calidad. Multi-query comparte un solo conjunto de respuestas entre todas las cabezas y pierde más. La atención latente intercambia cómputo por memoria: el latente debe proyectarse de vuelta a claves y valores en cada paso.

### Grouped-query en código

Solo cambian las proyecciones de clave y valor. Ellas producen `n_kv_heads` cabezas, y cada una se repite para igualar las cabezas de consulta:

```python
def gqa_project(X, W, n_kv_heads, n_heads):
    kv = split_heads(X @ W, n_kv_heads)
    repeat = n_heads // n_kv_heads
    return np.repeat(kv, repeat, axis=0)
```

En inferencia solo viven en la caché las `n_kv_heads` copias, no las repetidas.

### La elección

Para un decodificador de 70B con contextos largos que servir, grouped-query con un grupo pequeño es el valor por defecto seguro. La atención latente es la elección cuando la memoria es la restricción vinculante y aceptas el costo de cómputo y la ingeniería.

## Seguimientos

- **Nivel 2:** ¿Qué números fijan los bytes almacenados por token? Esperado: las capas, las cabezas de clave y valor, el tamaño de cabeza y los bytes por valor, por 2 para la clave y el valor; el conteo de parámetros no entra.
- **Nivel 3:** ¿Por qué la atención latente cuesta más cómputo por paso? Esperado: el latente almacenado tiene que proyectarse de vuelta a claves y valores completos en cada paso de decodificación antes de computar las puntuaciones.
- **Nivel 3:** ¿Puedes mover un checkpoint multi-cabeza existente a grouped-query? Esperado: sí, el paper de grouped-query convierte checkpoints entrenados y hace ajuste fino; mide la calidad en tu propia evaluación antes de salir.
- **Nivel 4:** El producto quiere contextos de 128K con tamaño de lote uno en una tarjeta de 40 GB. ¿Qué variante y qué más? Esperado: grouped-query solo ya llena la tarjeta a 128K, así que atención latente o un tipo de clave y valor más pequeño, y los pesos aún necesitan su propia memoria.

## Respuestas equivocadas

- "Grouped-query reduce el cómputo de la atención." Las puntuaciones aún se computan para cada cabeza de consulta; el ahorro está en las claves y los valores almacenados.
- "Multi-query es gratis." Comparte un solo conjunto de respuestas entre todas las cabezas y la lección registra una pérdida de calidad.
- "El tamaño de la caché sigue al conteo de parámetros." Sigue a las cabezas de clave y valor, las capas, el tamaño de cabeza y el tipo de dato.

## Enseñado en

La [lección de atención multi-cabeza](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da las variantes y el código de grouped-query, y la [lección de la caché KV](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) hace la aritmética de memoria.