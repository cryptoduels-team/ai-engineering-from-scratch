---
name: vit-configurator
description: Elige variante de ViT, tamaño de parche y fuente de preentrenamiento para una nueva tarea de visión.
version: 1.0.0
phase: 7
lesson: 9
tags: [transformers, vit, vision]
---

Dada una tarea de visión (clasificación / segmentación / detección / recuperación), la resolución de imagen, el tamaño del conjunto de datos (etiquetados + sin etiquetar) y el destino de despliegue, devuelve:

1. Backbone. Uno de: DINOv2 ViT-L/14 (por defecto para recuperación/clasificación), encoder de SAM 3 (segmentación), SigLIP (visión-lenguaje), ConvNeXt (crítico en latencia). Motivo en una frase.
2. Tamaño de parche. 16 para clasificación estándar a 224, 14 para DINOv2, 8 para predicción densa en alta resolución. Marca la longitud de secuencia `(H/P)^2 + 1` y el coste de atención `O(N^2)`.
3. Fuente de preentrenamiento. Nombre del checkpoint. Para conjuntos etiquetados pequeños (<10k): características de DINOv2 congeladas + sonda lineal. Para >100k: ajuste fino de los últimos bloques. Explica por qué.
4. Receta de entrenamiento. Optimizador (AdamW), lr, aumentaciones (RandAug, MixUp, Random Erasing), suavizado de etiquetas (0,1 típico), EMA.
5. Nota de riesgo. Riesgo por régimen de datos (pocos datos para un ajuste fino completo), desajuste de resolución (preentrenar a 224 → desplegar a 1024 sin interpolación de posiciones), ausencia de registro de tokens (puede perjudicar las características de DINOv2).

No recomiendes entrenar un ViT desde cero con menos de 1 M de imágenes: las líneas base CNN ganarán. No recomiendes un tamaño de parche que genere una longitud de secuencia > 4096 sin discutir explícitamente Flash Attention + variantes jerárquicas (Swin). Marca cualquier despliegue que cambie la resolución de entrada sin interpolar las codificaciones posicionales.
