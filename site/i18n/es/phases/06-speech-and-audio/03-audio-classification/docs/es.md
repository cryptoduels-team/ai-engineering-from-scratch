# Clasificación de audio — De k-NN con MFCC a AST y BEATs

> Todo, desde «ladrido de perro frente a sirena» hasta «qué idioma es este», es clasificación de audio. Las características son los mels. La arquitectura cambia cada década. La evaluación sigue siendo AUC, F1 y recall por clase.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 02 (Espectrogramas y Mel), Fase 3 · 06 (CNN), Fase 5 · 08 (CNN y RNN para texto)
**Tiempo:** ~75 minutos

## El problema

Recibes un clip de 10 segundos. Quieres saber: «¿qué es?». Sonido urbano (sirena, taladro, perro), comando de voz (yes/no/stop), identificación de idioma (en/es/ar), emoción del hablante (angry/neutral) o sonido ambiental (interior/exterior, murmullo). Todos estos son *clasificación de audio*, y en 2026 la arquitectura de línea base está madura: log-mel → CNN o Transformer → softmax.

La dificultad central no es la red. Son los datos. Los datasets de audio tienen un desbalance de clases brutal, un fuerte desplazamiento de dominio (limpio vs ruidoso) y ruido en las etiquetas (¿quién decidió «murmullo urbano» frente a «ruido de restaurante»?). El 80 % del problema es la curación, la aumentación y la evaluación, no cambiar una CNN por un Transformer.

## El concepto

![Escalera de clasificación de audio: k-NN sobre MFCC a AST a BEATs](../assets/audio-classification.svg)

**k-NN sobre MFCC (la línea base de los años 90).** Aplana los MFCC por clip, calcula la similitud coseno contra un banco etiquetado y devuelve el voto por mayoría de los K primeros. Sorprendentemente fuerte en datasets pequeños y limpios (Speech Commands, ESC-50). Corre sin GPU.

**CNN 2D sobre log-mels (2015-2019).** Trata el `(T, n_mels)` log-mel como una imagen. Aplica ResNet-18 o una arquitectura tipo VGG. Haz un promedio global sobre el eje temporal. Softmax sobre las clases. Sigue siendo la línea base en la mayoría de las competiciones de Kaggle de 2026.

**Audio Spectrogram Transformer, AST (2021-2024).** Divide (patchify) el log-mel en parches (p. ej. 16×16), añade embeddings de posición y pásalo por un ViT. Estado del arte en AudioSet (mAP 0.485) para aprendizaje supervisado.

**BEATs y WavLM-base (2024-2026).** Preentrenamiento autosupervisado sobre millones de horas. Haz un ajuste fino en tu tarea con el 1-10 % de los datos supervisados que habrías necesitado. En 2026 este es el punto de partida por defecto para audio que no es habla. BEATs-iter3 supera a AST por 1-2 mAP en AudioSet usando 1/4 del cómputo.

**Encoder de Whisper como backbone congelado (2024).** Toma el encoder de Whisper, descarta el decoder y adjunta un clasificador lineal. Casi el estado del arte en identificación de idioma y clasificación simple de eventos sin ninguna aumentación de audio. La línea base del «almuerzo gratis».

### El desbalance de clases es el verdadero desafío

ESC-50: 50 clases, 40 clips cada una — balanceado, fácil. UrbanSound8K: 10 clases, con desbalance de 10:1. AudioSet: 632 clases con una cola larga de 100.000:1. Técnicas que funcionan:

- Muestreo balanceado durante el entrenamiento (no en la evaluación).
- Mixup: interpola linealmente dos clips (y sus etiquetas) como aumentación.
- SpecAugment: enmascara bandas aleatorias de tiempo y frecuencia. Sencillo; crítico.

### Evaluación

- Multiclase exclusiva (Speech Commands): exactitud top-1, exactitud top-5.
- Multiclase multi-etiqueta (AudioSet, estilo UrbanSound): precisión media promedio (mAP).
- Fuertemente desbalanceado: recall por clase + macro F1.

Cifras de 2026 que deberías conocer:

| Benchmark | Línea base | SOTA 2026 | Fuente |
|-----------|----------|-----------|--------|
| ESC-50 | 82 % (AST) | 97.0 % (BEATs-iter3) | Artículo de BEATs (2024) |
| AudioSet mAP | 0.485 (AST) | 0.548 (BEATs-iter3) | Leaderboard de HEAR 2026 |
| Speech Commands v2 | 98 % (CNN) | 99.0 % (Audio-MAE) | Resultados HEAR v2 |

```figure
mfcc-pipeline
```

## Constrúyelo

### Paso 1: extraer características

```python
def featurize_mfcc(signal, sr, n_mfcc=13, n_mels=40, frame_len=400, hop=160):
    mag = stft_magnitude(signal, frame_len, hop)
    fb = mel_filterbank(n_mels, frame_len, sr)
    mels = apply_filterbank(mag, fb)
    log = log_transform(mels)
    return [dct_ii(frame, n_mfcc) for frame in log]
```

### Paso 2: resumen de longitud fija

```python
def summarize(mfcc_frames):
    n = len(mfcc_frames[0])
    mean = [sum(f[i] for f in mfcc_frames) / len(mfcc_frames) for i in range(n)]
    var = [
        sum((f[i] - mean[i]) ** 2 for f in mfcc_frames) / len(mfcc_frames) for i in range(n)
    ]
    return mean + var
```

Simple pero potente: media + varianza a lo largo del tiempo da un embedding fijo de 26 dimensiones para un MFCC de 13 coeficientes. Se ejecuta al instante. Superó a las líneas base de redes neuronales del estado del arte en ESC-50 tan recientemente como en 2017.

### Paso 3: k-NN

```python
def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1e-12
    nb = math.sqrt(sum(x * x for x in b)) or 1e-12
    return dot / (na * nb)

def knn_classify(q, bank, labels, k=5):
    sims = sorted(range(len(bank)), key=lambda i: -cosine(q, bank[i]))[:k]
    votes = Counter(labels[i] for i in sims)
    return votes.most_common(1)[0][0]
```

### Paso 4: actualizar a una CNN sobre log-mels

En PyTorch:

```python
import torch.nn as nn

class AudioCNN(nn.Module):
    def __init__(self, n_mels=80, n_classes=50):
        super().__init__()
        self.body = nn.Sequential(
            nn.Conv2d(1, 32, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(64, 128, 3, padding=1), nn.ReLU(),
            nn.AdaptiveAvgPool2d(1),
        )
        self.head = nn.Linear(128, n_classes)

    def forward(self, x):  # x: (B, 1, T, n_mels)
        return self.head(self.body(x).flatten(1))
```

3 millones de parámetros. Entrena en ~10 min en ESC-50 con una sola RTX 4090. Exactitud superior al 80 %.

### Paso 5: ajuste fino de un audio Transformer preentrenado (se muestra AST)

```python
from transformers import ASTFeatureExtractor, ASTForAudioClassification

ext = ASTFeatureExtractor.from_pretrained("MIT/ast-finetuned-audioset-10-10-0.4593")
model = ASTForAudioClassification.from_pretrained(
    "MIT/ast-finetuned-audioset-10-10-0.4593",
    num_labels=50,
    ignore_mismatched_sizes=True,
)

inputs = ext(audio, sampling_rate=16000, return_tensors="pt")
logits = model(**inputs).logits
```

El ejemplo hace un ajuste fino de AST desde el Hub. BEATs, el modelo por defecto de 2026, no está en el Hugging Face Hub: descarga un checkpoint desde la [release de BEATs en microsoft/unilm](https://github.com/microsoft/unilm/tree/master/beats) y cárgalo con las clases `BEATs` y `BEATsConfig` de ese repositorio; el bucle de ajuste fino mantiene la misma estructura.

## Úsalo

El stack de 2026:

| Situación | Empieza con |
|-----------|-----------|
| Dataset minúsculo (<1000 clips) | k-NN sobre medias de MFCC (tu línea base) + aumentación de audio |
| Dataset mediano (1K–100K) | Ajuste fino de BEATs o AST |
| Dataset grande (>100K) | Entrenar desde cero o ajuste fino del encoder de Whisper |
| Tiempo real, edge | CNN de 40 MFCC, cuantizada a int8 (estilo KWS) |
| Multi-etiqueta (AudioSet) | BEATs-iter3 con pérdida BCE + mixup + SpecAugment |
| Identificación de idioma | MMS-LID, línea base SpeechBrain VoxLingua107 |

Regla de decisión: **empieza con un backbone congelado, no con un modelo nuevo**. Hacer un ajuste fino de una cabeza de BEATs te da el 95 % del estado del arte en horas, no semanas.

## Publícalo

Guarda como `outputs/skill-classifier-designer.md`. Elige arquitectura, aumentaciones, estrategia de balance de clases y métrica de evaluación para una tarea dada de clasificación de audio.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Entrena la línea base k-NN MFCC en un dataset sintético de 4 clases (tonos puros a distintas alturas). Reporta la matriz de confusión.
2. **Intermedio.** Reemplaza `summarize` con [mean, var, skew, kurtosis]. ¿El pooling de 4 momentos supera a media+var en el mismo dataset sintético?
3. **Difícil.** Usando `torchaudio`, entrena una CNN 2D en el fold 1 de ESC-50. Reporta la exactitud de la validación cruzada de 5 folds. Añade SpecAugment (time mask = 20, freq mask = 10) y reporta el delta.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|------|-----------------|-----------------------|
| AudioSet | El ImageNet del audio | El dataset de YouTube de Google con 2 millones de clips, 632 clases y etiquetas débiles. |
| ESC-50 | Benchmark pequeño de clasificación | 50 clases × 40 clips de sonidos ambientales. |
| AST | Audio Spectrogram Transformer | ViT sobre parches log-mel; SOTA de 2021. |
| BEATs | Audio autosupervisado | Modelo de Microsoft; iter3 lidera AudioSet a fecha de 2026. |
| Mixup | Aumentación en pares | `x = λ·x1 + (1-λ)·x2; y = λ·y1 + (1-λ)·y2`. |
| SpecAugment | Aumentación basada en máscaras | Pone a cero bandas aleatorias de tiempo y frecuencia del espectrograma. |
| mAP | Métrica principal para multi-etiqueta | Precisión media promedio entre clases y umbrales. |

## Lecturas adicionales

- [Gong, Chung, Glass (2021). AST: Audio Spectrogram Transformer](https://arxiv.org/abs/2104.01778) — la arquitectura de referencia de 2021–2024.
- [Chen et al. (2022, rev. 2024). BEATs: Audio Pre-Training with Acoustic Tokenizers](https://arxiv.org/abs/2212.09058) — el estándar por defecto a partir de 2024.
- [Park et al. (2019). SpecAugment](https://arxiv.org/abs/1904.08779) — la aumentación de audio dominante.
- [Piczak (2015). Dataset ESC-50](https://github.com/karolpiczak/ESC-50) — el benchmark de 50 clases que sigue vigente.
- [Gemmeke et al. (2017). AudioSet](https://research.google.com/audioset/) — taxonomía de YouTube de 632 clases; sigue siendo el estándar de oro.