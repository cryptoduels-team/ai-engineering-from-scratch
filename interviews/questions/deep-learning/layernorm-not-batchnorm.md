---
id: layernorm-not-batchnorm
title: Why transformers normalize across features, not the batch
card: deep-learning
kind: tradeoff
level: 3
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, design-review]
tags: [normalization, layer-norm, batch-norm, rmsnorm, transformers]
minutes: 12
lessons: [phases/03-deep-learning-core/07-regularization]
manuals: []
practice: [layer-norm-rms-norm, batch-norm]
cheatsheet: [deep-learning-training]
related: [deep-learning/train-mode-and-eval-mode, deep-learning/inverted-dropout-scale]
updated: 2026-11-03
---

Un equipo porta una receta de entrenamiento de visión a un transformer y conserva batch normalization. El entrenamiento es inestable, y la generación de texto una secuencia a la vez produce basura. Explica por qué los transformers usan layer normalization en su lugar, y cuándo irías un paso más allá hacia RMSNorm.

## Respuesta corta

Batch normalization normaliza cada característica a través del lote, así que sus estadísticas dependen del tamaño de lote y de qué secuencias comparten el lote; con batches pequeños son ruidosas, con un lote de una son sin sentido, y entrenamiento e inferencia corren rutas de código distintas. Layer normalization normaliza a través de las características de una sola muestra, así que no depende del lote y es idéntica en ambos modos, que es lo que necesitan las secuencias de longitud variable y la generación de secuencia única. RMSNorm quita la sustracción de la media y el parámetro de shift, conserva la precisión, y ahorra cerca del 10 por ciento del costo de normalización, que es por eso que la mayoría de los modelos de lenguaje grandes recientes lo usan.

## Respuesta completa

### Batch normalization y sus dos dependencias

Para cada característica, batch normalization resta la media del lote, divide por la desviación estándar del lote con un epsilon, y aplica un scale gamma y un shift beta aprendidos. Dos cosas siguen. Primero, el resultado de una muestra depende de las otras muestras de su lote. La lección pone el piso en un lote de ~32; por debajo las estadísticas son ruidosas, y en un lote de uno la varianza es cero. Segundo, la inferencia no puede ver un lote, así que usa promedios corridos recolectados en entrenamiento con un momentum de 0.1, lo que es una segunda ruta de código y una segunda fuente de bugs. Los modelos de secuencia tocan ambos problemas: las longitudes varían, la memoria limita el lote, y la generación corre una secuencia a la vez.

### Layer normalization

Layer normalization computa la media y la varianza sobre las D features de una muestra y normaliza esa muestra sola. Sin dependencia del lote, sin promedios corridos, la misma computación en entrenamiento y en inferencia. Los transformers lo aplican alrededor de cada bloque de atención y cada bloque feed-forward, después de ellos en el layout Post-LN o antes en el layout Pre-LN, que la lección nota que entrena de forma más estable.

### RMSNorm

RMSNorm divide por la raíz del promedio cuadrático de las características y multiplica por gamma. No hay sustracción de la media ni beta. La observación detrás es que re-centrar agrega poco a la precisión y cuesta cómputo, así que quitarlo da la misma precisión con ~10 por ciento menos de overhead de normalización. A la escala de miles de millones de parámetros ese ahorro es real, y la mayoría de los modelos de lenguaje modernos lo usan.

### Por qué batch normalization ayuda en absoluto

La primera explicación publicada, internal covariate shift, se ha mostrado errónea. La ganancia viene de un paisaje de loss más suave con gradientes más predictivos, lo que le permite al optimizador dar pasos más grandes. Layer normalization y RMSNorm entregan ese efecto sin la dependencia del lote.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué necesita batch normalization en inferencia que layer normalization no? Esperado: promedios corridos de la media y la varianza recolectados en entrenamiento; layer normalization computa sus estadísticas desde la muestra misma.
- **Nivel 3:** ¿Dónde ubica un bloque de transformer la normalización? Esperado: después de cada bloque de atención y feed-forward en Post-LN, o antes en Pre-LN, que entrena de forma más estable.
- **Nivel 4:** ¿Qué quita RMSNorm y qué cuesta? Esperado: la sustracción de la media y el parámetro de shift; la lección reporta la misma precisión con ~10 por ciento menos de overhead de normalización.
- **Nivel 4:** ¿Por qué cayó en desgracia la explicación original de batch normalization? Esperado: trabajos posteriores mostraron que la ganancia viene de un paisaje de loss más suave con constantes de Lipschitz menores, lo que permite al optimizador dar pasos más grandes.

## Respuestas equivocadas

- "Batch normalization solo necesita un batch más grande." La generación corre una secuencia a la vez y las longitudes de secuencia varían; la corrección es una norma que no mira a través del lote.
- "Layer normalization es un regularizador más débil, así que es un compromiso." Normaliza a través de las características, que es el eje correcto para secuencias, y elimina el desajuste entre entrenamiento e inferencia.
- "RMSNorm es una aproximación que pierde precisión." La lección reporta la misma precisión; el re-centrado agrega poco y cuesta cómputo.

## Enseñado en

La [lección de regularización](../../../phases/03-deep-learning-core/07-regularization/) construye las tres normalizaciones y explica la elección para transformers.