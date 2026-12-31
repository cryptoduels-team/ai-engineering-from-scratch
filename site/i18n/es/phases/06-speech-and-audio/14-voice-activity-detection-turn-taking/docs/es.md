# Detección de actividad de voz y toma de turnos — Silero, Cobra y el truco del flush

> Todo agente de voz vive o muere según dos decisiones: ¿está hablando el usuario ahora, y ya terminó? El VAD responde a la primera. La detección de turnos (VAD + margen de silencio + modelo de endpoint semántico) responde a la segunda. Si te equivocas en cualquiera de las dos, tu asistente corta a los usuarios o no se calla nunca.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 11 (Audio en tiempo real), Fase 6 · 12 (Asistente de voz)
**Tiempo:** ~45 minutos

## El problema

Tres decisiones distintas que un agente de voz toma en cada fragmento de 20 ms:

1. **¿Es este frame voz?** — VAD. Binario, por frame.
2. **¿Ha iniciado el usuario una nueva locución?** — detección de onset.
3. **¿Ha terminado el usuario?** — end-pointing (fin de turno).

La respuesta ingenua (umbral de energía) falla con cualquier ruido: tráfico, teclados, murmullo de multitud. La respuesta de 2026: Silero VAD (abierto, entrenado con deep learning) + un modelo de detección de turnos (endpointing semántico) + un margen de silencio calibrado con el VAD.

## El concepto

![Detección de voz en cascada: energía, Silero, detector de fin de turno y vaciado del búfer](../assets/vad-turn-taking.svg)

### La cascada de VAD de tres niveles

**Nivel 1: filtro de energía.** El más barato. Umbral de RMS a -40 dBFS. Filtra el silencio obvio, pero se dispara con cualquier ruido por encima del umbral.

**Nivel 2: Silero VAD** (2020-2026, MIT). 1 millón de parámetros. Entrenado con más de 6000 idiomas. Corre en ~1 ms por fragmento de 30 ms en un solo hilo de CPU. 87.7% TPR a 5% FPR. El predeterminado de código abierto.

**Nivel 3: detector semántico de turnos.** El modelo de detección de turnos de LiveKit (2024-2026) o tu propio clasificador pequeño. Distingue una "pausa a media frase" de un "ya terminé de hablar". Usa contexto lingüístico (entonación + palabras recientes), no solo el silencio.

### Parámetros clave y sus valores por defecto

- **Umbral.** Silero devuelve una probabilidad; clasifica como voz con &gt; 0.5 (por defecto) o &gt; 0.3 (sensible). Un umbral más bajo = menos recortes de la primera palabra, más falsos positivos.
- **Duración mínima de voz.** Rechaza voz de menos de 250 ms — normalmente toses o ruido de silla.
- **Margen de silencio (end-pointing).** Después de que el VAD vuelva a 0, espera 500-800 ms antes de declarar fin de turno. Demasiado corto → interrumpes al usuario. Demasiado largo → se siente lento.
- **Búfer de pre-roll.** Conserva 300-500 ms de audio antes de que se dispare el VAD. Evita que el "hola" inicial se recorte.

### El truco del flush (Kyutai 2025)

Los modelos STT en streaming tienen un retardo de look-ahead (500 ms para Kyutai STT-1B, 2.5 s para STT-2.6B). Normalmente esperarías ese tiempo tras el fin de habla para obtener la transcripción. Truco del flush: cuando el VAD marca el fin de habla, **envía una señal de flush al STT** que fuerza la salida inmediata. El STT procesa a ~4× tiempo real, así que el búfer de 500 ms se completa en ~125 ms.

Extremo a extremo: VAD de 125 ms + STT con flush = latencia conversacional.

### Comparación de VAD en 2026

| VAD | TPR @ 5% FPR | Latencia | Licencia |
|-----|--------------|---------|---------|
| WebRTC VAD (Google, 2013) | 50.0% | 30 ms | BSD |
| Silero VAD (2020-2026) | 87.7% | ~1 ms | MIT |
| Cobra VAD (Picovoice) | 98.9% | ~1 ms | comercial |
| pyannote segmentation | 95% | ~10 ms | tipo MIT |

Silero es el predeterminado correcto. Cobra es la mejora de cumplimiento / precisión. Un VAD solo de energía no tiene cabida en producción en 2026.

```figure
sp-vad-cascade
```

## Constrúyelo

### Paso 1: el filtro de energía

```python
def energy_vad(chunk, threshold_dbfs=-40.0):
    rms = (sum(x * x for x in chunk) / len(chunk)) ** 0.5
    dbfs = 20.0 * math.log10(max(rms, 1e-10))
    return dbfs > threshold_dbfs
```

### Paso 2: Silero VAD en Python

```python
from silero_vad import load_silero_vad, get_speech_timestamps

vad = load_silero_vad()
audio = torch.tensor(waveform_16k, dtype=torch.float32)
segments = get_speech_timestamps(
    audio, vad, sampling_rate=16000,
    threshold=0.5,
    min_speech_duration_ms=250,
    min_silence_duration_ms=500,
    speech_pad_ms=300,
)
for s in segments:
    print(f"{s['start']/16000:.2f}s - {s['end']/16000:.2f}s")
```

### Paso 3: máquina de estados de fin de turno

```python
class TurnDetector:
    def __init__(self, silence_hangover_ms=500, min_speech_ms=250):
        self.state = "idle"
        self.speech_ms = 0
        self.silence_ms = 0
        self.silence_hangover_ms = silence_hangover_ms
        self.min_speech_ms = min_speech_ms

    def update(self, is_speech, chunk_ms=20):
        if is_speech:
            self.speech_ms += chunk_ms
            self.silence_ms = 0
            if self.state == "idle" and self.speech_ms >= self.min_speech_ms:
                self.state = "speaking"
                return "START"
        else:
            self.silence_ms += chunk_ms
            if self.state == "speaking" and self.silence_ms >= self.silence_hangover_ms:
                self.state = "idle"
                self.speech_ms = 0
                return "END"
        return None
```

### Paso 4: esqueleto del truco del flush

```python
def flush_on_end(stt_client, audio_buffer):
    stt_client.send_audio(audio_buffer)
    stt_client.send_flush()
    return stt_client.recv_transcript(timeout_ms=150)
```

Para que esto funcione, el STT (Kyutai, Deepgram, AssemblyAI) debe soportar flush. Whisper en streaming no: es por bloques y siempre espera fragmentos.

## Úsalo

| Situación | Elección de VAD |
|-----------|-----------|
| Abierto, rápido, general | Silero VAD |
| Centro de llamadas comercial | Cobra VAD |
| En el dispositivo (móvil) | Silero VAD ONNX |
| Investigación / diarización | pyannote segmentation |
| Respaldo con cero dependencias | WebRTC VAD (legacy) |
| Se necesita calidad de fin de turno | Silero + LiveKit turn-detector en capas |

Regla general: nunca pongas en producción un VAD solo de energía salvo que de verdad no tengas otra opción.

## Errores comunes

- **Umbral fijo.** Funciona en silencio, falla con ruido. O calibras en el dispositivo o cambias a Silero.
- **Margen de silencio demasiado corto.** El agente interrumpe a media frase. 500-800 ms es el punto óptimo para el habla conversacional.
- **Margen demasiado largo.** Da sensación de lentitud. Haz pruebas A/B con los usuarios objetivo.
- **Sin búfer de pre-roll.** Se pierden los primeros 200-300 ms del audio del usuario. Mantén siempre un pre-roll continuo.
- **Ignorar el endpointing semántico.** "Hmm, déjame pensar..." contiene pausas largas. Los usuarios odian que los corten a mitad de una idea. Usa el turn-detector de LiveKit u otro similar.

## A producción

Guarda como `outputs/skill-vad-tuner.md`. Elige el modelo de VAD, el umbral, el margen, el pre-roll y la estrategia de detección de turnos para una carga de trabajo.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Simula una secuencia de voz + silencio + voz + toses y prueba los tres niveles de VAD.
2. **Intermedio.** Instala `silero-vad`, procesa una grabación de 5 minutos, ajusta el umbral para minimizar tanto los recortes de la primera palabra como las activaciones falsas. Reporta precisión/recall.
3. **Difícil.** Construye un mini detector de turnos: Silero VAD + un MLP de 3 capas sobre los embeddings de las últimas 10 palabras (usa sentence-transformers). Entrena con un dataset de fin de turno etiquetado a mano. Supera al Silero en solitario con un 10% más de F1.

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|-----------------|-----------------------|
| VAD | Detector de voz | Binario por frame: ¿es esto voz? |
| Detección de turnos | End-pointing | VAD + margen de silencio + endpoint semántico. |
| Margen de silencio | Espera tras el habla | Tiempo que se espera antes de declarar el fin de turno; 500-800 ms. |
| Pre-roll | Búfer previo al habla | Conserva 300-500 ms de audio antes de que se dispare el VAD. |
| Truco del flush | Hack de Kyutai | VAD → flush-STT → 125 ms en lugar de 500 ms de retardo. |
| Endpoint semántico | "¿De verdad querían parar?" | Clasificador de ML que mira las palabras, no solo el silencio. |
| TPR @ FPR 5% | Punto de la ROC | Benchmark estándar de VAD; 87.7% para Silero, 50% WebRTC. |

## Lecturas adicionales

- [Silero VAD](https://github.com/snakers4/silero-vad) — el VAD abierto de referencia.
- [Picovoice Cobra VAD](https://picovoice.ai/products/voice/voice-activity-detection/) — el líder comercial en precisión.
- [Kyutai — Unmute + truco del flush](https://kyutai.org/stt) — el truco de ingeniería de menos de 200 ms.
- [LiveKit — detección de turnos](https://docs.livekit.io/agents/logic/turns/) — endpointing semántico en producción.
- [WebRTC VAD](https://webrtc.googlesource.com/src/) — la línea base heredada.
- [pyannote segmentation](https://github.com/pyannote/pyannote-audio) — segmentación con calidad de diarización.