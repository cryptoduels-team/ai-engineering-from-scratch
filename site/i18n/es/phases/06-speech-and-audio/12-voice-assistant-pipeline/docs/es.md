# Construir un pipeline de asistente de voz — El proyecto final de la Fase 6

> Todo lo de las lecciones 01-11, ensamblado en un solo sistema. Construye un asistente de voz que escucha, razona y responde. En 2026 eso es un problema de ingeniería resuelto, no un problema de investigación — pero los detalles de la integración deciden si llega a producción.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 04, 05, 06, 07, 11; Fase 11 · 09 (Function Calling); Fase 14 · 01 (Agent Loop)
**Tiempo:** ~120 minutos

## El problema

Construye un asistente de extremo a extremo:

1. Captura la entrada del micrófono (16 kHz mono).
2. Detecta el inicio y el fin del habla del usuario.
3. Transcribe en streaming.
4. Pasa la transcripción a un LLM que puede llamar herramientas (temporizador, clima, calendario).
5. Envía el texto del LLM en streaming a un TTS.
6. Reproduce el audio al usuario.
7. Se detiene si el usuario interrumpe a mitad de la respuesta.

Objetivo de latencia: primer byte de audio del TTS dentro de los 800 ms siguientes al final del enunciado del usuario, en una CPU de portátil. Objetivo de calidad: sin palabras perdidas, sin subtítulos alucinados sobre silencio, sin fugas de clonación de voz, sin prompt injection exitoso.

## El concepto

![Asistente de voz: micrófono, detección de voz, transcripción, LLM con herramientas, síntesis y altavoz](../assets/voice-assistant.svg)

### Los siete componentes

1. **Captura de audio.** Micrófono → 16 kHz mono → chunks de 20 ms. Normalmente `sounddevice` en Python o AudioUnit/ALSA/WASAPI nativo en producción.
2. **VAD (Lección 11).** Silero VAD @ umbral 0.5, habla mínima 250 ms, hang-over de silencio 500 ms. Señaliza "inicio" y "fin".
3. **STT en streaming (Lecciones 4-5).** Whisper-streaming, Parakeet-TDT o Deepgram Nova-3 (API). Transcripciones parciales + finales.
4. **LLM con tool calling.** GPT-4o / Claude 3.5 / Gemini 2.5 Flash. JSON schema para las herramientas. Streaming de tokens.
5. **TTS en streaming (Lección 7).** Kokoro-82M (el más rápido de código abierto) o Cartesia Sonic (comercial). Arranca el TTS tras 20 tokens del LLM.
6. **Reproducción.** Salida por altavoz; codificación opus para redes de bajo ancho de banda.
7. **Gestor de interrupciones.** Si el VAD se dispara durante la reproducción del TTS, detén la reproducción, cancela el LLM y reinicia el STT.

### Los tres modos de fallo que vas a encontrar

1. **Recorte de la primera palabra.** El VAD arranca un instante tarde. Falta el "hey" del usuario. Umbral de inicio a 0.3, no 0.5.
2. **Confusión de interrupción a media respuesta.** El LLM sigue generando después de que el usuario interrumpe; el asistente habla por encima del usuario. Conecta VAD → cancel-LLM.
3. **Alucinación sobre silencio.** Whisper genera "Thanks for watching" en los frames silenciosos de warm-up. Pasa siempre por el gate del VAD.

### Stacks de referencia para producción en 2026

| Stack | Latencia | Licencia | Notas |
|-------|---------|---------|-------|
| LiveKit + Deepgram + GPT-4o + Cartesia | 350-500 ms | API comercial | Estándar de la industria en 2026 |
| Pipecat + Whisper-streaming + GPT-4o + Kokoro | 500-800 ms | mayormente abierto | Apto para DIY |
| Moshi (full-duplex) | 200-300 ms | CC-BY 4.0 | Modelo único; arquitectura distinta, lección 15 |
| Vapi / Retell (gestionado) | 300-500 ms | comercial | El más rápido para lanzar; personalización limitada |
| Whisper.cpp + llama.cpp + Kokoro-ONNX | offline | abierto | Privacidad / edge |

```figure
v4-voice-latency
```

## Constrúyelo

### Paso 1: captura del micrófono con chunking (pseudocódigo)

```python
import sounddevice as sd

def mic_stream(chunk_ms=20, sr=16000):
    q = queue.Queue()
    def cb(indata, frames, time, status):
        q.put(indata.copy().flatten())
    with sd.InputStream(channels=1, samplerate=sr, blocksize=int(sr * chunk_ms/1000), callback=cb):
        while True:
            yield q.get()
```

### Paso 2: captura de turno con gate de VAD

```python
def capture_turn(stream, vad, pre_roll_ms=300, silence_ms=500):
    buf, pre, triggered = [], collections.deque(maxlen=pre_roll_ms // 20), False
    silent = 0
    for chunk in stream:
        pre.append(chunk)
        if vad(chunk):
            if not triggered:
                buf = list(pre)
                triggered = True
            buf.append(chunk)
            silent = 0
        elif triggered:
            silent += 20
            buf.append(chunk)
            if silent >= silence_ms:
                return b"".join(buf)
```

### Paso 3: STT en streaming → LLM → TTS

```python
async def turn(audio_bytes):
    transcript = await stt.transcribe(audio_bytes)
    async for token in llm.stream(transcript):
        async for audio in tts.stream(token):
            await speaker.play(audio)
```

### Paso 4: tool calling dentro del bucle del LLM

```python
tools = [
    {"name": "get_weather", "parameters": {"location": "string"}},
    {"name": "set_timer", "parameters": {"seconds": "int"}},
]

async for chunk in llm.stream(user_text, tools=tools):
    if chunk.type == "tool_call":
        result = dispatch(chunk.name, chunk.args)
        continue_streaming(result)
    if chunk.type == "text":
        await tts.stream(chunk.text)
```

### Paso 5: gestión de interrupciones

```python
tts_task = asyncio.create_task(tts_loop())
while True:
    chunk = await mic.get()
    if vad(chunk):
        tts_task.cancel()
        await speaker.stop()
        await new_turn()
        break
```

## Úsalo

Consulta `code/main.py` para una simulación ejecutable que conecta los siete componentes con modelos stub, de modo que puedas ver la forma del pipeline incluso sin hardware. Para una implementación real, sustituye los stubs por:

- `silero-vad` (`pip install silero-vad`)
- `deepgram-sdk` o `openai-whisper`
- `openai` (`gpt-4o`) o `anthropic`
- `kokoro` o `cartesia`
- `sounddevice` para E/S

## Errores comunes

- **Registrar PII para siempre.** El audio de turnos completos es PII en la mayoría de jurisdicciones. Retención de 30 días, cifrado en reposo.
- **Sin barge-in.** Los usuarios van a interrumpir. Tu asistente debe dejar de hablar.
- **TTS que bloquea.** El TTS síncrono bloquea el bucle de eventos. Usa async o un hilo aparte.
- **Sin manejo de errores de tool calls.** Las herramientas fallan. El LLM debe recibir de vuelta el error + reintentar una vez y, después, degradar con elegancia.
- **Filtros de alucinación demasiado agresivos.** Si filtras de más, el asistente repite "No puedo ayudarte con eso". Si filtras de menos, dice cualquier cosa. Calibra sobre un conjunto held-out.
- **Sin opción de wake word.** La escucha permanente es un riesgo de privacidad. Añade un gate de wake word (Porcupine u openWakeWord).

## Lánzalo

Guarda como `outputs/skill-voice-assistant-architect.md`. Dadas las restricciones de presupuesto + escala + idioma + cumplimiento, genera una especificación completa del stack.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Simula un turno completo de extremo a extremo con módulos stub e imprime la latencia por etapa.
2. **Intermedio.** Sustituye el stub de STT por un modelo Whisper real sobre un `.wav` pregrabado. Mide el WER y la latencia de extremo a extremo.
3. **Difícil.** Añade tool calling: implementa `get_weather` (cualquier API) y `set_timer`. Encamina el LLM a través de las herramientas y verifica que cuando el usuario dice "pon un temporizador de 5 minutos" se dispara la función correcta y la respuesta hablada lo confirma.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|-----------------------|
| Turno | Ida y vuelta usuario + asistente | Una emisión del usuario acotada por VAD + una respuesta LLM-TTS. |
| Barge-in | Interrupción | El usuario habla mientras el asistente habla; el asistente se detiene. |
| Wake word | "Oye, asistente" | Detector de palabra clave corta; Porcupine, Snowboy, openWakeWord. |
| End-pointing | Fin de turno | Decisión de VAD + silencio mínimo de que el usuario ha terminado. |
| Pre-roll | Búfer previo al habla | Guardar 200-400 ms de audio antes de que se dispare el VAD para evitar el recorte de la primera palabra. |
| Tool call | Invocación de función | El LLM emite JSON; el runtime la despacha; el resultado se reintroduce en el bucle. |

## Lecturas adicionales

- [LiveKit — quickstart de agente de voz](https://docs.livekit.io/agents/) — referencia de nivel de producción.
- [Pipecat — ejemplos de agente de voz](https://github.com/pipecat-ai/pipecat) — framework apto para DIY.
- [OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime) — la ruta gestionada voice-native.
- [Kyutai Moshi](https://github.com/kyutai-labs/moshi) — referencia full-duplex (Lección 15).
- [Porcupine wake-word](https://picovoice.ai/products/porcupine/) — gating por wake word.
- [Anthropic — guía de tool use](https://docs.anthropic.com/en/docs/build-with-claude/tool-use) — function calling para el LLM.