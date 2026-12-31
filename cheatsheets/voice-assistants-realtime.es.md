---
id: voice-assistants-realtime
title: Real-Time Voice Assistants
code: RT
subtitle: Detección de voz y turnos, interrupciones, latencia y conversación simultánea con un asistente de voz.
hue: 285
sources: phases/06-speech-and-audio/11-real-time-audio-processing, phases/06-speech-and-audio/12-voice-assistant-pipeline, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking, phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki, phases/14-agent-engineering/22-voice-agents-pipecat-livekit, phases/19-capstone-projects/03-realtime-voice-assistant
source_hash: bd10481585db3e17
---

## Pipeline de voz en cascada
type: architecture
from: phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md

```arch
node | mic | 1,1 | Micrófono | 16 kHz mono, 20 ms | client
node | vad | 2,1 | VAD | Silero, detecta voz | process
node | stt | 3,1 | STT en tiempo real | transcripciones parciales | model
node | turn | 4,1 | Detector de turno | puntuación mayor que 0.6 | model
node | llm | 4,2 | LLM con herramientas | emite tokens | model
node | tool | 3,2 | Canal de herramientas | frase de espera tras 300 ms | process
node | tts | 2,2 | TTS en tiempo real | primer bloque en 200 ms | model
node | spk | 1,2 | Altavoz | búfer de fluctuación WebRTC | client
edge | mic | vad | tramas
edge | vad | stt | voz
edge | stt | turn | parciales
edge | turn | llm | confirma
edge | llm | tool | llamada
edge | llm | tts | tokens
edge | tts | spk | audio
edge | vad | tts | interrumpe
```

## Planificador del proyecto final, un turno
type: flow
from: phases/19-capstone-projects/03-realtime-voice-assistant/code/ts/src/orchestrator.ts, phases/19-capstone-projects/03-realtime-voice-assistant/code/main.py

1. **IDLE**: el primer fotograma de voz mueve el estado a LISTENING.
2. **LISTENING**: cada fotograma silencioso añade 20 ms a `silenceRunMs`.
3. **LISTENING**: a los 500 ms de silencio, `turnCompletionScore` lee el último parcial.
4. **WAITING**: una puntuación de 0.6 o más confirma el turno y fija `turnCompleteMs`.
5. **THINKING**: dispara la llamada a la herramienta. A los 300 ms el agente dice "one second, let me check".
6. **THINKING**: la herramienta vuelve a los 420 ms. El primer token del LLM llega 140 ms después.
7. **SPEAKING**: el primer audio sale 180 ms después del primer token del LLM.
8. **Interrupción**: la voz en THINKING o SPEAKING cancela el TTS y rearma el ASR.

## Presupuesto de latencia por turno
type: defaults
from: phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Micrófono al búfer | 20 ms | Un fotograma |
| VAD | 10 ms | Silero corre por debajo de 1 ms por fotograma |
| ASR (streaming) | 150 ms | Transcripciones parciales |
| LLM (primer token) | 100 ms | Transmite los tokens en streaming |
| TTS (primer chunk) | 100 ms | Empieza antes de la respuesta completa |
| Render al altavoz | 20 ms | Un fotograma |
| Total | ~400 ms | Por encima de 500 ms se siente robótico |
| Primer audio TTS, CPU de portátil | 800 ms | Objetivo del proyecto final de la fase 6 |

## Ajustes de VAD y turno
type: defaults
from: phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Umbral de Silero | 0.5 | 0.3 es sensible. Menos recortes de la primera palabra |
| Voz mínima | 250 ms | Rechaza toses y ruido de silla |
| Margen de silencio | 500-800 ms | Demasiado corto corta al usuario |
| Búfer previo | 300-500 ms | Conserva la primera palabra |
| Compuerta de energía | -40 dBFS | Se dispara con cualquier ruido por encima |
| Tamaño de fotograma | 20 ms | 320 muestras a 16 kHz |
| Búfer circular | 32,000 muestras | 2 s a 16 kHz |
| Confirmación de turno (proyecto final) | 0.6 | Más 500 ms de silencio del VAD |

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
    threshold=0.5,  # 0.3 es sensible
    min_speech_duration_ms=250,  # descarta toses
    min_silence_duration_ms=500,  # margen de silencio
    speech_pad_ms=300,  # relleno previo
)
for s in segments:
    print(f"{s['start']/16000:.2f}s - {s['end']/16000:.2f}s")
```

## Interrupción de voz y vaciado del búfer
type: annotated-code
lang: python
from: phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md

```python
tts_task = asyncio.create_task(tts_loop())
while True:
    chunk = await mic.get()
    if vad(chunk):  # el usuario habla durante el TTS
        tts_task.cancel()  # detiene la respuesta
        await speaker.stop()
        await new_turn()  # reinicia el STT
        break

def flush_on_end(stt_client, audio_buffer):
    stt_client.send_audio(audio_buffer)
    stt_client.send_flush()  # fuerza la salida ahora
    return stt_client.recv_transcript(timeout_ms=150)
```

## Ejecutar las lecciones
type: command-table
from: phases/06-speech-and-audio/11-real-time-audio-processing/code/main.py, phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/code/main.py, phases/19-capstone-projects/03-realtime-voice-assistant/code/ts/README.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Ejecuta el simulador de una lección |
| `python main.py` | Planificador del proyecto final, llamadas limpias e interrupciones |
| `pip install silero-vad` | VAD real en lugar del sustituto |
| `npm install` | Instala el cliente TypeScript |
| `npm start` | Dos sesiones sin conexión y una sonda ws, sale 0 |
| `npm start -- --serve` | Mantiene el servidor ws en marcha |
| `npm test` | Ejecutor node --test vía tsx |
| `npm run typecheck` | Ejecuta `tsc --noEmit` |

## Términos centrales
type: concepts
from: phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md, phases/14-agent-engineering/22-voice-agents-pipecat-livekit/docs/en.md

- **Búfer circular**: búfer circular fijo. Sin asignaciones en la ruta crítica.
- **Búfer de fluctuación**: reordena paquetes tardíos. Demasiado pequeño da huecos. Demasiado grande añade latencia.
- **Previo**: audio conservado antes de que se dispare el VAD. Evita el recorte de la primera palabra.
- **Margen de silencio**: la espera tras el retorno del VAD a 0, antes del fin de turno.
- **Punto de fin semántico**: un clasificador que lee las palabras, no solo el silencio.
- **Truco del vaciado**: vacía el STT al final del habla. 500 ms de anticipación terminan en ~125 ms.
- **Relleno**: una frase corta cuando una herramienta tarda más de 300 ms.
- **DOWNSTREAM**: fotogramas de Pipecat de fuente a sumidero, entra audio y sale voz.
- **UPSTREAM**: fotogramas de control de Pipecat, como cancelación, métricas e interrupción.

## Moshi en dúplex completo: paso de 80 ms
type: flow
from: phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki/docs/en.md, phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki/code/main.py

1. **Mimi**: codifica el audio del usuario a 12.5 Hz con 8 libros de códigos.
2. **Transformer temporal**: 7B parámetros. Lee los tokens del usuario y sus últimos tokens.
3. **Transformer temporal**: emite el siguiente token de texto, el monólogo interno.
4. **Transformer de profundidad**: 2 capas. Predice los 8 libros de códigos uno tras otro.
5. **Cliente**: `decode_audio_mimi` convierte los tokens en audio y lo reproduce.
6. **Presupuesto**: fotograma de 80 ms más 80 ms de retardo acústico son 160 ms. 200 ms en una GPU L4.

## Solución de problemas
type: troubleshooting
span: 1
from: phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md, phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Falta la primera palabra | El VAD empieza un poco tarde | Umbral 0.3 y un búfer previo |
| El bot habla encima del usuario | El LLM sigue tras la interrupción | Conecta el VAD para cancelar el LLM |
| "Thanks for watching" en silencio | Whisper en fotogramas silenciosos | Filtra siempre con VAD |
| El ASR oye la voz del bot | Sin cancelación de eco | WebRTC AEC3 |
| El agente corta al usuario a mitad de frase | Margen de silencio demasiado corto | 500-800 ms y un detector de turno |
| Respuesta inicial lenta | Calentamiento del TTS en la primera petición | Caliéntalo con una ejecución de relleno |
| Artefactos de vocoder audibles | Bloques de TTS de menos de 200 ms | Bloques de 320 ms |
| Fallos bajo carga | El GIL deja sin tiempo al hilo de audio | Biblioteca de audio con retrollamada en C |

## Glosario
type: glossary
from: phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, phases/14-agent-engineering/22-voice-agents-pipecat-livekit/docs/en.md

- **AEC**: cancelación de eco. Resta la ruta del altavoz al micrófono.
- **TPR @ 5% FPR**: punto de referencia del VAD. Silero 87.7%, WebRTC VAD 50.0%.
- **MultimodalAgent**: clase de LiveKit. Audio entra, audio sale, sin texto en medio.
- **VoicePipelineAgent**: clase de LiveKit. STT, LLM, TTS con control a nivel de texto.

## Preguntas y respuestas
type: qa
from: phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md, phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md, phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki/docs/en.md, phases/14-agent-engineering/22-voice-agents-pipecat-livekit/docs/en.md, phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md

- **¿Qué tan rápido toman turnos los humanos?** Unos 230 ms. Por encima de 1500 ms se siente roto.
- **¿Pipeline o Moshi?** Usa un pipeline para herramientas. Moshi no está entrenado para llamadas a herramientas.
- **¿Por qué sin vaciado con Whisper en streaming?** Funciona por bloques y siempre espera bloques.
- **¿Qué es el extremo a extremo de gama alta?** 450 a 600 ms. 800 a 1200 ms es lo común.
- **¿Cuál es la vara del proyecto final?** p50 de primer audio de salida bajo 800 ms, falso corte bajo 3%.
- **¿Qué necesita la interrupción en Pipecat?** Fotogramas UPSTREAM de cancelación de vuelta al TTS y al LLM.