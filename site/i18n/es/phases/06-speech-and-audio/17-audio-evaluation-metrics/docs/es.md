# Evaluación de audio — WER, MOS, UTMOS, MMAU, FAD y los leaderboards abiertos

> No puedes desplegar lo que no puedes medir. Esta lección nombra las métricas de 2026 para cada tarea de audio: ASR (WER, CER, RTFx), TTS (MOS, UTMOS, SECS, WER-on-ASR-round-trip), lenguaje de audio (MMAU, LongAudioBench), música (FAD, CLAP) y hablante (EER). Además, los leaderboards donde comparas.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 04, 06, 07, 09, 10; Fase 2 · 09 (Evaluación de modelos)
**Tiempo:** ~60 minutos

## El problema

Cada tarea de audio tiene varias métricas, y cada una mide un eje distinto. Usar la métrica equivocada es la manera de terminar desplegando un modelo que luce genial en tu dashboard y pésimo en producción. La lista canónica de 2026:

| Tarea | Primaria | Secundaria |
|------|---------|-----------|
| ASR | WER | CER · RTFx · latencia del primer token |
| TTS | MOS / UTMOS | SECS · WER-on-ASR-round-trip · CER · TTFA |
| Clonación de voz | SECS (coseno ECAPA) | MOS · CER |
| Verificación de hablante | EER | minDCF · FAR / FRR en el punto de operación |
| Diarización | DER | JER · confusión de hablantes |
| Clasificación de audio | top-1 · mAP | macro F1 · recall por clase |
| Generación de música | FAD | CLAP · MOS de panel de escucha |
| Modelo de lenguaje de audio | MMAU-Pro | LongAudioBench · AudioCaps FENSE |
| S2S en streaming | latencia P50/P95 | WER · MOS |

## El concepto

![Evaluación de audio: relación entre métricas, tareas y clasificaciones de 2026](../assets/eval-landscape.svg)

### Métricas de ASR

**WER (Word Error Rate).** `(S + D + I) / N`. Minúsculas, sin puntuación, normaliza los números antes de puntuar. Usa `jiwer` o el `whisper_normalizer` de OpenAI. &lt; 5% = paridad con humanos en habla leída.

**CER (Character Error Rate).** La misma fórmula, a nivel de carácter. Se usa en lenguas tonales (mandarín, cantonés), donde la segmentación en palabras es ambigua.

**RTFx (inverse real-time factor).** Segundos de audio procesados por segundo de reloj. Mayor es mejor. Parakeet-TDT alcanza 3380×. Whisper-large-v3 es ~30×.

**Latencia del primer token.** Tiempo de reloj desde la entrada de audio hasta el primer token de la transcripción. Crítico para el streaming. Deepgram Nova-3: ~150 ms.

### Métricas de TTS

**MOS (Mean Opinion Score).** Puntuación humana de 1 a 5. Es el estándar de oro, pero lento. Reúne 20+ oyentes por muestra, 100+ muestras por modelo.

**UTMOS (2022-2026).** Predictor de MOS aprendido. Correlaciona ~0.9 con el MOS humano en benchmarks estándar. F5-TTS: UTMOS 3.95; ground truth: 4.08.

**SECS (Speaker Encoder Cosine Similarity).** Para clonación de voz. Coseno entre los embeddings ECAPA de la referencia y de la salida clonada. &gt; 0.75 = clon reconocible.

**WER-on-ASR-round-trip.** Ejecuta Whisper sobre la salida del TTS y calcula el WER contra el texto de entrada. Detecta regresiones de inteligibilidad. SOTA de 2026: &lt; 2% de WER en conjuntos de prueba en inglés (los conjuntos en mandarín reportan CER en su lugar).

**TTFA (time-to-first-audio).** Latencia de reloj. Kokoro-82M: ~100 ms; F5-TTS: ~1 s.

### Específico de clonación de voz

**SECS + MOS + CER** como tríada. Una clonación con SECS alto pero MOS bajo significa timbre correcto pero antinatural; lo contrario significa voz natural pero hablante equivocado.

### Verificación de hablante

**EER (Equal Error Rate).** El umbral donde la tasa de falsa aceptación equivale a la tasa de falso rechazo. ECAPA en VoxCeleb1-O: 0.87%.

**minDCF (min Detection Cost).** Coste ponderado en un punto de operación elegido (a menudo FAR=0.01). Más relevante para producción que el EER.

### Diarización

**DER (Diarization Error Rate).** `(FA + Miss + Confusion) / total_speaker_time`. Habla omitida + habla de falsa alarma + confusión de hablantes, cada una como fracción. Reuniones AMI: un DER de ~10-20% es realista. pyannote 3.1 + Precision-2 comercial: &lt;10% de DER en audio bien grabado.

**JER (Jaccard Error Rate).** Alternativa al DER, robusta frente al sesgo de segmentos cortos.

### Clasificación de audio

Multietiqueta: **mAP (mean Average Precision)** sobre todas las clases. AudioSet: 0.548 de mAP para BEATs-iter3.

Multiclase excluyente: **exactitud top-1, top-5**. Speech Commands v2: 99.0% top-1 (Audio-MAE).

Desbalanceado: **macro F1** + **recall por clase**. Reporta por clase — la exactitud agregada oculta qué clases fallan.

### Generación de música

**FAD (Fréchet Audio Distance).** Distancia entre las distribuciones de embeddings VGGish del audio real y del generado. MusicGen-small en MusicCaps: 4.5. MusicLM: 4.0. Menor es mejor.

**CLAP Score.** Puntuación de alineación texto-audio usando embeddings de CLAP. &gt; 0.3 = alineación razonable.

**MOS de panel de escucha.** Sigue siendo la última palabra para la música de consumo. Suno v5 logró un ELO de 1293 en el benchmark de preferencia pareada de la propia Suno. Ese es un número del proveedor; TTS Arena clasifica habla, no música.

### Benchmarks de lenguaje de audio

**MMAU (Massive Multi-Audio Understanding).** 10k pares audio-QA.

**MMAU-Pro.** 1800 ítems difíciles, cuatro categorías: habla / sonido / música / multi-audio. Azar: 25% en 4 opciones. Gemini 2.5 Pro en su conjunto ~60%; multi-audio ~22% en todos los modelos.

**LongAudioBench.** Clips de varios minutos con consultas semánticas. Audio Flamingo Next supera a Gemini 2.5 Pro.

**AudioCaps / Clotho.** Benchmarks de captioning. Métricas SPICE, CIDEr, FENSE.

### Speech-to-speech en streaming

**Latencia P50 / P95 / P99.** Tiempo de reloj desde el fin del habla del usuario hasta la primera respuesta audible. Moshi: 200 ms; GPT-4o Realtime: 300 ms.

**WER / MOS** sobre la salida.

**Capacidad de respuesta al barge-in.** Tiempo desde la interrupción del usuario hasta el silencio del asistente. Objetivo &lt; 150 ms.

### Los leaderboards de 2026

| Leaderboard | Categorías | URL |
|------------|--------|-----|
| Open ASR Leaderboard (HF) | Inglés + multilingüe + audio largo | `huggingface.co/spaces/hf-audio/open_asr_leaderboard` |
| TTS Arena (HF) | TTS en inglés | `huggingface.co/spaces/TTS-AGI/TTS-Arena` |
| Artificial Analysis Speech | TTS + STT, ELO de votos pareados | `artificialanalysis.ai/speech` |
| MMAU-Pro | Razonamiento LALM | `sonalkum.github.io/mmau-pro` |
| SpeakerBench / VoxSRC | Reconocimiento de hablante | `voxsrc.github.io` |
| Subconjunto de música de MMAU | LALM de música | (dentro de MMAU) |
| HEAR benchmark | Audio autosupervisado | `hearbenchmark.com` |

```figure
sp-wer-align
```

## Constrúyelo

### Paso 1: WER con normalización

```python
from jiwer import wer, Compose, ToLowerCase, RemovePunctuation, Strip

transform = Compose([ToLowerCase(), RemovePunctuation(), Strip()])
score = wer(
    truth="Please turn on the lights.",
    hypothesis="please turn on the light",
    truth_transform=transform,
    hypothesis_transform=transform,
)
# ~0.17
```

### Paso 2: WER de ida y vuelta del TTS

```python
def ttr_wer(tts_model, asr_model, texts):
    errors = []
    for txt in texts:
        audio = tts_model.synthesize(txt)
        recog = asr_model.transcribe(audio)
        errors.append(wer(truth=txt, hypothesis=recog))
    return sum(errors) / len(errors)
```

### Paso 3: SECS para clonación de voz

```python
from speechbrain.inference.speaker import EncoderClassifier
sv = EncoderClassifier.from_hparams("speechbrain/spkrec-ecapa-voxceleb")

emb_ref = sv.encode_batch(load_wav("reference.wav"))
emb_clone = sv.encode_batch(load_wav("cloned.wav"))
secs = torch.nn.functional.cosine_similarity(emb_ref, emb_clone, dim=-1).item()
```

### Paso 4: FAD para generación de música

```python
from frechet_audio_distance import FrechetAudioDistance
fad = FrechetAudioDistance()
score = fad.get_fad_score("generated_folder/", "reference_folder/")
```

### Paso 5: EER para verificación de hablante (el mismo código que en la Lección 6)

```python
def eer(same_scores, diff_scores):
    thresholds = sorted(set(same_scores + diff_scores))
    best = (1.0, 0.0)
    for t in thresholds:
        far = sum(1 for s in diff_scores if s >= t) / len(diff_scores)
        frr = sum(1 for s in same_scores if s < t) / len(same_scores)
        if abs(far - frr) < best[0]:
            best = (abs(far - frr), (far + frr) / 2)
    return best[1]
```

## Úsalo

Empareja cada despliegue con un harness de evaluación fijo que se ejecute en cada actualización del modelo. Tres reglas cardinales:

1. **Normaliza antes de puntuar.** Minúsculas, sin puntuación, números expandidos. Indica la regla de normalización.
2. **Reporta distribuciones, no promedios.** P50/P95/P99 para la latencia. Recall por clase para la clasificación. Por categoría para MMAU.
3. **Ejecuta un benchmark público canónico.** Aunque tus datos de producción difieran, reportar en Open ASR / TTS Arena / MMAU permite a los revisores comparar en igualdad de condiciones.

## Errores comunes

- **Extrapolación de UTMOS.** Entrenado con habla limpia estilo VCTK; puntúa mal el audio con ruido / clonado / emocional.
- **Sesgo del panel de MOS.** 20 trabajadores de Amazon Mechanical Turk ≠ 20 usuarios objetivo. Paga por un panel del dominio si hay mucho en juego.
- **El FAD depende del conjunto de referencia.** Compara contra la misma distribución de referencia entre modelos.
- **WER agregado.** Un WER del 5% en total puede ocultar un 30% en habla con acentos. Reporta por segmento demográfico.
- **Saturación de los benchmarks públicos.** La mayoría de los modelos frontera están cerca del techo en los benchmarks estándar. Construye un conjunto held-out interno que refleje tu tráfico.

## Despliégalo

Guárdalo como `outputs/skill-audio-evaluator.md`. Elige métricas, benchmarks y formato de reporte para cualquier lanzamiento de un modelo de audio.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Calcula WER / CER / EER / SECS / un FAD aproximado / un MMAU aproximado sobre entradas de juguete.
2. **Medio.** Construye un harness de WER de ida y vuelta para TTS. Pasa la salida de tu Kokoro o F5-TTS por Whisper. Calcula el WER sobre 50 prompts. Marca los prompts con WER &gt; 10%.
3. **Difícil.** Evalúa tu elección de LALM de la Lección 10 en los subconjuntos de habla + multi-audio de MMAU-Pro (50 ítems cada uno). Reporta la exactitud por categoría y compárala con el número publicado.

## Términos clave

| Término | Lo que se dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| WER | Puntuación de ASR | `(S+D+I)/N` a nivel de palabra tras la normalización. |
| CER | WER por caracteres | Para lenguas tonales o sistemas a nivel de carácter. |
| MOS | Opinión humana | Puntuación de 1 a 5; 20+ oyentes × 100 muestras. |
| UTMOS | Predictor de MOS con ML | Modelo aprendido; correlaciona ~0.9 con el MOS humano. |
| SECS | Similitud de clon de voz | Coseno ECAPA entre la referencia y el clon. |
| EER | Puntuación de verificación de hablante | Umbral donde FAR = FRR. |
| DER | Puntuación de diarización | (FA + Omitido + Confusión) / total. |
| FAD | Calidad de la generación musical | Distancia de Fréchet sobre embeddings VGGish. |
| RTFx | Rendimiento | Segundos de audio por segundo de reloj. |

## Lecturas adicionales

- [jiwer](https://github.com/jitsi/jiwer) — biblioteca de WER/CER con utilidades de normalización.
- [UTMOS (Saeki et al. 2022)](https://arxiv.org/abs/2204.02152) — predictor de MOS aprendido.
- [Fréchet Audio Distance (Kilgour et al. 2019)](https://arxiv.org/abs/1812.08466) — el estándar para generación musical.
- [Open ASR Leaderboard](https://huggingface.co/spaces/hf-audio/open_asr_leaderboard) — clasificaciones en vivo de 2026.
- [TTS Arena](https://huggingface.co/spaces/TTS-AGI/TTS-Arena) — leaderboard de TTS por votos humanos.
- [Benchmark MMAU-Pro](https://sonalkum.github.io/mmau-pro/) — leaderboard de razonamiento LALM.
- [HEAR benchmark](https://hearbenchmark.com/) — benchmarks de SSL de audio.