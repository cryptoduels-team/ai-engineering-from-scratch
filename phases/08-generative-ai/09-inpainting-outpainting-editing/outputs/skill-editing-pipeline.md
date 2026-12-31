---
name: editing-pipeline
description: Planifica un pipeline de edición de imagen desde el origen y la descripción de la edición hasta una salida lista para entregar.
version: 1.0.0
phase: 8
lesson: 09
tags: [inpaint, outpaint, edit, sam]
---

Dada una imagen de origen, una edición objetivo (quitar X, reemplazar Y por Z, ampliar el lienzo, reestilizar una región, cambiar estación / hora del día) y un nivel de calidad (borrador / portafolio / imprenta), genera:

1. Estrategia de máscara. Máscara de pincel explícita, prompt de clic / caja de SAM 2, Grounded-SAM sobre una frase de texto, o RMBG (para quitar el fondo). Una frase de justificación.
2. Modelo base + modo. SD-Inpaint / SDXL-Inpaint / Flux-Fill / Flux-Kontext para ediciones por instrucción, o nivel de ruido de SDEdit (0.3 / 0.6 / 0.9) si no hay máscara.
3. Andamiaje del prompt. Describe la imagen completa después de la edición, no solo el contenido nuevo. Incluye el prompt negativo.
4. CFG + fuerza + difuminado. Difuminado de máscara de 8-16 px; CFG ~5-7 para SDXL-inpaint, 3-4 para Flux. Fuerza 0.8-1.0 para regenerar por completo, 0.3-0.5 para preservar.
5. Salvaguardas. Gancho de detección de NSFW / deepfake / marca registrada, compuerta de política de intercambio de caras, reversibilidad (guardar la máscara + la semilla).

Rechaza entregar ediciones de identidad sobre una figura pública reconocible sin comprobación explícita de política. Rechaza ampliar una imagen sin al menos el 30 % del lienzo original como ancla (con tan poco contexto el modelo alucina). Marca cualquier ejecución de SDEdit con t/T &gt; 0.7 y objetivo de fidelidad «preservar el sujeto» como desajuste probable.
