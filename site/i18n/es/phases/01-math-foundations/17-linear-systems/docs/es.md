# Sistemas lineales

> Resolver $Ax = b$ es el problema más antiguo de las matemáticas y todavía hace funcionar tu red neuronal.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lecciones 01 (Intuición de Álgebra Lineal), 02 (Vectores y Matrices), 03 (Transformaciones de Matrices)
**Time:** ~120 minutos

## Objetivos de aprendizaje

- Resolver $Ax = b$ mediante eliminación gaussiana con pivoteo parcial y sustitución hacia atrás
- Factorizar matrices con las descomposiciones LU, QR y Cholesky, y explicar cuándo es apropiada cada una
- Deducir las ecuaciones normales para mínimos cuadrados y conectarlas con la regresión lineal y la regresión ridge
- Diagnosticar sistemas mal condicionados usando el número de condición y aplicar regularización para estabilizarlos

## El problema

Cada vez que entrenas una regresión lineal, resuelves un sistema lineal. Cada vez que calculas un ajuste por mínimos cuadrados, resuelves un sistema lineal. Cada vez que una capa de una red neuronal calcula `y = Wx + b`, está evaluando un lado de un sistema lineal. Cuando añades regularización, modificas el sistema. Cuando usas procesos gaussianos, factorizas una matriz. Cuando inviertes una matriz de covarianza para la distancia de Mahalanobis, resuelves un sistema lineal.

La ecuación $Ax = b$ aparece por todas partes. $A$ es una matriz de coeficientes conocidos. $b$ es un vector de salidas conocidas. $x$ es el vector de incógnitas que quieres hallar. En la regresión lineal, $A$ es tu matriz de datos, $b$ es tu vector de objetivos y $x$ es el vector de pesos. Todo el modelo se reduce a: hallar $x$ tal que $Ax$ esté lo más cerca posible de $b$.

Esta lección construye desde cero todos los métodos principales para resolver esa ecuación. Entenderás por qué algunos métodos son rápidos y otros estables, por qué algunos funcionan solo para sistemas cuadrados y otros manejan los sobredeterminados, y por qué el número de condición de tu matriz determina si tu respuesta significa algo en absoluto.

## El concepto

### Qué significa Ax = b geométricamente

Un sistema de ecuaciones lineales tiene una interpretación geométrica. Cada ecuación define un hiperplano. La solución es el punto (o conjunto de puntos) donde todos los hiperplanos se intersecan.

```
2x + y = 5          Two lines in 2D.
x - y  = 1          They intersect at x=2, y=1.
```

```mermaid
graph LR
    A["2x + y = 5"] --- S["Solution: (2, 1)"]
    B["x - y = 1"] --- S
```

Pueden ocurrir tres cosas:

```mermaid
graph TD
    subgraph "One Solution"
        A1["Lines intersect at a single point"]
    end
    subgraph "No Solution"
        A2["Lines are parallel — no intersection"]
    end
    subgraph "Infinite Solutions"
        A3["Lines are identical — every point is a solution"]
    end
```

En forma matricial, "una solución" significa que $A$ es invertible. "Sin solución" significa que el sistema es inconsistente. "Infinitas soluciones" significa que $A$ tiene un espacio nulo. La mayoría de los problemas de ML caen en la categoría de "sin solución exacta" porque tienes más ecuaciones (puntos de datos) que incógnitas (parámetros). Ahí es donde entran los mínimos cuadrados.

### Interpretación por columnas frente a interpretación por filas

Hay dos maneras de leer $Ax = b$.

**Interpretación por filas.** Cada fila de $A$ define una ecuación. Cada ecuación es un hiperplano. La solución es donde todas se intersecan.

**Interpretación por columnas.** Cada columna de $A$ es un vector. La pregunta se convierte en: ¿qué combinación lineal de las columnas de $A$ produce $b$?

```
A = | 2  1 |    b = | 5 |
    | 1 -1 |        | 1 |

Row picture: solve 2x + y = 5 and x - y = 1 simultaneously.

Column picture: find x1, x2 such that:
  x1 * [2, 1] + x2 * [1, -1] = [5, 1]
  2 * [2, 1] + 1 * [1, -1] = [4+1, 2-1] = [5, 1]   check.
```

La interpretación por columnas es más fundamental. Si $b$ está en el espacio de columnas de $A$, el sistema tiene solución. Si $b$ no está, hallas el punto más cercano en el espacio de columnas. Ese punto más cercano es la solución por mínimos cuadrados.

### Eliminación gaussiana

La eliminación gaussiana transforma $Ax = b$ en un sistema triangular superior $Ux = c$ que resuelves por sustitución hacia atrás. Es el método más directo.

El algoritmo:

```
1. For each column k (the pivot column):
   a. Find the largest entry in column k at or below row k (partial pivoting).
   b. Swap that row with row k.
   c. For each row i below k:
      - Compute multiplier m = A[i][k] / A[k][k]
      - Subtract m times row k from row i.
2. Back substitute: solve from the last equation upward.
```

Ejemplo:

```
Original:
| 2  1  1 | 8 |       R2 = R2 - (2)R1     | 2  1   1 |  8 |
| 4  3  3 |20 |  -->  R3 = R3 - (1)R1 --> | 0  1   1 |  4 |
| 2  3  1 |12 |                            | 0  2   0 |  4 |

                       R3 = R3 - (2)R2     | 2  1   1 |  8 |
                                       --> | 0  1   1 |  4 |
                                           | 0  0  -2 | -4 |

Back substitute:
  -2 * x3 = -4    -->  x3 = 2
  x2 + 2  = 4     -->  x2 = 2
  2*x1 + 2 + 2 = 8 --> x1 = 2
```

La eliminación gaussiana cuesta $O(n^3)$ operaciones. Para un sistema $1000 \times 1000$, eso son alrededor de mil millones de operaciones en punto flotante. Rápido, pero puedes hacerlo mejor si necesitas resolver múltiples sistemas con la misma $A$.

### Pivoteo parcial: por qué importa

Sin pivoteo, la eliminación gaussiana puede fallar o producir basura. Si un elemento pivote es cero, divides por cero. Si es pequeño, amplificas los errores de redondeo.

```
Bad pivot:                       With partial pivoting:
| 0.001  1 | 1.001 |            Swap rows first:
| 1      1 | 2     |            | 1      1 | 2     |
                                 | 0.001  1 | 1.001 |
m = 1/0.001 = 1000              m = 0.001/1 = 0.001
R2 = R2 - 1000*R1               R2 = R2 - 0.001*R1
| 0.001  1     | 1.001   |      | 1      1     | 2     |
| 0     -999   | -999.0  |      | 0      0.999 | 0.999 |

x2 = 1.000 (correct)            x2 = 1.000 (correct)
x1 = (1.001 - 1)/0.001          x1 = (2 - 1)/1 = 1.000 (correct)
   = 0.001/0.001 = 1.000        Stable because the multiplier is small.
```

En aritmética de punto flotante con precisión limitada, la versión sin pivoteo puede perder dígitos significativos. El pivoteo parcial siempre selecciona el pivote disponible más grande para minimizar la amplificación del error.

### Descomposición LU

La descomposición LU factoriza $A$ en una matriz triangular inferior $L$ y una matriz triangular superior $U$: $A = LU$. La matriz $L$ almacena los multiplicadores de la eliminación gaussiana. La matriz $U$ es el resultado de la eliminación.

```
A = L @ U

| 2  1  1 |   | 1  0  0 |   | 2  1   1 |
| 4  3  3 | = | 2  1  0 | @ | 0  1   1 |
| 2  3  1 |   | 1  2  1 |   | 0  0  -2 |
```

¿Por qué factorizar en lugar de solo eliminar? Porque una vez que tienes $L$ y $U$, resolver $Ax = b$ para cualquier nueva $b$ cuesta solo $O(n^2)$:

```math
\begin{aligned}
Ax &= b \\
LUx &= b \\
&\text{Let } y = Ux\text{:} \\
Ly &= b \quad \text{(forward substitution, } O(n^2)\text{)} \\
Ux &= y \quad \text{(back substitution, } O(n^2)\text{)}
\end{aligned}
```

El costo $O(n^3)$ se paga una vez durante la factorización. Cada resolución posterior es $O(n^2)$. Si necesitas resolver 1000 sistemas con la misma $A$ pero con diferentes vectores $b$, LU ahorra un factor de 1000/3 en trabajo total.

Con pivoteo parcial, obtienes $PA = LU$ donde $P$ es una matriz de permutación que registra los intercambios de filas.

### Descomposición QR

La descomposición QR factoriza $A$ en una matriz ortogonal $Q$ y una matriz triangular superior $R$: $A = QR$.

Una matriz ortogonal tiene la propiedad $Q^T Q = I$. Sus columnas son vectores ortonormales. Multiplicar por $Q$ preserva longitudes y ángulos.

```
A = Q @ R

Q has orthonormal columns: Q^T Q = I
R is upper triangular

To solve Ax = b:
  QRx = b
  Rx = Q^T b    (just multiply by Q^T, no inversion needed)
  Back substitute to get x.
```

QR es numéricamente más estable que LU para resolver problemas de mínimos cuadrados. El proceso de Gram-Schmidt construye $Q$ columna por columna:

```
Given columns a1, a2, ... of A:

q1 = a1 / ||a1||

q2 = a2 - (a2 . q1) * q1        (subtract projection onto q1)
q2 = q2 / ||q2||                (normalize)

q3 = a3 - (a3 . q1) * q1 - (a3 . q2) * q2
q3 = q3 / ||q3||

R[i][j] = qi . aj    for i <= j
```

Cada paso elimina la componente a lo largo de todos los vectores $q$ anteriores, dejando solo la nueva dirección ortogonal.

### Descomposición Cholesky

Cuando $A$ es simétrica ($A = A^T$) y definida positiva (todos los valores propios positivos), puedes factorizarla como $A = L L^T$ donde $L$ es triangular inferior. Esta es la descomposición de Cholesky.

```
A = L @ L^T

| 4  2 |   | 2  0 |   | 2  1 |
| 2  5 | = | 1  2 | @ | 0  2 |

L[i][i] = sqrt(A[i][i] - sum(L[i][k]^2 for k < i))
L[i][j] = (A[i][j] - sum(L[i][k]*L[j][k] for k < j)) / L[j][j]    for i > j
```

Cholesky es el doble de rápido que LU y requiere la mitad del almacenamiento. Solo funciona para matrices simétricas definidas positivas, pero estas aparecen constantemente:

- Las matrices de covarianza son simétricas semidefinidas positivas (definidas positivas con regularización).
- La matriz kernel en procesos gaussianos es simétrica definida positiva.
- El hessiano de una función convexa en un mínimo es simétrico definido positivo.
- $A^T A$ siempre es simétrica semidefinida positiva.

En los procesos gaussianos, factorizas la matriz kernel $K$ con Cholesky y luego resuelves $K \alpha = y$ para obtener la media predictiva. El factor de Cholesky también te da el logaritmo del determinante para la verosimilitud marginal: $\log \det(K) = 2 \sum \log(\mathop{\mathrm{diag}}(L))$.

### Mínimos cuadrados: cuando Ax = b no tiene solución exacta

Si $A$ es $m \times n$ con $m > n$ (más ecuaciones que incógnitas), el sistema está sobredeterminado. No existe solución exacta. En su lugar, minimizas el error cuadrático:

```
minimize ||Ax - b||^2

This is the sum of squared residuals:
  sum((A[i,:] @ x - b[i])^2 for i in range(m))
```

El minimizador satisface las ecuaciones normales:

```math
A^T A x = A^T b
```

Deducción: expande $\lVert Ax - b \rVert^2 = (Ax - b)^T (Ax - b) = x^T A^T A x - 2 x^T A^T b + b^T b$. Toma el gradiente con respecto a $x$ e iguala a cero: $2 A^T A x - 2 A^T b = 0$.

```
Original system (overdetermined, 4 equations, 2 unknowns):
| 1  1 |         | 3 |
| 1  2 | x     = | 5 |       No exact x satisfies all 4 equations.
| 1  3 |         | 6 |
| 1  4 |         | 8 |

Normal equations:
A^T A = | 4  10 |    A^T b = | 22 |
        | 10 30 |            | 63 |

Solve: x = [1.5, 1.7]

This is linear regression. x[0] is the intercept, x[1] is the slope.
```

### Ecuaciones normales = regresión lineal

La conexión es exacta. En la regresión lineal, tu matriz de datos $X$ tiene una fila por muestra y una columna por característica. Tu vector de objetivos $y$ tiene una entrada por muestra. El vector de pesos $w$ satisface:

```math
\begin{aligned}
X^T X w &= X^T y \\
w &= (X^T X)^{-1} X^T y
\end{aligned}
```

Esta es la solución en forma cerrada de la regresión lineal. Cada llamada a `sklearn.linear_model.LinearRegression.fit()` calcula esto (o un equivalente vía QR o SVD).

Añade un término de regularización $\lambda I$ a la matriz y obtienes la regresión ridge:

```math
\begin{aligned}
(X^T X + \lambda I) w &= X^T y \\
w &= (X^T X + \lambda I)^{-1} X^T y
\end{aligned}
```

La regularización mejora el condicionamiento de la matriz (más fácil de invertir con exactitud) y evita el sobreajuste encogiendo los pesos hacia cero. La matriz $X^T X + \lambda I$ siempre es simétrica definida positiva cuando $\lambda > 0$, así que puedes usar Cholesky para resolverla.

### Pseudoinversa (Moore-Penrose)

La pseudoinversa $A^+$ generaliza la inversión de matrices a matrices no cuadradas y singulares. Para cualquier matriz $A$:

```math
\begin{aligned}
x &= A^+ b \\[4pt]
\text{where } A^+ &= V \Sigma^+ U^T \quad \text{(computed via SVD)}
\end{aligned}
```

$\Sigma^+$ se forma tomando el recíproco de cada valor singular distinto de cero y transponiendo el resultado. Si $A = U \Sigma V^T$, entonces $A^+ = V \Sigma^+ U^T$.

```
A = U Sigma V^T        (SVD)

Sigma = | 5  0 |       Sigma+ = | 1/5  0  0 |
        | 0  2 |                | 0  1/2  0 |
        | 0  0 |

A+ = V Sigma+ U^T
```

La pseudoinversa da la solución por mínimos cuadrados de norma mínima. Si el sistema tiene:
- Una solución: $A^+ b$ la da.
- Sin solución: $A^+ b$ da la solución por mínimos cuadrados.
- Infinitas soluciones: $A^+ b$ da la que tiene la menor $\lVert x \rVert$.

Las funciones `np.linalg.lstsq` y `np.linalg.pinv` de NumPy usan internamente la SVD.

### Número de condición

El número de condición mide cuán sensible es la solución ante pequeños cambios en la entrada. Para una matriz $A$, el número de condición es:

```math
\kappa(A) = \lVert A \rVert \cdot \lVert A^{-1} \rVert = \frac{\sigma_{\max}}{\sigma_{\min}}
```

donde $\sigma_{\max}$ y $\sigma_{\min}$ son el mayor y el menor valor singular.

```
Well-conditioned (kappa ~ 1):        Ill-conditioned (kappa ~ 10^15):
Small change in b -->                Small change in b -->
small change in x                    huge change in x

| 2  0 |   kappa = 2/1 = 2          | 1   1          |   kappa ~ 10^15
| 0  1 |   safe to solve            | 1   1+10^(-15) |   solution is garbage
```

Reglas prácticas:
- $\kappa < 100$: seguro, la solución es precisa.
- $\kappa \approx 10^k$: pierdes alrededor de $k$ dígitos de precisión de tu aritmética de punto flotante.
- $\kappa \approx 10^{16}$ (para float64): la solución no tiene sentido. La matriz es efectivamente singular.

En ML, el mal condicionamiento ocurre cuando las características son casi colineales. La regularización (añadir $\lambda I$) mejora el número de condición de $\sigma_{\max} / \sigma_{\min}$ a $(\sigma_{\max} + \lambda) / (\sigma_{\min} + \lambda)$.

### Métodos iterativos: gradiente conjugado

Para sistemas dispersos muy grandes (millones de incógnitas), los métodos directos como LU o Cholesky son demasiado costosos. Los métodos iterativos aproximan la solución mejorando una estimación inicial a lo largo de muchas iteraciones.

El gradiente conjugado (CG) resuelve $Ax = b$ cuando $A$ es simétrica definida positiva. Encuentra la solución exacta en a lo sumo $n$ iteraciones (en aritmética exacta), pero normalmente converge mucho más rápido si los valores propios de $A$ están agrupados.

```
Algorithm sketch:
  x0 = initial guess (often zero)
  r0 = b - A x0           (residual)
  p0 = r0                 (search direction)

  For k = 0, 1, 2, ...:
    alpha = (rk . rk) / (pk . A pk)
    x_{k+1} = xk + alpha * pk
    r_{k+1} = rk - alpha * A pk
    beta = (r_{k+1} . r_{k+1}) / (rk . rk)
    p_{k+1} = r_{k+1} + beta * pk
    if ||r_{k+1}|| < tolerance: stop
```

CG se usa en:
- Optimización a gran escala (método Newton-CG)
- Resolver discretizaciones de EDP
- Métodos kernel donde la matriz kernel es demasiado grande para factorizar
- Precondicionamiento para otros solvers iterativos

La tasa de convergencia depende del número de condición. Los sistemas mejor condicionados convergen más rápido, lo cual es otra razón por la que la regularización ayuda.

### El panorama completo: qué método usar y cuándo

| Método | Requisitos | Costo | Caso de uso |
|--------|-------------|------|----------|
| Eliminación gaussiana | Cuadrado, $A$ no singular | $O(n^3)$ | Una única resolución de un sistema cuadrado |
| Descomposición LU | Cuadrado, $A$ no singular | Factorización $O(n^3)$ + resolución $O(n^2)$ | Múltiples resoluciones con la misma $A$ |
| Descomposición QR | Cualquier $A$ ($m \ge n$) | $O(mn^2)$ | Mínimos cuadrados, numéricamente estable |
| Cholesky | $A$ simétrica definida positiva | $O(n^3/3)$ | Matrices de covarianza, procesos gaussianos, regresión ridge |
| Ecuaciones normales | Sobredeterminado ($m > n$) | $O(mn^2 + n^3)$ | Regresión lineal ($n$ pequeño) |
| SVD / pseudoinversa | Cualquier $A$ | $O(mn^2)$ | Sistemas con deficiencia de rango, soluciones de norma mínima |
| Gradiente conjugado | Simétrica definida positiva, $A$ dispersa | $O(n \cdot k \cdot \text{nnz})$ | Sistemas dispersos grandes, $k$ = iteraciones |

### Conexión con ML

Todos los métodos de esta lección aparecen en ML en producción:

**Regresión lineal.** La solución en forma cerrada resuelve las ecuaciones normales $X^T X w = X^T y$. Esto se hace vía Cholesky (si $n$ es pequeña) o QR (si importa la estabilidad numérica) o SVD (si la matriz podría tener rango deficiente).

**Regresión ridge.** Añade $\lambda I$ a $X^T X$. El sistema regularizado $(X^T X + \lambda I) w = X^T y$ siempre se puede resolver vía Cholesky porque $X^T X + \lambda I$ es simétrica definida positiva para $\lambda > 0$.

**Procesos gaussianos.** La media predictiva requiere resolver $K \alpha = y$ donde $K$ es la matriz kernel. La factorización Cholesky de $K$ es el enfoque estándar. La log-verosimilitud marginal usa $\log \det(K) = 2 \sum \log(\mathop{\mathrm{diag}}(L))$.

**Inicialización de redes neuronales.** La inicialización ortogonal usa la descomposición QR para crear matrices de pesos cuyas columnas son ortonormales. Esto evita el colapso de la señal en redes profundas.

**Precondicionamiento.** Los optimizadores a gran escala usan Cholesky incompleto o LU incompleto como precondicionadores para los solvers de gradiente conjugado.

**Ingeniería de características.** El número de condición de $X^T X$ te dice si tus características son colineales. Si $\kappa$ es grande, elimina características o añade regularización.

```figure
linear-system-conditioning
```

## Constrúyelo

### Paso 1: Eliminación gaussiana con pivoteo parcial

```python
import numpy as np

def gaussian_elimination(A, b):
    n = len(b)
    Ab = np.hstack([A.astype(float), b.reshape(-1, 1).astype(float)])

    for k in range(n):
        max_row = k + np.argmax(np.abs(Ab[k:, k]))
        Ab[[k, max_row]] = Ab[[max_row, k]]

        if abs(Ab[k, k]) < 1e-12:
            raise ValueError(f"Matrix is singular or nearly singular at pivot {k}")

        for i in range(k + 1, n):
            m = Ab[i, k] / Ab[k, k]
            Ab[i, k:] -= m * Ab[k, k:]

    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (Ab[i, -1] - Ab[i, i+1:n] @ x[i+1:n]) / Ab[i, i]

    return x
```

### Paso 2: Descomposición LU

```python
def lu_decompose(A):
    n = A.shape[0]
    L = np.eye(n)
    U = A.astype(float).copy()
    P = np.eye(n)

    for k in range(n):
        max_row = k + np.argmax(np.abs(U[k:, k]))
        if max_row != k:
            U[[k, max_row]] = U[[max_row, k]]
            P[[k, max_row]] = P[[max_row, k]]
            if k > 0:
                L[[k, max_row], :k] = L[[max_row, k], :k]

        for i in range(k + 1, n):
            L[i, k] = U[i, k] / U[k, k]
            U[i, k:] -= L[i, k] * U[k, k:]

    return P, L, U

def lu_solve(P, L, U, b):
    n = len(b)
    Pb = P @ b.astype(float)

    y = np.zeros(n)
    for i in range(n):
        y[i] = Pb[i] - L[i, :i] @ y[:i]

    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (y[i] - U[i, i+1:] @ x[i+1:]) / U[i, i]

    return x
```

### Paso 3: Descomposición Cholesky

```python
def cholesky(A):
    n = A.shape[0]
    L = np.zeros_like(A, dtype=float)

    for i in range(n):
        for j in range(i + 1):
            s = A[i, j] - L[i, :j] @ L[j, :j]
            if i == j:
                if s <= 0:
                    raise ValueError("Matrix is not positive definite")
                L[i, j] = np.sqrt(s)
            else:
                L[i, j] = s / L[j, j]

    return L
```

### Paso 4: Mínimos cuadrados vía ecuaciones normales

```python
def least_squares_normal(A, b):
    AtA = A.T @ A
    Atb = A.T @ b
    return gaussian_elimination(AtA, Atb)

def ridge_regression(A, b, lam):
    n = A.shape[1]
    AtA = A.T @ A + lam * np.eye(n)
    Atb = A.T @ b
    L = cholesky(AtA)
    y = np.zeros(n)
    for i in range(n):
        y[i] = (Atb[i] - L[i, :i] @ y[:i]) / L[i, i]
    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (y[i] - L.T[i, i+1:] @ x[i+1:]) / L.T[i, i]
    return x
```

### Paso 5: Número de condición

```python
def condition_number(A):
    U, S, Vt = np.linalg.svd(A)
    return S[0] / S[-1]
```

## Úsalo

Juntando todas las piezas para la regresión lineal y la regresión ridge con datos reales:

```python
np.random.seed(42)
X_raw = np.random.randn(100, 3)
w_true = np.array([2.0, -1.0, 0.5])
y = X_raw @ w_true + np.random.randn(100) * 0.1

X = np.column_stack([np.ones(100), X_raw])

w_ols = least_squares_normal(X, y)
print(f"OLS weights (ours):    {w_ols}")

w_np = np.linalg.lstsq(X, y, rcond=None)[0]
print(f"OLS weights (numpy):   {w_np}")
print(f"Max difference: {np.max(np.abs(w_ols - w_np)):.2e}")

w_ridge = ridge_regression(X, y, lam=1.0)
print(f"Ridge weights (ours):  {w_ridge}")

from sklearn.linear_model import Ridge
ridge_sk = Ridge(alpha=1.0, fit_intercept=False)
ridge_sk.fit(X, y)
print(f"Ridge weights (sklearn): {ridge_sk.coef_}")
```

## Entrégalo

Esta lección produce:
- `code/linear_systems.py` que contiene implementaciones desde cero de la eliminación gaussiana, la descomposición LU, la descomposición Cholesky, los mínimos cuadrados y la regresión ridge
- `code/linear_systems.ts`, un port a TypeScript del mismo archivo. Se compara contra pequeños solvers de referencia escritos desde cero, porque TypeScript no tiene NumPy.
- Una demostración funcional de que las ecuaciones normales y el LinearRegression de sklearn producen los mismos pesos

## Ejercicios

1. Resuelve el sistema `[[1,2,3],[4,5,6],[7,8,10]] x = [6, 15, 27]` usando tu eliminación gaussiana, tu solver LU y `np.linalg.solve`. Verifica que los tres dan la misma respuesta dentro de la tolerancia de punto flotante.

2. Genera una matriz aleatoria X de 50x5 y un objetivo y = X @ w_true + noise. Resuelve para w usando ecuaciones normales, QR (vía `np.linalg.qr`), SVD (vía `np.linalg.svd`) y `np.linalg.lstsq`. Compara las cuatro soluciones. Mide el número de condición de $X^T X$ y explica cómo influye en el método en el que confías.

3. Crea una matriz casi singular haciendo que dos columnas sean casi idénticas (p. ej., column 2 = column 1 + 1e-10 * noise). Calcula su número de condición. Resuelve $Ax = b$ con y sin regularización (añade $0.01 I$). Compara las soluciones y los residuos. Explica por qué ayuda la regularización.

4. Implementa el algoritmo de gradiente conjugado para una matriz aleatoria simétrica definida positiva de 100x100. Cuenta cuántas iteraciones necesita para converger a una tolerancia de 1e-8. Compáralo con el máximo teórico de $n$ iteraciones.

5. Mide el tiempo de tu solver de Cholesky frente a tu solver LU y a `np.linalg.solve` en matrices simétricas definidas positivas de tamaño 10, 50, 200, 500. Grafica los resultados. Verifica que Cholesky es aproximadamente 2 veces más rápido que LU.

### Pistas

**Ejercicio 1.** Llama a `gaussian_elimination(A, b)`, luego a `lu_decompose(A)` seguido de `lu_solve(P, L, U, b)` y después `np.linalg.solve(A, b)`. Comprueba cada respuesta con `np.allclose(A @ x, b)` y compara las tres respuestas con `np.allclose`.

**Ejercicio 2.** Usa `least_squares_normal` para las ecuaciones normales y las tres funciones de NumPy para los demás métodos. Las cuatro respuestas deberían estar cerca de `w_true`. Compara `condition_number(X.T @ X)` con `condition_number(X)`: la primera es el cuadrado de la segunda, así que las ecuaciones normales pierden la mayor precisión.

**Ejercicio 3.** Espera un número de condición superior a $10^{9}$. Resuelve con `np.linalg.solve` y con `ridge_regression(A, b, 0.01)`, luego compara `np.linalg.norm(x)` y la norma del residuo para cada uno. Ambos residuos pueden ser pequeños, pero la solución sin regularización suele tener entradas muy grandes.

**Ejercicio 4.** Crea una matriz simétrica definida positiva con `B @ B.T + n * np.eye(n)`, de modo que todos los valores propios sean positivos. Añade un contador al bucle en tu copia de `conjugate_gradient`, luego comprueba que la norma del residuo final esté por debajo de 1e-8 y que el conteo sea como máximo 100.

**Ejercicio 5.** Usa las mismas matrices `B @ B.T + n * np.eye(n)` para los tres solvers y mide el tiempo de cada resolución con `time.perf_counter`, tomando la mejor de varias ejecuciones. Cholesky necesita aproximadamente la mitad de la aritmética que LU, así que la proporción se aprecia mejor en los tamaños grandes.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| Sistema lineal | "Despeja x" | Un conjunto de ecuaciones lineales $Ax = b$. Hallar $x$ significa encontrar la entrada que produce la salida $b$ bajo la transformación $A$. |
| Eliminación gaussiana | "Reducir por filas" | Hacer ceros sistemáticamente en las entradas por debajo de la diagonal usando operaciones de fila, produciendo un sistema triangular superior que se resuelve por sustitución hacia atrás. $O(n^3)$. |
| Pivoteo parcial | "Cambiar filas por estabilidad" | Antes de eliminar en la columna $k$, intercambia hacia la posición del pivote la fila con el mayor valor absoluto en esa columna. Evita dividir por números pequeños. |
| Descomposición LU | "Factorizar en triángulos" | Escribir $A = LU$ donde $L$ es triangular inferior (almacena los multiplicadores) y $U$ es triangular superior (la matriz eliminada). Amortiza el costo $O(n^3)$ entre múltiples resoluciones. |
| Descomposición QR | "Factorización ortogonal" | Escribir $A = QR$ donde $Q$ tiene columnas ortonormales y $R$ es triangular superior. Más estable que LU para mínimos cuadrados. |
| Descomposición Cholesky | "Raíz cuadrada de una matriz" | Para $A$ simétrica definida positiva, escribir $A = LL^T$. La mitad del costo de LU. Se usa para matrices de covarianza, matrices kernel y regresión ridge. |
| Mínimos cuadrados | "El mejor ajuste cuando lo exacto es imposible" | Minimizar la suma de los residuos al cuadrado $\lVert Ax - b \rVert^2$ cuando el sistema está sobredeterminado (más ecuaciones que incógnitas). |
| Ecuaciones normales | "El atajo del cálculo" | $A^T A x = A^T b$. Igualar a cero el gradiente de $\lVert Ax - b \rVert^2$. Esto ES la solución en forma cerrada de la regresión lineal. |
| Pseudoinversa | "Inversión para matrices no cuadradas" | $A^+ = V \Sigma^+ U^T$ vía SVD. Da la solución por mínimos cuadrados de norma mínima para cualquier matriz, cuadrada o rectangular, singular o no. |
| Número de condición | "Cuán confiable es esta respuesta" | $\kappa = \sigma_{\max} / \sigma_{\min}$. Mide la sensibilidad ante perturbaciones de la entrada. Se pierden alrededor de $\log_{10}(\kappa)$ dígitos de precisión. |
| Regresión ridge | "Mínimos cuadrados regularizados" | Resolver $(X^T X + \lambda I) w = X^T y$. Añadir $\lambda I$ mejora el condicionamiento y encoge los pesos hacia cero. Evita el sobreajuste. |
| Gradiente conjugado | "Ax=b iterativo para matrices grandes" | Un solver iterativo para sistemas simétricos definidos positivos. Converge en a lo sumo $n$ pasos. Práctico para sistemas dispersos grandes donde factorizar es demasiado costoso. |
| Sistema sobredeterminado | "Más datos que parámetros" | $m > n$ en un sistema $m\text{-by-}n$. No existe solución exacta. Los mínimos cuadrados encuentran la mejor aproximación. Este es todo problema de regresión. |
| Sustitución hacia atrás | "Resolver de abajo hacia arriba" | Dado un sistema triangular superior, resuelve primero la última ecuación y luego sustituye hacia atrás. $O(n^2)$. |
| Sustitución hacia adelante | "Resolver de arriba hacia abajo" | Dado un sistema triangular inferior, resuelve primero la primera ecuación y luego sustituye hacia adelante. $O(n^2)$. Se usa en el paso L de las resoluciones LU. |

## Lecturas adicionales

- [MIT 18.06: Álgebra Lineal](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/) (Gilbert Strang) -- el curso definitivo sobre sistemas lineales y factorizaciones de matrices
- [Numerical Linear Algebra](https://people.maths.ox.ac.uk/trefethen/text.html) (Trefethen & Bau) -- la referencia estándar para entender la estabilidad numérica, el condicionamiento y por qué fallan los algoritmos
- [Matrix Computations](https://www.press.jhu.edu/books/title/10678/matrix-computations) (Golub & Van Loan) -- la referencia enciclopédica de todo algoritmo de matrices
- [3Blue1Brown: Matrices inversas](https://www.3blue1brown.com/lessons/inverse-matrices) -- intuición visual de qué significa resolver $Ax = b$ geométricamente