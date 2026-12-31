---
name: classifier-designer
description: Elige arquitectura, aumentación de datos, estrategia de equilibrio de clases y métrica de evaluación para una tarea de clasificación de audio.
version: 1.0.0
phase: 6
lesson: 03
tags: [audio, classification, beats, ast]
---

Dada una tarea de clasificación de audio (dominio, número de etiquetas, densidad de etiquetas por clip, volumen de datos, destino de despliegue), devuelve:

1. Arquitectura. k-NN-MFCC / CNN 2D / AST / BEATs / encoder de Whisper. Motivo en una frase.
2. Aumentaciones. Parámetros de SpecAugment (número de máscaras de tiempo y de frecuencia), α de mixup, nivel de mezcla de ruido de fondo.
3. Equilibrio de clases. Muestreador balanceado, pérdida focal o pesos de clase. Anclar la elección a la proporción entre la cola y la cabeza.
4. Pérdida y métrica. CE / BCE / focal; métrica principal (top-1 / mAP / macro-F1) y secundaria.
5. Particiones y plan de evaluación. k-fold estratificado, separación por hablante si es voz, partición temporal si son datos en streaming.

No aceptes ninguna tarea multietiqueta evaluada solo con exactitud top-1; exige mAP. No evalúes una tarea condicionada por hablante sin particiones disjuntas por hablante. Marca cualquier arquitectura entrenada desde cero con menos de 10 000 clips etiquetados: empieza con un backbone preentrenado con SSL.
