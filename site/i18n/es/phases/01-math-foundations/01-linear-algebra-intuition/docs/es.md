# Intuición de álgebra lineal

> Todo modelo de IA es solo matemática de matrices con un sombrero elegante.

**Type:** Aprendizaje
**Languages:** Python, Julia
**Prerequisites:** Fase 0
**Time:** ~60 minutos

## Objetivos de Aprendizaje

- Implementar operaciones con vectores y matrices (suma, producto punto, multiplicación de matrices) desde cero en Python
- Explicar geométricamente qué hacen el producto punto, la proyección y el proceso de Gram-Schmidt
- Determinar la independencia lineal, el rango y la base de un conjunto de vectores mediante reducción por filas
- Conectar los conceptos de álgebra lineal con sus aplicaciones en IA: embeddings, puntuaciones de atención y LoRA

## El Problema

Abre cualquier paper de ML. En la primera página ya verás vectores, matrices, productos punto y transformaciones. Sin intuición de álgebra lineal, son solo símbolos. Con ella, puedes ver lo que una red neuronal realmente hace -- mover puntos por el espacio.

No necesitas ser matemático. Necesitas ver qué significan estas operaciones geométricamente y luego programarlas tú mismo.

## El Concepto

### Los Vectores Son Puntos (y Direcciones)

Un vector es solo una lista de números. Pero esos números significan algo -- son coordenadas en el espacio.

**Vector 2D [3, 2]:**

| x | y | Punto |
|---|---|-------|
| 3 | 2 | El vector apunta desde el origen (0,0) hasta (3, 2) en el plano |

El vector tiene magnitud $\sqrt{3^2 + 2^2} = \sqrt{13}$ y apunta hacia arriba y hacia la derecha.

En IA, los vectores representan todo:
- Una palabra → un vector de 768 números (su "significado" en el espacio de embeddings)
- Una imagen → un vector de millones de valores de píxeles
- Un usuario → un vector de preferencias

### Las Matrices Son Transformaciones

Una matriz transforma un vector en otro. Puede rotar, escalar, estirar o proyectar.

```mermaid
graph LR
    subgraph Before
        A["Point A"]
        B["Point B"]
    end
    subgraph Matrix["Matrix Multiplication"]
        M["M (transformation)"]
    end
    subgraph After
        A2["Point A'"]
        B2["Point B'"]
    end
    A --> M
    B --> M
    M --> A2
    M --> B2
```

En IA, las matrices SON el modelo:
- Los pesos de una red neuronal → matrices que transforman la entrada en la salida
- Las puntuaciones de atención → matrices que deciden en qué enfocarse
- Los embeddings → matrices que mapean palabras a vectores

### El Producto Punto Mide Similitud

El producto punto de dos vectores te dice qué tan similares son.

```math
\begin{aligned}
a \cdot b &= a_1 \times b_1 + a_2 \times b_2 + \cdots + a_n \times b_n \\[4pt]
\text{Same direction:} \quad a \cdot b &> 0 \quad \text{(similar)} \\
\text{Perpendicular:} \quad a \cdot b &= 0 \quad \text{(unrelated)} \\
\text{Opposite direction:} \quad a \cdot b &< 0 \quad \text{(dissimilar)}
\end{aligned}
```

Así funcionan literalmente los motores de búsqueda, los sistemas de recomendación y RAG -- encontrar vectores con productos punto altos.

### Independencia Lineal

Los vectores son linealmente independientes si ningún vector del conjunto puede escribirse como combinación de los demás. Si $v_1, v_2, v_3$ son independientes, generan un espacio 3D. Si uno es combinación de los demás, solo generan un plano.

Por qué importa para la IA: tu matriz de características debe tener columnas linealmente independientes. Si dos características están perfectamente correlacionadas (linealmente dependientes), el modelo no puede distinguir sus efectos. Esto causa multicolinealidad en la regresión -- la matriz de pesos se vuelve inestable, y pequeños cambios en la entrada producen oscilaciones salvajes en la salida.

**Ejemplo concreto:**

```
v1 = [1, 0, 0]
v2 = [0, 1, 0]
v3 = [2, 1, 0]   # v3 = 2*v1 + v2
```

$v_1$ y $v_2$ son independientes -- ninguno es un múltiplo escalar ni una combinación del otro. Pero $v_3 = 2 v_1 + v_2$, así que $\lbrace v_1, v_2, v_3 \rbrace$ es un conjunto dependiente. Estos tres vectores están todos en el plano xy. No importa cómo los combines, no puedes llegar a [0, 0, 1]. Tienes tres vectores pero solo dos dimensiones de libertad.

En un conjunto de datos: si feature_3 = 2*feature_1 + feature_2, añadir feature_3 no le aporta al modelo ninguna información nueva. Peor aún, vuelve singulares las ecuaciones normales -- no existe una solución única para los pesos.

### Base y Rango

Una base es un conjunto mínimo de vectores linealmente independientes que generan todo el espacio. El número de vectores de la base es la dimensión del espacio.

La base estándar del espacio 3D es {[1,0,0], [0,1,0], [0,0,1]}. Pero cualquier tres vectores independientes en 3D forman una base válida. La elección de base es una elección de sistema de coordenadas.

El rango de una matriz = número de columnas linealmente independientes = número de filas linealmente independientes. Si $\text{rank} < \min(\text{rows}, \text{cols})$, la matriz es deficiente en rango. Esto significa:
- El sistema tiene infinitas soluciones (o ninguna)
- Se pierde información en la transformación
- La matriz no puede invertirse

| Situación | Rango | Qué significa para ML |
|-----------|------|---------------------|
| Rango completo $(\text{rank} = \min(m, n))$ | Máximo posible | Con al menos tantas filas como columnas (rango de columnas completo), la solución por mínimos cuadrados es única. Con menos filas que columnas, hay infinitas soluciones que ajustan exactamente. |
| Rango deficiente $(\text{rank} < \min(m, n))$ | Por debajo del máximo | Las características son redundantes. Infinitas soluciones de pesos. Se necesita regularización. |
| Rango 1 | 1 | Cada columna es una copia escalada de un único vector. Todos los datos están sobre una recta. |
| Casi deficiente en rango (valores singulares pequeños) | Numéricamente bajo | La matriz está mal condicionada. Un ruido minúsculo en la entrada provoca grandes cambios en la salida. Usa truncamiento por SVD o regresión ridge. |

### Proyección

Proyectar el vector **a** sobre el vector **b** da la componente de **a** en la dirección de **b**:

```math
\mathop{\mathrm{proj}}_b(a) = \frac{a \cdot b}{b \cdot b} \, b
```

El residuo $(a - \mathop{\mathrm{proj}}_b(a))$ es perpendicular a $b$. Esta descomposición ortogonal es el fundamento del ajuste por mínimos cuadrados.

La proyección está por todas partes en ML:
- La regresión lineal minimiza la distancia de las observaciones al espacio de columnas -- la solución ES una proyección
- PCA proyecta los datos sobre las direcciones de máxima varianza
- La atención en transformers calcula proyecciones de las queries sobre las keys

```mermaid
graph LR
    subgraph Projection["Projection of a onto b"]
        direction TB
        O["Origin"] --> |"b (direction)"| B["b"]
        O --> |"a (original)"| A["a"]
        O --> |"proj_b(a)"| P["projection"]
        A -.-> |"residual (perpendicular)"| P
    end
```

**Ejemplo:** $a = [3, 4]$, $b = [1, 0]$

$\mathop{\mathrm{proj}}_b(a) = (3 \cdot 1 + 4 \cdot 0) / (1 \cdot 1 + 0 \cdot 0) \cdot [1, 0] = 3 \cdot [1, 0] = [3, 0]$

La proyección descarta la componente y. Esto es reducción de dimensionalidad en su forma más simple -- desecha las direcciones que no te interesan.

### Proceso de Gram-Schmidt

Convertir cualquier conjunto de vectores independientes en una base ortonormal. Ortonormal significa que cada vector tiene longitud 1 y que cada par es perpendicular.

El algoritmo:
1. Toma el primer vector y normalízalo
2. Toma el segundo vector, resta su proyección sobre el primero y normalízalo
3. Toma el tercer vector, resta sus proyecciones sobre todos los vectores anteriores y normalízalo
4. Repite con los vectores restantes

```
Input:  v1, v2, v3, ... (linearly independent)

u1 = v1 / |v1|

w2 = v2 - (v2 dot u1) * u1
u2 = w2 / |w2|

w3 = v3 - (v3 dot u1) * u1 - (v3 dot u2) * u2
u3 = w3 / |w3|

Output: u1, u2, u3, ... (orthonormal basis)
```

Así funciona internamente la descomposición QR. Q es la base ortonormal, y R captura los coeficientes de proyección. La descomposición QR se usa en:
- Resolver sistemas lineales (más estable que la eliminación gaussiana)
- Calcular valores propios (algoritmo QR)
- Regresión por mínimos cuadrados (el método numérico estándar)

```figure
eigen-directions
```

## Constrúyelo

### Paso 1: Vectores desde cero (Python)

```python
class Vector:
    def __init__(self, components):
        self.components = list(components)
        self.dim = len(self.components)

    def __add__(self, other):
        return Vector([a + b for a, b in zip(self.components, other.components)])

    def __sub__(self, other):
        return Vector([a - b for a, b in zip(self.components, other.components)])

    def dot(self, other):
        return sum(a * b for a, b in zip(self.components, other.components))

    def magnitude(self):
        return sum(x**2 for x in self.components) ** 0.5

    def normalize(self):
        mag = self.magnitude()
        return Vector([x / mag for x in self.components])

    def cosine_similarity(self, other):
        return self.dot(other) / (self.magnitude() * other.magnitude())

    def __repr__(self):
        return f"Vector({self.components})"


a = Vector([1, 2, 3])
b = Vector([4, 5, 6])

print(f"a + b = {a + b}")
print(f"a · b = {a.dot(b)}")
print(f"|a| = {a.magnitude():.4f}")
print(f"cosine similarity = {a.cosine_similarity(b):.4f}")
```

### Paso 2: Matrices desde cero (Python)

```python
class Matrix:
    def __init__(self, rows):
        self.rows = [list(row) for row in rows]
        self.shape = (len(self.rows), len(self.rows[0]))

    def __matmul__(self, other):
        if isinstance(other, Vector):
            return Vector([
                sum(self.rows[i][j] * other.components[j] for j in range(self.shape[1]))
                for i in range(self.shape[0])
            ])
        rows = []
        for i in range(self.shape[0]):
            row = []
            for j in range(other.shape[1]):
                row.append(sum(
                    self.rows[i][k] * other.rows[k][j]
                    for k in range(self.shape[1])
                ))
            rows.append(row)
        return Matrix(rows)

    def transpose(self):
        return Matrix([
            [self.rows[j][i] for j in range(self.shape[0])]
            for i in range(self.shape[1])
        ])

    def __repr__(self):
        return f"Matrix({self.rows})"


rotation_90 = Matrix([[0, -1], [1, 0]])
point = Vector([3, 1])

rotated = rotation_90 @ point
print(f"Original: {point}")
print(f"Rotated 90°: {rotated}")
```

### Paso 3: Por qué esto importa para la IA

```python
import random

random.seed(42)
weights = Matrix([[random.gauss(0, 0.1) for _ in range(3)] for _ in range(2)])
input_vector = Vector([1.0, 0.5, -0.3])

output = weights @ input_vector
print(f"Input (3D): {input_vector}")
print(f"Output (2D): {output}")
print("This is what a neural network layer does -- matrix multiplication.")
```

### Paso 4: Versión en Julia

```julia
a = [1.0, 2.0, 3.0]
b = [4.0, 5.0, 6.0]

println("a + b = ", a + b)
println("a · b = ", a ⋅ b)       # Julia supports unicode operators
println("|a| = ", √(a ⋅ a))
println("cosine = ", (a ⋅ b) / (√(a ⋅ a) * √(b ⋅ b)))

# Matrix-vector multiplication
W = [0.1 -0.2 0.3; 0.4 0.5 -0.1]
x = [1.0, 0.5, -0.3]
println("Wx = ", W * x)
println("This is a neural network layer.")
```

### Paso 5: Independencia lineal y proyección desde cero (Python)

```python
def is_linearly_independent(vectors):
    n = len(vectors)
    dim = len(vectors[0].components)
    mat = Matrix([v.components[:] for v in vectors])
    rows = [row[:] for row in mat.rows]
    rank = 0
    for col in range(dim):
        pivot = None
        for row in range(rank, len(rows)):
            if abs(rows[row][col]) > 1e-10:
                pivot = row
                break
        if pivot is None:
            continue
        rows[rank], rows[pivot] = rows[pivot], rows[rank]
        scale = rows[rank][col]
        rows[rank] = [x / scale for x in rows[rank]]
        for row in range(len(rows)):
            if row != rank and abs(rows[row][col]) > 1e-10:
                factor = rows[row][col]
                rows[row] = [rows[row][j] - factor * rows[rank][j] for j in range(dim)]
        rank += 1
    return rank == n


def project(a, b):
    scalar = a.dot(b) / b.dot(b)
    return Vector([scalar * x for x in b.components])


def gram_schmidt(vectors):
    orthonormal = []
    for v in vectors:
        w = v
        for u in orthonormal:
            proj = project(w, u)
            w = w - proj
        if w.magnitude() < 1e-10:
            continue
        orthonormal.append(w.normalize())
    return orthonormal


v1 = Vector([1, 0, 0])
v2 = Vector([1, 1, 0])
v3 = Vector([1, 1, 1])
basis = gram_schmidt([v1, v2, v3])
for i, u in enumerate(basis):
    print(f"u{i+1} = {u}")
    print(f"  |u{i+1}| = {u.magnitude():.6f}")

print(f"u1 · u2 = {basis[0].dot(basis[1]):.6f}")
print(f"u1 · u3 = {basis[0].dot(basis[2]):.6f}")
print(f"u2 · u3 = {basis[1].dot(basis[2]):.6f}")
```

## Úsalo

Ahora lo mismo con NumPy -- lo que realmente usarás en la práctica:

```python
import numpy as np

a = np.array([1, 2, 3], dtype=float)
b = np.array([4, 5, 6], dtype=float)

print(f"a + b = {a + b}")
print(f"a · b = {np.dot(a, b)}")
print(f"|a| = {np.linalg.norm(a):.4f}")
print(f"cosine = {np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)):.4f}")

W = np.random.randn(2, 3) * 0.1
x = np.array([1.0, 0.5, -0.3])
print(f"Wx = {W @ x}")
```

### Rango, Proyección y QR con NumPy

```python
import numpy as np

A = np.array([[1, 2], [2, 4]])
print(f"Rank: {np.linalg.matrix_rank(A)}")

a = np.array([3, 4])
b = np.array([1, 0])
proj = (np.dot(a, b) / np.dot(b, b)) * b
print(f"Projection of {a} onto {b}: {proj}")

Q, R = np.linalg.qr(np.random.randn(3, 3))
print(f"Q is orthogonal: {np.allclose(Q @ Q.T, np.eye(3))}")
print(f"R is upper triangular: {np.allclose(R, np.triu(R))}")
```

### PyTorch -- Los Tensores Son Vectores con Autodiff

```python
import torch

x = torch.randn(3, requires_grad=True)
y = torch.tensor([1.0, 0.0, 0.0])

similarity = torch.dot(x, y)
similarity.backward()

print(f"x = {x.data}")
print(f"y = {y.data}")
print(f"dot product = {similarity.item():.4f}")
print(f"d(dot)/dx = {x.grad}")
```

El gradiente del producto punto respecto a x es simplemente y. PyTorch lo calculó automáticamente. Cada operación de una red neuronal se construye a partir de operaciones como esta -- multiplicaciones de matrices, productos punto, proyecciones -- y la autodiff rastrea los gradientes a través de todas ellas.

Acabas de construir desde cero lo que NumPy hace en una línea. Ahora sabes qué está pasando bajo el capó.

## Publícalo

Esta lección produce:
- `outputs/prompt-linear-algebra-tutor.md` -- un prompt para que los asistentes de IA enseñen álgebra lineal mediante intuición geométrica

## Conexiones

Todo en esta lección se conecta con partes específicas de la IA moderna:

| Concepto | Dónde aparece |
|---------|------------------|
| Producto punto | Puntuaciones de atención en transformers, similitud coseno en RAG |
| Multiplicación de matrices | Cada capa de red neuronal, cada transformación lineal |
| Independencia lineal | Selección de características, evitar multicolinealidad |
| Rango | Determinar si un sistema es resoluble, LoRA (adaptación de bajo rango) |
| Proyección | Regresión lineal (proyección sobre el espacio de columnas), PCA |
| Gram-Schmidt / QR | Solvers numéricos, cálculo de valores propios |
| Base ortonormal | Computación numérica estable, transformaciones de whitening |

LoRA merece una mención especial. Realiza fine-tuning de modelos de lenguaje grandes descomponiendo las actualizaciones de pesos en matrices de bajo rango. En lugar de actualizar una matriz de pesos de 4096x4096 (16M de parámetros), LoRA actualiza dos matrices de tamaño 4096x16 y 16x4096 (131K de parámetros). La restricción de rango 16 significa que LoRA asume que la actualización de pesos vive en un subespacio de 16 dimensiones del espacio completo de 4096 dimensiones. Eso es álgebra lineal haciendo trabajo real.

## Ejercicios

1. Implementa `Vector.angle_between(other)` que devuelva el ángulo en grados entre dos vectores
2. Crea una matriz de escalado 2D que duplique la coordenada x y triplique la coordenada y, y luego aplícala al vector [1, 1]
3. Dados 5 vectores aleatorios similares a palabras (dimensión 50), encuentra los dos más similares usando similitud coseno
4. Verifica que la salida de Gram-Schmidt sea verdaderamente ortonormal: comprueba que cada par tenga producto punto 0 y cada vector magnitud 1
5. Crea una matriz 3x3 de rango 2. Verifícalo usando el método `rank()`. Luego explica qué objeto geométrico generan las columnas.
6. Proyecta el vector [1, 2, 3] sobre [1, 1, 1]. ¿Qué representa geométricamente el resultado?

### Pistas

**Ejercicio 1.** Parte de `cosine_similarity`, mantén el valor entre -1 y 1, luego toma el arcocoseno y convierte radianes a grados. Comprueba que `Vector([1, 0])` y `Vector([0, 1])` dan 90 y que un vector consigo mismo da 0.

**Ejercicio 2.** Pon los dos factores de escala en la diagonal de una matriz 2x2 y pon 0 en las otras dos celdas. El resultado para [1, 1] debe ser [2, 3].

**Ejercicio 3.** Calcula la similitud coseno para cada par de los 5 vectores (10 pares) y quédate con el valor más grande. Comprueba primero tu bucle con un vector contra sí mismo, que debe dar 1.

**Ejercicio 4.** Usa `gram_schmidt` sobre tres vectores independientes, luego calcula `dot` para cada par y `magnitude` para cada vector. Compara con una tolerancia como `1e-9`, porque el punto flotante no da ceros exactos.

**Ejercicio 5.** Haz que la tercera fila o columna sea la suma de las dos primeras, de modo que una dirección se repita. `rank()` debe devolver 2, y las columnas generan entonces un plano que pasa por el origen.

**Ejercicio 6.** Calcula la escala $\frac{a \cdot b}{b \cdot b}$ y multiplica $b$ por ella, o llama a `project_onto`. Comprueba que el residuo $a$ menos la proyección tiene producto punto 0 con [1, 1, 1].

## Términos Clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Vector | "Una flecha" | Una lista de números que representa un punto o dirección en un espacio n-dimensional |
| Matriz | "Una tabla de números" | Una transformación que mapea vectores de un espacio a otro |
| Producto punto | "Multiplicar y sumar" | Una medida de cuán alineados están dos vectores -- el núcleo de la búsqueda por similitud |
| Embedding | "Algo de magia de IA" | Un vector que representa el significado de algo (palabra, imagen, usuario) |
| Independencia lineal | "No se solapan" | Ningún vector del conjunto puede escribirse como combinación de los demás |
| Rango | "Cuántas dimensiones" | El número de columnas (o filas) linealmente independientes en una matriz |
| Proyección | "La sombra" | La componente de un vector en la dirección de otro |
| Base | "Los ejes de coordenadas" | Un conjunto mínimo de vectores independientes que generan el espacio |
| Ortonormal | "Vectores unitarios perpendiculares" | Vectores mutuamente perpendiculares y con longitud 1 cada uno |

## Resumen

| Fórmula | Significado |
|---------|---------|
| $a \cdot b = \sum_i a_i b_i$ | Producto punto. Mide la alineación y es el núcleo de las puntuaciones de atención y la similitud coseno |
| $\cos\theta = \frac{a \cdot b}{\lvert a\rvert \lvert b\rvert}$ | Ángulo entre vectores. 1 es la misma dirección, 0 es ortogonal |
| $\lvert a\rvert = \sqrt{a \cdot a}$ | Magnitud del vector (longitud) |
| $y = Ax, y_i = \sum_j A_{ij} x_j$ | Producto matriz-vector. Una capa de red neuronal lo aplica a cada entrada |
| $\text{proj}_b a = \frac{a \cdot b}{b \cdot b} b$ | Proyección de $a$ sobre $b$, la parte de $a$ a lo largo de $b$ |
| $b^\perp = a - \text{proj}_b a$ | Componente de $a$ perpendicular a $b$, usada en Gram-Schmidt |
| $\text{rank}(A) \leq \min(m,n)$ | Rango, el número de columnas independientes. Decide si $Ax = b$ tiene solución |
| $\Delta W = BA$, $B$ es 4096×16, $A$ es 16×4096 | Actualización de bajo rango. LoRA reemplaza una actualización de 4096×4096 (16M de parámetros) con dos factores de rango 16 (131K de parámetros) |
| Base ortonormal: $\lvert v_i\rvert = 1, v_i \cdot v_j = 0$ | Transformaciones estables y reversibles, como el whitening y la descomposición QR |