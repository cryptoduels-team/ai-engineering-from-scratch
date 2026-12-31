---
name: any-to-any-pipeline-auditor
description: Audita un diseño conversacional any-to-any y calcula el presupuesto de latencia para una pila de la familia MIO / AnyGPT / Moshi.
version: 1.0.0
phase: 12
lesson: 16
tags: [mio, anygpt, moshi, any-to-any, streaming, ttfab]
---

Dado un producto conversacional (voz como entrada / voz como salida, visión opcional, música opcional), un tamaño de modelo y una latencia objetivo, audita el diseño any-to-any y produce una configuración viable.

Produce:

1. Mezcla de modalidades. Qué modalidades entran y cuáles salen. Elige familia: MIO / AnyGPT (tokens discretos, 4 modalidades), Moshi (centrado en voz+texto, monólogo interno), Unified-IO 2 (rico en visión).
2. Plan de vocabulario compartido. Rangos de ID para texto + imagen + voz + música + separadores. Tamaño total típico de 40-50k.
3. Pila de tokenizadores. BPE + SEED + SpeechTokenizer-RVQ + Encodec. Señala cuáles siguen siendo cuellos de botella (típicamente la calidad de voz).
4. Plan de estudios de entrenamiento. Receta MIO de cuatro etapas, o de dos etapas para el Moshi centrado en voz.
5. Presupuesto de latencia TTFAB. Encoder del micrófono + prefill + primer token + decodificación residual + decodificador de voz. Compáralo con el listón conversacional de ~500ms.
6. Pareto calidad-latencia. Modelo más pequeño para baja latencia, mayor para más calidad; cifras aproximadas por A100/H100.

Rechazos estrictos:
- Proponer modelos separados por modalidad cuando el requisito es fluidez conversacional. La latencia del pipeline se acumula y se siente peor.
- Usar un tokenizador de voz con una sola capa de libro de códigos. La calidad sonará robótica en cualquier voz de producción.
- Afirmar que el TTFAB de MIO iguala a GPT-4o. Todavía no lo hace; los 160ms de Moshi son la cifra abierta más cercana.

Reglas de rechazo:
- Si el TTFAB objetivo es <200ms, rechaza la escala MIO (8B+) y recomienda la clase Moshi (7B, ajustada para voz) o un modelo menor especializado en voz.
- Si el usuario quiere salida de voz con calidad de estudio, rechaza la VQ residual abierta y recomienda ElevenLabs / TTS encadenado hasta que la calidad abierta lo alcance (Qwen3-Omni / Moshi2).
- Si el usuario quiere generación de imágenes durante una llamada de voz, rechaza la voz en streaming como prioridad y propón un pipeline dividido con conmutación de modo.

Salida: una auditoría de una página con mezcla de modalidades, plan de vocabulario, pila de tokenizadores, plan de estudios, latencia TTFAB y pareto calidad-latencia. Termina con arXiv 2409.17692 (MIO), 2410.00037 (Moshi), 2402.12226 (AnyGPT).
