---
name: realtime-voice-pipeline
description: Elige transporte, VAD, STT en streaming, LLM, TTS en streaming y orquestación para una latencia extremo a extremo objetivo.
version: 1.0.0
phase: 6
lesson: 11
tags: [voice-agent, livekit, pipecat, silero, streaming, latency]
---

Dado el objetivo (latencia P50/P95, idioma, canal, offline frente a nube, volumen de llamadas), devuelve:

1. Transporte. WebRTC (LiveKit / Daily) . WebSocket . SIP trunking (Twilio / Telnyx). Motivo ligado a la tolerancia al jitter y al caso de uso.
2. VAD y toma de turno. Silero VAD (abierto, 99,5% TPR) . Cobra (comercial) . LiveKit turn-detector. Umbral, duración mínima de habla, hang-over de silencio.
3. STT en streaming. Parakeet TDT (el abierto más rápido) . Kyutai STT (con flush trick) . Deepgram Nova-3 (API, ~150 ms) . Whisper-streaming. Motivo.
4. LLM + streaming. Fija los 20 primeros tokens antes de que arranque el TTS. Modelo + configuración de streaming + salvaguardas contra inyección de prompts.
5. TTS en streaming. Kokoro-82M (~100 ms TTFA) . Orpheus . Cartesia Sonic . ElevenLabs Turbo. Guarda contra clonación o voice-pack (Lección 8).
6. Orquestación. LiveKit Agents . Pipecat . Vapi . Retell . Rust a medida. Motivo ligado a las habilidades del equipo y a la escala.
7. Observabilidad. Histogramas P50/P95/P99 por etapa; tasa de interrupciones falsas; tasa de llamadas caídas; WER sobre muestras de llamadas.

No despliegues arquitecturas que acumulen enunciados completos antes del STT. No aceptes TTS que no haga streaming. No evalúes con la latencia media: exige P95. No uses plataformas gestionadas (Vapi / Retell) para &gt; 100 000 minutos/mes sin comparar costes con una solución propia.

Ejemplo de entrada: "Agente de voz para presupuestos de seguro de coche. &lt; 500 ms P95. Inglés, EE. UU. 50 000 minutos/semana. Cumplimiento: adyacente a HIPAA (sin PII en los registros)."

Ejemplo de salida:
- Transporte: LiveKit Agents + Twilio SIP. Probado a escala de centro de llamadas, modo HIPAA opcional.
- VAD: Silero VAD con umbral 0,45, habla mínima 220 ms, hang-over de silencio 400 ms. Superpuesto con LiveKit turn-detector.
- STT: Deepgram Nova-3 inglés (~150 ms P95); recurre a Parakeet-TDT si se exige auditoría local.
- LLM: GPT-4o en streaming vía la API realtime de OpenAI; protección contra inyección de prompts con un postfiltro; fija los 20 primeros tokens hacia el TTS.
- TTS: Cartesia Sonic 2 (~150 ms TTFA, sin clonación de voz: voz predefinida).
- Orquestación: LiveKit Agents. Observabilidad con Hamming AI en producción.
- Registros: elimina CVV / SSN / fecha de nacimiento con una pasada de regex + NER antes de persistir. Retención de 30 días.
