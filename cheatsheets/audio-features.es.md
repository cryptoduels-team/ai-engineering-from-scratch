---
id: audio-features
title: Audio Features, Classification and Metrics
code: AF
subtitle: Muestrea audio, divídelo en tramas, aplica ventanas y calcula bandas mel y MFCC. Clasifica y evalúa con Python.
hue: 25
sources: phases/06-speech-and-audio/01-audio-fundamentals, phases/06-speech-and-audio/02-spectrograms-mel-features, phases/06-speech-and-audio/03-audio-classification, phases/06-speech-and-audio/17-audio-evaluation-metrics
source_hash: bfd4e5e3ac478c89
---

## De la waveform a la etiqueta
type: architecture
from: phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/03-audio-classification/docs/en.md, phases/06-speech-and-audio/03-audio-classification/code/main.py

```arch
node | wav | 1,1 | Forma de onda | floats en [-1, 1] | client
node | frame | 2,1 | Tramas | 400 muestras, salto 160 | process
node | stft | 3,1 | STFT | ventana Hann, FFT | process
node | mel | 4,1 | Banco de filtros mel | 80 triángulos | process
node | log | 4,2 | Log-mel | entrada de Whisper | store
node | mfcc | 3,2 | MFCC | DCT-II, conserva 13 | process
node | pool | 2,2 | Pool | media + varianza, 26 dims | process
node | clf | 1,2 | Clasificador | k-NN, CNN, AST, BEATs | model
edge | wav | frame |
edge | frame | stft |
edge | stft | mel | magnitud
edge | mel | log | log
edge | log | mfcc | DCT
edge | mfcc | pool |
edge | pool | clf | coseno
```

## Fórmulas
type: concepts
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/03-audio-classification/docs/en.md

- **Tiempo**: $t = n / sr$. Un clip de 10 s a 16 kHz son 160,000 floats.
- **Nyquist**: $sr / 2$. La energía por encima hace aliasing a bins inferiores.
- **Alias**: un tono de 7 kHz muestreado a 10 kHz se pliega a $10 - 7 = 3$ kHz.
- **Bin**: el bin $k$ es $k \cdot sr / N$ Hz. La resolución es $sr / N$.
- **Mel**: $m = 2595 \cdot \log_{10}(1 + f / 700)$
- **Hann**: $w(n) = 0.5 (1 - \cos(2 \pi n / (N - 1)))$
- **Tramas**: $1 + (T - L) / hop$. 10 s a 16 kHz dan 998 frames.
- **Mixup**: $x = \lambda x_1 + (1 - \lambda) x_2$, igual para $y$.

## Valores por defecto de features
type: defaults
from: phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Largo de frame | 400 | 25 ms a 16 kHz |
| Hop | 160 | 10 ms a 16 kHz |
| Ventana | Hann | Atenúa los bordes de la trama a cero |
| Bins mel, ASR | 80 | Cubren 0 a 8 kHz |
| Bins mel, clasificación | 128 | AST, PANNs, BEATs |
| Cantidad de MFCC | 13 | Descarta el coeficiente 0, es energía |
| Piso de log `eps` | 1e-10 | log(mel_spec + 1e-10) |
| Detección de palabras clave | 40 MFCCs | Para dispositivos diminutos |

## Tareas en código
type: task-table
from: phases/06-speech-and-audio/01-audio-fundamentals/code/main.py, phases/06-speech-and-audio/02-spectrograms-mel-features/code/main.py, phases/06-speech-and-audio/03-audio-classification/code/main.py

| Tarea | Código |
|---|---|
| Sintetizar un tono | `sine(freq_hz, sr, seconds, amp=0.5)` |
| Encontrar la frecuencia dominante | `peak_freq(samples, sr)` |
| Enmarcar una señal | `frame_signal(signal, frame_len, hop)` |
| Magnitud STFT | `stft_magnitude(signal, frame_len, hop)` |
| Mel filterbank | `mel_filterbank(n_mels, n_fft, sr)` |
| Log-mel | `log_transform(mel_spec, eps=1e-10)` |
| MFCC | `dct_ii(x, n_coeffs)` |
| Voto k-NN | `knn(q, bank, labels, k=3)` |

## Referencia: k-NN con MFCC
type: annotated-code
lang: python
from: phases/06-speech-and-audio/03-audio-classification/code/main.py

```python
sr = 8000                                   # frecuencia del ejemplo
mag = stft_mag(signal, frame_len, hop)      # Hann y después DFT por trama
fb = mel_filterbank(n_mels, frame_len, sr)  # n_mels x (n_fft // 2 + 1)
mels = apply_filterbank(mag, fb)            # suma ponderada por banda mel
lm = log_transform(mels)                    # log(max(v, eps))
feats = [dct_ii(f, n_mfcc) for f in lm]     # 13 coeficientes por trama
emb = summarize(feats)                      # media y varianza, 26 dimensiones
pred = knn(emb, X_train, y_train, k=3)      # voto mayoritario entre los k más similares por coseno
```

## Puntúa un modelo
type: annotated-code
lang: python
from: phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md
span: 2

```python
from jiwer import wer, Compose, ToLowerCase, RemovePunctuation, Strip
transform = Compose([ToLowerCase(), RemovePunctuation(), Strip()])
score = wer(truth="Please turn on the lights.", hypothesis="please turn on the light",
            truth_transform=transform, hypothesis_transform=transform)
sv = EncoderClassifier.from_hparams("speechbrain/spkrec-ecapa-voxceleb")
secs = torch.nn.functional.cosine_similarity(emb_ref, emb_clone, dim=-1).item()  # SECS
fad = FrechetAudioDistance()
score = fad.get_fad_score("generated_folder/", "reference_folder/")  # cuanto menor, mejor
```

## Librerías
type: command-table
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/03-audio-classification/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

| Comando | Qué hace |
|---|---|
| `soundfile` | Lee WAV, FLAC, OGG como float32 |
| `torchaudio.transforms.Resample` | Remuestrea con anti-aliasing incluido |
| `numpy.fft.rfft` | FFT real para audio real |
| `torch.stft` | STFT vectorizada |
| `librosa.power_to_db` | dB normalizada por referencia |
| `ffprobe` | Reporta sr, canales y codec de un archivo |
| `jiwer` | WER y CER con normalización |
| `ASTForAudioClassification.from_pretrained` | Carga AST para fine-tune |

## Elige un clasificador
type: concepts
from: phases/06-speech-and-audio/03-audio-classification/docs/en.md

- **Menos de 1000 clips**: k-NN sobre medias de MFCC más aumento de datos de audio.
- **De 1K a 100K clips**: BEATs o AST con ajuste fino.
- **Más de 100K clips**: entrena desde cero o haz ajuste fino del codificador de Whisper.
- **Tiempo real, borde**: CNN de 40 MFCCs, cuantizada a int8.
- **Multietiqueta**: BEATs-iter3 con pérdida BCE, mixup y SpecAugment.
- **Clases exclusivas**: reporta exactitud top-1 y top-5.
- **Clases desbalanceadas**: reporta exhaustividad por clase y F1 macro.

## Métricas
type: glossary
from: phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

- **WER**: Word Error Rate. (S + D + I) / N tras normalización.
- **CER**: Character Error Rate. Para tonos.
- **RTFx**: segundos de audio por segundo de reloj. Más alto es mejor.
- **MOS**: Mean Opinion Score. De 1 a 5, 20+ oyentes, 100+ muestras.
- **UTMOS**: predictor MOS aprendido. Correlaciona ~0.9 con el MOS humano.
- **SECS**: coseno ECAPA entre referencia y clon. Sobre 0.75 es reconocible.
- **EER**: umbral donde FAR iguala a FRR. ECAPA en VoxCeleb1-O: 0.87%.
- **DER**: (FA + Miss + Confusion) / tiempo total de hablante.
- **FAD**: distancia de Fréchet sobre embeddings VGGish. Más bajo es mejor.

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Basura que parece bug del modelo | Estéreo 44.1 kHz directo a Whisper | Remuestrea a mono float32 16 kHz |
| Pico de FFT en una frecuencia falsa | Energía sobre Nyquist con aliasing | Filtro pasa bajos antes de reducir la tasa |
| Fallo silencioso tras el despliegue | 80 mels en entrenamiento, 128 en inferencia | Registra la forma de la característica en ambos extremos |
| Los mels se ven distinto | Caracterizado a 22.05 kHz | Fija el SR antes de caracterizar |
| La entrada de Whisper parece mal | dB-mel, no log-mel | Aliméntalo con log-mel. El código custom no lo autodetecta |
| El WER se duplica en producción | Norma por enunciado en entrenamiento, global en inferencia | Usa la misma normalización |
| Tramas finales planas | Relleno de ceros al final del clip | Rellena simétricamente o replica |
| 5% de WER esconde 30% en acentos | WER agregado | Reporta por segmento demográfico |

## Preguntas
type: qa
from: phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

- **¿Por qué mel, y no Hz?** Los humanos oyen el tono en escala logarítmica.
- **¿Por qué una ventana?** Elimina la fuga espectral en los bordes de la trama.
- **¿Por qué log-magnitude?** Las magnitudes crudas abarcan 5-6 órdenes de magnitud.
- **¿FFT más grande?** Mejor resolución de frecuencia. Peor resolución de tiempo.
- **¿Por qué FFT, y no DFT?** La DFT es O(N²). La FFT es O(N log N).
- **¿Por qué minDCF?** Pondera el costo en un punto de operación elegido.

## Consejos
type: tips
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/03-audio-classification/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

- Igualá la tasa de muestreo antes que cualquier otra cosa.
- Si no trabajas con música, empieza con 80 log-mels.
- Empieza con un backbone congelado, no con un modelo nuevo.
- Usa muestreo balanceado en entrenamiento, no en evaluación.
- Normaliza el texto antes de puntuar WER. Reporta la regla.
- Reporta P50/P95/P99 para latencia.
- Conserva un conjunto de reserva propio. Los benchmarks públicos se saturan.