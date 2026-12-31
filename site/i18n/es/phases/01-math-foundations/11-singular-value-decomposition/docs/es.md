# Descomposición en Valores Singulares

> La SVD es la navaja suiza del álgebra lineal. Toda matriz tiene una. Todo científico de datos necesita una.

**Tipo:** Construir
**Lenguajes:** Python, Julia
**Prerrequisitos:** Fase 1, Lecciones 01 (Intuición de Álgebra Lineal), 02 (Operaciones con Vectores y Matrices), 03 (Transformaciones de Matrices)
**Tiempo:** ~120 minutos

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
\underset{\substack{m \times n \\ \text{(cualquiera)}}}{A} = \underset{\substack{m \times m \\ \text{(rota)}}}{U} \cdot \underset{\substack{m \times n \\ \text{(escala)}}}{\Sigma} \cdot \underset{\substack{n \times n \\ \text{(rota)}}}{V^T}
```

Dada cualquier matriz $A$, la SVD la factoriza en:
- $V^T$ rota los vectores en el espacio de entrada (de dimensión $n$)
- $\Sigma$ escala a lo largo de cada eje (estira o comprime)
- $U$ rota el resultado hacia el espacio de salida (de dimensión $m$)

```mermaid
graph LR
    A["Espacio de entrada (dimensión n)\nNube de datos\n(orientación arbitraria)"] -->|"V^T\n(rotar)"| B["Espacio escalado\nAlineado con los ejes\nluego escalado por Sigma"]
    B -->|"U\n(rotar)"| C["Espacio de salida (dimensión m)\nRotado a la orientación\nde salida"]
```

Piénsalo así. Le entregas una matriz a SVD. Te dice: "Esta matriz toma una esfera de entradas, primero la rota con $V^T$, luego la estira hasta convertirla en un elipsoide con $\Sigma$, y después rota el elipsoide con $U$." Los valores singulares son las longitudes de los ejes del elipsoide.

### La descomposición completa

Para una matriz $A$ de forma $m \times n$:

```math
\begin{aligned}
& A = U \cdot \Sigma \cdot V^T \\[6pt]
& \text{donde:} \\
& \quad U \text{ es } m \times m, \text{ ortogonal } (U^T U = I) \\
& \quad \Sigma \text{ es } m \times n, \text{ diagonal (los valores singulares en la diagonal)} \\
& \quad V \text{ es } n \times n, \text{ ortogonal } (V^T V = I) \\[6pt]
& \text{Los valores singulares } \sigma_1 \ge \sigma_2 \ge \cdots \ge \sigma_r > 0 \\
& \text{donde } r = \mathop{\mathrm{rank}}(A)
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

La matriz A toma el i-ésimo vector singular derecho v_i,
lo escala por sigma_i y lo mapea al i-ésimo vector singular izquierdo u_i.
```

Esto te da una visión, coordenada por coordenada, de lo que hace cualquier matriz.

### Forma de producto externo

La SVD puede escribirse como una suma de matrices de rango 1:

```
A = sigma_1 * u_1 * v_1^T + sigma_2 * u_2 * v_2^T + ... + sigma_r * u_r * v_r^T

Cada término sigma_i * u_i * v_i^T es una matriz de rango 1 (un producto externo).
La matriz completa es la suma de r matrices así, donde r es el rango.
```

Esta forma es la base de la aproximación de bajo rango. Cada término añade una capa de estructura. El primer término captura el patrón más importante de todos. El segundo captura el siguiente en importancia. Y así sucesivamente. Truncar esta suma te da la mejor aproximación posible para cualquier rango dado.

```math
\begin{aligned}
\text{Aprox. rango 1:} \quad & A_1 = \sigma_1 u_1 v_1^T \\
& \text{(captura el patrón dominante)} \\[6pt]
\text{Aprox. rango 2:} \quad & A_2 = \sigma_1 u_1 v_1^T + \sigma_2 u_2 v_2^T \\
& \text{(captura los dos patrones más importantes)} \\[6pt]
\text{Aprox. rango }k\text{:} \quad & A_k = \text{suma de los } k \text{ términos principales} \\
& \text{(óptimo por el teorema de Eckart-Young)}
\end{aligned}
```

### Relación con la descomposición en autovalores

La SVD y la descomposición en autovalores están profundamente conectadas. Los valores y vectores singulares de $A$ provienen directamente de los autovalores y autovectores de $A^T A$ y $A A^T$.

```
A^T A = V * Sigma^T * U^T * U * Sigma * V^T
      = V * Sigma^T * Sigma * V^T
      = V * D * V^T

donde D = Sigma^T * Sigma es una matriz diagonal con sigma_i^2 en la diagonal.

Entonces:
- Los vectores singulares derechos (V) son autovectores de A^T A
- Los valores singulares al cuadrado (sigma_i^2) son autovalores de A^T A

Análogamente:
A A^T = U * Sigma * V^T * V * Sigma^T * U^T
      = U * Sigma * Sigma^T * U^T

Entonces:
- Los vectores singulares izquierdos (U) son autovectores de A A^T
- Los autovalores de A A^T también son sigma_i^2
```

Esta conexión te dice tres cosas:
1. Los valores singulares son siempre reales y no negativos (son raíces cuadradas de autovalores de una matriz semidefinida positiva).
2. Podrías calcular la SVD mediante la descomposición en autovalores de $A^T A$, pero esto eleva al cuadrado el número de condición y pierde precisión numérica. Los algoritmos dedicados de SVD evitan esto.
3. Cuando $A$ es cuadrada y simétrica semidefinida positiva, la SVD y la descomposición en autovalores son lo mismo.

### SVD truncada: aproximación de bajo rango

El teorema de Eckart-Young-Mirsky establece que la mejor aproximación $\text{rango-}k$ de $A$ (tanto en norma de Frobenius como en norma espectral) se obtiene conservando solo los $k$ mayores valores singulares y sus vectores correspondientes:

```math
\begin{aligned}
& A_k = U_k \cdot \Sigma_k \cdot V_k^T \\[6pt]
& \text{donde:} \\
& \quad U_k \text{ es } m \times k \quad \text{(las primeras } k \text{ columnas de } U\text{)} \\
& \quad \Sigma_k \text{ es } k \times k \quad \text{(el bloque superior-izquierdo } k \times k \text{ de } \Sigma\text{)} \\
& \quad V_k \text{ es } n \times k \quad \text{(las primeras } k \text{ columnas de } V\text{)} \\[6pt]
& \text{Error de aproximación} = \sigma_{k+1} \quad \text{(en norma espectral)} \\
& \text{Error de aproximación} = \sqrt{\sigma_{k+1}^2 + \cdots + \sigma_r^2} \quad \text{(en norma de Frobenius)}
\end{aligned}
```

Esta no es simplemente una aproximación "buena". Es demostrablemente la mejor aproximación posible de rango $k$. Ninguna otra matriz $\text{rango-}k$ está más cerca de $A$.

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
Imagen original: 800 x 600 = 480,000 valores

SVD con rango k:
  U_k:      800 x k valores
  Sigma_k:  k valores
  V_k:      600 x k valores
  Total:    k * (800 + 600 + 1) = k * 1401 valores

  k=10:   14,010 valores   (2.9% del original)
  k=50:   70,050 valores  (14.6% del original)
  k=100: 140,100 valores  (29.2% del original)

  La relación de compresión mejora cuando k se hace más pequeño,
  pero la calidad visual degrada.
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

  ? = valoración desconocida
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

Tras la SVD con rango k=2:

  Cada documento se convierte en un punto del espacio 2D de «conceptos».
  Cada término se convierte en un punto del mismo espacio 2D.
  Los documentos sobre temas similares se agrupan juntos.
  Los términos con significados similares se agrupan juntos.

  "cat" y "dog" terminan cerca la una de la otra (mascotas terrestres).
  "fish" y "ocean" terminan cerca el uno del otro (conceptos de agua).
  Doc1 y Doc3 se agrupan si comparten temas similares.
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
    A["Todos los valores singulares"] --> B{"¿Brecha clara?"}
    B -->|"Encima de la brecha"| C["Señal: conservar estas (top k)"]
    B -->|"Por debajo <br/>de la brecha"| D["Ruido: descartar estas"]
    C --> E["Reconstruir con A_k para obtener la versión sin ruido"]
```

Esto se usa en procesamiento de señales, medición científica y limpieza de datos. Cada vez que tengas una matriz corrompida por ruido aditivo, la SVD truncada es una forma fundamentada de separar la señal del ruido.

### Pseudoinversa mediante SVD

La pseudoinversa de Moore-Penrose $A^+$ generaliza la inversión de matrices a matrices no cuadradas y singulares. La SVD hace que calcularla sea trivial.

```
Si A = U * Sigma * V^T, entonces:

A+ = V * Sigma+ * U^T

donde Sigma+ se forma mediante:
  1. Transponer Sigma (intercambiar filas y columnas)
  2. Reemplazar cada entrada diagonal no nula sigma_i por 1/sigma_i
  3. Dejar los ceros como ceros

Para A (m x n):     A+ es (n x m)
Para Sigma (m x n): Sigma+ es (n x m)
```

La pseudoinversa resuelve problemas de mínimos cuadrados. Si $Ax = b$ no tiene solución exacta (sistema sobredeterminado), entonces $x = A^+ b$ es la solución de mínimos cuadrados (minimiza $\lVert Ax - b \rVert$).

```
Sistema sobredeterminado (más ecuaciones que incógnitas):

  [1  1]         [3]
  [2  1] x   =   [5]       No existe solución exacta.
  [3  1]         [6]

  x_ls = A+ b = V * Sigma+ * U^T * b

  Esto da el x que minimiza la suma de los residuos al cuadrado.
  El mismo resultado de las ecuaciones normales (A^T A)^(-1) A^T b,
  pero numéricamente más estable.
```

### Ventajas de estabilidad numérica

Calcular la descomposición en autovalores de $A^T A$ eleva al cuadrado los valores singulares (los autovalores de $A^T A$ son $\sigma_i^2$). Esto eleva al cuadrado el número de condición, amplificando los errores numéricos.

```
Ejemplo:
  A tiene valores singulares [1000, 1, 0.001]
  Número de condición de A: 1000 / 0.001 = 10^6

  A^T A tiene autovalores [10^6, 1, 10^{-6}]
  Número de condición de A^T A: 10^6 / 10^{-6} = 10^{12}

  Calcular la SVD directamente: funciona con número de condición 10^6
  Calcular vía A^T A:           funciona con número de condición 10^{12}
                                (6 dígitos de precisión perdidos)
```

Los algoritmos modernos de SVD (bidiagonalización de Golub-Kahan) trabajan directamente sobre $A$, sin formar nunca $A^T A$. Por eso siempre debes preferir `np.linalg.svd(A)` antes que `np.linalg.eig(A.T @ A)`.

### Conexión con PCA

PCA ES SVD aplicada a datos centrados. Esto no es una analogía. Es literalmente el mismo cálculo.

```
Dada la matriz de datos X (n_samples x n_features), centrada (media restada):

Matriz de covarianza: C = (1/(n-1)) * X^T X

PCA encuentra los autovectores de C. Pero:

  X = U * Sigma * V^T    (SVD de X)

  X^T X = V * Sigma^2 * V^T

  C = (1/(n-1)) * V * Sigma^2 * V^T

Entonces los componentes principales son exactamente los vectores singulares derechos V.
La varianza explicada de cada componente es sigma_i^2 / (n-1).

En sklearn, PCA se implementa usando SVD, no descomposición en autovalores.
Es más rápido y más estable numéricamente.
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
| SVD truncada | "Aproximación de bajo rango" | Conservar solo los $k$ mayores valores singulares y sus vectores. Produce la mejor aproximación $\text{rango-}k$ demostrable de la matriz original (teorema de Eckart-Young). |
| Rango | "Dimensionalidad verdadera" | El número de valores singulares distintos de cero. Te dice cuántas direcciones independientes usa realmente la matriz. |
| Pseudoinversa | "Inversa generalizada" | $V \Sigma^+ U^T$. Invierte los valores singulares distintos de cero y deja los ceros como ceros. Resuelve problemas de mínimos cuadrados para matrices no cuadradas o singulares. |
| Número de condición | "Qué tan sensible a los errores" | $\sigma_{\max} / \sigma_{\min}$. Un número de condición grande significa que pequeños cambios en la entrada provocan grandes cambios en la salida. La SVD revela esto directamente. |
| Factor latente | "Variable oculta" | Una dimensión del espacio de bajo rango descubierto por la SVD. En recomendaciones, un factor latente puede corresponder a una preferencia de género. En PLN, puede corresponder a un tema. |
| Norma de Frobenius | "Tamaño total de la matriz" | Raíz cuadrada de la suma de las entradas al cuadrado. Igual a la raíz cuadrada de la suma de los valores singulares al cuadrado. Se usa para medir el error de aproximación. |
| Teorema de Eckart-Young | "SVD da la mejor compresión" | Para cualquier rango objetivo $k$, la SVD truncada minimiza el error de aproximación sobre todas las matrices $\text{rango-}k$ posibles. |
| Iteración de potencia | "Encuentra el autovector más grande" | Multiplicar repetidamente un vector aleatorio por la matriz y normalizar. Converge al autovector con el mayor autovalor. El bloque de construcción de muchos algoritmos de SVD. |

## Lecturas Recomendadas

- [Gilbert Strang: Linear Algebra and Its Applications, capítulo 7](https://math.mit.edu/~gs/linearalgebra/) - tratamiento exhaustivo de la SVD con aplicaciones
- [3Blue1Brown: But what is the SVD?](https://www.youtube.com/watch?v=vSczTbgc8Rc) - intuición geométrica de la SVD
- [We Recommend a Singular Value Decomposition](https://www.ams.org/publicoutreach/feature-column/fcarc-svd) - una visión general accesible de la American Mathematical Society
- [Netflix Prize and Matrix Factorization](https://sifter.org/~simon/journal/20061211.html) - la entrada de blog original de Simon Funk sobre SVD para recomendaciones
- [Latent Semantic Analysis](https://en.wikipedia.org/wiki/Latent_semantic_analysis) - la aplicación original de la SVD en PLN
- [Numerical Linear Algebra de Trefethen y Bau](https://people.maths.ox.ac.uk/trefethen/text.html) - el estándar de oro para comprender los algoritmos de SVD y sus propiedades numéricas