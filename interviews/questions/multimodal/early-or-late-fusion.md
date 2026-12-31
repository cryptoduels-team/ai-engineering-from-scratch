---
id: early-or-late-fusion
title: Adapter tokens or one shared vocabulary for images
card: multimodal
kind: tradeoff
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, ml-breadth]
tags: [early-fusion, late-fusion, vq-vae, image-generation]
minutes: 12
lessons: [phases/12-multimodal-ai/11-chameleon-early-fusion-tokens, phases/19-capstone-projects/61-cross-attention-fusion, phases/12-multimodal-ai/12-emu3-next-token-for-generation]
manuals: []
practice: []
cheatsheet: [unified-multimodal, vlm-architectures]
related: [multimodal/vlm-three-parts]
updated: 2026-11-03
---

Un producto necesita un modelo que lea screenshots y responda preguntas hoy, y que quizá necesite dibujar diagramas después. Dos diseños están sobre la mesa: un modelo adapter, donde un vision encoder alimenta tokens proyectados a un decoder solo de texto, y un modelo que convierte imágenes en códigos discretos en el mismo vocabulario que el texto y entrena una pérdida de next-token sobre secuencias intercaladas. Compáralos y elige para este producto.

## Respuesta corta

El diseño adapter es late fusion: las imágenes entran como tokens continuos proyectados o a través de cross-attention, el decodificador reutiliza todo su preentrenamiento de texto, y la salida es solo texto. El diseño de vocabulario compartido es early fusion: un cuantizador mapea una imagen a códigos discretos, el transformer entrena una pérdida sobre códigos de texto e imagen, y puede emitir códigos de imagen, así que genera imágenes. Para un producto que debe leer screenshots ahora, elige el adapter: reutiliza más compute preentrenado, no tiene techo de cuantización para comprensión, y es más barato de servir; añade el modelo early-fusion solo cuando dibujar se vuelva un requisito real, porque su calidad de imagen está limitada por el cuantizador y cada imagen generada cuesta un pase del decodificador sobre mil códigos o más.

## Respuesta completa

### Dos caminos hacia el modelo

| | Late fusion, adapter | Early fusion, vocabulario compartido |
|---|---|---|
| Entrada de imagen | features del codificador proyectadas al espacio de embeddings, o leídas por cross-attention | códigos discretos de un cuantizador aprendido, buscados como tokens de texto |
| Pérdida | pérdida de language-modeling sobre texto | una sola pérdida next-token sobre códigos de texto e imagen juntos |
| Salida | solo texto | texto e imágenes, intercaladas como elija el modelo |
| Reutilización del LLM preentrenado | completa | el modelo entrena sobre el flujo mixto desde el inicio |
| Techo para comprensión | el codificador | la reconstrucción del cuantizador |
| Costo de servir por respuesta | un paso de decodificador por token de texto generado | un paso de decodificador por token de texto generado, más 1024 pasos secuenciales de decoding por imagen generada, uno por código, y luego un pase del decodificador para los píxeles |

### Lo que compra el early fusion

Una secuencia, una pérdida, y salida de modalidades mixtas. El cuantizador del modelo de referencia mapea una imagen de 512 por 512 a 1024 códigos de un codebook de 8192, dentro de un único vocabulario de 65,536 entradas que también contiene los tokens de texto y los separadores. Cuando el modelo emite el separador de inicio de imagen, los siguientes 1024 códigos van al decodificador para producir píxeles.

### Lo que cuesta

- Un techo de calidad. El cuantizador es con pérdida; con ese codebook y esa cantidad de códigos la reconstrucción alcanza un pico de 26 a 28 dB, por debajo de los 32 y más de la difusión latente continua. Un cuantizador mejor eleva el techo, pero el techo es el cuantizador.
- Estabilidad del entrenamiento. El entrenamiento early-fusion a escala divergía sin normalización de las consultas y keys de la atención, dropout después de cada residual, y una normalización adicional en el último bloque.
- Compute. Cada imagen generada es un pase del decodificador sobre sus códigos.

### Lo que compra el late fusion

Se atornilla a cualquier decoder preentrenado, mantiene limpio el flujo de texto para que la capacidad de texto sobreviva, y computa la imagen una sola vez; con cross-attention las claves y values de la imagen se almacenan en caché entre pasos de decoding. No puede emitir imágenes.

### La elección

Leer screenshots es comprensión, y el adapter es hoy la herramienta más simple y fuerte para eso. Cuando llegue dibujar, mide si un modelo de generación separado detrás de un tool call cubre la necesidad antes de mover todo el stack a early fusion.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el modelo adapter no puede generar una imagen? Esperado: su cabeza de salida cubre solo el vocabulario de texto; las imágenes entran como embeddings y nunca existen como tokens que pueda predecir.
- **Nivel 2:** ¿De qué está hecho el vocabulario compartido? Esperado: tokens de texto, códigos de imagen y separadores de modalidad en un espacio de ids, de modo que una tabla de embeddings y una proyección de salida los cubran todos.
- **Nivel 3:** ¿De dónde viene el techo de calidad del modelo early-fusion, y qué lo mueve? Esperado: de la reconstrucción del cuantizador; un codebook más grande y más códigos por imagen lo elevan, como mostró la siguiente generación de tokenizers.
- **Nivel 3:** Un híbrido mantiene las imágenes continuas y entrena una pérdida de difusión sobre parches junto a la pérdida de texto. ¿Qué troca? Esperado: sin cuantizador y mayor fidelidad de imagen, a cambio de dos pérdidas en escalas distintas que balancear y un bucle de muestreo de difusión en tiempo de generación.

## Respuestas incorrectas

- "El early fusion es el futuro, así que empieza por ahí." Para comprensión sola reutiliza menos compute preentrenado y limita la calidad al cuantizador; el adapter es la opción más simple y fuerte hasta que la generación sea requerida.
- "El adapter puede dibujar si le añades una cabeza de decoder." Sus imágenes nunca existen como tokens previsibles; dibujar requiere o códigos de imagen en el vocabulario o un modelo de generación separado.
- "El cuantizador es un detalle; el transformer hace el trabajo." En la familia early-fusion el cuantizador fija el techo de cada imagen que produce el modelo.

## Enseñado en

La [lección de Chameleon](../../../phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/) expone la tesis del early-fusion y sus costos, el [capstone de fusión por cross-attention](../../../phases/19-capstone-projects/61-cross-attention-fusion/) construye la ruta late-fusion, y la [lección de Emu3](../../../phases/12-multimodal-ai/12-emu3-next-token-for-generation/) muestra lo que cambia un cuantizador mejor.