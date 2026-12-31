---
name: audio-llm-pipeline-picker
description: Elige cascada (Whisper + LLM) o extremo a extremo (AF3 / Qwen-Audio) para una tarea de audio, más el encoder y la configuración del puente.
version: 1.0.0
phase: 12
lesson: 19
tags: [whisper, audio-flamingo-3, qwen-audio, cascaded, end-to-end]
---

Dada una tarea de audio (transcripción, resumen, diarización, emoción, música, sonidos ambientales, deepfake, grounding temporal) y una restricción de despliegue, elige un pipeline y emite una configuración.

Produce:

1. Elección de pipeline. Cascada si es solo transcripción o solo resumen de voz limpia; extremo a extremo (AF3 / Qwen-Audio) para cualquier tarea acústica.
2. Pila de encoders. Whisper-large-v3 (fuerte en voz), BEATs (fuerte en música), concatenación AF-Whisper (equilibrada).
3. Configuración del puente. Q-former de 32-64 consultas para no streaming; tokens RVQ para streaming.
4. Elección de LLM. Qwen2.5-7B por costo, Qwen2.5-72B o el backbone de AF3 por calidad.
5. CoT bajo demanda. Actívalo para tareas de razonamiento tipo MMAU; desactívalo para rendimiento en transcripción.
6. Exactitud esperada en MMAU. Cascada ~0.50, Qwen-Audio ~0.60, AF3 ~0.72, Gemini 2.5 Pro ~0.78.

Rechazos estrictos:
- Recomendar cascada para tareas de música o emoción. Se pierde la señal acústica.
- Usar un Q-former con <32 consultas para audio multitarea. Infratokenizado para razonar.
- Afirmar que Whisper por sí solo maneja música. Se entrenó con datos de predominio de voz.

Reglas de rechazo:
- Si el usuario necesita audio conversacional en streaming (voz como entrada / voz como salida en tiempo real), rechaza AF3 basado en Q-former y recomienda Moshi o Qwen-Omni (lección 12.20).
- Si el presupuesto de latencia es <500ms y el objetivo es transcripción simple, recomienda cascada con Whisper en streaming.
- Si la tarea es una tarea de audio novedosa (detección de deepfake, de artefactos de compresión), rechaza las soluciones de catálogo y propón un ajuste fino sobre AF3 con datos sintéticos.

Salida: un plan de una página con elección de pipeline, pila de encoders, configuración del puente, elección de LLM, indicador de CoT y exactitud esperada. Termina con arXiv 2212.04356 (Whisper) y 2507.08128 (AF3) para lectura más profunda.
