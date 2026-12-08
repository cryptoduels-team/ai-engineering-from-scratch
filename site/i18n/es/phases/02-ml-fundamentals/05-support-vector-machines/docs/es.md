# Máquinas de Vectores de Soporte

> Encuentra la calle más ancha entre dos clases. Esa es toda la idea.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 1 (Lecciones 08 Optimización, 14 Normas y Distancias, 18 Optimización Convexa)
**Time:** ~90 minutos

## Objetivos de Aprendizaje

- Implementar una SVM lineal desde cero usando hinge loss y descenso de gradiente sobre la formulación primal
- Explicar el principio del margen máximo e identificar los vectores de soporte a partir de un modelo entrenado
- Comparar los kernels lineal, polinómico y RBF, y explicar cómo el truco del kernel evita el mapeo explícito a alta dimensión
- Evaluar el compromiso controlado por el parámetro C entre el ancho del margen y los errores de clasificación

## El Problema

Tienes dos clases de puntos de datos y necesitas trazar una recta (o un hiperplano) que las separe. Infinitas rectas podrían servir. ¿Cuál eliges?

La de mayor margen. El margen es la distancia entre la frontera de decisión y los puntos de datos más cercanos de cada lado. Un margen más ancho significa que el clasificador decide con más seguridad y generaliza mejor a datos no vistos.

Esta intuición conduce a las Máquinas de Vectores de Soporte, uno de los algoritmos matemáticamente más elegantes del ML. Las SVM fueron el método de clasificación dominante antes del aprendizaje profundo y siguen siendo la mejor opción para conjuntos de datos pequeños, datos de alta dimensión y problemas donde necesitas un modelo fundamentado, bien comprendido y con garantías teóricas.

Las SVM se conectan directamente con la Fase 1: la optimización es convexa (Lección 18), el margen se mide con normas (Lección 14) y el truco del kernel aprovecha los productos punto para manejar fronteras no lineales sin calcular nunca en el espacio de alta dimensión.

## El Concepto

### El clasificador de margen máximo

Dados datos linealmente separables con etiquetas $y_i \in \lbrace -1, +1 \rbrace$ y vectores de características $x_i$, queremos un hiperplano $w^T x + b = 0$ que separe las clases.

La distancia de un punto $x_i$ al hiperplano es:

```math
\text{distance} = \frac{\lvert w^T x_i + b \rvert}{\lVert w \rVert}
```

Para un punto correctamente clasificado: $y_i (w^T x_i + b) > 0$. El margen es el doble de la distancia del hiperplano al punto más cercano de cada lado.

```mermaid
graph LR
    subgraph Margin
        direction TB
        A["w^T x + b = +1"] ~~~ B["w^T x + b = 0"] ~~~ C["w^T x + b = -1"]
    end
    D["+ class points"] --> A
    E["- class points"] --> C
    B --- F["Decision boundary"]
```

El problema de optimización:

```math
\begin{aligned}
\text{maximize} \quad & \frac{2}{\lVert w \rVert} \quad \text{(the margin width)} \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 \quad \text{for all } i
\end{aligned}
```

De manera equivalente (minimizar $\lVert w \rVert^2$ es más fácil de optimizar):

```math
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 \quad \text{for all } i
\end{aligned}
```

Este es un programa cuadrático convexo. Tiene una única solución global. Los puntos de datos que se sitúan exactamente sobre los límites del margen (donde $y_i (w^T x_i + b) = 1$) son los vectores de soporte. Son los únicos puntos que determinan la frontera de decisión. Mueve o elimina cualquier punto que no sea vector de soporte, y la frontera no cambia.

### Vectores de soporte: los pocos críticos

```mermaid
graph TD
    subgraph Classification
        SV1["Support Vector (+ class)<br>y(w'x+b) = 1"] --- DB["Decision Boundary<br>w'x+b = 0"]
        DB --- SV2["Support Vector (- class)<br>y(w'x+b) = 1"]
    end
    O1["Other + points<br>(do not affect boundary)"] -.-> SV1
    O2["Other - points<br>(do not affect boundary)"] -.-> SV2
```

La mayoría de los puntos de entrenamiento son irrelevantes. Solo importan los vectores de soporte. Por eso las SVM son eficientes en memoria a la hora de predecir: solo necesitas almacenar los vectores de soporte, no todo el conjunto de entrenamiento.

El número de vectores de soporte también proporciona una cota del error de generalización. Menos vectores de soporte en relación con el tamaño del conjunto de datos implica mejor generalización.

### Margen suave: manejar el ruido con el parámetro C

Los datos reales rara vez son perfectamente separables. Algunos puntos pueden quedar del lado equivocado de la frontera, o dentro del margen. La formulación de margen suave permite violaciones introduciendo variables de holgura.

```math
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 + C \sum_i \xi_i \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 - \xi_i \\
& \xi_i \ge 0 \quad \text{for all } i
\end{aligned}
```

La variable de holgura $\xi_i$ mide cuánto viola el margen el punto $i$. $C$ controla el compromiso:

| Valor de $C$ | Comportamiento |
|---------|----------|
| $C$ grande | Penaliza fuertemente las violaciones. Margen estrecho, menos clasificaciones erróneas. Sobreajusta |
| $C$ pequeño | Permite más violaciones. Margen ancho, más clasificaciones erróneas. Subajusta |

$C$ es la intensidad de regularización, invertida. $C$ grande = menos regularización. $C$ pequeño = más regularización.

### Hinge loss: la función de pérdida de la SVM

La SVM de margen suave puede reescribirse como una optimización sin restricciones:

```math
\text{minimize} \quad \frac{1}{2} \lVert w \rVert^2 + C \sum_i \max(0, 1 - y_i (w^T x_i + b))
```

El término $\max(0, 1 - y_i f(x_i))$ es el hinge loss. Vale cero cuando el punto está correctamente clasificado y más allá del margen. Es lineal cuando el punto está dentro del margen o mal clasificado.

```
Hinge loss for a single point:

loss
  |
  | \
  |  \
  |   \
  |    \
  |     \_______________
  |
  +-----|-----|-------->  y * f(x)
       0     1

Zero loss when y*f(x) >= 1 (correctly classified, outside margin).
Linear penalty when y*f(x) < 1.
```

Compara con la pérdida logística (regresión logística):

```math
\begin{aligned}
\text{Hinge:} \quad & \max(0, 1 - y f(x)) && \text{Hard cutoff at margin} \\
\text{Logistic:} \quad & \log(1 + \exp(-y f(x))) && \text{Smooth, never exactly zero}
\end{aligned}
```

El hinge loss produce soluciones dispersas (solo los vectores de soporte tienen contribución distinta de cero). La pérdida logística usa todos los puntos de datos. Esto hace que las SVM sean más eficientes en memoria a la hora de predecir.

### Entrenamiento de una SVM lineal con descenso de gradiente

Puedes entrenar una SVM lineal usando descenso de gradiente sobre el hinge loss más regularización L2, sin resolver el QP con restricciones:

```math
\begin{aligned}
& L(w, b) = \frac{\lambda}{2} \lVert w \rVert^2 + \frac{1}{n} \sum_i \max(0, 1 - y_i (w^T x_i + b)) \\[6pt]
& \text{Gradient with respect to } w\text{:} \\
& \quad \text{If } y_i (w^T x_i + b) \ge 1\text{:} \quad \frac{\partial L}{\partial w} = \lambda w \\
& \quad \text{If } y_i (w^T x_i + b) < 1\text{:} \quad \frac{\partial L}{\partial w} = \lambda w - y_i x_i \\[6pt]
& \text{Gradient with respect to } b\text{:} \\
& \quad \text{If } y_i (w^T x_i + b) \ge 1\text{:} \quad \frac{\partial L}{\partial b} = 0 \\
& \quad \text{If } y_i (w^T x_i + b) < 1\text{:} \quad \frac{\partial L}{\partial b} = -y_i
\end{aligned}
```

Esto se llama la formulación primal. Se ejecuta en $O(n \cdot d)$ por época, donde $n$ es el número de muestras y $d$ el número de características. Para datos grandes, dispersos y de alta dimensión (clasificación de texto), esto es rápido.

### La formulación dual y el truco del kernel

El dual lagrangiano del problema de la SVM (de la Lección 18 de la Fase 1, condiciones KKT) es:

```math
\begin{aligned}
\text{maximize} \quad & \sum_i \alpha_i - \frac{1}{2} \sum_{i,j} \alpha_i \alpha_j y_i y_j (x_i \cdot x_j) \\
\text{subject to} \quad & 0 \le \alpha_i \le C \\
& \sum_i \alpha_i y_i = 0
\end{aligned}
```

El dual solo involucra productos punto $x_i \cdot x_j$ entre puntos de datos. Esa es la observación clave. Sustituye cada producto punto por una función kernel $K(x_i, x_j)$ y la SVM puede aprender fronteras no lineales sin calcular jamás la transformación explícitamente.

```math
\begin{aligned}
\text{Linear kernel:} \quad & K(x, z) = x \cdot z \\
\text{Polynomial kernel:} \quad & K(x, z) = (x \cdot z + c)^d \\
\text{RBF (Gaussian):} \quad & K(x, z) = \exp(-\gamma \lVert x - z \rVert^2)
\end{aligned}
```

El kernel RBF mapea los datos a un espacio de dimensión infinita. Los puntos cercanos en el espacio de entrada tienen un valor de kernel cercano a 1. Los puntos muy alejados tienen un valor de kernel cercano a 0. Puede aprender cualquier frontera de decisión suave.

```mermaid
graph LR
    subgraph "Input Space (not separable)"
        A["Data points in 2D<br>circular boundary"]
    end
    subgraph "Feature Space (separable)"
        B["Data points in higher dim<br>linear boundary"]
    end
    A -->|"Kernel trick<br>K(x,z) = phi(x).phi(z)"| B
```

El truco del kernel calcula el producto punto en el espacio de alta dimensión sin necesidad de ir nunca allí. Para el kernel polinómico de grado $d$ en $D$ dimensiones, el espacio de características explícito tiene $O(D^d)$ dimensiones. Pero $K(x, z)$ se calcula en tiempo $O(D)$.

### SVM para regresión (SVR)

La Regresión de Vectores de Soporte ajusta un tubo de ancho $\epsilon$ alrededor de los datos. Los puntos dentro del tubo tienen pérdida cero. Los puntos fuera del tubo se penalizan linealmente.

```math
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 + C \sum_i (\xi_i + \xi_i^*) \\
\text{subject to} \quad & y_i - (w^T x_i + b) \le \epsilon + \xi_i \\
& (w^T x_i + b) - y_i \le \epsilon + \xi_i^* \\
& \xi_i, \xi_i^* \ge 0
\end{aligned}
```

El parámetro $\epsilon$ controla el ancho del tubo. Tubo más ancho = menos vectores de soporte = ajuste más suave. Tubo más estrecho = más vectores de soporte = ajuste más ceñido.

### Por qué las SVM perdieron ante el aprendizaje profundo (y cuándo todavía ganan)

Las SVM dominaron el ML desde finales de los años 90 hasta principios de la década de 2010. El aprendizaje profundo las superó por varias razones:

| Factor | SVM | Aprendizaje profundo |
|--------|------|---------------|
| Ingeniería de características | La requiere | Aprende las características |
| Escalabilidad | $O(n^2)$ a $O(n^3)$ para el kernel | $O(n)$ por época con SGD |
| Imagen/texto/audio | Requiere características diseñadas a mano | Aprende de datos sin procesar |
| Grandes conjuntos (>100k) | Lento | Escala bien |
| Aceleración GPU | Beneficio limitado | Aumento masivo de velocidad |

Las SVM siguen ganando en estas situaciones:
- Conjuntos de datos pequeños (de cientos a pocos miles de muestras)
- Datos dispersos de alta dimensión (texto con características TF-IDF)
- Cuando necesitas garantías matemáticas (cotas del margen)
- Cuando el tiempo de entrenamiento debe ser mínimo (la SVM lineal es muy rápida)
- Clasificación binaria con estructura de margen clara
- Detección de anomalías (one-class SVM)

```figure
svm-margin
```

## Constrúyelo

### Paso 1: Hinge loss y gradiente

La base. Calcula el hinge loss de un lote y su gradiente.

```python
def hinge_loss(X, y, w, b):
    n = len(X)
    total_loss = 0.0
    for i in range(n):
        margin = y[i] * (dot(w, X[i]) + b)
        total_loss += max(0.0, 1.0 - margin)
    return total_loss / n
```

### Paso 2: SVM lineal mediante descenso de gradiente

Entrena minimizando el hinge loss regularizado. No se necesita un solver de QP.

```python
class LinearSVM:
    def __init__(self, lr=0.001, lambda_param=0.01, n_epochs=1000):
        self.lr = lr
        self.lambda_param = lambda_param
        self.n_epochs = n_epochs
        self.w = None
        self.b = 0.0

    def fit(self, X, y):
        n_features = len(X[0])
        self.w = [0.0] * n_features
        self.b = 0.0

        for epoch in range(self.n_epochs):
            for i in range(len(X)):
                margin = y[i] * (dot(self.w, X[i]) + self.b)
                if margin >= 1:
                    self.w = [wj - self.lr * self.lambda_param * wj
                              for wj in self.w]
                else:
                    self.w = [wj - self.lr * (self.lambda_param * wj - y[i] * X[i][j])
                              for j, wj in enumerate(self.w)]
                    self.b -= self.lr * (-y[i])

    def predict(self, X):
        return [1 if dot(self.w, x) + self.b >= 0 else -1 for x in X]
```

### Paso 3: Funciones kernel

Implementa los kernels lineal, polinómico y RBF.

```python
def linear_kernel(x, z):
    return dot(x, z)

def polynomial_kernel(x, z, degree=3, c=1.0):
    return (dot(x, z) + c) ** degree

def rbf_kernel(x, z, gamma=0.5):
    diff = [xi - zi for xi, zi in zip(x, z)]
    return math.exp(-gamma * dot(diff, diff))
```

### Paso 4: Identificación del margen y los vectores de soporte

Tras el entrenamiento, identifica qué puntos son vectores de soporte y calcula el ancho del margen.

```python
def find_support_vectors(X, y, w, b, tol=1e-3):
    support_vectors = []
    for i in range(len(X)):
        margin = y[i] * (dot(w, X[i]) + b)
        if abs(margin - 1.0) < tol:
            support_vectors.append(i)
    return support_vectors
```

Consulta `code/svm.py` para la implementación completa con todas las demos.

## Úsalo

Con scikit-learn:

```python
from sklearn.svm import SVC, LinearSVC, SVR
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("svm", SVC(kernel="rbf", C=1.0, gamma="scale")),
])
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.4f}")
print(f"Support vectors: {clf['svm'].n_support_}")
```

Importante: escala siempre tus características antes de entrenar una SVM. Las SVM son sensibles a las magnitudes de las características porque el margen depende de $\lVert w \rVert$, y las características sin escalar distorsionan la geometría.

Para conjuntos de datos grandes, usa `LinearSVC` (formulación primal, $O(n \cdot d)$ por época, lineal en $n$) en lugar de `SVC` (formulación dual, $O(n^2)$ a $O(n^3){}$):

```python
from sklearn.svm import LinearSVC

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("svm", LinearSVC(C=1.0, max_iter=10000)),
])
```

## Ejercicios

1. Genera un conjunto de datos 2D linealmente separable. Entrena tu LinearSVM e identifica los vectores de soporte. Verifica que los vectores de soporte son los puntos más cercanos a la frontera de decisión.

2. Varía $C$ de 0.001 a 1000 en un conjunto de datos con ruido. Grafica la frontera de decisión para cada valor de $C$. Observa la transición desde margen ancho (subajuste) hasta margen estrecho (sobreajuste).

3. Crea un conjunto de datos donde las fronteras de clase sean circulares (no lineales). Muestra que una SVM lineal falla. Calcula la matriz del kernel RBF y muestra que las clases se vuelven separables en el espacio de características inducido por el kernel.

4. Compara el hinge loss frente a la pérdida logística en el mismo conjunto de datos. Entrena una SVM lineal y una regresión logística. Cuenta cuántos puntos de entrenamiento contribuyen a la frontera de decisión de cada modelo (vectores de soporte frente a todos los puntos).

5. Implementa SVR (pérdida épsilon-insensible). Ajústala a $y = \sin(x) + \text{noise}$. Grafica el tubo épsilon alrededor de las predicciones y resalta los vectores de soporte (los puntos fuera del tubo).

## Términos Clave

| Término | Lo que realmente significa |
|------|----------------------|
| Vectores de soporte | Los puntos de entrenamiento más cercanos a la frontera de decisión. Los únicos puntos que determinan el hiperplano |
| Margen | La distancia entre la frontera de decisión y los vectores de soporte más cercanos. Las SVM lo maximizan |
| Hinge loss | $\max(0, 1 - y f(x))$. Cero cuando está correctamente clasificado y fuera del margen. Penalización lineal en caso contrario |
| Parámetro C | Compromiso entre el ancho del margen y los errores de clasificación. $C$ grande = margen estrecho, $C$ pequeño = margen ancho |
| Margen suave | Formulación de la SVM que permite violaciones del margen mediante variables de holgura. Maneja datos no separables |
| Truco del kernel | Calcular productos punto en un espacio de características de alta dimensión sin mapear explícitamente a ese espacio |
| Kernel lineal | $K(x, z) = x \cdot z$. Equivalente al producto punto estándar. Para datos linealmente separables |
| Kernel RBF | $K(x, z) = \exp(-\gamma \Vert x-z \Vert^2)$. Mapea a infinitas dimensiones. Aprende cualquier frontera suave |
| Kernel polinómico | $K(x, z) = (x \cdot z + c)^d$. Mapea a un espacio de características de combinaciones polinómicas |
| Formulación dual | Reformulación del problema de la SVM que depende solo de los productos punto entre puntos de datos. Permite usar kernels |
| SVR | Regresión de Vectores de Soporte (Support Vector Regression). Ajusta un tubo épsilon alrededor de los datos. Los puntos dentro del tubo tienen pérdida cero |
| Variables de holgura | $\xi_i$: mide cuánto viola el margen un punto. Cero para los puntos correctamente clasificados fuera del margen |
| Margen máximo | El principio de elegir el hiperplano que maximiza la distancia a los puntos más cercanos de cada clase |

## Lecturas Adicionales

- [Vapnik: The Nature of Statistical Learning Theory (1995)](https://link.springer.com/book/10.1007/978-1-4757-3264-1) - el texto fundamental sobre SVM y aprendizaje estadístico
- [Cortes & Vapnik: Support-vector networks (1995)](https://link.springer.com/article/10.1007/BF00994018) - el artículo original de las SVM
- [Platt: Sequential Minimal Optimization (1998)](https://www.microsoft.com/en-us/research/publication/sequential-minimal-optimization-a-fast-algorithm-for-training-support-vector-machines/) - el algoritmo SMO que hizo práctico el entrenamiento de las SVM
- [Documentación de SVM de scikit-learn](https://scikit-learn.org/stable/modules/svm.html) - guía práctica con detalles de implementación
- [LIBSVM: A Library for Support Vector Machines](https://www.csie.ntu.edu.tw/~cjlin/libsvm/) - la biblioteca en C++ detrás de la mayoría de las implementaciones de SVM