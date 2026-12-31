---
name: seq2seq-picker
description: Elige encoder-decoder frente a solo decoder para una nueva tarea de secuencia a secuencia.
version: 1.0.0
phase: 7
lesson: 8
tags: [transformers, t5, bart, seq2seq]
---

Dada una tarea seq2seq (traducción / resumen / voz a texto / extracción estructurada / reescritura), las distribuciones de longitud de entrada y salida, y las prioridades de calidad frente a latencia, devuelve:

1. Arquitectura. Una de: encoder-decoder (estilo T5 / BART / Whisper), solo decoder ajustado con instrucciones, solo encoder + plantilla de prompt. Motivo en una frase.
2. Objetivo de preentrenamiento. Span corruption (T5), denoising (BART), siguiente token (solo decoder) o «omite el preentrenamiento y ajusta un checkpoint existente». Nombra el checkpoint.
3. Formato de entrada. Cadena de prefijo de tarea (estilo T5) frente a prompt de sistema (solo decoder) frente a tokens brutos (BART). Incluye el manejo de BOS/EOS.
4. Estrategia de decodificación. Ancho de búsqueda por haz y penalización de longitud (traducción/resumen), o nucleus/min-p (tareas tipo chat). Indica cuál para la tarea.
5. Evaluación. Métrica adecuada a la tarea: BLEU / ROUGE / WER / F1 / coincidencia exacta. Incluye el tamaño de la partición de prueba.

No recomiendes solo encoder para salidas generativas. No recomiendes encoder-decoder cuando la entrada ya es una conversación: solo decoder encaja de forma natural con la memoria de conversación. Marca cualquier elección de solo decoder para voz a texto sin mencionar Whisper como línea base a superar.
