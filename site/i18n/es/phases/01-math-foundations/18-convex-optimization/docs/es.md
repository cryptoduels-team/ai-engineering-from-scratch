# Optimización convexa

> Los problemas convexos tienen un solo valle. Las redes neuronales tienen millones. Conocer la diferencia importa.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lecciones 04 (Cálculo para ML), 08 (Optimización)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Comprobar si una función es convexa usando los criterios de la definición, la segunda derivada y la hessiana
- Implementar el método de Newton y comparar su convergencia cuadrática frente al descenso de gradiente
- Resolver problemas de optimización con restricciones usando multiplicadores de Lagrange e interpretar las condiciones KKT
- Explicar por qué los paisajes de pérdida de las redes neuronales son no convexos y, aun así, SGD encuentra buenas soluciones

## El problema

La lección 08 te enseñó el descenso de gradiente, el momentum y Adam. Esos optimizadores caminan cuesta abajo sobre cualquier superficie. Pero no ofrecen garantías. El descenso de gradiente sobre un paisaje no convexo puede caer en un mínimo local malo, quedarse atascado en un punto de silla u oscilar para siempre. Lo usaste de todos modos porque las redes neuronales son no convexas y no hay alternativa.

Pero muchos problemas en machine learning son convexos. Regresión lineal, regresión logística, SVMs, LASSO, regresión ridge. Para estos existe algo más fuerte: optimización con garantías matemáticas. Un problema convexo no tiene valles falsos: todo mínimo local es un mínimo global. Para una función convexa suave que tiene mínimo, el descenso de gradiente con un tamaño de paso adecuado converge a él. Sin reinicios. Sin calendarios de tasa de aprendizaje. Sin rezar.

Entender la convexidad hace tres cosas. Primera: te dice cuándo tu problema es fácil (convexo) frente a difícil (no convexo). Segunda: te da herramientas más rápidas como el método de Newton para problemas convexos. Tercera: explica conceptos que aparecen por todo el ML: la regularización como restricción, la dualidad en las SVMs y por qué el deep learning funciona a pesar de violar todas las propiedades bonitas que te da la convexidad.

## El concepto

### Conjuntos convexos

Un conjunto $S$ es convexo si, para dos puntos cualesquiera en $S$, el segmento que los une queda también íntegramente dentro de $S$.

| Conjuntos convexos | No convexos |
|---|---|
| **Rectángulo**: dos puntos interiores cualesquiera pueden conectarse con un segmento que permanece dentro | **Estrella/media luna**: un segmento entre dos puntos interiores puede salir del conjunto |
| **Triángulo**: la misma propiedad vale para todos los puntos interiores | **Dona/anillo**: el hueco implica que algunos segmentos salen del conjunto |
| El segmento entre dos puntos cualesquiera permanece dentro del conjunto | El segmento entre algunos pares de puntos sale del conjunto |

Prueba formal: para puntos cualesquiera $x, y$ en $S$ y cualquier $t \in [0, 1]$, el punto $tx + (1-t)y$ también pertenece a $S$.

Ejemplos de conjuntos convexos:
- Una recta, un plano, todo $\mathbb{R}^n$
- Una bola (círculo, esfera, hiperesfera)
- Un semiespacio: $\lbrace x : a^T x \le b \rbrace$
- La intersección de cualquier número de conjuntos convexos

Ejemplos de conjuntos no convexos:
- Una dona (anillo)
- La unión de dos círculos disjuntos
- Cualquier conjunto con una "muesca" o un "hueco"

### Funciones convexas

Una función $f$ es convexa si su dominio es un conjunto convexo y para dos puntos cualesquiera $x, y$ en su dominio y cualquier $t \in [0, 1]$:

```math
f(tx + (1-t)y) \le t f(x) + (1-t) f(y)
```

Geométricamente: el segmento entre dos puntos cualesquiera de la gráfica queda por encima o sobre la gráfica.

| Propiedad | Función convexa | Función no convexa |
|---|---|---|
| **Prueba del segmento** | La recta entre dos puntos cualesquiera de la gráfica queda **por encima o sobre** la curva | La recta entre algunos puntos de la gráfica cae **por debajo** de la curva |
| **Forma** | Un único cuenco/valle que se curva hacia arriba | Múltiples picos y valles con curvatura mixta |
| **Mínimos locales** | Todo mínimo local es el mínimo global | Pueden existir varios mínimos locales a distintas alturas |

Funciones convexas comunes:
- $f(x) = x^2$ (parábola)
- $f(x) = \lvert x \rvert$ (valor absoluto)
- $f(x) = e^x$ (exponencial)
- $f(x) = \max(0, x)$ (ReLU, aunque lineal a trozos)
- $f(x) = -\log(x)$ para $x > 0$ (logaritmo negativo)
- Cualquier función lineal $f(x) = a^T x + b$ (tanto convexa como cóncava)

### Comprobación de la convexidad

Tres pruebas prácticas, de la más sencilla a la más rigurosa.

**Prueba 1: criterio de la segunda derivada (1D).** Si $f''(x) \ge 0$ para todo $x$, entonces $f$ es convexa.

- $f(x) = x^2$: $f''(x) = 2 \ge 0$. Convexa.
- $f(x) = x^3$: $f''(x) = 6x$. Negativa para $x < 0$. No convexa.
- $f(x) = e^x$: $f''(x) = e^x > 0$. Convexa.

**Prueba 2: criterio de la hessiana (multivariante).** Si la matriz hessiana $H(x)$ es semidefinida positiva para todo $x$, entonces $f$ es convexa. La hessiana es la matriz de derivadas parciales segundas.

**Prueba 3: criterio de la definición.** Comprueba la desigualdad $f(tx + (1-t)y) \le t f(x) + (1-t) f(y)$ directamente. Útil para funciones cuyas derivadas son difíciles de calcular.

### Por qué importa la convexidad

El teorema central de la optimización convexa:

**Para una función convexa, todo mínimo local es un mínimo global.**

Esto significa que el descenso de gradiente no puede quedar atrapado en un mínimo local malo. Todo mínimo al que pueda llegar tiene la misma pérdida. Para una función convexa suave que tiene mínimo, se garantiza que el descenso de gradiente con un tamaño de paso adecuado converge al valor óptimo.

```mermaid
graph LR
    subgraph "Convex: ONE answer"
        direction TB
        C1["Loss surface has no false valleys"] --> C2["Gradient descent with a suitable step converges to the global minimum"]
    end
    subgraph "Non-convex: MANY traps"
        direction TB
        N1["Loss surface has multiple valleys and peaks"] --> N2["Gradient descent may get stuck in a local minimum"]
        N2 --> N3["Global minimum might be missed"]
    end
```

Consecuencias:
- No hacen falta reinicios aleatorios
- No hacen falta calendarios sofisticados de tasa de aprendizaje
- Son posibles demostraciones de convergencia (la tasa depende de las propiedades de la función)
- La solución es única (salvo regiones planas)

### Convexo frente a no convexo en ML

| Problema | ¿Convexo? | Por qué |
|---------|---------|-----|
| Regresión lineal (MSE) | Sí | La pérdida es cuadrática en los pesos |
| Regresión logística | Sí | La log-loss es convexa en los pesos |
| SVM (hinge loss) | Sí | Máximo de funciones lineales |
| LASSO (regresión L1) | Sí | La suma de funciones convexas es convexa |
| Regresión ridge (L2) | Sí | Cuadrática + cuadrática = convexa |
| Red neuronal (cualquier pérdida) | No | Las activaciones no lineales crean un paisaje no convexo |
| Clustering k-means | No | Paso de asignación discreto |
| Factorización de matrices | No | Producto de incógnitas |

Los modelos lineales con pérdidas convexas son convexos. En cuanto añades capas ocultas con activaciones no lineales, la convexidad se rompe.

### La matriz hessiana

La hessiana $H$ de una función $f: \mathbb{R}^n \to \mathbb{R}$ es la matriz $n \times n$ de derivadas parciales segundas.

```math
H_{ij} = \frac{\partial^2 f}{\partial x_i \, \partial x_j}
```

Para $f(x, y) = x^2 + 3xy + y^2$:

```math
\begin{gathered}
\begin{aligned}
\frac{\partial f}{\partial x} &= 2x + 3y & \frac{\partial^2 f}{\partial x^2} &= 2 & \frac{\partial^2 f}{\partial x \, \partial y} &= 3 \\
\frac{\partial f}{\partial y} &= 3x + 2y & \frac{\partial^2 f}{\partial y \, \partial x} &= 3 & \frac{\partial^2 f}{\partial y^2} &= 2
\end{aligned} \\[8pt]
H = \begin{bmatrix} 2 & 3 \\ 3 & 2 \end{bmatrix}
\end{gathered}
```

La hessiana te informa sobre la curvatura:
- Valores propios todos positivos: la función se curva hacia arriba en todas las direcciones (convexa en ese punto)
- Valores propios todos negativos: se curva hacia abajo en todas las direcciones (cóncava, un máximo local)
- Signos mixtos: punto de silla (se curva hacia arriba en algunas direcciones y hacia abajo en otras)
- Valor propio cero: plana en esa dirección (degenerada)

Para la convexidad, la hessiana debe ser semidefinida positiva (todos los valores propios $\ge 0$) en todas partes, no solo en un punto.

### Método de Newton

El descenso de gradiente usa información de primer orden (el gradiente). El método de Newton usa información de segundo orden (la hessiana). Ajusta una aproximación cuadrática en el punto actual y salta directamente al mínimo de esa cuadrática.

```math
\begin{aligned}
\text{Update rule:} \quad & x_{\text{new}} = x - H^{-1} \cdot \text{gradient} \\
\text{Compare to gradient descent:} \quad & x_{\text{new}} = x - \text{lr} \cdot \text{gradient}
\end{aligned}
```

El método de Newton sustituye la tasa de aprendizaje escalar por la inversa de la hessiana. Esto ajusta automáticamente el tamaño y la dirección del paso según la curvatura local.

```mermaid
graph TD
    subgraph "Gradient Descent"
        GD1["Start"] --> GD2["Step 1"]
        GD2 --> GD3["Step 2"]
        GD3 --> GD4["..."]
        GD4 --> GD5["Step ~500: Converged"]
        GD_note["Follows gradient blindly — many small steps"]
    end
    subgraph "Newton's Method"
        NM1["Start"] --> NM2["Step 1"]
        NM2 --> NM3["..."]
        NM3 --> NM4["Step ~5: Converged"]
        NM_note["Uses curvature for optimal steps"]
    end
```

Ventajas:
- Convergencia cuadrática cerca del mínimo (el error se eleva al cuadrado en cada paso)
- No hay tasa de aprendizaje que ajustar
- Invariante de escala (funciona sin importar cómo parametrices el problema)

Desventajas:
- Calcular la hessiana cuesta $O(n^2)$ de memoria y $O(n^3)$ para invertirla
- Para una red neuronal con 1 millón de pesos, eso son $10^{12}$ entradas y $10^{18}$ operaciones
- No es práctico para deep learning

### Optimización con restricciones

Optimización sin restricciones: minimizar $f(x)$ sobre todo $x$.
Optimización con restricciones: minimizar $f(x)$ sujeto a restricciones.

Los problemas reales tienen restricciones. Quieres minimizar el coste, pero tu presupuesto es limitado. Quieres minimizar el error, pero la complejidad de tu modelo está acotada.

```mermaid
graph LR
    subgraph "Unconstrained"
        U1["Loss function"] --> U2["Free minimum: lowest point of the loss surface"]
    end
    subgraph "Constrained"
        C1["Loss function"] --> C2["Constrained minimum: lowest point within the feasible region"]
        C3["Constraint boundary limits the search space"]
    end
```

### Multiplicadores de Lagrange

El método de los multiplicadores de Lagrange convierte un problema con restricciones en uno sin restricciones.

Problema: minimizar $f(x)$ sujeto a $g(x) = 0$.

Solución: introduce una nueva variable (el multiplicador de Lagrange $\lambda$) y resuelve el problema sin restricciones:

```math
L(x, \lambda) = f(x) + \lambda g(x)
```

En la solución, el gradiente de $L$ es cero:

```math
\begin{aligned}
\frac{\partial L}{\partial x} &= \frac{\partial f}{\partial x} + \lambda \frac{\partial g}{\partial x} = 0 \\
\frac{\partial L}{\partial \lambda} &= g(x) = 0
\end{aligned}
```

Intuición geométrica: en el mínimo con restricción, el gradiente de $f$ debe ser paralelo al gradiente de la restricción $g$. Si no fueran paralelos, podrías moverte a lo largo de la superficie de la restricción y reducir $f$ aún más.

```mermaid
graph LR
    A["Contours of f(x,y): concentric ellipses"] --- S["Solution point"]
    B["Constraint curve g(x,y) = 0"] --- S
    S --- C["At the solution, gradient of f is parallel to gradient of g"]
```

Ejemplo: minimizar $f(x,y) = x^2 + y^2$ sujeto a $x + y = 1$.

```math
\begin{aligned}
L &= x^2 + y^2 + \lambda(x + y - 1) \\[4pt]
\frac{\partial L}{\partial x} &= 2x + \lambda = 0 \implies x = -\lambda/2 \\
\frac{\partial L}{\partial y} &= 2y + \lambda = 0 \implies y = -\lambda/2 \\
\frac{\partial L}{\partial \lambda} &= x + y - 1 = 0 \\[4pt]
&\text{From first two: } x = y \\
&\text{Substituting: } 2x = 1, \text{ so } x = y = 0.5, \ \lambda = -1
\end{aligned}
```

El punto más cercano de la recta $x + y = 1$ al origen es $(0.5, 0.5)$.

### Condiciones KKT

Las condiciones de Karush-Kuhn-Tucker extienden los multiplicadores de Lagrange a restricciones de desigualdad.

Problema: minimizar $f(x)$ sujeto a $g_i(x) \le 0$ para $i = 1, \ldots, m$.

Las condiciones KKT (necesarias para la optimalidad):

```math
\begin{aligned}
&\text{1. Stationarity:} && \frac{\partial f}{\partial x} + \sum_i \lambda_i \frac{\partial g_i}{\partial x} = 0 \\
&\text{2. Primal feasibility:} && g_i(x) \le 0 \quad \text{for all } i \\
&\text{3. Dual feasibility:} && \lambda_i \ge 0 \quad \text{for all } i \\
&\text{4. Complementary slackness:} && \lambda_i \, g_i(x) = 0 \quad \text{for all } i
\end{aligned}
```

La holgura complementaria es la idea clave: o la restricción está activa ($g_i = 0$, la solución se sitúa en la frontera) o el multiplicador es cero (la restricción no importa). Una restricción que no afecta a la solución tiene $\lambda = 0$.

Las condiciones KKT son centrales para las SVMs. Los vectores soporte son los puntos de datos donde la restricción está activa ($\lambda > 0$). Todos los demás puntos de datos tienen $\lambda = 0$ y no afectan a la frontera de decisión.

### Regularización como optimización con restricciones

La regularización L1 y L2 no son trucos arbitrarios. Son problemas de optimización con restricciones disfrazados.

**Regularización L2 (Ridge):**

```math
\begin{aligned}
&\text{minimize } \text{Loss}(w) \text{ subject to } \lVert w \rVert^2 \le t \\[4pt]
&\text{Equivalent unconstrained form:} \\
&\text{minimize } \text{Loss}(w) + \lambda \lVert w \rVert^2
\end{aligned}
```

La restricción $\lVert w \rVert^2 \le t$ define una bola (círculo en 2D, esfera en 3D). La solución está donde las curvas de nivel de la pérdida tocan por primera vez esta bola.

**Regularización L1 (LASSO):**

```math
\begin{aligned}
&\text{minimize } \text{Loss}(w) \text{ subject to } \lVert w \rVert_1 \le t \\[4pt]
&\text{Equivalent unconstrained form:} \\
&\text{minimize } \text{Loss}(w) + \lambda \lVert w \rVert_1
\end{aligned}
```

La restricción $\lVert w \rVert_1 \le t$ define un rombo (cuadrado rotado en 2D).

| Propiedad | Restricción L2 (círculo) | Restricción L1 (rombo) |
|---|---|---|
| **Forma de la restricción** | Círculo (esfera en dimensiones mayores) | Rombo (cuadrado rotado en 2D) |
| **Dónde toca la curva de nivel de la pérdida** | Frontera suave — cualquier punto del círculo | Esquina — alineada con un eje |
| **Comportamiento de la solución** | Los pesos son pequeños pero no nulos | Algunos pesos son exactamente cero (dispersos) |
| **Resultado** | Contracción de pesos | Selección de características |

Esto explica por qué L1 produce modelos dispersos (selección de características) mientras que L2 solo contrae los pesos. El rombo tiene esquinas alineadas con los ejes. Las curvas de nivel de la pérdida es más probable que toquen una esquina, fijando uno o más pesos exactamente a cero.

### Dualidad

Todo problema de optimización con restricciones (el primal) tiene un problema asociado (el dual). Para problemas convexos, el primal y el dual tienen el mismo valor óptimo. Esto es la dualidad fuerte.

La función dual lagrangiana:

```math
\begin{aligned}
&\text{Primal:} && \text{minimize } f(x) \text{ subject to } g(x) \le 0 \\
&\text{Lagrangian:} && L(x, \lambda) = f(x) + \lambda g(x) \\
&\text{Dual function:} && d(\lambda) = \min_x L(x, \lambda) \\
&\text{Dual problem:} && \text{maximize } d(\lambda) \text{ subject to } \lambda \ge 0
\end{aligned}
```

Por qué importa la dualidad:
- El problema dual a veces es más fácil de resolver que el primal
- Las SVMs se resuelven en su forma dual, donde el problema depende de productos punto entre puntos de datos (lo que habilita el truco del kernel)
- El dual proporciona una cota inferior del óptimo primal, útil para comprobar la calidad de la solución

Para las SVMs en concreto:

```
Primal: find w, b that maximize the margin 2/||w|| subject to
        y_i(w^T x_i + b) >= 1 for all i

Dual:   maximize sum(alpha_i) - 0.5 * sum_ij(alpha_i * alpha_j * y_i * y_j * x_i^T x_j)
        subject to alpha_i >= 0 and sum(alpha_i * y_i) = 0

The dual only involves dot products x_i^T x_j.
Replace x_i^T x_j with K(x_i, x_j) to get the kernel trick.
```

### Por qué el deep learning funciona a pesar de la no convexidad

Las funciones de pérdida de las redes neuronales son enormemente no convexas. Por cualquier medida clásica, optimizarlas debería fracasar. Sin embargo, el descenso de gradiente estocástico encuentra buenas soluciones de forma fiable. Varios factores lo explican.

**La mayoría de los mínimos locales son suficientemente buenos.** En espacios de alta dimensión, los puntos críticos aleatorios (donde el gradiente es cero) son abrumadoramente puntos de silla, no mínimos locales. Los pocos mínimos locales que existen tienden a tener valores de pérdida cercanos al mínimo global. Quedar atrapado en un mínimo local terrible es extremadamente improbable cuando el espacio de parámetros tiene millones de dimensiones.

**Los puntos de silla, no los mínimos locales, son el verdadero obstáculo.** En una función con $n$ parámetros, un punto de silla tiene una mezcla de direcciones de curvatura positiva y negativa. Para un punto crítico aleatorio en alta dimensión, la probabilidad de que todos los $n$ valores propios sean positivos (mínimo local) es aproximadamente $2^{-n}$. Casi todos los puntos críticos son puntos de silla. El ruido de SGD ayuda a escapar de ellos.

**La sobreparametrización suaviza el paisaje.** Las redes con más parámetros que ejemplos de entrenamiento tienen superficies de pérdida más suaves y mejor conectadas. Las redes más anchas tienen menos mínimos locales malos. Esto es contraintuitivo, pero empíricamente consistente.

**Estructura del paisaje de pérdida:**

| Propiedad | Espacio de baja dimensión | Espacio de alta dimensión |
|---|---|---|
| **Paisaje** | Muchos picos y valles aislados | Valles suavemente conectados |
| **Mínimos** | Muchos mínimos locales aislados | Pocos mínimos locales malos; la mayoría casi óptimos |
| **Navegación** | Difícil encontrar el mínimo global | Muchos caminos llevan a buenas soluciones |
| **Puntos críticos** | Mezcla de mínimos locales y puntos de silla | Abrumadoramente puntos de silla, no mínimos locales |

**El ruido estocástico actúa como regularización implícita.** El SGD por mini-lotes añade ruido que impide asentarse en mínimos agudos. Los mínimos agudos sobreajustan; los mínimos planos generalizan. El ruido sesga la optimización hacia regiones planas del paisaje de pérdida.

### Métodos de segundo orden en la práctica

El método de Newton puro es poco práctico para modelos grandes. Varias aproximaciones hacen que la información de segundo orden sea utilizable.

**L-BFGS (BFGS de memoria limitada):** Aproxima la inversa de la hessiana usando las últimas $m$ diferencias de gradientes. Requiere $O(mn)$ de memoria en lugar de $O(n^2)$. Funciona bien para problemas con hasta ~10.000 parámetros. Se usa en ML clásico (regresión logística, CRFs), pero no en deep learning.

**Gradiente natural:** Usa la matriz de información de Fisher (hessiana esperada de la log-verosimilitud) en lugar de la hessiana estándar. Esto tiene en cuenta la geometría de las distribuciones de probabilidad. K-FAC (Kronecker-Factored Approximate Curvature) aproxima la matriz de Fisher como un producto de Kronecker, haciéndolo práctico para redes neuronales.

**Optimización sin hessiana (Hessian-free):** Usa gradiente conjugado para resolver $Hx = g$ sin formar nunca $H$. Solo requiere productos hessiana-vector, que pueden calcularse en tiempo $O(n)$ mediante diferenciación automática.

**Aproximaciones diagonales:** El segundo momento de Adam es una aproximación diagonal de la diagonal de la hessiana. AdaHessian lo extiende usando elementos diagonales reales de la hessiana mediante el estimador de Hutchinson.

| Método | Memoria | Coste por paso | Cuándo usarlo |
|--------|--------|--------------|-------------|
| Descenso de gradiente | $O(n)$ | $O(n)$ | Línea base, modelos grandes |
| Método de Newton | $O(n^2)$ | $O(n^3)$ | Problemas convexos pequeños |
| L-BFGS | $O(mn)$ | $O(mn)$ | Problemas convexos medianos |
| Adam | $O(n)$ | $O(n)$ | Predeterminado en deep learning |
| K-FAC | $O(n)$ | $O(n)$ por capa | Investigación, entrenamiento con lotes grandes |

```figure
convex-vs-nonconvex
```

## Constrúyelo

### Paso 1: Comprobador de convexidad

Construye una función que compruebe la convexidad empíicamente muestreando puntos y verificando la definición.

```python
import random
import math

def check_convexity(f, dim, bounds=(-5, 5), samples=1000):
    violations = 0
    for _ in range(samples):
        x = [random.uniform(*bounds) for _ in range(dim)]
        y = [random.uniform(*bounds) for _ in range(dim)]
        t = random.uniform(0, 1)
        mid = [t * xi + (1 - t) * yi for xi, yi in zip(x, y)]
        lhs = f(mid)
        rhs = t * f(x) + (1 - t) * f(y)
        if lhs > rhs + 1e-10:
            violations += 1
    return violations == 0, violations
```

### Paso 2: Método de Newton en 2D

Implementa el método de Newton usando una hessiana explícita. Compara la velocidad de convergencia contra el descenso de gradiente.

```python
def newtons_method(f, grad_f, hessian_f, x0, steps=50, tol=1e-12):
    x = list(x0)
    history = [x[:]]
    for _ in range(steps):
        g = grad_f(x)
        H = hessian_f(x)
        det = H[0][0] * H[1][1] - H[0][1] * H[1][0]
        if abs(det) < 1e-15:
            break
        H_inv = [
            [H[1][1] / det, -H[0][1] / det],
            [-H[1][0] / det, H[0][0] / det],
        ]
        dx = [
            H_inv[0][0] * g[0] + H_inv[0][1] * g[1],
            H_inv[1][0] * g[0] + H_inv[1][1] * g[1],
        ]
        x = [x[0] - dx[0], x[1] - dx[1]]
        history.append(x[:])
        if sum(gi ** 2 for gi in g) < tol:
            break
    return history
```

### Paso 3: Solucionador por multiplicadores de Lagrange

Resuelve optimización con restricciones usando descenso de gradiente sobre la lagrangiana.

```python
def lagrange_solve(f_grad, g_val, g_grad, x0, lr=0.01,
                   lr_lambda=0.01, steps=5000):
    x = list(x0)
    lam = 0.0
    history = []
    for _ in range(steps):
        fg = f_grad(x)
        gv = g_val(x)
        gg = g_grad(x)
        x = [
            xi - lr * (fgi + lam * ggi)
            for xi, fgi, ggi in zip(x, fg, gg)
        ]
        lam = lam + lr_lambda * gv
        history.append((x[:], lam, gv))
    return history
```

### Paso 4: Comparar primer orden frente a segundo orden

Ejecuta el descenso de gradiente y el método de Newton sobre la misma función cuadrática. Cuenta los pasos hasta la convergencia.

```python
def quadratic(x):
    return 5 * x[0] ** 2 + x[1] ** 2

def quadratic_grad(x):
    return [10 * x[0], 2 * x[1]]

def quadratic_hessian(x):
    return [[10, 0], [0, 2]]
```

El método de Newton convergerá en 1 paso (es exacto para cuadráticas). El descenso de gradiente tardará cientos de pasos porque los valores propios de la hessiana difieren en un factor de 5, creando un valle alargado.

## Úsalo

El análisis de convexidad se aplica directamente al elegir modelos y solucionadores de ML.

Para problemas convexos (regresión logística, SVMs, LASSO):
- Usa solucionadores dedicados (liblinear, CVXPY, scipy.optimize.minimize con method='L-BFGS-B')
- Espera una solución global única
- Los métodos de segundo orden son prácticos y rápidos

Para problemas no convexos (redes neuronales):
- Usa métodos de primer orden (SGD, Adam)
- Acepta que la solución depende de la inicialización y del azar
- Usa la sobreparametrización, el ruido y los calendarios de tasa de aprendizaje como regularización implícita
- No pierdas tiempo buscando el mínimo global. Un buen mínimo local es suficiente.

```python
from scipy.optimize import minimize

result = minimize(
    fun=lambda w: sum((y - X @ w) ** 2) + 0.1 * sum(w ** 2),
    x0=np.zeros(d),
    method='L-BFGS-B',
    jac=lambda w: -2 * X.T @ (y - X @ w) + 0.2 * w,
)
```

Para las SVMs, la formulación dual te permite usar el truco del kernel:

```python
from sklearn.svm import SVC

svm = SVC(kernel='rbf', C=1.0)
svm.fit(X_train, y_train)
print(f"Support vectors: {svm.n_support_}")
```

## Ejercicios

1. **Galería de convexidad.** Comprueba la convexidad de estas funciones con el comprobador: $f(x) = x^4$, $f(x) = \sin(x)$, $f(x,y) = x^2 + y^2$, $f(x,y) = xy$, $f(x) = \max(x, 0)$. Explica por qué tiene sentido cada resultado.

2. **Carrera entre Newton y el descenso de gradiente.** Ejecuta ambos métodos sobre $f(x,y) = 50x^2 + y^2$ desde el punto inicial $(10, 10)$. ¿Cuántos pasos necesita cada uno para alcanzar pérdida < 1e-10? ¿Qué le ocurre al descenso de gradiente cuando el número de condición (cociente entre el mayor y el menor valor propio de la hessiana) aumenta?

3. **Geometría de los multiplicadores de Lagrange.** Minimiza $f(x,y) = (x-3)^2 + (y-3)^2$ sujeto a $x + 2y = 4$. Verifica la solución comprobando que el gradiente de $f$ es paralelo al gradiente de $g$ en la solución.

4. **Restricción de regularización.** Implementa la optimización con restricción L1: minimizar $(x-3)^2 + (y-2)^2$ sujeto a $\lvert x \rvert + \lvert y \rvert \le 1$. Muestra que la solución tiene una coordenada igual a cero (dispersión debida a la restricción del rombo).

5. **Análisis de los valores propios de la hessiana.** Calcula la hessiana de la función de Rosenbrock en (1,1) y en (-1,1). Calcula los valores propios en ambos puntos. ¿Qué te dicen los valores propios sobre la curvatura en el mínimo frente a lejos de él?

### Pistas

**Ejercicio 1.** Predice cada resultado antes de ejecutar `check_convexity`: en una dimensión, mira el signo de $f''(x)$; en dos dimensiones, mira los valores propios de la hessiana. Para $f(x,y) = xy$, la hessiana tiene valores propios 1 y -1, así que el comprobador debe informar de que no es convexa.

**Ejercicio 2.** Llama a `optimize_gd` y `newtons_method` con el gradiente y la hessiana de $f$. El método de Newton resuelve una cuadrática en un paso. Para el descenso de gradiente, la tasa de aprendizaje debe ser menor que $2/100$ debido al término $50x^2$, así que la dirección $y$ se mueve despacio. Repite con $100x^2$ y cuenta los pasos de nuevo.

**Ejercicio 3.** Usa `lagrange_solve` con $g(x,y) = x + 2y - 4$. En la respuesta, comprueba que $x + 2y = 4$ y que $\nabla f = (2(x-3), 2(y-3))$ es un múltiplo de $\nabla g = (1, 2)$.

**Ejercicio 4.** El mínimo sin restricciones (3, 2) está fuera del rombo, así que la respuesta está en su frontera. Usa descenso de gradiente proyectado: da un paso de gradiente y luego proyecta de vuelta sobre $\lvert x \rvert + \lvert y \rvert \le 1$. Comprueba que el resultado satisface la restricción con igualdad y compáralo con `demo_regularization_geometry`.

**Ejercicio 5.** Llama a `rosenbrock_hessian` en cada punto y pasa el resultado a `hessian_eigenvalues_2d`. En (1, 1), ambos valores propios son positivos y su cociente es muy grande, así que el valle es estrecho en una dirección y plano en la otra. Compara ese cociente con el cociente en (-1, 1).

## Términos clave

| Término | Qué significa |
|------|---------------|
| Conjunto convexo | Un conjunto donde el segmento entre dos puntos cualesquiera del conjunto permanece dentro del conjunto |
| Función convexa | Una función donde la recta entre dos puntos cualesquiera de su gráfica queda por encima o sobre la gráfica. Equivalentemente, la hessiana es semidefinida positiva en todas partes |
| Mínimo local | Un punto más bajo que todos los puntos cercanos. Para funciones convexas, todo mínimo local es el mínimo global |
| Mínimo global | El punto más bajo de una función en todo su dominio |
| Matriz hessiana | La matriz de todas las derivadas parciales segundas. Codifica información de curvatura |
| Semidefinida positiva | Una matriz cuyos valores propios son todos no negativos. El análogo multidimensional de "segunda derivada >= 0" |
| Número de condición | Cociente entre el mayor y el menor valor propio de la hessiana. Un número de condición alto significa valles alargados y descenso de gradiente lento |
| Método de Newton | Optimizador de segundo orden que usa la inversa de la hessiana para determinar la dirección y el tamaño del paso. Convergencia cuadrática cerca del mínimo |
| Multiplicador de Lagrange | Variable que se introduce para convertir un problema de optimización con restricciones en uno sin restricciones |
| Condiciones KKT | Condiciones necesarias de optimalidad con restricciones de desigualdad. Generalizan los multiplicadores de Lagrange |
| Holgura complementaria | En la solución, o una restricción está activa o su multiplicador es cero. Nunca ambos distintos de cero |
| Dualidad | Todo problema con restricciones tiene un problema dual asociado. Para problemas convexos, ambos tienen el mismo valor óptimo |
| Dualidad fuerte | Los valores óptimos primal y dual son iguales. Se cumple para problemas convexos que satisfacen la condición de Slater |
| L-BFGS | Método aproximado de segundo orden que almacena las últimas $m$ diferencias de gradientes en lugar de la hessiana completa |
| Punto de silla | Un punto donde el gradiente es cero pero que es un mínimo en algunas direcciones y un máximo en otras |
| Sobreparametrización | Usar más parámetros que ejemplos de entrenamiento. Suaviza el paisaje de pérdida y reduce los mínimos locales malos |

## Lecturas adicionales

- [Boyd & Vandenberghe: Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/) - el libro de texto de referencia, disponible gratis en línea
- [Bottou, Curtis, Nocedal: Optimization Methods for Large-Scale Machine Learning (2018)](https://arxiv.org/abs/1606.04838) - conecta la teoría de la optimización convexa con la práctica del deep learning
- [Choromanska et al.: The Loss Surfaces of Multilayer Networks (2015)](https://arxiv.org/abs/1412.0233) - por qué los paisajes no convexos de las redes neuronales no son tan malos como parecen
- [Nocedal & Wright: Numerical Optimization](https://link.springer.com/book/10.1007/978-0-387-40065-5) - referencia completa del método de Newton, L-BFGS y la optimización con restricciones