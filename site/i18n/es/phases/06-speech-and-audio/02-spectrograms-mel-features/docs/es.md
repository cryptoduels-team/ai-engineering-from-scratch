# Espectrogramas, escala de mel y características de audio

> Las redes neuronales no consumen bien las formas de onda crudas. Consumen espectrogramas. Los espectrogramas de mel los consumen aún mejor. Cada sistema ASR, TTS y clasificador de audio en 2026 vive o muere por esta única decisión de preprocesamiento.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 6 · 01 (Fundamentos de audio)
**Tiempo:** ~45 minutos

## El problema

Toma un clip de 10 segundos a 16 kHz. Son 160.000 flotantes, todos en `[-1, 1]`, casi perfectamente incorrelacionados con la etiqueta «perro ladrando» o «la palabra gato». La forma de onda cruda contiene la información, pero en una representación que el modelo no puede extraer fácilmente. Dos fonemas idénticos pronunciados con 100 ms de diferencia tienen muestras crudas completamente distintas.

Un espectrograma soluciona esto. Colapsa el detalle temporal allí donde la percepción humana lo ignora (el jitter de microsegundos) y conserva la estructura allí donde la percepción presta atención (qué frecuencias son energéticas, en ventanas de tiempo de ~10–25 ms).

Los espectrogramas de mel dan un paso más. Los humanos perciben el tono logarítmicamente: 100 Hz frente a 200 Hz suena «a la misma distancia» que 1000 Hz frente a 2000 Hz. La escala de mel deforma el eje de frecuencias para reflejarlo. Un espectrograma en escala de mel es la característica más importante del ML de voz desde 2010 hasta 2026.

## El concepto

![Escalera de forma de onda a STFT a espectrograma mel a MFCC](../assets/mel-features.svg)

**STFT (transformada de Fourier de tiempo corto).** Corta la forma de onda en tramos superpuestos (típico: ventana de 25 ms, salto de 10 ms = 400 muestras / 160 muestras a 16 kHz). Multiplica cada tramo por una función de ventana (Hann es la opción por defecto; Hamming tiene un compromiso ligeramente distinto). Aplica la FFT a cada tramo. Apila los espectros de magnitud en una matriz de forma `(n_frames, n_freq_bins)`. Ese es tu espectrograma.

**Log-magnitud.** Las magnitudes crudas abarcan 5-6 órdenes de magnitud. Toma `log(|X| + 1e-6)` o `20 * log10(|X|)` para comprimir el rango dinámico. Todo pipeline de producción usa log-magnitud, no magnitud cruda.

**Escala de mel.** La frecuencia `f` en Hz se mapea a mel `m` mediante $m = 2595 \cdot \log_{10}(1 + f / 700)$. El mapeo es aproximadamente lineal por debajo de 1 kHz y aproximadamente logarítmico por encima. 80 bins de mel que cubren 0–8 kHz es la entrada estándar de ASR.

**Banco de filtros de mel.** Un conjunto de filtros triangulares espaciados uniformemente en la escala de mel. Cada filtro es una suma ponderada de bins FFT adyacentes. Multiplicar la magnitud de la STFT por la matriz del banco de filtros da el espectrograma de mel en un solo matmul.

**Espectrograma de log-mel.** `log(mel_spec + 1e-10)`. La entrada de Whisper. La entrada de Parakeet. La entrada de SeamlessM4T. El frontend de audio universal de 2026.

**MFCC.** Toma el espectrograma de log-mel, aplica una DCT (tipo II), conserva los primeros 13 coeficientes. Decorrelaciona las características y comprime aún más. Fue la característica dominante hasta aproximadamente 2015, cuando las CNN/Transformers sobre log-mels crudos la alcanzaron. Todavía se usa en reconocimiento de hablante (x-vectors, ECAPA).

**Compromiso de resolución.** Una FFT más grande = mejor resolución en frecuencia pero peor resolución en tiempo. 25 ms / 10 ms es el valor por defecto en ML de audio; 50 ms / 12.5 ms para música; 5 ms / 2 ms para la detección de transitorios (golpes de batería, oclusivas).

```figure
spectrogram-window
```

## Constrúyelo

### Paso 1: segmentar la forma de onda en tramos

```python
def frame(signal, frame_len, hop):
    n = 1 + (len(signal) - frame_len) // hop
    return [signal[i * hop : i * hop + frame_len] for i in range(n)]
```

Un clip de 10 segundos a 16 kHz con `frame_len=400, hop=160` produce 998 tramos.

### Paso 2: ventana de Hann

```python
import math

def hann(N):
    return [0.5 * (1 - math.cos(2 * math.pi * n / (N - 1))) for n in range(N)]
```

Multiplica elemento a elemento antes de la FFT. Elimina la fuga espectral provocada por truncar en extremos distintos de cero.

### Paso 3: magnitud de la STFT

```python
def stft_magnitude(signal, frame_len=400, hop=160):
    win = hann(frame_len)
    frames = frame(signal, frame_len, hop)
    return [magnitudes(dft([w * s for w, s in zip(win, f)])) for f in frames]
```

En producción se usan `torch.stft` o `librosa.stft` (basados en FFT, vectorizados). El bucle de aquí es pedagógico; se ejecuta en clips cortos en `code/main.py`.

### Paso 4: banco de filtros de mel

```python
def hz_to_mel(f):
    return 2595.0 * math.log10(1.0 + f / 700.0)

def mel_to_hz(m):
    return 700.0 * (10 ** (m / 2595.0) - 1)

def mel_filterbank(n_mels, n_fft, sr, fmin=0, fmax=None):
    fmax = fmax or sr / 2
    mels = [hz_to_mel(fmin) + (hz_to_mel(fmax) - hz_to_mel(fmin)) * i / (n_mels + 1)
            for i in range(n_mels + 2)]
    hzs = [mel_to_hz(m) for m in mels]
    bins = [int(h * n_fft / sr) for h in hzs]
    fb = [[0.0] * (n_fft // 2 + 1) for _ in range(n_mels)]
    for m in range(n_mels):
        for k in range(bins[m], bins[m + 1]):
            fb[m][k] = (k - bins[m]) / max(1, bins[m + 1] - bins[m])
        for k in range(bins[m + 1], bins[m + 2]):
            fb[m][k] = (bins[m + 2] - k) / max(1, bins[m + 2] - bins[m + 1])
    return fb
```

80 mels que cubren 0–8 kHz con `n_fft=400` dan una matriz `(80, 201)`. Multiplica la magnitud de la STFT `(n_frames, 201)` por la transpuesta para obtener el espectrograma de mel `(n_frames, 80)`.

### Paso 5: log-mel

```python
def log_mel(mel_spec, eps=1e-10):
    return [[math.log(max(v, eps)) for v in frame] for frame in mel_spec]
```

Alternativas comunes: `librosa.power_to_db` (dB normalizados a una referencia), `10 * log10(power + eps)`. Whisper usa una rutina más elaborada de clip + normalize (ver `log_mel_spectrogram` en Whisper).

### Paso 6: MFCC

```python
def dct_ii(x, n_coeffs):
    N = len(x)
    return [
        sum(x[n] * math.cos(math.pi * k * (2 * n + 1) / (2 * N)) for n in range(N))
        for k in range(n_coeffs)
    ]
```

Aplica la DCT a cada tramo de log-mel y conserva los primeros 13 coeficientes. Esa es tu matriz de MFCC. El primer coeficiente suele descartarse (codifica la energía global).

## Úsalo

El stack de 2026:

| Tarea | Características |
|------|----------|
| ASR (Whisper, Parakeet, SeamlessM4T) | 80 log-mels, salto de 10 ms, ventana de 25 ms |
| Modelo acústico TTS (VITS, F5-TTS, Kokoro) | 80 mels, salto de 5–12 ms para un control temporal fino |
| Clasificación de audio (AST, PANNs, BEATs) | 128 log-mels, salto de 10 ms |
| Embedding de hablante (ECAPA-TDNN, WavLM) | 80 log-mels o SSL sobre forma de onda cruda |
| Música (MusicGen, Stable Audio 2) | Tokens discretos de EnCodec (no mels) |
| Detección de palabras clave | 40 MFCC para dispositivos diminutos |

Regla general: **si no trabajas con música, empieza con 80 log-mels.** La carga de la prueba recae sobre cualquier desviación.

## Errores que aún llegan a producción en 2026

- **Desajuste en la cantidad de mels.** Entrenar con 80 mels e inferir con 128 mels. Fallo silencioso. Registra la forma de las características en ambos extremos.
- **Desajuste de frecuencia de muestreo aguas arriba.** Los mels calculados a 22.05 kHz se ven distintos de los de 16 kHz. Corrige la SR *antes* de extraer las características.
- **dB frente a log.** Whisper espera log-mel, no dB-mel. Algunos pipelines de HF lo autodetectan; tu código propio no.
- **Deriva de normalización.** Normalización por enunciado durante el entrenamiento, normalización global durante la inferencia. Bug de producción que duplica el WER.
- **Fuga por el relleno.** Rellenar con ceros el final de un clip produce un espectro plano en los tramos finales. Rellena simétricamente o replica.

## Ponlo en producción

Guárdalo como `outputs/skill-feature-extractor.md`. La skill elige el tipo de característica, la cantidad de mels, el tramo/salto y la normalización para un modelo objetivo dado.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Sintetiza un chirp (barrido de frecuencia 200 → 4000 Hz) e imprime el bin de mel argmax por tramo. Grafica (opcional) y confirma que coincide con el barrido.
2. **Intermedio.** Vuelve a ejecutar con `n_mels` en `{40, 80, 128}` y `frame_len` en `{200, 400, 800}`. Mide el ancho de banda del pico agudo a lo largo del eje temporal. ¿Qué combinación resuelve mejor el chirp?
3. **Difícil.** Implementa `power_to_db` y compara la precisión de ASR de un pequeño clasificador CNN sobre AudioMNIST usando (a) log-mel crudo, (b) dB-mel con `ref=max`, (c) MFCC-13 + delta + delta-delta. Reporta la precisión top-1.

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|-----------------|-----------------------|
| Tramo | Un corte | Trozo de 25 ms de forma de onda que entra a una FFT. |
| Salto | Paso | Muestras entre tramos consecutivos; 10 ms es el valor por defecto de ASR. |
| Ventana | Lo de Hann/Hamming | Multiplicador punto a punto que reduce los bordes del tramo a cero. |
| STFT | Generador de espectrogramas | FFT por tramos y con ventana; produce una matriz tiempo × frecuencia. |
| Mel | Frecuencia deformada | Escala logarítmica de percepción; `m = 2595·log10(1 + f/700)`. |
| Banco de filtros | La matriz | Filtros triangulares que proyectan la STFT sobre bins de mel. |
| Log-mel | Entrada de Whisper | `log(mel_spec + eps)`; estandarizado en 2026. |
| MFCC | Característica de la vieja escuela | DCT del log-mel; 13 coeficientes, decorrelacionados. |

## Lecturas adicionales

- [Davis, Mermelstein (1980). Comparison of parametric representations for monosyllabic word recognition](https://ieeexplore.ieee.org/document/1163420) — el artículo de los MFCC.
- [Stevens, Volkmann, Newman (1937). A Scale for the Measurement of the Psychological Magnitude Pitch](https://pubs.aip.org/asa/jasa/article-abstract/8/3/185/735757/) — la escala de mel original.
- [OpenAI — código fuente de Whisper, log_mel_spectrogram](https://github.com/openai/whisper/blob/main/whisper/audio.py) — lee la implementación de referencia.
- [Documentación de extracción de características de librosa](https://librosa.org/doc/latest/api/feature.html) — referencia de `mfcc`, `melspectrogram` y de salto/ventana.
- [NVIDIA NeMo — preprocesamiento de audio](https://docs.nvidia.com/deeplearning/nemo/user-guide/docs/en/main/asr/asr_all.html#featurizers) — pipeline a escala de producción para los modelos Parakeet + Canary.