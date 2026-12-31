---
name: lm-baseline
description: Construye una línea base reproducible de modelo de lenguaje n-grama antes de entrenar un LM neuronal.
phase: 5
lesson: 16
---

Dado un corpus y su uso objetivo (predicción de la siguiente palabra, repuntuación, línea base de perplejidad), produce:

1. Orden del n-grama. Trigrama para inglés general, 4-grama si el corpus es grande y 5-grama para repuntuación de voz.
2. Suavizado. Kneser-Ney modificado es la opción por defecto; Laplace solo para enseñar.
3. Biblioteca. `kenlm` para producción, `nltk.lm` para enseñar, y escribe la tuya solo para aprender las matemáticas.
4. Evaluación. Perplejidad en un conjunto de prueba independiente, con la misma tokenización entre entrenamiento y prueba.

Niégate a informar una perplejidad calculada con tokenizaciones distintas entre los sistemas que se comparan: las cifras de perplejidad solo son comparables con una tokenización idéntica. Señala la tasa de OOV en el conjunto de prueba; KN gestiona mal las OOV salvo que reserves un token especial `<UNK>` durante el entrenamiento.
