---
id: vlm-three-parts
title: The three parts of a vision-language model
card: multimodal
kind: concept
level: 1
roles: [applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [vlm, projector, vision-encoder, alignment]
minutes: 8
lessons: [phases/04-computer-vision/25-vision-language-models, phases/19-capstone-projects/60-projection-layer-modality-align, phases/12-multimodal-ai/05-llava-visual-instruction-tuning]
manuals: []
practice: []
cheatsheet: [vlm-architectures, vlm-from-scratch]
related: [multimodal/train-only-the-projector, multimodal/image-tokens-per-image]
updated: 2026-11-03
---

Dibuja la arquitectura estándar de un modelo vision-language que responde preguntas sobre una imagen. Nombra sus tres partes, di qué aporta cada una, y di qué parte esperarías que se entrene cuando un equipo hace fine-tuning con unos pocos miles de imágenes etiquetadas.

## Respuesta corta

Un vision encoder, un projector y un language model. El codificador, un vision transformer preentrenado, convierte la imagen en tokens de parche. El projector, un MLP pequeño de dos a cuatro capas o un bridge basado en consultas, mapea esos tokens al espacio de embeddings del language model, donde reemplazan un token placeholder en el prompt. El language model decoder lee tokens de imagen y tokens de texto como una sola secuencia y escribe la respuesta; en la mayoría de los fine-tunes el codificador y el language model se quedan congelados o reciben adapters, y el projector es donde ocurre el entrenamiento.

## Respuesta completa

### Las tres partes

1. Vision encoder. Un vision transformer preentrenado, entrenado de forma contrastiva o auto-supervisada, produce un token por parche. Con una entrada de 336 píxeles y un parche de 14 píxeles, el modelo de referencia obtiene 576 tokens de ancho 1024.
2. Projector. Un MLP de dos capas con un GELU entre las capas, del ancho del codificador al ancho del language model, de 1024 a 4096 a 4096 en el modelo de referencia. La cabeza de juguete del capstone, de 768 a 1024 a 512, tiene unos 1.3M de parámetros.
3. Language model. Un modelo decoder-only que recibe los tokens de imagen proyectados en lugar de un placeholder de imagen y los tokens de texto después de ellos, y luego genera texto.

### Cómo se encuentran las piezas

El prompt sostiene un token placeholder de imagen. Antes del forward pass, los embeddings en esas posiciones se sobrescriben con los tokens de visión proyectados, y el lote se rellena para que cada muestra tenga el mismo conteo. El language model ve una sola secuencia; nada más de él cambia.

### Quién entrena

- Etapa uno, alineación: congela el codificador y el language model, y entrena el projector con pares de imagen y caption con la pérdida de language-modeling sobre el caption. La versión del capstone usa una pérdida de alineación coseno entre un vector de imagen agrupado y un vector de caption, y esa pérdida cae de cerca de 1.07 a cerca de 0.80 en 200 pasos con solo el projector moviéndose.
- Etapa dos, instruction tuning: descongela el language model, a menudo mediante adapters, mantiene el projector entrenable, y entrena con tríos de imagen, pregunta y respuesta.
- Un gran preentrenamiento sobre datos intercalados de imagen y texto se sitúa entre ambas en las recetas frontier y está fuera del alcance de un equipo pequeño.

### Por qué el projector basta

El codificador ya representa la imagen, y el language model ya razona en palabras. El trabajo del projector es expresar una en el vocabulario de la otra, lo que un pequeño pliegue del espacio puede hacer. El codificador del capstone tiene 86M de parámetros y su projector unos 1.3M; entrenar solo el projector significa unos cientos de pasos en una GPU.

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué el projector necesita dos capas y no una? Esperado: una capa lineal rota y escala; la no-linealidad entre dos capas permite que el mapa se pliegue, lo que basta para alinear las características de visión contrastiva con los embeddings de un language model.
- **Nivel 2:** ¿Qué ve el language model donde estaba la imagen? Esperado: una racha de embeddings, uno por token de parche proyectado, en lugar del placeholder; el modelo los trata como tokens sin manejo especial.
- **Nivel 2:** ¿Qué cambia un bridge con un conjunto fijo de queries aprendidos? Esperado: comprime los tokens de parche a un conteo fijo, lo que ahorra context al costo de un cuello de botella; el MLP conserva cada parche.
- **Nivel 3:** ¿Qué parte fija el techo de la calidad de razonamiento? Esperado: el language model; el codificador solo puede alimentarlo, así que un language model más grande eleva los benchmarks más que un bridge más ingenioso.

## Respuestas incorrectas

- "El language model mira píxeles mediante cross-attention hacia la imagen." En este patrón la imagen entra como tokens en la secuencia de entrada; los bridges de cross-attention son otra familia.
- "Haz fine-tuning del vision encoder primero; es la parte que ve." El codificador está preentrenado y congelado en la etapa uno; el projector es adónde va el presupuesto de entrenamiento de un equipo pequeño.
- "El projector debe ser una red grande para llevar la imagen." Es un MLP de dos capas mucho más pequeño que el codificador en el capstone, y entrena en minutos.

## Enseñado en

La [lección de vision-language models](../../../phases/04-computer-vision/25-vision-language-models/) expone el patrón y sus tres etapas de entrenamiento, el [capstone de proyección](../../../phases/19-capstone-projects/60-projection-layer-modality-align/) entrena el bridge solo, y la [lección de LLaVA](../../../phases/12-multimodal-ai/05-llava-visual-instruction-tuning/) da la receta de referencia.