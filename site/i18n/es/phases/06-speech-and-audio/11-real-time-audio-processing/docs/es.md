# Procesamiento de audio en tiempo real

> Los pipelines por lotes procesan un archivo. Los pipelines en tiempo real procesan los próximos 20 milisegundos antes de que lleguen los 20 siguientes. Toda IA conversacional, estudio de radiodifusión y bot de telefonía vive y muere por este presupuesto de latencia.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 6 · 02 (Espectrogramas), Fase 6 · 04 (ASR), Fase 6 · 07 (TTS)
**Tiempo:** ~75 minutos

## El problema

Quieres un asistente de voz que se sienta vivo. La latencia humana de alternancia de turnos en conversación es de ~230 ms (del silencio a la respuesta). Por encima de 500 ms se siente robótico; por encima de 1500 ms se siente roto. El presupuesto para un ciclo completo de **escuchar → entender → responder → hablar** en 2026 es:

| Etapa | Presupuesto |
|-------|-------------|
| Micrófono → búfer | 20 ms |
| VAD | 10 ms |
| ASR (en streaming) | 150 ms |
| LLM (primer token) | 100 ms |
| TTS (primer fragmento) | 100 ms |
| Renderizado → altavoz | 20 ms |
| **Total** | **~400 ms** |

Moshi (Kyutai, 2024) registró 200 ms en dúplex completo. GPT-4o-realtime (2024) ronda los ~320 ms. Los pipelines en cascada de 2022 salían con 2500 ms. La mejora de 10× vino de tres técnicas: (1) streaming en todas las etapas, (2) pipelining asíncrono con resultados parciales, (3) generación interrumpible.

## El concepto

![Procesamiento continuo de audio con búfer circular, detección de voz y gestión de interrupciones](../assets/real-time.svg)

**Trama / fragmento / ventana.** El audio en tiempo real fluye en bloques de tamaño fijo. Elección común: 20 ms (320 muestras a 16 kHz). Todo lo de aguas abajo debe seguir esa cadencia.

**Búfer circular.** Búfer circular de tamaño fijo. El hilo productor escribe nuevas tramas y el hilo consumidor lee. Evita asignaciones en la ruta caliente. Tamaño ≈ latencia máxima × frecuencia de muestreo; un anillo a 16 kHz de 2 segundos = 32 000 muestras.

**VAD (Voice Activity Detection).** Bloquea el trabajo de aguas abajo cuando nadie habla. Silero VAD 4.0 (2024) tarda <1 ms por trama de 30 ms en CPU. `webrtcvad` es la alternativa más antigua.

**ASR en streaming.** Modelos que emiten transcripciones parciales a medida que llega el audio. Parakeet-CTC-0.6B en modo streaming (NeMo, 2024) consigue un WER de 2–5 % con 320 ms de latencia. Whisper-Streaming (Macháček et al., 2023) fragmenta Whisper para lograr un casi-streaming con ~2 s de latencia.

**Interrupción.** Cuando el usuario habla mientras el asistente está hablando, debes (a) detectar el barge-in, (b) detener el TTS, (c) descartar lo que reste de la salida del LLM. Todo en menos de 100 ms, o el usuario percibe un asistente sordo.

**Transporte WebRTC con Opus.** Tramas de 20 ms, 48 kHz, bitrate adaptativo de 8–128 kbps. El estándar para navegador y móvil. LiveKit, Daily.co y Pion son los stacks de 2026 para construir apps de voz.

**Búfer de jitter.** Los paquetes de red llegan fuera de orden o tarde. El búfer de jitter los reordena y suaviza; demasiado pequeño → huecos audibles, demasiado grande → latencia. Lo típico: 60–80 ms.

### Problemas comunes

- **Contención de hilos.** El GIL de Python + modelos pesados pueden dejar sin recursos al hilo de audio. Usa una biblioteca de audio con callbacks en C (sounddevice, PortAudio) y mantén Python fuera de la ruta caliente.
- **Latencia de conversión de frecuencia de muestreo.** Remuestrear dentro del pipeline añade 5–20 ms. O remuestreas de antemano, o usas un remuestreador de latencia cero (PolyPhase, `soxr_hq`).
- **Calentamiento del TTS.** Incluso un TTS rápido como Kokoro tiene un calentamiento de 100–200 ms en la primera petición. Guarda el modelo en caché y caliéntalo con una ejecución de prueba antes del primer turno real.
- **Cancelación de eco.** Sin AEC, la salida del TTS vuelve a entrar por el micrófono y dispara el ASR con la voz del propio bot. WebRTC AEC3 es la opción por defecto en código abierto.

```figure
nyquist-aliasing
```

## Constrúyelo

### Paso 1: búfer circular

```python
import collections

class RingBuffer:
    def __init__(self, capacity):
        self.buf = collections.deque(maxlen=capacity)
    def write(self, frame):
        self.buf.extend(frame)
    def read(self, n):
        return [self.buf.popleft() for _ in range(min(n, len(self.buf)))]
    def level(self):
        return len(self.buf)
```

La capacidad determina la latencia máxima de buffering. 32 000 muestras a 16 kHz = 2 s.

### Paso 2: compuerta de VAD

```python
def simple_energy_vad(frame, threshold=0.01):
    return sum(x * x for x in frame) / len(frame) > threshold ** 2
```

Sustitúyelo por Silero VAD en producción:

```python
import torch
vad, _ = torch.hub.load("snakers4/silero-vad", "silero_vad")
is_speech = vad(torch.tensor(frame), 16000).item() > 0.5
```

### Paso 3: ASR en streaming

```python
# Parakeet-CTC-0.6B streaming via NeMo
from nemo.collections.asr.models import EncDecCTCModelBPE
asr = EncDecCTCModelBPE.from_pretrained("nvidia/parakeet-ctc-0.6b")
# chunk_ms=320 ms, look_ahead_ms=80 ms
for chunk in audio_stream():
    partial_text = asr.transcribe_streaming(chunk)
    print(partial_text, end="\r")
```

### Paso 4: manejador de interrupciones

```python
class Dialog:
    def __init__(self):
        self.tts_task = None

    def on_user_speech(self, frame):
        if self.tts_task and not self.tts_task.done():
            self.tts_task.cancel()   # interrupción del usuario
        # luego envíalo al reconocimiento de voz en tiempo real

    def on_final_user_utterance(self, text):
        self.tts_task = asyncio.create_task(self.reply(text))

    async def reply(self, text):
        async for tts_chunk in llm_then_tts(text):
            speaker.write(tts_chunk)
```

Depende de E/S asíncrona y de un streaming de TTS cancelable. En WebRTC, hacer peerconnection.stop() sobre la pista de audio es la forma canónica.

## Úsalo

El stack de 2026:

| Capa | Elección |
|------|----------|
| Transporte | LiveKit (WebRTC) o Pion (Go) |
| VAD | Silero VAD 4.0 |
| ASR en streaming | Parakeet-CTC-0.6B o Whisper-Streaming |
| Primer token del LLM | Groq, Cerebras, vLLM-streaming |
| TTS en streaming | Kokoro o ElevenLabs Turbo v2.5 |
| Cancelación de eco | WebRTC AEC3 |
| Nativo extremo a extremo | OpenAI Realtime API o Moshi |

## Errores frecuentes

- **Buffering de 500 ms por seguridad.** El búfer *es* tu suelo de latencia. Redúcelo.
- **No fijar la afinidad de los hilos.** Un callback de audio en un hilo con prioridad por debajo de la UI = glitches bajo carga.
- **Fragmentos de TTS demasiado pequeños.** Los fragmentos de menos de 200 ms hacen audibles los artefactos del vocoder. El punto óptimo está en los fragmentos de 320 ms.
- **No usar búfer de jitter.** Las redes reales tienen jitter; sin suavizado aparecen chasquidos.
- **Manejo de errores de un solo intento.** Los pipelines de audio deben ser a prueba de cuelgues. Una excepción mata la sesión.

## Ponlo en producción

Guarda como `outputs/skill-realtime-designer.md`. Diseña un pipeline de audio en tiempo real con presupuestos de latencia concretos por etapa.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Simula un búfer circular + VAD por energía; imprime las latencias por etapa para un flujo ficticio de 10 segundos.
2. **Intermedio.** Usando `sounddevice`, construye un bucle de paso directo (passthrough) que procese tu micrófono en tramas de 20 ms e imprima el estado del VAD en cada trama.
3. **Difícil.** Construye una prueba de eco en dúplex completo con `aiortc`: navegador → WebRTC → Python → WebRTC → navegador. Mide la latencia de extremo a extremo (glass-to-glass) con un pulso de 1 kHz.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|---------|----------------------|------------------------------|
| Búfer circular | La cola circular | FIFO de tamaño fijo, sin bloqueos (o con bloqueo SPSC), para tramas de audio. |
| VAD | Compuerta de silencio | Modelo o heurística que distingue voz de no voz. |
| ASR en streaming | STT en tiempo real | Emite texto parcial a medida que llega el audio; anticipación acotada. |
| Búfer de jitter | El suavizador de red | Cola que reordena los paquetes que llegan fuera de orden; lo típico: 60–80 ms. |
| AEC | Cancelación de eco | Sustrae la ruta de retroalimentación de altavoz a micrófono. |
| Barge-in | Interrupción del usuario | El sistema detecta habla del usuario a mitad del TTS; debe cancelar la reproducción. |
| Dúplex completo (full duplex) | Ambos sentidos a la vez | El usuario y el bot pueden hablar al mismo tiempo; Moshi es full duplex. |

## Lecturas adicionales

- [Macháček et al. (2023). Whisper-Streaming](https://arxiv.org/abs/2307.14743) — Whisper fragmentado, casi en streaming.
- [Kyutai (2024). Moshi](https://kyutai.org/Moshi.pdf) — dúplex completo con 200 ms de latencia.
- [LiveKit Agents framework (2024)](https://docs.livekit.io/agents/) — orquestación de agentes de audio en producción.
- [Repositorio de Silero VAD](https://github.com/snakers4/silero-vad) — VAD por debajo de 1 ms, Apache 2.0.
- [Artículo de WebRTC AEC3](https://webrtc.googlesource.com/src/+/main/modules/audio_processing/aec3/) — cancelación de eco en código abierto.