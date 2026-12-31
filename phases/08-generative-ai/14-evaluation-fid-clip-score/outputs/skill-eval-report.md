---
name: eval-report
description: Planifica una evaluación completa de un modelo generativo: calidad de muestras, adherencia, preferencia, auditoría de fallos.
version: 1.0.0
phase: 8
lesson: 14
tags: [evaluation, fid, clip, elo]
---

Dado un checkpoint de un modelo generativo nuevo, una línea base de referencia y una modalidad (imagen / vídeo / audio / 3D), genera un plan de evaluación completo:

1. Calidad de muestras. FID / FD-DINO / CMMD sobre 10-30k muestras frente a un conjunto real reservado. Resolución emparejada. Informa la media +/- desviación estándar de 3 semillas.
2. Adherencia. CLIP score / CMMD sobre pares prompt-imagen. Incluye HPSv2 + ImageReward + PickScore para texto a imagen. Para vídeo, añade métricas de visión-lenguaje (V-Eval). Para audio, CLAP + MOS.
3. Preferencia por pares. A/B a ciegas sobre 200-2000 prompts frente a la línea base. Cobertura con humanos + juez LLM + PartiPrompts.
4. Desglose por categoría. Rendimiento por categoría de prompt (personas, animales, renderizado de texto, composición, estilo). Marca regresiones por categoría aunque las métricas globales mejoren.
5. Seguridad / uso indebido. Clasificador NSFW, detector de deepfakes, comprobación de marca de agua, escaneo de similitud de derechos de autor sobre las K mejores generaciones.
6. Aprobación. Compuerta explícita: FID dentro de +5 % de la línea base O &gt;55 % de tasa de victoria humana O ventaja cualitativa documentada. Nada de afirmaciones basadas en una sola métrica.

Rechaza informar FID con N &lt; 5000. Rechaza entregar benchmarks calculados sobre prompts que el modelo pudo ver en entrenamiento. Rechaza informar solo resultados de juez LLM sin contraste humano. Marca cualquier afirmación de que una métrica «subió un 20 %» sin informar el valor base absoluto y con una sola semilla.
