# La transformada de Fourier

> Toda señal es una suma de ondas senoidales. La transformada de Fourier te dice cuáles.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lecciones 01-04, 19 (números complejos)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar la DFT desde cero y verificarla contra la $O(N \log N)$ FFT de Cooley-Tukey
- Interpretar los coeficientes de frecuencia: extraer amplitud, fase y espectro de potencia de una señal
- Aplicar el teorema de convolución para realizar convolución vía multiplicación con FFT
- Conectar la descomposición en frecuencias de Fourier con las codificaciones posicionales del Transformer y las capas de convolución de las CNN

## El problema

Una grabación de audio es una secuencia de mediciones de presión a lo largo del tiempo. El precio de una acción es una secuencia de valores a lo largo de los días. Una imagen es una cuadrícula de intensidades de píxeles en el espacio. Todos estos son datos en el dominio del tiempo (o del espacio). Ves valores que cambian a lo largo de algún índice.

Pero muchos patrones son invisibles en el dominio del tiempo. ¿Esta señal de audio es un tono puro o un acorde? ¿Este precio de una acción tiene un ciclo semanal? ¿Esta imagen tiene una textura que se repite? Estas preguntas son sobre el contenido de frecuencias, y el dominio del tiempo lo esconde.

La transformada de Fourier convierte los datos del dominio del tiempo al dominio de la frecuencia. Toma una señal y la descompone en ondas senoidales de diferentes frecuencias. Cada onda senoidal tiene una amplitud (qué tan fuerte es) y una fase (dónde empieza). La transformada de Fourier te dice ambas.

Esto importa para el ML porque el pensamiento en el dominio de la frecuencia aparece en todas partes. Las redes neuronales convolucionales realizan convolución, que es multiplicación en el dominio de la frecuencia. Las codificaciones posicionales del Transformer usan descomposición en frecuencias para representar la posición. Los modelos de audio (reconocimiento de voz, generación de música) operan sobre espectrogramas -- representaciones en frecuencia del sonido. Los modelos de series temporales buscan patrones periódicos. Entender la transformada de Fourier te da el vocabulario para trabajar con todos ellos.

## El concepto

### La definición de la DFT

Dadas $N$ muestras $x[0], x[1], \ldots, x[N-1]$, la Transformada Discreta de Fourier produce $N$ coeficientes de frecuencia $X[0], X[1], \ldots, X[N-1]$:

```math
X[k] = \sum_{n=0}^{N-1} x[n] \, e^{-2\pi i k n/N} \qquad \text{for } k = 0, 1, \ldots, N-1
```

Cada $X[k]$ es un número complejo. Su magnitud $\lvert X[k] \rvert$ es proporcional a la amplitud de la frecuencia $k$. Sin normalización, un seno real de amplitud $A$ que cae exactamente en el bin $k$ da $\lvert X[k] \rvert = AN/2$, así que divide entre $N/2$ para leer la amplitud. Su fase $\angle X[k]$ te dice el desfase de esa frecuencia.

La idea clave: $e^{-2\pi i k n/N}$ es un fasor rotatorio a la frecuencia $k$. La DFT calcula la correlación entre la señal y cada una de las $N$ frecuencias espaciadas uniformemente. Si la señal contiene energía en la frecuencia $k$, la correlación es grande. Si no, es cercana a cero.

### Qué significa cada coeficiente

**$X[0]$: el componente DC.** Esta es la suma de todas las muestras -- proporcional a la media. Representa el desplazamiento constante (frecuencia cero) de la señal.

```math
X[0] = \sum_{n=0}^{N-1} x[n] \, e^0 = \text{sum of all samples}
```

**$X[k]$ para $1 \le k \le N/2$: frecuencias positivas.** $X[k]$ representa la frecuencia de $k$ ciclos por $N$ muestras. Un $k$ mayor significa una frecuencia más alta (oscilación más rápida).

**$X[N/2]$: la frecuencia de Nyquist.** La frecuencia más alta que puedes representar con $N$ muestras. Por encima de ella aparece el aliasing -- frecuencias altas que aparentan ser bajas.

**$X[k]$ para $N/2 < k < N$: frecuencias negativas.** Para señales de valores reales, $X[N-k] = \overline{X[k]}$. Las frecuencias negativas son imágenes especulares de las positivas. Por esto la información útil está en los primeros $N/2 + 1$ coeficientes.

### DFT inversa

La DFT inversa reconstruye la señal original a partir de sus coeficientes de frecuencia:

```math
x[n] = \frac{1}{N} \sum_{k=0}^{N-1} X[k] \, e^{2\pi i k n/N} \qquad \text{for } n = 0, 1, \ldots, N-1
```

Las únicas diferencias respecto a la DFT directa: el signo en el exponente es positivo (no negativo) y hay un factor de normalización $1/N$.

La DFT inversa es reconstrucción perfecta. No se pierde información. Puedes ir del dominio del tiempo al dominio de la frecuencia y de vuelta sin ningún error. La DFT es un cambio de base -- reexpresa la misma información en un sistema de coordenadas distinto.

### La FFT: cómo hacerla rápida

La DFT tal como se definió arriba es $O(N^2)$: para cada uno de los $N$ coeficientes de salida, sumas sobre las $N$ muestras de entrada. Para $N$ = 1 millón, eso son $10^{12}$ operaciones.

La Transformada Rápida de Fourier (FFT) calcula el mismo resultado en $O(N \log N)$. Para $N$ = 1 millón, eso son unos 20 millones de operaciones en lugar de un billón. Esto es lo que hace práctico el análisis de frecuencias.

El algoritmo de Cooley-Tukey (la FFT más común) funciona por divide y vencerás:

1. Divide la señal en muestras de índices pares e impares.
2. Calcula la DFT de cada mitad recursivamente.
3. Combina las dos DFT de medio tamaño usando "twiddle factors" $e^{-2\pi i k/N}$.

```math
\begin{aligned}
X[k] &= E[k] + e^{-2\pi i k/N} \, O[k] && \text{for } k = 0, \ldots, N/2 - 1 \\
X[k + N/2] &= E[k] - e^{-2\pi i k/N} \, O[k] && \text{for } k = 0, \ldots, N/2 - 1 \\[6pt]
\text{where } E &= \text{DFT of even-indexed samples} \\
O &= \text{DFT of odd-indexed samples}
\end{aligned}
```

La simetría significa que cada nivel de recursión hace $O(N)$ de trabajo, y hay $\log_2(N)$ niveles. Total: $O(N \log N)$.

```mermaid
graph TD
    subgraph "8-point FFT (Cooley-Tukey)"
        X["x[0..7]<br/>8 samples"] -->|"split even/odd"| E["Even: x[0,2,4,6]"]
        X -->|"split even/odd"| O["Odd: x[1,3,5,7]"]
        E -->|"4-pt FFT"| EK["E[0..3]"]
        O -->|"4-pt FFT"| OK["O[0..3]"]
        EK -->|"combine with twiddle factors"| XK["X[0..7]"]
        OK -->|"combine with twiddle factors"| XK
    end
    subgraph "Complexity"
        C1["DFT: O(N^2) = 64 multiplications"]
        C2["FFT: O(N log N) = 24 multiplications"]
    end
```

La FFT radix-2 construida aquí es más rápida cuando la longitud de la señal es una potencia de 2. Siempre que un subproblema tiene longitud impar, recae en la simple `dft`, así que las señales suelen rellenarse con ceros hasta la siguiente potencia de 2 por velocidad. Las FFT de bibliotecas como `numpy.fft` manejan cualquier longitud con algoritmos de radix mixto, pero son más rápidas en longitudes con factores primos pequeños.

### Análisis espectral

El **espectro de potencia** es $\lvert X[k] \rvert^2$ -- la magnitud al cuadrado de cada coeficiente de frecuencia. Muestra cuánta energía hay en cada frecuencia.

El **espectro de fase** es $\angle X[k]$ -- el desfase de cada frecuencia. Para la mayoría de las tareas de análisis, te interesa el espectro de potencia e ignoras la fase.

```math
\begin{aligned}
\text{Power at frequency } k: \quad P[k] &= |X[k]|^2 = \mathop{\mathrm{Re}}(X[k])^2 + \mathop{\mathrm{Im}}(X[k])^2 \\
\text{Phase at frequency } k: \quad \phi[k] &= \mathop{\mathrm{atan2}}(\mathop{\mathrm{Im}}(X[k]), \mathop{\mathrm{Re}}(X[k]))
\end{aligned}
```

### Resolución en frecuencia

La resolución en frecuencia de la DFT depende del número de muestras $N$ y de la tasa de muestreo $f_s$.

```math
\begin{aligned}
\text{Frequency of bin } k: \quad & f_k = k \cdot f_s / N \\
\text{Frequency resolution:} \quad & \Delta f = f_s / N \\
\text{Maximum frequency:} \quad & f_{\max} = f_s / 2 \quad \text{(Nyquist)}
\end{aligned}
```

Para resolver dos frecuencias cercanas entre sí, necesitas más muestras. Para capturar frecuencias altas, necesitas una tasa de muestreo más alta.

### El teorema de convolución

Este es uno de los resultados más importantes del procesamiento de señales y es directamente relevante para las CNN.

**La convolución en el dominio del tiempo equivale a la multiplicación punto a punto en el dominio de la frecuencia.**

```math
\begin{aligned}
& x * h = \text{IFFT}(\text{FFT}(x) \cdot \text{FFT}(h)) \\[4pt]
& \text{where } * \text{ is convolution and } \cdot \text{ is element-wise multiplication}
\end{aligned}
```

Por qué esto importa:

- La convolución directa de dos señales de longitudes $N$ y $M$ toma $O(NM)$ operaciones.
- La convolución basada en FFT toma $O(N \log N)$: transformar ambas, multiplicar, transformar de vuelta.
- Para kernels grandes, la convolución con FFT es drásticamente más rápida.
- Esto es exactamente lo que ocurre en capas convolucionales con campos receptivos grandes.

Nota: la DFT calcula la convolución circular (la señal se envuelve alrededor). Para la convolución lineal (sin envolvimiento), rellena ambas señales con ceros hasta la longitud $N + M - 1$ antes de calcular.

```mermaid
graph LR
    subgraph "Time Domain"
        TA["Signal x[n]"] -->|"convolve (slow: O(NM))"| TC["Output y[n]"]
        TB["Filter h[n]"] -->|"convolve"| TC
    end
    subgraph "Frequency Domain"
        FA["FFT(x)"] -->|"multiply (fast: O(N))"| FC["FFT(x) * FFT(h)"]
        FB["FFT(h)"] -->|"multiply"| FC
        FC -->|"IFFT"| FD["y[n]"]
    end
    TA -.->|"FFT"| FA
    TB -.->|"FFT"| FB
    FD -.->|"same result"| TC
```

### Enventanado

La DFT asume que la señal es periódica -- trata las $N$ muestras como un período de una señal que se repite infinitamente. Si la señal no empieza y termina con el mismo valor, esto crea una discontinuidad en el borde, que aparece como contenido de alta frecuencia espurio. Esto se llama fuga espectral.

El enventanado reduce la fuga atenuando gradualmente la señal hasta cero en ambos extremos antes de calcular la DFT.

Ventanas comunes:

| Ventana | Forma | Ancho del lóbulo principal | Nivel de lóbulo secundario | Caso de uso |
|--------|-------|----------------|-----------------|----------|
| Rectangular | Plana (sin ventana) | El más estrecho | El más alto (-13 dB) | Cuando la señal es exactamente periódica en N muestras |
| Hann | Coseno elevado | Moderado | Bajo (-31 dB) | Análisis espectral de propósito general |
| Hamming | Coseno modificado | Moderado | Más bajo (-42 dB) | Procesamiento de audio, análisis del habla |
| Blackman | Coseno triple | Ancho | Muy bajo (-58 dB) | Cuando la supresión de lóbulos secundarios es crítica |

```math
\begin{aligned}
\text{Hann window:} \quad & w[n] = 0.5 \left(1 - \cos\frac{2\pi n}{N-1}\right) \\
\text{Hamming window:} \quad & w[n] = 0.54 - 0.46 \cos\frac{2\pi n}{N-1}
\end{aligned}
```

Aplica la ventana multiplicándola elemento a elemento con la señal antes de la DFT: `X = DFT(x * w)`.

### Propiedades de la DFT

| Propiedad | Dominio del tiempo | Dominio de la frecuencia |
|----------|-------------|-----------------|
| Linealidad | $ax + by$ | $aX + bY$ |
| Desplazamiento temporal | $x[n - k]$ | $X[f] e^{-2\pi i f k/N}$ |
| Desplazamiento en frecuencia | $x[n] e^{2\pi i f_0 n/N}$ | $X[f - f_0]$ |
| Convolución | $x * h$ | $X \cdot H$ (punto a punto) |
| Multiplicación | $x \cdot h$ (punto a punto) | $X * H$ (convolución circular, escalada por $1/N$) |
| Teorema de Parseval | $\sum \lvert x[n] \rvert^2$ | $\frac{1}{N} \sum \lvert X[k] \rvert^2$ |
| Simetría conjugada (entrada real) | $x[n]$ real | $X[k] = \overline{X[N-k]}$ |

El teorema de Parseval dice que la energía total es la misma en ambos dominios. La energía se conserva a través de la transformada.

### Conexión con las codificaciones posicionales

El Transformer original usa codificaciones posicionales sinusoidales:

```math
\begin{aligned}
PE(pos, 2i) &= \sin\left(pos / 10000^{2i/d_{\text{model}}}\right) \\
PE(pos, 2i+1) &= \cos\left(pos / 10000^{2i/d_{\text{model}}}\right)
\end{aligned}
```

Cada par de dimensiones $(2i, 2i+1)$ oscila a una frecuencia diferente. Las frecuencias están espaciadas geométricamente desde altas (dimensiones 0,1) hasta bajas (las últimas dimensiones). Esto da a cada posición un patrón único a través de todas las bandas de frecuencia -- similar a cómo los coeficientes de Fourier identifican de manera única una señal.

Las propiedades clave que esto aporta:

- **Unicidad:** No hay dos posiciones con la misma codificación.
- **Valores acotados:** sin y cos siempre están en $[-1, 1]$.
- **Posición relativa:** La codificación de la posición $p+k$ puede expresarse como una función lineal de la codificación en la posición $p$. El modelo puede aprender a atender a posiciones relativas.

### Conexión con las CNN

Una capa de convolución aplica un filtro aprendido (kernel) a la entrada deslizándolo a lo largo de la señal o la imagen. Matemáticamente, esta es la operación de convolución.

Por el teorema de convolución, esto es equivalente a:
1. Aplicar FFT a la entrada
2. Aplicar FFT al kernel
3. Multiplicar en el dominio de la frecuencia
4. Aplicar IFFT al resultado

Las implementaciones estándar de CNN usan convolución directa (más rápida para kernels pequeños de 3x3). Pero para kernels grandes o convolución global, los enfoques basados en FFT son significativamente más rápidos. Algunas arquitecturas (como FNet) reemplazan la autoatención completamente con FFT, logrando una precisión competitiva con complejidad $O(N \log N)$ en lugar de $O(N^2)$.

### Espectrogramas y la Transformada de Fourier de Tiempo Corto

Una sola FFT te da el contenido de frecuencias de la señal completa, pero no te dice nada sobre cuándo ocurren esas frecuencias. Un chirp (una señal cuya frecuencia aumenta con el tiempo) y un acorde (todas las frecuencias presentes simultáneamente) pueden tener el mismo espectro de magnitud.

La Transformada de Fourier de Tiempo Corto (STFT) resuelve esto calculando FFTs sobre ventanas superpuestas de la señal. El resultado es un espectrograma: una representación 2D con el tiempo en un eje y la frecuencia en el otro. La intensidad en cada punto muestra la energía a esa frecuencia en ese momento.

```
STFT procedure:
1. Choose a window size (e.g., 1024 samples)
2. Choose a hop size (e.g., 256 samples -- 75% overlap)
3. For each window position:
   a. Extract the windowed segment
   b. Apply a Hann/Hamming window
   c. Compute FFT
   d. Store the magnitude spectrum as one column of the spectrogram
```

Los espectrogramas son la representación de entrada estándar para los modelos de ML de audio. Los modelos de reconocimiento de voz (Whisper, DeepSpeech) operan sobre mel-espectrogramas -- espectrogramas con las frecuencias mapeadas a la escala mel, que se adapta mejor a la percepción del tono humano.

### Aliasing

Si una señal contiene frecuencias por encima de $f_s/2$ (la frecuencia de Nyquist), muestrear a la tasa $f_s$ creará copias alias. Una señal de 90 Hz muestreada a 100 Hz se ve idéntica a una señal de 10 Hz. No hay forma de distinguirlas solo con las muestras.

```
Example:
  True signal: 90 Hz sine wave
  Sampling rate: 100 Hz
  Apparent frequency: 100 - 90 = 10 Hz

  The samples from the 90 Hz signal at 100 Hz sampling rate
  are identical to the samples from a 10 Hz signal.
  No amount of math can recover the original 90 Hz.
```

Por esto los convertidores analógico-digitales incluyen filtros anti-aliasing que eliminan las frecuencias por encima de Nyquist antes de muestrear. En ML, el aliasing aparece al submuestrear mapas de características sin un filtrado paso bajo adecuado -- algunas arquitecturas lo abordan con capas de pooling anti-aliasing.

### El zero-padding no aumenta la resolución

Una idea errónea común: hacer zero-padding a una señal antes de la FFT mejora la resolución en frecuencia. No lo hace. El zero-padding interpola entre los bins de frecuencia existentes, dando un espectro de aspecto más suave. Pero no puede revelar detalle de frecuencia que no estuviera presente en las muestras originales.

La resolución en frecuencia verdadera depende solo del tiempo de observación $T = N / f_s$. Para resolver dos frecuencias separadas por $\Delta f$, necesitas al menos $T = 1 / \Delta f$ segundos de datos. Ninguna cantidad de zero-padding cambia este límite fundamental.

```figure
fourier-synthesis
```

## Constrúyelo

### Paso 1: DFT desde cero

La $O(N^2)$ DFT se sigue directamente de la definición.

```python
import math

class Complex:
    ...

def dft(x):
    N = len(x)
    result = []
    for k in range(N):
        total = Complex(0, 0)
        for n in range(N):
            angle = -2 * math.pi * k * n / N
            w = Complex(math.cos(angle), math.sin(angle))
            xn = x[n] if isinstance(x[n], Complex) else Complex(x[n])
            total = total + xn * w
        result.append(total)
    return result
```

### Paso 2: DFT inversa

Misma estructura, exponente positivo, divide entre $N$.

```python
def idft(X):
    N = len(X)
    result = []
    for n in range(N):
        total = Complex(0, 0)
        for k in range(N):
            angle = 2 * math.pi * k * n / N
            w = Complex(math.cos(angle), math.sin(angle))
            total = total + X[k] * w
        result.append(Complex(total.real / N, total.imag / N))
    return result
```

### Paso 3: FFT (Cooley-Tukey)

La FFT recursiva requiere longitud potencia de 2. Divide en pares e impares, aplica recursión, combina con los twiddle factors.

```python
def fft(x):
    N = len(x)
    if N <= 1:
        return [x[0] if isinstance(x[0], Complex) else Complex(x[0])]
    if N % 2 != 0:
        return dft(x)

    even = fft([x[i] for i in range(0, N, 2)])
    odd = fft([x[i] for i in range(1, N, 2)])

    result = [Complex(0)] * N
    for k in range(N // 2):
        angle = -2 * math.pi * k / N
        twiddle = Complex(math.cos(angle), math.sin(angle))
        t = twiddle * odd[k]
        result[k] = even[k] + t
        result[k + N // 2] = even[k] - t
    return result
```

### Paso 4: Funciones auxiliares de análisis espectral

```python
def power_spectrum(X):
    return [xk.real ** 2 + xk.imag ** 2 for xk in X]

def convolve_fft(x, h):
    N = len(x) + len(h) - 1
    padded_N = 1
    while padded_N < N:
        padded_N *= 2

    x_padded = x + [0.0] * (padded_N - len(x))
    h_padded = h + [0.0] * (padded_N - len(h))

    X = fft(x_padded)
    H = fft(h_padded)

    Y = [xk * hk for xk, hk in zip(X, H)]

    y = idft(Y)
    return [y[n].real for n in range(N)]
```

## Úsalo

Para trabajo real, usa la FFT de numpy, que está respaldada por bibliotecas de C altamente optimizadas.

```python
import numpy as np

signal = np.sin(2 * np.pi * 5 * np.arange(256) / 256)
spectrum = np.fft.fft(signal)
freqs = np.fft.fftfreq(256, d=1/256)

power = np.abs(spectrum) ** 2

positive_freqs = freqs[:len(freqs)//2]
positive_power = power[:len(power)//2]
```

Para enventanado y análisis espectral más avanzado:

```python
from scipy.signal import windows, stft

window = windows.hann(256)
windowed = signal * window
spectrum = np.fft.fft(windowed)
```

Para convolución:

```python
from scipy.signal import fftconvolve

result = fftconvolve(signal, kernel, mode='full')
```

Para espectrogramas:

```python
from scipy.signal import stft

frequencies, times, Zxx = stft(signal, fs=sample_rate, nperseg=256)
spectrogram = np.abs(Zxx) ** 2
```

La matriz del espectrograma tiene forma (n_frequencies, n_time_frames). Cada columna es el espectro de potencia en una ventana de tiempo. Esto es lo que consumen los modelos de ML de audio como entrada.

## Publícalo

Ejecuta `code/fourier.py` para generar `outputs/prompt-spectral-analyzer.md`. La versión de TypeScript, `code/fourier.ts`, escribe el mismo archivo.

## Ejercicios

1. **Identificación de tono puro.** Crea una señal con una sola onda senoidal a una frecuencia desconocida (entre 1 y 50 Hz), muestreada a 128 Hz durante 1 segundo. Usa tu DFT para identificar la frecuencia. Verifica que la respuesta coincida. Ahora agrega ruido gaussiano con desviación estándar 0.5 y repite. ¿Cómo afecta el ruido al espectro?

2. **Verificación de FFT vs DFT.** Genera una señal aleatoria de longitud 64. Calcula tanto la DFT ($O(N^2){}$) como la FFT. Verifica que todos los coeficientes coincidan dentro de 1e-10. Mide el tiempo de ambas funciones en señales de longitud 256, 512, 1024 y 2048. Grafica el cociente entre el tiempo de la DFT y el de la FFT.

3. **Demostración del teorema de convolución con un ejemplo.** Crea la señal x = [1, 2, 3, 4, 0, 0, 0, 0] y el filtro h = [1, 1, 1, 0, 0, 0, 0, 0]. Calcula su convolución circular directamente (bucle anidado). Luego calcúlala vía FFT (transformar, multiplicar, transformada inversa). Verifica que los resultados coincidan. Ahora haz la convolución lineal con el zero-padding apropiado.

4. **Efectos del enventanado.** Crea una señal que sea la suma de dos ondas senoidales a 10 Hz y 12 Hz (muy cercanas). Muestrea a 128 Hz durante 1 segundo. Calcula el espectro de potencia sin ventana, con ventana Hann y con ventana Hamming. ¿Con cuál ventana es más fácil distinguir los dos picos? ¿Por qué?

5. **Análisis de las codificaciones posicionales.** Genera las codificaciones posicionales sinusoidales para d_model = 128 y max_pos = 512. Para cada par de posiciones $(p_1, p_2)$, calcula el producto punto de sus codificaciones. Demuestra que el producto punto depende solo de $\lvert p_1 - p_2 \rvert$, no de las posiciones absolutas. ¿Qué le sucede al producto punto a medida que aumenta la distancia?

### Pistas

**Ejercicio 1.** Con 128 muestras en 1 segundo, el bin $k$ es $k$ Hz, así que para una frecuencia entera el índice del valor más grande en los bins 1 a 63 es la frecuencia. Elige un número entero de hercios. Una frecuencia entre dos bins se dispersa hacia sus vecinos, y el pico da solo el bin más cercano. Usa `generate_signal` y `magnitude_spectrum`. Después de agregar ruido, verifica que el pico sigue en el mismo bin mientras los demás bins suben.

**Ejercicio 2.** Usa una longitud potencia de dos, porque `fft` divide la señal en mitades. Verifica `max(abs(a - b))` sobre todos los coeficientes. El cociente de tiempos debería crecer aproximadamente como $N / \log_2 N$.

**Ejercicio 3.** Para la convolución circular, calcula $y[n] = \sum_k h[k] x[(n-k) \bmod 8]$ a mano para $n$ = 0, 1 y 2, y compara los primeros tres valores de `convolve_direct` y `convolve_fft`. La convolución lineal tiene longitud 4 + 3 - 1 = 6, así que primero verifica si la longitud 8 ya es suficiente.

**Ejercicio 4.** Usa `hann_window`, `hamming_window`, `apply_window` y `power_spectrum`, y cuenta los picos separados entre 9 y 13 Hz. Tanto 10 Hz como 12 Hz completan ciclos enteros en 1 segundo, así que puede que ninguna ventana parezca la mejor. Repite con 10.5 Hz y 12.5 Hz para ver la fuga que las ventanas reducen.

**Ejercicio 5.** Calcula cada codificación con `positional_encoding(pos, 128)`. Compara el producto punto para las posiciones (0, 10) con el producto punto para (100, 110): los dos valores deben coincidir hasta aproximadamente 1e-10. Luego grafica el producto punto contra $\lvert p_1 - p_2 \rvert$ para un $p_1$ fijo.

## Términos clave

| Término | Qué significa |
|------|---------------|
| DFT (Transformada Discreta de Fourier) | Convierte $N$ muestras del dominio del tiempo en $N$ coeficientes del dominio de la frecuencia. Cada coeficiente es la correlación con una sinusoide compleja a esa frecuencia |
| FFT (Transformada Rápida de Fourier) | Un algoritmo $O(N \log N)$ para calcular la DFT. El algoritmo de Cooley-Tukey divide índices pares/impares recursivamente |
| DFT inversa | Reconstruye la señal del dominio del tiempo a partir de los coeficientes de frecuencia. La misma fórmula que la DFT con el signo del exponente invertido y un escalado $1/N$ |
| Bin de frecuencia | Cada índice $k$ en la salida de la DFT representa la frecuencia $k f_s/N$ Hz. El "bin" es la ranura discreta de frecuencia |
| Componente DC | $X[0]$, el coeficiente de frecuencia cero. Proporcional a la media de la señal |
| Frecuencia de Nyquist | $f_s/2$, la frecuencia máxima representable a una tasa de muestreo $f_s$. Las frecuencias por encima de ella hacen aliasing |
| Espectro de potencia | $\lvert X[k] \rvert^2$, la magnitud al cuadrado de cada coeficiente de frecuencia. Muestra la distribución de la energía entre las frecuencias |
| Espectro de fase | $\angle X[k]$, el desfase de cada componente de frecuencia. A menudo se ignora en el análisis |
| Fuga espectral | Contenido de frecuencia espurio causado por tratar una señal no periódica como periódica. Se reduce con enventanado |
| Función de ventana | Una función de atenuación (Hann, Hamming, Blackman) aplicada antes de la DFT para reducir la fuga espectral |
| Twiddle factor | La exponencial compleja $e^{-2\pi i k/N}$ usada para combinar sub-DFTs en el cálculo de mariposa de la FFT |
| Teorema de convolución | La convolución en el dominio del tiempo equivale a la multiplicación punto a punto en el dominio de la frecuencia. Fundamental para el procesamiento de señales y las CNN |
| Convolución circular | Convolución donde la señal se envuelve alrededor. Esto es lo que la DFT calcula naturalmente |
| Convolución lineal | La convolución estándar sin envolvimiento. Se consigue con zero-padding antes de la DFT |
| Teorema de Parseval | La energía total se conserva a través de la transformada de Fourier. $\sum \lvert x[n] \rvert^2 = \frac{1}{N} \sum \lvert X[k] \rvert^2$ |
| Aliasing | Cuando las frecuencias por encima de Nyquist aparecen como frecuencias más bajas debido a una tasa de muestreo insuficiente |

## Lecturas adicionales

- [Cooley & Tukey: An Algorithm for the Machine Calculation of Complex Fourier Series (1965)](https://www.ams.org/journals/mcom/1965-19-090/S0025-5718-1965-0178586-1/) - el artículo original de la FFT que cambió la computación
- [3Blue1Brown: But what is the Fourier Transform?](https://www.youtube.com/watch?v=spUNpyF58BY) - la mejor introducción visual a las transformadas de Fourier
- [Lee-Thorp et al.: FNet: Mixing Tokens with Fourier Transforms (2021)](https://arxiv.org/abs/2105.03824) - reemplaza la autoatención con FFT en Transformers
- [Smith: The Scientist and Engineer's Guide to Digital Signal Processing](http://www.dspguide.com/) - libro de texto gratuito en línea que cubre en profundidad FFT, enventanado y análisis espectral
- [Vaswani et al.: Attention Is All You Need (2017)](https://arxiv.org/abs/1706.03762) - codificaciones posicionales sinusoidales derivadas de la descomposición en frecuencias de Fourier
- [Radford et al.: Whisper (2022)](https://arxiv.org/abs/2212.04356) - reconocimiento de voz usando mel-espectrogramas como representación de entrada