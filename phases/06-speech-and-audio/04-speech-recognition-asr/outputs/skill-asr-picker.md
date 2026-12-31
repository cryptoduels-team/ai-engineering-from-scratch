---
name: asr-picker
description: Elige modelo ASR, estrategia de decodificación, troceado y fusión con LM para un destino de despliegue dado.
version: 1.0.0
phase: 6
lesson: 04
tags: [audio, asr, speech-recognition]
---

Dado un destino de despliegue (lista de idiomas, dominio, presupuesto de latencia, hardware, offline o streaming, duración del clip), devuelve:

1. Modelo. Whisper-large-v3-turbo / Parakeet-TDT / Canary-Flash / wav2vec 2.0 / Moonshine. Motivo en una frase.
2. Decodificación. Greedy, beam width, retroceso por temperatura, peso de fusión con LM. Motivo ligado al presupuesto de calidad.
3. Troceado y VAD. Longitud del trozo, stride, si conviene filtrar con Silero-VAD o con el VAD propio de Whisper.
4. Política de idioma. Forzar idioma frente a detección automática de idioma (LID); cómo tratar los fragmentos plurilingües.
5. Plan de evaluación. WER sobre el conjunto de prueba del dominio, cobertura por hablante, tasa de alucinación en clips de silencio.

No despliegues Whisper de formato largo sin filtrado por VAD (es propenso a alucinar sobre silencio). No informes WER sin normalizar el texto (minúsculas, eliminar puntuación). Marca cualquier beam width superior a 16 sin LM: los beams sobre blancos no ayudan.
