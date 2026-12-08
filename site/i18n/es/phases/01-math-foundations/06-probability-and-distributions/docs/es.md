# Probabilidad y distribuciones

> La probabilidad es el lenguaje que la IA usa para expresar la incertidumbre.

**Type:** Learn
**Language:** Python
**Prerequisites:** Phase 1, Lessons 01-04
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar PMFs y PDFs desde cero para las distribuciones de Bernoulli, categórica, Poisson, uniforme y normal
- Calcular el valor esperado y la varianza, y usar el Teorema del Límite Central para explicar por qué las gaussianas dominan
- Construir las funciones softmax y log-softmax con el truco de estabilidad numérica (restar el logit máximo)
- Calcular la pérdida de entropía cruzada a partir de logits y conectarla con la log-verosimilitud negativa

## El problema

Un clasificador produce `[0.03, 0.91, 0.06]`. Un modelo de lenguaje elige la siguiente palabra entre 50,000 candidatas. Un modelo de difusión genera imágenes muestreando a partir de distribuciones aprendidas. Todo esto es la probabilidad en acción.

Cada predicción que hace un modelo es una distribución de probabilidad. Cada función de pérdida mide cuánto se aleja la distribución predicha de la verdadera. Cada paso de entrenamiento ajusta los parámetros para que una distribución se parezca más a otra. Sin probabilidad, no puedes leer ni un solo artículo de ML, depurar ni un solo modelo, ni entender por qué tu pérdida de entrenamiento es NaN.

## El concepto

### Eventos, espacios muestrales y probabilidad

El espacio muestral $S$ es el conjunto de todos los resultados posibles. Un evento es un subconjunto del espacio muestral. La probabilidad asigna a los eventos números entre 0 y 1.

```
Coin flip:
  S = {H, T}
  P(H) = 0.5,  P(T) = 0.5

Single die roll:
  S = {1, 2, 3, 4, 5, 6}
  P(even) = P({2, 4, 6}) = 3/6 = 0.5
```

Tres axiomas definen toda la probabilidad:
1. $P(A) \ge 0$ para cualquier evento $A$
2. $P(S) = 1$ (algo siempre ocurre)
3. $P(A \text{ or } B) = P(A) + P(B)$ cuando $A$ y $B$ no pueden ocurrir ambos

Todo lo demás (el teorema de Bayes, los valores esperados, las distribuciones) se deriva de estas tres reglas.

### Probabilidad condicional e independencia

$P(A \mid B)$ es la probabilidad de $A$ dado que $B$ ocurrió.

```
P(A|B) = P(A and B) / P(B)

Example: deck of cards
  P(King | Face card) = P(King and Face card) / P(Face card)
                      = (4/52) / (12/52)
                      = 4/12 = 1/3
```

Dos eventos son independientes cuando conocer uno no te dice nada sobre el otro:

```math
\begin{aligned}
\text{Independent:} \quad & P(A \mid B) = P(A) \\
\text{Equivalent to:} \quad & P(A \text{ and } B) = P(A) \cdot P(B)
\end{aligned}
```

Los lanzamientos de una moneda son independientes. Extraer cartas sin reemplazo no lo es.

### Funciones de masa de probabilidad frente a funciones de densidad de probabilidad

Las variables aleatorias discretas tienen una función de masa de probabilidad (PMF). Cada resultado tiene una probabilidad específica que puedes leer directamente.

```
PMF: P(X = k)

Fair die:
  P(X = 1) = 1/6
  P(X = 2) = 1/6
  ...
  P(X = 6) = 1/6

  Sum of all probabilities = 1
```

Las variables aleatorias continuas tienen una función de densidad de probabilidad (PDF). La densidad en un punto único no es una probabilidad. La probabilidad se obtiene integrando la densidad sobre un intervalo.

```
PDF: f(x)

P(a <= X <= b) = integral of f(x) from a to b

f(x) can be greater than 1 (density, not probability)
integral from -inf to +inf of f(x) dx = 1
```

Esta distinción importa en ML. Las salidas de clasificación son PMFs (elecciones discretas). Los espacios latentes de los VAE usan PDFs (continuos).

### Distribuciones comunes

**Bernoulli:** un ensayo, dos resultados. Modela la clasificación binaria.

```math
\begin{aligned}
P(X = 1) &= p \\
P(X = 0) &= 1 - p \\
\text{Mean} = p, &\quad \text{Variance} = p(1-p)
\end{aligned}
```

**Categórica:** un ensayo, $k$ resultados. Modela la clasificación multiclase (salida softmax).

```math
\begin{aligned}
& P(X = i) = p_i, \quad \text{where } \textstyle\sum_i p_i = 1 \\
& \text{Example: } P(\text{cat}) = 0.7, \quad P(\text{dog}) = 0.2, \quad P(\text{bird}) = 0.1
\end{aligned}
```

**Uniforme:** todos los resultados igualmente probables. Se usa para la inicialización aleatoria.

```math
\begin{aligned}
\text{Discrete:} \quad & P(X = k) = 1/n \text{ for } k \in \lbrace 1, \ldots, n \rbrace \\
\text{Continuous:} \quad & f(x) = 1/(b-a) \text{ for } x \in [a, b]
\end{aligned}
```

**Normal (gaussiana):** la curva de campana. Parametrizada por la media ($\mu$) y la varianza ($\sigma^2$).

```
f(x) = (1 / sqrt(2*pi*sigma^2)) * exp(-(x - mu)^2 / (2*sigma^2))

Standard normal: mu = 0, sigma = 1
  68% of data within 1 sigma
  95% within 2 sigma
  99.7% within 3 sigma
```

**Poisson:** conteos de eventos raros en un intervalo fijo. Modela tasas de eventos.

```math
\begin{aligned}
P(X = k) &= \frac{\lambda^k e^{-\lambda}}{k!} \\
\text{Mean} = \lambda, &\quad \text{Variance} = \lambda
\end{aligned}
```

### Valor esperado y varianza

El valor esperado es el promedio ponderado de los resultados.

```math
\begin{aligned}
\text{Discrete:} \quad & \mathbb{E}[X] = \sum_i x_i \, P(X = x_i) \\
\text{Continuous:} \quad & \mathbb{E}[X] = \int x \, f(x) \, dx
\end{aligned}
```

La varianza mide la dispersión alrededor de la media.

```math
\begin{aligned}
\mathrm{Var}(X) &= \mathbb{E}[(X - \mathbb{E}[X])^2] = \mathbb{E}[X^2] - (\mathbb{E}[X])^2 \\
\text{Standard deviation} &= \sqrt{\mathrm{Var}(X)}
\end{aligned}
```

En ML, el valor esperado aparece como la función de pérdida (pérdida promedio sobre la distribución de los datos). La varianza te informa sobre la estabilidad del modelo. Una varianza alta en los gradientes significa un entrenamiento ruidoso.

### Distribuciones conjuntas y marginales

Una distribución conjunta $P(X, Y)$ describe dos variables aleatorias en conjunto.

Ejemplo de PMF conjunta ($X$ = clima, $Y$ = paraguas):

| | $Y=0$ (sin paraguas) | $Y=1$ (paraguas) | Marginal $P(X)$ |
|---|---|---|---|
| $X=0$ (sol) | 0.40 | 0.10 | $P(X=0) = 0.50$ |
| $X=1$ (lluvia) | 0.05 | 0.45 | $P(X=1) = 0.50$ |
| **Marginal $P(Y)$** | $P(Y=0) = 0.45$ | $P(Y=1) = 0.55$ | 1.00 |

La distribución marginal se obtiene sumando sobre la otra variable:

```math
P(X = x) = \sum_{y} P(X = x, Y = y)
```

Los totales de filas y columnas de la tabla anterior son las marginales.

### Por qué la distribución normal aparece en todas partes

El Teorema del Límite Central: el promedio de muchas variables aleatorias independientes de la misma distribución, una vez centrado y escalado por $\sqrt{n}$, se aproxima a una distribución normal, sea cual sea la forma de la distribución original, siempre que su varianza sea finita. Lo mismo vale para la suma centrada y escalada.

```
Roll 1 die:  uniform distribution (flat)
Average of 2 dice:  triangular (peaked)
Average of 30 dice: nearly perfect bell curve

This works for ANY starting distribution with finite variance.
```

Por esto:
- Los errores de medición son aproximadamente normales (muchas fuentes pequeñas e independientes)
- Las inicializaciones de pesos en las redes neuronales usan distribuciones normales
- El ruido de gradiente en SGD es aproximadamente normal (suma de muchos gradientes por muestra)
- La distribución normal es la distribución de máxima entropía para una media y una varianza dadas

### Log-probabilidades

Las probabilidades en bruto causan problemas numéricos. Multiplicar muchas probabilidades pequeñas entre sí rápidamente produce underflow a cero.

```math
\begin{aligned}
P(\text{sentence}) &= P(\text{word}_1) \cdot P(\text{word}_2) \cdot \ldots \cdot P(\text{word}_n) \\
&= 0.01 \cdot 0.003 \cdot 0.02 \cdot \ldots \\
&\to 0.0 \quad \text{(underflow after } \sim 30 \text{ terms)}
\end{aligned}
```

Las log-probabilidades solucionan esto. Las multiplicaciones se convierten en sumas.

```math
\begin{aligned}
\log P(\text{sentence}) &= \log P(\text{word}_1) + \log P(\text{word}_2) + \ldots + \log P(\text{word}_n) \\
&= -4.6 + -5.8 + -3.9 + \ldots \\
&\to \text{finite number (no underflow)}
\end{aligned}
```

Reglas:
- $\log(a \cdot b) = \log(a) + \log(b)$
- las log-probabilidades son siempre $\le 0$ (ya que $0 < P \le 1$)
- Más negativo = menos probable
- La pérdida de entropía cruzada es la log-probabilidad negativa de la clase correcta

### Softmax como distribución de probabilidad

Las redes neuronales producen puntuaciones en bruto (logits). Softmax las convierte en una distribución de probabilidad válida.

```
softmax(z_i) = exp(z_i) / sum(exp(z_j) for all j)

Properties:
  - All outputs are in (0, 1)
  - All outputs sum to 1
  - Preserves relative ordering of inputs
  - exp() amplifies differences between logits
```

El truco del softmax: restar el logit máximo antes de exponenciar para evitar overflow.

```
z = [100, 101, 102]
exp(102) = overflow

z_shifted = z - max(z) = [-2, -1, 0]
exp(0) = 1  (safe)

Same result, no overflow.
```

El log-softmax combina softmax y log para la estabilidad numérica. PyTorch usa esto internamente para la pérdida de entropía cruzada.

### Muestreo

El muestreo significa extraer valores aleatorios de una distribución. En ML:
- Dropout muestrea aleatoriamente qué neuronas poner a cero
- La aumentación de datos muestrea transformaciones aleatorias
- Los modelos de lenguaje muestrean el siguiente token de la distribución predicha
- Los modelos de difusión muestrean ruido y lo eliminan progresivamente

Muestrear distribuciones arbitrarias requiere técnicas como el muestreo por transformada inversa, el muestreo por rechazo o el truco de reparametrización (usado en los VAE).

```figure
gaussian-pdf
```

## Constrúyelo

### Paso 1: Fundamentos de probabilidad

```python
import math
import random

def factorial(n):
    result = 1
    for i in range(2, n + 1):
        result *= i
    return result

def combinations(n, k):
    return factorial(n) // (factorial(k) * factorial(n - k))

def conditional_probability(p_a_and_b, p_b):
    return p_a_and_b / p_b

p_king_given_face = conditional_probability(4/52, 12/52)
print(f"P(King | Face card) = {p_king_given_face:.4f}")
```

### Paso 2: PMF y PDF desde cero

```python
def bernoulli_pmf(k, p):
    return p if k == 1 else (1 - p)

def categorical_pmf(k, probs):
    return probs[k]

def poisson_pmf(k, lam):
    return (lam ** k) * math.exp(-lam) / factorial(k)

def uniform_pdf(x, a, b):
    if a <= x <= b:
        return 1.0 / (b - a)
    return 0.0

def normal_pdf(x, mu, sigma):
    coeff = 1.0 / (sigma * math.sqrt(2 * math.pi))
    exponent = -0.5 * ((x - mu) / sigma) ** 2
    return coeff * math.exp(exponent)
```

### Paso 3: Valor esperado y varianza

```python
def expected_value(values, probabilities):
    return sum(v * p for v, p in zip(values, probabilities))

def variance(values, probabilities):
    mu = expected_value(values, probabilities)
    return sum(p * (v - mu) ** 2 for v, p in zip(values, probabilities))

die_values = [1, 2, 3, 4, 5, 6]
die_probs = [1/6] * 6
mu = expected_value(die_values, die_probs)
var = variance(die_values, die_probs)
print(f"Die: E[X] = {mu:.4f}, Var(X) = {var:.4f}, SD = {var**0.5:.4f}")
```

### Paso 4: Muestreo de distribuciones

```python
def sample_bernoulli(p, n=1):
    return [1 if random.random() < p else 0 for _ in range(n)]

def sample_categorical(probs, n=1):
    cumulative = []
    total = 0
    for p in probs:
        total += p
        cumulative.append(total)
    samples = []
    for _ in range(n):
        r = random.random()
        for i, c in enumerate(cumulative):
            if r <= c:
                samples.append(i)
                break
    return samples

def sample_normal_box_muller(mu, sigma, n=1):
    samples = []
    for _ in range(n):
        u1 = random.random()
        u2 = random.random()
        z = math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)
        samples.append(mu + sigma * z)
    return samples
```

### Paso 5: Softmax y log-probabilidades

```python
def softmax(logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    exps = [math.exp(z) for z in shifted]
    total = sum(exps)
    return [e / total for e in exps]

def log_softmax(logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    log_sum_exp = max_logit + math.log(sum(math.exp(z) for z in shifted))
    return [z - log_sum_exp for z in logits]

def cross_entropy_loss(logits, target_index):
    log_probs = log_softmax(logits)
    return -log_probs[target_index]
```

### Paso 6: Demostración del Teorema del Límite Central

```python
def demonstrate_clt(dist_fn, n_samples, n_averages):
    averages = []
    for _ in range(n_averages):
        samples = [dist_fn() for _ in range(n_samples)]
        averages.append(sum(samples) / len(samples))
    return averages
```

### Paso 7: Visualización

```python
import matplotlib.pyplot as plt

xs = [mu + sigma * (i - 500) / 100 for i in range(1001)]
ys = [normal_pdf(x, mu, sigma) for x, mu, sigma in ...]
plt.plot(xs, ys)
```

Las implementaciones completas con todas las visualizaciones están en `code/probability.py`.

## Úsalo

Con NumPy y SciPy, todo lo anterior se reduce a una línea de código:

```python
import numpy as np
from scipy import stats

normal = stats.norm(loc=0, scale=1)
samples = normal.rvs(size=10000)
print(f"Mean: {np.mean(samples):.4f}, Std: {np.std(samples):.4f}")
print(f"P(X < 1.96) = {normal.cdf(1.96):.4f}")

logits = np.array([2.0, 1.0, 0.1])
from scipy.special import softmax, log_softmax
probs = softmax(logits)
log_probs = log_softmax(logits)
print(f"Softmax: {probs}")
print(f"Log-softmax: {log_probs}")
```

Construiste todo esto desde cero. Ahora sabes qué hacen las llamadas a la biblioteca.

## Ejercicios

1. Implementa el muestreo por transformada inversa para la distribución exponencial. Verifícalo muestreando 10,000 valores y comparando el histograma con la PDF verdadera.

2. Construye una tabla de distribución conjunta para dos dados cargados. Calcula las distribuciones marginales y comprueba si los dados son independientes.

3. Calcula la pérdida de entropía cruzada para un clasificador de 5 clases que produce los logits `[2.0, 0.5, -1.0, 3.0, 0.1]` cuando la clase correcta es el índice 3. Luego verifica tu respuesta con el `nn.CrossEntropyLoss` de PyTorch.

4. Escribe una función que tome una lista de log-probabilidades y devuelva la secuencia más probable, la log-probabilidad total y la probabilidad en bruto equivalente. Pruébala con una frase de 50 palabras donde cada palabra tenga probabilidad 0.01.

### Pistas

**Ejercicio 1.** Extrae `u` de una distribución uniforme y devuelve $-\ln(1 - u) / \lambda$. Comprueba que la media muestral está cerca de $1/\lambda$ y que los bins del histograma siguen $\lambda e^{-\lambda x}$.

**Ejercicio 2.** Rellena una tabla de 6x6 donde cada celda sea una probabilidad y la suma de todas las celdas sea 1, y luego llama a `joint_to_marginals`. Usa `check_independence`: los dados son independientes solo si cada celda es igual al producto de sus dos marginales.

**Ejercicio 3.** Aplica `softmax` a los logits y toma el $-\ln$ de la probabilidad en el índice 3. El resultado debe estar cerca de 0.421, que es el valor que `nn.CrossEntropyLoss` da para los mismos logits y el mismo target.

**Ejercicio 4.** Suma las log-probabilidades; no multipliques las probabilidades en bruto. Para 50 palabras con probabilidad 0.01, el total debe ser $50 \ln(0.01) \approx -230.26$ y la probabilidad en bruto es $10^{-100}$.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Espacio muestral | "Todas las posibilidades" | El conjunto $S$ de todos los resultados posibles de un experimento |
| PMF | "La función de probabilidad" | Una función que da la probabilidad exacta de cada resultado discreto, cuya suma es 1 |
| PDF | "La curva de probabilidad" | Una función de densidad para variables continuas. Intégrala sobre un intervalo para obtener la probabilidad |
| Probabilidad condicional | "Probabilidad dado algo" | $P(A \mid B) = P(A \text{ and } B) / P(B)$. La base del razonamiento bayesiano y del teorema de Bayes |
| Independencia | "No se afectan entre sí" | $P(A \text{ and } B) = P(A) \cdot P(B)$. Conocer un evento no te dice nada sobre el otro |
| Valor esperado | "El promedio" | La suma de todos los resultados ponderada por su probabilidad. La función de pérdida es un valor esperado |
| Varianza | "Cuánto se dispersa" | La desviación cuadrática esperada respecto a la media. Varianza alta = estimaciones ruidosas e inestables |
| Distribución normal | "La curva de campana" | $f(x) = (1/\sqrt{2\pi\sigma^2}) \cdot \exp(-(x-\mu)^2/(2\sigma^2))$. Aparece en todas partes gracias al TLC |
| Teorema del Límite Central | "Los promedios se vuelven normales" | La media centrada y escalada de muchas muestras independientes converge a una distribución normal para cualquier fuente con varianza finita |
| Distribución conjunta | "Dos variables juntas" | $P(X, Y)$ describe la probabilidad de cada combinación de resultados de $X$ y $Y$ |
| Distribución marginal | "Sumar la otra variable" | $P(X) = \sum_y P(X, Y)$. Recupera la distribución de una variable a partir de la conjunta |
| Log-probabilidad | "El logaritmo de la probabilidad" | $\log P(x)$. Convierte productos en sumas, evitando el underflow numérico en secuencias largas |
| Softmax | "Convierte puntuaciones en probabilidades" | $\text{softmax}(z_i) = \exp(z_i) / \sum_j \exp(z_j)$. Mapea logits con valores reales a una distribución de probabilidad válida |
| Entropía cruzada | "La función de pérdida" | $-\sum p_{\text{true}} \cdot \log(p_{\text{predicted}})$. Mide cuán diferentes son dos distribuciones. Cuanto más baja, mejor |
| Logits | "Salidas en bruto del modelo" | Puntuaciones sin normalizar antes del softmax. Deben su nombre a la función logística |
| Muestreo | "Extraer valores aleatorios" | Generar valores de acuerdo con una distribución de probabilidad. Así es como los modelos generan su salida |

## Lecturas adicionales

- [3Blue1Brown: ¿Pero qué es el Teorema del Límite Central?](https://www.youtube.com/watch?v=zeJD6dqJ5lo) - prueba visual de por qué los promedios se vuelven normales
- [Stanford CS229: Repaso de probabilidad](https://cs229.stanford.edu/section/cs229-prob.pdf) - referencia concisa que cubre todo lo aquí tratado y más
- [El truco Log-Sum-Exp](https://gregorygundersen.com/blog/2020/02/09/log-sum-exp/) - por qué importa la estabilidad numérica y cómo lograrla