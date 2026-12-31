---
id: image-tokens-per-image
title: How much context one image costs
card: multimodal
kind: estimate
level: 1
roles: [applied-ai-engineer, inference-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [visual-tokens, context-budget, anyres, q-former]
minutes: 8
lessons: [phases/12-multimodal-ai/05-llava-visual-instruction-tuning, phases/12-multimodal-ai/03-blip2-qformer-bridge, phases/12-multimodal-ai/07-open-weight-vlm-recipes]
manuals: []
practice: []
cheatsheet: [vlm-architectures, vlm-model-families]
related: [multimodal/vlm-three-parts]
updated: 2026-11-03
---

Un product manager pregunta cuánto de la ventana de contexto usa una imagen en un modelo estilo LLaVA con un codificador de 336 píxeles. Da la cifra, di de dónde viene, y di cómo cambia con tiling de alta resolución o con un bridge basado en consultas.

## Respuesta corta

Una imagen cuesta 576 tokens: el codificador corta la imagen de 336 píxeles en parches de 14 píxeles, una grilla de 24 por 24, y el projector pasa cada token de parche. En un context de 2048 tokens quedan 1472 tokens para texto; a 32k o 128k es una porción pequeña. El tiling lo multiplica: una grilla de 2 por 2 de recortes de 336 píxeles más una miniatura global da unos 2880 tokens por imagen, y una grilla de 1 por 3 más la miniatura da menos, porque tiene un recorte menos. Un bridge basado en queries comprime cualquier imagen a 32 tokens fijos, y un resampler a 64.

## Respuesta completa

### De dónde viene el conteo

```text
336 / 14 = 24 patches per side
24 x 24 = 576 patch tokens
each token: 1024 wide from the encoder, 4096 wide after the projector
```

El codificador de 224 píxeles anterior daba 256 tokens. El cambio a 336 píxeles elevó el conteo a 576, y las secuencias de entrenamiento se quedaron en 2048 tokens.

### Lo que cuesta en context

| Context | Una imagen |
|---|---|
| 2048 | 576 tokens, dejando 1472 para texto |
| 32k | una porción pequeña |
| 128k | un error de redondeo |

### Tiling para alta resolución

Documentos y gráficas necesitan más píxeles. El esquema de tiling divide la imagen en una grilla de 2 por 2 o 1 por 3 de recortes de 336 píxeles, añade una vista global de baja resolución, y concatena los tokens de cada recorte: unos 2880 tokens visuales por imagen para la grilla 2 por 2, y menos para la grilla 1 por 3, que tiene un recorte menos. Las puntuaciones de lectura y de gráficas saltaron con él.

### Los bridges que comprimen

Un bridge basado en consultas usa un conjunto fijo de 32 vectores de query aprendidos que hacen cross-attention sobre los tokens de parche, así que cualquier imagen se convierte en 32 tokens. Un resampler con 64 latentes hace lo mismo a 64. El precio es un cuello de botella: el language model nunca ve los parches crudos.

### Cuántos tokens necesitas

Las ablaciones de la lección de recetas sitúan el punto óptimo para la mayoría de tareas en 576 a 1024 tokens visuales por imagen, 64 como demasiado pocos para leer texto, y 2048 o más como útil solo para documentos y gráficas. El conteo de tokens explica más de la varianza en las puntuaciones de benchmark que la arquitectura del connector.

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué una mayor resolución de entrada eleva el conteo de tokens? Esperado: el tamaño de parche es fijo, así que más píxeles por lado significa más parches por lado, y el conteo crece con el cuadrado del lado.
- **Nivel 2:** ¿Qué tareas justifican el costo del tiling? Esperado: texto en imágenes, gráficas y documentos; las preguntas generales de escena ganan poco con él.
- **Nivel 2:** ¿Cuándo gana el bridge de 32 tokens? Esperado: cuando el presupuesto de tokens aprieta, como con video largo o muchas imágenes por prompt; para una imagen en un context largo la compresión compra poco.
- **Nivel 3:** ¿Cómo dimensionas el presupuesto para video? Esperado: tokens por frame por frames, así que un bridge que comprime o un muestreo intenso de frames es la única forma de que entren minutos de video; cuenta los tokens antes de elegir el bridge.

## Respuestas incorrectas

- "Una imagen cuesta un token, el placeholder." El placeholder es reemplazado por un embedding por token de parche antes del forward pass; la grilla del codificador fija el conteo.
- "Más resolución es gratis porque el encoder es fijo." Más parches significa más tokens visuales en la secuencia del language model, y el compute del language model crece con ellos.
- "El connector decide la calidad, así que elige el bridge primero." A un conteo de tokens fijo el connector apenas importa; importan más el conteo de tokens y el codificador.

## Enseñado en

La [lección de LLaVA](../../../phases/12-multimodal-ai/05-llava-visual-instruction-tuning/) cuenta los tokens por imagen y por imagen con tiling, la [lección de BLIP-2](../../../phases/12-multimodal-ai/03-blip2-qformer-bridge/) explica el bridge de conteo fijo, y la [lección de recetas](../../../phases/12-multimodal-ai/07-open-weight-vlm-recipes/) da las ablaciones del presupuesto de tokens.