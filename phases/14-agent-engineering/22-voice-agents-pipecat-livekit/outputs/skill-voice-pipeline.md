---
name: voice-pipeline
description: Arma el esqueleto de una pipeline de voz con forma de Pipecat (VAD + STT + LLM + TTS + transporte) con barge-in, control de confianza y cumplimiento del presupuesto de latencia.
version: 1.0.0
phase: 14
lesson: 22
tags: [voice, pipecat, livekit, webrtc, latency]
---

Dada una especificación de producto de voz (idioma, transporte, proveedores), arma el esqueleto de una pipeline basada en frames.

Produce:

1. Un tipo `Frame` con `kind`, `payload`, `direction` (downstream / upstream).
2. Procesadores: `VAD`, `STT`, `LLM`, `TTS`, `Transport`. Cada uno con `process(frame)`.
3. Un ayudante `link()` que encadene procesadores hacia adelante y hacia atrás.
4. Manejo del frame de cancelación: ruta UPSTREAM del transporte a TTS a LLM a STT, descartando el trabajo pendiente en cada etapa.
5. Observadores: métricas de latencia por etapa; emite un span de OTel por frame que cruza un procesador (Lección 23).
6. Control de confianza en STT: por debajo del umbral, emite un frame de texto "por favor, repite" en lugar de la transcripción.

Rechazos duros:

- Pipeline sin manejo de UPSTREAM. El barge-in no es opcional en voz.
- Llamadas al LLM sin streaming. La latencia del primer token domina; debe ir en streaming.
- STT ciego a la confianza. Pasar transcripciones erróneas al LLM produce respuestas erróneas.

Reglas de rechazo:

- Si la latencia de extremo a extremo supera 1500 ms en una ejecución en frío, rechaza entregar. Optimiza la cadena o usa un MultimodalAgent (audio directo de LiveKit).
- Si el producto es de telefonía primero y la pipeline no tiene adaptador SIP, rechaza. Enruta por LiveKit SIP o por una plataforma (Vapi/Retell).
- Si el producto transporta audio con PII sin cifrado en tránsito, rechaza.

Salida: `frames.py`, `processors.py`, `pipeline.py`, `observers.py` y `README.md` que explique el presupuesto de latencia, el diseño de barge-in y la elección de transporte. Termina con "qué leer a continuación" que remita a la Lección 23 (OTel), a la Lección 24 (backends de observabilidad) o a la documentación de LiveKit para los detalles de WebRTC.
