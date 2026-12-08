---
id: voice-assistants-realtime
title: Real-Time Voice Assistants
code: RT
subtitle: VAD, turn detection, barge-in, latency budgets and full-duplex speech for a voice agent that answers in time.
hue: 285
sources: phases/06-speech-and-audio/11-real-time-audio-processing, phases/06-speech-and-audio/12-voice-assistant-pipeline, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking, phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki, phases/14-agent-engineering/22-voice-agents-pipecat-livekit, phases/19-capstone-projects/03-realtime-voice-assistant
source_hash: bd10481585db3e17
---

## Pipeline de voz en cascada
type: architecture
from: phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md

```arch
node | mic | 1,1 | Mic | 16 kHz mono, 20 ms | client
node | vad | 2,1 | VAD | Silero, speech gate | process
node | stt | 3,1 | Streaming STT | partial transcripts | model
node | turn | 4,1 | Turn detector | score above 0.6 | model
node | llm | 4,2 | LLM with tools | streams tokens | model
node | tool | 3,2 | Tool side channel | filler after 300ms | process
node | tts | 2,2 | Streaming TTS | first chunk in 200ms | model
node | spk | 1,2 | Speaker | WebRTC jitter buffer | client
edge | mic | vad | frames
edge | vad | stt | speech
edge | stt | turn | partials
edge | turn | llm | commit
edge | llm | tool | call
edge | llm | tts | tokens
edge | tts | spk | audio
edge | vad | tts | barge-in cancel
```

## Scheduler del capstone, un turno
type: flow
from: phases/19-capstone-projects/03-realtime-voice-assistant/code/ts/src/orchestrator.ts, phases/19-capstone-projects/03-realtime-voice-assistant/code/main.py

1. **IDLE**: el primer frame de voz mueve el estado a LISTENING.
2. **LISTENING**: cada frame silencioso añade 20 ms a `silenceRunMs`.
3. **LISTENING**: a 500 ms de silencio, `turnCompletionScore` lee el último partial.
4. **WAITING**: un score de 0.6 o más comete el turno y fija `turnCompleteMs`.
5. **THINKING**: dispara el tool call. A 300 ms el agente dice "one second, let me check".
6. **THINKING**: el tool vuelve a 420 ms. El primer token del LLM llega 140 ms después.
7. **SPEAKING**: el primer audio sale 180 ms tras el primer token del LLM.
8. **Barge-in**: el voz en THINKING o SPEAKING cancela el TTS y rearma el ASR.

## Presupuesto de latencia por turno
type: defaults
from: phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Mic al buffer | 20 ms | Un frame |
| VAD | 10 ms | Silero corre por debajo de 1 ms por frame |
| ASR (streaming) | 150 ms | Transcripts parciales |
| LLM (primer token) | 100 ms | Streamea los tokens |
| TTS (primer chunk) | 100 ms | Empieza antes de la respuesta completa |
| Render al speaker | 20 ms | Un frame |
| Total | ~400 ms | Por encima de 500 ms se siente robótico |
| Primer audio TTS, CPU de laptop | 800 ms | Objetivo del capstone de la fase 6 |

## Ajustes de VAD y turno
type: defaults
from: phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Threshold de Silero | 0.5 | 0.3 es sensible. Menos clips de la primera palabra |
| Voz mínima | 250 ms | Rechaza toses y ruido de silla |
| Silence hangover | 500-800 ms | Demasiado corto corta al usuario |
| Pre-roll buffer | 300-500 ms | Conserva la primera palabra |
| Energy gate | -40 dBFS | Dispara con cualquier ruido por encima |
| Tamaño de frame | 20 ms | 320 muestras a 16 kHz |
| Ring buffer | 32,000 muestras | 2 s a 16 kHz |
| Commit de turno (capstone) | 0.6 | Más 500ms de silencio del VAD |

## Segmentos de Silero VAD
type: annotated-code
lang: python
from: phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md

```python
from silero_vad import load_silero_vad, get_speech_timestamps
vad = load_silero_vad()
audio = torch.tensor(waveform_16k, dtype=torch.float32)
segments = get_speech_timestamps(
    audio, vad, sampling_rate=16000,
    threshold=0.5,  # 0.3 is sensitive
    min_speech_duration_ms=250,  # drops coughs
    min_silence_duration_ms=500,  # silence hangover
    speech_pad_ms=300,  # pre-roll pad
)
for s in segments:
    print(f"{s['start']/16000:.2f}s - {s['end']/16000:.2f}s")
```

## Barge-in y el truco del flush
type: annotated-code
lang: python
from: phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md

```python
tts_task = asyncio.create_task(tts_loop())
while True:
    chunk = await mic.get()
    if vad(chunk):  # user speaks during TTS
        tts_task.cancel()  # stop the reply
        await speaker.stop()
        await new_turn()  # restart STT
        break

def flush_on_end(stt_client, audio_buffer):
    stt_client.send_audio(audio_buffer)
    stt_client.send_flush()  # forces output now
    return stt_client.recv_transcript(timeout_ms=150)
```

## Ejecutar las lecciones
type: command-table
from: phases/06-speech-and-audio/11-real-time-audio-processing/code/main.py, phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/code/main.py, phases/19-capstone-projects/03-realtime-voice-assistant/code/ts/README.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Ejecuta el simulador de una lección |
| `python main.py` | Scheduler del capstone, llamadas limpias y barge-in |
| `pip install silero-vad` | VAD real en lugar del stub |
| `npm install` | Instala el cliente TypeScript |
| `npm start` | Dos sesiones offline y un probe ws, sale 0 |
| `npm start -- --serve` | Mantiene el servidor ws arriba |
| `npm test` | Runner node --test vía tsx |
| `npm run typecheck` | Ejecuta `tsc --noEmit` |

## Términos centrales
type: concepts
from: phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md, phases/14-agent-engineering/22-voice-agents-pipecat-livekit/docs/en.md

- **Ring buffer**: buffer circular fijo. Sin allocations en el hot path.
- **Jitter buffer**: reordena paquetes tardíos. Demasiado pequeño da huecos. Demasiado grande añade latencia.
- **Pre-roll**: audio conservado antes de que dispare el VAD. Previene el clip de la primera palabra.
- **Silence hangover**: la espera tras el retorno del VAD a 0, antes del fin de turno.
- **Endpoint semántico**: un clasificador que lee las palabras, no solo el silencio.
- **Truco del flush**: haz flush del STT al final del habla. 500 ms de look-ahead terminan en ~125 ms.
- **Filler**: una frase corta cuando un tool toma más de 300ms.
- **DOWNSTREAM**: frames de Pipecat de fuente a sink, audio entra y voz sale.
- **UPSTREAM**: frames de control de Pipecat, como cancel, métricas y barge-in.

## Moshi full-duplex, un paso de 80 ms
type: flow
from: phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki/docs/en.md, phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki/code/main.py

1. **Mimi**: codifica el audio del usuario a 12.5 Hz con 8 codebooks.
2. **Temporal Transformer**: 7B parámetros. Lee los tokens del usuario y sus últimos tokens.
3. **Temporal Transformer**: emite el siguiente token de texto, el monólogo interno.
4. **Depth Transformer**: 2 capas. Predice los 8 codebooks uno tras otro.
5. **Cliente**: `decode_audio_mimi` convierte los tokens en audio y lo reproduce.
6. **Presupuesto**: frame de 80 ms más 80 ms de delay acústico son 160 ms. 200 ms en una GPU L4.

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md, phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Falta la primera palabra | El VAD empieza un beat tarde | Threshold 0.3 y un pre-roll |
| El bot habla encima del usuario | El LLM sigue tras la interrupción | Cablea el VAD para cancelar el LLM |
| "Thanks for watching" en silencio | Whisper en frames silenciosos | Gatea siempre con VAD |
| El ASR oye la voz del bot | Sin cancelación de eco | WebRTC AEC3 |
| El agente corta al usuario a mitad de frase | Hangover demasiado corto | 500-800 ms y un detector de turno |
| Respuesta inicial lenta | Warm-up del TTS en la primera petición | Caliéntalo con un run dummy |
| Artefactos de vocoder audibles | Chunks de TTS de menos de 200 ms | Chunks de 320 ms |
| Glitches bajo carga | El GIL hambrienta el thread de audio | Librería de audio con C-callback |

## Glosario
type: glossary
from: phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, phases/14-agent-engineering/22-voice-agents-pipecat-livekit/docs/en.md

- **AEC**: echo cancellation. Resta la ruta del speaker al micrófono.
- **TPR @ 5% FPR**: punto de benchmark del VAD. Silero 87.7%, WebRTC VAD 50.0%.
- **MultimodalAgent**: clase de LiveKit. Audio entra, audio sale, sin texto en medio.
- **VoicePipelineAgent**: clase de LiveKit. STT, LLM, TTS con control a nivel de texto.

## Preguntas y respuestas
type: qa
from: phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki/docs/en.md, phases/14-agent-engineering/22-voice-agents-pipecat-livekit/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md

- **¿Qué tan rápido toman turnos los humanos?** Unos 230 ms. Por encima de 1500 ms se siente roto.
- **¿Pipeline o Moshi?** Usa un pipeline para tools. Moshi no está entrenado para tool calling.
- **¿Por qué sin flush con Whisper streaming?** Es block-based y siempre espera chunks.
- **¿Qué es end-to-end premium?** 450 a 600 ms. 800 a 1200 ms es lo común.
- **¿Cuál es la vara del capstone?** p50 de first-audio-out bajo 800ms, falso corte bajo 3%.
- **¿Qué necesita el barge-in en Pipecat?** Frames UPSTREAM cancel de vuelta a TTS y LLM.