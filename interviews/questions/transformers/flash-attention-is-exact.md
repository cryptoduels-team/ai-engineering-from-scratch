---
id: flash-attention-is-exact
title: Is a tiled attention kernel an approximation
card: transformers
kind: concept
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, design-review]
tags: [flash-attention, tiling, memory-bound, running-softmax, hbm]
minutes: 10
lessons: [phases/07-transformers-deep-dive/12-kv-cache-flash-attention]
manuals: []
practice: [flash-attention-online-softmax]
cheatsheet: [attention-variants, inference-optimization]
related: [transformers/count-attention-ops-with-cache]
updated: 2026-11-03
---

Un compañero se niega a prender Flash Attention en un modelo sensible a la calidad porque "la atención aproximada cambia los outputs". ¿Es una aproximación? Explica qué cambia el kernel y qué conserva, con el argumento de memoria que lo motivó.

## Respuesta corta

Es exacto. El kernel tiling la computación para que la matriz de scores N por N completa nunca aterrice en la memoria principal de la GPU; cada tile se scorea, se exponencia y se acumula en memoria on-chip con un máximo corriente y una suma corriente, y la normalización final matchea el softmax de una pasada salvo por el reordenamiento de punto flotante. Lo que cambia es el tráfico de memoria: tres viajes de ida y vuelta a la memoria principal se vuelven una escritura por tile de salida, y la huella cae de N al cuadrado a N. Los números que salen del kernel son los mismos que en la atención estándar.

## Respuesta completa

### Por qué la atención estándar es lenta

```text
S = Q @ K^T       read Q and K, write an N x N matrix
P = softmax(S)    read N x N, write N x N
O = P @ V         read N x N and V, write N x d
```

Tres viajes de ida y vuelta por la memoria de alta banda. En el acelerador de referencia esa memoria mueve unos 3 TB/s mientras la memoria on-chip mueve unos 30 TB/s, así que cada viaje de ida y vuelta es un slowdown de diez veces contra mantener los datos en el chip. Desde unos 2K tokens, la atención se vuelve memory-bound antes de volverse compute-bound, y los kernels clásicos subusan el hardware de 4 a 10 veces.

### El tiling

```text
for each block of Q (about 128 x 128):
    load the Q tile on chip
    for each block of K, V:
        load the K and V tiles on chip
        scores for the tile
        running softmax aggregation
        accumulate into the output tile
    write the output tile once
```

La matriz de scores existe solo un tile a la vez. El backward pass recomputa algunos valores en vez de almacenarlos, que es una segunda ganancia de memoria.

### Por qué el resultado es exacto

El softmax necesita el máximo global y la suma global sobre una fila, y el kernel solo ve un tile a la vez. Mantiene un par corriente, máximo y suma, y cada vez que un tile nuevo sube el máximo reescala la suma anterior y la salida parcial anterior por la exponencial del máximo viejo menos el nuevo. Al final cada término está expresado contra el mismo máximo global y dividido por la misma suma global. La descripción de la lección es "salida bit-identical a la atención estándar", con la advertencia de que la aritmética de 16 bits no es asociativa, de modo que el reordenamiento puede mover los últimos bits.

### Versiones

| Versión | Año | Cambio | Speedup en el hardware de referencia |
|---|---|---|---|
| Flash 1 | 2022 | kernel tileado on-chip | 2 veces en el acelerador anterior |
| Flash 2 | 2023 | mejor paralelismo, ordenamiento causal-primero | 3 veces en el mismo |
| Flash 3 | 2024 | asincronía y FP8 en el acelerador más nuevo | 1.5 a 2 veces |
| Flash 4 | 2026 | pipeline de cinco etapas para la última generación | inference-first, solo pasada forward al lanzamiento |

### Qué decirle al compañero

Corre los dos kernels sobre los mismos inputs y compara las salidas. La diferencia está al nivel del redondeo de 16 bits, el mismo ruido que obtienes de un tamaño de batch distinto, no un cambio en el modelo.

## Seguimientos

- **Nivel 3:** ¿Por qué el kernel mantiene un máximo corriente y no solo una suma corriente? Esperado: estabilidad numérica; las exponenciales de scores crudos desbordan, así que cada exponencial se toma relativa al máximo visto hasta ahora y se reescala cuando cambia.
- **Nivel 3:** ¿Por qué recomputar valores durante el entrenamiento en vez de almacenar la salida del softmax? Esperado: almacenarla significaría materializar la matriz N por N, que es lo que el kernel evita.
- **Nivel 4:** La versión más nueva es solo forward al lanzamiento. ¿Qué significa para tu stack? Esperado: el serving puede usarla; el entrenamiento mantiene la versión anterior hasta que salga el kernel backward.
- **Nivel 4:** ¿La salida es idéntica entre tamaños de batch? Esperado: no bit por bit, porque el orden de reducción cambia en aritmética de 16 bits; eso es una cuestión de determinismo, no de aproximación.

## Respuestas equivocadas

- "Suelta attention weights pequeñas para ahorrar trabajo." Nada se suelta; cada key contribuye a través de la suma corriente.
- "Solo ayuda en contextos muy largos." Ayuda siempre que la atención sea memory-bound, y la lección reporta 2 a 4 veces en el acelerador anterior para longitudes ordinarias.
- "Reduce los FLOPs de la atención." La aritmética es la misma; el ahorro está en el tráfico de memoria.

## Enseñado en

La [lección de KV cache y Flash Attention](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) explica el tiling, el softmax corriente y la tabla de versiones.