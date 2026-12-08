# Manejo de datos desbalanceados

> Cuando el 99% de tus datos es "normal", la exactitud es una mentira.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 2, Lecciones 01-09 (especialmente métricas de evaluación)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar SMOTE desde cero y explicar en qué se diferencia el sobremuestreo sintético de la duplicación aleatoria
- Evaluar clasificadores con datos desbalanceados usando F1, AUPRC y el coeficiente de correlación de Matthews en lugar de la exactitud
- Comparar la ponderación de clases, el ajuste del umbral y las estrategias de remuestreo, y elegir el enfoque adecuado para una proporción de desbalance dada
- Construir un pipeline completo de datos desbalanceados que combine SMOTE, ponderaciones de clase y optimización del umbral

## El problema

Construyes un modelo de detección de fraude. Obtiene 99.9% de exactitud. Celebras. Luego te das cuenta de que predice "no fraude" para cada transacción.

Esto no es un bug. Es lo racional cuando solo el 0.1% de las transacciones son fraudulentas. El modelo aprende que adivinar siempre la clase mayoritaria minimiza el error global. Es técnicamente correcto y completamente inútil.

Esto ocurre en todos los dominios donde la clasificación importa de verdad. Diagnóstico de enfermedades: 1% de positivos. Intrusión en redes: 0.01% de ataques. Defectos de fabricación: 0.5% defectuosos. Filtrado de spam: 20% spam. Predicción de churn: 5% de clientes que cancelan. Cuanto más impacto tiene la clase minoritaria, más rara tiende a ser.

La exactitud falla porque trata todas las predicciones correctas por igual. Etiquetar correctamente una transacción legítima y detectar correctamente un fraude cuentan ambos como un punto de exactitud. Pero detectar fraude es la única razón por la que existe el modelo. Necesitamos métricas, técnicas y estrategias de entrenamiento que obliguen al modelo a prestar atención a la clase rara pero importante.

## El concepto

### Por qué falla la exactitud

Considera un conjunto de datos con 1000 muestras: 990 negativas, 10 positivas. Un modelo que siempre predice negativo:

|  | Predicho Positivo | Predicho Negativo |
|--|---|---|
| Positivo Real | 0 (TP) | 10 (FN) |
| Negativo Real | 0 (FP) | 990 (TN) |

```math
\text{Accuracy} = (0 + 990) / 1000 = 99.0\%
```

El modelo detecta cero fraudes. Cero enfermedades. Cero defectos. Pero la exactitud dice 99%. Por eso la exactitud es peligrosa en problemas desbalanceados.

### Mejores métricas

**Precisión** = $\text{TP} / (\text{TP} + \text{FP})$. De todo lo marcado como positivo, ¿cuánto lo es realmente? Una precisión alta significa pocas alarmas falsas.

**Recall** = $\text{TP} / (\text{TP} + \text{FN})$. De todo lo que realmente es positivo, ¿cuánto detectamos? Un recall alto significa pocos positivos perdidos.

**Puntuación F1** = $2 \cdot \text{precision} \cdot \text{recall} / (\text{precision} + \text{recall})$. La media armónica. Penaliza el desbalance extremo entre precisión y recall más de lo que lo haría la media aritmética.

**Puntuación F-beta** = $(1 + \beta^2) \cdot \text{precision} \cdot \text{recall} / (\beta^2 \cdot \text{precision} + \text{recall})$. Cuando $\beta > 1$, importa más el recall. Cuando $\beta < 1$, importa más la precisión. F2 es común en detección de fraude (perder un fraude es peor que una alarma falsa).

**AUPRC** (área bajo la curva de Precisión-Recall). Como el AUC-ROC, pero más informativo para datos desbalanceados. Un clasificador aleatorio tiene un AUPRC igual a la tasa de la clase positiva (no 0.5 como en ROC). Esto hace que las mejoras sean más fáciles de ver.

**Coeficiente de correlación de Matthews** = $(\text{TP} \cdot \text{TN} - \text{FP} \cdot \text{FN}) / \sqrt{(\text{TP}+\text{FP})(\text{TP}+\text{FN})(\text{TN}+\text{FP})(\text{TN}+\text{FN})}$. Va de -1 a +1. Solo da una puntuación alta cuando el modelo rinde bien en ambas clases. Está equilibrado incluso cuando las clases son de tamaños muy distintos.

Para el modelo "siempre predice negativo" de arriba: $\text{precision} = 0/0$ (indefinida, a menudo se establece en 0), $\text{recall} = 0/10 = 0$, $\text{F1} = 0$, $\text{MCC} = 0$. Estas métricas identifican correctamente al modelo como inútil.

### El pipeline de datos desbalanceados

```mermaid
flowchart TD
    A[Imbalanced Dataset] --> B{Imbalance Ratio?}
    B -->|Mild: 80/20| C[Class Weights]
    B -->|Moderate: 95/5| D[SMOTE + Threshold Tuning]
    B -->|Severe: 99/1| E[SMOTE + Class Weights + Threshold]
    C --> F[Train Model]
    D --> F
    E --> F
    F --> G[Evaluate with F1 / AUPRC / MCC]
    G --> H{Good Enough?}
    H -->|No| I[Try Different Strategy]
    H -->|Yes| J[Deploy with Monitoring]
    I --> B
```

### SMOTE: técnica de sobremuestreo sintético de la clase minoritaria

El sobremuestreo aleatorio duplica muestras minoritarias existentes. Funciona, pero arriesga sobreajuste porque el modelo ve puntos idénticos una y otra vez.

SMOTE crea nuevas muestras sintéticas de la clase minoritaria que son plausibles pero no copias. El algoritmo:

1. Para cada muestra minoritaria $x$, encuentra sus $k$ vecinos más cercanos entre las demás muestras minoritarias
2. Elige un vecino al azar
3. Crea una nueva muestra en el segmento de recta entre $x$ y ese vecino

La fórmula: `new_sample = x + random(0, 1) * (neighbor - x)`

Esto interpola entre puntos reales de la clase minoritaria, creando muestras en la misma región del espacio de características sin limitarse a copiar datos existentes.

```mermaid
flowchart LR
    subgraph Original["Original Minority Points"]
        P1["x1 (1.0, 2.0)"]
        P2["x2 (1.5, 2.5)"]
        P3["x3 (2.0, 1.5)"]
    end
    subgraph SMOTE["SMOTE Generation"]
        direction TB
        S1["Pick x1, neighbor x2"]
        S2["random t = 0.4"]
        S3["new = x1 + 0.4*(x2-x1)"]
        S4["new = (1.2, 2.2)"]
        S1 --> S2 --> S3 --> S4
    end
    Original --> SMOTE
    subgraph Result["Augmented Set"]
        R1["x1 (1.0, 2.0)"]
        R2["x2 (1.5, 2.5)"]
        R3["x3 (2.0, 1.5)"]
        R4["synthetic (1.2, 2.2)"]
    end
    SMOTE --> Result
```

### Estrategias de muestreo comparadas

**Sobremuestreo aleatorio**: duplicar muestras minoritarias hasta igualar la cantidad de la clase mayoritaria.
- Pros: simple, sin pérdida de información
- Contras: las copias exactas causan sobreajuste, aumenta el tiempo de entrenamiento

**Submuestreo aleatorio**: eliminar muestras mayoritarias hasta igualar la cantidad de la clase minoritaria.
- Pros: entrenamiento rápido, simple
- Contras: descarta datos mayoritarios potencialmente útiles, mayor varianza

**SMOTE**: crear muestras minoritarias sintéticas mediante interpolación.
- Pros: genera nuevos puntos de datos, reduce el sobreajuste en comparación con el sobremuestreo aleatorio
- Contras: puede crear muestras con ruido cerca de la frontera de decisión, no tiene en cuenta la distribución de la clase mayoritaria

| Estrategia | Datos modificados | Riesgo | Cuándo usarla |
|----------|-------------|------|-------------|
| Sobremuestrear | Minoritaria duplicada | Sobreajuste | Conjuntos de datos pequeños, desbalance moderado |
| Submuestrear | Mayoritaria eliminada | Pérdida de información | Conjuntos de datos grandes, se busca entrenamiento rápido |
| SMOTE | Minoritaria sintética añadida | Ruido en la frontera | Desbalance moderado, suficientes muestras minoritarias para k-NN |

### Ponderaciones de clase

En lugar de cambiar los datos, cambia cómo trata el modelo los errores. Asigna un peso mayor a clasificar erróneamente la clase minoritaria.

Para un problema binario con 950 muestras negativas y 50 positivas:
- Peso de la clase negativa = $n_{\text{samples}} / (2 \cdot n_{\text{negative}}) = 1000 / (2 \cdot 950) = 0.526$
- Peso de la clase positiva = $n_{\text{samples}} / (2 \cdot n_{\text{positive}}) = 1000 / (2 \cdot 50) = 10.0$

La clase positiva recibe 19 veces el peso. Clasificar erróneamente una muestra positiva cuesta tanto como clasificar erróneamente 19 muestras negativas. El modelo se ve obligado a prestar atención a la clase minoritaria.

En regresión logística, esto modifica la función de pérdida:

```math
\text{weighted\_loss} = -\sum \bigl( w_i \cdot [y_i \log(p_i) + (1-y_i) \log(1-p_i)] \bigr)
```

donde $w_i$ depende de la clase de la muestra $i$.

Las ponderaciones de clase son matemáticamente equivalentes al sobremuestreo en esperanza, pero sin crear nuevos puntos de datos. Esto las hace más rápidas y evita el riesgo de sobreajuste de las muestras duplicadas.

### Ajuste del umbral

La mayoría de los clasificadores devuelven una probabilidad. El umbral por defecto es 0.5: si $P(\text{positive}) \ge 0.5$, predice positivo. Pero 0.5 es arbitrario. Cuando las clases están desbalanceadas, el umbral óptimo suele ser mucho más bajo.

El proceso:
1. Entrena un modelo
2. Obtén las probabilidades predichas en el conjunto de validación
3. Recorre umbrales de 0.0 a 1.0
4. Calcula F1 (o la métrica que hayas elegido) en cada umbral
5. Elige el umbral que maximiza tu métrica

```mermaid
flowchart LR
    A[Model] --> B[Predict Probabilities]
    B --> C[Sweep Thresholds 0.0 to 1.0]
    C --> D[Compute F1 at Each]
    D --> E[Pick Best Threshold]
    E --> F[Use in Production]
```

Un modelo podría producir $P(\text{fraud}) = 0.15$ para una transacción fraudulenta. Con umbral 0.5, se clasifica como no fraude. Con umbral 0.10, se detecta correctamente. La calibración de la probabilidad importa menos que el ranking -- mientras el fraude reciba probabilidades más altas que el no fraude, existe un umbral que los separa.

### Aprendizaje sensible al costo

Generalización de las ponderaciones de clase. En lugar de costos uniformes, asigna costos específicos por cada clasificación errónea:

| | Predicho Positivo | Predicho Negativo |
|--|---|---|
| Positivo Real | 0 (correcto) | $C_{\text{FN}} = 100$ |
| Negativo Real | $C_{\text{FP}} = 1$ | 0 (correcto) |

Omitir una transacción fraudulenta (FN) cuesta 100 veces más que una alarma falsa (FP). El modelo optimiza el costo total, no el número total de errores.

Este es el enfoque más fundamentado cuando puedes estimar los costos del mundo real. Un diagnóstico de cáncer omitido tiene un costo muy distinto al de una alarma falsa que lleva a una biopsia extra. Hacer explícitos estos costos fuerza los compromisos correctos.

### Diagrama de flujo de decisión

```mermaid
flowchart TD
    A[Start: Imbalanced Dataset] --> B{How imbalanced?}
    B -->|"< 70/30"| C["Mild: try class weights first"]
    B -->|"70/30 to 95/5"| D["Moderate: SMOTE + class weights"]
    B -->|"> 95/5"| E["Severe: combine multiple strategies"]
    C --> F{Enough data?}
    D --> F
    E --> F
    F -->|"< 1000 samples"| G["Oversample or SMOTE, avoid undersampling"]
    F -->|"1000-10000"| H["SMOTE + threshold tuning"]
    F -->|"> 10000"| I["Undersampling OK, or class weights"]
    G --> J[Train + Evaluate with F1/AUPRC]
    H --> J
    I --> J
    J --> K{Recall high enough?}
    K -->|No| L[Lower threshold]
    K -->|Yes| M{Precision acceptable?}
    M -->|No| N[Raise threshold or add features]
    M -->|Yes| O[Ship it]
```

```figure
class-imbalance
```

## Constrúyelo

### Paso 1: Genera un conjunto de datos desbalanceado

```python
import numpy as np


def make_imbalanced_data(n_majority=950, n_minority=50, seed=42):
    rng = np.random.RandomState(seed)

    X_maj = rng.randn(n_majority, 2) * 1.0 + np.array([0.0, 0.0])
    X_min = rng.randn(n_minority, 2) * 0.8 + np.array([2.5, 2.5])

    X = np.vstack([X_maj, X_min])
    y = np.concatenate([np.zeros(n_majority), np.ones(n_minority)])

    shuffle_idx = rng.permutation(len(y))
    return X[shuffle_idx], y[shuffle_idx]
```

### Paso 2: SMOTE desde cero

```python
def euclidean_distance(a, b):
    return np.sqrt(np.sum((a - b) ** 2))


def find_k_neighbors(X, idx, k):
    distances = []
    for i in range(len(X)):
        if i == idx:
            continue
        d = euclidean_distance(X[idx], X[i])
        distances.append((i, d))
    distances.sort(key=lambda x: x[1])
    return [d[0] for d in distances[:k]]


def smote(X_minority, k=5, n_synthetic=100, seed=42):
    rng = np.random.RandomState(seed)
    n_samples = len(X_minority)
    k = min(k, n_samples - 1)
    synthetic = []

    for _ in range(n_synthetic):
        idx = rng.randint(0, n_samples)
        neighbors = find_k_neighbors(X_minority, idx, k)
        neighbor_idx = neighbors[rng.randint(0, len(neighbors))]
        t = rng.random()
        new_point = X_minority[idx] + t * (X_minority[neighbor_idx] - X_minority[idx])
        synthetic.append(new_point)

    return np.array(synthetic)
```

### Paso 3: Sobremuestreo y submuestreo aleatorios

```python
def random_oversample(X, y, seed=42):
    rng = np.random.RandomState(seed)
    classes, counts = np.unique(y, return_counts=True)
    max_count = counts.max()

    X_resampled = list(X)
    y_resampled = list(y)

    for cls, count in zip(classes, counts):
        if count < max_count:
            cls_indices = np.where(y == cls)[0]
            n_needed = max_count - count
            chosen = rng.choice(cls_indices, size=n_needed, replace=True)
            X_resampled.extend(X[chosen])
            y_resampled.extend(y[chosen])

    X_out = np.array(X_resampled)
    y_out = np.array(y_resampled)
    shuffle = rng.permutation(len(y_out))
    return X_out[shuffle], y_out[shuffle]


def random_undersample(X, y, seed=42):
    rng = np.random.RandomState(seed)
    classes, counts = np.unique(y, return_counts=True)
    min_count = counts.min()

    X_resampled = []
    y_resampled = []

    for cls in classes:
        cls_indices = np.where(y == cls)[0]
        chosen = rng.choice(cls_indices, size=min_count, replace=False)
        X_resampled.extend(X[chosen])
        y_resampled.extend(y[chosen])

    X_out = np.array(X_resampled)
    y_out = np.array(y_resampled)
    shuffle = rng.permutation(len(y_out))
    return X_out[shuffle], y_out[shuffle]
```

### Paso 4: Regresión logística con ponderaciones de clase

```python
def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))


def logistic_regression_weighted(X, y, weights, lr=0.01, epochs=200):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = sigmoid(z)
        error = pred - y
        weighted_error = error * weights

        gradient_w = (X.T @ weighted_error) / n_samples
        gradient_b = np.mean(weighted_error)

        w -= lr * gradient_w
        b -= lr * gradient_b

    return w, b


def compute_class_weights(y):
    classes, counts = np.unique(y, return_counts=True)
    n_samples = len(y)
    n_classes = len(classes)
    weight_map = {}
    for cls, count in zip(classes, counts):
        weight_map[cls] = n_samples / (n_classes * count)
    return np.array([weight_map[yi] for yi in y])
```

### Paso 5: Ajuste del umbral

```python
def find_optimal_threshold(y_true, y_probs, metric="f1"):
    best_threshold = 0.5
    best_score = -1.0

    for threshold in np.arange(0.05, 0.96, 0.01):
        y_pred = (y_probs >= threshold).astype(int)
        tp = np.sum((y_pred == 1) & (y_true == 1))
        fp = np.sum((y_pred == 1) & (y_true == 0))
        fn = np.sum((y_pred == 0) & (y_true == 1))

        if metric == "f1":
            precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
            recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
            score = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
        elif metric == "recall":
            score = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        elif metric == "precision":
            score = tp / (tp + fp) if (tp + fp) > 0 else 0.0

        if score > best_score:
            best_score = score
            best_threshold = threshold

    return best_threshold, best_score
```

### Paso 6: Funciones de evaluación

```python
def confusion_matrix_values(y_true, y_pred):
    tp = np.sum((y_pred == 1) & (y_true == 1))
    tn = np.sum((y_pred == 0) & (y_true == 0))
    fp = np.sum((y_pred == 1) & (y_true == 0))
    fn = np.sum((y_pred == 0) & (y_true == 1))
    return tp, tn, fp, fn


def compute_metrics(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix_values(y_true, y_pred)
    accuracy = (tp + tn) / (tp + tn + fp + fn)
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0

    denom = np.sqrt(float((tp + fp) * (tp + fn) * (tn + fp) * (tn + fn)))
    mcc = (tp * tn - fp * fn) / denom if denom > 0 else 0.0

    return {
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "mcc": mcc,
    }
```

### Paso 7: Compara todos los enfoques

```python
X, y = make_imbalanced_data(950, 50, seed=42)
split = int(0.8 * len(y))
X_train, X_test = X[:split], X[split:]
y_train, y_test = y[:split], y[split:]

# Baseline: no treatment
w_base, b_base = logistic_regression_weighted(
    X_train, y_train, np.ones(len(y_train)), lr=0.1, epochs=300
)
probs_base = sigmoid(X_test @ w_base + b_base)
preds_base = (probs_base >= 0.5).astype(int)

# Oversampled
X_over, y_over = random_oversample(X_train, y_train)
w_over, b_over = logistic_regression_weighted(
    X_over, y_over, np.ones(len(y_over)), lr=0.1, epochs=300
)
preds_over = (sigmoid(X_test @ w_over + b_over) >= 0.5).astype(int)

# SMOTE
minority_mask = y_train == 1
X_minority = X_train[minority_mask]
synthetic = smote(X_minority, k=5, n_synthetic=len(y_train) - 2 * int(minority_mask.sum()))
X_smote = np.vstack([X_train, synthetic])
y_smote = np.concatenate([y_train, np.ones(len(synthetic))])
w_sm, b_sm = logistic_regression_weighted(
    X_smote, y_smote, np.ones(len(y_smote)), lr=0.1, epochs=300
)
preds_smote = (sigmoid(X_test @ w_sm + b_sm) >= 0.5).astype(int)

# Class weights
sample_weights = compute_class_weights(y_train)
w_cw, b_cw = logistic_regression_weighted(
    X_train, y_train, sample_weights, lr=0.1, epochs=300
)
probs_cw = sigmoid(X_test @ w_cw + b_cw)
preds_cw = (probs_cw >= 0.5).astype(int)

# Threshold tuning (tune on a validation slice of the training set, not the test set)
val_split = int(0.75 * len(y_train))
X_tr, X_val = X_train[:val_split], X_train[val_split:]
y_tr, y_val = y_train[:val_split], y_train[val_split:]
w_val, b_val = logistic_regression_weighted(
    X_tr, y_tr, compute_class_weights(y_tr), lr=0.1, epochs=300
)
probs_val = sigmoid(X_val @ w_val + b_val)
best_thresh, best_f1 = find_optimal_threshold(y_val, probs_val, metric="f1")
preds_thresh = (probs_cw >= best_thresh).astype(int)
```

El archivo de código ejecuta todo esto en un solo script e imprime los resultados.

## Úsalo

Con scikit-learn e imbalanced-learn, estas técnicas se reducen a una sola línea de código:

```python
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score
from sklearn.model_selection import train_test_split
from imblearn.over_sampling import SMOTE
from imblearn.under_sampling import RandomUnderSampler
from imblearn.pipeline import Pipeline

X_train, X_test, y_train, y_test = train_test_split(X, y, stratify=y)

model_weighted = LogisticRegression(class_weight="balanced")
model_weighted.fit(X_train, y_train)
print(classification_report(y_test, model_weighted.predict(X_test)))

smote = SMOTE(random_state=42)
X_resampled, y_resampled = smote.fit_resample(X_train, y_train)
model_smote = LogisticRegression()
model_smote.fit(X_resampled, y_resampled)
print(classification_report(y_test, model_smote.predict(X_test)))

pipeline = Pipeline([
    ("smote", SMOTE()),
    ("model", LogisticRegression(class_weight="balanced")),
])
pipeline.fit(X_train, y_train)
print(classification_report(y_test, pipeline.predict(X_test)))
```

Las implementaciones desde cero muestran exactamente qué hace cada técnica. SMOTE es solo interpolación de k-NN sobre la clase minoritaria. Las ponderaciones de clase multiplican la pérdida. El ajuste del umbral es un bucle for sobre puntos de corte. Sin magia.

## Llévalo a producción

Esta lección produce:
- `outputs/skill-imbalanced-data.md` -- una lista de verificación para manejar problemas de clasificación desbalanceada

## Ejercicios

1. **Borderline-SMOTE**: modifica la implementación de SMOTE para que solo genere muestras sintéticas para los puntos de la clase minoritaria cercanos a la frontera de decisión (aquellos cuyos k vecinos más cercanos incluyen muestras de la clase mayoritaria). Compara los resultados con el SMOTE estándar en un conjunto de datos donde las clases se solapan.

2. **Optimización de la matriz de costos**: implementa aprendizaje sensible al costo donde la matriz de costos es un parámetro. Crea una función que tome una matriz de costos y devuelva las predicciones óptimas que minimicen el costo esperado. Prueba con distintas razones de costo (1:10, 1:100, 1:1000) y grafica cómo cambia el compromiso precisión-recall.

3. **Calibración del umbral**: implementa Platt scaling (ajusta una regresión logística sobre las salidas crudas del modelo para producir probabilidades calibradas). Compara la curva de precisión-recall antes y después de la calibración. Demuestra que la calibración no cambia el ranking (el AUC se mantiene igual) pero hace que las probabilidades sean más significativas.

4. **Ensemble con bagging balanceado**: entrena varios modelos, cada uno sobre una muestra bootstrap balanceada (toda la clase minoritaria + un subconjunto aleatorio de la mayoritaria). Promedia sus predicciones. Compara este enfoque con un único modelo que use SMOTE. Mide tanto el rendimiento como la varianza entre ejecuciones.

5. **Experimento con la proporción de desbalance**: toma un conjunto de datos balanceado y aumenta progresivamente la proporción de desbalance (50/50, 70/30, 90/10, 95/5, 99/1). Para cada proporción, entrena con y sin SMOTE. Grafica F1 frente a la proporción de desbalance para ambos enfoques. ¿A partir de qué proporción empieza SMOTE a marcar una diferencia significativa?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|----------------------|
| Desbalance de clases | "Una clase tiene muchas más muestras" | La distribución de clases en el conjunto de datos está significativamente sesgada, lo que hace que los modelos favorezcan a la clase mayoritaria |
| SMOTE | "Sobremuestreo sintético" | Crea nuevas muestras minoritarias interpolando entre muestras minoritarias existentes y sus vecinos minoritarios más cercanos |
| Ponderaciones de clase | "Hacer más costosos los errores en clases raras" | Multiplicar la función de pérdida por ponderaciones específicas de cada clase para que el modelo penalice con más fuerza la clasificación errónea de la clase minoritaria |
| Ajuste del umbral | "Mover la frontera de decisión" | Cambiar el punto de corte de probabilidad para clasificar, del 0.5 por defecto a un valor que optimice la métrica deseada |
| Compromiso precisión-recall | "No puedes tener ambos" | Bajar el umbral detecta más positivos (mayor recall) pero también marca más falsos positivos (menor precisión), y viceversa |
| AUPRC | "Área bajo la curva PR" | Resume la curva de precisión-recall en un solo número; es más informativo que el AUC-ROC cuando las clases están fuertemente desbalanceadas |
| Coeficiente de correlación de Matthews | "La métrica equilibrada" | Una correlación entre las etiquetas predichas y las reales que da una puntuación alta solo cuando el modelo rinde bien en ambas clases |
| Aprendizaje sensible al costo | "Distintos errores cuestan distintas cantidades" | Incorporar en el objetivo de entrenamiento los costos reales de la clasificación errónea para que el modelo optimice el costo total, no la cantidad de errores |
| Sobremuestreo aleatorio | "Duplicar la minoritaria" | Repetir muestras de la clase minoritaria para equilibrar las cantidades de cada clase; simple pero con riesgo de sobreajuste a los puntos duplicados |

## Lecturas adicionales

- [SMOTE: Synthetic Minority Over-sampling Technique (Chawla et al., 2002)](https://arxiv.org/abs/1106.1813) -- el artículo original de SMOTE, todavía el trabajo más citado sobre aprendizaje con datos desbalanceados
- [Learning from Imbalanced Data (He & Garcia, 2009)](https://ieeexplore.ieee.org/document/5128907) -- revisión exhaustiva que cubre enfoques de muestreo, sensibles al costo y algorítmicos
- [documentación de imbalanced-learn](https://imbalanced-learn.org/stable/) -- biblioteca de Python con variantes de SMOTE, estrategias de submuestreo e integración con pipelines
- [The Precision-Recall Plot Is More Informative than the ROC Plot (Saito & Rehmsmeier, 2015)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0118432) -- cuándo y por qué preferir las curvas PR a las curvas ROC en problemas desbalanceados