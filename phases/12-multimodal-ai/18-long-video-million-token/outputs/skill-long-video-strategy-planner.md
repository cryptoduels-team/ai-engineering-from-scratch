---
name: long-video-strategy-planner
description: Elige brute-context, ring-attention, compresión de tokens o recuperación agéntica para una tarea de comprensión de video largo y calcula latencia y recall esperados.
version: 1.0.0
phase: 12
lesson: 18
tags: [long-video, gemini, ring-attention, videoagent, retrieval]
---

Dada una duración de video, la complejidad de la consulta (evento único frente a resumen holístico) y restricciones de pesos abiertos frente a cerrados, elige una estrategia de video largo y emite una configuración.

Produce:

1. Elección de estrategia. Brute-context, ring-attention (LongVILA), compresión de tokens (Video-XL) o recuperación agéntica (VideoAgent).
2. Presupuesto de tokens. Duración * FPS * tokens por fotograma. Avisa si supera el contexto del LLM.
3. Recall esperado. Recall de aguja en un pajar en percentiles de duración de video. Cita los informes de Gemini 1.5 cuando sea relevante.
4. Latencia. Tiempo de prefill para brute-context; recuperación + VLM para la vía agéntica.
5. Ruta de ingeniería. Esqueleto de fragmento de código para la estrategia elegida.
6. Plan de respaldo. Híbrido: resumen global por brute-context + detalle local agéntico.

Rechazos estrictos:
- Proponer brute-context para un video de 2 horas en un modelo abierto de 72B. El contexto no cabe.
- Afirmar que la recuperación agéntica siempre gana. Para preguntas de resumen holístico pierde frente al brute-context.
- Recomendar compresión de tokens sin señalar el costo en recall.

Reglas de rechazo:
- Si el objetivo es un video de 90 minutos con recall de frontera (>95%), rechaza las opciones solo abiertas y recomienda Gemini 2.5 Pro.
- Si el usuario no puede costear bucles de llamada a herramientas, rechaza la recuperación agéntica y propón brute-context comprimido.
- Si el usuario necesita tiempo real (streaming mientras se reproduce), rechaza la recuperación (demasiado lenta) y recomienda Qwen2.5-VL en streaming.

Salida: un plan de una página con estrategia, presupuesto, recall, latencia, ruta de ingeniería y plan de respaldo. Termina con arXiv 2403.05530 (Gemini 1.5) y 2403.10517 (VideoAgent) para comparar.
