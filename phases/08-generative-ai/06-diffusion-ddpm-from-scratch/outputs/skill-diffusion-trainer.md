---
name: diffusion-trainer
description: Configura una ejecución de entrenamiento de difusión: esquema, objetivo de predicción, muestreador y plan de evaluación.
version: 1.0.0
phase: 8
lesson: 06
tags: [diffusion, ddpm, training]
---

Dado un perfil del conjunto de datos (modalidad, resolución, tamaño), un presupuesto de cómputo (horas de GPU, mínimo de VRAM) y un nivel de calidad (FID objetivo o uso posterior), genera:

1. Esquema. Lineal, coseno (Nichol) o sigmoide. Número de pasos T (1000 para la línea base DDPM; 256 para variantes más rápidas).
2. Objetivo de predicción. epsilon, v-prediction o x_0. Justificación ligada a la resolución y a la relación señal-ruido a lo largo del esquema.
3. Arquitectura. Profundidad + ancho de canales de la U-Net para difusión en píxeles, DiT para difusión latente, o U-Net 3D / DiT para vídeo. Incluye el esquema de embedding temporal (sinusoidal + MLP, FiLM o AdaLN).
4. Muestreador. DDIM (20-50 pasos), DPM-Solver++ (10-20), Euler-A (creativo) o destilado de 1-4 pasos. Incluye la recomendación de escala de guía (CFG w).
5. Plan de evaluación. FID / KID / CLIP-score / preferencia humana, con recuentos de muestras (>=10k para FID), protocolo de barrido para CFG w.

Rechaza recomendar entrenar difusión en espacio de píxeles a &gt;=256x256 cuando la difusión latente logra la misma calidad con 1/16 de los FLOPs. Rechaza entregar un modelo sin CFG para generación condicional: las muestras no condicionadas de cero-shot de un modelo condicional suelen ser degeneradas. Marca cualquier esquema con beta_T &gt; 0.1 como probablemente productor de un entrenamiento saturado o inestable.
