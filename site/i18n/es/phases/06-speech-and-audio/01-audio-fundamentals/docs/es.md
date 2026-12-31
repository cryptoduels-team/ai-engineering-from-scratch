# Fundamentos de audio — Formas de onda, muestreo y transformada de Fourier

> Las formas de onda son la señal cruda. Los espectrogramas son la representación. Las características Mel son la forma amigable para ML. Todo pipeline moderno de ASR y TTS sube esta escalera, y el primer peldaño es entender el muestreo y Fourier.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 1 · 06 (Vectores y matrices), Fase 1 · 14 (Distribuciones de probabilidad)
**Tiempo:** ~45 minutos

## El problema

Un micrófono produce una señal de presión frente al tiempo. Tu red neuronal consume tensores. Entre ambos se interpone una pila de convenciones que, cuando se violan, producen errores silenciosos: el modelo entrena bien pero el WER se duplica, o el TTS se publica con un siseo, o un sistema de clonación de voz memoriza el micrófono en lugar del hablante.

Todo error en sistemas de voz se remonta a una De tres preguntas:

1. ¿A qué frecuencia de muestreo se grabaron los datos y qué espera el modelo?
2. ¿La señal presenta aliasing?
3. ¿Estás operando sobre muestras crudas o sobre una representación en frecuencia?

Si aciertas con estas, el resto de la Fase 6 es manejable. Si te equivocas, hasta Whisper-Large-v4 produce basura.

## El concepto

![Forma de onda, muestreo, transformada discreta de Fourier e intervalos de frecuencia](../assets/audio-fundamentals.svg)

**Forma de onda.** Un arreglo unidimensional de flotantes en `[-1.0, 1.0]`. Indexado por número de muestra. Para convertir a segundos, divide entre la frecuencia de muestreo: `t = n / sr`. Un clip de 10 segundos a 16 kHz es un arreglo de 160,000 flotantes.

**Frecuencia de muestreo (sr).** Cuántas muestras por segundo. Frecuencias comunes en 2026:

| Frecuencia | Uso |
|------|-----|
| 8 kHz | Telefonía, VOIP heredado. Nyquist a 4 kHz elimina las consonantes. Evitar para ASR. |
| 16 kHz | Estándar de ASR. Whisper, Parakeet y SeamlessM4T v2 consumen todos 16 kHz. |
| 22.05 kHz | Entrenamiento de vocoders TTS para modelos antiguos. |
| 24 kHz | TTS moderno (Kokoro, F5-TTS, xTTS v2). |
| 44.1 kHz | Audio de CD, música. |
| 48 kHz | Cine, audio profesional, TTS de alta fidelidad (VALL-E 2, NaturalSpeech 3). |

**Nyquist-Shannon.** Una frecuencia de muestreo de `sr` puede representar sin ambigüedad frecuencias hasta `sr/2`. El límite de `sr/2` es la *frecuencia de Nyquist*. La energía por encima de Nyquist sufre *aliasing* — se pliega hacia frecuencias inferiores — y corrompe la señal. Aplica siempre un filtro pasa-bajos antes de hacer downsampling.

**Profundidad de bits.** El PCM de 16 bits (int16 con signo, rango ±32,767) es el formato universal de intercambio. 24 bits para música, float de 32 bits para DSP interno. Bibliotecas como `soundfile` leen int16 pero exponen arreglos float32 en `[-1, 1]`.

**Transformada de Fourier.** Cualquier señal finita es una suma de senoides a diferentes frecuencias. La Transformada Discreta de Fourier (DFT) calcula, para `N` muestras, `N` coeficientes complejos — uno por bin de frecuencia. `bin k` se corresponde con la frecuencia `k · sr / N` Hz. La magnitud es la amplitud en esa frecuencia, y el ángulo, la fase.

**FFT.** Transformada Rápida de Fourier: un algoritmo `O(N log N)` para la DFT cuando `N` es una potencia de 2. Toda biblioteca de audio usa FFT internamente. Una FFT de 1024 muestras a 16 kHz da 512 bins de frecuencia utilizables que cubren 0–8 kHz a una resolución de 15.6 Hz.

**Encuadre + ventana.** No calculamos la FFT de un clip completo. Lo cortamos en *marcos* solapados (típicamente 25 ms con un salto de 10 ms), multiplicamos cada marco por una función ventana (Hann, Hamming) para eliminar las discontinuidades de los bordes y luego calculamos la FFT de cada marco. Esto es la transformada de Fourier de tiempo corto (STFT). La Lección 02 continúa a partir de aquí.

```figure
mel-scale
```

## Constrúyelo

### Paso 1: leer un clip y graficar la forma de onda

`code/main.py` usa solo el módulo `wave` de la biblioteca estándar para mantener la demo libre de dependencias. Para producción usarás `soundfile` o `torchaudio.load` (ambos devuelven tuplas `(waveform, sr)`):

```python
import soundfile as sf
waveform, sr = sf.read("clip.wav", dtype="float32")  # forma (T,), sr=int
```

### Paso 2: sintetizar una onda senoidal desde primeros principios

```python
import math

def sine(freq_hz, sr, seconds, amp=0.5):
    n = int(sr * seconds)
    return [amp * math.sin(2 * math.pi * freq_hz * i / sr) for i in range(n)]
```

Una senoide de 440 Hz (el La de concierto) a 16 kHz durante 1 segundo son 16,000 flotantes. Escríbela con `wave.open(..., "wb")` usando codificación PCM de 16 bits.

### Paso 3: calcular la DFT a mano

```python
def dft(x):
    N = len(x)
    out = []
    for k in range(N):
        re = sum(x[n] * math.cos(-2 * math.pi * k * n / N) for n in range(N))
        im = sum(x[n] * math.sin(-2 * math.pi * k * n / N) for n in range(N))
        out.append((re, im))
    return out
```

`O(N²)` — bien para `N=256` y confirmar la corrección, inútil para audio real. El código real llama a `numpy.fft.rfft` o a `torch.fft.rfft`.

### Paso 4: encontrar la frecuencia dominante

El índice del pico de magnitud `k_star` se mapea a la frecuencia `k_star * sr / N`. Ejecutar esto sobre la senoide de 440 Hz debería devolver un pico en el bin `440 * N / sr`.

### Paso 5: demostrar el aliasing

Muestrea una senoide de 7 kHz a 10 kHz (Nyquist = 5 kHz). El tono de 7 kHz está por encima de Nyquist y se pliega a `10 − 7 = 3 kHz`. El pico de la FFT aparece en 3 kHz. Esta es la demostración clásica de aliasing y la razón por la que todo DAC/ADC viene con un filtro pasa-bajos ideal (brick-wall).

## Úsalo

La pila que de verdad pondrás en producción en 2026:

| Tarea | Biblioteca | Por qué |
|------|---------|-----|
| Leer/escribir WAV/FLAC/OGG | `soundfile` (envoltorio de libsndfile) | El más rápido, estable, devuelve float32. |
| Remuestrear | `torchaudio.transforms.Resample` o `librosa.resample` | Anti-aliasing correcto integrado. |
| STFT / Mel | `torchaudio` o `librosa` | Compatible con GPU; ecosistema PyTorch. |
| Streaming en tiempo real | `sounddevice` o `pyaudio` | Bindings de PortAudio multiplataforma. |
| Inspeccionar un archivo | `ffprobe` o `soxi` | CLI, rápido, informa sr/canales/codec. |

Regla de decisión: **iguala la frecuencia de muestreo antes de igualar cualquier otra cosa**. Whisper espera float32 mono a 16 kHz. Pásale 44.1 kHz estéreo y obtendrás basura que parece un error del modelo.

## Lánzalo

Guarda como `outputs/skill-audio-loader.md`. El skill te ayuda a comprobar que la entrada de audio coincide con las expectativas del modelo aguas abajo y remuestrea correctamente cuando no es así.

## Ejercicios

1. **Fácil.** Sintetiza una mezcla de 1 segundo de 220 Hz + 440 Hz + 880 Hz a 16 kHz. Ejecuta la DFT. Confirma tres picos en los bins esperados.
2. **Medio.** Graba un WAV de 3 segundos de tu voz a 48 kHz. Remuestrea a 16 kHz usando `torchaudio.transforms.Resample` (con anti-aliasing) y luego a 16 kHz usando decimación ingenua (cada tercera muestra). Aplica la FFT a ambas. ¿Dónde aparece el aliasing?
3. **Difícil.** Construye la STFT desde cero usando solo `math` y la DFT del Paso 3. Tamaño de marco 400, salto 160, ventana Hann. Grafica las magnitudes con `matplotlib.pyplot.imshow`. Este es el espectrograma de la Lección 02.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Frecuencia de muestreo | Cuántas muestras por segundo | Frecuencia en Hz a la que el ADC mide la señal. |
| Nyquist | La frecuencia máxima que puedes representar | `sr/2`; la energía por encima sufre aliasing de vuelta hacia abajo. |
| Profundidad de bits | Resolución de cada muestra | `int16` = 65,536 niveles; `float32` = precisión de 24 bits en `[-1, 1]`. |
| DFT | La transformada de Fourier para secuencias | `N` muestras → `N` coeficientes de frecuencia complejos. |
| FFT | La DFT rápida | Algoritmo `O(N log N)` que requiere `N` = potencia de 2. |
| Bin | Columna de frecuencia | `k · sr / N` Hz; resolución = `sr / N`. |
| STFT | Lo que hay detrás del espectrograma | FFT por marcos + ventana a lo largo del tiempo. |
| Aliasing | Fantasmas de frecuencia extraños | Energía por encima de Nyquist que se refleja hacia bins inferiores. |

## Lecturas adicionales

- [Shannon (1949). Communication in the Presence of Noise](https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf) — el artículo detrás del teorema de muestreo.
- [Smith — The Scientist and Engineer's Guide to Digital Signal Processing](https://www.dspguide.com/ch8.htm) — el libro de texto canónico de DSP, gratuito.
- [Documentación de librosa — introducción al audio](https://librosa.org/doc/latest/auto_tutorials/index.html) — recorrido práctico con código.
- [Heinrich Kuttruff — Room Acoustics (6.ª ed.)](https://www.taylorfrancis.com/books/mono/10.1201/9781315372150/room-acoustics-heinrich-kuttruff) — referencia para entender por qué el audio del mundo real no es una sinusoide limpia.
- [Steve Eddins — FFT Interpretation notebook](https://blogs.mathworks.com/steve/2020/03/30/fft-spectrum-and-spectral-densities/) — la intuición de los bins de frecuencia, aclarada en 10 minutos.