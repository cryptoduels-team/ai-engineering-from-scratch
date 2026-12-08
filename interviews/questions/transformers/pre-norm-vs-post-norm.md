---
id: pre-norm-vs-post-norm
title: Why the norm moved in front of the sublayer
card: transformers
kind: tradeoff
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [ml-depth, coding]
tags: [pre-norm, post-norm, layer-norm, rmsnorm, warmup]
minutes: 8
lessons: [phases/07-transformers-deep-dive/05-full-transformer, phases/19-capstone-projects/34-transformer-block]
manuals: []
practice: [layer-norm-rms-norm]
cheatsheet: [transformers-attention]
related: []
updated: 2026-11-03
---

El paper de 2017 colocó la normalización de capa después del residual add. Casi todo modelo desde ~2019 la coloca antes de la subcapa. ¿Qué cambió, cómo demostrarías la diferencia en una tarde, y qué cambia RMSNorm encima de eso?

## Respuesta corta

Post-norm manda el gradiente de la ruta de skip a través de una normalización en cada capa, así que a profundidad el gradiente se encoge y la corrida necesita una schedule de warmup para sobrevivir. Pre-norm mantiene la ruta de skip sin normalizar, de modo que el gradiente alcanza los embeddings limpiamente y un stack profundo entrena sin trucos de warmup. Demuéstralo apilando doce capas de cada variante con la misma inicialización e imprimiendo la norma del gradiente en el embedding después de una pasada backward. RMSNorm luego suelta la sustracción de la media, una operación menos, con la misma estabilidad en la práctica.

## Respuesta completa

### Los dos placements

```text
pre-norm:   x + sublayer(LN(x))
post-norm:  LN(x + sublayer(x))
```

Mismas formas, comportamiento de entrenamiento distinto. En el bloque post-norm el residual add va seguido por la norm, así que la señal que fluye por el stack se normaliza en cada capa y el gradiente que fluye de vuelta debe pasar por cada norm. A una profundidad de doce y una learning rate de `3e-4` ese gradiente se encoge lo bastante rápido como para necesitar warmup. En el bloque pre-norm la norm se sienta dentro de la rama, antes de la atención y antes del MLP, y la ruta de skip porta la señal cruda.

### El experimento de la tarde

1. Construye un stack de seis o doce capas con un flag `pre_ln`.
2. Alimenta la misma entrada aleatoria a ambas variantes con pesos idénticos.
3. Corre una pasada backward e imprime la norma del gradiente en el embedding.

El stack pre-norm muestra un gradiente en el embedding unas diez veces más grande que el stack post-norm a la misma learning rate.

### Lo que pre-norm necesita y post-norm no

Una norm final antes de la cabeza de salida. El residual stream está sin normalizar en un modelo pre-norm, así que la cabeza necesita una normalización al final.

### RMSNorm

LayerNorm resta la media y divide por la desviación estándar. RMSNorm divide por la raíz del cuadrado medio y se salta la sustracción de la media. Es una operación más barata y es empíricamente al menos tan estable, que es por lo que el bloque moderno lo usa.

### Dónde va el dropout

Después del softmax de la atención, en la salida de la atención antes del residual add, y después del segundo lineal del MLP. Nunca en la ruta de skip misma, porque eso rompe la identidad aditiva que deja fluir el gradiente a profundidad.

## Seguimientos

- **Nivel 2:** ¿Dónde exactamente se sienta la norm en un bloque pre-norm? Esperado: dentro de cada rama residual, antes de la atención y antes del MLP, más una norm final antes de la cabeza.
- **Nivel 3:** ¿Por qué un modelo pre-norm necesita una norm final y un modelo post-norm no? Esperado: la ruta de skip pre-norm está sin normalizar, así que la cabeza vería un stream sin límite sin ella.
- **Nivel 3:** Tu modelo post-norm de seis capas entrena bien y la versión de veinticuatro capas diverge. ¿Por qué? Esperado: el gradiente de la ruta de skip se atenua en cada norm, y el efecto se compone con la profundidad; agrega warmup o cambia a pre-norm.
- **Nivel 4:** ¿Qué te convencería de mantener LayerNorm en vez de RMSNorm? Esperado: una diferencia medida de calidad o estabilidad en tu propia corrida; la evidencia de la lección es que RMSNorm lo matchea siendo más barato.

## Respuestas equivocadas

- "Los dos placements computan la misma función en distinto orden." La composición difiere: una normaliza el stream, la otra solo normaliza el input de la rama.
- "Warmup es un detalle de learning rate ajeno a la norm." La lección ata la necesidad de warmup directamente a la ruta de gradiente post-norm.
- "RMSNorm necesita la media para ser estable." Omite la media a propósito y matchea LayerNorm en la práctica.

## Enseñado en

La [lección del transformer completo](../../../phases/07-transformers-deep-dive/05-full-transformer/) explica el cambio a pre-norm y RMSNorm, y el [capstone del bloque](../../../phases/19-capstone-projects/34-transformer-block/) construye ambas variantes y mide el gradiente.