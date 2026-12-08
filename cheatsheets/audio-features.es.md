---
id: audio-features
title: Audio Features, Classification and Metrics
code: AF
subtitle: Sample, frame, window, mel, MFCC, classify and score audio. Stdlib Python from the lessons.
hue: 25
sources: phases/06-speech-and-audio/01-audio-fundamentals, phases/06-speech-and-audio/02-spectrograms-mel-features, phases/06-speech-and-audio/03-audio-classification, phases/06-speech-and-audio/17-audio-evaluation-metrics
source_hash: bfd4e5e3ac478c89
---

## De la waveform a la etiqueta
type: architecture
from: phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/03-audio-classification/docs/en.md, phases/06-speech-and-audio/03-audio-classification/code/main.py

```arch
node | wav | 1,1 | Waveform | floats in [-1, 1] | client
node | frame | 2,1 | Frames | 400 samples, hop 160 | process
node | stft | 3,1 | STFT | Hann window, FFT | process
node | mel | 4,1 | Mel filterbank | 80 triangles | process
node | log | 4,2 | Log-mel | Whisper input | store
node | mfcc | 3,2 | MFCC | DCT-II, keep 13 | process
node | pool | 2,2 | Pool | mean + var, 26 dims | process
node | clf | 1,2 | Classifier | k-NN, CNN, AST, BEATs | model
edge | wav | frame |
edge | frame | stft |
edge | stft | mel | magnitude
edge | mel | log | log
edge | log | mfcc | DCT
edge | mfcc | pool |
edge | pool | clf | cosine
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
- **Frames**: $1 + (T - L) / hop$. 10 s a 16 kHz dan 998 frames.
- **Mixup**: $x = \lambda x_1 + (1 - \lambda) x_2$, igual para $y$.

## Valores por defecto de features
type: defaults
from: phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Largo de frame | 400 | 25 ms a 16 kHz |
| Hop | 160 | 10 ms a 16 kHz |
| Ventana | Hann | Atienua los bordes del frame a cero |
| Bins mel, ASR | 80 | Cubren 0 a 8 kHz |
| Bins mel, clasificación | 128 | AST, PANNs, BEATs |
| Cantidad de MFCC | 13 | Descarta el coeficiente 0, es energía |
| Piso de log `eps` | 1e-10 | log(mel_spec + 1e-10) |
| Keyword spotting | 40 MFCCs | Para dispositivos diminutos |

## Tareas en código
type: task-table
from: phases/06-speech-and-audio/01-audio-fundamentals/code/main.py, phases/06-speech-and-audio/02-spectrograms-mel-features/code/main.py, phases/06-speech-and-audio/03-audio-classification/code/main.py

| Tarea | Código |
|---|---|
| Sintetizar un tono | `sine(freq_hz, sr, seconds, amp=0.5)` |
| Encontrar la frecuencia dominante | `peak_freq(samples, sr)` |
| Framinear una señal | `frame_signal(signal, frame_len, hop)` |
| Magnitud STFT | `stft_magnitude(signal, frame_len, hop)` |
| Mel filterbank | `mel_filterbank(n_mels, n_fft, sr)` |
| Log-mel | `log_transform(mel_spec, eps=1e-10)` |
| MFCC | `dct_ii(x, n_coeffs)` |
| Voto k-NN | `knn(q, bank, labels, k=3)` |

## Baseline k-NN con MFCC
type: annotated-code
lang: python
from: phases/06-speech-and-audio/03-audio-classification/code/main.py

```python
sr = 8000                                   # demo rate in the code
mag = stft_mag(signal, frame_len, hop)      # Hann, then DFT per frame
fb = mel_filterbank(n_mels, frame_len, sr)  # n_mels x (n_fft // 2 + 1)
mels = apply_filterbank(mag, fb)            # weighted sum per mel bin
lm = log_transform(mels)                    # log(max(v, eps))
feats = [dct_ii(f, n_mfcc) for f in lm]     # 13 coefficients per frame
emb = summarize(feats)                      # mean + var, 26 dims
pred = knn(emb, X_train, y_train, k=3)      # cosine top k, majority vote
```

## Pontúa un modelo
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
score = fad.get_fad_score("generated_folder/", "reference_folder/")  # lower is better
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

- **Menos de 1000 clips**: k-NN sobre medias de MFCC más augmentación de audio.
- **De 1K a 100K clips**: BEATs o AST con fine-tune.
- **Más de 100K clips**: entrena desde cero o fine-tunea el encoder de Whisper.
- **Tiempo real, edge**: CNN de 40 MFCCs, cuantizada a int8.
- **Multi-label**: BEATs-iter3 con loss BCE, mixup y SpecAugment.
- **Clases exclusivas**: reporta accuracy top-1 y top-5.
- **Clases desbalanceadas**: reporta recall por clase y macro F1.

## Métricas
type: glossary
from: phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

- **WER**: Word Error Rate. (S + D + I) / N tras normalización.
- **CER**: Character Error Rate. Para tonos.
- **RTFx**: segundos de audio por segundo de wall-clock. Más alto es mejor.
- **MOS**: Mean Opinion Score. De 1 a 5, 20+ oyentes, 100+ muestras.
- **UTMOS**: predictor MOS aprendido. Correlaciona ~0.9 con el MOS humano.
- **SECS**: coseno ECAPA entre referencia y clon. Sobre 0.75 es reconocible.
- **EER**: umbral donde FAR iguala a FRR. ECAPA en VoxCeleb1-O: 0.87%.
- **DER**: (FA + Miss + Confusion) / tiempo total de speaker.
- **FAD**: distancia de Fréchet sobre embeddings VGGish. Más bajo es mejor.

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Basura que parece bug del modelo | Estéreo 44.1 kHz directo a Whisper | Remuestrea a mono float32 16 kHz |
| Pico de FFT en una frecuencia falsa | Energía sobre Nyquist con aliasing | Filtro low-pass antes de downsamplear |
| Fallo silencioso tras el deploy | 80 mels en training, 128 en inference | Loguea la forma de la feature en ambos extremos |
| Los mels se ven distinto | Featurizado a 22.05 kHz | Fija el SR antes de featurizar |
| El input de Whisper parece mal | dB-mel, no log-mel | Aliméntalo con log-mel. El código custom no lo autodetecta |
| El WER se duplica en producción | Norma por utterance en training, global en inference | Usa la misma normalización |
| Frames finales planos | Zero-padding al final del clip | Pazzeа simétricamente o replica |
| 5% de WER esconde 30% en acentos | WER agregado | Reporta por segmento demográfico |

## Preguntas
type: qa
from: phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

- **¿Por qué mel, y no Hz?** Los humanos oyen el pitch en escala logarítmica.
- **¿Por qué una ventana?** Elimina la fuga espectral en los bordes del frame.
- **¿Por qué log-magnitude?** Las magnitudes crudas abarcan 5-6 órdenes de magnitud.
- **¿FFT más grande?** Mejor resolución de frecuencia. Peor resolución de tiempo.
- **¿Por qué FFT, y no DFT?** La DFT es O(N²). La FFT es O(N log N).
- **¿Por qué minDCF?** Pondera el costo en un punto de operación elegido.

## Consejos
type: tips
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/03-audio-classification/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

- Igualá la sample rate antes que cualquier otra cosa.
- Si no trabajas con música, empieza con 80 log-mels.
- Empieza con un backbone congelado, no con un modelo nuevo.
- Usa muestreo balanceado en training, no en evaluación.
- Normaliza el texto antes de pontuar WER. Reporta la regla.
- Reporta P50/P95/P99 para latencia.
- Conserva un held-out set propio. Los benchmarks públicos se saturan.