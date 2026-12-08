---
id: signals-fourier
title: Complex Numbers, Fourier and Signals
code: CN
subtitle: Complex rotations, DFT and FFT, windows, sampling, spectrograms, mel filterbanks and MFCCs. Python from the lessons.
hue: 290
sources: phases/01-math-foundations/19-complex-numbers, phases/01-math-foundations/20-fourier-transform, phases/06-speech-and-audio/01-audio-fundamentals, phases/06-speech-and-audio/02-spectrograms-mel-features
source_hash: 0f1df4b429171683
---

## FFT de Cooley-Tukey, 8 puntos
type: architecture
from: phases/01-math-foundations/20-fourier-transform/docs/en.md

```arch
node | x | 1,1 | x[0..7] | 8 samples
node | even | 2,1 | Even half | x[0,2,4,6]
node | odd | 2,2 | Odd half | x[1,3,5,7]
node | ek | 3,1 | E[0..3] | 4-pt FFT
node | ok | 3,2 | O[0..3] | 4-pt FFT
node | out | 4,1 | X[0..7] | E[k] +/- twiddle * O[k]
edge | x | even | split
edge | x | odd | split
edge | even | ek |
edge | odd | ok |
edge | ek | out | combine
edge | ok | out | twiddle
```

## De la forma de onda a log-mel y MFCC
type: flow
from: phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/code/main.py

1. **Frame**: corta ventanas de 25 ms con un hop de 10 ms. A 16 kHz son 400 y 160 muestras.
2. **Ventana**: multiplica cada frame por `hann(N)`. Afina los bordes a cero.
3. **STFT**: toma la magnitud de la FFT de cada frame. La forma es `(n_frames, n_freq_bins)`.
4. **Mel**: multiplica por el filterbank triangular. 80 mels de 0 a 8 kHz es el estándar de ASR.
5. **Log**: `log(mel_spec + 1e-10)` comprime el rango dinámico.
6. **MFCC**: aplica `dct_ii` a cada frame log-mel. Conserva los primeros 13 coeficientes.

## Tareas en código
type: task-table
from: phases/01-math-foundations/19-complex-numbers/docs/en.md, phases/01-math-foundations/20-fourier-transform/docs/en.md, phases/01-math-foundations/20-fourier-transform/code/fourier.py, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md

| Tarea | Código |
|---|---|
| Rotar un punto 45 grados | `point * euler(math.pi / 4)` |
| N puntos en la circunferencia unitaria | `roots_of_unity(N)` |
| Transformar e invertir, O(N^2) | `dft(x)`, luego `idft(X)` |
| Transformación rápida, potencia de 2 | `fft(x)` |
| Energía por frecuencia | `power_spectrum(X)` |
| Convolución lineal por FFT | `convolve_fft(x, h)` |
| Partir una señal en frames | `frame(signal, frame_len, hop)` |
| Matriz de mel filterbank | `mel_filterbank(n_mels, n_fft, sr)` |

## Espectros en NumPy y SciPy
type: annotated-code
lang: python
from: phases/01-math-foundations/19-complex-numbers/docs/en.md, phases/01-math-foundations/20-fourier-transform/docs/en.md, phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md

```python
waveform, sr = sf.read("clip.wav", dtype="float32")  # float32 in [-1, 1]
spectrum = np.fft.fft(signal)
freqs = np.fft.fftfreq(256, d=1/256)  # frequency of each bin
power = np.abs(spectrum) ** 2  # power spectrum
window = windows.hann(256)  # from scipy.signal
result = fftconvolve(signal, kernel, mode='full')
frequencies, times, Zxx = stft(signal, fs=sample_rate, nperseg=256)
spectrogram = np.abs(Zxx) ** 2  # (n_frequencies, n_time_frames)
print(cmath.exp(1j * cmath.pi))  # Euler: close to -1
```

## Features mel desde cero
type: annotated-code
lang: python
from: phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/code/main.py

```python
def hz_to_mel(f):
    return 2595.0 * math.log10(1.0 + f / 700.0)
mag = stft_magnitude(signal, frame_len=400, hop=160)  # Hann + DFT per frame
fb = mel_filterbank(n_mels, n_fft, sr)  # 80 mels, n_fft=400 gives (80, 201)
mel_spec = apply_filterbank(cmag, fb)  # one weighted sum per mel bin
lm = log_transform(mel_spec)  # eps=1e-10
mfcc = dct_ii(lm[len(lm) // 2], 13)  # coefficient 0 is overall energy
```

## Fórmulas clave
type: concepts
from: phases/01-math-foundations/19-complex-numbers/docs/en.md, phases/01-math-foundations/20-fourier-transform/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md

- **Multiplicar**: $(a + bi)(c + di) = (ac - bd) + (ad + bc)i$. Las magnitudes se multiplican, los ángulos se suman.
- **Polar**: $r = \sqrt{a^2 + b^2}$ y $\theta = \mathop{\mathrm{atan2}}(b, a)$.
- **Euler**: $e^{i\theta} = \cos\theta + i \sin\theta$. Multiplica por él para rotar $\theta$.
- **DFT**: $X[k] = \sum_{n=0}^{N-1} x[n] \, e^{-2\pi i k n/N}$.
- **DFT inversa**: exponente positivo y un factor $1/N$. La reconstrucción es exacta.
- **Bins**: $f_k = k \cdot f_s / N$, resolución $f_s / N$, máximo $f_s / 2$.
- **Teorema de la convolución**: $x * h = \text{IFFT}(\text{FFT}(x) \cdot \text{FFT}(h))$.
- **Mel**: $m = 2595 \cdot \log_{10}(1 + f / 700)$.

## Tasas de muestreo
type: command-table
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md

| Comando | Qué hace |
|---|---|
| 8 kHz | Telefonía. Nyquist en 4 kHz mata las consonantes. Evítalo para ASR |
| 16 kHz | Estándar de ASR. Un clip de 10 s son 160 000 floats |
| 22.05 kHz | Entrenamiento del vocoder TTS de modelos viejos |
| 24 kHz | TTS moderno |
| 44.1 kHz | Audio CD, música |
| 48 kHz | Cine, audio pro, TTS de alta fidelidad |

## Funciones de ventana
type: command-table
from: phases/01-math-foundations/20-fourier-transform/docs/en.md

| Comando | Qué hace |
|---|---|
| Rectangular | Sin ventana. Lóbulos laterales -13 dB. Señal exactamente periódica en N |
| Hann | 0.5 (1 - cos(2 pi n / (N-1))). -31 dB. Uso general |
| Hamming | 0.54 - 0.46 cos(2 pi n / (N-1)). -42 dB. Análisis de voz |
| Blackman | Lóbulo principal ancho. -58 dB. La supresión de lóbulos laterales es crítica |

## Números y valores por defecto
type: defaults
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Longitud de frame a 16 kHz | 400 | Ventana de 25 ms |
| Hop a 16 kHz | 160 | 10 ms. 10 s dan 998 frames |
| Bins mel para ASR | 80 | La clasificación de audio usa 128 |
| Coeficientes MFCC | 13 | Keyword spotting usa 40 |
| Épsilon log-mel | 1e-10 | Dentro de log(mel_spec + eps) |
| Épsilon log-magnitud | 1e-6 | Dentro de log(abs(X) + eps) |
| FFT de 1024 puntos a 16 kHz | 15.6 Hz | 512 bins útiles de 0 a 8 kHz |
| Formato de intercambio PCM | 16-bit | int16, rango más/menos 32 767 |

## Solución de problemas
type: troubleshooting
from: phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md, phases/01-math-foundations/20-fourier-transform/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Salida basura que parece un bug del modelo | Desajuste de tasa de muestreo | Casa la tasa de muestreo primero. 16 kHz mono float32 |
| Un tono de 7 kHz pico en 3 kHz | Aliasing por encima de Nyquist | Filtra pasa-bajas antes de downsamplear |
| Frecuencias altas espurias | Fuga espectral en los bordes del frame | Aplica una ventana Hann o Hamming |
| Fallo silencioso en inferencia | Conteo de mels desajustado, 80 contra 128 | Registra la forma de la feature en ambos extremos |
| Entrada equivocada para Whisper | dB-mel, no log-mel | Suministra log-mel |
| El WER se duplica en producción | Drift de normalización | Usa la misma normalización en entrenamiento e inferencia |
| Espectro plano en los últimos frames | Padding de ceros al final | Rellena simétricamente o replica |
| La convolución por FFT da la vuelta | La DFT calcula convolución circular | Zero-pad a N + M - 1 |

## Preguntas
type: qa
from: phases/01-math-foundations/19-complex-numbers/docs/en.md, phases/01-math-foundations/20-fourier-transform/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md

- **¿El zero-padding añade resolución?** No. La resolución necesita $T = 1 / \Delta f$ segundos de datos.
- **¿Por qué conservar solo los primeros N/2 + 1 bins?** Con entrada real, $X[N-k]$ es el conjugado de $X[k]$.
- **¿Por qué i es una rotación?** Multiplica por i para girar 90 grados. Dos giros dan $i^2 = -1$.
- **¿Cómo usa esto RoPE?** Rota queries y keys. La posición relativa se convierte en un ángulo.
- **¿Por qué mel y no Hz?** La gente oye el pitch en escala logarítmica. 100 a 200 Hz suena como 1000 a 2000 Hz.
- **¿Qué dice Parseval?** La energía es la misma en los dominios del tiempo y la frecuencia.

## Consejos
type: tips
from: phases/01-math-foundations/19-complex-numbers/docs/en.md, phases/01-math-foundations/20-fourier-transform/docs/en.md, phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md

- Empieza con 80 log-mels salvo que trabajes con música.
- Una FFT más grande da mejor resolución de frecuencia y peor resolución temporal.
- Usa una longitud potencia de 2 para la FFT. Zero-pad a la siguiente potencia de 2.
- Las N raíces de la unidad tienen magnitud 1 y suman cero.
- Comprueba `idft(dft(x))` contra x. Debe coincidir a precisión de máquina.
- El coeficiente 0 del MFCC codifica la energía total. Los modelos suelen descartarlo.