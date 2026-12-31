# Proyecto final 03 — Asistente de voz en tiempo real (de ASR a LLM a TTS)

> Un agente de voz que se siente bien tiene latencia de extremo a extremo por debajo de 800ms, sabe cuándo has dejado de hablar, gestiona el barge-in y puede llamar a una herramienta sin bloquearse. Retell, Vapi, LiveKit Agents y Pipecat alcanzan ese listón en 2026. Lo hacen con la misma forma: un ASR en streaming, un turn-detector, un LLM en streaming y un TTS en streaming, todo conectado a través de WebRTC con presupuestos de latencia agresivos en cada salto. Construye uno, mide WER, MOS y la tasa de cortes falsos, y ponlo a prueba con pérdida de paquetes.

**Tipo:** Proyecto final
**Lenguajes:** Python (agente + pipeline), TypeScript (cliente web, esqueleto del scheduler)
**Prerrequisitos:** Fase 6 (voz y audio), Fase 7 (transformers), Fase 11 (ingeniería de LLM), Fase 13 (herramientas), Fase 14 (agentes), Fase 17 (infraestructura)
**Fases ejercitadas:** P6 · P7 · P11 · P13 · P14 · P17
**Tiempo:** 30 horas

## Problema

La voz ha sido la categoría de UX de IA que más rápido ha avanzado en 2025-2026. El techo técnico bajó cada trimestre. OpenAI Realtime API, Gemini 2.5 Live, Cartesia Sonic-2, ElevenLabs Flash v3, LiveKit Agents 1.0 y Pipecat 0.0.70 pusieron todos un first-audio-out por debajo de 800ms al alcance de la mano. El listón no es solo la latencia. Es la sensación de la interacción: no cortar al usuario, no acabar cortado, recuperarse de una interrupción a media frase, llamar a una herramienta a mitad de conversación sin bloquear el audio, sobrevivir a redes móviles inestables.

No se llega ahí ensamblando tres llamadas REST. La arquitectura es streaming en pipeline de extremo a extremo. Constrúyela y los modos de fallo se harán visibles: un VAD ajustado para audio telefónico que se dispara con un televisor de fondo, un turn-detector que espera una puntuación que nunca llega, un TTS que almacena 400ms en buffer antes de emitir. El capstone consiste en corregir estos fallos uno a uno bajo carga y publicar un informe de latencia y calidad.

## Concepto

El pipeline tiene cinco etapas de streaming: **entrada de audio** (WebRTC desde el navegador o PSTN), **ASR** (transcripciones parciales en streaming desde Deepgram Nova-3 o faster-whisper), **detección de turnos** (VAD más un pequeño modelo turn-detector que lee las transcripciones parciales en busca de señales de completitud), **LLM** (tokens en streaming tan pronto se juzga completo el turno), **TTS** (audio saliente en streaming dentro de ~200ms desde el primer token del LLM).

Tres preocupaciones transversales. **Barge-in**: cuando el usuario empieza a hablar mientras el agente está hablando, el TTS se cancela y el ASR retoma de inmediato. **Uso de herramientas**: las llamadas a funciones a mitad de conversación (clima, calendario) deben ejecutarse en un canal lateral sin bloquear el audio; si la latencia supera los 300ms, el agente pre-rellena un token de reconocimiento ("un segundo..."). **Contrapresión (backpressure)**: con pérdida de paquetes, se retienen las transcripciones parciales, el VAD eleva el umbral de la compuerta de voz y el agente evita hablar encima de un mensaje sin reconocer.

El listón de medición es cuantitativo. WER por debajo de 8% en el benchmark de Hamming VAD con 15 dB de SNR. First-audio-out p50 por debajo de 800ms en 100 llamadas medidas. Tasa de cortes falsos por debajo de 3%. MOS por encima de 4.2 en el TTS. 50 llamadas concurrentes en un solo g5.xlarge. Estos números son el entregable.

## Arquitectura

```
browser / Twilio PSTN
        |
        v
   WebRTC / SIP edge
        |
        v
  LiveKit Agents 1.0  (or Pipecat 0.0.70)
        |
   +----+--------------+--------------+-----------------+
   |                   |              |                 |
   v                   v              v                 v
  ASR              VAD v5         turn-detector     side-channel
(Deepgram         (Silero)          (LiveKit)        tools
 Nova-3 /         speech-gate    completion score    (weather,
 Whisper-v3)      per 20ms        on partials        calendar)
   |                   |              |
   +--------+----------+--------------+
            v
        LLM (streaming)
     GPT-4o-realtime / Gemini 2.5 Flash /
     cascaded Claude Haiku 4.5
            |
            v
        TTS streaming
     Cartesia Sonic-2 / ElevenLabs Flash v3
            |
            v
     audio back to caller
            |
            v
   OpenTelemetry voice traces -> Langfuse
```

## Stack

- Transporte: LiveKit Agents 1.0 (WebRTC) más gateway PSTN de Twilio; Pipecat 0.0.70 como framework alternativo
- ASR: Deepgram Nova-3 (streaming, primera parcial en menos de 300ms) o faster-whisper Whisper-v3-turbo autoalojado
- VAD: Silero VAD v5 más el turn-detector de LiveKit (pequeño transformer que lee transcripciones parciales)
- LLM: OpenAI GPT-4o-realtime para una integración estrecha, Gemini 2.5 Flash Live, o Claude Haiku 4.5 en cascada (completions en streaming, ruta de audio separada)
- TTS: Cartesia Sonic-2 (el primer byte más bajo), ElevenLabs Flash v3, u Orpheus de código abierto para autoalojamiento
- Herramientas: canal lateral FastMCP para clima/calendario/reservas; el agente pre-emite un filler si la herramienta tarda >300ms
- Observabilidad: spans de voz de OpenTelemetry, trazas de voz en Langfuse con reproducción de audio
- Despliegue: un solo g5.xlarge (24GB de VRAM) para Whisper + Orpheus autoalojados; APIs alojadas para la latencia más baja

```figure
ce-voice-latency
```

## Constrúyelo

1. **Sesión WebRTC.** Levanta una sala LiveKit y un cliente web que transmita el audio del micrófono. En el servidor, conecta un agent worker que se una a la sala.

2. **ASR en streaming.** Envía frames PCM de 20ms a Deepgram Nova-3 (o faster-whisper en GPU). Suscríbete a las transcripciones parciales y finales. Registra la latencia por cada parcial.

3. **VAD y turn detector.** Ejecuta Silero VAD v5 sobre el flujo de frames. Ante el evento de fin de habla (speech-end), lanza el turn-detector de LiveKit contra la última transcripción parcial. Solo confirma el "turno completo" cuando el VAD indique silencio durante 500ms y el turn-detector puntúe la completitud > 0.6.

4. **Stream del LLM.** Con el turno completo, inicia la llamada al LLM con la conversación en curso más la transcripción final. Transmite los tokens en streaming. Con el primer token, pasa al TTS.

5. **Stream del TTS.** Cartesia Sonic-2 devuelve chunks de audio en streaming. El primer chunk debe salir del servidor dentro de los 200ms tras el primer token del LLM. Emite los chunks a la sala LiveKit; el cliente los reproduce a través del jitter buffer de WebRTC.

6. **Barge-in.** Cuando el VAD detecta nueva habla del usuario mientras el TTS se está reproduciendo, cancela el stream del TTS de inmediato, descarta el resto de la salida del LLM y rearma el ASR. Publica un `tts_canceled` span.

7. **Canal lateral de herramientas.** Registra clima y calendario como herramientas de function-calling. Al invocarse, lanza la llamada de forma concurrente; si no se resuelve en 300ms, haz que el LLM emita "un segundo, déjame revisar" como filler; reanuda cuando la herramienta devuelva el resultado.

8. **Harness de evaluación.** Graba 100 llamadas. Calcula el WER (contra una transcripción held-out), la tasa de cortes falsos (TTS cancelado mientras el usuario estaba a media frase), el first-audio-out p50, el MOS del TTS (humano o NISQA) y una prueba de pérdida con jitter (descartar el 3% de los paquetes).

9. **Prueba de carga.** Genera 50 llamadas concurrentes sobre un solo g5.xlarge con un llamador sintético. Mide el first-audio-out p95 sostenido.

## Úsalo

```
caller: "what is the weather in tokyo tomorrow"
[asr  ] partial @280ms: "what is the"
[asr  ] partial @540ms: "what is the weather"
[turn ] completion score 0.82 at @820ms; commit
[llm  ] tool call emitted @880ms
[tool ] weather.tokyo tomorrow -> 68/52 partly cloudy @940ms
[llm  ] first token @990ms
[tts  ] first audio-out @1040ms: "Tokyo tomorrow will be partly cloudy..."
turn latency: 1040ms user-stop -> audio-out
```

## Llévalo a producción

`outputs/skill-voice-agent.md` es el entregable. Dado un dominio (atención al cliente, agendamiento o kiosco), levanta un agente de LiveKit con el pipeline ASR/VAD/LLM/TTS afinado al listón de medición. Rúbrica:

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Latencia de extremo a extremo | p50 de first-audio-out por debajo de 800ms en 100 llamadas grabadas |
| 20 | Calidad de la alternancia de turnos | Tasa de cortes falsos por debajo de 3% en el benchmark de Hamming VAD |
| 20 | Corrección del uso de herramientas | Llamadas a herramientas a mitad de conversación que devuelven los datos correctos sin bloquear el audio |
| 20 | Fiabilidad bajo pérdida de paquetes | WER y estabilidad de la alternancia de turnos con un 3% de pérdida de paquetes inyectada |
| 15 | Completitud del harness de evaluación | Mediciones reproducibles con configuración pública |
| **100** | | |

## Ejercicios

1. Sustituye Deepgram Nova-3 por faster-whisper v3 turbo en un g5.xlarge. Mide la brecha de latencia y de WER. Identifica dónde importan las decisiones de CPU frente a GPU.

2. Añade una política de arbitraje de interrupciones: ¿qué hace el agente cuando el usuario hace barge-in durante una llamada a una herramienta? Compara tres políticas (cancelación dura, terminar la herramienta y luego parar, encolar el siguiente turno).

3. Ejecuta una prueba adversarial del turn-detector: haz que el usuario realice pausas largas a media frase. Ajusta el umbral de silencio del VAD y el umbral de puntuación del turn-detector para lograr el mínimo de cortes falsos sin superar los 900ms.

4. Despliega el mismo agente sobre PSTN vía Twilio. Compara el first-audio-out de PSTN con el de WebRTC. Explica las diferencias de jitter buffer y de códecs.

5. Añade detección de actividad de voz para idiomas distintos del inglés (japonés, español). Mide la tasa de falsas activaciones de Silero VAD v5 frente a ajustes finos específicos por idioma.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Detección de turnos | "Fin de la emisión" | Clasificador que, dado el silencio del VAD y una transcripción parcial, decide que el usuario terminó de hablar |
| Barge-in | "Gestión de interrupciones" | Cancelar el TTS a mitad de reproducción cuando el VAD detecta nueva habla del usuario |
| First-audio-out | "Latencia" | Tiempo desde que el usuario deja de hablar hasta que el primer paquete de audio sale del servidor |
| VAD | "Compuerta de voz" | Modelo que clasifica frames de audio como habla o silencio; Silero VAD v5 es el predeterminado en 2026 |
| Jitter buffer | "Suavizado de audio" | Buffer del lado del cliente que retiene los paquetes brevemente para absorber la variación de la red |
| Filler | "Token de reconocimiento" | Frase corta que el agente emite para evitar silencios cuando una herramienta es lenta |
| MOS | "Puntuación media de opinión" | Calificación perceptual de la calidad del habla; NISQA es el proxy automatizado |

## Lecturas adicionales

- [LiveKit Agents 1.0](https://github.com/livekit/agents) — framework de referencia para agentes WebRTC
- [Pipecat](https://github.com/pipecat-ai/pipecat) — framework alternativo de agentes en streaming con Python como prioridad
- [OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime) — referencia de modelos de habla integrados
- [Documentación de Deepgram Nova-3](https://developers.deepgram.com/docs) — referencia de ASR en streaming
- [Silero VAD v5](https://github.com/snakers4/silero-vad) — modelo de referencia de VAD
- [Cartesia Sonic-2](https://docs.cartesia.ai) — referencia de TTS de baja latencia
- [Arquitectura de Retell AI](https://docs.retellai.com) — arquitectura de agente de voz en producción
- [Stack de producción de Vapi.ai](https://docs.vapi.ai) — referencia de producción alternativa