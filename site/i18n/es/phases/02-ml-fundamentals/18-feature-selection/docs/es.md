# Selección de Características

> Más características no es mejor. Las características correctas, sí.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 2, Lecciones 01-09, 08 (ingeniería de características)
**Time:** ~75 minutos

## Objetivos de Aprendizaje

- Implementar desde cero métodos de filtro (umbral de varianza, información mutua), un método de envoltura (RFE) y métodos embebidos (L1, importancia de árboles), y añadir en los ejercicios la selección hacia adelante
- Explicar por qué la información mutua captura relaciones no lineales entre característica y objetivo que la correlación no detecta
- Comparar la regularización L1 (selección embebida) con RFE (selección por envoltura) y evaluar sus compromisos computacionales
- Construir un pipeline de selección de características que combine varios métodos y demostrar una mejor generalización sobre datos reservados

## El Problema

Tienes 500 características. Tu modelo entrena despacio, sobreajusta constantemente y nadie puede explicar qué aprendió. Añades más características esperando mejorar el rendimiento. Empeora.

Es la maldición de la dimensionalidad en acción. A medida que crece el número de características, el volumen del espacio de características explota. Los puntos de datos se vuelven escasos. Las distancias entre puntos convergen. El modelo necesita exponencialmente más datos para encontrar patrones reales. Las características de ruido ahogan a las de señal. El sobreajuste se convierte en el comportamiento por defecto.

La selección de características es el antídoto. Elimina el ruido. Suprime la redundancia. Conserva las características que contienen información real sobre el objetivo. El resultado: entrenamiento más rápido, mejor generalización y modelos que sí puedes explicar.

El objetivo no es usar toda la información disponible. Es usar la información correcta.

## El Concepto

### Tres Categorías de Selección de Características

Todo método de selección de características entra en una de tres categorías:

```mermaid
flowchart TD
    A[Feature Selection Methods] --> B[Filter Methods]
    A --> C[Wrapper Methods]
    A --> D[Embedded Methods]

    B --> B1["Variance Threshold"]
    B --> B2["Mutual Information"]
    B --> B3["Chi-squared Test"]
    B --> B4["Correlation Filtering"]

    C --> C1["Recursive Feature Elimination"]
    C --> C2["Forward Selection"]
    C --> C3["Backward Elimination"]

    D --> D1["L1 / Lasso Regularization"]
    D --> D2["Tree-based Importance"]
    D --> D3["Elastic Net"]
```

**Métodos de filtro** puntúan cada característica de forma independiente usando una medida estadística. No usan un modelo. Rápidos, pero pierden las interacciones entre características.

**Métodos de envoltura (wrapper)** entrenan un modelo para evaluar subconjuntos de características. Usan el rendimiento del modelo como puntuación. Mejores resultados, pero costosos porque reentrenan el modelo muchas veces.

**Métodos embebidos** seleccionan características como parte del entrenamiento del modelo. La regularización L1 lleva los pesos a cero. Los árboles de decisión dividen según las características más útiles. La selección ocurre durante el ajuste, no como un paso aparte.

### Umbral de Varianza

El filtro más simple. Si una característica apenas varía entre muestras, casi no contiene información.

Considera una característica que vale 0.0 en 999 de cada 1000 muestras. Su varianza es casi cero. Ningún modelo puede usarla para distinguir entre clases. Elimínala.

```math
\text{variance}(x) = \text{mean}\bigl((x - \text{mean}(x))^2\bigr)
```

Establece un umbral (p. ej., 0.01). Descarta toda característica con varianza por debajo de él. Esto elimina características constantes o casi constantes sin mirar la variable objetivo en absoluto.

Cuándo usarlo: como paso de preprocesamiento antes de otros métodos. Detecta características claramente inútiles a un coste casi nulo.

Limitación: una característica puede tener alta varianza y aun así ser ruido puro. El umbral de varianza es necesario pero no suficiente.

### Información Mutua

La información mutua mide cuánto, al conocer el valor de la característica $X$, se reduce la incertidumbre sobre el objetivo $Y$.

```math
I(X; Y) = \sum_x \sum_y p(x, y) \cdot \log \frac{p(x, y)}{p(x) \cdot p(y)}
```

Si $X$ y $Y$ son independientes, $p(x, y) = p(x) \cdot p(y)$, por lo que el término logarítmico es cero y $I(X; Y) = 0$. Cuanto más te dice $X$ sobre $Y$, más alta es la información mutua.

Ventaja clave frente a la correlación: la información mutua captura relaciones no lineales. Una característica puede tener correlación cero con el objetivo y, sin embargo, una información mutua alta porque la relación es cuadrática o periódica.

Para características continuas, primero discretiza en intervalos (estimación basada en histogramas). El número de intervalos afecta a la estimación -- pocos intervalos pierden información, demasiados intervalos añaden ruido. Una elección habitual: $\sqrt{n}$ intervalos o la regla de Sturges ($1 + \log_2 n$).

```mermaid
flowchart LR
    A[Feature X] --> B[Discretize into Bins]
    B --> C["Compute Joint Distribution p(x,y)"]
    C --> D["Compute MI = sum p(x,y) * log(p(x,y) / p(x)p(y))"]
    D --> E["Rank Features by MI Score"]
    E --> F[Select Top K]
```

### Eliminación Recursiva de Características (RFE)

RFE es un método de envoltura. Usa la propia importancia de características del modelo para podar de forma iterativa:

1. Entrena el modelo con todas las características
2. Ordena las características por importancia (coeficientes para modelos lineales, reducción de impureza para árboles)
3. Elimina la(s) característica(s) menos importante(s)
4. Repite hasta que quede el número deseado de características

```mermaid
flowchart TD
    A["Start: All N Features"] --> B["Train Model"]
    B --> C["Rank Feature Importances"]
    C --> D["Remove Least Important"]
    D --> E{"Features == Target Count?"}
    E -->|No| B
    E -->|Yes| F["Return Selected Features"]
```

RFE considera las interacciones entre características porque el modelo ve todas las características restantes juntas. Eliminar una característica cambia la importancia de las demás. Esto lo hace más exhaustivo que los métodos de filtro.

El coste: entrenas el modelo $N - \text{target}$ veces. Con 500 características y un objetivo de 10, eso son 490 ejecuciones de entrenamiento. Para modelos costosos, esto es lento. Puedes acelerarlo eliminando varias características por paso (p. ej., eliminar el 10% inferior en cada ronda).

### Regularización L1 (Lasso)

La regularización L1 añade el valor absoluto de los pesos a la función de pérdida:

```math
\text{loss} = \text{prediction\_error} + \alpha \cdot \sum \lvert w_i \rvert
```

El parámetro alpha controla con qué agresividad se podan las características. Un alpha mayor significa que más pesos llegan exactamente a cero.

¿Por qué exactamente cero? La penalización L1 crea una región de restricción con forma de rombo en el espacio de pesos. La solución óptima tiende a caer en una esquina de este rombo, donde uno o más pesos son cero. La regularización L2 (ridge) crea una restricción circular donde los pesos se reducen pero rara vez llegan a cero.

Esta es la selección de características embebida: el modelo aprende durante el entrenamiento qué características ignorar. Las características de peso cero quedan efectivamente eliminadas.

Ventajas: una única ejecución de entrenamiento, maneja características correlacionadas (elige una y pone a cero las demás), integrada en la mayoría de las implementaciones de modelos lineales.

Limitación: solo funciona para modelos lineales. No puede capturar importancia no lineal de las características.

### Importancia de Características Basada en Árboles

Los árboles de decisión y sus ensembles (random forests, gradient boosting) ordenan las características de forma natural. Cada división reduce la impureza (Gini o entropía para clasificación, varianza para regresión). Las características que producen mayores reducciones de impureza son más importantes.

Para un random forest con $T$ árboles:

```math
\text{importance}(\text{feature}_j) = \frac{1}{T} \sum_{\text{all trees}} \; \sum_{\text{all nodes splitting on } \text{feature}_j} (\text{n\_samples} \cdot \text{impurity\_decrease})
```

Esto da una puntuación de importancia normalizada para cada característica. Maneja automáticamente las relaciones no lineales y las interacciones entre características.

Precaución: la importancia basada en árboles está sesgada hacia las características con muchos valores únicos (alta cardinalidad). Una columna de ID aleatoria parecerá importante porque divide a la perfección cada muestra. Usa la importancia por permutación como comprobación de coherencia.

### Importancia por Permutación

Un método agnóstico al modelo:

1. Entrena el modelo y registra el rendimiento base sobre datos de validación
2. Para cada característica: baraja sus valores aleatoriamente y mide la caída del rendimiento
3. Cuanto mayor es la caída, más importante es la característica

Si barajar una característica no daña el rendimiento, el modelo no depende de ella. Si el rendimiento colapsa, esa característica es crítica.

La importancia por permutación evita el sesgo de cardinalidad de la importancia basada en árboles. Pero es lenta: una evaluación completa por característica, repetida varias veces por estabilidad.

### Tabla Comparativa

| Método | Tipo | Velocidad | No lineal | Interacciones entre características |
|--------|------|-------|-----------|---------------------|
| Umbral de varianza | Filtro | Muy rápida | No | No |
| Información mutua | Filtro | Rápida | Sí | No |
| Filtro de correlación | Filtro | Rápida | No | No |
| RFE | Envoltura | Lenta | Depende del modelo | Sí |
| L1 / Lasso | Embebido | Rápida | No (lineal) | No |
| Importancia de árboles | Embebido | Media | Sí | Sí |
| Importancia por permutación | Agnóstico al modelo | Lenta | Sí | Sí |

### Diagrama de Decisión

```mermaid
flowchart TD
    A[Start: Feature Selection] --> B{How many features?}
    B -->|"< 50"| C["Start with variance threshold + mutual information"]
    B -->|"50-500"| D["Variance threshold, then L1 or tree importance"]
    B -->|"> 500"| E["Variance threshold, then mutual info filter, then RFE on survivors"]

    C --> F{Using linear model?}
    D --> F
    E --> F

    F -->|Yes| G["L1 regularization for final selection"]
    F -->|No - trees| H["Tree importance + permutation importance"]
    F -->|No - other| I["RFE with your model"]

    G --> J[Validate: compare selected vs all features]
    H --> J
    I --> J

    J --> K{Performance improved?}
    K -->|Yes| L["Ship with selected features"]
    K -->|No| M["Try different method or keep all features"]
```

```figure
f3-feature-prune
```

## Constrúyelo

### Paso 1: Generar datos sintéticos con estructura de características conocida

```python
import numpy as np


def make_feature_selection_data(n_samples=500, seed=42):
    rng = np.random.RandomState(seed)

    x1 = rng.randn(n_samples)
    x2 = rng.randn(n_samples)
    x3 = rng.randn(n_samples)
    x4 = x1 + 0.1 * rng.randn(n_samples)
    x5 = x2 + 0.1 * rng.randn(n_samples)

    informative = np.column_stack([x1, x2, x3, x4, x5])

    correlated = np.column_stack([
        x1 * 0.9 + 0.1 * rng.randn(n_samples),
        x2 * 0.8 + 0.2 * rng.randn(n_samples),
        x3 * 0.7 + 0.3 * rng.randn(n_samples),
        x1 * 0.5 + x2 * 0.5 + 0.1 * rng.randn(n_samples),
        x2 * 0.6 + x3 * 0.4 + 0.1 * rng.randn(n_samples),
    ])

    noise = rng.randn(n_samples, 10) * 0.5

    X = np.hstack([informative, correlated, noise])
    y = (2 * x1 - 1.5 * x2 + x3 + 0.5 * rng.randn(n_samples) > 0).astype(int)

    feature_names = (
        [f"info_{i}" for i in range(5)]
        + [f"corr_{i}" for i in range(5)]
        + [f"noise_{i}" for i in range(10)]
    )

    return X, y, feature_names
```

Conocemos la verdad de referencia: las características 0-4 son informativas (además, 3 y 4 son copias correlacionadas de 0 y 1), las características 5-9 están correlacionadas con las informativas y las características 10-19 son ruido puro. Un buen método de selección debería colocar a 0-4 en los primeros puestos y a 10-19 en los últimos.

### Paso 2: Umbral de varianza

```python
def variance_threshold(X, threshold=0.01):
    variances = np.var(X, axis=0)
    mask = variances > threshold
    return mask, variances
```

### Paso 3: Información mutua (discreta)

```python
def discretize(x, n_bins=10):
    min_val, max_val = x.min(), x.max()
    if max_val == min_val:
        return np.zeros_like(x, dtype=int)
    bin_edges = np.linspace(min_val, max_val, n_bins + 1)
    binned = np.digitize(x, bin_edges[1:-1])
    return binned


def mutual_information(X, y, n_bins=10):
    n_samples, n_features = X.shape
    mi_scores = np.zeros(n_features)

    y_vals, y_counts = np.unique(y, return_counts=True)
    p_y = y_counts / n_samples

    for f in range(n_features):
        x_binned = discretize(X[:, f], n_bins)
        x_vals, x_counts = np.unique(x_binned, return_counts=True)
        p_x = dict(zip(x_vals, x_counts / n_samples))

        mi = 0.0
        for xv in x_vals:
            for yi, yv in enumerate(y_vals):
                joint_mask = (x_binned == xv) & (y == yv)
                p_xy = np.sum(joint_mask) / n_samples
                if p_xy > 0:
                    mi += p_xy * np.log(p_xy / (p_x[xv] * p_y[yi]))
        mi_scores[f] = mi

    return mi_scores
```

### Paso 4: Eliminación Recursiva de Características

```python
def simple_logistic_importance(X, y, lr=0.1, epochs=100):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))
        error = pred - y
        w -= lr * (X.T @ error) / n_samples
        b -= lr * np.mean(error)

    return w, b


def rfe(X, y, n_features_to_select=5, lr=0.1, epochs=100):
    n_total = X.shape[1]
    remaining = list(range(n_total))
    rankings = np.ones(n_total, dtype=int)
    rank = n_total

    while len(remaining) > n_features_to_select:
        X_subset = X[:, remaining]
        w, _ = simple_logistic_importance(X_subset, y, lr, epochs)
        importances = np.abs(w)

        least_idx = np.argmin(importances)
        original_idx = remaining[least_idx]
        rankings[original_idx] = rank
        rank -= 1
        remaining.pop(least_idx)

    for idx in remaining:
        rankings[idx] = 1

    selected_mask = rankings == 1
    return selected_mask, rankings
```

### Paso 5: Selección de características con L1

```python
def soft_threshold(w, alpha):
    return np.sign(w) * np.maximum(np.abs(w) - alpha, 0)


def l1_feature_selection(X, y, alpha=0.1, lr=0.01, epochs=500):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))
        error = pred - y

        gradient_w = (X.T @ error) / n_samples
        gradient_b = np.mean(error)

        w -= lr * gradient_w
        w = soft_threshold(w, lr * alpha)
        b -= lr * gradient_b

    selected_mask = np.abs(w) > 1e-6
    return selected_mask, w
```

### Paso 6: Importancia basada en árboles (árbol de decisión simple)

```python
def gini_impurity(y):
    if len(y) == 0:
        return 0.0
    classes, counts = np.unique(y, return_counts=True)
    probs = counts / len(y)
    return 1.0 - np.sum(probs ** 2)


def best_split(X, y, feature_idx):
    values = np.unique(X[:, feature_idx])
    if len(values) <= 1:
        return None, -1.0

    best_threshold = None
    best_gain = -1.0
    parent_gini = gini_impurity(y)
    n = len(y)

    for i in range(len(values) - 1):
        threshold = (values[i] + values[i + 1]) / 2.0
        left_mask = X[:, feature_idx] <= threshold
        right_mask = ~left_mask

        n_left = np.sum(left_mask)
        n_right = np.sum(right_mask)

        if n_left == 0 or n_right == 0:
            continue

        gain = parent_gini - (n_left / n) * gini_impurity(y[left_mask]) - (n_right / n) * gini_impurity(y[right_mask])

        if gain > best_gain:
            best_gain = gain
            best_threshold = threshold

    return best_threshold, best_gain


def tree_importance(X, y, n_trees=50, max_depth=5, seed=42):
    rng = np.random.RandomState(seed)
    n_samples, n_features = X.shape
    importances = np.zeros(n_features)

    for _ in range(n_trees):
        sample_idx = rng.choice(n_samples, size=n_samples, replace=True)
        feature_subset = rng.choice(n_features, size=max(1, int(np.sqrt(n_features))), replace=False)

        X_boot = X[sample_idx]
        y_boot = y[sample_idx]

        tree_imp = _build_tree_importance(X_boot, y_boot, feature_subset, max_depth)
        importances += tree_imp

    total = importances.sum()
    if total > 0:
        importances /= total

    return importances


def _build_tree_importance(X, y, feature_subset, max_depth, depth=0):
    n_features = X.shape[1]
    importances = np.zeros(n_features)

    if depth >= max_depth or len(np.unique(y)) <= 1 or len(y) < 4:
        return importances

    best_feature = None
    best_threshold = None
    best_gain = -1.0

    for f in feature_subset:
        threshold, gain = best_split(X, y, f)
        if gain > best_gain:
            best_gain = gain
            best_feature = f
            best_threshold = threshold

    if best_feature is None or best_gain <= 0:
        return importances

    importances[best_feature] += best_gain * len(y)

    left_mask = X[:, best_feature] <= best_threshold
    right_mask = ~left_mask

    importances += _build_tree_importance(X[left_mask], y[left_mask], feature_subset, max_depth, depth + 1)
    importances += _build_tree_importance(X[right_mask], y[right_mask], feature_subset, max_depth, depth + 1)

    return importances
```

### Paso 7: Ejecutar todos los métodos y comparar

El archivo de código ejecuta los cinco métodos sobre el mismo conjunto de datos sintético e imprime una tabla comparativa que muestra qué características selecciona cada método.

## Úsalo

Con scikit-learn, la selección de características está integrada en el pipeline:

```python
from sklearn.feature_selection import (
    VarianceThreshold,
    mutual_info_classif,
    RFE,
    SelectFromModel,
)
from sklearn.linear_model import Lasso, LogisticRegression
from sklearn.ensemble import RandomForestClassifier

vt = VarianceThreshold(threshold=0.01)
X_filtered = vt.fit_transform(X)

mi_scores = mutual_info_classif(X, y)
top_k = np.argsort(mi_scores)[-10:]

rfe_selector = RFE(LogisticRegression(), n_features_to_select=10)
rfe_selector.fit(X, y)
X_rfe = rfe_selector.transform(X)

lasso_selector = SelectFromModel(Lasso(alpha=0.01))
lasso_selector.fit(X, y)
X_lasso = lasso_selector.transform(X)

rf = RandomForestClassifier(n_estimators=100)
rf.fit(X, y)
importances = rf.feature_importances_
```

Las implementaciones desde cero muestran exactamente qué ocurre dentro de cada método. El umbral de varianza consiste simplemente en calcular `var(X, axis=0)` y aplicar una máscara. La información mutua es contar frecuencias conjuntas y marginales en una tabla de contingencia. RFE es un bucle que entrena, ordena y poda. L1 es descenso de gradiente con un paso de soft-thresholding. La importancia de árboles acumula las reducciones de impureza a lo largo de las divisiones. Sin magia -- solo estadística y bucles.

Las versiones de sklearn añaden robustez (p. ej., mutual_info_classif usa estimación de densidad k-NN en lugar de discretización en intervalos), velocidad (implementaciones en C) e integración con el pipeline.

## Envíalo

Esta lección produce:
- `outputs/skill-feature-selector.md` -- un árbol de decisión de referencia rápida para elegir el método de selección de características adecuado

## Ejercicios

1. **Selección hacia adelante (forward selection)**: implementa lo contrario de RFE. Empieza con cero características. En cada paso, añade la característica que más mejora el rendimiento del modelo. Detente cuando añadir características deje de ayudar. Compara las características seleccionadas con los resultados de RFE. ¿Cuál es más rápido? ¿Cuál da mejores resultados?

2. **Selección de estabilidad (stability selection)**: ejecuta la selección de características L1 50 veces, cada vez sobre una submuestra aleatoria del 80% de los datos, con valores de alpha ligeramente distintos. Cuenta con qué frecuencia se selecciona cada característica. Las características seleccionadas en > 80% de las ejecuciones son "estables". Compara las características estables con la selección L1 de una sola ejecución. ¿Cuál es más fiable?

3. **Detección de multicolinealidad**: calcula la matriz de correlación de todas las características. Implementa una función que, dado un umbral de correlación (p. ej., 0.9), elimine una característica de cada par altamente correlacionado (conservando la que tenga mayor información mutua con el objetivo). Pruébala sobre el conjunto de datos sintético y verifica que elimina las características correlacionadas redundantes.

4. **Pipeline de selección de características**: encadena el umbral de varianza, el filtro de información mutua y RFE en un único pipeline. Primero elimina las características de varianza casi nula, luego conserva el 50% superior según la información mutua y después ejecuta RFE sobre las supervivientes. Compara este pipeline con ejecutar RFE solo sobre todas las características. ¿Es el pipeline más rápido? ¿Es igual de preciso?

5. **Importancia por permutación desde cero**: implementa la importancia por permutación. Para cada característica, baraja sus valores 10 veces y mide la caída media de la puntuación F1. Compara ese orden con la importancia basada en árboles. Encuentra casos en los que difieran y explica por qué (pista: características correlacionadas).

## Términos Clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Método de filtro | "Puntúa las características de forma independiente" | Un enfoque de selección de características que ordena las características usando una medida estadística sin entrenar un modelo, evaluando cada característica de forma aislada |
| Método de envoltura (wrapper) | "Usa el modelo para elegir características" | Un enfoque de selección de características que evalúa subconjuntos de características entrenando un modelo y usando su rendimiento como criterio de selección |
| Método embebido | "El modelo selecciona características durante el entrenamiento" | Selección de características que ocurre como parte del ajuste del modelo, como la regularización L1 llevando los pesos a cero |
| Información mutua | "Cuánto te dice una variable sobre otra" | Una medida de la reducción de la incertidumbre sobre $Y$ dado el conocimiento de $X$, que captura dependencias tanto lineales como no lineales |
| Eliminación Recursiva de Características | "Entrena, ordena, poda, repite" | Un método de envoltura iterativo que entrena un modelo, elimina la(s) característica(s) menos importante(s) y repite hasta alcanzar un número objetivo |
| Regularización L1 / Lasso | "La penalización que mata características" | Añadir la suma de los valores absolutos de los pesos a la función de pérdida, lo que lleva los pesos de las características poco importantes exactamente a cero |
| Umbral de varianza | "Elimina características constantes" | Descartar las características cuya varianza entre muestras cae por debajo de un umbral especificado, filtrando las características que no contienen información |
| Importancia de características | "Qué características importan más" | Una puntuación que indica cuánto contribuye cada característica a las predicciones del modelo, calculada a partir de las ganancias por división (árboles) o de la magnitud de los coeficientes (lineales) |
| Importancia por permutación | "Baraja y mide el daño" | Evaluar la importancia de las características barajando aleatoriamente los valores de cada característica y midiendo la consiguiente caída del rendimiento del modelo |
| Maldición de la dimensionalidad | "Demasiadas características, pocos datos" | El fenómeno por el cual añadir características aumenta exponencialmente el volumen del espacio de características, dejando los datos escasos y las distancias sin sentido |

## Lecturas Adicionales

- [An Introduction to Variable and Feature Selection (Guyon & Elisseeff, 2003)](https://jmlr.org/papers/v3/guyon03a.html) -- la encuesta fundacional sobre métodos de selección de características, todavía ampliamente citada
- [scikit-learn Feature Selection Guide](https://scikit-learn.org/stable/modules/feature_selection.html) -- referencia práctica de los métodos de filtro, envoltura y embebidos con ejemplos de código
- [Stability Selection (Meinshausen & Buhlmann, 2010)](https://arxiv.org/abs/0809.2932) -- combina el submuestreo con la selección de características para obtener resultados robustos y reproducibles
- [Beware Default Random Forest Importances (Strobl et al., 2007)](https://bmcbioinformatics.biomedcentral.com/articles/10.1186/1471-2105-8-25) -- demuestra el sesgo de cardinalidad en la importancia basada en árboles y propone la importancia condicional como alternativa