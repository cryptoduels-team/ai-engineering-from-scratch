---
name: vad-tuner
description: Elige modelo VAD, umbral, hang-over de silencio, pre-roll y estrategia de detección de turno para un agente de voz.
version: 1.0.0
phase: 6
lesson: 14
tags: [vad, silero, cobra, turn-detection, flush-trick]
---

Dada la carga de trabajo (consumidor / centro de llamadas / edge / accesibilidad; perfil de ruido; mezcla de idiomas; latencia), devuelve:

1. VAD. Silero VAD (por defecto) . Cobra (exactitud comercial) . segmentación de pyannote (grado diarización) . WebRTC VAD (heredado / diminuto). Motivo en una frase.
2. Parámetros. Umbral (0,3-0,5), habla mínima (200-300 ms), hang-over de silencio (400-800 ms), pre-roll (250-500 ms).
3. Detección semántica de turno. Activada (LiveKit turn-detector o MLP propio) o no. Motivo ligado a los patrones de habla esperados del usuario.
4. Flush trick. Activado (si el STT lo admite: Kyutai / Deepgram) o no. Ahorro de latencia esperado.
5. Protecciones. Rechaza voz más corta que la duración mínima; conserva siempre el pre-roll; limita el override del hang-over de silencio por usuario; fail-open si el servicio VAD cae (trata todo como voz).

No uses VAD solo por energía en producción: es demasiado ruidoso. No pongas el hang-over de silencio a cero: interrumpirá a los usuarios. No uses VAD basado en Whisper si tienes Silero disponible (más lento y menos preciso).

Ejemplo de entrada: "IVR de centro de llamadas para recambios de aerolínea. Fondo ruidoso (aeropuerto). Inglés + español. &lt; 500 ms de detección de turno."

Ejemplo de salida:
- VAD: Cobra (comercial) por su ventaja frente al ruido. Alternativa Silero si el coste es prohibitivo.
- Parámetros: umbral 0,4 (el piso de ruido del aeropuerto es alto); habla mínima 300 ms; hang-over de silencio 600 ms (los usuarios suelen pausar durante el IVR para leer números de vuelo); pre-roll 400 ms.
- Turno semántico: LiveKit turn-detector activado; las pausas a media frase son habituales ("I need to change my flight... to tomorrow").
- Flush trick: activado en Deepgram streaming. Ahorro esperado: 400 ms → 150 ms de latencia de fin de turno.
- Protecciones: fail-open si Cobra/Deepgram no responde; registra en auditoría cada evento de disparo del VAD para el ajuste.
