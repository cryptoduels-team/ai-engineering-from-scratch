# Reconocimiento y verificación de hablantes

> El ASR pregunta «¿qué dijeron?». El reconocimiento de hablantes pregunta «¿quién lo dijo?». Las matemáticas se ven iguales — embeddings más coseno — pero cada decisión en producción depende de un único número EER.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 02 (Espectrogramas y Mel), Fase 5 · 22 (Modelos de embedding)
**Tiempo:** ~45 minutos

## El problema

Un usuario dice una frase de contraseña. Quieres saber: ¿es la persona que dice ser (*verificación*, 1:1), o es una persona de tu banco de inscripciones (*identificación*, 1:N)? ¿O ninguna de las dos — se trata de un hablante desconocido (*conjunto abierto*)?

Antes de 2018: GMM-UBM + i-vectors. EER razonable, pero frágil ante los cambios de canal (teléfono frente a portátil) y la emoción. 2018–2022: x-vectors (backbone TDNN entrenado con margen angular). A partir de 2022: embeddings de ECAPA-TDNN y WavLM-large. Para 2026, el campo está dominado por tres modelos y una métrica.

La métrica es el **EER** — Equal Error Rate. Ajusta tu umbral de decisión para que la tasa de falsa aceptación sea igual a la tasa de falso rechazo. El punto de cruce es el EER. Se usa en cada artículo, en cada leaderboard, en cada llamada de compras.

## El concepto

![Registro y verificación de hablantes mediante embeddings, similitud coseno y tasa de error igual](../assets/speaker-verification.svg)

**El pipeline.** Inscripción: graba de 5 a 30 segundos del hablante objetivo; calcula un embedding de dimensión fija (192-d para ECAPA-TDNN, 256-d para WavLM-large). Verificación: obtén el embedding del enunciado de prueba; calcula la similitud de coseno; compárala con un umbral.

**ECAPA-TDNN (2020, sigue dominando en 2026).** Emphasized Channel Attention, Propagation and Aggregation - Time-Delay Neural Network. Bloques conv 1D con squeeze-excitation, pooling de atención multi-cabeza, seguidos de una capa lineal hacia 192-d. Entrenado en VoxCeleb 1+2 (2.700 hablantes, 1,1 M de enunciados) con pérdida Additive Angular Margin (AAM-softmax).

**WavLM-SV (2022+).** Ajuste fino de un backbone SSL WavLM-large preentrenado con pérdida AAM. Mayor calidad pero más lento — más de 300 MB frente a 15 MB.

**x-vector (baseline).** TDNN + statistics pooling. Clásico; todavía útil en CPU / edge.

**AAM-softmax.** Softmax estándar con un margen añadido `m` en el espacio angular: `cos(θ + m)` para la clase correcta. Fuerza la separación angular entre clases. Margen típico `m=0.2`, escala `s=30`.

### Puntuación

- **Coseno** entre los embeddings de inscripción y de prueba. Decisión basada en umbral.
- **PLDA (LDA probabilística).** Proyecta los embeddings a un espacio latente donde mismo-hablante frente a distinto-hablante tiene una razón de verosimilitud en forma cerrada. Se añadía sobre el coseno para una reducción adicional del EER de +10–20%. Estándar antes de 2020; ahora solo se usa en configuraciones de conjunto cerrado.
- **Normalización de puntuaciones.** `S-norm` o `AS-norm`: normaliza cada puntuación frente a las medias y desviaciones estándar de una cohorte de impostores. Esencial para las evaluaciones entre dominios.

### Números que deberías conocer (2026)

| Modelo | EER en VoxCeleb1-O | Parámetros | Rendimiento (A100) |
|-------|-----------------|--------|-------------------|
| x-vector (clásico) | 3,10% | 5 M | 400× RT |
| ECAPA-TDNN | 0,87% | 15 M | 200× RT |
| WavLM-SV large | 0,42% | 316 M | 20× RT |
| Pyannote 3.1 segmentación + embedding | 0,65% | 6 M | 100× RT |
| ReDimNet (2024) | 0,39% | 24 M | 100× RT |

### Diarización

«Quién habló y cuándo» en un clip con varios hablantes. Pipeline: VAD → segmentación → embedding de cada segmento → clustering (aglomerativo o espectral) → suavizado de las fronteras. Stack moderno: `pyannote.audio` 3.1, que integra segmentación de hablantes + embedding + clustering detrás de una sola llamada. El DER SOTA sobre AMI en 2026 es de ~15% (frente al 23% de 2022).

```figure
sp-eer-crossover
```

## Constrúyelo

### Paso 1: embedding de juguete a partir de estadísticas MFCC

```python
def embed_mfcc_stats(signal, sr):
    frames = featurize_mfcc(signal, sr, n_mfcc=13)
    mean = [sum(f[i] for f in frames) / len(frames) for i in range(13)]
    std = [
        math.sqrt(sum((f[i] - mean[i]) ** 2 for f in frames) / len(frames))
        for i in range(13)
    ]
    return mean + std  # 26-d
```

No es SOTA ni de lejos — solo con fines didácticos. `code/main.py` lo usa como prueba de concepto sobre datos sintéticos de hablantes.

### Paso 2: similitud de coseno + umbral

```python
def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    return dot / (na * nb) if na and nb else 0.0

def verify(enroll, test, threshold=0.75):
    return cosine(enroll, test) >= threshold
```

### Paso 3: EER a partir de pares de similitud

```python
def eer(same_scores, diff_scores):
    thresholds = sorted(set(same_scores + diff_scores))
    best = (1.0, 1.0, 0.0)  # (fa, fr, threshold)
    for t in thresholds:
        fr = sum(1 for s in same_scores if s < t) / len(same_scores)
        fa = sum(1 for s in diff_scores if s >= t) / len(diff_scores)
        if abs(fa - fr) < abs(best[0] - best[1]):
            best = (fa, fr, t)
    return (best[0] + best[1]) / 2, best[2]
```

Devuelve (eer, threshold_at_eer). Informa de ambos.

### Paso 4: producción con SpeechBrain

```python
from speechbrain.pretrained import EncoderClassifier

clf = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb")

# registro: promedia los embeddings de 3-5 muestras limpias
enroll = torch.stack([clf.encode_batch(load(x)) for x in enrollment_clips]).mean(0)
# verify
score = clf.similarity(enroll, clf.encode_batch(load("test.wav"))).item()
verdict = score > 0.25   # umbral típico de ECAPA; ajústalo con tus datos
```

### Paso 5: diarizar con pyannote

```python
from pyannote.audio import Pipeline

pipe = Pipeline.from_pretrained("pyannote/speaker-diarization-3.1")
diarization = pipe("meeting.wav", num_speakers=None)
for turn, _, speaker in diarization.itertracks(yield_label=True):
    print(f"{turn.start:.1f}–{turn.end:.1f}  {speaker}")
```

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Verificación 1:1 de conjunto cerrado, en edge | ECAPA-TDNN + umbral de coseno |
| Verificación de conjunto abierto, en la nube | WavLM-SV + AS-norm |
| Diarización (reuniones, pódcast) | `pyannote/speaker-diarization-3.1` |
| Anti-spoofing (detección de replay / deepfakes) | AASIST o RawNet2 |
| Embebido reducido (KWS + inscripción) | Titanet-Small (NeMo) |

## Errores frecuentes

- **Desajuste de canal.** Un modelo entrenado en VoxCeleb (vídeo web) ≠ audio de una llamada telefónica. Evalúa siempre en el canal objetivo.
- **Enunciados cortos.** El EER se degrada bruscamente por debajo de 3 segundos de audio de prueba.
- **Inscripción con ruido.** Una única inscripción ruidosa envenena el ancla. Usa ≥3 muestras limpias y haz el promedio.
- **Umbral fijo en todas las condiciones.** Ajusta siempre el umbral en un conjunto de desarrollo (dev) reservado del dominio objetivo.
- **Coseno sobre embeddings sin normalizar.** Normaliza con L2 primero; de lo contrario, la magnitud domina.

## Ponlo en producción

Guarda como `outputs/skill-speaker-verifier.md`. Elige modelo, protocolo de inscripción, plan de ajuste del umbral y salvaguardas antifraude.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Construye «hablantes» sintéticos (con distintos perfiles de tono), los inscribe y calcula el EER sobre una lista de pruebas de 100 pares.
2. **Medio.** Usa SpeechBrain ECAPA sobre 30 enunciados de VoxCeleb1 (5 hablantes × 6 cada uno). Calcula el EER con coseno frente a PLDA.
3. **Difícil.** Construye el pipeline completo de inscripción → diarización → verificación con `pyannote.audio`. Evalúa el DER en el conjunto de desarrollo de AMI.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| EER | La métrica estrella | Umbral donde la tasa de falsa aceptación = la tasa de falso rechazo. |
| Verificación | 1:1 | «¿Es Alice?» |
| Identificación | 1:N | «¿Quién está hablando?» |
| Conjunto abierto | Puede haber desconocidos | El conjunto de prueba puede contener hablantes no inscritos. |
| Inscripción | Dar de alta | Calcular el embedding de referencia de un hablante. |
| AAM-softmax | La función de pérdida | Softmax con margen angular aditivo; fuerza la separación de los clústeres. |
| PLDA | Puntuación clásica | LDA probabilística; puntuación por razón de verosimilitud sobre los embeddings. |
| DER | Métrica de diarización | Diarization Error Rate — omisiones + falsas alarmas + confusiones. |

## Lecturas adicionales

- [Snyder et al. (2018). X-Vectors: Robust DNN Embeddings for Speaker Recognition](https://www.danielpovey.com/files/2018_icassp_xvectors.pdf) — el artículo clásico sobre embeddings profundos.
- [Desplanques et al. (2020). ECAPA-TDNN](https://arxiv.org/abs/2005.07143) — la arquitectura dominante de 2020 a 2026.
- [Chen et al. (2022). WavLM: Large-Scale Self-Supervised Pre-Training for Full Stack Speech Processing](https://arxiv.org/abs/2110.13900) — backbone SSL para SV y diarización.
- [Bredin et al. (2023). pyannote.audio 3.1](https://github.com/pyannote/pyannote-audio) — stack de diarización + embedding para producción.
- [Leaderboard de VoxCeleb (actualizado en 2026)](https://www.robots.ox.ac.uk/~vgg/data/voxceleb/) — la clasificación EER actual entre los distintos modelos.