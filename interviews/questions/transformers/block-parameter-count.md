---
id: block-parameter-count
title: Count the parameters of a decoder stack by hand
card: transformers
kind: estimate
level: 3
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [parameter-count, feed-forward, swiglu, embeddings, estimation]
minutes: 10
lessons: [phases/07-transformers-deep-dive/05-full-transformer]
manuals: []
practice: []
cheatsheet: [transformers-attention]
related: [transformers/residual-stream-and-dropout]
updated: 2026-11-03
---

Cuenta los parámetros de una pila de decodificador con un ancho de modelo de 4096, 32 capas y una red feed-forward SwiGLU con una expansión de 2.6. Luego agrega un embedding y una cabeza de salida no atados para un vocabulario de 128K. ¿Dónde aterriza el total, y por qué el modelo publicado de ese tamaño es un poco distinto?

## Respuesta corta

Por bloque, la atención toma `4 d^2` por las cuatro proyecciones y SwiGLU toma `3 d (r d)`, unos `3 r d^2`. Con el ancho y la expansión dados eso son unos 67M más 131M, unos 198M por bloque, y 32 bloques dan unos 6.3B. El embedding y la cabeza no atados agregan unos 1B, así que la pila aterriza cerca de los 8B publicados. El modelo real usa grouped-query attention, que encoge las proyecciones de clave y valor, y una FFN más ancha con una expansión de 3.5, lo cual mueve parámetros de la atención a la FFN mientras el total se queda cerca.

## Respuesta completa

### La aritmética por bloque

```text
atención:  proyecciones Q, K, V y O, cada una de d x d   -> 4 d^2
FFN:       tres matrices de d x (r d)                     -> 3 r d^2
normas:    dos vectores de longitud d                     -> despreciable
```

Con `d = 4096` y `r = 2.6`:

```text
4 * 4096^2        = unos 67M
3 * 2.6 * 4096^2  = unos 131M
por bloque        = unos 198M
32 bloques        = unos 6.3B
```

### Los embeddings

Un modelo no atado tiene un token embedding de forma `(vocab, d)` y una cabeza separada del mismo tamaño. A 128K por 4096 el par agrega unos 1B. Un modelo atado comparte la matriz y ahorra la mitad de eso.

### Por qué difiere el número publicado

Dos elecciones arquitectónicas mueven el conteo sin cambiar mucho el total:

1. **Grouped-query attention.** Las proyecciones de clave y valor mapean `d` a `n_kv_heads * d_head` en vez de `d` a `d`, así que la atención porta menos de `4 d^2` parámetros.
2. **Una FFN más ancha.** El modelo publicado usa una expansión de ~3.5, así que la FFN porta más que el `3 * 2.6 * d^2` contado arriba.

El total aún aterriza cerca de 8B. La FFN porta alrededor de dos tercios de los parámetros del bloque en cualquier versión.

### Para qué sirve el conteo

Memoria para los pesos en un tipo de dato dado, el límite del presupuesto de caché que queda en la tarjeta, y una comprobación de cordura cuando un archivo de configuración o una ficha de modelo se ven mal.

## Seguimientos

- **Nivel 2:** ¿Por qué las normas son despreciables? Esperado: cada norma es uno o dos vectores de longitud d, miles de parámetros contra millones por matriz.
- **Nivel 3:** ¿Cómo cambia grouped-query attention el conteo por bloque? Esperado: las proyecciones K y V se encogen a `d` por `n_kv_heads * d_head`, así que la atención porta menos de `4 d^2`.
- **Nivel 3:** ¿Por qué una expansión de 4 con dos matrices equivale a una expansión de ~2.6 con tres? Esperado: `2 * 4 d^2 = 8 d^2` y `3 * 2.6 d^2` son unos `8 d^2`; el bloque moderno mantuvo el presupuesto de parámetros y cambió la activación.
- **Nivel 4:** El equipo ata el embedding y la cabeza. ¿Qué cambia en el conteo y qué compruebas? Esperado: alrededor de la mitad del 1B desaparece; comprueba que los logits de salida aún usen la transpuesta del embedding y que la calidad se sostenga.

## Respuestas equivocadas

- "El conteo de parámetros crece con la longitud de la secuencia." Ningún peso depende de la secuencia; la longitud cambia la memoria de activación y el cómputo, no los parámetros.
- "El embedding es un error de redondeo." A 128K por 4096 son unos 1B, más de una décima parte del modelo.
- "La atención es donde están la mayoría de los parámetros." La FFN porta alrededor de dos tercios de cada bloque.

## Enseñado en

La [lección del transformer completo](../../../phases/07-transformers-deep-dive/05-full-transformer/) hace este conteo y explica la diferencia publicada.