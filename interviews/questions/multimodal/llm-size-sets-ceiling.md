---
id: llm-size-sets-ceiling
title: Which knob moves a multimodal reasoning score
card: multimodal
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth, design-review]
tags: [vlm-recipes, ablation, llm-size, encoder]
minutes: 10
lessons: [phases/12-multimodal-ai/07-open-weight-vlm-recipes, phases/04-computer-vision/25-vision-language-models]
manuals: []
practice: []
cheatsheet: [vlm-model-families, vlm-architectures]
related: [multimodal/qformer-or-mlp]
updated: 2026-11-03
---

Tu modelo vision-language de 7B queda varios puntos por detrás de un competidor en un benchmark de razonamiento multimodal. El plan del equipo es un nuevo diseño de connector. Argumenta a favor o en contra, usando lo que la literatura de ablación dice sobre de dónde viene la puntuación.

## Respuesta corta

En contra. A través de los estudios controlados, cambiar el connector movió un benchmark de razonamiento menos de un punto a un conteo de tokens fijo, mientras que cambiar el codificador lo movió en tres o más, y duplicar el language model de 7B a 13B añadió dos a cuatro puntos. El techo de razonamiento de un modelo así es el techo de razonamiento de texto de su language model; el lado visual solo puede alimentarlo. Gasta el esfuerzo en el tamaño del language model, el codificador, el conteo de tokens y los datos antes que en el connector.

## Respuesta completa

### La descomposición

El único estudio que mantuvo todos los ejes fijos salvo uno encontró que el conteo de tokens visuales por imagen explicaba cerca del 60 por ciento de la varianza en las puntuaciones, el codificador cerca del 20 por ciento, el connector cerca del 5 por ciento, y todo lo demás cerca del 15 por ciento.

### El modelo de lenguaje fija el límite

Ir de un language model de 7B a uno de 13B añadía de forma confiable 2 a 4 puntos en el benchmark insignia de razonamiento a través de los papers de la lección, y a 70B la mayoría de los benchmarks saturan. La razón es estructural: el codificador produce features y el connector las traduce, pero el razonamiento ocurre en el language model. Un modelo de 7B no puede suplantar a uno de 70B con un connector más ingenioso.

### El codificador es la segunda palanca

Cambiar el codificador contrastivo común por uno más fuerte añadió 3 o más puntos al benchmark de razonamiento en un estudio, y los encoders auto-supervisados lideraban un benchmark centrado en visión por unos 5 a 7 puntos sobre el contrastivo común. El valor predeterminado de 2026 empareja un encoder contrastivo fuerte con uno auto-supervisado para features densas cuando el grounding importa.

### El connector es un empate

A un conteo de tokens fijo, un MLP, un query bridge y un resampler cayeron dentro de aproximadamente 1 punto entre sí en varios estudios independientes. El connector es una cuestión de costo sobre tokens, no de calidad.

### Qué hacer en cambio

1. Revisa el conteo de tokens por imagen; más tokens visuales hasta el punto óptimo ayuda más que cualquier connector.
2. Revisa el codificador y el schedule de resolución.
3. Revisa los datos: los captions densos escritos por humanos superan a los captions sintéticos destilados al mismo conteo de tokens.
4. Si la brecha está en razonamiento, el arreglo honesto es un language model más grande, y la cuestión de presupuesto sigue.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué ayuda un language model más grande a una tarea visual? Esperado: el benchmark pide razonar sobre lo que el codificador vio, y el razonamiento ocurre en el language model; el lado visual fija lo que sabe, no qué tan bien piensa.
- **Nivel 2:** ¿Cuándo un cambio de connector seguiría siendo la jugada correcta? Esperado: cuando el presupuesto de tokens aprieta, porque entonces el connector decide cuántos tokens puedes pagar, que es el eje que más importa.
- **Nivel 3:** ¿Qué benchmarks se mueven con el codificador y cuáles no? Esperado: los benchmarks centrados en visión, conteo y grounding, se mueven con un encoder auto-supervisado, en unos 5 a 7 puntos en un estudio; el benchmark de razonamiento también se mueve, en 3 o más puntos con un encoder contrastivo más fuerte, así que el codificador importa para ambos tipos.
- **Nivel 3:** Diseña la ablación más pequeña que resuelve esto para tu modelo. Esperado: mantén fijos los datos, el codificador, el conteo de tokens, el schedule de resolución y el schedule de entrenamiento, cambia el tamaño del language model en una ejecución y el connector en otro, y compara ambos con la referencia en el mismo eval.

## Respuestas incorrectas

- "El connector es donde se encuentran las modalidades, así que debe importar más." Su participación medida es de cerca del 5 por ciento de la varianza; el conteo de tokens y el codificador dominan.
- "Un connector mejor permite que un language model pequeño razone como uno grande." El techo de razonamiento es del language model; ningún bridge añade razonamiento que el language model no tenga.
- "Más tokens visuales siempre ayudan." Ayudan hasta el punto óptimo y luego dan retornos decrecientes a un costo de compute creciente; la ganancia está en el conteo de tokens, no en la arquitectura que los emite.

## Enseñado en

La [lección de recetas open-weight](../../../phases/12-multimodal-ai/07-open-weight-vlm-recipes/) descompone la varianza a través de los cinco ejes de diseño, y la [lección de vision-language models](../../../phases/04-computer-vision/25-vision-language-models/) expone el patrón al que pertenecen los ejes.