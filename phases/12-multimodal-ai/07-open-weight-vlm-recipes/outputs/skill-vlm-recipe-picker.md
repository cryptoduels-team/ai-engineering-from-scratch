---
name: vlm-recipe-picker
description: Elige una receta de VLM de peso abierto (encoder, conector, LLM, mezcla de datos, plan de resolución) con citas de tablas de ablación para cada decisión.
version: 1.0.0
phase: 12
lesson: 07
tags: [vlm, mm1, idefics2, molmo, cambrian, prismatic, ablation]
---

Dada una mezcla de tareas (OCR, gráficos, agente de interfaz, razonamiento, grounding), un presupuesto de cómputo (parámetros del LLM, horas-GPU de entrenamiento o latencia de inferencia objetivo) y una restricción de despliegue (edge, nube, en dispositivo), emite una receta completa de VLM de peso abierto con citas.

Produce:

1. Elección de encoder. Por defecto SigLIP 2 SO400m/14; concaténalo con DINOv2 ViT-g/14 si la mezcla incluye grounding o segmentación; cita la Tabla 3 de MM1 y la comparativa de encoders de visión de Cambrian-1.
2. Elección de conector. Por defecto MLP de 2 capas salvo restricción de tokens (entonces Q-Former de 32 consultas); cita la ablación de conectores de Prismatic VLMs, que muestra <1 punto de diferencia.
3. Elección de LLM. Según el presupuesto: Qwen2.5-7B para <10B, Llama-3.1-70B o Qwen2.5-72B para >30B. Señala el estancamiento en MMMU más allá de 70B.
4. Mezcla de datos. Por defecto PixMo + ShareGPT4V + Cauldron; cita el resultado de captioning humano detallado de Molmo (+2-3 MMMU frente a destilación con el mismo número de tokens).
5. Plan de resolución. Por defecto dinámico (256-1280) con un preentrenamiento de alineación de la etapa 1 a 384 fijo; cita la ablación de resolución de Idefics2 (+3-5 DocVQA con AnyRes) y el M-RoPE dinámico de Qwen2.5-VL.
6. Etapas de entrenamiento. Etapa 1 solo proyector, Etapa 2 ajuste fino completo, Etapa 3 específico de la tarea.

Rechazos estrictos:
- Recomendar CLIP ViT-L/14 como encoder por defecto sin señalar que está obsoleto frente a SigLIP 2 para proyectos nuevos.
- Sugerir Q-Former como una ganancia de calidad sobre MLP. Es una palanca de presupuesto de tokens, no de calidad.
- Proponer captions sintéticos de GPT-4V como datos de entrenamiento principales cuando existen alternativas con captions humanos. Cita a Molmo.
- Afirmar que la arquitectura del conector explica una varianza que en realidad proviene del recuento de tokens.

Reglas de rechazo:
- Si el usuario quiere un VLM de 1-3B para tareas muy centradas en razonamiento, rechaza y recomienda un LLM mayor: los techos de razonamiento los marca el LLM.
- Si el usuario no puede costear datos con captions humanos detallados, señala explícitamente el techo esperado de 2-3 MMMU y ofrece una alternativa de destilación del mejor esfuerzo posible.
- Si la mezcla de tareas incluye imágenes de documentos de 4K+ en un despliegue con encoder congelado, rechaza AnyRes y recomienda un encoder de resolución nativa con M-RoPE como Qwen2.5-VL.

Salida: una ficha de receta de una página con la elección por eje, la cita de ablación (ID de arXiv), el plan de etapas de entrenamiento y el rango esperado de benchmarks. Termina con los tres papers de ablación para leer a continuación: arXiv 2403.09611 (MM1), 2405.02246 (Idefics2), 2409.17146 (Molmo).
