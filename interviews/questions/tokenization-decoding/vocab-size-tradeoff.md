---
id: vocab-size-tradeoff
title: Put numbers on growing the vocabulary to 128K
card: tokenization-decoding
kind: estimate
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [screen, system-design]
tags: [vocabulary-size, embedding-matrix, compression, inference-cost, estimation]
minutes: 8
lessons: [phases/10-llms-from-scratch/01-tokenizers, phases/05-nlp-foundations-to-advanced/19-subword-tokenization]
manuals: []
practice: []
cheatsheet: [tokenization]
related: [tokenization-decoding/why-subword-tokens]
updated: 2026-11-03
---

Un equipo quiere hacer crecer el vocabulario de un modelo nuevo de 32K a 128K tokens. Los embeddings tienen 4,096 dimensiones. Pon números a lo que cuesta el cambio y a lo que compra.

## Respuesta corta

La matriz de embedding pasa de 32,000 por 4,096, unos 131 millones de parámetros, a 128,000 por 4,096, unos 524 millones, así que unos 400M de parámetros más solo por el tokenizador, y una cabeza de salida no atada cuesta lo mismo de nuevo. A cambio el texto se comprime: un párrafo en inglés de unos 100 tokens a 32K toma unos 70 tokens a 128K. Generar ese mismo párrafo entonces necesita unas 30 por ciento menos pasadas forward, y las escrituras no inglesas ganan más. La regla práctica de la lección es 32k bajo 1B de parámetros, 50 a 100k de 1 a 10B, y 200k y arriba para modelos multilingües o de frontera (frontier).

## Respuesta completa

### El costo

```text
32,000  x 4,096 = about 131M parameters
128,000 x 4,096 = about 524M parameters
difference      = about 400M
```

Cada fila es un embedding que el modelo tiene que aprender, y las filas raras reciben pocas actualizaciones de gradiente. Un modelo pequeño con un vocabulario enorme gasta una gran parte de sus parámetros en una tabla de búsqueda.

### El lado del beneficio

| Vocabulario | Tokens por palabra inglesa |
|---|---|
| 30,522 | ~1.4 |
| 50,257 | ~1.3 |
| 100,256 | ~1.2 |
| 128,256 | ~1.1 |
| 200,019 | ~1.0 |

Menos tokens por palabra significa secuencias más cortas, así que cada respuesta necesita menos pasadas forward y cada ventana de contexto contiene más texto. Para un modelo que sirve millones de solicitudes, una salida de ese tipo necesita unas 30 por ciento menos pasadas forward.

### Quién gana más

El inglés ya comprime bien a 32K. Las escrituras que un vocabulario cargado de inglés parte en bytes ganan mucho más, que es por lo que una familia de modelos cuadruplicó su vocabulario de 32K a 128K.

### La decisión

El tamaño del vocabulario escala con el modelo y la mezcla de lenguajes. Bajo 1B de parámetros, el embedding dominaría el modelo, así que quédate cerca de 32k. Entre 1 y 10B, 50 a 100k. Multilingüe a cualquier escala empuja hacia 200k y más allá. Valida la elección con tokens por palabra en un conjunto sellado, la tasa de desconocidos, la razón de compresión y un viaje de ida y vuelta byte a byte exacto.

## Seguimientos

- **Nivel 2:** ¿Por qué menos tokens por palabra hacen la inferencia más rápida? Esperado: la generación es una pasada forward por token, así que menos tokens para el mismo texto significa menos pasadas.
- **Nivel 3:** ¿Qué le hace un vocabulario de 128K al lado de salida del modelo? Esperado: la cabeza tiene una fila por token, así que crece con el embedding, y una cabeza no atada duplica los parámetros extra.
- **Nivel 3:** ¿Por qué la familia de modelos de la lección se movió de 32K a 128K? Esperado: una compresión más justa entre lenguajes; el vocabulario cargado de inglés le daba a otras escrituras una ventana de contexto que efectivamente era de la mitad de tamaño.
- **Nivel 4:** ¿Cómo validas un tamaño de vocabulario antes del entrenamiento? Esperado: tokens por palabra por lenguaje sobre texto sellado, la tasa de desconocidos, la razón de compresión contra un codificador de referencia, y un viaje de ida y vuelta byte a byte exacto.

## Respuestas equivocadas

- "Un vocabulario más grande siempre es mejor." Bajo 1B de parámetros las filas extra dominan el modelo y las filas raras están sub-entrenadas.
- "El embedding es un error de redondeo al lado del modelo." A 128K por 4,096 son unos 524M de parámetros.
- "El tamaño del vocabulario no afecta el costo de una solicitud." Los tokens por palabra fijan la longitud de la secuencia, y la longitud de la secuencia fija las pasadas forward y el presupuesto de contexto.

## Enseñado en

La [lección de tokenizadores](../../../phases/10-llms-from-scratch/01-tokenizers/) hace la aritmética del embedding y da la tabla de fertilidad, y la [lección sobre subpalabras](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) da la heurística de tamaño y el plan de validación.