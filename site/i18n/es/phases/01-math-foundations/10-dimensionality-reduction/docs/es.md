# Reducción de dimensionalidad

> Los datos de alta dimensionalidad tienen estructura. La encuentras mirando desde el ángulo correcto.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lecciones 01 (Intuición de álgebra lineal), 02 (Vectores, matrices y operaciones), 03 (Valores y vectores propios), 06 (Probabilidad y distribuciones)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar PCA desde cero: centrar los datos, calcular la matriz de covarianza, descomponer en valores y vectores propios, y proyectar
- Usar la razón de varianza explicada y el método del codo para elegir el número de componentes principales
- Comparar PCA, t-SNE y UMAP para visualizar dígitos de MNIST en 2D y explicar sus ventajas y desventajas
- Aplicar kernel PCA con un kernel RBF para separar estructuras de datos no lineales que el PCA estándar no puede manejar

## El problema

Tienes un conjunto de datos con 784 características por muestra. Quizá son valores de píxeles de dígitos manuscritos. Quizá son niveles de expresión génica. Quizá son señales de comportamiento de usuarios. No puedes visualizar 784 dimensiones. No puedes graficarlas. No puedes ni siquiera pensar en ellas.

Pero la mayoría de esas 784 características son redundantes. La información real vive en una superficie mucho más pequeña. Un "7" manuscrito no necesita 784 números independientes para describirse. Necesita unos pocos: el ángulo del trazo, la longitud de la barra horizontal, cuánto se inclina. El resto es ruido.

La reducción de dimensionalidad encuentra esa superficie más pequeña. Toma tus datos de 784 dimensiones y los comprime a 2, 10 o 50 dimensiones mientras conserva la estructura que importa.

## El concepto

### La maldición de la dimensionalidad

Los espacios de alta dimensionalidad son contraintuitivos. Tres cosas se rompen a medida que crecen las dimensiones.

**La distancia pierde significado.** En dimensiones altas, la distancia entre dos puntos aleatorios cualesquiera converge al mismo valor. Si cada punto está aproximadamente a la misma distancia de todos los demás, la búsqueda de vecinos más cercanos deja de funcionar.

```
Dimension    Avg distance ratio (max/min between random points)
2            ~5.0
10           ~1.8
100          ~1.2
1000         ~1.02
```

**El volumen se concentra en las esquinas.** Un hipercubo unitario en $d$ dimensiones tiene $2^d$ esquinas. En 100 dimensiones, casi todo el volumen está en las esquinas, lejos del centro. Los puntos de datos se extienden hacia los bordes y a tus modelos les faltan datos en el interior.

**Necesitas exponencialmente más datos.** Para mantener la misma densidad de muestras en un espacio, pasar de 2D a 20D significa que necesitas $10^{18}$ veces más datos. Nunca tienes suficientes. Reducir dimensiones devuelve la densidad de datos a un nivel manejable.

### PCA: encontrar las direcciones que importan

El análisis de componentes principales (PCA) encuentra los ejes a lo largo de los cuales tus datos varían más. Rota tu sistema de coordenadas de modo que el primer eje capture la mayor varianza, el segundo capture la siguiente, y así sucesivamente.

El algoritmo:

```
1. Center the data        (subtract the mean from each feature)
2. Compute covariance     (how features move together)
3. Eigendecomposition     (find the principal directions)
4. Sort by eigenvalue     (biggest variance first)
5. Project               (keep top k eigenvectors, drop the rest)
```

¿Por qué la descomposición en valores y vectores propios? La matriz de covarianza es simétrica y semidefinida positiva. Sus vectores propios son direcciones ortogonales en el espacio de características. Los valores propios te dicen cuánta varianza captura cada dirección. El vector propio con el mayor valor propio apunta en la dirección de varianza máxima.

```mermaid
graph LR
    A["Original data (2D)\nData spread in both\nx and y directions"] -->|"PCA rotation"| B["After PCA\nPC1 captures the elongated spread\nPC2 captures the narrow spread\nDrop PC2 and you lose little info"]
```

- **Antes de PCA:** la nube de datos se extiende en diagonal a lo largo de los ejes x e y
- **Después de PCA:** el sistema de coordenadas se rota de modo que PC1 se alinea con la dirección de varianza máxima (dispersión alargada) y PC2 se alinea con la dirección de varianza mínima (dispersión estrecha)
- **Reducción de dimensionalidad:** descartar PC2 proyecta los datos sobre PC1, perdiendo muy poca información

### Razón de varianza explicada

Cada componente principal captura una fracción de la varianza total. La razón de varianza explicada te dice cuánta.

```
Component    Eigenvalue    Explained ratio    Cumulative
PC1          4.73          0.473              0.473
PC2          2.51          0.251              0.724
PC3          1.12          0.112              0.836
PC4          0.89          0.089              0.925
...
```

Cuando la varianza explicada acumulada alcanza 0.95, sabes que esa cantidad de componentes captura el 95% de la información. Todo lo que viene después es mayormente ruido.

### Elegir el número de componentes

Tres estrategias:

1. **Umbral.** Conserva suficientes componentes para explicar el 90-95% de la varianza.
2. **Método del codo.** Grafica la varianza explicada por componente. Busca una caída pronunciada.
3. **Rendimiento aguas abajo.** Usa PCA como preprocesamiento. Explora valores de $k$ y mide la precisión de tu modelo. El mejor $k$ está donde la precisión se estabiliza.

### t-SNE: preservar vecindarios

t-Distributed Stochastic Neighbor Embedding (t-SNE) está diseñado para visualización. Mapea datos de alta dimensionalidad a 2D (o 3D) preservando qué puntos están cerca unos de otros.

La intuición: en el espacio original, calcula una distribución de probabilidad sobre pares de puntos basada en sus distancias. Los puntos cercanos reciben alta probabilidad. Los puntos lejanos reciben baja probabilidad. Luego encuentra una disposición en 2D donde se mantenga la misma distribución de probabilidad. Los puntos que eran vecinos en 784 dimensiones siguen siendo vecinos en 2D.

Propiedades clave de t-SNE:
- No lineal. Puede desplegar variedades complejas que PCA no puede.
- Estocástico. Ejecuciones distintas producen disposiciones distintas.
- El parámetro perplejidad controla cuántos vecinos considerar (rango típico: 5-50).
- Las distancias entre clústeres en la salida no son significativas. Solo lo son los clústeres en sí.
- Lento en conjuntos de datos grandes. $O(n^2)$ por defecto.

### UMAP: más rápido, mejor estructura global

Uniform Manifold Approximation and Projection (UMAP) funciona de manera similar a t-SNE pero con dos ventajas:
- Más rápido. Usa grafos aproximados de vecinos más cercanos en lugar de calcular todas las distancias por pares.
- Mejor estructura global. Las posiciones relativas de los clústeres en la salida tienden a ser más significativas que en t-SNE.

UMAP construye un grafo ponderado en el espacio de alta dimensionalidad (la "representación topológica difusa") y luego encuentra una disposición de baja dimensionalidad que preserve ese grafo lo mejor posible.

Parámetros clave:
- `n_neighbors`: cuántos vecinos definen la estructura local (similar a la perplejidad). Valores más altos preservan más estructura global.
- `min_dist`: qué tan compactos se agrupan los puntos en la salida. Valores más bajos crean clústeres más densos.

### Cuándo usar cada uno

| Método | Caso de uso | Preserva | Velocidad |
|--------|----------|-----------|-------|
| PCA | Preprocesamiento antes de entrenar | Varianza global | Rápido (exacto), funciona con millones de muestras |
| PCA | Visualización exploratoria rápida | Estructura lineal | Rápido |
| t-SNE | Gráficos 2D de calidad de publicación | Vecindarios locales | Lento (< 10k muestras ideal) |
| UMAP | Visualización 2D a escala | Local + algo de estructura global | Medio (maneja millones) |
| PCA | Reducción de características para modelos | Características ordenadas por varianza | Rápido |
| t-SNE / UMAP | Comprender la estructura de clústeres | Separación de clústeres | Medio a lento |

Regla práctica: usa PCA para preprocesamiento y compresión de datos. Usa t-SNE o UMAP cuando necesites visualizar estructura en 2D.

### Kernel PCA

El PCA estándar encuentra subespacios lineales. Rota tu sistema de coordenadas y descarta ejes. Pero, ¿y si los datos están sobre una variedad no lineal? Un círculo en 2D no puede separarse con ninguna recta. El PCA estándar no ayuda.

Kernel PCA aplica PCA en un espacio de características de alta dimensionalidad inducido por una función kernel, sin calcular explícitamente las coordenadas en ese espacio. Este es el truco del kernel -- la misma idea detrás de las SVM.

El algoritmo:
1. Calcula la matriz de kernel $K$ donde $K_{ij} = k(x_i, x_j)$
2. Centra la matriz de kernel en el espacio de características
3. Descompón en valores y vectores propios la matriz de kernel centrada
4. Los primeros vectores propios (escalados por $1/\sqrt{\text{eigenvalue}}$) son las proyecciones

Funciones kernel comunes:

| Kernel | Fórmula | Útil para |
|--------|---------|----------|
| RBF (gaussiano) | $\exp(-\gamma \lVert x - y \rVert^2)$ | La mayoría de los datos no lineales, variedades suaves |
| Polinómico | $(x \cdot y + c)^d$ | Relaciones polinómicas |
| Sigmoide | $\tanh(\alpha x \cdot y + c)$ | Mapeos tipo red neuronal |

Cuándo usar kernel PCA frente a PCA estándar:

| Criterio | PCA estándar | Kernel PCA |
|-----------|-------------|------------|
| Estructura de datos | Subespacio lineal | Variedad no lineal |
| Velocidad | $O(\min(n^2 d, d^2 n))$ | $O(n^2 d + n^3)$ |
| Interpretabilidad | Los componentes son combinaciones lineales de las características | Los componentes carecen de interpretación directa en términos de las características |
| Escalabilidad | Funciona con millones de muestras | La matriz de kernel es $n \times n$, limitada por memoria |
| Reconstrucción | Transformación inversa directa | Requiere aproximación de preimagen |

El ejemplo clásico: círculos concéntricos en 2D. Dos anillos de puntos, uno dentro del otro. El PCA estándar proyecta ambos sobre la misma recta -- inútil para clasificación. Kernel PCA con un kernel RBF mapea el círculo interior y el círculo exterior a regiones distintas, haciéndolos linealmente separables.

### Error de reconstrucción

¿Qué tan buena es tu reducción de dimensionalidad? Comprimiste 784 dimensiones a 50. ¿Qué perdiste?

Mide el error de reconstrucción:
1. Proyecta los datos a $k$ dimensiones: $X_{\text{reduced}} = X W_k$
2. Reconstruye: $\hat{X} = X_{\text{reduced}} W_k^T$
3. Calcula el MSE: $\text{mean}((X - \hat{X})^2)$

Para PCA, el error de reconstrucción tiene una relación limpia con la varianza explicada:

```math
\begin{aligned}
\text{Reconstruction error} &= \text{sum of eigenvalues NOT included} \\
\text{Total variance} &= \text{sum of ALL eigenvalues} \\
\text{Fraction lost} &= \frac{\text{sum of dropped eigenvalues}}{\text{sum of all eigenvalues}}
\end{aligned}
```

La razón de varianza explicada de cada componente es:

```math
\text{explained\_ratio}_k = \frac{\text{eigenvalue}_k}{\sum \text{all eigenvalues}}
```

Graficar la varianza explicada acumulada frente al número de componentes te da la curva del "codo". El número correcto de componentes es donde:
- La curva se aplana (rendimientos decrecientes)
- La varianza acumulada cruza tu umbral (normalmente 0.90 o 0.95)
- El rendimiento en tareas posteriores se estabiliza

El error de reconstrucción es útil más allá de elegir $k$. Puedes usarlo para detección de anomalías: las muestras con un error de reconstrucción alto son valores atípicos que no encajan en el subespacio aprendido. Esta es la base de la detección de anomalías basada en PCA en sistemas de producción.

```figure
pca-axes
```

## Constrúyelo

La versión en TypeScript está en `code/dim_reduction.ts`. Las demostraciones de MNIST necesitan scikit-learn, así que se ejecutan solo en Python.

```bash
python3 code/dim_reduction.py
npx tsx code/dim_reduction.ts
```

### Paso 1: PCA desde cero

```python
import numpy as np

class PCA:
    def __init__(self, n_components):
        self.n_components = n_components
        self.components = None
        self.mean = None
        self.eigenvalues = None
        self.explained_variance_ratio_ = None

    def fit(self, X):
        self.mean = np.mean(X, axis=0)
        X_centered = X - self.mean

        cov_matrix = np.cov(X_centered, rowvar=False)

        eigenvalues, eigenvectors = np.linalg.eigh(cov_matrix)

        sorted_idx = np.argsort(eigenvalues)[::-1]
        eigenvalues = eigenvalues[sorted_idx]
        eigenvectors = eigenvectors[:, sorted_idx]

        self.components = eigenvectors[:, :self.n_components].T
        self.eigenvalues = eigenvalues[:self.n_components]
        total_var = np.sum(eigenvalues)
        self.explained_variance_ratio_ = self.eigenvalues / total_var

        return self

    def transform(self, X):
        X_centered = X - self.mean
        return X_centered @ self.components.T

    def fit_transform(self, X):
        self.fit(X)
        return self.transform(X)
```

### Paso 2: Probar con datos sintéticos

```python
np.random.seed(42)
n_samples = 500

t = np.random.uniform(0, 2 * np.pi, n_samples)
x1 = 3 * np.cos(t) + np.random.normal(0, 0.2, n_samples)
x2 = 3 * np.sin(t) + np.random.normal(0, 0.2, n_samples)
x3 = 0.5 * x1 + 0.3 * x2 + np.random.normal(0, 0.1, n_samples)

X_synthetic = np.column_stack([x1, x2, x3])

pca = PCA(n_components=2)
X_reduced = pca.fit_transform(X_synthetic)

print(f"Original shape: {X_synthetic.shape}")
print(f"Reduced shape:  {X_reduced.shape}")
print(f"Explained variance ratios: {pca.explained_variance_ratio_}")
print(f"Total variance captured: {sum(pca.explained_variance_ratio_):.4f}")
```

### Paso 3: Dígitos de MNIST en 2D

```python
from sklearn.datasets import fetch_openml

mnist = fetch_openml("mnist_784", version=1, as_frame=False, parser="auto")
X_mnist = mnist.data[:5000].astype(float)
y_mnist = mnist.target[:5000].astype(int)

pca_mnist = PCA(n_components=50)
X_pca50 = pca_mnist.fit_transform(X_mnist)
print(f"50 components capture {sum(pca_mnist.explained_variance_ratio_):.2%} of variance")

pca_2d = PCA(n_components=2)
X_pca2d = pca_2d.fit_transform(X_mnist)
print(f"2 components capture {sum(pca_2d.explained_variance_ratio_):.2%} of variance")
```

### Paso 4: Comparar con sklearn

```python
from sklearn.decomposition import PCA as SklearnPCA
from sklearn.manifold import TSNE

sklearn_pca = SklearnPCA(n_components=2)
X_sklearn_pca = sklearn_pca.fit_transform(X_mnist)

print(f"\nOur PCA explained variance:     {pca_2d.explained_variance_ratio_}")
print(f"Sklearn PCA explained variance: {sklearn_pca.explained_variance_ratio_}")

diff = np.abs(np.abs(X_pca2d) - np.abs(X_sklearn_pca))
print(f"Max absolute difference: {diff.max():.10f}")

tsne = TSNE(n_components=2, perplexity=30, random_state=42)
X_tsne = tsne.fit_transform(X_mnist)
print(f"\nt-SNE output shape: {X_tsne.shape}")
```

### Paso 5: Comparación con UMAP

```python
try:
    from umap import UMAP

    reducer = UMAP(n_components=2, n_neighbors=15, min_dist=0.1, random_state=42)
    X_umap = reducer.fit_transform(X_mnist)
    print(f"UMAP output shape: {X_umap.shape}")
except ImportError:
    print("Install umap-learn: pip install umap-learn")
```

## Úsalo

PCA como preprocesamiento antes de un clasificador:

```python
from sklearn.decomposition import PCA as SklearnPCA
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

X_train, X_test, y_train, y_test = train_test_split(
    X_mnist, y_mnist, test_size=0.2, random_state=42
)

results = {}
for k in [10, 30, 50, 100, 200]:
    pca_k = SklearnPCA(n_components=k)
    X_tr = pca_k.fit_transform(X_train)
    X_te = pca_k.transform(X_test)

    clf = LogisticRegression(max_iter=1000, random_state=42)
    clf.fit(X_tr, y_train)
    acc = accuracy_score(y_test, clf.predict(X_te))
    var_captured = sum(pca_k.explained_variance_ratio_)
    results[k] = (acc, var_captured)
    print(f"k={k:>3d}  accuracy={acc:.4f}  variance={var_captured:.4f}")
```

El rendimiento alcanza una meseta mucho antes de 784 dimensiones. Esa meseta es tu punto de operación.

## Publícalo

Esta lección produce:
- `outputs/skill-dimensionality-reduction.md` - una skill para elegir la técnica de reducción de dimensionalidad adecuada para una tarea dada

## Ejercicios

1. Modifica la clase PCA para que admita `inverse_transform`. Reconstruye dígitos de MNIST con 10, 50 y 200 componentes. Imprime el error de reconstrucción (diferencia cuadrática media respecto al original) para cada uno.

2. Ejecuta t-SNE sobre el mismo subconjunto de MNIST con valores de perplejidad de 5, 30 y 100. Describe cómo cambia la salida. ¿Por qué la perplejidad afecta la compacidad de los clústeres?

3. Toma un conjunto de datos con 50 características donde solo 5 son informativas (genera uno con `sklearn.datasets.make_classification`). Aplica PCA y verifica si la curva de varianza explicada identifica correctamente que los datos son efectivamente de 5 dimensiones.

### Pistas

**Ejercicio 1.** Lee `inverse_transform` en la clase `PCA` y ajusta un modelo para cada número de componentes. Calcula `reconstruction_error` con 10, 50 y 200 componentes; el error debe disminuir a medida que crece el número de componentes.

**Ejercicio 2.** Ajusta `sklearn.manifold.TSNE` tres veces sobre el mismo subconjunto, cambiando solo `perplexity`, y usa el mismo `random_state`. Una perplejidad baja mira pocos vecinos, así que espera grupos pequeños y compactos; una perplejidad alta mira más vecinos, así que espera grupos más grandes y suaves.

**Ejercicio 3.** Llama a `make_classification(n_features=50, n_informative=5, n_redundant=45)`, ajusta `PCA` e imprime la varianza explicada acumulada. Las características redundantes son combinaciones lineales de las informativas, así que la curva alcanza casi 1.0 con 5 componentes. Luego prueba `n_redundant=0`: las otras 45 características son ruido independiente, y la curva no se aplana.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Maldición de la dimensionalidad | "Demasiadas características" | Las distancias, los volúmenes y la densidad de datos se comportan de forma contraintuitiva a medida que crecen las dimensiones. Los modelos necesitan exponencialmente más datos para compensar. |
| PCA | "Reducir dimensiones" | Rota tu sistema de coordenadas para que los ejes se alineen con las direcciones de varianza máxima, y luego descarta los ejes de baja varianza. |
| Componente principal | "Una dirección importante" | Un vector propio de la matriz de covarianza. La dirección del espacio de características a lo largo de la cual los datos varían más. |
| Razón de varianza explicada | "Cuánta información tiene este componente" | La fracción de la varianza total que captura un componente principal. Suma las primeras $k$ razones para ver cuánto preservan $k$ componentes. |
| Matriz de covarianza | "Cómo se correlacionan las características" | Una matriz simétrica donde la entrada $(i,j)$ mide cómo se mueven juntas las características $i$ y $j$. Las entradas de la diagonal son las varianzas individuales. |
| t-SNE | "Ese gráfico de clústeres" | Un método no lineal que mapea datos de alta dimensionalidad a 2D preservando las probabilidades de vecindad por pares. Bueno para visualización, no para preprocesamiento. |
| UMAP | "Un t-SNE más rápido" | Un método no lineal basado en análisis topológico de datos. Preserva tanto la estructura local como algo de la estructura global. Escala mejor que t-SNE. |
| Perplejidad | "Un control de t-SNE" | Controla el número efectivo de vecinos que considera cada punto. Una perplejidad baja se concentra en la estructura muy local. Una perplejidad alta captura patrones más amplios. |
| Variedad | "La superficie donde viven los datos" | Una superficie de dimensión menor inmersa en un espacio de dimensión mayor. Una hoja de papel arrugada en 3D es una variedad 2D. |

## Lecturas recomendadas

- [A Tutorial on Principal Component Analysis](https://arxiv.org/abs/1404.1100) (Shlens) - derivación clara de PCA desde los fundamentos
- [How to Use t-SNE Effectively](https://distill.pub/2016/misread-tsne/) (Wattenberg et al.) - guía interactiva sobre las trampas de t-SNE y la elección de parámetros
- [Documentación de UMAP](https://umap-learn.readthedocs.io/) - teoría y recomendaciones prácticas de los autores de UMAP