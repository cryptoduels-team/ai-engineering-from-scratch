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

Estás escogiendo la variante de atención para un decoder nuevo de clase 70B: full multi-head, multi-query, grouped-query, o MLA con su latent comprimido. ¿Qué le hace cada uno a la memoria que el decoding sostiene por token, y qué sacrificas con cada uno?

## Respuesta corta

Las cuatro mantienen el mismo número de query heads; difieren en cuántos key y value heads existen, y solo las keys y values se almacenan durante el decoding. Multi-query comparte un key-value head entre todos los query heads, el cache más pequeño y algo de pérdida de calidad. Grouped-query usa un grupo de key-value heads, recorta el cache por `n_heads / n_kv_heads` y mantiene casi toda la calidad, que es por lo que es el default. Latent attention comprime keys y values a un vector de bajo rango y los descomprime en tiempo de atención, de modo que ahorra aún más memoria y paga FLOPs extra.

## Respuesta completa

### El linaje

| Variante | Query heads | Key-value heads | Costo del cache |
|---|---|---|---|
| Multi-head | N | N | completo |
| Multi-query | N | 1 | más pequeño, pérdida de calidad |
| Grouped-query | N | G, por ejemplo N / 8 | se encoge por N / G |
| Multi-head latent | N | comprimido a un latent de bajo rango | aún más pequeño, más cómputo |

### Qué porta el cache

Por capa y por token, los bytes almacenados son `2 * n_kv_heads * d_head * dtype_size`, donde el 2 cuenta la key y el value. La query de un token pasado nunca se necesita de nuevo, así que no se almacena. Un modelo de clase 70B con 80 capas, un head size de 128 y 8 key-value heads en un tipo de 16 bits sostiene 4096 bytes por token por capa, unos 10 GiB para un contexto de 32K y 40 GiB a 128K. El mismo modelo con 64 key-value heads sostendría 8 veces más, unos 80 GiB a 32K. Esa es toda la memoria de un acelerador grande gastada en una solicitud.

### El lado de la calidad

Grouped-query mantiene los query heads, así que cada head aún hace su propia pregunta; solo comparte las respuestas que puede buscar. El trabajo publicado convierte checkpoints multi-head entrenados a grouped-query con un fine-tune y reporta casi toda la calidad. Multi-query comparte un solo conjunto de respuestas entre todos los heads y pierde más. Latent attention intercambia cómputo por memoria: el latent debe proyectarse de vuelta a keys y values en cada paso.

### Grouped-query en código

Solo cambian las proyecciones de key y value. Ellas producen `n_kv_heads` heads, y cada uno se repite para matchear los query heads:

```python
def gqa_project(X, W, n_kv_heads, n_heads):
    kv = split_heads(X @ W, n_kv_heads)
    repeat = n_heads // n_kv_heads
    return np.repeat(kv, repeat, axis=0)
```

En inferencia solo viven en el cache las `n_kv_heads` copias, no las repetidas.

### La elección

Para un decoder de 70B con contextos largos que servir, grouped-query con un grupo pequeño es el default seguro. Latent attention es la elección cuando la memoria es la restricción vinculante y aceptas el costo de cómputo y la ingeniería.

## Seguimientos

- **Nivel 2:** ¿Qué números fijan los bytes almacenados por token? Esperado: las capas, los key-value heads, el head size y los bytes por valor, por 2 para la key y el value; el conteo de parámetros no entra.
- **Nivel 3:** ¿Por qué latent attention cuesta más cómputo por paso? Esperado: el latent almacenado tiene que proyectarse de vuelta a keys y values completas en cada paso de decode antes de computar los scores.
- **Nivel 3:** ¿Puedes mover un checkpoint multi-head existente a grouped-query? Esperado: sí, el paper de grouped-query convierte checkpoints entrenados y hace fine-tune; mide la calidad en tu propia eval antes de salir.
- **Nivel 4:** El producto quiere contextos de 128K en batch size uno en una tarjeta de 40 GB. ¿Qué variante y qué más? Esperado: grouped-query solo ya llena la tarjeta a 128K, así que latent attention o un tipo de key-value más pequeño, y los pesos aún necesitan su propia memoria.

## Respuestas equivocadas

- "Grouped-query reduce el cómputo de la atención." Los scores aún se computan para cada query head; el ahorro está en las keys y values almacenadas.
- "Multi-query es gratis." Comparte un solo conjunto de respuestas entre todos los heads y la lección registra una pérdida de calidad.
- "El tamaño del cache sigue al conteo de parámetros." Sigue a los key-value heads, las capas, el head size y el tipo de dato.

## Enseñado en

La [lección de multi-head attention](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da las variantes y el código de grouped-query, y la [lección del KV cache](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) hace la aritmética de memoria.