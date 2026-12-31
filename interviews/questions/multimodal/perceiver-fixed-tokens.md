---
id: perceiver-fixed-tokens
title: Any number of images, a fixed number of tokens each
card: multimodal
kind: concept
level: 2
roles: [applied-ai-engineer]
rounds: [ml-depth]
tags: [perceiver-resampler, gated-cross-attention, interleaved, few-shot]
minutes: 12
lessons: [phases/12-multimodal-ai/04-flamingo-gated-cross-attention, phases/12-multimodal-ai/03-blip2-qformer-bridge]
manuals: []
practice: []
cheatsheet: [vlm-architectures]
related: [multimodal/image-tokens-per-image]
updated: 2026-11-03
---

Un modelo debe recibir un prompt con cualquier cantidad de imágenes, unas pequeñas y otras grandes, intercaladas con texto, y luego describir la última imagen a partir de unos pocos ejemplos in-context. Explica el módulo que hace manejable el número y el tamaño de las imágenes, y cómo un token de texto sabe a qué imagen mirar.

## Respuesta corta

Un resampler con un conjunto fijo de vectores latentes aprendidos convierte los tokens de parche de cada imagen en una cantidad fija de tokens visuales. En el diseño de referencia, 64 latentes hacen attention sobre los patches que haya producido el codificador, 196 para una imagen pequeña o 900 para una grande, a través de seis bloques de cross-attention y self-attention, y cada imagen sale como 64 tokens de un mismo ancho. Los tokens de texto luego leen esos tokens a través de capas de gated cross-attention insertadas entre los bloques del language model congelado, y una máscara permite que cada token de texto atienda solo a los latentes de la imagen más reciente antes de él en la secuencia.

## Respuesta completa

### El resampler

Cada bloque hace dos cosas. Los K latentes hacen cross-attention sobre los N tokens de parche, con consultas de los latentes y keys y values de los parches; luego los latentes hacen self-attention y una capa feed-forward entre ellos. Después de seis bloques la salida es K tokens de ancho 1024, fuera cual fuera N. Para video el resampler corre sobre cada frame, con un encoding de posición temporal, de modo que el conteo de frames por 64 es el conteo de tokens del clip.

### Por qué importa lo fijo

Los prompts intercalados tienen cero, una o muchas imágenes. Con un conteo fijo por imagen, lo que cualquier token de texto ve en cross-attention tiene la misma forma sea cual sea el prompt. El total crece con el conteo de imágenes, pero cada token de texto lee los latentes de una imagen.

### El bridge gated

Entre cada cuarto bloque del language model congelado se sienta una nueva capa de cross-attention con un residual gate: la salida es igual a la salida del bloque más la tangente hiperbólica de un escalar aprendido por la cross-attention. El escalar empieza en cero, así que en la inicialización las nuevas capas no hacen nada, y el modelo es exactamente el modelo de texto preentrenado.

### La máscara

En una secuencia como imagen A, caption A, imagen B, caption B, imagen C, pregunta, un token de texto atiende solo a los tokens del resampler de la imagen más reciente antes de él; las otras imágenes están enmascaradas. Atender a todas las imágenes anteriores es una alternativa válida; el diseño de referencia eligió la más reciente.

### Few-shot in-context

Tres pares de imagen y caption seguidos de una imagen nueva forman un prompt que el language model congelado ya sabe cómo completar. Las capas gated le alimentan contenido de imagen, y su aprendizaje in-context se transfiere sin un paso de gradiente. Ese es el punto de mantener el language model congelado y el gate en cero.

### Frente al bridge de entrada única

El bridge basado en consultas de la lección anterior también usa queries aprendidos, pero una sola vez, en la capa de entrada, con 32 queries. El resampler más la gated cross-attention leen los latentes cada pocas capas, lo que cuesta más parámetros y compute y compra intercalado y comportamiento few-shot.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el lado latente suministra los vectores de consulta y el lado de parches el resto, y no al revés? Esperado: la salida tiene una fila por consulta, así que las consultas de los latentes dan una cantidad fija de filas; lo inverso daría una fila por parche de nuevo.
- **Nivel 2:** ¿Qué hace el encoding temporal para video? Esperado: cada frame da los mismos 64 latentes, así que sin una señal de tiempo el modelo no puede distinguir el primer frame del último; el encoding marca el índice del frame.
- **Nivel 3:** ¿Por qué enmascarar hasta la imagen más reciente en vez de todas las anteriores? Esperado: mantiene constante la forma que ve cada token de texto y coincide con el orden de lectura intercalado, donde un caption describe la imagen anterior a él; ver todas las imágenes es la alternativa con otro trade-off.
- **Nivel 3:** Un fine-tune de un modelo así perdió calidad solo de texto. ¿Dónde miras? Esperado: el gate; si se abrió demasiado ancho demasiado rápido, el ruido visual sobrescribió el residual stream de texto, así que compara los valores del gate por capa con el base.

## Respuestas incorrectas

- "Rellena cada imagen al mismo número de parches." El padding desperdicia compute en imágenes grandes y pierde detalle en las pequeñas; el resampler da un conteo fijo sin ninguna de las dos.
- "Deja que los tokens de texto atiendan directamente a todos los parches de imagen." El conteo entonces varía por imagen y por prompt, y un prompt con muchas imágenes inunda la atención; los latentes lo mantienen fijo.
- "Inicializa el gate abierto para que el modelo aprenda más rápido." Un gate abierto en el paso cero destruye el comportamiento de texto del language model congelado; un arranque en cero es lo que lo preserva.

## Enseñado en

La [lección de Flamingo](../../../phases/12-multimodal-ai/04-flamingo-gated-cross-attention/) recorre el resampler, las capas gated y la máscara intercalada, y la [lección de BLIP-2](../../../phases/12-multimodal-ai/03-blip2-qformer-bridge/) da el query bridge con el que se lo compara.