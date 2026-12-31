---
id: show-o-parallel-decoding
title: Three ways to generate an image from one transformer
card: multimodal
kind: tradeoff
level: 3
roles: [applied-ai-engineer, inference-engineer]
rounds: [system-design, ml-depth]
tags: [masked-diffusion, parallel-decoding, inpainting, unified-models]
minutes: 12
lessons: [phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified, phases/12-multimodal-ai/12-emu3-next-token-for-generation, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion]
manuals: []
practice: []
cheatsheet: [unified-multimodal, image-generation-compared]
related: [multimodal/emu3-generation-cost, multimodal/vq-tokenizer-ceiling]
updated: 2026-11-03
---

Tu equipo necesita un modelo abierto para responder preguntas sobre imágenes, generación texto-a-imagen e inpainting, con una latencia de generación usable. Un candidato genera imágenes un código a la vez; otro denoisea parches continuos; un tercero se queda con códigos discretos y los llena en paralelo en unos pocos pases. Compara los tres en pases, complejidad de entrenamiento y lo que viene gratis.

## Respuesta corta

La generación next-token sobre códigos necesita un pase por código, de 1024 a 4096 pases por imagen, con una sola pérdida simple. La difusión continua en un transformer compartido necesita unos 20 pases, pero entrena dos pérdidas en escalas distintas. El decoding discreto enmascarado mantiene códigos y una sola pérdida de cross-entropy, predice todas las posiciones enmascaradas a la vez y confirma las más confiables en cada pase, así que una imagen toma unos 16 pases; el inpainting es gratis, porque el objetivo de entrenamiento es llenar códigos enmascarados a partir del resto. Para un producto que quiere las tres tareas en un modelo abierto con una latencia usable, el diseño discreto enmascarado es el que calza, y el diseño continuo es la elección cuando la fidelidad es primordial.

## Respuesta completa

### Cómo funciona el decoding discreto enmascarado

El entrenamiento muestrea una razón de enmascarado uniformemente, enmascara esa proporción de los códigos de una imagen, y entrena el transformer a recuperarlos. Eso generaliza la predicción next-token: para texto solo se enmascara la última posición, para una imagen un subconjunto aleatorio. En inferencia, empieza desde una grilla totalmente enmascarada, predice cada posición enmascarada en paralelo, conserva las predicciones más confiables, vuelve a enmascarar el resto, y repite según un schedule. Un schedule coseno, la razón de máscara como el coseno de pi por el paso dividido entre el doble de los pasos totales, concentra el trabajo en las razones de medio rango donde las predicciones son más informativas.

### La máscara de atención

Los tokens de texto son causales. Los códigos de imagen atienden a todos los demás códigos de la misma imagen, así que una posición enmascarada puede ver todas sus vecinas. El texto atiende a imágenes previas, y los códigos de imagen atienden a texto previo.

### La comparación

| Diseño | Pases por imagen | Pérdidas | Extras gratis |
|---|---|---|---|
| Next-token sobre códigos | uno por código, 1024 a 4096 | una cross-entropy | video con un tokenizador 3D; un stack para todo |
| Difusión continua en el transformer | unos 20 | cross-entropy más una pérdida de difusión sobre parches | la fidelidad más alta, sin cuantizador |
| Decoding discreto enmascarado | unos 16 | una cross-entropy sobre posiciones enmascaradas | inpainting; un checkpoint para responder, escribir y generar |

Por pase, el diseño enmascarado es más barato que la difusión continua, porque emite logits discretos en vez de una regresión continua en cada parche.

### Lo que paga el diseño enmascarado

Mantiene el techo del tokenizador de todo diseño discreto: la imagen no puede ser mejor que la reconstrucción del cuantizador. Desenmascarar todo en un pase falla, porque los códigos se predicen de forma independiente y el resultado es incoherente; el schedule existe para que los códigos confirmados condicionen al resto.

### Inpainting gratis

Enmascara los códigos de una región, alimenta el resto más un prompt de texto, y predice los enmascarados. Sin objetivo nuevo y sin cabeza nueva: la tarea de entrenamiento era exactamente esta.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el modelo no puede desenmascarar todo en un pase? Esperado: cada posición enmascarada se predice desde una marginal que ignora a las demás, así que los códigos muestreados no coinciden; confirmar primero los confiables da condicionamiento al resto.
- **Nivel 3:** ¿Por qué un schedule coseno gana a uno lineal? Esperado: gasta más pasos en las razones de medio rango donde cada predicción es más informativa, mientras que un schedule lineal se aplana antes.
- **Nivel 4:** ¿Dónde difiere el costo por paso entre el discreto enmascarado y la difusión continua? Esperado: ambos son pases completos del transformer, pero la cabeza discreta emite logits sobre el codebook mientras la cabeza continua regresa una velocidad para cada parche; el pase discreto es más barato por paso.
- **Nivel 4:** ¿Qué te haría renunciar a la simplicidad de un solo modelo por un especialista? Esperado: un requisito de fidelidad por encima del techo del tokenizador, o un presupuesto de latencia que ni dieciséis pases completos puedan cumplir, donde gana un generador continuo dedicado.

## Respuestas incorrectas

- "El decoding enmascarado es difusión, así que necesita un schedule de ruido." Es discreto: las posiciones se enmascaran, no se ruidifican, y el schedule fija cuántos códigos confirmar por pase.
- "La generación next-token es la más rápida porque cada pase es pequeño." Cada pase es un pase completo del transformer sobre la secuencia, y hay miles de ellos por imagen.
- "El inpainting necesita un modelo separado." El objetivo enmascarado es inpainting; enmascarar una región en inferencia es la tarea sobre la que entrenó el modelo.

## Enseñado en

La [lección de Show-o](../../../phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/) recorre el decoding enmascarado, el schedule y la lista de tareas, la [lección de Emu3](../../../phases/12-multimodal-ai/12-emu3-next-token-for-generation/) da el costo por código, y la [lección de Transfusion](../../../phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/) da la alternativa continua.