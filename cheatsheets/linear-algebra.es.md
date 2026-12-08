---
id: linear-algebra
title: Linear Algebra for ML
code: LA
subtitle: Vectors, transforms, eigenvalues, SVD and Ax = b solvers. From-scratch Python and NumPy from the lessons.
hue: 230
sources: phases/01-math-foundations/01-linear-algebra-intuition, phases/01-math-foundations/02-vectors-matrices-operations, phases/01-math-foundations/03-matrix-transformations, phases/01-math-foundations/11-singular-value-decomposition, phases/01-math-foundations/17-linear-systems
source_hash: d0fc32de779910f0
---

## SVD: rota, escala, rota
type: architecture
from: phases/01-math-foundations/11-singular-value-decomposition/docs/en.md

```arch
node | x | 1,1 | Input space | n-dim
node | vt | 2,1 | V^T | rotate
node | sig | 3,1 | Sigma | scale by sigma_i
node | u | 4,1 | U | rotate
node | ata | 2,2 | A^T A | eigenvectors are V
node | aat | 3,2 | A A^T | eigenvectors are U
node | y | 4,2 | Output space | m-dim
edge | x | vt |
edge | vt | sig |
edge | sig | u |
edge | u | y |
edge | ata | vt | V
edge | aat | u | U
```

## Eliminación gaussiana con pivoteo parcial
type: flow
from: phases/01-math-foundations/17-linear-systems/docs/en.md, phases/01-math-foundations/17-linear-systems/code/linear_systems.py

1. **Pivote**: en la columna k, busca la entrada más grande en o bajo la fila k.
2. **Cambio**: intercambia esa fila con la fila k. Un pivote pequeño amplifica los errores de redondeo.
3. **Comprobación**: un pivote bajo `1e-12` lanza `ValueError`.
4. **Eliminar**: para cada fila i bajo k, calcula m = A[i][k] / A[k][k]. Resta m veces la fila k.
5. **Sustitución hacia atrás**: resuelve la última ecuación primero y luego sube.
6. **Reuso**: L guarda los multiplicadores. U es la matriz eliminada. PA = LU.

## Tareas en NumPy
type: task-table
from: phases/01-math-foundations/01-linear-algebra-intuition/docs/en.md, phases/01-math-foundations/02-vectors-matrices-operations/docs/en.md, phases/01-math-foundations/03-matrix-transformations/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/17-linear-systems/docs/en.md

| Tarea | Código |
|---|---|
| Producto punto y norma | `np.dot(a, b)`, `np.linalg.norm(a)` |
| Multiplicación de matrices | `A @ B` |
| Multiplicación elemento a elemento | `A * B` |
| Rango | `np.linalg.matrix_rank(A)` |
| Valores y vectores propios | `np.linalg.eig(A)` |
| SVD delgada | `np.linalg.svd(A, full_matrices=False)` |
| Mínimos cuadrados | `np.linalg.lstsq(A, b, rcond=None)[0]` |
| QR, comprobar Q | `np.allclose(Q @ Q.T, np.eye(3))` |

## Trunca, comprime e invierte con SVD
type: annotated-code
lang: python
from: phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/code/svd.py

```python
U, S, Vt = np.linalg.svd(A, full_matrices=False)  # S sorted in decreasing order
A_k = U[:, :k] @ np.diag(S[:k]) @ Vt[:k, :]  # best rank-k approximation
compressed_size = k * (rows + cols + 1)  # storage for rank k
A_pinv = Vt.T @ np.diag(1.0 / S) @ U.T  # pseudoinverse, nonzero S only
x_svd = A_pinv @ b  # least-squares solution
x_pinv = np.linalg.pinv(A) @ b  # same result from NumPy
U, S, V = svd_from_scratch(A)  # power iteration and deflation
A_pinv = pseudoinverse_via_svd(A, tol=1e-10)  # 1/s only for s above tol
```

## Resuelve Ax = b desde cero
type: annotated-code
lang: python
from: phases/01-math-foundations/17-linear-systems/docs/en.md, phases/01-math-foundations/17-linear-systems/code/linear_systems.py

```python
x = gaussian_elimination(A, b)  # partial pivoting, O(n^3)
P, L, U = lu_decompose(A)  # PA = LU, pay O(n^3) one time
x = lu_solve(P, L, U, b)  # O(n^2) for each new b
L = cholesky(A)  # A = L L^T, symmetric positive definite only
x = cholesky_solve(L, b)  # forward, then back substitution
w_ols = least_squares_normal(X, y)  # solves A^T A x = A^T b
w_ridge = ridge_regression(X, y, lam=1.0)  # adds lam * np.eye(n)
x, iters = conjugate_gradient(A, b)  # SPD, at most n iterations
kappa = condition_number(A)  # S[0] / S[-1], inf if singular
```

## Matrices de transformación
type: command-table
from: phases/01-math-foundations/03-matrix-transformations/docs/en.md, phases/01-math-foundations/03-matrix-transformations/code/transformations.py

| Comando | Qué hace |
|---|---|
| `rotation_2d(theta)` | [[c, -s], [s, c]]. Mantiene distancias. det 1 |
| `scaling_2d(sx, sy)` | [[sx, 0], [0, sy]]. det es sx * sy |
| `shearing_2d(kx, ky)` | [[1, kx], [ky, 1]]. Rectángulos se vuelven paralelogramos |
| `reflection_y()` | [[-1, 0], [0, 1]]. Invierte la orientación. det -1 |
| `reflection_x()` | [[1, 0], [0, -1]]. det -1 |
| `mat_mul(S, R)` | Rota primero y luego escala. El orden importa |
| `eigenvalues_2x2(matrix)` | Raíces de la ecuación característica. Complejos si discriminante < 0 |
| `eigenvector_2x2(matrix, eigenvalue)` | Vector propio unitario para un valor propio |

## Fórmulas clave
type: concepts
from: phases/01-math-foundations/01-linear-algebra-intuition/docs/en.md, phases/01-math-foundations/02-vectors-matrices-operations/docs/en.md, phases/01-math-foundations/03-matrix-transformations/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/17-linear-systems/docs/en.md

- **Shapes**: (m x n) @ (n x p) = (m x p). Las dimensiones internas deben coincidir.
- **Coseno**: $\cos\theta = \frac{a \cdot b}{\lvert a\rvert \lvert b\rvert}$. 1 es la misma dirección, 0 es ortogonal.
- **Proyección**: $\text{proj}_b a = \frac{a \cdot b}{b \cdot b} b$. El residual es perpendicular a $b$.
- **Eigen**: $Av = \lambda v$. Los valores propios son raíces de $\det(A - \lambda I) = 0$.
- **Valores propios 2x2**: $\lambda^2 - (a+d)\lambda + (ad - bc) = 0$.
- **SVD**: $A = U \Sigma V^T$ y $A v_i = \sigma_i u_i$. El rango es el conteo de $\sigma_i$ no nulos.
- **Ecuaciones normales**: $A^T A x = A^T b$. Ridge añade $\lambda I$ a $A^T A$.
- **Número de condición**: $\kappa = \sigma_{\max} / \sigma_{\min}$.

## Elige un solver
type: command-table
from: phases/01-math-foundations/17-linear-systems/docs/en.md

| Comando | Qué hace |
|---|---|
| Eliminación gaussiana | A cuadrada, no singular. O(n^3). Una resolución |
| Descomposición LU | Muchas resoluciones con el mismo A. O(n^2) por resolución |
| Descomposición QR | Mínimos cuadrados con m >= n. Numéricamente estable |
| Cholesky | A simétrica definida positiva. El doble de rápida que LU |
| Ecuaciones normales | Sobredeterminado, n pequeño. Regresión lineal |
| SVD / pseudoinversa | A de rango deficiente. Solución de norma mínima |
| Gradiente conjugado | A grande dispersa SPD. Iterativo |

## Números y valores por defecto
type: defaults
from: phases/01-math-foundations/01-linear-algebra-intuition/docs/en.md, phases/01-math-foundations/01-linear-algebra-intuition/code/vectors.py, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/code/svd.py, phases/01-math-foundations/17-linear-systems/docs/en.md, phases/01-math-foundations/17-linear-systems/code/linear_systems.py

| Ajuste | Defecto | Nota |
|---|---|---|
| Test de cero en `rank()` | 1e-10 | entradas menores cuentan como cero |
| Test de pivote en la eliminación | 1e-12 | un pivote menor lanza ValueError |
| `num_iters` de `power_iteration` | 200 | para antes a `tol=1e-10` |
| `tol` de `conjugate_gradient` | 1e-10 | `max_iter` por defecto es n |
| Número de condición seguro | < 100 | la solución es precisa |
| Sin sentido para float64 | 10^{16} | la matriz es efectivamente singular |
| Imagen a rango k=50 | 14.6% | de los valores 800 x 600 |
| Rango LoRA | 16 | 131K parámetros, no 16M |

## Solución de problemas
type: troubleshooting
from: phases/01-math-foundations/01-linear-algebra-intuition/docs/en.md, phases/01-math-foundations/02-vectors-matrices-operations/docs/en.md, phases/01-math-foundations/03-matrix-transformations/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/17-linear-systems/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Error de shape mismatch | Las dimensiones internas difieren | Escribe cada shape antes de multiplicar |
| `inverse_2x2` lanza ValueError | Determinante 0 | Usa la pseudoinversa |
| "Matrix is not positive definite" | A no es SPD | Añade lambda I, o usa LU |
| Los pesos oscilan ante cambios pequeños de input | Features colineales, rango deficiente | Descarta features o añade regularización |
| La respuesta pierde dígitos | kappa cerca de 10^k pierde k dígitos | Regulariza, o usa QR o SVD |
| `np.linalg.eig(A.T @ A)` es impreciso | Eleva el número de condición al cuadrado | Usa `np.linalg.svd(A)` |
| La composición da el punto equivocado | B @ A aplica A primero | Multiplica en orden inverso de aplicación |
| Los puntos de Gram-Schmidt no son exactamente 0 | Punto flotante | Compara con una tolerancia como 1e-9 |

## Preguntas
type: qa
from: phases/01-math-foundations/03-matrix-transformations/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/17-linear-systems/docs/en.md

- **¿Por qué factorizar con LU?** El coste O(n^3) se paga una vez. Cada b nuevo cuesta O(n^2).
- **¿Cuándo funciona Cholesky?** A es simétrica definida positiva. $X^T X + \lambda I$ es SPD para $\lambda > 0$.
- **¿Qué te dice el determinante?** La escala de área. 0 aplasta una dimensión. -1 invierte la orientación.
- **¿Por qué la SVD truncada es la mejor de rango k?** Eckart-Young. El error espectral es $\sigma_{k+1}$.
- **¿Qué dicen los valores propios de la estabilidad?** Magnitud sobre 1 explota. Bajo 1 se desvanece.

## Consejos
type: tips
from: phases/01-math-foundations/01-linear-algebra-intuition/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/17-linear-systems/docs/en.md

- PCA es SVD sobre datos centrados. Las componentes son los vectores singulares a la derecha V.
- Varianza explicada por componente es sigma_i^2 / (n-1).
- Busca un hueco claro en los valores singulares. Guarda los de encima para quitar ruido.
- Ridge mejora el número de condición a $(\sigma_{\max} + \lambda) / (\sigma_{\min} + \lambda)$.
- La pseudoinversa da la solución de menor norma cuando hay muchas soluciones.
- La init ortogonal usa QR para hacer columnas de pesos ortonormales.
