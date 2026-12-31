---
id: var-next-scale
title: Predict the next scale instead of the next token
card: multimodal
kind: concept
level: 2
roles: [applied-ai-engineer]
rounds: [ml-depth]
tags: [var, next-scale, image-generation, residual-vq]
minutes: 10
lessons: [phases/08-generative-ai/19-visual-autoregressive-var]
manuals: []
practice: []
cheatsheet: [image-generation-compared, unified-multimodal]
related: [multimodal/early-or-late-fusion]
updated: 2026-11-03
---

La generación de imagen token por token significaba antes predecir un código tras otro en orden raster. Un método más reciente predice grillas enteras con resolución creciente en vez de eso. Explica qué predice en cada paso, por qué eso arregla la debilidad principal del método viejo, y cómo se compara con la difusión en el número de pases de red.

## Respuesta corta

La predicción next-scale tokeniza una imagen en una pirámide de grillas, desde un código hasta la resolución latente completa, con un cuantizador residual de modo que la suma de las escalas reconstruye la imagen. El transformer es causal entre escalas y paralelo dentro de una escala: dadas todas las grillas más gruesas, predice cada código de la siguiente grilla en un pase. Eso elimina el problema del orden raster, donde un código de esquina temprano tenía que comprometerse antes de que existiera contexto alguno. Para una imagen de 256 por 256 la referencia usa unas 10 escalas, así que la generación son unos 10 pases contra 28 a 50 de un diffusion transformer, y todos los códigos de una escala salen juntos.

## Respuesta completa

### El tokenizador

Un cuantizador residual multi-escala: codifica la imagen a un latente, la cuantiza a 1 por 1, luego a 2 por 2, luego 4 por 4, hasta la grilla latente completa, con un codebook compartido. Cada escala codifica lo que las escalas más gruesas se perdieron, y el decodificador toma la suma de todos los embeddings de escala re-muestreados. El codebook es típicamente de 4096 a 16384 entradas. Entrena una vez y congélalo.

### El modelo

La entrada para la escala 1 es un token de inicio. La entrada para cada escala posterior k es una grilla construida solo desde las escalas más gruesas, re-muestreada al tamaño de la escala k. Los códigos de la escala k son los objetivos en esas posiciones, y entran en la entrada solo para las escalas posteriores a k. Los embeddings de posición llevan el índice de escala y la posición dentro de la escala. La máscara de atención es block-causal: un código en la escala k atiende a todos los códigos de las escalas 1 a k, incluidas todas las posiciones de su propia escala, y a nada más fino. El entrenamiento es cross-entropy sobre los códigos de cada escala dadas las escalas más gruesas.

### Por qué gana al orden raster

1. De grueso a fino coincide con las estadísticas de imagen: la estructura de baja frecuencia es estable y predecible, y el detalle es condicional en ella.
2. Paralelo dentro de una escala: la longitud de generación es logarítmica en el conteo de píxeles en vez de lineal.
3. Sin sesgo de orden: nada queda a la izquierda o arriba de nada dentro de una escala, así que ningún código temprano se compromete antes de que exista el contexto tardío.

### El resultado de escalado

El paper reporta una ley de potencia de calidad de imagen contra compute, del modo en que escalan los modelos de lenguaje en perplejidad, y mejor calidad que un diffusion transformer con compute equivalente en un benchmark class-conditional.

### Relación con la difusión

Ambos parten la generación en pasos condicionales más fáciles. La difusión añade ruido y aprende a quitar un paso de él; la predicción next-scale añade resolución y aprende a predecir una escala más. El método de escalas necesita menos pases y paraleliza dentro de cada pase; las variantes condicionadas en texto eran una dirección de investigación abierta al momento de la lección.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué importa la estructura residual para el tokenizador? Esperado: cada escala codifica solo lo que las escalas más gruesas se perdieron, así que la suma reconstruye el latente y las escalas no son redundantes.
- **Nivel 2:** ¿Qué ve un código en la escala k, y qué no puede ver? Esperado: todos los códigos de las escalas 1 a k, incluidas las posiciones de su propia escala; nada en escalas más finas.
- **Nivel 3:** ¿Qué pasa con la calidad y el costo al añadir escalas? Esperado: residuales más finos y mejor reconstrucción, al costo de un pase más por escala; el ejercicio de la lección barre de 4 a 10 escalas para hallar la rodilla.
- **Nivel 3:** ¿Cómo añadirías condicionamiento en texto? Esperado: alimenta un embedding de texto agrupado por normalización adaptativa, como hace la variante híbrida de la lección, y mide la ganancia en muestras alineadas con texto.

## Respuestas incorrectas

- "Es difusión con otro nombre." La difusión itera sobre niveles de ruido en latentes continuos; esto itera sobre resolución en códigos discretos y predice una grilla entera por pase.
- "Dentro de una escala los códigos aún van uno por uno." La máscara es bidireccional dentro de una escala, así que un forward pass produce la grilla entera.
- "El orden raster solo cuesta velocidad." También sesga la generación: un código temprano se compromete antes de que exista el contexto que debería condicionarlo, lo que limitó la calidad por debajo de la difusión con compute equivalente.

## Enseñado en

La [lección de visual autoregressive](../../../phases/08-generative-ai/19-visual-autoregressive-var/) construye el tokenizer multi-escala y la máscara ordenada por escalas.