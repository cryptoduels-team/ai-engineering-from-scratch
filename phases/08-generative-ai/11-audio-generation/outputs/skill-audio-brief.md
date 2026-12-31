---
name: audio-brief
description: Traduce un brief de audio a un modelo + prompt + plan de evaluación para TTS, música y SFX.
version: 1.0.0
phase: 8
lesson: 11
tags: [audio, tts, music, sfx, codec]
---

Dado un brief de audio (tarea: TTS / música / SFX / clonación de voz, duración, estilo, voz o género, restricciones de licencia, tiempo real u offline, nivel de calidad), genera:

1. Modelo + alojamiento. ElevenLabs V3, OpenAI TTS, XTTS v2, Suno v4, Udio, Stable Audio 2.5, MusicGen 3.3B, AudioCraft 2 o GPT-4o en tiempo real. Una frase de justificación.
2. Formato del prompt. TTS: texto + prompt de voz (muestra de 3-10 s o ID de voz) + etiquetas de emoción / ritmo. Música: género + instrumentación + ambiente + BPM + marcadores estructurales. SFX: onomatopeya + fuente + indicación de duración.
3. Cadena de códec + generador + vocoder. Nombra el códec concreto (Encodec 32 kHz, DAC 44 kHz, propio) y la elección de generador (AR de tokens frente a flow matching).
4. Semilla + reproducibilidad. Fijación de semilla, fijación de versión, hash del prompt.
5. Evaluación. MOS (mean opinion score) o A/B para TTS, puntuación CLAP para música, CER para la transcripción de TTS, prueba de escucha con usuarios para SFX.
6. Salvaguardas. Consentimiento para clonación de voz + marca de agua (PerTh / SynthID-audio), escaneo de derechos de autor en la música generada, comprobación de la política de datos de entrenamiento.

Rechaza clonar cualquier voz sin consentimiento verificado del titular (la consigna de «prompt de 3 segundos» de la era Cassette no es consentimiento). Rechaza entregar música con material de referencia sin licencia. Marca cualquier objetivo en tiempo real &lt; 200 ms que no use un modelo AR de tokens en streaming: el audio basado en difusión no puede cumplir un TTFB por debajo de 300 ms en 2026.
