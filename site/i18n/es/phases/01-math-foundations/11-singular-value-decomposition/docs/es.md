# Descomposición en Valores Singulares

> La SVD es la navaja suiza del álgebra lineal. Toda matriz tiene una. Todo científico de datos necesita una.

**Type:** Build
**Languages:** Python, Julia
**Prerequisites:** Fase 1, Lecciones 01 (Intuición de Álgebra Lineal), 02 (Operaciones con Vectores y Matrices), 03 (Transformaciones de Matrices)
**Time:** ~120 minutos

## Objetivos de Aprendizaje

- Implementar la SVD mediante iteración de potencia y explicar el significado geométrico de $U$, $\Sigma$ y $V^T$
- Aplicar la SVD truncada para compresión de imágenes y medir la tasa de compresión frente al error de reconstrucción
- Calcular la pseudoinversa de Moore-Penrose vía SVD para resolver sistemas sobredeterminados de mínimos cuadrados
- Relacionar la SVD con PCA, los sistemas de recomendación (factores latentes) y el Análisis Semántico Latente en PLN

## El Problema

Tienes una matriz de 1000x2000. Quizá sean valoraciones de usuarios sobre películas. Quizá sea una tabla de frecuencias documento-término. Quizá sean los valores de píxel de una imagen. Necesitas comprimirla, quitarle el ruido, encontrar estructura oculta en ella o resolver un sistema de mínimos cuadrados con ella. La descomposición en autovalores y autovectores solo funciona con matrices cuadradas. Incluso entonces, requiere que la matriz tenga un conjunto completo de autovectores linealmente independientes.

La SVD funciona con cualquier matriz. Cualquier forma. Cualquier rango. Sin condiciones. Descompone la matriz en tres factores que revelan la geometría de lo que la matriz hace al espacio. Es la factorización más general y más útil de todo el álgebra lineal.

## El Concepto

### Lo que hace SVD geométricamente

Toda matriz, independientemente de su forma, realiza tres operaciones en secuencia: rotar, escalar, rotar. La SVD hace explícita esta descomposición.

```math
\underset{\substack{m \times n \\ \text{(any)}}}{A} = \underset{\substack{m \times m \\ \text{(rotate)}}}{U} \cdot \underset{\substack{m \times n \\ \text{(scale)}}}{\Sigma} \cdot \underset{\substack{n \times n \\ \text{(rotate)}}}{V^T}
```

Dada cualquier matriz $A$, la SVD la factoriza en:
- $V^T$ rota los vectores en el espacio de entrada (de dimensión $n$)
- $\Sigma$ escala a lo largo de cada eje (estira o comprime)
- $U$ rota el resultado hacia el espacio de salida (de dimensión $m$)

```mermaid
graph LR
    A["Input space (n-dim)\nData cloud\n(arbitrary orientation)"] -->|"V^T\n(rotate)"| B["Scaled space\nAligned with axes\nthen scaled by Sigma"]
    B -->|"U\n(rotate)"| C["Output space (m-dim)\nRotated to output\norientation"]
```

Piénsalo así. Le entregas una matriz a SVD. Te dice: "Esta matriz toma una esfera de entradas, primero la rota con $V^T$, luego la estira hasta convertirla en un elipsoide con $\Sigma$, y después rota el elipsoide con $U$." Los valores singulares son las longitudes de los ejes del elipsoide.

### La descomposición completa

Para una matriz $A$ de forma $m \times n$:

```math
\begin{aligned}
& A = U \cdot \Sigma \cdot V^T \\[6pt]
& \text{where:} \\
& \quad U \text{ is } m \times m, \text{ orthogonal } (U^T U = I) \\
& \quad \Sigma \text{ is } m \times n, \text{ diagonal (singular values on the diagonal)} \\
& \quad V \text{ is } n \times n, \text{ orthogonal } (V^T V = I) \\[6pt]
& \text{The singular values } \sigma_1 \ge \sigma_2 \ge \cdots \ge \sigma_r > 0 \\
& \text{where } r = \mathop{\mathrm{rank}}(A)
\end{aligned}
```

Las columnas de $U$ se llaman vectores singulares izquierdos. Las columnas de $V$ se llaman vectores singulares derechos. Las entradas diagonales de $\Sigma$ se llaman valores singulares. Son siempre no negativos y, por convención, se ordenan en orden decreciente.

### Vectores singulares izquierdos, valores singulares, vectores singulares derechos

Cada componente de la SVD tiene un significado geométrico distinto.

**Vectores singulares derechos (columnas de $V$):** Forman una base ortonormal del espacio de entrada ($\mathbb{R}^n$). Son las direcciones del espacio de entrada que la matriz lleva a direcciones ortogonales del espacio de salida. Piénsalos como el sistema de coordenadas natural del dominio.

**Valores singulares (diagonal de $\Sigma$):** Son los factores de escala. El i-ésimo valor singular te dice cuánto estira la matriz los vectores a lo largo del i-ésimo vector singular derecho. Un valor singular de cero significa que la matriz aplasta por completo esa dirección.

**Vectores singulares izquierdos (columnas de $U$):** Forman una base ortonormal del espacio de salida ($\mathbb{R}^m$). El i-ésimo vector singular izquierdo es la dirección del espacio de salida donde aterriza el i-ésimo vector singular derecho (tras el escalado).

La relación entre ellos:

```
A * v_i = sigma_i * u_i

The matrix A takes the i-th right singular vector v_i,
scales it by sigma_i, and maps it to the i-th left singular vector u_i.
```

Esto te da una visión, coordenada por coordenada, de lo que hace cualquier matriz.

### Forma de producto externo

La SVD puede escribirse como una suma de matrices de rango 1:

```
A = sigma_1 * u_1 * v_1^T + sigma_2 * u_2 * v_2^T + ... + sigma_r * u_r * v_r^T

Each term sigma_i * u_i * v_i^T is a rank-1 matrix (an outer product).
The full matrix is the sum of r such matrices, where r is the rank.
```

Esta forma es la base de la aproximación de bajo rango. Cada término añade una capa de estructura. El primer término captura el patrón más importante de todos. El segundo captura el siguiente en importancia. Y así sucesivamente. Truncar esta suma te da la mejor aproximación posible para cualquier rango dado.

```math
\begin{aligned}
\text{Rank-1 approx:} \quad & A_1 = \sigma_1 u_1 v_1^T \\
& \text{(captures the dominant pattern)} \\[6pt]
\text{Rank-2 approx:} \quad & A_2 = \sigma_1 u_1 v_1^T + \sigma_2 u_2 v_2^T \\
& \text{(captures the two most important patterns)} \\[6pt]
\text{Rank-}k\text{ approx:} \quad & A_k = \text{sum of top } k \text{ terms} \\
& \text{(optimal by the Eckart-Young theorem)}
\end{aligned}
```

### Relación con la descomposición en autovalores

La SVD y la descomposición en autovalores están profundamente conectadas. Los valores y vectores singulares de $A$ provienen directamente de los autovalores y autovectores de $A^T A$ y $A A^T$.

```
A^T A = V * Sigma^T * U^T * U * Sigma * V^T
      = V * Sigma^T * Sigma * V^T
      = V * D * V^T

where D = Sigma^T * Sigma is a diagonal matrix with sigma_i^2 on the diagonal.

So:
- The right singular vectors (V) are eigenvectors of A^T A
- The singular values squared (sigma_i^2) are eigenvalues of A^T A

Similarly:
A A^T = U * Sigma * V^T * V * Sigma^T * U^T
      = U * Sigma * Sigma^T * U^T

So:
- The left singular vectors (U) are eigenvectors of A A^T
- The eigenvalues of A A^T are also sigma_i^2
```

Esta conexión te dice tres cosas:
1. Los valores singulares son siempre reales y no negativos (son raíces cuadradas de autovalores de una matriz semidefinida positiva).
2. Podrías calcular la SVD mediante la descomposición en autovalores de $A^T A$, pero esto eleva al cuadrado el número de condición y pierde precisión numérica. Los algoritmos dedicados de SVD evitan esto.
3. Cuando $A$ es cuadrada y simétrica semidefinida positiva, la SVD y la descomposición en autovalores son lo mismo.

### SVD truncada: aproximación de bajo rango

El teorema de Eckart-Young-Mirsky establece que la mejor aproximación $\text{rank-}k$ de $A$ (tanto en norma de Frobenius como en norma espectral) se obtiene conservando solo los $k$ mayores valores singulares y sus vectores correspondientes:

```math
\begin{aligned}
& A_k = U_k \cdot \Sigma_k \cdot V_k^T \\[6pt]
& \text{where:} \\
& \quad U_k \text{ is } m \times k \quad \text{(first } k \text{ columns of } U\text{)} \\
& \quad \Sigma_k \text{ is } k \times k \quad \text{(top-left } k \times k \text{ block of } \Sigma\text{)} \\
& \quad V_k \text{ is } n \times k \quad \text{(first } k \text{ columns of } V\text{)} \\[6pt]
& \text{Approximation error} = \sigma_{k+1} \quad \text{(in spectral norm)} \\
& \text{Approximation error} = \sqrt{\sigma_{k+1}^2 + \cdots + \sigma_r^2} \quad \text{(in Frobenius norm)}
\end{aligned}
```

Esta no es simplemente una aproximación "buena". Es demostrablemente la mejor aproximación posible de rango $k$. Ninguna otra matriz $\text{rank-}k$ está más cerca de $A$.

| Componente | Magnitud relativa | ¿Se conserva en la aproximación de rango 3? |
|-----------|-------------------|------------------------|
| $\sigma_1$ | La mayor | Sí |
| $\sigma_2$ | Grande | Sí |
| $\sigma_3$ | Mediano-grande | Sí |
| $\sigma_4$ | Mediano | No (error) |
| $\sigma_5$ | Mediano-pequeño | No (error) |
| $\sigma_6$ | Pequeño | No (error) |
| $\sigma_7$ | Muy pequeño | No (error) |
| $\sigma_8$ | Diminuto | No (error) |

Conservar los 3 mayores: $A_3$ captura los tres mayores valores singulares. El error = los valores restantes (de $\sigma_4$ a $\sigma_8$).

Si los valores singulares decaen rápido, un $k$ pequeño captura la mayor parte de la matriz. Si decaen lento, la matriz no tiene estructura de bajo rango.

### Compresión de imágenes con SVD

Una imagen en escala de grises es una matriz de intensidades de píxel. Una imagen de 800x600 tiene 480,000 valores. La SVD te permite aproximarla con muchos menos valores.

```
Original image: 800 x 600 = 480,000 values

SVD with rank k:
  U_k:      800 x k values
  Sigma_k:  k values
  V_k:      600 x k values
  Total:    k * (800 + 600 + 1) = k * 1401 values

  k=10:   14,010 values   (2.9% of original)
  k=50:   70,050 values  (14.6% of original)
  k=100: 140,100 values  (29.2% of original)

  The compression ratio improves as k gets smaller,
  but visual quality degrades.
```

La idea clave: las imágenes naturales tienen valores singulares que decaen rápidamente. Los primeros valores singulares capturan la estructura general (formas, gradientes). Los posteriores capturan el detalle fino y el ruido. Truncar en el rango 50 suele producir una imagen que se ve casi idéntica a la original usando un 85% menos de almacenamiento.

### SVD para sistemas de recomendación

El Netflix Prize hizo famoso este enfoque. Tienes una matriz de valoraciones usuario-película en la que faltan la mayoría de las entradas.

```
             Movie1  Movie2  Movie3  Movie4  Movie5
  User1      [  5      ?       3       ?       1  ]
  User2      [  ?      4       ?       2       ?  ]
  User3      [  3      ?       5       ?       ?  ]
  User4      [  ?      ?       ?       4       3  ]

  ? = unknown rating
```

La idea: esta matriz de valoraciones tiene bajo rango. Los usuarios no tienen gustos completamente independientes. Hay un puñado de factores latentes (acción vs. drama, viejo vs. nuevo, cerebral vs. visceral) que explican la mayoría de las preferencias.

La SVD sobre la matriz de valoraciones (rellenada) la descompone en:
- $U$: perfiles de usuarios en el espacio de factores latentes
- $\Sigma$: importancia de cada factor latente
- $V^T$: perfiles de películas en el espacio de factores latentes

La valoración predicha de un usuario para una película es el producto punto de su perfil de usuario con el perfil de la película (ponderado por los valores singulares). La aproximación de bajo rango rellena las entradas faltantes.

En la práctica se usan variantes como la SVD incremental de Simon Funk o ALS (mínimos cuadrados alternantes), que manejan los datos faltantes directamente. Pero la idea central es la misma: descomposición en factores latentes vía SVD.

### SVD en PLN: Análisis Semántico Latente

El Análisis Semántico Latente (LSA), también llamado Indexación Semántica Latente (LSI), aplica la SVD a una matriz término-documento.

```
             Doc1   Doc2   Doc3   Doc4
  "cat"      [  3      0      1      0  ]
  "dog"      [  2      0      0      1  ]
  "fish"     [  0      4      1      0  ]
  "pet"      [  1      1      1      1  ]
  "ocean"    [  0      3      0      0  ]

After SVD with rank k=2:

  Each document becomes a point in 2D "concept space."
  Each term becomes a point in the same 2D space.
  Documents about similar topics cluster together.
  Terms with similar meanings cluster together.

  "cat" and "dog" end up near each other (land pets).
  "fish" and "ocean" end up near each other (water concepts).
  Doc1 and Doc3 cluster if they share similar topics.
```

LSA fue uno de los primeros métodos exitosos para capturar similitud semántica a partir de texto sin procesar. Funciona porque los términos sinónimos tienden a aparecer en documentos similares, así que la SVD los agrupa en las mismas dimensiones latentes. Los word embeddings modernos (Word2Vec, GloVe) pueden considerarse descendientes de esta idea.

### SVD para reducción de ruido

Los datos ruidosos tienen la señal concentrada en los mayores valores singulares y el ruido repartido por todos los valores singulares. Truncar elimina el piso de ruido.

**Valores singulares de la señal limpia:**

| Componente | Magnitud | Tipo |
|-----------|-----------|------|
| $\sigma_1$ | Muy grande | Señal |
| $\sigma_2$ | Grande | Señal |
| $\sigma_3$ | Mediano | Señal |
| $\sigma_4$ | Casi cero | Despreciable |
| $\sigma_5$ | Casi cero | Despreciable |

**Valores singulares de la señal ruidosa (el ruido se suma a todos):**

| Componente | Magnitud | Tipo |
|-----------|-----------|------|
| $\sigma_1$ | Muy grande | Señal |
| $\sigma_2$ | Grande | Señal |
| $\sigma_3$ | Mediano | Señal |
| $\sigma_4$ | Pequeño | Ruido |
| $\sigma_5$ | Pequeño | Ruido |
| $\sigma_6$ | Pequeño | Ruido |
| $\sigma_7$ | Pequeño | Ruido |

```mermaid
graph TD
    A["All singular values"] --> B{"Clear gap?"}
    B -->|"Above gap"| C["Signal: keep these (top k)"]
    B -->|"Below gap"| D["Noise: discard these"]
    C --> E["Reconstruct with A_k to get denoised version"]
```

Esto se usa en procesamiento de señales, medición científica y limpieza de datos. Cada vez que tengas una matriz corrompida por ruido aditivo, la SVD truncada es una forma fundamentada de separar la señal del ruido.

### Pseudoinversa mediante SVD

La pseudoinversa de Moore-Penrose $A^+$ generaliza la inversión de matrices a matrices no cuadradas y singulares. La SVD hace que calcularla sea trivial.

```
If A = U * Sigma * V^T, then:

A+ = V * Sigma+ * U^T

where Sigma+ is formed by:
  1. Transpose Sigma (swap rows and columns)
  2. Replace each non-zero diagonal entry sigma_i with 1/sigma_i
  3. Leave zeros as zeros

For A (m x n):      A+ is (n x m)
For Sigma (m x n):  Sigma+ is (n x m)
```

La pseudoinversa resuelve problemas de mínimos cuadrados. Si $Ax = b$ no tiene solución exacta (sistema sobredeterminado), entonces $x = A^+ b$ es la solución de mínimos cuadrados (minimiza $\lVert Ax - b \rVert$).

```
Overdetermined system (more equations than unknowns):

  [1  1]         [3]
  [2  1] x   =   [5]       No exact solution exists.
  [3  1]         [6]

  x_ls = A+ b = V * Sigma+ * U^T * b

  This gives the x that minimizes the sum of squared residuals.
  Same result as the normal equations (A^T A)^(-1) A^T b,
  but numerically more stable.
```

### Ventajas de estabilidad numérica

Calcular la descomposición en autovalores de $A^T A$ eleva al cuadrado los valores singulares (los autovalores de $A^T A$ son $\sigma_i^2$). Esto eleva al cuadrado el número de condición, amplificando los errores numéricos.

```
Example:
  A has singular values [1000, 1, 0.001]
  Condition number of A: 1000 / 0.001 = 10^6

  A^T A has eigenvalues [10^6, 1, 10^{-6}]
  Condition number of A^T A: 10^6 / 10^{-6} = 10^{12}

  Computing SVD directly: works with condition number 10^6
  Computing via A^T A:     works with condition number 10^{12}
                           (6 extra digits of precision lost)
```

Los algoritmos modernos de SVD (bidiagonalización de Golub-Kahan) trabajan directamente sobre $A$, sin formar nunca $A^T A$. Por eso siempre debes preferir `np.linalg.svd(A)` antes que `np.linalg.eig(A.T @ A)`.

### Conexión con PCA

PCA ES SVD aplicada a datos centrados. Esto no es una analogía. Es literalmente el mismo cálculo.

```
Given data matrix X (n_samples x n_features), centered (mean subtracted):

Covariance matrix: C = (1/(n-1)) * X^T X

PCA finds eigenvectors of C. But:

  X = U * Sigma * V^T    (SVD of X)

  X^T X = V * Sigma^2 * V^T

  C = (1/(n-1)) * V * Sigma^2 * V^T

So the principal components are exactly the right singular vectors V.
The explained variance for each component is sigma_i^2 / (n-1).

In sklearn, PCA is implemented using SVD, not eigendecomposition.
It is faster and more numerically stable.
```

Esto significa que todo lo que aprendiste sobre reducción de dimensionalidad en la Lección 10 es, en el fondo, SVD. PCA es la aplicación más común de la SVD en el aprendizaje automático.

```figure
svd-rank-reconstruction
```

## Constrúyelo

### Paso 1: SVD desde cero usando iteración de potencia

La idea: para encontrar el mayor valor singular y sus vectores, usa iteración de potencia sobre $A^T A$ (o $A A^T$). Luego aplica deflación a la matriz y repite para el siguiente valor singular.

```python
import numpy as np

def power_iteration(M, num_iters=100):
    n = M.shape[1]
    v = np.random.randn(n)
    v = v / np.linalg.norm(v)

    for _ in range(num_iters):
        Mv = M @ v
        v = Mv / np.linalg.norm(Mv)

    eigenvalue = v @ M @ v
    return eigenvalue, v

def svd_from_scratch(A, k=None):
    m, n = A.shape
    if k is None:
        k = min(m, n)

    sigmas = []
    us = []
    vs = []

    A_residual = A.copy().astype(float)

    for _ in range(k):
        AtA = A_residual.T @ A_residual
        eigenvalue, v = power_iteration(AtA, num_iters=200)

        if eigenvalue < 1e-10:
            break

        sigma = np.sqrt(eigenvalue)
        u = A_residual @ v / sigma

        sigmas.append(sigma)
        us.append(u)
        vs.append(v)

        A_residual = A_residual - sigma * np.outer(u, v)

    U = np.column_stack(us) if us else np.empty((m, 0))
    S = np.array(sigmas)
    V = np.column_stack(vs) if vs else np.empty((n, 0))

    return U, S, V
```

### Paso 2: Probar y comparar con NumPy

```python
np.random.seed(42)
A = np.random.randn(5, 4)

U_ours, S_ours, V_ours = svd_from_scratch(A)
U_np, S_np, Vt_np = np.linalg.svd(A, full_matrices=False)

print("Our singular values:", np.round(S_ours, 4))
print("NumPy singular values:", np.round(S_np, 4))

A_reconstructed = U_ours @ np.diag(S_ours) @ V_ours.T
print(f"Reconstruction error: {np.linalg.norm(A - A_reconstructed):.8f}")
```

### Paso 3: Demostración de compresión de imágenes

```python
def compress_image_svd(image_matrix, k):
    U, S, Vt = np.linalg.svd(image_matrix, full_matrices=False)
    compressed = U[:, :k] @ np.diag(S[:k]) @ Vt[:k, :]
    return compressed

image = np.random.seed(42)
rows, cols = 200, 300
image = np.random.randn(rows, cols)

for k in [1, 5, 10, 20, 50]:
    compressed = compress_image_svd(image, k)
    error = np.linalg.norm(image - compressed) / np.linalg.norm(image)
    original_size = rows * cols
    compressed_size = k * (rows + cols + 1)
    ratio = compressed_size / original_size
    print(f"k={k:>3d}  error={error:.4f}  storage={ratio:.1%}")
```

### Paso 4: Reducción de ruido

```python
np.random.seed(42)
clean = np.outer(np.sin(np.linspace(0, 4*np.pi, 100)),
                 np.cos(np.linspace(0, 2*np.pi, 80)))
noise = 0.3 * np.random.randn(100, 80)
noisy = clean + noise

U, S, Vt = np.linalg.svd(noisy, full_matrices=False)
denoised = U[:, :5] @ np.diag(S[:5]) @ Vt[:5, :]

print(f"Noisy error:    {np.linalg.norm(noisy - clean):.4f}")
print(f"Denoised error: {np.linalg.norm(denoised - clean):.4f}")
print(f"Improvement:    {(1 - np.linalg.norm(denoised - clean) / np.linalg.norm(noisy - clean)):.1%}")
```

### Paso 5: Pseudoinversa

```python
A = np.array([[1, 1], [2, 1], [3, 1]], dtype=float)
b = np.array([3, 5, 6], dtype=float)

U, S, Vt = np.linalg.svd(A, full_matrices=False)
S_inv = np.diag(1.0 / S)
A_pinv = Vt.T @ S_inv @ U.T

x_svd = A_pinv @ b
x_lstsq = np.linalg.lstsq(A, b, rcond=None)[0]
x_pinv = np.linalg.pinv(A) @ b

print(f"SVD pseudoinverse solution:  {x_svd}")
print(f"np.linalg.lstsq solution:   {x_lstsq}")
print(f"np.linalg.pinv solution:    {x_pinv}")
```

## Úsalo

Hay demostraciones completas y funcionales en `code/svd.py`. Ejecútalo para ver la SVD aplicada a compresión de imágenes, sistemas de recomendación, análisis semántico latente y reducción de ruido.

```bash
python svd.py
```

La versión en Julia de `code/svd.jl` demuestra los mismos conceptos usando la función nativa `svd()` de Julia y el paquete `LinearAlgebra`.

```bash
julia svd.jl
```

## Entrégalo

Esta lección produce:
- `outputs/skill-svd.md` - una habilidad para saber cuándo y cómo aplicar la SVD en proyectos reales

## Ejercicios

1. Implementa la SVD completa desde cero sin usar iteración de potencia. En su lugar, calcula la descomposición en autovalores de $A^T A$ para obtener $V$ y los valores singulares, y después calcula $U = A V \Sigma^{-1}$. Compara la precisión numérica con tu versión de iteración de potencia y con NumPy.

2. Carga una imagen real en escala de grises (o convierte una a escala de grises). Comprímela en los rangos 1, 5, 10, 25, 50, 100. Para cada rango, calcula la tasa de compresión y el error relativo. Encuentra el rango en el que la imagen se vuelve visualmente aceptable.

3. Construye un pequeño sistema de recomendación. Crea una matriz de valoraciones usuario-película de 10x8 con algunas entradas conocidas. Rellena las entradas faltantes con las medias de fila. Calcula la SVD y reconstruye una aproximación de rango 3. Usa la matriz reconstruida para predecir las valoraciones faltantes. Verifica que las predicciones sean razonables.

4. Crea una matriz documento-término de 100x50 con 3 temas sintéticos. Cada tema tiene 5 términos asociados. Añade ruido. Aplica SVD y verifica que los 3 mayores valores singulares sean mucho mayores que el resto. Proyecta los documentos al espacio latente 3D y comprueba que los documentos del mismo tema se agrupan.

5. Genera una matriz limpia de bajo rango (rango 3, tamaño 50x40) y añade ruido gaussiano en distintos niveles ($\sigma$ = 0.1, 0.5, 1.0, 2.0). Para cada nivel de ruido, encuentra el rango de truncamiento óptimo haciendo un barrido de $k$ de 1 a 40 y midiendo el error de reconstrucción contra la matriz limpia. Grafica cómo cambia el $k$ óptimo con el nivel de ruido.

### Pistas

**Ejercicio 1.** Calcula $A^T A$, obtén sus autovalores y autovectores con `np.linalg.eigh` y ordénalos en orden descendente. Los valores singulares son las raíces cuadradas de los autovalores; comprueba que $U \Sigma V^T$ reconstruye $A$ y compara el error con `svd_from_scratch` y `np.linalg.svd`.

**Ejercicio 2.** Llama a `truncated_svd` para cada rango, reconstruye la imagen con `reconstruct` y usa `compression_ratio(m, n, k)` para el tamaño. El error relativo debe disminuir a medida que crece el rango, y el primer rango en el que no ves bloques claros es la respuesta.

**Ejercicio 3.** Marca las celdas faltantes, rellénalas con la media de fila y luego reconstruye una aproximación de rango 3 con `truncated_svd` y `reconstruct`. Después mide el resultado: cuenta las predicciones fuera del rango de valoración e imprime el mayor cambio en una celda conocida. Una aproximación de rango 3 no garantiza ninguna de las dos propiedades, así que recorta las predicciones al rango si necesitas valoraciones válidas.

**Ejercicio 4.** Dale a cada tema un bloque de 5 términos con conteos altos en sus documentos y luego añade un ruido pequeño. Imprime los valores singulares: los primeros 3 deben ser mucho mayores que el cuarto. Después colorea las coordenadas 3D por tema y comprueba que cada tema forme un único grupo.

**Ejercicio 5.** Construye la matriz limpia como el producto de una matriz aleatoria de 50x3 y una de 3x40, y luego añade ruido para cada $\sigma$. Para cada $k$, compara la reconstrucción de rango $k$ con la matriz limpia; espera el mejor $k$ cerca de 3 para ruido bajo y menor para ruido alto.

## Términos Clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| SVD | "Factoriza cualquier matriz" | Descomponer $A$ en $U \Sigma V^T$ donde $U$ y $V$ son ortogonales y $\Sigma$ es diagonal con entradas no negativas. Funciona para cualquier matriz de cualquier forma. |
| Valor singular | "Qué tan importante es este componente" | La entrada diagonal $i$-ésima de $\Sigma$. Mide cuánto se estira la matriz a lo largo de la i-ésima dirección principal. Siempre no negativo, ordenado en orden decreciente. |
| Vector singular izquierdo | "Dirección de salida" | Una columna de $U$. La dirección del espacio de salida a la que se mapea el $i$-ésimo vector singular derecho (tras el escalado por $\sigma_i$). |
| Vector singular derecho | "Dirección de entrada" | Una columna de $V$. La dirección del espacio de entrada que la matriz mapea al $i$-ésimo vector singular izquierdo (tras el escalado por $\sigma_i$). |
| SVD truncada | "Aproximación de bajo rango" | Conservar solo los $k$ mayores valores singulares y sus vectores. Produce la mejor aproximación $\text{rank-}k$ demostrable de la matriz original (teorema de Eckart-Young). |
| Rango | "Dimensionalidad verdadera" | El número de valores singulares distintos de cero. Te dice cuántas direcciones independientes usa realmente la matriz. |
| Pseudoinversa | "Inversa generalizada" | $V \Sigma^+ U^T$. Invierte los valores singulares distintos de cero y deja los ceros como ceros. Resuelve problemas de mínimos cuadrados para matrices no cuadradas o singulares. |
| Número de condición | "Qué tan sensible a los errores" | $\sigma_{\max} / \sigma_{\min}$. Un número de condición grande significa que pequeños cambios en la entrada provocan grandes cambios en la salida. La SVD revela esto directamente. |
| Factor latente | "Variable oculta" | Una dimensión del espacio de bajo rango descubierto por la SVD. En recomendaciones, un factor latente puede corresponder a una preferencia de género. En PLN, puede corresponder a un tema. |
| Norma de Frobenius | "Tamaño total de la matriz" | Raíz cuadrada de la suma de las entradas al cuadrado. Igual a la raíz cuadrada de la suma de los valores singulares al cuadrado. Se usa para medir el error de aproximación. |
| Teorema de Eckart-Young | "SVD da la mejor compresión" | Para cualquier rango objetivo $k$, la SVD truncada minimiza el error de aproximación sobre todas las matrices $\text{rank-}k$ posibles. |
| Iteración de potencia | "Encuentra el autovector más grande" | Multiplicar repetidamente un vector aleatorio por la matriz y normalizar. Converge al autovector con el mayor autovalor. El bloque de construcción de muchos algoritmos de SVD. |

## Lecturas Recomendadas

- [Gilbert Strang: Linear Algebra and Its Applications, capítulo 7](https://math.mit.edu/~gs/linearalgebra/) - tratamiento exhaustivo de la SVD con aplicaciones
- [3Blue1Brown: But what is the SVD?](https://www.youtube.com/watch?v=vSczTbgc8Rc) - intuición geométrica de la SVD
- [We Recommend a Singular Value Decomposition](https://www.ams.org/publicoutreach/feature-column/fcarc-svd) - una visión general accesible de la American Mathematical Society
- [Netflix Prize and Matrix Factorization](https://sifter.org/~simon/journal/20061211.html) - la entrada de blog original de Simon Funk sobre SVD para recomendaciones
- [Latent Semantic Analysis](https://en.wikipedia.org/wiki/Latent_semantic_analysis) - la aplicación original de la SVD en PLN
- [Numerical Linear Algebra de Trefethen y Bau](https://people.maths.ox.ac.uk/trefethen/text.html) - el estándar de oro para comprender los algoritmos de SVD y sus propiedades numéricas