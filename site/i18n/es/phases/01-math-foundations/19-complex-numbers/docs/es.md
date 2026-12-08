# Números complejos para IA

> La raíz cuadrada de -1 no es imaginaria. Es la clave de las rotaciones, las frecuencias y la mitad del procesamiento de señales.

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lecciones 01-04 (álgebra lineal, cálculo)
**Time:** ~60 minutos

## Objetivos de aprendizaje

- Realizar aritmética compleja (sumar, multiplicar, dividir, conjugar) tanto en forma rectangular como en forma polar
- Aplicar la fórmula de Euler para convertir entre exponenciales complejas y funciones trigonométricas
- Implementar la Transformada Discreta de Fourier usando raíces complejas de la unidad
- Explicar cómo las rotaciones complejas son la base de RoPE y de las codificaciones posicionales sinusoidales en los transformers

## El problema

Abres un artículo sobre transformadas de Fourier y hay `i` por todas partes. Miras las codificaciones posicionales de un transformer y ves `sin` y `cos` a distintas frecuencias -- las partes real e imaginaria de exponenciales complejas. Lees sobre computación cuántica y encuentras todo expresado en espacios vectoriales complejos.

Los números complejos parecen abstractos. Un sistema numérico construido sobre la raíz cuadrada de -1 parece un truco matemático. Pero no es un truco. Es el lenguaje natural de las rotaciones y las oscilaciones. Cada vez que algo gira, vibra u oscila, los números complejos son la herramienta adecuada.

Sin entender los números complejos, no puedes entender la Transformada Discreta de Fourier. No puedes entender la FFT. No puedes entender cómo funciona RoPE (Rotary Position Embedding) en los modelos de lenguaje modernos. No puedes entender por qué las codificaciones posicionales sinusoidales del artículo original del Transformer usan las frecuencias que usan.

Esta lección construye la aritmética compleja desde cero, la conecta con la geometría y te muestra exactamente dónde aparecen los números complejos en el machine learning.

## El concepto

### ¿Qué es un número complejo?

Un número complejo tiene dos partes: una parte real y una parte imaginaria.

```
z = a + bi

where:
  a is the real part
  b is the imaginary part
  i is the imaginary unit, defined by i^2 = -1
```

Eso es todo. Extiendes la recta numérica a un plano. Los números reales se sitúan sobre un eje. Los números imaginarios se sitúan sobre el otro. Cada número complejo es un punto en este plano.

### Aritmética compleja

**Suma.** Suma las partes reales entre sí y las partes imaginarias entre sí.

```math
\begin{aligned}
(a + bi) + (c + di) &= (a + c) + (b + d)i \\[4pt]
\text{Example: } (3 + 2i) + (1 + 4i) &= 4 + 6i
\end{aligned}
```

**Multiplicación.** Usa la ley distributiva y recuerda que $i^2 = -1$.

```math
\begin{aligned}
(a + bi)(c + di) &= ac + adi + bci + bdi^2 \\
&= ac + adi + bci - bd \\
&= (ac - bd) + (ad + bc)i \\[8pt]
\text{Example: } (3 + 2i)(1 + 4i) &= 3 + 12i + 2i + 8i^2 \\
&= 3 + 14i - 8 \\
&= -5 + 14i
\end{aligned}
```

**Conjugado.** Cambia el signo de la parte imaginaria.

```math
\text{conjugate of } (a + bi) = a - bi
```

El producto de un número complejo y su conjugado siempre es real:

```math
(a + bi)(a - bi) = a^2 + b^2
```

**División.** Multiplica numerador y denominador por el conjugado del denominador.

```math
\frac{a + bi}{c + di} = \frac{(a + bi)(c - di)}{c^2 + d^2}
```

Esto elimina la parte imaginaria del denominador y te da un número complejo limpio.

### El plano complejo

El plano complejo asocia cada número complejo a un punto 2D. El eje horizontal es el eje real, el eje vertical es el eje imaginario.

```
z = 3 + 2i  corresponds to the point (3, 2)
z = -1 + 0i corresponds to the point (-1, 0) on the real axis
z = 0 + 4i  corresponds to the point (0, 4) on the imaginary axis
```

Un número complejo es a la vez un punto y un vector desde el origen. Esta doble interpretación es lo que hace útiles los números complejos para la geometría.

### Forma polar

Cualquier punto del plano puede describirse por su distancia al origen y su ángulo respecto al eje real positivo.

```math
\begin{aligned}
z &= r (\cos\theta + i \sin\theta) \\[4pt]
\text{where: } r &= |z| = \sqrt{a^2 + b^2} \quad \text{(magnitude, or modulus)} \\
\theta &= \mathop{\mathrm{atan2}}(b, a) \quad \text{(phase, or argument)}
\end{aligned}
```

La forma rectangular $(a + bi)$ es buena para sumar. La forma polar $(r, \theta)$ es buena para multiplicar.

**Multiplicación en forma polar.** Multiplica las magnitudes, suma los ángulos.

```math
\begin{aligned}
z_1 &= r_1 e^{i\theta_1} \\
z_2 &= r_2 e^{i\theta_2} \\[4pt]
z_1 z_2 &= (r_1 r_2) \, e^{i(\theta_1 + \theta_2)}
\end{aligned}
```

Por eso los números complejos son perfectos para las rotaciones. Multiplicar por un número complejo de magnitud 1 es una rotación pura.

### La fórmula de Euler

El puente entre las exponenciales complejas y la trigonometría:

```math
e^{i\theta} = \cos\theta + i \sin\theta
```

Esta es la fórmula más importante de esta lección. Cuando $\theta = \pi$:

```math
\begin{aligned}
e^{i\pi} &= \cos\pi + i \sin\pi = -1 + 0i = -1 \\[4pt]
\text{Therefore: } e^{i\pi} + 1 &= 0
\end{aligned}
```

Cinco constantes fundamentales ($e$, $i$, $\pi$, 1, 0) conectadas en una sola ecuación.

### Por qué importa la fórmula de Euler para el ML

La fórmula de Euler dice que $e^{i\theta}$ recorre el círculo unitario a medida que $\theta$ varía. En $\theta = 0$, estás en $(1, 0)$. En $\theta = \pi/2$, estás en $(0, 1)$. En $\theta = \pi$, estás en $(-1, 0)$. En $\theta = 3\pi/2$, estás en $(0, -1)$. Una rotación completa es $\theta = 2\pi$.

Esto significa que las exponenciales complejas SON rotaciones. Y las rotaciones están por todas partes en el procesamiento de señales y en el ML.

### Conexión con las rotaciones 2D

Multiplicar el número complejo $(x + yi)$ por $e^{i\theta}$ rota el punto $(x, y)$ un ángulo $\theta$ alrededor del origen.

```math
\begin{aligned}
&\text{Rotation via complex multiplication:} \\
&\quad (x + yi)(\cos\theta + i \sin\theta) = (x \cos\theta - y \sin\theta) + (x \sin\theta + y \cos\theta)i \\[8pt]
&\text{Rotation via matrix multiplication:} \\
&\quad \begin{bmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{bmatrix} \begin{bmatrix} x \\ y \end{bmatrix} = \begin{bmatrix} x \cos\theta - y \sin\theta \\ x \sin\theta + y \cos\theta \end{bmatrix}
\end{aligned}
```

Producen resultados idénticos. La multiplicación compleja ES rotación 2D. La matriz de rotación es simplemente la multiplicación compleja escrita en notación matricial.

```mermaid
graph TD
    subgraph "Complex Multiplication = 2D Rotation"
        A["z = x + yi<br/>Point (x, y)"] -->|"multiply by e^(i*theta)"| B["z' = z * e^(i*theta)<br/>Point rotated by theta"]
    end
    subgraph "Equivalent Matrix Form"
        C["vector [x, y]"] -->|"multiply by rotation matrix"| D["[x cos theta - y sin theta,<br/> x sin theta + y cos theta]"]
    end
    B -.->|"same result"| D
```

### Fasores y señales rotantes

Una exponencial compleja $e^{i\omega t}$ es un punto que rota alrededor del círculo unitario con frecuencia angular $\omega$. A medida que $t$ aumenta, el punto recorre el círculo.

La parte real de este punto rotante es $\cos(\omega t)$. La parte imaginaria es $\sin(\omega t)$. Una señal sinusoidal es la sombra de un número complejo rotante.

```math
\begin{aligned}
e^{i\omega t} &= \cos(\omega t) + i \sin(\omega t) \\[4pt]
\text{Real part: } & \cos(\omega t) \quad \text{-- a cosine wave} \\
\text{Imaginary part: } & \sin(\omega t) \quad \text{-- a sine wave}
\end{aligned}
```

Esta es la representación fasorial. En lugar de seguir una sinusoide ondulante, sigues una flecha que rota suavemente. Los desplazamientos de fase se convierten en desplazamientos angulares. Los cambios de amplitud se convierten en cambios de magnitud. La suma de señales se convierte en suma vectorial.

### Raíces de la unidad

Las raíces $N$-ésimas de la unidad son $N$ puntos equiespaciados sobre el círculo unitario:

```math
w_k = e^{2\pi i k/N} \quad \text{for } k = 0, 1, 2, \ldots, N-1
```

Para $N = 4$, las raíces son: $1, i, -1, -i$ (los cuatro puntos cardinales).
Para $N = 8$, obtienes los cuatro puntos cardinales más las cuatro diagonales.

Las raíces de la unidad son la base de la Transformada Discreta de Fourier. La DFT descompone una señal en componentes en estas $N$ frecuencias equiespaciadas.

### Conexión con la DFT

La Transformada Discreta de Fourier de una señal $x[0], x[1], \ldots, x[N-1]$ es:

```math
X[k] = \sum_{n=0}^{N-1} x[n] \, e^{-2\pi i k n/N}
```

Cada $X[k]$ mide cuánto se correlaciona la señal con la $k$-ésima raíz de la unidad -- una sinusoide compleja a la frecuencia $k$. La DFT descompone una señal en $N$ fasores rotantes y te indica la amplitud y la fase de cada uno.

### Por qué i no es imaginaria

La palabra «imaginario» es un accidente histórico. Descartes la usó con desdén. Pero $i$ no es más imaginaria que los números negativos lo eran cuando la gente los rechazó por primera vez. Los números negativos responden a la pregunta «¿qué obtienes al restar 5 a 3?». La unidad imaginaria responde a la pregunta «¿qué elevas al cuadrado para obtener -1?».

De forma más útil: $i$ es un operador de rotación de 90 grados. Multiplica un número real por $i$ una vez y rotas 90 grados hacia el eje imaginario. Multiplica por $i$ otra vez ($i^2$) y rotas otros 90 grados -- ahora apuntas en la dirección real negativa. Por eso $i^2 = -1$. No es misterioso. Es un giro de media vuelta construido a partir de dos giros de un cuarto de vuelta.

Por eso los números complejos están por todas partes en la ingeniería. Todo lo que rota -- ondas electromagnéticas, estados cuánticos, oscilaciones de señales, codificaciones posicionales -- se describe de forma natural con números complejos.

### Exponenciales complejas frente a funciones trigonométricas

Antes de la fórmula de Euler, los ingenieros escribían las señales como $A \cos(\omega t + \phi)$ -- amplitud $A$, frecuencia $\omega$, fase $\phi$. Esto funciona, pero hace dolorosa la aritmética. Sumar dos cosenos con fases distintas requiere identidades trigonométricas.

Con exponenciales complejas, la misma señal es $A e^{i(\omega t + \phi)}$. Sumar dos señales es simplemente sumar dos números complejos. Multiplicar (modular) es simplemente multiplicar magnitudes y sumar ángulos. Los desplazamientos de fase se convierten en sumas de ángulos. Los desplazamientos de frecuencia se convierten en multiplicaciones por fasores.

Todo el campo del procesamiento de señales pasó a la notación de exponenciales complejas porque la matemática es más limpia. La «señal real» es siempre simplemente la parte real de la representación compleja. La parte imaginaria se lleva como mera contabilidad, lo que hace que todo el álgebra funcione de forma natural.

### Conexión con los transformers

**Codificaciones posicionales sinusoidales** (artículo original del Transformer):

```math
\begin{aligned}
PE(pos, 2i) &= \sin\left(pos / 10000^{2i/d}\right) \\
PE(pos, 2i+1) &= \cos\left(pos / 10000^{2i/d}\right)
\end{aligned}
```

Los pares sin y cos son las partes real e imaginaria de exponenciales complejas a distintas frecuencias. Cada frecuencia proporciona una «resolución» distinta para codificar la posición. Las frecuencias bajas cambian lentamente (posición gruesa). Las frecuencias altas cambian rápidamente (posición fina). En conjunto, le dan a cada posición una huella de frecuencias única.

**RoPE (Rotary Position Embedding)** lleva esta idea más lejos. Multiplica explícitamente los vectores query y key por matrices de rotación complejas. La posición relativa entre dos tokens se convierte en un ángulo de rotación. La atención se calcula usando estos vectores rotados, lo que hace que el modelo sea sensible a la posición relativa mediante la multiplicación compleja.

| Operación | Forma algebraica | Significado geométrico |
|-----------|---------------|-------------------|
| Suma | $(a+c) + (b+d)i$ | Suma vectorial en el plano |
| Multiplicación | $(ac-bd) + (ad+bc)i$ | Rotar y escalar |
| Conjugado | $a - bi$ | Reflexión respecto al eje real |
| Magnitud | $\sqrt{a^2 + b^2}$ | Distancia al origen |
| Fase | $\mathop{\mathrm{atan2}}(b, a)$ | Ángulo respecto al eje real positivo |
| División | multiplicar por el conjugado | Rotación inversa y reescalado |
| Potencia | $r^n e^{in\theta}$ | Rotar $n$ veces, escalar por $r^n$ |

```mermaid
graph LR
    subgraph "Unit Circle"
        direction TB
        U1["e^(i*0) = 1"] -.-> U2["e^(i*pi/2) = i"]
        U2 -.-> U3["e^(i*pi) = -1"]
        U3 -.-> U4["e^(i*3pi/2) = -i"]
        U4 -.-> U1
    end
    subgraph "Applications"
        A1["Euler's formula:<br/>e^(i*theta) = cos + i*sin"]
        A2["DFT uses roots of unity:<br/>e^(2*pi*i*k/N)"]
        A3["RoPE uses rotation:<br/>q * e^(i*m*theta)"]
    end
    U1 --> A1
    U1 --> A2
    U1 --> A3
```

```figure
roots-of-unity
```

## Constrúyelo

### Paso 1: La clase Complex

Construye una clase de números complejos que soporte la aritmética, la magnitud, la fase y la conversión entre las formas rectangular y polar.

```python
import math

class Complex:
    def __init__(self, real, imag=0.0):
        self.real = real
        self.imag = imag

    def __add__(self, other):
        return Complex(self.real + other.real, self.imag + other.imag)

    def __mul__(self, other):
        r = self.real * other.real - self.imag * other.imag
        i = self.real * other.imag + self.imag * other.real
        return Complex(r, i)

    def __truediv__(self, other):
        denom = other.real ** 2 + other.imag ** 2
        r = (self.real * other.real + self.imag * other.imag) / denom
        i = (self.imag * other.real - self.real * other.imag) / denom
        return Complex(r, i)

    def magnitude(self):
        return math.sqrt(self.real ** 2 + self.imag ** 2)

    def phase(self):
        return math.atan2(self.imag, self.real)

    def conjugate(self):
        return Complex(self.real, -self.imag)
```

### Paso 2: Conversión polar y fórmula de Euler

```python
def to_polar(z):
    return z.magnitude(), z.phase()

def from_polar(r, theta):
    return Complex(r * math.cos(theta), r * math.sin(theta))

def euler(theta):
    return Complex(math.cos(theta), math.sin(theta))
```

Verifica: `euler(theta).magnitude()` debe ser siempre 1.0. `euler(0)` debe dar (1, 0). `euler(pi)` debe dar (-1, 0).

### Paso 3: Rotación

Rotar un punto $(x, y)$ un ángulo $\theta$ es una sola multiplicación compleja:

```python
point = Complex(3, 4)
rotated = point * euler(math.pi / 4)
```

La magnitud se mantiene igual. Solo cambia el ángulo.

### Paso 4: La DFT a partir de la aritmética compleja

```python
def dft(signal):
    N = len(signal)
    result = []
    for k in range(N):
        total = Complex(0, 0)
        for n in range(N):
            angle = -2 * math.pi * k * n / N
            total = total + Complex(signal[n], 0) * euler(angle)
        result.append(total)
    return result
```

Esta es la DFT de $O(N^2)$. Cada salida $X[k]$ es la suma de las muestras de la señal multiplicadas por raíces de la unidad.

### Paso 5: DFT inversa

La DFT inversa reconstruye la señal original a partir de su espectro. Los únicos cambios respecto a la DFT directa: cambiar el signo del exponente y dividir entre $N$.

```python
def idft(spectrum):
    N = len(spectrum)
    result = []
    for n in range(N):
        total = Complex(0, 0)
        for k in range(N):
            angle = 2 * math.pi * k * n / N
            total = total + spectrum[k] * euler(angle)
        result.append(Complex(total.real / N, total.imag / N))
    return result
```

Esto te da una reconstrucción perfecta. Aplica la DFT y luego la IDFT, y recuperas la señal original con precisión de máquina. No se pierde información.

### Paso 6: Raíces de la unidad

```python
def roots_of_unity(N):
    return [euler(2 * math.pi * k / N) for k in range(N)]
```

Verifica dos propiedades:
- Cada raíz tiene magnitud exactamente 1.
- La suma de todas las $N$ raíces es cero (se cancelan por simetría).

Estas propiedades son las que hacen que la DFT sea invertible. Las raíces de la unidad forman una base ortogonal del dominio de la frecuencia.

## Úsalo

Python tiene soporte integrado para números complejos. El literal `j` representa la unidad imaginaria.

```python
z = 3 + 2j
w = 1 + 4j

print(z + w)
print(z * w)
print(abs(z))

import cmath
print(cmath.phase(z))
print(cmath.exp(1j * cmath.pi))
```

Para arrays, numpy maneja los números complejos de forma nativa:

```python
import numpy as np

z = np.array([1+2j, 3+4j, 5+6j])
print(np.abs(z))
print(np.angle(z))
print(np.conj(z))
print(np.real(z))
print(np.imag(z))

signal = np.sin(2 * np.pi * 5 * np.linspace(0, 1, 128))
spectrum = np.fft.fft(signal)
freqs = np.fft.fftfreq(128, d=1/128)
```

## Publícalo

Ejecuta `code/complex_numbers.py` o `npx tsx code/complex_numbers.ts` para generar `outputs/skill-complex-arithmetic.md`.

## Ejercicios

1. **Aritmética compleja a mano.** Calcula $(2 + 3i)(4 - i)$ y verifica con el código. Después calcula $(5 + 2i) / (1 - 3i)$. Dibuja ambos resultados en el plano complejo y comprueba que la multiplicación rotó y escaló el primer número.

2. **Secuencia de rotación.** Empieza con el punto $(1, 0)$. Multiplica por $e^{i\pi/6}$ doce veces. Verifica que vuelves a $(1, 0)$ después de 12 multiplicaciones. Imprime las coordenadas en cada paso y confirma que trazan un dodecágono regular.

3. **DFT de una señal conocida.** Crea una señal que sea la suma de $\sin(2\pi \cdot 3t)$ y $0.5 \sin(2\pi \cdot 7t)$ muestreada en 32 puntos. Ejecuta tu DFT. Verifica que el espectro de magnitudes tiene picos en las frecuencias 3 y 7, con el pico en 7 a la mitad de la altura del pico en 3.

4. **Visualización de las raíces de la unidad.** Calcula las raíces octavas de la unidad. Verifica que suman cero. Verifica que multiplicar cualquier raíz por la raíz primitiva $e^{2\pi i/8}$ da la siguiente raíz.

5. **Equivalencia con la matriz de rotación.** Para 10 ángulos aleatorios y 10 puntos aleatorios, verifica que la multiplicación compleja da el mismo resultado que la multiplicación matriz-vector con la matriz de rotación 2x2. Imprime la diferencia numérica máxima.

### Pistas

**Ejercicio 1.** Desarrolla el producto con $i^2 = -1$ y luego divide multiplicando el numerador y el denominador por el conjugado $1 + 3i$. Comprueba el producto con `Complex(2, 3) * Complex(4, -1)`: su `magnitude()` debe ser igual al producto de las dos magnitudes, y su `phase()` debe ser igual a la suma de las dos fases.

**Ejercicio 2.** Haz el paso con `euler(math.pi / 6)` y multiplica 12 veces. En cada paso, comprueba que la magnitud se mantiene en 1 y que el ángulo aumenta 30 grados. El punto final debe estar a unos 1e-12 de (1, 0).

**Ejercicio 3.** Crea los puntos de tiempo con $t = n/32$ y llama a `dft`. Mira solo los bins del 0 al 15, porque la mitad superior es una imagen espejo. La magnitud en el bin $k$ para un seno de amplitud $A$ es $AN/2$, así que espera alrededor de 16 en el bin 3 y alrededor de 8 en el bin 7.

**Ejercicio 4.** Llama a `roots_of_unity(8)` y suma las raíces: la magnitud de la suma debe estar cerca de 0. Divide cada raíz por la raíz anterior y comprueba que cada resultado es igual a `euler(2 * math.pi / 8)`.

**Ejercicio 5.** La matriz de rotación es [[cos t, -sin t], [sin t, cos t]]. Para cada ángulo y punto, calcula `euler(t) * Complex(x, y)` y el producto matriz-vector, y luego anota la mayor diferencia absoluta. Espera un valor cercano a $10^{-15}$.

## Términos clave

| Término | Qué significa |
|------|---------------|
| Número complejo | Un número $a + bi$ donde $a$ es la parte real, $b$ es la parte imaginaria, y $i^2 = -1$ |
| Unidad imaginaria | El número $i$, definido por $i^2 = -1$. No es imaginario en el sentido filosófico -- es un operador de rotación |
| Plano complejo | El plano 2D donde el eje x es real y el eje y es imaginario. También llamado plano de Argand |
| Magnitud (módulo) | La distancia al origen: $\sqrt{a^2 + b^2}$. Se escribe como $\lvert z \rvert$ |
| Fase (argumento) | El ángulo respecto al eje real positivo: $\mathop{\mathrm{atan2}}(b, a)$. Se escribe como $\arg(z)$ |
| Conjugado | La imagen especular respecto al eje real: el conjugado de $a + bi$ es $a - bi$ |
| Forma polar | Expresar $z$ como $r e^{i\theta}$ en lugar de $a + bi$. Facilita la multiplicación |
| Fórmula de Euler | $e^{i\theta} = \cos\theta + i \sin\theta$. Conecta las exponenciales con la trigonometría |
| Fasor | Un número complejo rotante $e^{i\omega t}$ que representa una señal sinusoidal |
| Raíces de la unidad | Los $N$ números complejos $e^{2\pi i k/N}$ para $k = 0$ hasta $N-1$. $N$ puntos equiespaciados sobre el círculo unitario |
| DFT | Transformada Discreta de Fourier. Descompone una señal en componentes sinusoidales complejas usando raíces de la unidad |
| RoPE | Rotary Position Embedding. Usa la multiplicación compleja para codificar la posición relativa en la atención de los transformers |

## Lecturas adicionales

- [Visual Introduction to Euler's Formula](https://betterexplained.com/articles/intuitive-understanding-of-eulers-formula/) - construye intuición geométrica sin notación pesada
- [Su et al.: RoFormer (2021)](https://arxiv.org/abs/2104.09864) - el artículo que introduce Rotary Position Embedding mediante rotaciones complejas
- [Vaswani et al.: Attention Is All You Need (2017)](https://arxiv.org/abs/1706.03762) - el artículo original del Transformer con codificaciones posicionales sinusoidales
- [3Blue1Brown: Euler's formula with introductory group theory](https://www.youtube.com/watch?v=mvmuCPvRoWQ) - explicación visual de por qué $e^{i\pi} = -1$
- [Needham: Visual Complex Analysis](https://global.oup.com/academic/product/visual-complex-analysis-9780198534464) - el mejor tratamiento visual de los números complejos, lleno de intuición geométrica
- [Strang: Introduction to Linear Algebra, Ch. 10](https://math.mit.edu/~gs/linearalgebra/) - los números complejos en el contexto del álgebra lineal y los valores propios