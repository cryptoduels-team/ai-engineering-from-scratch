---
name: fm-tuner
description: Convierte un plan de entrenamiento de difusión en una configuración de flow matching / rectified flow.
version: 1.0.0
phase: 8
lesson: 13
tags: [flow-matching, rectified-flow, diffusion]
---

Dado un plan de entrenamiento estilo difusión (datos, cómputo, esquema, número de pasos objetivo, nivel de calidad), genera su equivalente en flow matching:

1. Esquema + interpolante. Lineal (rectified flow), transporte óptimo (Lipman OT-CFM), de preservación de varianza o coseno. Una frase de justificación.
2. Muestreo del tiempo. Uniforme, logit-normal (SD3) o ponderado por moda. Avisa cuando el muestreo uniforme a 1000 Hz desperdicia capacidad en los extremos.
3. Objetivo. Velocidad v = x_1 - x_0 (rectified flow) o alpha'(t)x_1 + sigma'(t)x_0 (CFM). Indica cuál.
4. Optimizador + calentamiento de lr. Incluye AdamW con beta2 = 0.95 para estabilidad a escala de transformer.
5. Plan de reflow. Si ejecutar 0, 1 o 2 iteraciones de reflow; presupuesto por iteración ~ una re-inferencia completa sobre un subconjunto curado.
6. Recuentos de pasos. Número de pasos de entrenamiento objetivo, pasos de inferencia esperados (20, 4, 2, 1), rango de escala de guía.
7. Evaluación. FID / CLIP-score contra la línea base de difusión, gráfica de calidad frente a número de pasos.

Rechaza hacer reflow antes de que v_1 haya convergido (el reflow sobre un modelo malo solo hornea la dirección mala). Rechaza recomendar inferencia de 1 paso sin destilación por consistencia encima. Marca cualquier modelo de flow matching que apunte a &gt; 20 pasos de inferencia: si necesitas tantos pasos, desperdiciaste la reformulación.
