---
id: train-only-the-projector
title: Why the first VLM stage trains only the bridge
card: multimodal
kind: concept
level: 1
roles: [applied-ai-engineer]
rounds: [screen, ml-depth]
tags: [projector, frozen-backbone, alignment, vlm]
minutes: 8
lessons: [phases/19-capstone-projects/60-projection-layer-modality-align, phases/12-multimodal-ai/05-llava-visual-instruction-tuning, phases/12-multimodal-ai/03-blip2-qformer-bridge]
manuals: []
practice: []
cheatsheet: [vlm-from-scratch, vlm-architectures]
related: [multimodal/vlm-three-parts]
updated: 2026-11-03
---

En la primera etapa de entrenamiento de la mayoría de los modelos vision-language abiertos, tanto el vision encoder como el decodificador están congelados, y solo el pequeño projector aprende. Un ingeniero junior pregunta por qué alguien entrenaría primero la pieza más pequeña en vez de las piezas que importan. Respóndele.

## Respuesta corta

Las dos piezas grandes ya funcionan: el codificador representa imágenes, y el language model escribe texto. Lo que falta es una traducción entre sus dos espacios vectoriales, y esa traducción es pequeña. Entrenar solo el bridge cuesta unos cientos de pasos en una GPU, no puede dañar ninguna de las dos piezas preentrenadas, y le da al language model entradas que puede leer antes de que nadie lo descongele. Descongelar el language model viene en la segunda etapa, una vez que el bridge produce tokens que parecen lenguaje.

## Respuesta completa

### Qué es el projector

Un MLP de dos capas: lineal, GELU, lineal. La cabeza del capstone mapea de 768 a 1024 a 512 y sostiene unos 1.3M de parámetros junto a un codificador de 86M. La cabeza de la receta abierta de referencia mapea de 1024 a 4096 a 4096, unos 22M de parámetros junto a un codificador de 303M y un language model de 7B.

### Por qué las piezas grandes congeladas son el punto

- Estabilidad. Los gradientes de unos pocos miles de pares ruidosos sobrescribirían features que el codificador aprendió de cientos de millones de imágenes.
- Costo. La etapa de alineación de la receta de referencia entrena con 558k pares de captions en unas pocas horas con un lote de 128. La versión del capstone lleva su pérdida de cerca de 1.07 a cerca de 0.80 en 200 pasos.
- Una señal limpia. Con las dos piezas grandes fijas, la pérdida se mueve solo a través del bridge, así que puedes leer si los dos espacios se alinean.
- Intercambiables. Cambia el language model y reentrena el bridge; el codificador se queda.

### Qué es la pérdida

La receta de referencia usa la pérdida de language-modeling sobre el caption, condicionada en los tokens de imagen proyectados. El capstone usa una pérdida de alineación coseno por par, uno menos el coseno entre un vector de imagen agrupado y un embedding de caption con mean-pooling, para que la dinámica permanezca visible; una versión contrastiva por lote es la siguiente lección.

### Qué viene después

La etapa dos descongela el language model, completo o mediante adapters, mantiene el bridge entrenable, y entrena con datos de instrucciones. Un bridge que nunca se alineó primero le da ruido al language model al inicio de esa etapa.

### El otro tipo de bridge

Un bridge basado en consultas con un conjunto fijo de vectores aprendidos comprime la imagen a un conteo de tokens fijo. Es más grande, 188M de parámetros en el original, y aún entrena con los backbones congelados; el principio es el mismo.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué significa un parámetro congelado en código? Esperado: `requires_grad=False`, así que el optimizer nunca lo ve, y ninguna memoria se asigna a su gradiente o a su estado de optimizer.
- **Nivel 2:** ¿Por qué agrupar los tokens de imagen antes de la pérdida coseno en el capstone? Esperado: el lado del caption es un vector, así que el lado de imagen también necesita un vector; el primer token o la media sobre todos los tokens son las elecciones usuales.
- **Nivel 2:** Una sola capa lineal sería aún más pequeña. ¿Por qué dos? Esperado: un mapa lineal simple puede rotar y reescalar pero no doblar; el GELU entre dos capas da el único pliegue no lineal que alinea las características de visión contrastiva con los embeddings de lenguaje.
- **Nivel 3:** ¿Qué se rompe si te saltas la etapa de alineación y empiezas con instruction tuning con todo descongelado? Esperado: el language model recibe entradas sin alinear, y sus gradientes sobre un set pequeño dañan su capacidad de texto; las dos etapas existen para darle primero entradas legibles.

## Respuestas incorrectas

- "Entrena el encoder; es la pieza que ve." Ya ve, y un dataset pequeño no puede enseñarle más de lo que pierde sobrescribiendo features; la pieza que falta es la traducción.
- "El projector es demasiado pequeño para llevar una imagen." No lleva la imagen; mapea tokens que ya codifican la imagen al espacio que lee el language model.
- "Congelar es solo un truco de memoria." La memoria es una ganancia; las mayores son la estabilidad, una señal de entrenamiento limpia, y la capacidad de cambiar el language model.

## Enseñado en

El [capstone de proyección](../../../phases/19-capstone-projects/60-projection-layer-modality-align/) entrena el bridge solo con una pérdida coseno, la [lección de LLaVA](../../../phases/12-multimodal-ai/05-llava-visual-instruction-tuning/) da la receta de dos etapas y sus conteos de parámetros, y la [lección de BLIP-2](../../../phases/12-multimodal-ai/03-blip2-qformer-bridge/) explica la economía del backbone congelado.