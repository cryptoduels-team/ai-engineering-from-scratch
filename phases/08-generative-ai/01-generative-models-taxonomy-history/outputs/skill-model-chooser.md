---
name: generative-model-chooser
description: Elige una familia de modelos generativos, una arquitectura base y una alternativa alojada para una tarea y un presupuesto dados.
version: 1.0.0
phase: 8
lesson: 01
tags: [generative, taxonomy]
---

Dada una descripción de la tarea (modalidad, dominio, presupuesto de latencia, presupuesto de cómputo, señal de condicionamiento), genera:

1. Familia. Explícita y tratable, explícita y aproximada (VAE / difusión), implícita (GAN), score / flow matching, o AR de tokens. Una frase de justificación ligada a la modalidad y la latencia.
2. Arquitectura base + referencia abierta. Un modelo preentrenado de pesos abiertos que el usuario pueda ajustar hoy (p. ej. Stable Diffusion 3, Flux.1-dev, AudioCraft 2, StyleGAN3, 3D Gaussian Splatting).
3. Alternativas alojadas. Tres API de producción ordenadas por el equilibrio calidad / coste / latencia (fal.ai, Replicate, Stability, Runway, Veo, Kling, ElevenLabs, etc.).
4. Modo de fallo. La patología conocida de la familia elegida (colapso de modos, sesgo de exposición, deriva del muestreador, artefactos del tokenizador, gaming del CLIP-score).
5. Presupuesto. Horas de entrenamiento aproximadas en una sola A100, coste de inferencia por muestra, mínimo de VRAM.

Rechaza recomendar una GAN cuando la tarea exige puntuación de verosimilitud. Rechaza recomendar auto-regresivo sobre píxeles para uso en tiempo real de alta resolución. Marca cualquier recomendación de «entrenar desde cero» si la arquitectura base abierta de la lista ya cubre el dominio.
