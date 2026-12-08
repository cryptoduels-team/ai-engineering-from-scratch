# Árboles de decisión y bosques aleatorios

> Un árbol de decisión es solo un diagrama de flujo. Pero un bosque de ellos es una de las herramientas más potentes del ML.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1 (Lecciones 09 Teoría de la Información, 06 Probabilidad)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar los cálculos de impureza de Gini, entropía y ganancia de información para encontrar las divisiones óptimas de un árbol de decisión
- Construir un clasificador de árbol de decisión desde cero con controles de pre-poda (profundidad máxima, muestras mínimas)
- Construir un bosque aleatorio mediante muestreo bootstrap y aleatorización de características, y explicar por qué reduce la varianza
- Comparar la importancia de características MDI con la importancia por permutación e identificar cuándo el MDI está sesgado

## El problema

Tienes datos tabulares. Las filas son muestras, las columnas son características, y hay una columna objetivo que quieres predecir. Podrías aplicar una red neuronal. Pero para datos tabulares, los modelos basados en árboles (árboles de decisión, bosques aleatorios, árboles con boosting de gradiente) superan consistentemente al deep learning. Las competiciones de Kaggle sobre datos estructurados están dominadas por XGBoost y LightGBM, no por transformers.

¿Por qué? Los árboles manejan tipos de características mixtos (numéricas y categóricas) sin preprocesamiento. Manejan relaciones no lineales sin ingeniería de características. Son interpretables: puedes mirar el árbol y ver exactamente por qué se realizó una predicción. Y los bosques aleatorios, que promedian muchos árboles, son muy resistentes al sobreajuste en conjuntos de datos de tamaño moderado.

Esta lección construye árboles de decisión desde cero usando división recursiva y luego construye un bosque aleatorio encima. Implementarás las matemáticas detrás de los criterios de división (impureza de Gini, entropía, ganancia de información) y comprenderás por qué un ensamble de aprendices débiles se convierte en uno fuerte.

## El concepto

### Qué hace un árbol de decisión

Un árbol de decisión particiona el espacio de características en regiones rectangulares mediante una secuencia de preguntas de sí/no.

```mermaid
graph TD
    A["Age < 30?"] -->|Yes| B["Income > 50k?"]
    A -->|No| C["Credit Score > 700?"]
    B -->|Yes| D["Approve"]
    B -->|No| E["Deny"]
    C -->|Yes| F["Approve"]
    C -->|No| G["Deny"]
```

Cada nodo interno compara una característica con un umbral. Cada nodo hoja produce una predicción. Para clasificar un nuevo punto de datos, comienzas en la raíz y sigues las ramas hasta llegar a una hoja.

El árbol se construye de arriba hacia abajo eligiendo, en cada nodo, la característica y el umbral que mejor separan los datos. "Mejor" se define mediante un criterio de división.

### Criterios de división: medir la impureza

En cada nodo tenemos un conjunto de muestras. Queremos dividirlas de modo que los nodos hijos resultantes sean lo más "puros" posible, es decir, que cada hijo contenga mayormente una sola clase.

**Impureza de Gini** mide la probabilidad de que una muestra elegida al azar sea mal clasificada si se etiquetara según la distribución de clases en ese nodo.

```math
\text{Gini}(S) = 1 - \sum_k p_k^2 \quad \text{where } p_k \text{ is the proportion of class } k \text{ in set } S.
```

Para un nodo puro (una sola clase), Gini = 0. Para una división binaria con clases 50/50, Gini = 0.5. Menor es mejor.

```
Example: 6 cats, 4 dogs

Gini = 1 - (0.6^2 + 0.4^2) = 1 - (0.36 + 0.16) = 0.48
```

**Entropía** mide el contenido de información (desorden) en un nodo. Se cubre en la Fase 1, Lección 09.

```math
\text{Entropy}(S) = -\sum_k p_k \log_2(p_k)
```

Para un nodo puro, la entropía = 0. Para una división binaria 50/50, la entropía = 1.0. Menor es mejor.

```
Example: 6 cats, 4 dogs

Entropy = -(0.6 * log2(0.6) + 0.4 * log2(0.4))
        = -(0.6 * -0.737 + 0.4 * -1.322)
        = 0.442 + 0.529
        = 0.971 bits
```

**Ganancia de información** es la reducción de la impureza (entropía o Gini) después de una división.

```math
\begin{aligned}
& IG(S, \text{feature}, \text{threshold}) = \text{Impurity}(S) - \text{weighted\_avg}(\text{Impurity}(S_{\text{left}}), \text{Impurity}(S_{\text{right}})) \\[4pt]
& \text{where the weights are the proportions of samples in each child.}
\end{aligned}
```

El algoritmo voraz en cada nodo: probar cada característica y cada umbral posible. Elegir el par (característica, umbral) que maximiza la ganancia de información.

### Cómo funciona la división

Para un conjunto de datos con $n$ características y $m$ muestras en el nodo actual:

1. Para cada característica $j$ (de $j = 1$ a $n$):
   - Ordenar las muestras por la característica $j$
   - Probar cada punto medio entre valores distintos consecutivos como umbral
   - Calcular la ganancia de información para cada umbral
2. Seleccionar la característica y el umbral con la mayor ganancia de información
3. Dividir los datos en izquierda (característica <= umbral) y derecha (característica > umbral)
4. Recurrir en cada hijo

Este enfoque voraz no garantiza el árbol globalmente óptimo. Encontrar el árbol óptimo es NP-hard. Pero la división voraz funciona bien en la práctica.

### Condiciones de parada

Sin condiciones de parada, el árbol crece hasta que cada hoja es pura o ninguna división puede separar sus muestras, a menudo hasta una sola muestra por hoja. Esto memoriza perfectamente los datos de entrenamiento y generaliza de forma terrible.

**Pre-poda** detiene el árbol antes de que crezca por completo:
- Profundidad máxima: detener la división cuando el árbol alcanza una profundidad establecida
- Muestras mínimas por hoja: detener si un nodo tiene menos de $k$ muestras
- Ganancia de información mínima: detener si la mejor división mejora la impureza en menos de un umbral
- Nodos hoja máximos: limitar el número total de hojas

**Post-poda** cultiva el árbol completo y luego lo recorta:
- Poda por costo-complejidad (usada por scikit-learn): añade una penalización proporcional al número de hojas. Aumenta la penalización para obtener árboles más pequeños
- Poda por error reducido: eliminar un subárbol si el error de validación no aumenta

La pre-poda es más simple y rápida. La post-poda a menudo produce mejores árboles porque no detiene prematuramente divisiones que podrían llevar a divisiones posteriores útiles.

### Árboles de decisión para regresión

Para regresión, la predicción de la hoja es la media de los valores objetivo en esa hoja. El criterio de división también cambia:

**Reducción de varianza** reemplaza a la ganancia de información:

```math
VR(S, \text{feature}, \text{threshold}) = \text{Var}(S) - \text{weighted\_avg}(\text{Var}(S_{\text{left}}), \text{Var}(S_{\text{right}}))
```

Elige la división que reduzca más la varianza. El árbol particiona el espacio de entrada en regiones y predice una constante (la media) en cada región.

### Bosques aleatorios: el poder de los ensambles

Un solo árbol de decisión tiene alta varianza. Pequeños cambios en los datos pueden producir árboles completamente diferentes. Los bosques aleatorios corrigen esto promediando muchos árboles.

```mermaid
graph TD
    D["Training Data"] --> B1["Bootstrap Sample 1"]
    D --> B2["Bootstrap Sample 2"]
    D --> B3["Bootstrap Sample 3"]
    D --> BN["Bootstrap Sample N"]
    B1 --> T1["Tree 1<br>(random feature subset)"]
    B2 --> T2["Tree 2<br>(random feature subset)"]
    B3 --> T3["Tree 3<br>(random feature subset)"]
    BN --> TN["Tree N<br>(random feature subset)"]
    T1 --> V["Aggregate Predictions<br>(majority vote or average)"]
    T2 --> V
    T3 --> V
    TN --> V
```

Dos fuentes de aleatoriedad hacen que los árboles sean diversos:

**Bagging (bootstrap aggregating):** Cada árbol se entrena con una muestra bootstrap, una muestra aleatoria con reemplazo de los datos de entrenamiento. Aproximadamente el 63% de las muestras originales aparece en cada bootstrap (el resto son muestras out-of-bag que pueden usarse para validación).

**Aleatorización de características:** En cada división, solo se considera un subconjunto aleatorio de características. Para clasificación, el valor por defecto es $\sqrt{n_{\text{features}}}$. Para regresión, $n_{\text{features}}/3$. Esto evita que todos los árboles se dividan en la misma característica dominante.

La idea clave: promediar muchos árboles decorrelacionados reduce la varianza sin aumentar el sesgo. Cada árbol individual puede ser mediocre. El ensamble es fuerte.

### Importancia de características

Los bosques aleatorios proporcionan de forma natural puntuaciones de importancia de características. El método más común:

**Disminución media de la impureza (MDI):** Para cada característica, suma la reducción total de impureza en todos los árboles y todos los nodos donde esa característica se usa. Las características que producen mayores reducciones de impureza en divisiones tempranas son más importantes.

```math
\text{importance}(\text{feature}_j) = \sum_{\text{nodes where feature}_j \text{ is used}} \frac{n_{\text{samples at node}}}{n_{\text{total samples}}} \cdot \text{impurity\_decrease}
```

Esto es rápido (se calcula durante el entrenamiento) pero está sesgado hacia las características de alta cardinalidad y las características con muchos puntos de división posibles.

**Importancia por permutación** es la alternativa: barajar los valores de una característica y medir cuánto cae la exactitud del modelo. Más fiable pero más lenta.

### Cuándo los árboles superan a las redes neuronales

Los árboles y los bosques dominan a las redes neuronales en datos tabulares. Varias razones:

| Factor | Árboles | Redes neuronales |
|--------|-------|----------------|
| Tipos mixtos (numéricos + categóricos) | Soporte nativo | Requieren codificación |
| Conjuntos de datos pequeños (< 10k filas) | Funcionan bien | Sobreajustan |
| Interacciones entre características | Se encuentran al dividir | Requieren diseño de arquitectura |
| Interpretabilidad | Transparencia total | Caja negra |
| Tiempo de entrenamiento | Minutos | Horas |
| Sensibilidad a hiperparámetros | Baja | Alta |

Las redes neuronales ganan cuando los datos tienen estructura espacial o secuencial (imágenes, texto, audio). Para tablas planas de características, los árboles son la opción por defecto.

```figure
decision-tree-depth
```

## Constrúyelo

### Paso 1: Impureza de Gini y entropía

Construye ambos criterios de división desde cero y verifica que coincidan en qué divisiones son buenas.

```python
import math

def gini_impurity(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    return 1.0 - sum((c / n) ** 2 for c in counts.values())

def entropy(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    return -sum(
        (c / n) * math.log2(c / n) for c in counts.values() if c > 0
    )
```

### Paso 2: Encontrar la mejor división

Prueba cada característica y cada umbral. Devuelve el que tenga la mayor ganancia de información.

```python
def information_gain(parent_labels, left_labels, right_labels, criterion="gini"):
    measure = gini_impurity if criterion == "gini" else entropy
    n = len(parent_labels)
    n_left = len(left_labels)
    n_right = len(right_labels)
    if n_left == 0 or n_right == 0:
        return 0.0
    parent_impurity = measure(parent_labels)
    child_impurity = (
        (n_left / n) * measure(left_labels) +
        (n_right / n) * measure(right_labels)
    )
    return parent_impurity - child_impurity
```

### Paso 3: Construir la clase DecisionTree

División recursiva, predicción y seguimiento de la importancia de características. `_build` es el corazón del árbol: se detiene cuando un nodo es puro o alcanza un límite de pre-poda; de lo contrario, toma la mejor división y recurre en ambos hijos.

```python
import random

class DecisionTree:
    def __init__(self, max_depth=None, min_samples_split=2,
                 min_samples_leaf=1, criterion="gini",
                 max_features=None):
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.min_samples_leaf = min_samples_leaf
        self.criterion = criterion
        self.max_features = max_features
        self.tree = None
        self.feature_importances_ = None

    def fit(self, X, y):
        self.n_features = len(X[0])
        self.feature_importances_ = [0.0] * self.n_features
        self.n_samples = len(X)
        self.tree = self._build(X, y, depth=0)
        total = sum(self.feature_importances_)
        if total > 0:
            self.feature_importances_ = [
                fi / total for fi in self.feature_importances_
            ]

    def predict(self, X):
        return [self._predict_one(x, self.tree) for x in X]

    def _build(self, X, y, depth):
        if len(set(y)) == 1:
            return {"leaf": True, "value": y[0]}

        if self.max_depth is not None and depth >= self.max_depth:
            return self._make_leaf(y)

        if len(y) < self.min_samples_split:
            return self._make_leaf(y)

        best_feature, best_threshold, best_gain = self._best_split(X, y)

        if best_feature is None or best_gain <= 0:
            return self._make_leaf(y)

        left_X, left_y, right_X, right_y = self._split_data(
            X, y, best_feature, best_threshold
        )

        if len(left_y) < self.min_samples_leaf or len(right_y) < self.min_samples_leaf:
            return self._make_leaf(y)

        weight = len(y) / self.n_samples
        self.feature_importances_[best_feature] += weight * best_gain

        return {
            "leaf": False,
            "feature": best_feature,
            "threshold": best_threshold,
            "left": self._build(left_X, left_y, depth + 1),
            "right": self._build(right_X, right_y, depth + 1),
        }

    def _make_leaf(self, y):
        counts = {}
        for label in y:
            counts[label] = counts.get(label, 0) + 1
        return {"leaf": True, "value": max(counts, key=counts.get)}

    def _best_split(self, X, y):
        best_feature = None
        best_threshold = None
        best_gain = -1.0

        if self.max_features == "sqrt":
            k = max(1, int(math.sqrt(self.n_features)))
            feature_indices = random.sample(range(self.n_features), k)
        elif isinstance(self.max_features, int):
            if self.max_features < 1:
                raise ValueError("max_features must be at least 1 when given as an integer")
            k = min(self.max_features, self.n_features)
            feature_indices = random.sample(range(self.n_features), k)
        else:
            feature_indices = list(range(self.n_features))

        for feature_idx in feature_indices:
            values = sorted(set(X[i][feature_idx] for i in range(len(X))))
            if len(values) <= 1:
                continue

            for i in range(len(values) - 1):
                threshold = (values[i] + values[i + 1]) / 2.0
                left_y = [y[j] for j in range(len(X)) if X[j][feature_idx] <= threshold]
                right_y = [y[j] for j in range(len(X)) if X[j][feature_idx] > threshold]

                if len(left_y) < self.min_samples_leaf or len(right_y) < self.min_samples_leaf:
                    continue

                gain = information_gain(y, left_y, right_y, self.criterion)
                if gain > best_gain:
                    best_gain = gain
                    best_feature = feature_idx
                    best_threshold = threshold

        return best_feature, best_threshold, best_gain

    def _split_data(self, X, y, feature, threshold):
        left_X, left_y, right_X, right_y = [], [], [], []
        for i in range(len(X)):
            if X[i][feature] <= threshold:
                left_X.append(X[i])
                left_y.append(y[i])
            else:
                right_X.append(X[i])
                right_y.append(y[i])
        return left_X, left_y, right_X, right_y

    def _predict_one(self, x, node):
        if node["leaf"]:
            return node["value"]
        if x[node["feature"]] <= node["threshold"]:
            return self._predict_one(x, node["left"])
        return self._predict_one(x, node["right"])
```

### Paso 4: Construir la clase RandomForest

Muestreo bootstrap, aleatorización de características y votación por mayoría.

```python
class RandomForest:
    def __init__(self, n_trees=100, max_depth=None,
                 min_samples_split=2, max_features="sqrt",
                 criterion="gini"):
        self.n_trees = n_trees
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.max_features = max_features
        self.criterion = criterion
        self.trees = []

    def fit(self, X, y):
        n = len(X)
        for _ in range(self.n_trees):
            indices = [random.randint(0, n - 1) for _ in range(n)]
            X_boot = [X[i] for i in indices]
            y_boot = [y[i] for i in indices]
            tree = DecisionTree(
                max_depth=self.max_depth,
                min_samples_split=self.min_samples_split,
                max_features=self.max_features,
                criterion=self.criterion,
            )
            tree.fit(X_boot, y_boot)
            self.trees.append(tree)

    def predict(self, X):
        all_preds = [tree.predict(X) for tree in self.trees]
        predictions = []
        for i in range(len(X)):
            votes = {}
            for preds in all_preds:
                v = preds[i]
                votes[v] = votes.get(v, 0) + 1
            predictions.append(max(votes, key=votes.get))
        return predictions
```

Consulta `code/trees.py` para la implementación completa con todos los métodos auxiliares. `code/trees.ts` es un port a TypeScript con las mismas funciones y demos. Ejecútalo con `npx tsx code/trees.ts`.

## Úsalo

Con scikit-learn, entrenar un bosque aleatorio son tres líneas:

```python
from sklearn.ensemble import RandomForestClassifier
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, random_state=42)

rf = RandomForestClassifier(n_estimators=100, random_state=42)
rf.fit(X_train, y_train)
print(f"Accuracy: {rf.score(X_test, y_test):.4f}")
print(f"Feature importances: {rf.feature_importances_}")
```

En la práctica, los árboles con boosting de gradiente (XGBoost, LightGBM, CatBoost) suelen ser más fuertes que los bosques aleatorios porque construyen los árboles secuencialmente, con cada árbol corrigiendo los errores de los anteriores. Pero los bosques aleatorios son más difíciles de configurar mal y requieran casi ningún ajuste de hiperparámetros.

## Ponlo en producción

Esta lección produce `outputs/prompt-tree-interpreter.md` -- un prompt que interpreta las divisiones de árboles de decisión para las partes interesadas del negocio. Aliméntalo con la estructura de un árbol entrenado (profundidad, características, umbrales de división, exactitud) y este traducirá el modelo a reglas en lenguaje sencillo, clasificará la importancia de las características, señalará sobreajuste o fuga de datos, y recomendará los siguientes pasos. Úsalo siempre que necesites explicar un modelo basado en árboles a alguien que no lee código.

## Ejercicios

1. Entrena un solo árbol de decisión en un conjunto de datos 2D con 3 clases. Traza manualmente las divisiones y dibuja las fronteras de decisión rectangulares. Compara las fronteras con max_depth=2 frente a max_depth=10.

2. Implementa la división por reducción de varianza para árboles de regresión. Genera $y = \sin(x) + \text{noise}$ para 200 puntos y ajusta tu árbol de regresión. Grafica las predicciones constantes por tramos del árbol frente a la curva verdadera.

3. Construye un bosque aleatorio con 1, 5, 10, 50 y 200 árboles. Grafica la exactitud de entrenamiento y la exactitud de prueba frente al número de árboles. Observa que la exactitud de prueba se estabiliza pero no disminuye (los bosques resisten el sobreajuste).

4. Compara la impureza de Gini frente a la entropía como criterios de división en 5 conjuntos de datos diferentes. Mide la exactitud y la profundidad del árbol. En la mayoría de los casos producen resultados casi idénticos. Explica por qué.

5. Implementa la importancia por permutación. Compárala con la importancia MDI en un conjunto de datos donde una característica es ruido aleatorio pero tiene alta cardinalidad. El MDI clasificará la característica de ruido como muy importante. La importancia por permutación no lo hará.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Árbol de decisión | "Un diagrama de flujo para predicciones" | Un modelo que particiona el espacio de características en regiones rectangulares aprendiendo una secuencia de divisiones if/else |
| Impureza de Gini | "Qué tan mezclado está el nodo" | Probabilidad de mal clasificar una muestra aleatoria en un nodo. 0 = puro, 0.5 = impureza máxima para binario |
| Entropía | "El desorden en un nodo" | Contenido de información en un nodo. 0 = puro, 1.0 = incertidumbre máxima para binario. Proviene de la teoría de la información |
| Ganancia de información | "Qué tan buena es una división" | Reducción de la impureza después de una división. El criterio voraz para elegir divisiones |
| Pre-poda | "Detener el árbol temprano" | Detener el crecimiento del árbol antes de tiempo estableciendo umbrales de profundidad máxima, muestras mínimas o ganancia mínima |
| Post-poda | "Recortar el árbol después" | Cultivar el árbol completo y luego eliminar subárboles que no mejoran el rendimiento de validación |
| Bagging | "Entrenar con subconjuntos aleatorios" | Bootstrap aggregating. Entrenar cada modelo con una muestra aleatoria diferente con reemplazo |
| Bosque aleatorio | "Un montón de árboles" | Ensamble de árboles de decisión, cada uno entrenado con una muestra bootstrap y con subconjuntos aleatorios de características en cada división |
| Importancia de características (MDI) | "Qué características importan" | Disminución total de impureza aportada por cada característica, sumada en todos los árboles y nodos |
| Importancia por permutación | "Barajar y comprobar" | Caída de exactitud cuando los valores de una característica se barajan al azar. Más fiable que el MDI para características ruidosas |
| Reducción de varianza | "La versión de regresión de la ganancia de información" | El análogo en árboles de regresión de la ganancia de información. Elige la división que más reduce la varianza del objetivo |
| Muestra bootstrap | "Muestra aleatoria con repeticiones" | Una muestra aleatoria extraída con reemplazo del conjunto de datos original. Del mismo tamaño, pero con duplicados |

## Lecturas adicionales

- [Breiman: Random Forests (2001)](https://link.springer.com/article/10.1023/A:1010933404324) - el artículo original de bosques aleatorios
- [Grinsztajn et al.: Why do tree-based models still outperform deep learning on tabular data? (2022)](https://arxiv.org/abs/2207.08815) - comparación rigurosa de árboles frente a redes neuronales en tareas tabulares
- [Documentación de scikit-learn sobre árboles de decisión](https://scikit-learn.org/stable/modules/tree.html) - guía práctica con herramientas de visualización
- [XGBoost: A Scalable Tree Boosting System (Chen & Guestrin, 2016)](https://arxiv.org/abs/1603.02754) - el artículo de gradient boosting que domina Kaggle