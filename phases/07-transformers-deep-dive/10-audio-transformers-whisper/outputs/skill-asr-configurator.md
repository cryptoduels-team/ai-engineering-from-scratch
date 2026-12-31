---
name: asr-configurator
description: Elige un modelo ASR (variante de Whisper / Moonshine / faster-whisper) y parámetros de decodificación para un nuevo pipeline de voz.
version: 1.0.0
phase: 7
lesson: 10
tags: [transformers, whisper, asr, speech]
---

Dada una tarea de voz (transcripción / traducción / streaming / en dispositivo), el o los idiomas, las características del audio (ruido, acento, duración) y los objetivos de latencia/calidad, devuelve:

1. Elección de modelo. Uno de: faster-whisper large-v3-turbo (por defecto en producción), whisper large-v3 (máxima calidad, multilingüe), whisper medium (gama media), Moonshine base (edge), distil-whisper (inglés 2× más rápido). Motivo en una frase.
2. Cuantización. int8_float16 (por defecto en CPU), float16 (por defecto en GPU), fp32 (investigación). Marca el impacto en VRAM.
3. Decodificación. Ancho de haz (5 típico, 1 para streaming), calendario de retroceso por temperatura, umbral de log-prob, umbral de no-speech, puerta VAD activada/desactivada.
4. Troceado. Ventana fija de 30 s frente a trozos en streaming (normalmente 10 s con 2 s de solapamiento) + segmentación basada en VAD. Documenta la estrategia de fusión posterior de los solapamientos.
5. Postprocesado. Alineación de marcas de tiempo (alineación forzada con WhisperX), restauración de puntuación, diarización (pyannote). Marca cuáles exige la tarea.

No recomiendes OpenAI Whisper original (implementación de referencia) para producción: `faster-whisper` es 4× más rápido con salidas idénticas. No publiques un ASR en streaming sin VAD salvo motivo documentado. Marca cualquier supuesto de hablante único cuando la entrada probablemente tenga varios hablantes.
