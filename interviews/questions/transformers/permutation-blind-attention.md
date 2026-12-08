---
id: permutation-blind-attention
title: Shuffle the words and attention does not notice
card: transformers
kind: concept
level: 1
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [screen, ml-depth]
tags: [positional-encoding, permutation, sinusoidal, rope, alibi]
minutes: 6
lessons: [phases/07-transformers-deep-dive/04-positional-encoding, phases/19-capstone-projects/32-token-positional-embeddings]
manuals: []
practice: [sinusoidal-positional-encoding]
cheatsheet: [positional-encoding]
related: []
updated: 2026-11-03
---

Toma una oración y baraja sus palabras. Pasa ambas versiones por una capa de self-attention que no tiene señal posicional. ¿Cómo se relacionan las dos salidas, y cuáles son las tres familias de correcciones que nombrarías?

## Respuesta corta

Las filas de la salida vuelven barajadas de la misma manera y nada más cambia, porque la atención solo computa similitudes por pares entre tokens. El orden porta significado en lenguaje y en código, así que el modelo necesita una segunda señal. Las tres correcciones son un vector de posición sumado al embedding, una tabla aprendida o una funcion sinusoidal fija, una rotación de las queries y keys por un ángulo que crece con la posición, y una penalización de distancia sumada a los scores.

## Respuesta completa

### Por qué la capa es ciega

La matriz de score es `softmax(Q K^T / sqrt(d)) V`, construida de productos punto entre pares de tokens. Permuta las filas de X y cada producto punto conserva su valor; solo se mueve su posición en la matriz. La capa es permutation-equivariante por construcción.

### Corrección uno: suma un vector de posición al input

Una tabla aprendida tiene una fila por posición, así que agrega `max_context_length` por D parámetros y no tiene fila para una posición más allá de la longitud entrenada. Una funcion sinusoidal fija usa la fórmula

```text
angle = p / (10000 ** (2 * k / D))
emb[p, 2k]     = sin(angle)
emb[p, 2k + 1] = cos(angle)
```

sin parámetros. La longitud de onda cambia geométricamente a través de las dimensiones. Las dimensiones bajas tienen el ángulo más grande por posición y la longitud de onda más corta, así que codifican posición fina; las dimensiones altas tienen la longitud de onda más larga y codifican posición gruesa. El vector en la posición p más k es una función lineal del vector en p, lo cual da a la atención una manera fácil de aprender offsets relativos. El vector de posición se suma al vector del token, no se concatena, así que D se queda constante y el modelo decide por feature cuánto importa la posición.

### Corrección dos: rota las queries y keys

El rotary position embedding rota cada par de coordenadas en Q y K por `pos * theta_i`, con `theta_i = base ** (-2i / d_head)` y un base default de 10000. El producto punto de una query rotada y una key rotada entonces depende solo de su distancia. Esta es la elección dominante en 2026.

### Corrección tres: sesga los scores

Linear-bias attention suma `-m_h * |i - j|` al score de la query i y la key j, con una pendiente por head. Sin tabla, sin rotación, y fuerte extrapolación a inputs más largos.

### Dónde vive cada una

La primera familia cambia el input a la primera capa. Las otras dos actúan dentro de la atención, sobre las proyecciones o los scores, de modo que siguen el mismo contrato de forma que la etapa del embedding sin tocar el embedding.

## Seguimientos

- **Nivel 1:** ¿Por qué sumar los dos vectores en vez de concatenarlos? Esperado: la suma mantiene D constante a través de la red y deja que el modelo pese token y posición por feature.
- **Nivel 2:** ¿Qué cuesta una tabla de posición aprendida que una sinusoidal no? Esperado: `max_context_length` por D parámetros, y no puede indexarse más allá de la longitud entrenada.
- **Nivel 2:** ¿Por qué las dimensiones altas de la sinusoidal codifican posición gruesa? Esperado: su longitud de onda es la más larga, así que cambian lento a través de las posiciones.
- **Nivel 3:** ¿Dónde en el bloque aplica la rotación? Esperado: a Q y K dentro de la atención, después de la proyección y antes del matmul de scores, nunca a V.

## Respuestas equivocadas

- "El softmax hace que la atención sea consciente del orden." El softmax normaliza una fila de similitudes; no tiene idea de cuál columna es la primera.
- "Agrega la posición como un número extra en el embedding." Un escalar no puede dar a los productos punto una señal usable; los esquemas dispersan la posición a través de muchas dimensiones o dentro de los scores.
- "La posición solo importa para secuencias largas." Una oración de dos palabras ya cambia de significado cuando sus palabras se intercambian.

## Enseñado en

La [lección de encoding posicional](../../../phases/07-transformers-deep-dive/04-positional-encoding/) compara las tres familias y el [capstone de embeddings](../../../phases/19-capstone-projects/32-token-positional-embeddings/) construye las tablas aprendida y sinusoidal.