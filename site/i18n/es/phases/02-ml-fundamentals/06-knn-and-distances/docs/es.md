# K Vecinos Más Cercanos y Distancias

> Guárdalo todo. Predice mirando a tus vecinos. El algoritmo más simple que realmente funciona.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1 (Lección 14 Normas y Distancias)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar clasificación y regresión KNN desde cero con K configurable y votación ponderada por distancia
- Comparar las métricas de distancia L1, L2, coseno y Minkowski, y seleccionar la apropiada para un tipo de datos dado
- Explicar la maldición de la dimensionalidad y demostrar por qué KNN se degrada en espacios de alta dimensión
- Construir un KD-tree para búsqueda eficiente de vecinos más cercanos y analizar cuándo supera a la fuerza bruta

## El problema

Tienes un conjunto de datos. Llega un nuevo punto de datos. Necesitas clasificarlo o predecir su valor. En lugar de aprender parámetros a partir de los datos (como la regresión lineal o las SVM), simplemente encuentras los K puntos de entrenamiento más cercanos al nuevo punto y dejas que voten.

Esto es K vecinos más cercanos (KNN). No hay fase de entrenamiento. No hay parámetros que aprender. No hay función de pérdida que minimizar. Almacenas el conjunto de entrenamiento completo y calculas las distancias en el momento de la predicción.

Suena demasiado simple para funcionar. Pero KNN es sorprendentemente competitivo en muchos problemas, especialmente con conjuntos de datos pequeños o medianos, y comprenderlo en profundidad revela conceptos fundamentales: la elección de la métrica de distancia (que conecta con la Lección 14 de la Fase 1), la maldición de la dimensionalidad y la diferencia entre aprendizaje perezoso (lazy) y aprendizaje ávido (eager).

KNN también aparece en todas partes en la IA moderna, solo que con otros nombres. Las bases de datos vectoriales realizan búsquedas KNN sobre embeddings. La generación aumentada por recuperación (RAG) encuentra los K fragmentos de documentos más cercanos. Los sistemas de recomendación encuentran usuarios o ítems similares. El algoritmo es el mismo. La escala y las estructuras de datos son distintas.

## El concepto

### Cómo funciona KNN

Dado un conjunto de datos de puntos etiquetados y un nuevo punto de consulta:

1. Calcula la distancia desde la consulta hasta cada punto del conjunto de datos
2. Ordena por distancia
3. Toma los K puntos más cercanos
4. Para clasificación: voto por mayoría entre los K vecinos
5. Para regresión: promedio (o promedio ponderado) de los valores de los K vecinos

```mermaid
graph TD
    Q["Query point ?"] --> D["Compute distances<br>to all training points"]
    D --> S["Sort by distance"]
    S --> K["Select K nearest"]
    K --> C{"Classification<br>or Regression?"}
    C -->|Classification| V["Majority vote"]
    C -->|Regression| A["Average values"]
    V --> P["Prediction"]
    A --> P
```

Ese es todo el algoritmo. No hay ajuste. No hay descenso de gradiente. No hay épocas.

### Elegir K

K es el único hiperparámetro. Controla el compromiso entre sesgo y varianza:

| K | Comportamiento |
|---|----------|
| $K = 1$ | La frontera de decisión sigue cada punto. Error de entrenamiento cero. Varianza alta. Sobreajusta |
| K pequeño (3-5) | Sensible a la estructura local. Puede capturar fronteras complejas |
| K grande | Fronteras más suaves. Más robusto al ruido. Puede subajustar |
| $K = N$ | Predice la clase mayoritaria para cada punto. Sesgo máximo |

Un punto de partida habitual es $K = \sqrt{N}$ para un conjunto de datos de $N$ puntos. Usa una K impar para clasificación binaria y así evitar empates.

```mermaid
graph LR
    subgraph "K=1 (overfitting)"
        A["Jagged boundary<br>follows every point"]
    end
    subgraph "K=15 (good)"
        B["Smooth boundary<br>captures true pattern"]
    end
    subgraph "K=N (underfitting)"
        C["Flat boundary<br>predicts majority class"]
    end
    A -->|"increase K"| B -->|"increase K"| C
```

### Métricas de distancia

La función de distancia define qué significa "cerca". Métricas distintas producen vecinos distintos y predicciones distintas.

**L2 (euclidiana)** es la opción por defecto. Distancia en línea recta.

```math
d(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
```

Es sensible a la escala de las características. Estandariza siempre las características antes de usar L2 con KNN.

**L1 (Manhattan)** suma las diferencias en valor absoluto. Es más robusta a los valores atípicos que L2 porque no eleva las diferencias al cuadrado.

```math
d(a, b) = \sum_i \lvert a_i - b_i \rvert
```

**La distancia coseno** mide el ángulo entre vectores, ignorando la magnitud. Es esencial para texto y datos de embeddings.

```math
d(a, b) = 1 - \frac{a \cdot b}{\lVert a \rVert \, \lVert b \rVert}
```

**Minkowski** generaliza L1 y L2 con el parámetro $p$.

```math
\begin{aligned}
& d(a, b) = \left( \sum_i \lvert a_i - b_i \rvert^p \right)^{1/p} \\[6pt]
& p=1\text{: Manhattan} \\
& p=2\text{: Euclidean} \\
& p \to \infty\text{: Chebyshev (max absolute difference)}
\end{aligned}
```

Qué métrica usar depende de los datos:

| Tipo de datos | Mejor métrica | Por qué |
|-----------|------------|-----|
| Características numéricas, escala similar | L2 (euclidiana) | Por defecto, funciona para datos espaciales |
| Características numéricas, valores atípicos | L1 (Manhattan) | Robusta, no amplifica las diferencias grandes |
| Embeddings de texto | Coseno | La magnitud es ruido, la dirección es el significado |
| Dispersos de alta dimensión | Coseno o L1 | L2 sufre la maldición de la dimensionalidad |
| Tipos mixtos | Distancia personalizada | Combina métricas según el tipo de característica |

### KNN ponderado

El KNN estándar da el mismo peso a los K vecinos. Pero un vecino a distancia 0.1 debería importar más que uno a distancia 5.0.

**El KNN ponderado por distancia** asigna a cada vecino un peso inversamente proporcional a su distancia:

```math
\begin{aligned}
& \text{weight}_i = \frac{1}{\text{distance}_i + \epsilon} \\[6pt]
& \text{For classification: weighted vote} \\
& \text{For regression: weighted average} = \frac{\sum_i w_i y_i}{\sum_i w_i}
\end{aligned}
```

El $\epsilon$ evita la división por cero cuando un punto de consulta coincide exactamente con un punto de entrenamiento.

El KNN ponderado es menos sensible a la elección de K porque los vecinos lejanos contribuyen muy poco de todos modos.

### La maldición de la dimensionalidad

El rendimiento de KNN se degrada en dimensiones altas. No es una preocupación vaga: es un hecho matemático.

**Problema 1: las distancias convergen.** A medida que aumenta la dimensionalidad, la razón entre la distancia máxima y la distancia mínima tiende a 1. Todos los puntos se vuelven igual de "lejanos" respecto a la consulta.

```
In d dimensions, for random uniform points:

d=2:    max_dist / min_dist = varies widely
d=100:  max_dist / min_dist ~ 1.01
d=1000: max_dist / min_dist ~ 1.001

When all distances are nearly equal, "nearest" is meaningless.
```

**Problema 2: el volumen explota.** Para capturar K vecinos dentro de una fracción fija de los datos, necesitas extender el radio de búsqueda hasta cubrir una fracción mucho mayor del espacio de características. El "vecindario" en dimensiones altas abarca la mayor parte del espacio.

**Problema 3: las esquinas dominan.** En un hipercubo unitario en d dimensiones, la mayor parte del volumen se concentra cerca de las esquinas, no del centro. Una esfera inscrita en el cubo contiene una fracción del volumen que tiende a cero a medida que d crece.

Consecuencia práctica: KNN funciona bien hasta unas 20-50 características. Más allá de eso, necesitas reducción de dimensionalidad (PCA, UMAP, t-SNE) antes de aplicar KNN, o usar estructuras de búsqueda basadas en árboles que aprovechen la dimensionalidad intrínseca más baja de los datos.

### KD-trees: búsqueda rápida de vecinos más cercanos

El KNN por fuerza bruta calcula la distancia desde la consulta hasta cada punto de entrenamiento. Eso es $O(n \cdot d)$ por consulta. Para conjuntos de datos grandes, es demasiado lento.

Un KD-tree particiona recursivamente el espacio a lo largo de los ejes de las características. En cada nivel, divide por una dimensión en el valor de la mediana.

```mermaid
graph TD
    R["Split on x1 at 5.0"] -->|"x1 <= 5.0"| L["Split on x2 at 3.0"]
    R -->|"x1 > 5.0"| RR["Split on x2 at 7.0"]
    L -->|"x2 <= 3.0"| LL["Leaf: 3 points"]
    L -->|"x2 > 3.0"| LR["Leaf: 4 points"]
    RR -->|"x2 <= 7.0"| RL["Leaf: 2 points"]
    RR -->|"x2 > 7.0"| RRR["Leaf: 5 points"]
```

Para encontrar el vecino más cercano, recorre el árbol hasta la hoja que contiene la consulta y luego retrocede, comprobando las particiones vecinas solo si podrían contener puntos más cercanos.

Tiempo promedio de consulta: $O(\log n)$ para dimensiones bajas. Pero los KD-trees se degradan a $O(n)$ en dimensiones altas ($d > 20$) porque el retroceso descarta cada vez menos ramas.

### Ball trees: mejores para dimensiones moderadas

Los ball trees particionan los datos en hiperesferas anidadas en lugar de cajas alineadas con los ejes. Cada nodo define una bola (centro + radio) que contiene todos los puntos de ese subárbol.

Ventajas frente a los KD-trees:
- Funcionan mejor en dimensiones moderadas (hasta ~50)
- Manejan estructuras no alineadas con los ejes
- Volúmenes envolventes más ajustados significan que se podan más ramas durante la búsqueda

Tanto los KD-trees como los ball trees son algoritmos exactos. Para búsquedas realmente a gran escala (millones de puntos, cientos de dimensiones), se usan en su lugar métodos de vecinos más cercanos aproximados (HNSW, IVF, cuantización de producto). Esto se cubre en la Lección 14 de la Fase 1.

### Aprendizaje perezoso (lazy) frente a aprendizaje ávido (eager)

KNN es un aprendiz perezoso: no realiza ningún trabajo en el entrenamiento y todo el trabajo en la predicción. La mayoría de los demás algoritmos (regresión lineal, SVM, redes neuronales) son aprendices ávidos: hacen un cálculo intensivo en el entrenamiento para construir un modelo compacto, y luego las predicciones son rápidas.

| Aspecto | Perezoso (KNN) | Ávido (SVM, red neuronal) |
|--------|------------|------------------------|
| Tiempo de entrenamiento | $O(1)$ solo almacenar los datos | $O(n \cdot \text{epochs})$ |
| Tiempo de predicción | $O(n \cdot d)$ por consulta | $O(d)$ o $O(\text{parameters})$ |
| Memoria en la predicción | Almacena todo el conjunto de entrenamiento | Solo almacena los parámetros del modelo |
| Se adapta a datos nuevos | Añade puntos al instante | Reentrena el modelo |
| Frontera de decisión | Implícita, calculada sobre la marcha | Explícita, fija tras el entrenamiento |

El aprendizaje perezoso es ideal cuando:
- El conjunto de datos cambia con frecuencia (añadir o quitar puntos sin reentrenar)
- Necesitas predicciones para muy pocas consultas
- Quieres tiempo de entrenamiento cero
- El conjunto de datos es lo bastante pequeño para que la búsqueda por fuerza bruta sea rápida

### KNN para regresión

En lugar del voto por mayoría, el KNN para regresión promedia los valores objetivo de los K vecinos.

```math
\begin{aligned}
& \text{prediction} = \frac{1}{K} \sum_{i \in K \text{ nearest neighbors}} y_i \\[6pt]
& \text{Or with distance weighting:} \\
& \text{prediction} = \frac{\sum_i w_i y_i}{\sum_i w_i} \quad \text{where } w_i = \frac{1}{\text{distance}_i + \epsilon}
\end{aligned}
```

La regresión KNN produce predicciones constantes por tramos (o suaves por tramos, con ponderación). No puede extrapolar más allá del rango de los datos de entrenamiento. Si los objetivos de entrenamiento están todos entre 0 y 100, KNN nunca predecirá 200.

```figure
knn-smoothness
```

## Constrúyelo

### Paso 1: Funciones de distancia

Implementa las distancias L1, L2, coseno y Minkowski. Estas se conectan directamente con la Lección 14 de la Fase 1.

```python
import math

def l2_distance(a, b):
    return math.sqrt(sum((ai - bi) ** 2 for ai, bi in zip(a, b)))

def l1_distance(a, b):
    return sum(abs(ai - bi) for ai, bi in zip(a, b))

def cosine_distance(a, b):
    dot_val = sum(ai * bi for ai, bi in zip(a, b))
    norm_a = math.sqrt(sum(ai ** 2 for ai in a))
    norm_b = math.sqrt(sum(bi ** 2 for bi in b))
    if norm_a == 0 or norm_b == 0:
        return 1.0
    return 1.0 - dot_val / (norm_a * norm_b)

def minkowski_distance(a, b, p=2):
    if p == float('inf'):
        return max(abs(ai - bi) for ai, bi in zip(a, b))
    return sum(abs(ai - bi) ** p for ai, bi in zip(a, b)) ** (1 / p)
```

### Paso 2: Clasificador y regresor KNN

Construye el KNN completo con K configurable, métrica de distancia y ponderación por distancia opcional.

```python
class KNN:
    def __init__(self, k=5, distance_fn=l2_distance, weighted=False,
                 task="classification"):
        self.k = k
        self.distance_fn = distance_fn
        self.weighted = weighted
        self.task = task
        self.X_train = None
        self.y_train = None

    def fit(self, X, y):
        self.X_train = X
        self.y_train = y

    def predict(self, X):
        return [self._predict_one(x) for x in X]
```

### Paso 3: KD-tree para búsqueda eficiente

Construye un KD-tree desde cero que divida recursivamente por la mediana de cada dimensión.

```python
class KDTree:
    def __init__(self, X, indices=None, depth=0):
        # Recursively partition the data
        self.axis = depth % len(X[0])
        # Split on median of the current axis
        ...

    def query(self, point, k=1):
        # Traverse to leaf, then backtrack
        ...
```

Consulta `code/knn.py` para la implementación completa con todos los métodos auxiliares y demos. `code/knn.ts` es un port a TypeScript con las mismas funciones y demos. Ejecútalo con `npx tsx code/knn.ts`.

### Paso 4: Escalado de características

KNN requiere el escalado de las características porque las distancias son sensibles a las magnitudes de estas. Una característica que va de 0 a 1000 dominará a una que va de 0 a 1.

```python
def standardize(X):
    n = len(X)
    d = len(X[0])
    means = [sum(X[i][j] for i in range(n)) / n for j in range(d)]
    stds = [
        max(1e-10, (sum((X[i][j] - means[j]) ** 2 for i in range(n)) / n) ** 0.5)
        for j in range(d)
    ]
    return [[((X[i][j] - means[j]) / stds[j]) for j in range(d)] for i in range(n)], means, stds
```

## Úsalo

Con scikit-learn:

```python
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("knn", KNeighborsClassifier(n_neighbors=5, metric="euclidean")),
])
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.4f}")
```

scikit-learn usa automáticamente KD-trees o ball trees cuando el conjunto de datos es lo bastante grande y la dimensionalidad lo bastante baja. Para datos de alta dimensión, recurre a la fuerza bruta. Puedes controlar esto con el parámetro `algorithm`.

Para búsqueda de vecinos más cercanos a gran escala (millones de vectores), usa FAISS, Annoy o una base de datos vectorial:

```python
import faiss

index = faiss.IndexFlatL2(dimension)
index.add(embeddings)
distances, indices = index.search(query_vectors, k=5)
```

## Ejercicios

1. Implementa la clasificación KNN en un conjunto de datos 2D con 3 clases. Dibuja la frontera de decisión para $K=1$, $K=5$, $K=15$ y $K=N$. Observa la transición del sobreajuste al subajuste.

2. Genera 1000 puntos aleatorios en 2, 5, 10, 50, 100 y 500 dimensiones. Para cada dimensionalidad, calcula la razón entre la distancia máxima por pares y la distancia mínima por pares. Dibuja la razón frente a la dimensionalidad para visualizar la maldición de la dimensionalidad.

3. Compara las distancias L1, L2 y coseno para KNN en un problema de clasificación de texto (usa vectores TF-IDF). ¿Qué métrica da la mejor precisión? ¿Por qué el coseno suele ganar con texto?

4. Implementa un KD-tree y mide el tiempo de consulta frente a la fuerza bruta para conjuntos de datos de 1k, 10k y 100k puntos en 2D, 10D y 50D. ¿A partir de qué dimensionalidad el KD-tree deja de ser más rápido que la fuerza bruta?

5. Construye un regresor KNN ponderado para $y = \sin(x) + \text{noise}$. Compáralo con el KNN sin ponderar para $K=3, 10, 30$. Demuestra que la ponderación produce predicciones más suaves, especialmente para K grandes.

## Términos clave

| Término | Qué significa en realidad |
|------|----------------------|
| K vecinos más cercanos | Algoritmo no paramétrico que predice encontrando los K puntos de entrenamiento más cercanos a una consulta |
| Aprendizaje perezoso | Sin cálculo en el tiempo de entrenamiento. Todo el trabajo ocurre en el tiempo de predicción. KNN es el ejemplo canónico |
| Aprendizaje ávido | Cálculo intensivo en el tiempo de entrenamiento para construir un modelo compacto. La mayoría de los algoritmos de ML son ávidos |
| Maldición de la dimensionalidad | En dimensiones altas, las distancias convergen y los vecindarios se expanden hasta cubrir la mayor parte del espacio, volviendo ineficaz el KNN |
| KD-tree | Árbol binario que particiona recursivamente el espacio a lo largo de los ejes de las características. $O(\log n)$ consultas en dimensiones bajas |
| Ball tree | Árbol de hiperesferas anidadas. Funciona mejor que los KD-trees en dimensiones moderadas (hasta ~50) |
| KNN ponderado | Vecinos ponderados inversamente por la distancia. Los vecinos más cercanos tienen mayor influencia en la predicción |
| Escalado de características | Normalizar las características a rangos comparables. Necesario para métodos basados en distancias como KNN |
| Voto por mayoría | Clasificación contando qué clase es la más común entre los K vecinos |
| Búsqueda por fuerza bruta | Calcular la distancia hasta cada punto de entrenamiento. $O(n \cdot d)$ por consulta. Exacta, pero lenta para $n$ grandes |
| Vecino más cercano aproximado | Algoritmos (HNSW, LSH, IVF) que encuentran los puntos aproximadamente más cercanos mucho más rápido que la búsqueda exacta |
| Diagrama de Voronoi | La partición del espacio donde cada región contiene todos los puntos más cercanos a un punto de entrenamiento que a cualquier otro. $K=1$ KNN produce fronteras de Voronoi |

## Lecturas recomendadas

- [Cover & Hart: Nearest Neighbor Pattern Classification (1967)](https://ieeexplore.ieee.org/document/1053964) - el artículo fundacional de KNN que demuestra que su tasa de error es como máximo el doble del óptimo de Bayes
- [Friedman, Bentley, Finkel: An Algorithm for Finding Best Matches in Logarithmic Expected Time (1977)](https://dl.acm.org/doi/10.1145/355744.355745) - el artículo original del KD-tree
- [Beyer et al.: When Is "Nearest Neighbor" Meaningful? (1999)](https://link.springer.com/chapter/10.1007/3-540-49257-7_15) - análisis formal de la maldición de la dimensionalidad aplicada a los vecinos más cercanos
- [scikit-learn Nearest Neighbors documentation](https://scikit-learn.org/stable/modules/neighbors.html) - guía práctica con selección de algoritmo
- [FAISS: A Library for Efficient Similarity Search](https://github.com/facebookresearch/faiss) - biblioteca de Meta para búsqueda aproximada de vecinos más cercanos a escala de miles de millones