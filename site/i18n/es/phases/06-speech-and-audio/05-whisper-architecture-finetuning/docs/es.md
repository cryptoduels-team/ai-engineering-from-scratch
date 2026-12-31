# Whisper: arquitectura y ajuste fino

> Whisper es un encoder-decoder transformer de ventana de 30 segundos, entrenado con 680k horas de pares audio-texto multilingües débilmente supervisados. Una arquitectura, múltiples tareas, robusto en 99 idiomas. El ASR de referencia de 2026.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 04 (ASR), Fase 5 · 10 (Atención), Fase 7 · 05 (Transformer completo)
**Tiempo:** ~75 minutos

## El problema

Whisper, lanzado por OpenAI en septiembre de 2022, fue el primer modelo de ASR que se distribuyó como producto de consumo: pegas audio, obtienes texto, 99 idiomas, robusto al ruido, corre en un portátil. Para 2024 OpenAI había publicado las variantes Large-v3 y Turbo; para 2026, Whisper es el baseline por defecto para todo, desde transcripción de podcasts hasta asistentes de voz y subtítulos de YouTube.

Pero Whisper no es un pipeline que puedas tratar como caja negra para siempre. El domain shift lo mata — jerga técnica, acentos de los hablantes, nombres propios, clips cortos, silencio. Necesitas saber:

1. Qué es realmente por dentro.
2. Cómo darle correctamente audio por chunks, en streaming o de formato largo (long-form).
3. Cuándo hacer ajuste fino y cómo.

## El concepto

![Whisper: codificador, decodificador, tareas, inferencia por fragmentos y ajuste fino](../assets/whisper.svg)

**Arquitectura.** Encoder-decoder transformer estándar.

- Entrada: espectrograma log-mel de 30 segundos, 80 mels, hop de 10 ms → 3000 frames. Los clips más cortos se rellenan con ceros; los más largos se dividen en chunks.
- Encoder: conv-downsample (stride 2) + `N` bloques transformer. Para Large-v3: 32 capas, 1280 de dimensión, 20 cabezas.
- Decoder: `N` bloques transformer con self-attn causal + cross-attn a la salida del encoder. Mismo tamaño que el encoder.
- Salida: tokens BPE sobre un vocabulario de 51.865 tokens.

Large-v3 tiene 1.55B de parámetros. Turbo usa un decoder de 4 capas (antes 32), recortando la latencia 8× con un impacto de <1% en el WER.

**El formato del prompt.** Whisper es un modelo multitarea guiado por tokens especiales en el prompt del decoder:

```
<|startoftranscript|><|en|><|transcribe|><|notimestamps|> Hello world.<|endoftext|>
```

- `<|en|>`: etiqueta de idioma; nombra el idioma hablado en el audio. Si la omites, Whisper detecta primero el idioma.
- `<|transcribe|>` o `<|translate|>`: etiqueta de tarea; transcribir el habla en su idioma de origen, o traducirla a texto en inglés.
- `<|notimestamps|>`: omitir timestamps a nivel de palabra (más rápido).

El prompt es lo que permite a un solo modelo hacer muchas tareas. Cambia `<|en|>` por `<|fr|>` y transcribe francés.

**Ventana de 30 segundos.** Todo está atado a 30 segundos. Los clips más largos requieren chunking; los más cortos se rellenan. Las ventanas no se procesan en streaming de forma nativa — por eso existen WhisperX, Whisper-Streaming y faster-whisper.

**Normalización log-mel.** `(log_mel - mean) / std`, donde las estadísticas provienen del propio corpus de entrenamiento de Whisper. *Debes* usar el preprocesamiento de Whisper (`whisper.audio.log_mel_spectrogram`), no `librosa.feature.melspectrogram`.

### Variantes en 2026

| Variante | Parámetros | Latencia (A100) | WER (LibriSpeech-clean) |
|---------|--------|----------------|------------------------|
| Tiny | 39M | 1× tiempo real | 5.4% |
| Base | 74M | 1× | 4.1% |
| Small | 244M | 1× | 3.0% |
| Medium | 769M | 1× | 2.7% |
| Large-v3 | 1.55B | 2× | 1.8% |
| Large-v3-turbo | 809M | 8× | 1.58% |
| Whisper-Streaming (2024) | 1.55B | streaming | 2.0% |

### Ajuste fino

Flujo de trabajo canónico en 2026:

1. Recolecta de 10–100 horas de audio del dominio objetivo con transcripciones alineadas.
2. Ejecuta `transformers.Seq2SeqTrainer` con el callback `generate_with_loss`.
3. Eficiente en parámetros: LoRA sobre `q_proj`, `k_proj` y `v_proj` de las capas de atención reduce la memoria de GPU 4× con un coste de <0.3 en WER.
4. Congela el encoder si tienes menos de 10 horas. Ajusta solo el decoder.
5. Usa el tokenizador y el formato de prompt propios de Whisper; nunca cambies de tokenizador.

Resultados de la comunidad: ajuste fino de Medium con 20 horas de dictado médico reduce el WER de 12% a 4.5% en vocabulario médico. Ajuste fino de Turbo con 4 horas de islandés reduce el WER de 18% a 6%.

```figure
sp-asr-attention
```

## Constrúyelo

### Paso 1: ejecuta Whisper tal cual

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe(
    "clip.wav",
    language="en",
    task="transcribe",
    temperature=0.0,
    condition_on_previous_text=False,  # prevents runaway repetition
)
print(result["text"])
for seg in result["segments"]:
    print(f"[{seg['start']:.2f}–{seg['end']:.2f}] {seg['text']}")
```

Valores por defecto clave que siempre deberías sobrescribir: `temperature=0.0` (el muestreo por defecto recorre la cadena de fallback 0.0 → 0.2 → 0.4 …), `condition_on_previous_text=False` (evita el problema de alucinación en cascada) y `no_speech_threshold=0.6` (detección de silencio).

### Paso 2: audio largo por chunks

```python
# En 2026, whisperx es la referencia para audio largo con marcas de tiempo por palabra
import whisperx
model = whisperx.load_model("large-v3-turbo", device="cuda", compute_type="float16")
segments = model.transcribe("1hour.mp3", batch_size=16, chunk_size=30)
```

WhisperX añade (1) gating con Silero VAD, (2) alineación a nivel de palabra vía wav2vec 2.0, (3) diarización vía `pyannote.audio`. El caballo de batalla de 2026 para transcripción en producción.

### Paso 3: ajuste fino con LoRA

```python
from transformers import WhisperForConditionalGeneration, WhisperProcessor
from peft import LoraConfig, get_peft_model

model = WhisperForConditionalGeneration.from_pretrained("openai/whisper-large-v3-turbo")
lora = LoraConfig(
    r=16, lora_alpha=32, target_modules=["q_proj", "v_proj"],
    lora_dropout=0.1, bias="none", task_type="SEQ_2_SEQ_LM",
)
model = get_peft_model(model, lora)
# model.print_trainable_parameters()  -> ~3M entrenables / 809M en total
```

Luego, el bucle estándar de Trainer. Checkpoint cada 1000 pasos. Evalúa con WER sobre datos held-out.

### Paso 4: inspecciona qué aprende cada capa

```python
# Extrae los pesos de atención cruzada durante la decodificación para ver a qué presta atención el decodificador.
with torch.inference_mode():
    out = model.generate(
        input_features=features,
        return_dict_in_generate=True,
        output_attentions=True,
    )
# out.cross_attentions: capa × cabeza × paso × src_len
```

Visualiza con un heatmap — verás una alineación diagonal a medida que los pasos del decoder recorren los frames del encoder. Esa diagonal es la noción de timestamps de palabra que tiene Whisper.

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Inglés general, offline | Large-v3-turbo vía `whisperx` |
| Móvil / edge | Whisper-Tiny cuantizado (int8) o Moonshine |
| Long-form multilingüe | Large-v3 vía `whisperx` + diarización |
| Idioma con pocos recursos | Ajuste fino de Medium o Turbo con LoRA |
| Streaming (latencia de 2 s) | Whisper-Streaming o Parakeet-TDT |
| Timestamps a nivel de palabra | WhisperX (alineación forzada vía wav2vec 2.0) |

`faster-whisper` (backend CTranslate2) es el runtime de inferencia CPU+GPU más rápido de 2026 — 4× más rápido que la versión vanilla con salida idéntica.

## Errores que aún llegan a producción en 2026

- **Texto alucinado en silencio.** Whisper, entrenado sobre subtítulos, incluye "Thanks for watching!", "Subscribe!", letras de canciones. Siempre aplica gating con VAD antes de llamar.
- **Cascada de `condition_on_previous_text`.** Una alucinación contamina las ventanas siguientes. Configura `False` salvo que necesites fluidez entre chunks.
- **Relleno de clips cortos.** Un clip de 2 segundos rellenado a 30 segundos puede alucinar en el silencio final. Usa `pad=False` o aplica gating con VAD.
- **Estadísticas mel erróneas.** Usar los mels de librosa en lugar de los de Whisper produce salida casi aleatoria. Usa `whisper.audio.log_mel_spectrogram`.

## Entrégalo

Guarda como `outputs/skill-whisper-tuner.md`. Diseña un pipeline de ajuste fino o de inferencia de Whisper para un dominio dado.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Tokeniza un prompt al estilo Whisper, calcula los presupuestos de shapes decodificadas e imprime el plan de chunks para un clip de 10 minutos.
2. **Intermedio.** Instala `faster-whisper`, transcribe un podcast de 10 minutos y compara el WER contra una transcripción humana. Prueba `language="auto"` frente a `language="en"` forzado.
3. **Difícil.** Usando HF `datasets`, elige un idioma con el que Whisper tenga dificultades (p. ej., urdu), haz ajuste fino de Medium con LoRA durante 2 épocas sobre 2 horas y reporta el delta de WER.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Ventana de 30 s | El límite de Whisper | Tope duro de entrada; divide en chunks el audio más largo. |
| SOT | Inicio de transcripción | `<\|startoftranscript\|>` inicia el prompt del decoder. |
| Token de timestamps | Alineación temporal | Cada offset de 0.02 s es un token especial en el vocabulario de 51k. |
| Turbo | La variante rápida | 4 capas en el decoder, 8× más rápido, empeoramiento de WER <1%. |
| WhisperX | El wrapper de long-form | VAD + Whisper + alineación wav2vec + diarización. |
| Ajuste fino con LoRA | Ajuste eficiente | Añade adaptadores de bajo rango a la atención; entrena ~0.3% de los parámetros. |
| Alucinación | El fallo silencioso | Whisper produce inglés fluido a partir de ruido/silencio. |

## Lecturas adicionales

- [Radford et al. (2022). Paper de Whisper](https://arxiv.org/abs/2212.04356) — la arquitectura y la receta de entrenamiento originales.
- [OpenAI (2024). Lanzamiento de Whisper Large-v3-turbo](https://github.com/openai/whisper/discussions/2363) — decoder de 4 capas, aceleración de 8×.
- [Bain et al. (2023). WhisperX](https://arxiv.org/abs/2303.00747) — long-form, alineado por palabra, con diarización.
- [Systran — repositorio faster-whisper](https://github.com/SYSTRAN/faster-whisper) — con backend CTranslate2, 4× más rápido.
- [HuggingFace — tutorial de ajuste fino de Whisper](https://huggingface.co/blog/fine-tune-whisper) — guía canónica de LoRA / ajuste fino completo.