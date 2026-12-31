# Reconocimiento de voz (ASR) — CTC, RNN-T, Atención

> El reconocimiento de voz es clasificación de audio en cada paso temporal, unido por un modelo de secuencia que conoce el inglés y el silencio. CTC, RNN-T y atención son las tres maneras de hacerlo. Elige una y entiende por qué.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 02 (Espectrogramas y Mel), Fase 5 · 08 (CNNs y RNNs para texto), Fase 5 · 10 (Atención)
**Tiempo:** ~45 minutos

## El problema

Tienes un clip de 10 segundos a 16 kHz. Quieres una cadena: "turn on the kitchen lights". El desafío es estructural: los frames de audio no se alinean uno a uno con los caracteres. La palabra "okay" puede durar 200 ms o 1200 ms. El silencio puntúa el enunciado. Algunos fonemas son más largos que otros. El número de tokens de salida no se conoce de antemano.

Tres formulaciones resuelven esto:

1. **CTC (Connectionist Temporal Classification).** Emite probabilidades de token por frame, incluido un *blank* especial. Colapsa repeticiones y blanks al decodificar. No autorregresivo, rápido. Lo usan wav2vec 2.0, MMS.
2. **RNN-T (Recurrent Neural Network Transducer).** Una red conjunta predice el siguiente token dado el frame del encoder y los tokens anteriores. Admite streaming. Lo usan el ASR en el dispositivo de Google y NVIDIA Parakeet.
3. **Encoder-decoder con atención.** El encoder comprime el audio en estados ocultos; el decoder hace cross-attention sobre él para generar tokens de forma autorregresiva. Lo usan Whisper, SeamlessM4T.

En 2026, el WER SOTA en LibriSpeech test-clean es de 1.4% (Parakeet-TDT-1.1B, NVIDIA) y 1.58% (Whisper-Large-v3-turbo). Las diferencias son mínimas; las diferencias de despliegue son enormes.

## El concepto

![Tres métodos de reconocimiento del habla: CTC, RNN-T y codificador-decodificador con atención](../assets/asr-formulations.svg)

**Intuición de CTC.** Supón que el encoder produce `T` distribuciones a nivel de frame sobre `V+1` tokens (V caracteres + blank). Para una cadena objetivo `y` de longitud `U < T`, cualquier alineación de frames que colapse a `y` es válida. La pérdida CTC suma sobre todas esas alineaciones. Inferencia: argmax por frame, colapsar repeticiones, eliminar blanks.

Ventajas: no autorregresivo, admite streaming, cero lookahead. Desventaja: el *supuesto de independencia condicional* — cada predicción por frame es independiente de las demás, así que no hay un modelo de lenguaje interno. Se corrige con un LM externo mediante beam search o shallow fusion.

**Intuición de RNN-T.** Añade una red *predictor* que produce el embedding del historial de tokens y un *joiner* que combina el estado del predictor con el frame del encoder en una distribución conjunta sobre `V+1` (el `+1` es un nulo / no emite). Modela de forma explícita la dependencia condicional que CTC ignoraba. Admite streaming porque en cada paso solo condiciona con frames y tokens pasados.

Ventajas: streaming + LM interno. Desventaja: el entrenamiento es más complejo y consume mucha memoria (retícula de pérdida 3D); los kernels de la pérdida RNN-T son por sí solos toda una categoría de bibliotecas.

**Encoder-decoder con atención.** Un encoder (6-32 capas transformer) sobre frames log-mel. Un decoder (6-32 capas transformer) que hace cross-attention sobre las salidas del encoder para generar tokens de forma autorregresiva. Sin restricción de alineación — la atención puede mirar a cualquier parte del audio. No apto para streaming salvo que restrinjas la atención (Whisper-Streaming con chunks, 2024).

Ventajas: la mayor calidad en ASR offline, fácil de entrenar con herramientas seq2seq estándar. Desventaja: la latencia autorregresiva es proporcional a la longitud de la salida; no se puede hacer streaming sin ingeniería adicional.

### WER: la única cifra

**Word Error Rate** = $(S + D + I) / N$, donde $S$=sustituciones, $D$=eliminaciones, $I$=inserciones, $N$=recuento de palabras de la referencia. Coincide con la distancia de edición de Levenshtein a nivel de palabra. Cuanto más bajo, mejor. Un WER por encima del 20% es en general inutilizable; por debajo del 5% equivale al nivel humano en habla leída. Cifras de 2026 en benchmarks estándar:

| Modelo | LibriSpeech test-clean | LibriSpeech test-other | Tamaño |
|--------|------------------------|------------------------|--------|
| Parakeet-TDT-1.1B | 1.40% | 2.78% | 1.1B parámetros |
| Whisper-Large-v3-turbo | 1.58% | 3.03% | 809M |
| Canary-1B Flash | 1.48% | 2.87% | 1B |
| Seamless M4T v2 | 1.7% | 3.5% | 2.3B |

Todos se basan en encoder-decoder o en RNN-T. Los sistemas CTC puros (wav2vec 2.0) se sitúan en torno a 1.8–2.1% en test-clean.

```figure
ctc-collapse
```

## Constrúyelo

### Paso 1: decodificación greedy de CTC

```python
def ctc_greedy(frame_logits, blank=0, vocab=None):
    # frame_logits: list of per-frame probability vectors
    preds = [max(range(len(p)), key=lambda i: p[i]) for p in frame_logits]
    out = []
    prev = -1
    for p in preds:
        if p != prev and p != blank:
            out.append(p)
        prev = p
    return "".join(vocab[i] for i in out) if vocab else out
```

Dos reglas: colapsar las repeticiones consecutivas, descartar los blanks. Ejemplo: `a a _ _ a b b _ c` → `a a b c`.

### Paso 2: CTC con beam search

```python
def ctc_beam(frame_logits, beam=8, blank=0):
    import math
    beams = [([], 0.0)]  # (tokens, log_prob)
    for p in frame_logits:
        log_p = [math.log(max(pi, 1e-10)) for pi in p]
        candidates = []
        for seq, lp in beams:
            for t, lpt in enumerate(log_p):
                new = seq[:] if t == blank else (seq + [t] if not seq or seq[-1] != t else seq)
                candidates.append((new, lp + lpt))
        candidates.sort(key=lambda x: -x[1])
        beams = candidates[:beam]
    return beams[0][0]
```

En producción se usa beam search sobre árbol de prefijos con fusión de LM; esto es el esqueleto conceptual.

### Paso 3: WER

```python
def wer(ref, hyp):
    r, h = ref.split(), hyp.split()
    dp = [[0] * (len(h) + 1) for _ in range(len(r) + 1)]
    for i in range(len(r) + 1):
        dp[i][0] = i
    for j in range(len(h) + 1):
        dp[0][j] = j
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1):
            cost = 0 if r[i - 1] == h[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost,
            )
    return dp[len(r)][len(h)] / max(1, len(r))
```

### Paso 4: inferencia con Whisper

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe("clip.wav")
print(result["text"])
```

Una sola línea para el ASR general más potente de 2026. Corre en una GPU de 24 GB a ~20× tiempo real.

### Paso 5: streaming con Parakeet o wav2vec 2.0

```python
from transformers import pipeline
asr = pipeline("automatic-speech-recognition", model="nvidia/parakeet-tdt-1.1b")
for chunk in streaming_audio():
    print(asr(chunk, return_timestamps=True))
```

El ASR en streaming necesita atención por chunks en el encoder y estado de acarreo entre pasos; usa una biblioteca que lo soporte (NeMo para Parakeet, el pipeline `transformers` con `chunk_length_s`).

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|----------|
| Inglés, offline, máxima calidad | Whisper-large-v3-turbo |
| Multilingüe, robusto | SeamlessM4T v2 |
| Streaming, baja latencia | Parakeet-TDT-1.1B o Riva |
| Edge, móvil, <500 ms de latencia | Whisper-Tiny cuantizado o Moonshine (2024) |
| Formato largo | Whisper con chunking basado en VAD (WhisperX) |
| Dominio específico (médico, legal) | Ajuste fino de wav2vec 2.0 + fusión con LM del dominio |

## Errores que aún llegan a producción en 2026

- **Sin VAD.** Ejecutar Whisper sobre silencio produce alucinaciones ("Thanks for watching!"). Filtra siempre con VAD.
- **WER por carácter vs palabra vs subword.** Reporta el WER a nivel de palabra *después* de normalizar (minúsculas, sin puntuación).
- **Deriva del Language ID.** El LID automático de Whisper clasifica erróneamente clips ruidosos como japonés o galés; fuerza `language="en"` cuando conoces el idioma.
- **Clips largos sin chunking.** Whisper tiene una ventana de 30 segundos. Usa `chunk_length_s=30, stride=5` para cualquier cosa más larga.

## A producción

Guarda como `outputs/skill-asr-picker.md`. Elige modelo, estrategia de decodificación, chunking y fusión de LM para un objetivo de despliegue dado.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Decodifica de forma greedy una salida CTC construida a mano y calcula el WER contra una referencia.
2. **Intermedio.** Implementa correctamente el beam search con árbol de prefijos del Paso 2 (ten en cuenta la regla de fusión del blank). Compara con greedy en un dataset sintético de 10 ejemplos.
3. **Difícil.** Usa `whisper-large-v3-turbo` sobre [LibriSpeech test-clean](https://www.openslr.org/12). Calcula el WER sobre los primeros 100 enunciados. Compara con las cifras publicadas.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| CTC | La pérdida del token blank | Marginal sobre todas las alineaciones frame-a-token; no autorregresivo. |
| RNN-T | La pérdida para streaming | CTC + predictor del siguiente token; maneja el orden de las palabras. |
| Atención enc-dec | Estilo Whisper | Encoder + decoder con cross-attention; la mejor calidad offline. |
| WER | El número que reportas | `(S+D+I)/N` a nivel de palabra. |
| Blank | El vacío | Token especial de CTC que indica "este frame no emite". |
| Fusión de LM | Modelo de lenguaje externo | Añade log-probs del LM ponderadas durante el beam search. |
| VAD | La compuerta del silencio | Detector de actividad de voz; recorta los tramos sin habla. |

## Lecturas adicionales

- [Graves et al. (2006). Connectionist Temporal Classification](https://www.cs.toronto.edu/~graves/icml_2006.pdf) — el paper de CTC.
- [Graves (2012). Sequence Transduction with RNNs](https://arxiv.org/abs/1211.3711) — el paper de RNN-T.
- [Radford et al. / OpenAI (2022). Whisper: Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) — el paper canónico de 2022; extensión v3-turbo en 2024.
- [NVIDIA NeMo — Ficha de Parakeet-TDT](https://huggingface.co/nvidia/parakeet-tdt-1.1b) — líder del Open ASR Leaderboard 2026.
- [Hugging Face — Open ASR Leaderboard](https://huggingface.co/spaces/hf-audio/open_asr_leaderboard) — benchmark en vivo de más de 25 modelos.