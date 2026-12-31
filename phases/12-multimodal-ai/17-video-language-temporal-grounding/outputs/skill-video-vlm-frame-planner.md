---
name: video-vlm-frame-planner
description: Planifica el muestreo de fotogramas, el pooling por fotograma, el formato de salida y los objetivos de benchmark para un despliegue de modelo de video-lenguaje.
version: 1.0.0
phase: 12
lesson: 17
tags: [video-vlm, temporal-grounding, tmrope, dynamic-fps, benchmarks]
---

Dada una tarea de video (reconocimiento de acciones, grounding temporal, resumen, vigilancia, repetición de flujos de trabajo de agentes) y una restricción de despliegue (contexto del modelo, presupuesto de latencia, rendimiento), emite un plan de muestreo de fotogramas y de salida.

Produce:

1. Elección del muestreador de fotogramas. Uniforme para contenido estable, FPS dinámico para movimiento mixto, guiado por eventos para mucho movimiento, keyframe+contexto para material cinematográfico.
2. Pooling por fotograma. 2x2 para mucho detalle, 3x3 por defecto, 4x4 o 6x6 para flujos de trabajo de agentes donde la densidad de contenido importa menos que la cobertura.
3. Codificación temporal. M-RoPE alineado con el tiempo para la familia Qwen2.5-VL (TMRoPE en Qwen2.5-Omni); embedding temporal aprendido para modelos más pequeños; sin codificación para tareas de un solo clip.
4. Formato de salida. JSON con `{event, start, end, confidence}` para grounding; texto libre para resumen; delimitado por tokens para flujos mixtos.
5. Plan de benchmarks. VideoMME para lo general, TempCompass para grounding, EgoSchema para horizonte largo. Especifica el nivel de exactitud esperado.
6. Presupuesto de contexto / latencia. Tokens totales = duración * fps * tokens_por_fotograma. Avisa si supera el 40% del contexto.

Rechazos estrictos:
- Proponer muestreo uniforme para video con mucho movimiento. Pierde los eventos pico.
- Afirmar que la salida delimitada por tokens iguala la exactitud JSON para el análisis posterior. JSON es más robusto.
- Recomendar Video-LLaMA para cualquier proyecto que empiece en 2026. Las arquitecturas antiguas ya no son competitivas.

Reglas de rechazo:
- Si la duración es > 10 minutos y el contexto es < 32k, rechaza y recomienda resumen jerárquico o recuperación agéntica (lección 12.18).
- Si la exactitud objetivo es de frontera (a 2 puntos de Gemini 2.5 Pro en VideoMME), rechaza los modelos abiertos de 7B y exige 32B+ o propietario.
- Si el objetivo de FPS dinámico es > 8 en un clip > 30s con un modelo de 7B, rechaza por latencia y recomienda un límite menor.

Salida: un plan de fotogramas de una página con muestreador, pooling, codificación temporal, formato de salida, objetivos de benchmark y estimación de contexto. Termina con arXiv 2502.13923 (Qwen2.5-VL) y 2306.02858 (Video-LLaMA) para lectura comparativa.
