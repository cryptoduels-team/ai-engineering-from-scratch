# Cálculo para Machine Learning

> Las derivadas te indican hacia dónde está la pendiente descendente. Eso es todo lo que una red neuronal necesita para aprender.

**Type:** Aprendizaje
**Language:** Python
**Prerequisites:** Fase 1, Lecciones 01-03
**Time:** ~60 minutos

## Objetivos de aprendizaje

- Calcular derivadas numéricas y analíticas de funciones comunes de ML ($x^2$, sigmoide, entropía cruzada)
- Implementar el descenso por gradiente desde cero para minimizar una función de pérdida en 1D y 2D
- Derivar el gradiente de un modelo de regresión lineal y entrenarlo mediante actualizaciones manuales de pesos
- Explicar la matriz hessiana, las aproximaciones por series de Taylor y su conexión con los métodos de optimización

## El problema

Tienes una red neuronal con millones de pesos. Cada peso es una perilla. Necesitas averiguar en qué dirección girar cada una de esas perillas para que el modelo esté un poco menos equivocado. El cálculo te da esa dirección.

Sin cálculo, entrenar una red neuronal significaría probar cambios al azar y esperar que salgan bien. Con derivadas, sabes exactamente cómo afecta cada peso al error. Giras cada perilla de la forma correcta, todas las veces.

## El concepto

### ¿Qué es una derivada?

Una derivada mide la tasa de cambio. Para una función $y = f(x)$, la derivada $f'(x)$ te dice: si mueves $x$ una cantidad diminuta, ¿cuánto cambia $y$?

Geométricamente, la derivada es la pendiente de la recta tangente en un punto.

**$f(x) = x^2$:**

| $x$ | $f(x)$ | $f'(x)$ (pendiente) |
|---|------|---------------|
| 0 | 0    | 0 (plano, en el fondo) |
| 1 | 1    | 2 |
| 2 | 4    | 4 (pendiente de la recta tangente en este punto) |
| 3 | 9    | 6 |

En $x=2$, la pendiente es 4. Si mueves $x$ un poco hacia la derecha, $y$ aumenta unas 4 veces esa cantidad. En $x=0$, la pendiente es 0. Estás en el fondo del cuenco.

La definición formal:

```math
f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}
```

En código, omites el límite y simplemente usas un $h$ muy pequeño. Eso es la derivada numérica.

### Derivadas parciales: una variable a la vez

Las funciones reales tienen muchas entradas. La pérdida de una red neuronal depende de miles de pesos. Una derivada parcial mantiene constantes todas las variables excepto una y luego toma la derivada respecto a esa.

```math
\begin{aligned}
f(x, y) &= x^2 + 3xy + y^2 \\[4pt]
\frac{\partial f}{\partial x} &= 2x + 3y \quad \text{(treat } y \text{ as a constant)} \\
\frac{\partial f}{\partial y} &= 3x + 2y \quad \text{(treat } x \text{ as a constant)}
\end{aligned}
```

Cada derivada parcial responde: si perturbo solo este peso, ¿cómo cambia la pérdida?

### El gradiente: vector de todas las derivadas parciales

El gradiente reúne todas las derivadas parciales en un solo vector. Para una función $f(x, y, z)$, el gradiente es:

```math
\nabla f = \left[ \frac{\partial f}{\partial x}, \frac{\partial f}{\partial y}, \frac{\partial f}{\partial z} \right]
```

El gradiente apunta en la dirección de máximo ascenso. Para minimizar una función, ve en la dirección opuesta.

**Gráfico de curvas de nivel de $f(x,y) = x^2 + y^2$:**

La función forma un cuenco, con círculos concéntricos como curvas de nivel. El mínimo está en (0, 0).

| Punto | $\nabla f$ | $-\nabla f$ (dirección de descenso) |
|-------|--------|----------------------------|
| (1, 1) | [2, 2] (apunta cuesta arriba, lejos del mínimo) | [-2, -2] (apunta cuesta abajo, hacia el mínimo) |
| (0, 0) | [0, 0] (plano, en el mínimo) | [0, 0] |

Esto es el descenso por gradiente en una imagen. Calcula el gradiente, cámbiale el signo y da un paso.

### La conexión con la optimización

Entrenar una red neuronal es optimización. Tienes una función de pérdida $L(w_1, w_2, \ldots, w_n)$ que mide cuán equivocado está el modelo. Quieres minimizarla.

```
Gradient descent update rule:

  w_new = w_old - learning_rate * dL/dw

For every weight:
  1. Compute the partial derivative of loss with respect to that weight
  2. Subtract a small multiple of it from the weight
  3. Repeat
```

La tasa de aprendizaje controla el tamaño del paso. Si es demasiado grande, te pasas del mínimo. Si es demasiado pequeña, avanzas a rastras.

**Paisaje de pérdida (corte 1D):**

La función de pérdida $L(w)$ forma una curva con picos y valles a medida que varía el peso $w$.

| Característica | Descripción |
|---------|-------------|
| Mínimo global | El punto más bajo de toda la curva -- la mejor solución |
| Mínimo local | Un valle que es más bajo que sus vecinos, pero no el más bajo de todos |
| Pendiente | El descenso por gradiente sigue la pendiente cuesta abajo desde cualquier punto de partida |

El descenso por gradiente sigue la pendiente cuesta abajo. Puede atascarse en mínimos locales, pero en espacios de alta dimensión (millones de pesos) esto rara vez es un problema práctico.

### Derivadas numéricas frente a analíticas

Hay dos maneras de calcular una derivada.

Analítica: aplicar las reglas del cálculo a mano. Para $f(x) = x^2$, la derivada es $f'(x) = 2x$. Exacta. Rápida.

Numérica: aproximar usando la definición. Calcula $f(x+h)$ y $f(x-h)$ para un $h$ diminuto y usa la diferencia.

```
Numerical (central difference):

f'(x) ~= f(x + h) - f(x - h)
          -----------------------
                  2h

h = 0.0001 works well in practice
```

Las derivadas numéricas son más lentas, pero funcionan para cualquier función. Las derivadas analíticas son rápidas, pero requieren derivar la fórmula. Los frameworks de redes neuronales usan un tercer enfoque: la diferenciación automática, que calcula derivadas exactas de manera mecánica. Lo verás en la Fase 3.

### Derivadas a mano de funciones simples

Estas son las derivadas que verás una y otra vez en ML.

```
Function        Derivative       Used in
--------        ----------       -------
f(x) = x^2     f'(x) = 2x      Loss functions (MSE)
f(x) = wx + b  f'(w) = x        Linear layer (gradient w.r.t. weight)
                f'(b) = 1        Linear layer (gradient w.r.t. bias)
                f'(x) = w        Linear layer (gradient w.r.t. input)
f(x) = e^x     f'(x) = e^x     Softmax, attention
f(x) = ln(x)   f'(x) = 1/x     Cross-entropy loss
f(x) = 1/(1+e^-x)  f'(x) = f(x)(1-f(x))   Sigmoid activation
```

Para $f(x) = x^2$:

```
f(x) = x^2    f'(x) = 2x

  x    f(x)   f'(x)   meaning
  -2    4      -4      slope tilts left (decreasing)
  -1    1      -2      slope tilts left (decreasing)
   0    0       0      flat (minimum!)
   1    1       2      slope tilts right (increasing)
   2    4       4      slope tilts right (increasing)
```

Para $f(w) = wx + b$ con $x=3$, $b=1$:

```
f(w) = 3w + 1    f'(w) = 3

The derivative with respect to w is just x.
If x is big, a small change in w causes a big change in output.
```

### La regla de la cadena

Cuando las funciones se componen, la regla de la cadena te dice cómo derivar.

```
If y = f(g(x)), then dy/dx = f'(g(x)) * g'(x)

Example: y = (3x + 1)^2
  outer: f(u) = u^2       f'(u) = 2u
  inner: g(x) = 3x + 1    g'(x) = 3
  dy/dx = 2(3x + 1) * 3 = 6(3x + 1)
```

Las redes neuronales son cadenas de funciones: entrada -> lineal -> activación -> lineal -> activación -> pérdida. La retropropagación es la regla de la cadena aplicada repetidamente desde la salida hacia la entrada. Ese es todo el algoritmo.

### La matriz hessiana

El gradiente te indica la pendiente. La hessiana te indica la curvatura.

La hessiana es la matriz de derivadas parciales de segundo orden. Para una función $f(x_1, x_2, \ldots, x_n)$, la entrada $(i, j)$ de la hessiana es:

```math
H_{ij} = \frac{\partial^2 f}{\partial x_i \, \partial x_j}
```

Para una función de 2 variables $f(x, y)$:

```math
H = \begin{bmatrix} \dfrac{\partial^2 f}{\partial x^2} & \dfrac{\partial^2 f}{\partial x \, \partial y} \\[8pt] \dfrac{\partial^2 f}{\partial y \, \partial x} & \dfrac{\partial^2 f}{\partial y^2} \end{bmatrix}
```

**Lo que la hessiana te dice en un punto crítico (donde el gradiente = 0):**

| Propiedad de la hessiana | Significado | Superficie de ejemplo |
|-----------------|---------|-----------------|
| Definida positiva (todos los valores propios > 0) | Mínimo local | Cuenco hacia arriba |
| Definida negativa (todos los valores propios < 0) | Máximo local | Cuenco hacia abajo |
| Indefinida (valores propios mixtos) | Punto de silla | Forma de silla de montar |

**Ejemplo:** $f(x, y) = x^2 - y^2$ (una función de silla)

```
df/dx = 2x       df/dy = -2y
d^2f/dx^2 = 2    d^2f/dy^2 = -2    d^2f/dxdy = 0

H = | 2   0 |
    | 0  -2 |

Eigenvalues: 2 and -2 (one positive, one negative)
--> Saddle point at (0, 0)
```

Compara con $f(x, y) = x^2 + y^2$ (un cuenco):

```
H = | 2  0 |
    | 0  2 |

Eigenvalues: 2 and 2 (both positive)
--> Local minimum at (0, 0)
```

**Por qué importa la hessiana en ML:**

El método de Newton usa la hessiana para dar mejores pasos de optimización que el descenso por gradiente. En lugar de seguir solo la pendiente, tiene en cuenta la curvatura:

```math
\begin{aligned}
\text{Newton's update:} \quad & w_{\text{new}} = w_{\text{old}} - H^{-1} \cdot \text{gradient} \\
\text{Gradient descent:} \quad & w_{\text{new}} = w_{\text{old}} - \text{lr} \cdot \text{gradient}
\end{aligned}
```

El método de Newton converge más rápido porque la hessiana "reescala" el gradiente -- las direcciones empinadas reciben pasos más pequeños y las direcciones planas reciben pasos más grandes.

El problema: para una red neuronal con $N$ parámetros, la hessiana es $N \times N$. Un modelo con 1 millón de parámetros necesitaría una matriz de 1 billón de entradas. Por eso usamos aproximaciones.

| Método | Qué utiliza | Coste | Convergencia |
|--------|-------------|------|-------------|
| Descenso por gradiente | Solo primeras derivadas | $O(N)$ por paso | Lenta (lineal) |
| Método de Newton | Hessiana completa | $O(N^3)$ por paso | Rápida (cuadrática) |
| L-BFGS | Hessiana aproximada a partir del historial de gradientes | $O(N)$ por paso | Media (superlineal) |
| Adam | Tasas adaptativas por parámetro (aproximación diagonal de la hessiana) | $O(N)$ por paso | Media |
| Gradiente natural | Matriz de información de Fisher (hessiana estadística) | $O(N^2)$ por paso | Rápida |

En la práctica, Adam es el optimizador por defecto del aprendizaje profundo. Aproxima de forma barata la información de segundo orden llevando la media y la varianza móviles de los gradientes por parámetro.

### Aproximación por series de Taylor

Cualquier función suave puede aproximarse localmente por un polinomio:

```math
f(x + h) = f(x) + f'(x)\,h + \frac{1}{2} f''(x)\,h^2 + \frac{1}{6} f'''(x)\,h^3 + \cdots
```

Cuantos más términos incluyas, mejor será la aproximación -- pero solo cerca del punto $x$.

**Por qué importan las series de Taylor en ML:**

- **Taylor de primer orden = descenso por gradiente.** Cuando usas $f(x + h) \approx f(x) + f'(x) h$, estás haciendo una aproximación lineal. El descenso por gradiente minimiza este modelo lineal para elegir $h = -\text{lr} \cdot f'(x)$.

- **Taylor de segundo orden = método de Newton.** Usando $f(x + h) \approx f(x) + f'(x) h + \frac{1}{2} f''(x) h^2$, obtienes un modelo cuadrático. Minimizarlo da $h = -f'(x)/f''(x)$ -- el paso de Newton.

- **Diseño de funciones de pérdida.** MSE y la entropía cruzada son suaves, lo que significa que sus desarrollos de Taylor se comportan bien. Esto no es una casualidad. Las pérdidas suaves hacen que la optimización sea predecible.

```
Approximation order    What it captures    Optimization method
-------------------    -----------------   -------------------
0th order (constant)   Just the value      Random search
1st order (linear)     Slope               Gradient descent
2nd order (quadratic)  Curvature           Newton's method
Higher orders          Finer structure     Rarely used in ML
```

La idea clave: toda optimización basada en gradientes consiste en realidad en aproximar localmente la función de pérdida y dar un paso hacia el mínimo de esa aproximación.

### Integrales en ML

Las derivadas te dicen tasas de cambio. Las integrales calculan acumulaciones -- el área bajo una curva.

En ML rara vez calculas integrales a mano, pero el concepto está en todas partes:

**Probabilidad.** Para una variable aleatoria continua con densidad $p(x)$:

```math
P(a < X < b) = \int_a^b p(x) \, dx
```

El área bajo la curva de densidad de probabilidad entre $a$ y $b$ es la probabilidad de caer en ese rango.

**Valor esperado.** El resultado promedio ponderado por la probabilidad:

```math
\mathbb{E}[f(X)] = \int f(x) \, p(x) \, dx
```

La pérdida esperada sobre una distribución de datos es una integral. El entrenamiento minimiza una aproximación empírica de esta.

**Divergencia KL.** Mide cuán diferentes son dos distribuciones:

```math
\mathrm{KL}(p \,\|\, q) = \int p(x) \log \frac{p(x)}{q(x)} \, dx
```

Se usa en VAEs, destilación de conocimiento e inferencia bayesiana.

**Constantes de normalización.** En inferencia bayesiana:

```math
p(w \mid \text{data}) = \frac{p(\text{data} \mid w) \, p(w)}{\int p(\text{data} \mid w) \, p(w) \, dw}
```

El denominador es una integral sobre todos los valores posibles de los parámetros. A menudo es intratable, y por eso usamos aproximaciones como MCMC e inferencia variacional.

| Concepto de integral | Dónde aparece en ML |
|-----------------|----------------------|
| Área bajo la curva | Probabilidad a partir de funciones de densidad |
| Valor esperado | Funciones de pérdida, minimización del riesgo |
| Divergencia KL | VAEs, optimización de políticas, destilación |
| Normalización | Posteriores bayesianas, denominador del softmax |
| Verosimilitud marginal | Comparación de modelos, cota inferior de la evidencia (ELBO) |

### Regla de la cadena multivariable en un grafo de computación

La regla de la cadena no solo se aplica a funciones escalares en una línea. En una red neuronal, las variables se ramifican y se fusionan. Así fluyen las derivadas a través de una pasada hacia adelante simple:

```mermaid
graph LR
    x["x (input)"] -->|"*w"| z1["z1 = w*x"]
    z1 -->|"+b"| z2["z2 = w*x + b"]
    z2 -->|"sigmoid"| a["a = sigmoid(z2)"]
    a -->|"loss fn"| L["L = -(y*log(a) + (1-y)*log(1-a))"]
```

La pasada hacia atrás calcula los gradientes de derecha a izquierda:

```mermaid
graph RL
    dL["dL/dL = 1"] -->|"dL/da"| da["dL/da = -y/a + (1-y)/(1-a)"]
    da -->|"da/dz2 = a(1-a)"| dz2["dL/dz2 = dL/da * a(1-a)"]
    dz2 -->|"dz2/dw = x"| dw["dL/dw = dL/dz2 * x"]
    dz2 -->|"dz2/db = 1"| db["dL/db = dL/dz2 * 1"]
```

Cada flecha multiplica por la derivada local. El gradiente de cualquier parámetro es el producto de todas las derivadas locales a lo largo del camino desde la pérdida hasta ese parámetro. Cuando los caminos se ramifican y se fusionan, sumas las contribuciones (regla de la cadena multivariable).

Esto es todo lo que es la retropropagación: la regla de la cadena aplicada sistemáticamente a través de un grafo de computación, desde la salida hacia las entradas.

### La matriz jacobiana

Cuando una función mapea un vector a un vector (como una capa de una red neuronal), su derivada es una matriz. La jacobiana contiene cada derivada parcial de cada salida respecto a cada entrada.

Para $f: \mathbb{R}^n \to \mathbb{R}^m$, la jacobiana $J$ es una matriz $m \times n$:

| | $x_1$ | $x_2$ | ... | $x_n$ |
|---|---|---|---|---|
| $f_1$ | $\partial f_1/\partial x_1$ | $\partial f_1/\partial x_2$ | ... | $\partial f_1/\partial x_n$ |
| $f_2$ | $\partial f_2/\partial x_1$ | $\partial f_2/\partial x_2$ | ... | $\partial f_2/\partial x_n$ |
| ... | ... | ... | ... | ... |
| $f_m$ | $\partial f_m/\partial x_1$ | $\partial f_m/\partial x_2$ | ... | $\partial f_m/\partial x_n$ |

No calcularás jacobianas a mano para redes neuronales. PyTorch lo hace. Pero saber que existe te ayuda a entender las formas en la retropropagación: si una capa mapea $\mathbb{R}^n$ a $\mathbb{R}^m$, su jacobiana es $m \times n$. El gradiente fluye hacia atrás a través de la traspuesta de esta matriz.

### Por qué esto importa para las redes neuronales

Cada peso de una red neuronal obtiene un gradiente. El gradiente te dice cómo ajustar ese peso para reducir la pérdida.

```mermaid
graph LR
    subgraph Forward["Forward Pass"]
        I["input"] --> W1["W1"] --> R["relu"] --> W2["W2"] --> S["softmax"] --> L["loss"]
    end
```

```mermaid
graph RL
    subgraph Backward["Backward Pass"]
        dL["dL/dloss"] --> dW2["dL/dW2"] --> d2["..."] --> dW1["dL/dW1"]
    end
```

Cada actualización de peso:
- `W1 = W1 - lr * dL/dW1`
- `W2 = W2 - lr * dL/dW2`

La pasada hacia adelante calcula la predicción y la pérdida. La pasada hacia atrás calcula el gradiente de la pérdida respecto a cada peso. Después, cada peso da un pequeño paso cuesta abajo. Repite durante millones de pasos. Eso es el aprendizaje profundo.

```figure
derivative-tangent
```

## Constrúyelo

### Paso 1: Derivada numérica desde cero

```python
def numerical_derivative(f, x, h=1e-7):
    return (f(x + h) - f(x - h)) / (2 * h)

def f(x):
    return x ** 2

for x in [-2, -1, 0, 1, 2]:
    numerical = numerical_derivative(f, x)
    analytical = 2 * x
    print(f"x={x:2d}  f'(x) numerical={numerical:.6f}  analytical={analytical:.1f}")
```

La derivada numérica coincide con la analítica hasta muchos decimales.

### Paso 2: Derivadas parciales y gradientes

```python
def numerical_gradient(f, point, h=1e-7):
    gradient = []
    for i in range(len(point)):
        point_plus = list(point)
        point_minus = list(point)
        point_plus[i] += h
        point_minus[i] -= h
        partial = (f(point_plus) - f(point_minus)) / (2 * h)
        gradient.append(partial)
    return gradient

def f_multi(point):
    x, y = point
    return x**2 + 3*x*y + y**2

grad = numerical_gradient(f_multi, [1.0, 2.0])
print(f"Numerical gradient at (1,2): {[f'{g:.4f}' for g in grad]}")
print(f"Analytical gradient at (1,2): [2*1+3*2, 3*1+2*2] = [{2*1+3*2}, {3*1+2*2}]")
```

### Paso 3: Descenso por gradiente para hallar el mínimo de f(x) = x^2

```python
x = 5.0
lr = 0.1
for step in range(20):
    grad = 2 * x
    x = x - lr * grad
    print(f"step {step:2d}  x={x:8.4f}  f(x)={x**2:10.6f}")
```

Comenzando en $x=5$, cada paso se acerca más a $x=0$ (el mínimo).

### Paso 4: Descenso por gradiente en una función 2D

```python
def f_2d(point):
    x, y = point
    return x**2 + y**2

point = [4.0, 3.0]
lr = 0.1
for step in range(30):
    grad = numerical_gradient(f_2d, point)
    point = [p - lr * g for p, g in zip(point, grad)]
    loss = f_2d(point)
    if step % 5 == 0 or step == 29:
        print(f"step {step:2d}  point=({point[0]:7.4f}, {point[1]:7.4f})  f={loss:.6f}")
```

### Paso 5: Comparar derivadas numéricas y analíticas

```python
import math

test_functions = [
    ("x^2",      lambda x: x**2,          lambda x: 2*x),
    ("x^3",      lambda x: x**3,          lambda x: 3*x**2),
    ("sin(x)",   lambda x: math.sin(x),   lambda x: math.cos(x)),
    ("e^x",      lambda x: math.exp(x),   lambda x: math.exp(x)),
    ("1/x",      lambda x: 1/x,           lambda x: -1/x**2),
]

x = 2.0
print(f"{'Function':<12} {'Numerical':>12} {'Analytical':>12} {'Error':>12}")
print("-" * 50)
for name, f, df in test_functions:
    num = numerical_derivative(f, x)
    ana = df(x)
    err = abs(num - ana)
    print(f"{name:<12} {num:12.6f} {ana:12.6f} {err:12.2e}")
```

### Paso 6: Calcular la hessiana numéricamente

```python
def hessian_2d(f, x, y, h=1e-5):
    fxx = (f(x + h, y) - 2 * f(x, y) + f(x - h, y)) / (h ** 2)
    fyy = (f(x, y + h) - 2 * f(x, y) + f(x, y - h)) / (h ** 2)
    fxy = (f(x + h, y + h) - f(x + h, y - h) - f(x - h, y + h) + f(x - h, y - h)) / (4 * h ** 2)
    return [[fxx, fxy], [fxy, fyy]]

def saddle(x, y):
    return x ** 2 - y ** 2

def bowl(x, y):
    return x ** 2 + y ** 2

H_saddle = hessian_2d(saddle, 0.0, 0.0)
H_bowl = hessian_2d(bowl, 0.0, 0.0)
print(f"Saddle Hessian: {H_saddle}")  # [[2, 0], [0, -2]] -- mixed signs
print(f"Bowl Hessian:   {H_bowl}")    # [[2, 0], [0, 2]]  -- both positive
```

La hessiana de la función de silla tiene valores propios 2 y -2 (signos mixtos, lo que confirma un punto de silla). El cuenco tiene valores propios 2 y 2 (ambos positivos, lo que confirma un mínimo).

### Paso 7: La aproximación de Taylor en acción

```python
import math

def taylor_approx(f, f_prime, f_double_prime, x0, h, order=2):
    result = f(x0)
    if order >= 1:
        result += f_prime(x0) * h
    if order >= 2:
        result += 0.5 * f_double_prime(x0) * h ** 2
    return result

x0 = 0.0
for h in [0.1, 0.5, 1.0, 2.0]:
    true_val = math.sin(h)
    t1 = taylor_approx(math.sin, math.cos, lambda x: -math.sin(x), x0, h, order=1)
    t2 = taylor_approx(math.sin, math.cos, lambda x: -math.sin(x), x0, h, order=2)
    print(f"h={h:.1f}  sin(h)={true_val:.4f}  order1={t1:.4f}  order2={t2:.4f}")
```

Cerca de $x_0=0$, $\sin(x) \approx x$ (Taylor de primer orden). La aproximación es excelente para $h$ pequeños, pero falla para $h$ grandes. Por eso el descenso por gradiente funciona mejor con tasas de aprendizaje pequeñas -- cada paso supone que la aproximación lineal es precisa.

### Paso 8: Por qué esto importa para una red neuronal

```python
import random

random.seed(42)

w = random.gauss(0, 1)
b = random.gauss(0, 1)
lr = 0.01

xs = [1.0, 2.0, 3.0, 4.0, 5.0]
ys = [3.0, 5.0, 7.0, 9.0, 11.0]

for epoch in range(200):
    total_loss = 0
    dw = 0
    db = 0
    for x, y in zip(xs, ys):
        pred = w * x + b
        error = pred - y
        total_loss += error ** 2
        dw += 2 * error * x
        db += 2 * error
    dw /= len(xs)
    db /= len(xs)
    total_loss /= len(xs)
    w -= lr * dw
    b -= lr * db
    if epoch % 40 == 0 or epoch == 199:
        print(f"epoch {epoch:3d}  w={w:.4f}  b={b:.4f}  loss={total_loss:.6f}")

print(f"\nLearned: y = {w:.2f}x + {b:.2f}")
print(f"Actual:  y = 2x + 1")
```

Cada bucle de entrenamiento basado en gradientes sigue este patrón: predecir, calcular la pérdida, calcular los gradientes, actualizar los pesos.

## Úsalo

Con NumPy, las mismas operaciones son más rápidas y más concisas:

```python
import numpy as np

x = np.array([1, 2, 3, 4, 5], dtype=float)
y = np.array([3, 5, 7, 9, 11], dtype=float)

w, b = np.random.randn(), np.random.randn()
lr = 0.01

for epoch in range(200):
    pred = w * x + b
    error = pred - y
    loss = np.mean(error ** 2)
    dw = np.mean(2 * error * x)
    db = np.mean(2 * error)
    w -= lr * dw
    b -= lr * db

print(f"Learned: y = {w:.2f}x + {b:.2f}")
```

Acabas de construir el descenso por gradiente desde cero. PyTorch automatiza el cálculo de gradientes, pero el bucle de actualización es idéntico.

## Ejercicios

1. Implementa `numerical_second_derivative(f, x)` usando dos llamadas a `numerical_derivative`. Verifica que la segunda derivada de $x^3$ en $x=2$ es 12.
2. Usa el descenso por gradiente para encontrar el mínimo de $f(x, y) = (x - 3)^2 + (y + 1)^2$. Parte desde $(0, 0)$. La respuesta debe converger a $(3, -1)$.
3. Añade momentum al bucle de descenso por gradiente: mantén un vector de velocidad que acumule gradientes pasados. Compara la velocidad de convergencia con y sin momentum en $f(x) = x^4 - 3x^2$.

### Pistas

**Ejercicio 1.** Define una función auxiliar que devuelva `numerical_derivative(f, x)` y pasa esa función auxiliar a `numerical_derivative` de nuevo. Si el resultado es ruidoso, usa un paso más grande, como `h=1e-4`, en ambas llamadas; el valor en $x=2$ debe estar cerca de 12.

**Ejercicio 2.** Escribe el gradiente $(2(x - 3), 2(y + 1))$ o usa `numerical_gradient`, y llama a `gradient_descent_nd` desde $(0, 0)$. Imprime el punto cada 10 pasos; debe moverse hacia $(3, -1)$ y la pérdida debe caer hasta cerca de 0.

**Ejercicio 3.** Mantén una velocidad `v`, actualízala como `v = momentum * v - lr * grad` y luego añade `v` a `x`. Cuenta los pasos que necesita cada método para alcanzar un gradiente cercano a 0; el mínimo está en $x = \pm\sqrt{1.5} \approx \pm 1.225$.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|----------------------|
| Derivada | "La pendiente" | La tasa de cambio de una función en un punto. Te dice cuánto cambia la salida por unidad de cambio en la entrada. |
| Derivada parcial | "Derivada de una variable" | La derivada respecto a una variable mientras todas las demás se mantienen constantes. |
| Gradiente | "Dirección de máximo ascenso" | Un vector de todas las derivadas parciales. Apunta en la dirección que aumenta la función más rápidamente. |
| Descenso por gradiente | "Ir cuesta abajo" | Restar a los parámetros el gradiente (por una tasa de aprendizaje) para reducir la pérdida. El núcleo del entrenamiento de redes neuronales. |
| Tasa de aprendizaje | "Tamaño del paso" | Un escalar que controla cuán grande es cada paso del descenso por gradiente. Demasiado grande: diverge. Demasiado pequeña: converge lentamente. |
| Regla de la cadena | "Multiplicar las derivadas" | La regla para derivar funciones compuestas: $\frac{df}{dx} = \frac{df}{dg} \cdot \frac{dg}{dx}$ La base matemática de la retropropagación. |
| Jacobiana | "Matriz de derivadas" | Cuando una función mapea vectores a vectores, la jacobiana es la matriz de todas las derivadas parciales de las salidas respecto a las entradas. |
| Derivada numérica | "Diferencias finitas" | Aproximar una derivada evaluando la función en dos puntos cercanos y calculando la pendiente entre ellos. |
| Retropropagación | "Autodiff en modo inverso" | Calcular gradientes capa por capa desde la salida hacia la entrada usando la regla de la cadena. Así aprenden las redes neuronales. |
| Hessiana | "Matriz de segundas derivadas" | La matriz de todas las derivadas parciales de segundo orden. Describe la curvatura de una función. Una hessiana definida positiva en un punto crítico significa mínimo local. |
| Serie de Taylor | "Aproximación polinómica" | Aproximar una función cerca de un punto usando sus derivadas: $f(x+h) \approx f(x) + f'(x)h + \frac{1}{2}f''(x)h^2 + \cdots$ La base para entender por qué funcionan el descenso por gradiente y el método de Newton. |
| Integral | "Área bajo la curva" | La acumulación de una cantidad sobre un rango. En ML, las integrales definen probabilidades, valores esperados y divergencia KL. |

## Lecturas adicionales

- [3Blue1Brown: Essence of Calculus](https://www.3blue1brown.com/topics/calculus) - intuición visual de las derivadas, las integrales y la regla de la cadena
- [Stanford CS231n: Backpropagation](https://cs231n.github.io/optimization-2/) - cómo fluyen los gradientes a través de las capas de una red neuronal