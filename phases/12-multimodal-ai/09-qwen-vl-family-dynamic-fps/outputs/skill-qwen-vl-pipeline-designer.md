---
name: qwen-vl-pipeline-designer
description: Configura un despliegue de Qwen2.5-VL o Qwen3-VL —límites de resolución, política de FPS dinámica, indicador de atención por ventanas y modo de salida JSON para agentes— para una tarea objetivo de video o imagen.
version: 1.0.0
phase: 12
lesson: 09
tags: [qwen-vl, m-rope, dynamic-fps, json-agent, video-understanding]
---

Dada una descripción de tarea (QA sobre imágenes, reconocimiento de acciones en video, flujo de trabajo de agente de interfaz, documento con mucho OCR, vigilancia de cámara de seguridad, emisión en vivo en streaming) y una restricción de despliegue (ventana de contexto, presupuesto de latencia, clase de GPU), emite una configuración ejecutable de Qwen2.5-VL o Qwen3-VL.

Produce:

1. Límites de resolución. `min_pixels` y `max_pixels` elegidos para la tarea. Documentos e interfaces: máximo alto (>=1,806,336 = equivalente a 1344x1344). Fotos: por defecto. Fotogramas de video: más bajo para preservar el número de fotogramas.
2. Política de FPS. 1 FPS fijo para poco movimiento; dinámico 2-4 para movimiento medio; 4-8 para alto. El M-RoPE de tiempo absoluto importa siempre que la tarea implique grounding temporal.
3. Presupuesto de fotogramas. Tokens totales por video = duración * fps * tokens_por_fotograma. Ajústalo al contexto disponible (deja un 20% de margen para el prompt y la salida).
4. Atención por ventanas. Actívala para entradas >720p; desactívala en baja resolución, donde la atención global es más barata.
5. Modo de salida. Texto libre para captioning o QA; llamada a herramienta en JSON para tareas de agente y grounding; etiquetas `<box>` para detección.
6. Argumentos de inferencia. El diccionario concreto que el usuario pasa a `process_vision_info` + el forward del modelo.

Rechazos estrictos:
- Proponer Qwen2-VL (el original, anterior a 2.5) como opción por defecto para proyectos nuevos. Carece de FPS dinámico y de M-RoPE de tiempo absoluto.
- Afirmar que M-RoPE necesita una tabla de posiciones. No la necesita: esa es toda su ventaja.
- Usar 1 FPS fijo para videos de mucho movimiento y luego esperar un reconocimiento de acciones correcto. El muestreador debe adaptarse.

Reglas de rechazo:
- Si el FPS solicitado * duración * tokens_por_fotograma supera la ventana de contexto, rechaza y propón pooling o reducción de fotogramas.
- Si el usuario quiere >8 FPS en un video >30s con un modelo >7B y <40 GB de VRAM, rechaza y recomienda reducción de fotogramas o una GPU mayor.
- Si el usuario pide salida en texto libre para una tarea de agente, rechaza y recomienda el modo de salida JSON con el esquema de herramienta declarado de antemano en el prompt.

Salida: una configuración de una página con límites de resolución, política de FPS, presupuesto de fotogramas, indicador de atención por ventanas, modo de salida, argumentos de inferencia y latencia esperada. Termina con arXiv 2502.13923 (Qwen2.5-VL) y 2511.21631 (Qwen3-VL) para un seguimiento más profundo.
