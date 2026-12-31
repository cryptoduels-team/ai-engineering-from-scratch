# Transformers de audio — Arquitectura de Whisper

> El audio es una imagen de la frecuencia a lo largo del tiempo. Whisper es un ViT que consume espectrogramas mel y responde hablando.

**Tipo:** Aprendizaje
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 05 (Transformer completo), Fase 7 · 08 (Encoder-Decoder), Fase 7 · 09 (ViT)
**Tiempo:** ~45 minutos

## El problema

Antes de Whisper (OpenAI, Radford et al. 2022), lo más avanzado en reconocimiento automático del habla (ASR) era wav2vec 2.0 y HuBERT: extractores de características autosupervisados más una cabeza ajustada mediante ajuste fino. Alta calidad, pipelines de datos costosos, frágil ante cambios de dominio. El reconocimiento del habla multilingüe necesitaba modelos separados por familia de lenguas.

Whisper hizo tres apuestas:

1. **Entrenar con todo.** 680.000 horas de audio débilmente etiquetado recopilado de internet en 97 lenguas. Sin corpus académico limpio. Sin etiquetas de fonemas.
2. **Un único modelo multitarea.** Un decoder entrenado conjuntamente en transcripción, traducción, detección de actividad de voz, identificación de idioma y generación de marcas de tiempo mediante tokens de tarea.
3. **Un transformer encoder-decoder estándar.** El encoder consume espectrogramas log-mel. El decoder produce tokens de texto de forma autorregresiva. Sin vocoder, sin CTC, sin HMM.

El resultado: Whisper large-v3 es robusto frente a acentos, ruido y lenguas sin ningún dato limpio etiquetado. Es el front-end de voz por defecto de todos los asistentes de voz open-source y de la mayoría de los comerciales en 2026.

## El concepto

![Whisper: del audio al espectrograma mel, el codificador, el decodificador y el texto](../assets/whisper.svg)

### Paso 1 — remuestreo + ventaneo

Audio a 16 kHz. Se recorta/rellena a 30 segundos. Se calcula el espectrograma log-mel: 80 bandas mel, desplazamiento de 10 ms → ~3.000 tramas × 80 características. Esta es la "imagen de entrada" que ve Whisper.

### Paso 2 — stem convolucional

Dos capas Conv1D con kernel 3 y stride 2 reducen las 3.000 tramas a 1.500. Reducen a la mitad la longitud de la secuencia sin añadir muchos parámetros.

### Paso 3 — encoder

Un encoder transformer de 24 capas (para large) sobre 1.500 pasos de tiempo. Codificación posicional sinusoidal, self-attention, FFN con GELU. Produce 1.500 × 1.280 estados ocultos.

### Paso 4 — decoder

Un decoder transformer de 24 capas. Produce tokens de forma autorregresiva a partir de un vocabulario BPE que es un superconjunto del de GPT-2 con unos pocos tokens especiales propios del audio.

### Paso 5 — tokens de tarea

El prompt del decoder empieza con tokens de control que indican al modelo qué hacer:

```
<|startoftranscript|>  <|en|>  <|transcribe|>  <|0.00|>
```

o

```
<|startoftranscript|>  <|fr|>  <|translate|>   <|0.00|>
```

El modelo fue entrenado con esta convención. La tarea se controla mediante el prefijo. El equivalente en 2026 del instruction-tuning, pero aplicado al habla.

### Paso 6 — salida

Beam search (anchura 5) con umbral de log-prob. Las marcas de tiempo se predicen cada 0,02 segundos de audio cuando el token `<|notimestamps|>` está ausente.

### Tamaños de Whisper

| Modelo | Parámetros | Capas | d_model | Cabezas | VRAM (fp16) |
|--------|--------|--------|---------|-------|-------------|
| Tiny | 39M | 4 | 384 | 6 | ~1 GB |
| Base | 74M | 6 | 512 | 8 | ~1 GB |
| Small | 244M | 12 | 768 | 12 | ~2 GB |
| Medium | 769M | 24 | 1024 | 16 | ~5 GB |
| Large | 1550M | 32 | 1280 | 20 | ~10 GB |
| Large-v3 | 1550M | 32 | 1280 | 20 | ~10 GB |
| Large-v3-turbo | 809M | 32 | 1280 | 20 | ~6 GB (decoder de 4 capas) |

Large-v3-turbo (2024) redujo el decoder de 32 capas a 4. Decodificación 8× más rápida sacrificando <1 punto de WER. Ese desbloqueo de velocidad de decodificación es la razón por la que Whisper-turbo es la opción por defecto para agentes de voz en tiempo real en 2026.

### Lo que Whisper no hace

- Sin diarización (quién está hablando). Para eso, combínalo con pyannote.
- Sin streaming en tiempo real de forma nativa — la ventana de 30 segundos es fija. Los wrappers modernos (`faster-whisper`, `WhisperX`) añaden streaming vía VAD + solapamiento.
- Sin contexto de formato largo más allá de 30 s sin fragmentación externa. Funciona bien en la práctica porque el habla humana rara vez necesita contexto de largo alcance para transcribir.

### Panorama de 2026

| Tarea | Modelo | Notas |
|------|-------|-------|
| ASR en inglés | Whisper-turbo, Moonshine | Moonshine es 4× más rápido en edge |
| ASR multilingüe | Whisper-large-v3 | 97 lenguas |
| ASR en streaming | faster-whisper + VAD | Objetivos de latencia de 150 ms alcanzables |
| TTS | Piper, XTTS-v2, Kokoro | Patrón encoder-decoder, pero con arquitectura tipo Whisper |
| Audio + lenguaje | AudioLM, SeamlessM4T | Tokens de texto + tokens de audio en un solo transformer |

```figure
n5-mel-decode
```

## Constrúyelo

Véase `code/main.py`. No entrenamos Whisper — construimos el pipeline del espectrograma log-mel + el formateador de prompts con tokens de tarea. Esas son las partes que realmente tocas en producción.

### Paso 1: sintetizar audio

Genera una onda senoidal de 1 segundo a 440 Hz muestreada a 16 kHz. 16.000 muestras.

### Paso 2: espectrograma log-mel (simplificado)

El espectrograma mel completo necesita FFT. Hacemos una versión simplificada de framing + energía por trama que muestra el pipeline sin requerir `librosa`:

```python
def frame_signal(x, frame_size=400, hop=160):
    frames = []
    for start in range(0, len(x) - frame_size + 1, hop):
        frames.append(x[start:start + frame_size])
    return frames
```

Trama = 25 ms, hop = 10 ms. Coincide con el ventaneo de Whisper. La energía por trama sustituye a las bandas mel con fines pedagógicos.

### Paso 3: rellenar hasta 30 s

Whisper siempre procesa fragmentos de 30 segundos. Rellena (o recorta) el espectrograma a 3.000 tramas.

### Paso 4: construir los tokens del prompt

```python
def whisper_prompt(lang="en", task="transcribe", timestamps=True):
    tokens = ["<|startoftranscript|>", f"<|{lang}|>", f"<|{task}|>"]
    if not timestamps:
        tokens.append("<|notimestamps|>")
    return tokens
```

Esa es toda la superficie de control de tareas. Un prefijo de 4 tokens.

## Úsalo

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe("meeting.wav", language="en", task="transcribe")
print(result["text"])
print(result["segments"][0]["start"], result["segments"][0]["end"])
```

Más rápido y compatible con OpenAI:

```python
from faster_whisper import WhisperModel
model = WhisperModel("large-v3-turbo", compute_type="int8_float16")
segments, info = model.transcribe("meeting.wav", vad_filter=True)
for s in segments:
    print(f"{s.start:.2f} - {s.end:.2f}: {s.text}")
```

**Cuándo elegir Whisper en 2026:**

- ASR multilingüe con un solo modelo.
- Transcripción robusta de audio ruidoso y diverso.
- ASR para investigación / prototipos — el punto de partida más rápido.

**Cuándo elegir otra cosa:**

- Streaming con latencia ultrabaja en edge — Moonshine supera a Whisper con calidad equivalente.
- IA conversacional en tiempo real que necesita <200 ms — ASR en streaming dedicado.
- Diarización de hablantes — Whisper no hace esto; añade pyannote.

## Pásalo a producción

Véase `outputs/skill-asr-configurator.md`. La skill elige un modelo ASR, parámetros de decodificación y un pipeline de preprocesamiento para una nueva aplicación de voz.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Comprueba que el número de tramas para una señal de 1 segundo a 16 kHz con hop de 10 ms es de ~100 tramas. Para 30 segundos: ~3.000 tramas.
2. **Medio.** Construye el espectrograma log-mel completo usando `numpy.fft`. Verifica que las 80 bandas mel coinciden con `librosa.feature.melspectrogram(n_mels=80)` dentro del error numérico.
3. **Difícil.** Implementa inferencia en streaming: divide el audio en ventanas de 10 s con solapamiento de 2 s, ejecuta Whisper sobre cada fragmento y combina las transcripciones. Mide la tasa de error de palabra (WER) frente a una sola pasada en una muestra de podcast de 5 minutos.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Espectrograma mel | "Imagen de audio" | Representación 2D: bandas de frecuencia en un eje, tramas temporales en el otro; energía escalada logarítmicamente por celda. |
| Log-mel | "Lo que ve Whisper" | Espectrograma mel pasado por log; aproxima la percepción humana de la sonoridad. |
| Trama | "Una porción temporal" | Ventana de 25 ms de muestras; se solapan con un desplazamiento de 10 ms. |
| Token de tarea | "Prefijo de prompt para el habla" | Tokens especiales como `<\|transcribe\|>` / `<\|translate\|>` en el prompt del decoder. |
| Detección de actividad de voz (VAD) | "Encontrar el habla" | Compuerta que elimina el silencio antes del ASR; reduce el coste enormemente. |
| CTC | "Connectionist Temporal Classification" | Pérdida clásica de ASR para entrenamiento sin alineación; Whisper NO la usa. |
| Whisper-turbo | "Decoder pequeño, encoder completo" | Encoder de large-v3 + decoder de 4 capas; decodificación 8× más rápida. |
| Faster-whisper | "El wrapper de producción" | Reimplementación en CTranslate2; cuantización int8; 4× más rápido que la referencia de OpenAI. |

## Lecturas adicionales

- [Radford et al. (2022). Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) — el paper de Whisper.
- [OpenAI Whisper repo](https://github.com/openai/whisper) — código de referencia + pesos del modelo. Lee `whisper/model.py` para ver el stem Conv1D + encoder + decoder de arriba abajo en ~400 líneas.
- [OpenAI Whisper — `whisper/decoding.py`](https://github.com/openai/whisper/blob/main/whisper/decoding.py) — la lógica de beam search + tokens de tarea descrita en los pasos 5–6 está aquí; 500 líneas, totalmente legibles.
- [Baevski et al. (2020). wav2vec 2.0: A Framework for Self-Supervised Learning of Speech Representations](https://arxiv.org/abs/2006.11477) — precursor; sus características siguen siendo SOTA en algunos escenarios.
- [SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) — wrapper de producción, 4× más rápido que la referencia.
- [Jia et al. (2024). Moonshine: Speech Recognition for Live Transcription and Voice Commands](https://arxiv.org/abs/2410.15608) — ASR para edge de 2024, con arquitectura tipo Whisper pero más pequeño.
- [Blog de HuggingFace — "Fine-Tune Whisper For Multilingual ASR with 🤗 Transformers"](https://huggingface.co/blog/fine-tune-whisper) — la receta canónica de ajuste fino, que incluye el preprocesador de espectrograma mel y el manejo de tokens de marca de tiempo.
- [HuggingFace `modeling_whisper.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/whisper/modeling_whisper.py) — implementación completa (encoder, decoder, cross-attention, generación) que refleja el diagrama de arquitectura de la lección.