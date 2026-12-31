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

Post-norm manda el gradiente de la ruta de atajo a través de una normalización en cada capa, así que a profundidad el gradiente se encoge y la corrida necesita una schedule de warmup para sobrevivir. Pre-norm mantiene la ruta de atajo sin normalizar, de modo que el gradiente alcanza los embeddings limpiamente y una pila profunda entrena sin trucos de warmup. Demuéstralo apilando doce capas de cada variante con la misma inicialización e imprimiendo la norma del gradiente en el embedding después de una pasada hacia atrás (backward). RMSNorm luego suelta la sustracción de la media, una operación menos, con la misma estabilidad en la práctica.

## Respuesta completa

### Las dos ubicaciones

```text
pre-norm:   x + sublayer(LN(x))
post-norm:  LN(x + sublayer(x))
```

Mismas formas, comportamiento de entrenamiento distinto. En el bloque post-norm el residual add va seguido por la norm, así que la señal que fluye por la pila se normaliza en cada capa y el gradiente que fluye de vuelta debe pasar por cada norm. A una profundidad de doce y una tasa de aprendizaje de `3e-4` ese gradiente se encoge lo bastante rápido como para necesitar warmup. En el bloque pre-norm la norm se sienta dentro de la rama, antes de la atención y antes del MLP, y la ruta de atajo porta la señal cruda.

### El experimento de la tarde

1. Construye una pila de seis o doce capas con un indicador `pre_ln`.
2. Alimenta la misma entrada aleatoria a ambas variantes con pesos idénticos.
3. Corre una pasada hacia atrás (backward) e imprime la norma del gradiente en el embedding.

La pila pre-norm muestra un gradiente en el embedding unas diez veces más grande que la pila post-norm a la misma tasa de aprendizaje.

### Lo que pre-norm necesita y post-norm no

Una norm final antes de la cabeza de salida. El flujo residual está sin normalizar en un modelo pre-norm, así que la cabeza necesita una normalización al final.

### RMSNorm

LayerNorm resta la media y divide por la desviación estándar. RMSNorm divide por la raíz del cuadrado medio y se salta la sustracción de la media. Es una operación más barata y es empíricamente al menos tan estable, que es por lo que el bloque moderno lo usa.

### Dónde va el dropout

Después del softmax de la atención, en la salida de la atención antes de la suma residual, y después del segundo lineal del MLP. Nunca en la ruta de atajo misma, porque eso rompe la identidad aditiva que deja fluir el gradiente a profundidad.

## Seguimientos

- **Nivel 2:** ¿Dónde exactamente se sienta la norm en un bloque pre-norm? Esperado: dentro de cada rama residual, antes de la atención y antes del MLP, más una norm final antes de la cabeza.
- **Nivel 3:** ¿Por qué un modelo pre-norm necesita una norm final y un modelo post-norm no? Esperado: la ruta de atajo pre-norm está sin normalizar, así que la cabeza vería un flujo sin límite sin ella.
- **Nivel 3:** Tu modelo post-norm de seis capas entrena bien y la versión de veinticuatro capas diverge. ¿Por qué? Esperado: el gradiente de la ruta de atajo se atenúa en cada norm, y el efecto se compone con la profundidad; agrega warmup o cambia a pre-norm.
- **Nivel 4:** ¿Qué te convencería de mantener LayerNorm en vez de RMSNorm? Esperado: una diferencia medida de calidad o estabilidad en tu propia corrida; la evidencia de la lección es que RMSNorm la iguala siendo más barato.

## Respuestas equivocadas

- "Las dos ubicaciones computan la misma función en distinto orden." La composición difiere: una normaliza el flujo, la otra solo normaliza la entrada de la rama.
- "Warmup es un detalle de tasa de aprendizaje ajeno a la norm." La lección ata la necesidad de warmup directamente a la ruta de gradiente post-norm.
- "RMSNorm necesita la media para ser estable." Omite la media a propósito y iguala a LayerNorm en la práctica.

## Enseñado en

La [lección del transformer completo](../../../phases/07-transformers-deep-dive/05-full-transformer/) explica el cambio a pre-norm y RMSNorm, y el [capstone del bloque](../../../phases/19-capstone-projects/34-transformer-block/) construye ambas variantes y mide el gradiente.