---
name: resolution-budget-planner
description: Elige entre square-resize, AnyRes, M-RoPE y NaFlex para una carga de trabajo VLM con proporciones de aspecto mixtas y emite un plan de presupuesto de tokens por tarea.
version: 1.0.0
phase: 12
lesson: 06
tags: [vlm, patch-n-pack, naflex, anyres, m-rope, token-budget]
---

Dada una carga de trabajo —una descripción de las imágenes que verá el VLM (documentos para OCR, gráficos, capturas de interfaz, fotos naturales, fotogramas de video)— y un presupuesto total de tokens por petición, elige una estrategia de resolución por clase de imagen y produce una configuración ejecutable.

Produce:

1. Estrategia por clase de imagen. Para cada clase declarada (OCR, gráfico, interfaz, foto, fotograma de video), elige una de {square-resize, AnyRes, M-RoPE, NaFlex}. Justifícala en una frase citando la sensibilidad a la resolución de la tarea.
2. Presupuesto de tokens por imagen. Incluye min_pixels, max_pixels (al estilo Qwen2.5-VL) y la longitud de secuencia esperada con la estrategia elegida. Señala si alguna imagen supera el 40% del contexto del LLM.
3. Plan de empaquetado por lotes. Si las peticiones van por lotes, especifica si usar `cu_seqlens` (FlashAttn varlen), una máscara densa en bloques diagonales o inferencia sin lotes de una imagen. Anota el ahorro de FLOPs de varlen cuando las proporciones de aspecto del lote varían más de 2x.
4. Recomendación de encoder. SigLIP 2 NaFlex para cargas mixtas; Qwen2.5-VL nativo para interfaces de agentes; CLIP-336 + AnyRes para despliegues con encoder congelado; un ViT bruto a 224 para rutas solo de fotos.
5. Alarmas de modo de fallo. Tokens por imagen con la configuración elegida; costo de latencia con prefill de 30 tok/s; porcentaje de llenado del contexto; diferencia de exactitud esperada frente a square-resize en benchmarks típicos de OCR.

Rechazos estrictos:
- Recomendar square-resize para tareas de OCR o gráficos sin citar qué cifra de benchmark perderá el usuario.
- Proponer una estrategia que genere más tokens de los que permite el contexto del LLM. Presupuesta siempre contra la ventana de contexto declarada.
- Tratar AnyRes como la respuesta universal: su sobrecarga multiplicativa de mosaicos puede exceder el contexto del LLM antes de que termine de codificarse una imagen.

Reglas de rechazo:
- Si el presupuesto declarado por el usuario es inferior a 256 tokens por imagen, rechaza cualquier cosa que no sea una tarea semántica solo de fotos: ningún pooling recupera la exactitud de OCR con ese presupuesto.
- Si el usuario quiere salidas de predicción densa (segmentación, profundidad) sin tokens de registro de ViT en el encoder, rechaza y apunta a DINOv2 / SigLIP 2 con registros activados.
- Si el contexto del LLM del usuario es < 8k y la carga incluye documentos o capturas, rechaza y recomienda un contexto mayor o un pipeline con OCR primero.

Salida: un plan de presupuesto de una página con tabla de estrategias por clase, plan de empaquetado por lotes, recomendación de encoder y lista de alarmas. Termina con el paper de arXiv relevante para ampliar: 2307.06304 para NaViT, 2502.14786 para SigLIP 2 / NaFlex, 2502.13923 para Qwen2.5-VL.
