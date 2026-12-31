---
id: emu3-generation-cost
title: What one generated image costs in codes and seconds
card: multimodal
kind: estimate
level: 2
roles: [applied-ai-engineer, inference-engineer]
rounds: [screen, system-design]
tags: [emu3, tokens, latency, image-generation, video]
minutes: 10
lessons: [phases/12-multimodal-ai/12-emu3-next-token-for-generation, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens]
manuals: []
practice: []
cheatsheet: [unified-multimodal, image-generation-compared]
related: [multimodal/early-or-late-fusion]
updated: 2026-11-03
---

Un modelo unificado next-token genera una imagen de 512 por 512 como una secuencia de códigos discretos. Estima cuánto tarda una imagen a una velocidad de decode típica, compárala con un modelo de difusión, y di cuánto cuestan en códigos un clip de video de cuatro segundos a baja resolución. Luego nombra las palancas que cambian la respuesta.

## Respuesta corta

El tokenizador del modelo de referencia reduce 8 por 8 píxeles a un código, así que una imagen de 512 por 512 son 4096 códigos; a unos 30 códigos por segundo eso son unos 2 minutos por imagen, frente a 2 a 5 segundos de un modelo de difusión del mismo tier de calidad. Un clip de 4 segundos a 8 frames por segundo son 32 frames; con la misma reducción espacial de 8 veces y una reducción temporal de 4 frames, un clip de 256 por 256 es 32 por 32 por 8, que son 8,192 códigos. Las palancas son los códigos por imagen, la velocidad de decode mediante speculative decoding o el KV cache, y un esquema de decoding distinto como el masked parallel decoding, que necesita unos 16 pases en vez de un pase por código.

## Respuesta completa

### La imagen

```text
512 / 8 = 64 codes per side
64 x 64 = 4096 codes per image
4096 codes at about 30 per second = about 2 minutes
```

Un modelo de difusión muestrea un latente continuo en unas pocas decenas de pasos y termina en 2 a 5 segundos. La generación de imágenes autorregresiva es pesada en compute por construcción: un pase por código.

### El video

El tokenizador de video es tridimensional: un código cubre 4 frames por 8 por 8 píxeles.

```text
frames: 4 s x 8 per second = 32
codes: (256 / 8) x (256 / 8) x (32 / 4) = 32 x 32 x 8 = 8,192
```

### Por qué el modelo paga este precio

Los mismos pesos hacen generación de imagen, comprensión de imagen y video con una sola pérdida next-token, sin schedule de difusión y sin codificador de texto separado. La calidad del tokenizador es el techo: la referencia reporta una reconstrucción de 30.5 dB frente a unos 32 de un espacio latente continuo, con cuatro veces los códigos y cuatro veces el codebook del modelo early-fusion anterior.

### Las perillas de inferencia

- Classifier-free guidance: genera con y sin el caption y mezcla los logits con un peso, típicamente de 3.0 a 7.0; duplica los forward passes por código.
- Temperature: 0.8 para generación de imagen y 1.0 para comprensión en la receta de referencia.
- El speculative decoding estrecha la brecha con la difusión, y el KV cache también, pero ninguno la cierra.

### Un esquema de decoding distinto

El masked parallel decoding mantiene códigos discretos pero predice todas las posiciones enmascaradas a la vez y confirma las más confiables, en unos 16 pases para una imagen, frente a unos 20 de la difusión continua y un pase por código de la generación next-token simple.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué la guided duplica el costo? Esperado: cada paso necesita un forward pass condicional y uno incondicional para mezclar.
- **Nivel 2:** ¿Qué pasa con el tiempo por imagen a 1024 por 1024? Esperado: cuatro veces los códigos con la misma reducción, así unas cuatro veces el tiempo de decode; el ejercicio de la lección pide ese conteo.
- **Nivel 3:** ¿Dónde se sitúa el techo de calidad de este modelo, y qué lo elevó respecto al primer modelo de vocabulario compartido? Esperado: en la reconstrucción del tokenizador; cuatro veces los códigos por imagen y un codebook cuatro veces mayor lo elevaron a 30.5 dB.
- **Nivel 3:** ¿Cuándo aun así eliges esto sobre un modelo de difusión? Esperado: cuando un solo modelo debe comprender y generar en imagen, video y texto con una sola pérdida, y el presupuesto de latencia permite minutos por imagen o un pipeline por lotes.

## Respuestas incorrectas

- "Una imagen son unos cientos de tokens, como una entrada de VLM." Esos son tokens del codificador proyectados para comprensión; la generación necesita códigos discretos a la densidad del tokenizador, 4096 para este tamaño de imagen.
- "La difusión es más lenta porque itera." La difusión da unos pocos pases sobre todos los píxeles a la vez; la generación next-token da un pase por código, miles por imagen.
- "Un codebook más grande hace la generación más rápida." Eleva la calidad de reconstrucción; el número de pases lo fija la cantidad de códigos, no el tamaño del codebook.

## Enseñado en

La [lección de Emu3](../../../phases/12-multimodal-ai/12-emu3-next-token-for-generation/) cuenta los códigos de imagen y video y da el costo de decode, y la [lección de Show-o](../../../phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/) compara los conteos de pases de los tres esquemas de decoding.