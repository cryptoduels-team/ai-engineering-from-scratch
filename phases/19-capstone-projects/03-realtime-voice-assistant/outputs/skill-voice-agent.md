---
name: voice-agent
description: Construye un agente de voz en tiempo real con primer audio de salida bajo 800ms, manejo de interrupción del usuario y uso de herramientas a mitad de conversación.
version: 1.0.0
phase: 19
lesson: 03
tags: [capstone, voice, webrtc, livekit, pipecat, asr, tts, streaming]
---

Dado un dominio (atención al cliente, agenda de citas, asistente de ventas), despliega un agente de voz sobre WebRTC que mantenga el primer audio de salida de extremo a extremo por debajo de 800ms mientras maneja interrupciones, llamadas a herramientas y pérdida de paquetes.

Plan de construcción:

1. Levanta una sala de LiveKit Agents 1.0 con un cliente web que transmita el audio del micrófono. Añade una pasarela PSTN de Twilio para cobertura telefónica.
2. Ejecuta ASR en streaming (Deepgram Nova-3 alojado o faster-whisper Whisper-v3-turbo en una g5.xlarge). Suscríbete a las transcripciones parciales y finales.
3. Ejecuta Silero VAD v5 sobre tramas de 20ms. Al terminar el habla, puntúa la última transcripción parcial con el detector de turnos de LiveKit; confirma el turno como completo solo cuando el silencio del VAD sea >= 500ms y la puntuación de completitud sea >= 0.6.
4. Transmite en streaming el LLM (GPT-4o-realtime, Gemini 2.5 Flash Live o un Claude Haiku 4.5 en cascada). Entrega el primer token al TTS en menos de 200ms.
5. Transmite el TTS en streaming (Cartesia Sonic-2 o ElevenLabs Flash v3). El primer fragmento de audio debe salir del servidor en menos de 200ms tras el primer token del LLM.
6. Interrupción: cuando el VAD detecte voz nueva del usuario durante SPEAKING o THINKING, cancela el TTS, descarta la salida restante del LLM y rearma el ASR. Publica un span `tts_canceled`.
7. Canal lateral de herramientas: ejecuta las llamadas a funciones en paralelo; si la latencia supera 300ms, emite una muletilla de acuse para que el flujo de audio nunca se detenga.
8. Graba 100 llamadas. Mide WER contra transcripciones reservadas, tasa de corte falso en el benchmark Hamming VAD, p50 del primer audio de salida, MOS de NISQA y comportamiento con 3% de pérdida de paquetes.
9. Prueba de carga con 50 llamadas simultáneas en una sola g5.xlarge usando un llamante sintético; informa el p95 sostenido del primer audio de salida.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Latencia de extremo a extremo | p50 del primer audio de salida bajo 800ms en 100 llamadas grabadas |
| 20 | Calidad de los turnos | Tasa de corte falso bajo 3% en el benchmark Hamming VAD |
| 20 | Corrección del uso de herramientas | Las llamadas a mitad de conversación devuelven datos correctos sin detener el audio |
| 20 | Fiabilidad ante pérdida de paquetes | WER y estabilidad de turnos con 3% de pérdida inyectada |
| 15 | Completitud del harness de evaluación | Mediciones reproducibles con configuración pública |

Rechazos duros:

- Pipelines sin streaming (ASR por lotes, TTS por lotes) no pueden alcanzar el objetivo de latencia.
- Cualquier política de interrupción que no cancele de inmediato el búfer del TTS. La cancelación diferida produce las peores regresiones de experiencia de usuario.
- Llamadas a herramientas que bloqueen de forma síncrona el flujo del LLM. Deben correr en un canal lateral.

Reglas de rechazo:

- Niégate a desplegar sin VAD ni detector de turnos. Tomar turnos por tiempo fijo produce tasas de corte inaceptables.
- Niégate a informar MOS sin documentar si es calificado por humanos o aproximado con NISQA.
- Niégate a informar "latencia p50 bajo X" sin al menos 100 llamadas grabadas y sin publicar las trazas de las llamadas.

Entrega: un repositorio con el worker del agente de LiveKit, la configuración de la pasarela PSTN, el harness de evaluación de 100 llamadas, un tablero público de voz en Langfuse, una comparación lado a lado con un competidor alojado (Retell, Vapi u OpenAI Realtime API directamente) y un informe sobre los tres mayores fallos de turnos que observaste y el ajuste del detector que corrigió cada uno.
