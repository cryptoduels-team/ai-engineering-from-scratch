# Evaluación de modelos

> Un modelo es tan bueno como la forma en que lo mides.

**Type:** Build
**Languages:** Python
**Prerequisites:** Fase 1 (Probabilidad y Distribuciones, Estadística para ML), Fase 2 Lecciones 1-8
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar desde cero la validación cruzada K-fold y la K-fold estratificada, y explicar por qué la estratificación es importante para datos desbalanceados
- Calcular desde cero precisión, recall, F1, AUC-ROC y métricas de regresión (MSE, RMSE, MAE, R-squared)
- Interpretar curvas de aprendizaje para diagnosticar si un modelo sufre de sesgo alto o varianza alta
- Identificar errores comunes de evaluación, incluyendo la fuga de datos, la elección incorrecta de métricas y la contaminación del conjunto de test

## El problema

Entrenaste un modelo. Obtiene un 95% de exactitud en tus datos. ¿Es bueno?

Quizás. Quizás no. Si el 95% de tus datos pertenece a una sola clase, un modelo que siempre predice esa clase obtiene un 95% de exactitud siendo completamente inútil. Si evaluaste sobre los mismos datos con los que entrenaste, el número del 95% no significa nada porque el modelo simplemente memorizó las respuestas. Si tu dataset tiene una componente temporal y lo barajaste aleatoriamente antes de dividirlo, tu modelo podría estar usando datos del futuro para predecir el pasado.

La evaluación de modelos es donde falla la mayoría de los proyectos de ML. La métrica equivocada hace que un mal modelo parezca bueno. La división equivocada permite que un modelo haga trampa. La comparación equivocada te hace elegir el peor modelo. Evaluar correctamente no es opcional. Es la diferencia entre un modelo que funciona en producción y uno que falla en el momento en que ve datos reales.

## El concepto

### Entrenamiento, Validación y Test

```mermaid
flowchart LR
    A[Full Dataset] --> B[Train Set 60-70%]
    A --> C[Validation Set 15-20%]
    A --> D[Test Set 15-20%]
    B --> E[Fit Model]
    E --> C
    C --> F[Tune Hyperparameters]
    F --> E
    F --> G[Final Model]
    G --> D
    D --> H[Report Performance]
```

Tres divisiones, tres propósitos:

- **Conjunto de entrenamiento**: el modelo aprende de estos datos. Ve estos ejemplos durante el entrenamiento.
- **Conjunto de validación**: se usa para ajustar hiperparámetros y seleccionar entre modelos. El modelo nunca entrena con estos datos, pero tus decisiones están influidas por ellos.
- **Conjunto de test**: se usa exactamente una vez, al final, para reportar el rendimiento final. Si miras el rendimiento en test y luego vuelves para cambiar tu modelo, ya no es un conjunto de test. Se ha convertido en un segundo conjunto de validación.

El conjunto de test es tu garantía de hold-out de que el rendimiento reportado refleja cómo se desempeñará el modelo con datos verdaderamente no vistos.

### Validación cruzada K-fold

Con datasets pequeños, una única división train/validation desperdicia datos y produce estimaciones ruidosas. La validación cruzada K-fold usa todos los datos tanto para entrenamiento como para validación:

```mermaid
flowchart TB
    subgraph Fold1["Fold 1"]
        direction LR
        V1["Val"] --- T1a["Train"] --- T1b["Train"] --- T1c["Train"] --- T1d["Train"]
    end
    subgraph Fold2["Fold 2"]
        direction LR
        T2a["Train"] --- V2["Val"] --- T2b["Train"] --- T2c["Train"] --- T2d["Train"]
    end
    subgraph Fold3["Fold 3"]
        direction LR
        T3a["Train"] --- T3b["Train"] --- V3["Val"] --- T3c["Train"] --- T3d["Train"]
    end
    subgraph Fold4["Fold 4"]
        direction LR
        T4a["Train"] --- T4b["Train"] --- T4c["Train"] --- V4["Val"] --- T4d["Train"]
    end
    subgraph Fold5["Fold 5"]
        direction LR
        T5a["Train"] --- T5b["Train"] --- T5c["Train"] --- T5d["Train"] --- V5["Val"]
    end
    Fold1 --> R["Average scores"]
    Fold2 --> R
    Fold3 --> R
    Fold4 --> R
    Fold5 --> R
```

1. Divide los datos en $K$ folds de igual tamaño
2. Para cada fold, entrena con $K-1$ folds y valida con el fold restante
3. Promedia las $K$ puntuaciones de validación

$K=5$ o $K=10$ son elecciones estándar. Cada punto de datos se usa para validación exactamente una vez. La puntuación promedio es una estimación más estable que cualquier división única.

**K-fold estratificado**: preserva la distribución de clases en cada fold. Si tu dataset es 70% clase A y 30% clase B, cada fold tendrá aproximadamente la misma proporción. Esto es importante para datasets desbalanceados, donde una división aleatoria podría poner todas las muestras de la clase minoritaria en un solo fold.

### Métricas de clasificación

**Matriz de confusión**: la base. Para clasificación binaria:

|  | Predicho Positivo | Predicho Negativo |
|--|---|---|
| Realmente Positivo | Verdadero Positivo (TP) | Falso Negativo (FN) |
| Realmente Negativo | Falso Positivo (FP) | Verdadero Negativo (TN) |

De esta matriz se derivan todas las demás métricas:

- **Exactitud** (accuracy) = $(TP + TN) / (TP + TN + FP + FN)$. Fracción de predicciones correctas. Resulta engañosa cuando las clases están desbalanceadas.
- **Precisión** = $TP / (TP + FP)$. De todo lo que se predijo como positivo, ¿cuántos lo eran realmente? Es útil cuando los falsos positivos son costosos (p. ej., un filtro de spam que marca correos reales como spam).
- **Recall** (sensibilidad) = $TP / (TP + FN)$. De todos los positivos reales, ¿cuántos capturamos? Es útil cuando los falsos negativos son costosos (p. ej., una prueba de detección de cáncer que pasa por alto un tumor).
- **Puntuación F1** = $2 \cdot \text{precision} \cdot \text{recall} / (\text{precision} + \text{recall})$. Media armónica de la precisión y el recall. Equilibra ambas cuando ninguna domina claramente.
- **AUC-ROC**: Área bajo la curva ROC (Receiver Operating Characteristic). Grafica la tasa de verdaderos positivos frente a la tasa de falsos positivos a diversos umbrales de clasificación. AUC = 0.5 significa adivinar al azar; AUC = 1.0 significa separación perfecta. Es independiente del umbral: mide qué tan bien el modelo ordena los positivos por encima de los negativos, independientemente del punto de corte que elijas.

### Métricas de regresión

- **MSE** (error cuadrático medio) = $\text{mean}((y_{\text{true}} - y_{\text{pred}})^2)$. Penaliza los errores grandes de manera cuadrática. Es sensible a los valores atípicos.
- **RMSE** (raíz del error cuadrático medio) = $\sqrt{\text{MSE}}$. Tiene las mismas unidades que la variable objetivo. Es más fácil de interpretar que el MSE.
- **MAE** (error absoluto medio) = $\text{mean}(\lvert y_{\text{true}} - y_{\text{pred}} \rvert)$. Trata todos los errores de manera lineal. Es más robusto a los valores atípicos que el MSE.
- **R-squared** (R cuadrado) = $1 - SS_{\text{res}} / SS_{\text{tot}}$, donde $SS_{\text{res}} = \sum (y_{\text{true}} - y_{\text{pred}})^2$ y $SS_{\text{tot}} = \sum (y_{\text{true}} - y_{\text{mean}})^2$. Fracción de la varianza explicada por el modelo. $R^2 = 1.0$ es perfecto. $R^2 = 0.0$ significa que el modelo no es mejor que predecir siempre la media. $R^2$ puede ser negativo si el modelo es peor que la media.

### Curvas de aprendizaje

Grafica las puntuaciones de entrenamiento y validación en función del tamaño del conjunto de entrenamiento:

- **Sesgo alto (subajuste)**: ambas curvas convergen a una puntuación baja. Añadir más datos no ayudará. Necesitas un modelo más complejo.
- **Varianza alta (sobreajuste)**: la puntuación de entrenamiento es alta, pero la de validación es mucho más baja. La brecha entre ambas es grande. Añadir más datos debería ayudar.

### Curvas de validación

Grafica las puntuaciones de entrenamiento y validación en función de un hiperparámetro:

- Con baja complejidad: ambas puntuaciones son bajas (subajuste)
- Con la complejidad adecuada: ambas puntuaciones son altas y están cerca entre sí
- Con alta complejidad: la puntuación de entrenamiento se mantiene alta pero la de validación cae (sobreajuste)

El valor óptimo del hiperparámetro es donde la puntuación de validación alcanza su máximo.

### Errores comunes de evaluación

**Fuga de datos** (data leakage): información del conjunto de test se filtra hacia el entrenamiento. Ejemplos: ajustar un scaler con el dataset completo antes de dividir, incluir datos futuros en la predicción de series temporales, usar una característica que se deriva del objetivo. Divide primero, preprocesa después.

**Desbalance de clases**: el 99% de las transacciones son legítimas y el 1% son fraude. Un modelo que siempre predice "legítimo" obtiene un 99% de exactitud. En su lugar, usa precisión, recall, F1 o AUC-ROC.

**Métrica equivocada**: optimizar la exactitud cuando deberías optimizar el recall (diagnóstico médico), u optimizar el RMSE cuando tus datos tienen valores atípicos muy extremos (usa el MAE en su lugar).

**No usar divisiones estratificadas**: con datos desbalanceados, una división aleatoria podría dejar muy pocas muestras de la clase minoritaria en el fold de validación, lo que produce estimaciones inestables.

**Probar demasiado seguido**: cada vez que miras el rendimiento en test y haces ajustes, sobreajustas al conjunto de test. El conjunto de test es de un solo uso.

```figure
precision-recall-threshold
```

## Constrúyelo

### Paso 1: División train/validation/test

```python
import random
import math


def train_val_test_split(X, y, train_ratio=0.6, val_ratio=0.2, seed=42):
    random.seed(seed)
    n = len(X)
    indices = list(range(n))
    random.shuffle(indices)

    train_end = int(n * train_ratio)
    val_end = int(n * (train_ratio + val_ratio))

    train_idx = indices[:train_end]
    val_idx = indices[train_end:val_end]
    test_idx = indices[val_end:]

    X_train = [X[i] for i in train_idx]
    y_train = [y[i] for i in train_idx]
    X_val = [X[i] for i in val_idx]
    y_val = [y[i] for i in val_idx]
    X_test = [X[i] for i in test_idx]
    y_test = [y[i] for i in test_idx]

    return X_train, y_train, X_val, y_val, X_test, y_test
```

### Paso 2: Validación cruzada K-fold y K-fold estratificada

```python
def kfold_split(n, k=5, seed=42):
    random.seed(seed)
    indices = list(range(n))
    random.shuffle(indices)

    fold_size = n // k
    folds = []

    for i in range(k):
        start = i * fold_size
        end = start + fold_size if i < k - 1 else n
        val_idx = indices[start:end]
        train_idx = indices[:start] + indices[end:]
        folds.append((train_idx, val_idx))

    return folds


def stratified_kfold_split(y, k=5, seed=42):
    random.seed(seed)

    class_indices = {}
    for i, label in enumerate(y):
        class_indices.setdefault(label, []).append(i)

    for label in class_indices:
        random.shuffle(class_indices[label])

    folds = [{"train": [], "val": []} for _ in range(k)]

    for label, indices in class_indices.items():
        fold_size = len(indices) // k
        for i in range(k):
            start = i * fold_size
            end = start + fold_size if i < k - 1 else len(indices)
            val_part = indices[start:end]
            train_part = indices[:start] + indices[end:]
            folds[i]["val"].extend(val_part)
            folds[i]["train"].extend(train_part)

    return [(f["train"], f["val"]) for f in folds]


def cross_validate(X, y, model_fn, k=5, metric_fn=None, stratified=False):
    n = len(X)

    if stratified:
        folds = stratified_kfold_split(y, k)
    else:
        folds = kfold_split(n, k)

    scores = []
    for train_idx, val_idx in folds:
        X_train = [X[i] for i in train_idx]
        y_train = [y[i] for i in train_idx]
        X_val = [X[i] for i in val_idx]
        y_val = [y[i] for i in val_idx]

        model = model_fn()
        model.fit(X_train, y_train)
        predictions = [model.predict(x) for x in X_val]

        if metric_fn:
            score = metric_fn(y_val, predictions)
        else:
            score = sum(1 for yt, yp in zip(y_val, predictions) if yt == yp) / len(y_val)
        scores.append(score)

    return scores
```

### Paso 3: Matriz de confusión y métricas de clasificación

```python
def confusion_matrix(y_true, y_pred):
    tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
    tn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 0)
    fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)
    fn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 0)
    return tp, tn, fp, fn


def accuracy(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    total = tp + tn + fp + fn
    return (tp + tn) / total if total > 0 else 0.0


def precision(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    return tp / (tp + fp) if (tp + fp) > 0 else 0.0


def recall(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    return tp / (tp + fn) if (tp + fn) > 0 else 0.0


def f1_score(y_true, y_pred):
    p = precision(y_true, y_pred)
    r = recall(y_true, y_pred)
    return 2 * p * r / (p + r) if (p + r) > 0 else 0.0


def roc_curve(y_true, y_scores):
    thresholds = sorted(set(y_scores), reverse=True)
    tpr_list = []
    fpr_list = []

    total_positives = sum(y_true)
    total_negatives = len(y_true) - total_positives

    for threshold in thresholds:
        y_pred = [1 if s >= threshold else 0 for s in y_scores]
        tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
        fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)

        tpr = tp / total_positives if total_positives > 0 else 0.0
        fpr = fp / total_negatives if total_negatives > 0 else 0.0

        tpr_list.append(tpr)
        fpr_list.append(fpr)

    return fpr_list, tpr_list, thresholds


def auc_roc(y_true, y_scores):
    fpr_list, tpr_list, _ = roc_curve(y_true, y_scores)

    pairs = sorted(zip(fpr_list, tpr_list))
    fpr_sorted = [p[0] for p in pairs]
    tpr_sorted = [p[1] for p in pairs]

    area = 0.0
    for i in range(1, len(fpr_sorted)):
        width = fpr_sorted[i] - fpr_sorted[i - 1]
        height = (tpr_sorted[i] + tpr_sorted[i - 1]) / 2
        area += width * height

    return area
```

### Paso 4: Métricas de regresión

```python
def mse(y_true, y_pred):
    n = len(y_true)
    return sum((yt - yp) ** 2 for yt, yp in zip(y_true, y_pred)) / n


def rmse(y_true, y_pred):
    return math.sqrt(mse(y_true, y_pred))


def mae(y_true, y_pred):
    n = len(y_true)
    return sum(abs(yt - yp) for yt, yp in zip(y_true, y_pred)) / n


def r_squared(y_true, y_pred):
    mean_y = sum(y_true) / len(y_true)
    ss_res = sum((yt - yp) ** 2 for yt, yp in zip(y_true, y_pred))
    ss_tot = sum((yt - mean_y) ** 2 for yt in y_true)
    if ss_tot == 0:
        return 0.0
    return 1.0 - ss_res / ss_tot
```

### Paso 5: Curvas de aprendizaje

```python
def learning_curve(X, y, model_fn, metric_fn, train_sizes=None, val_ratio=0.2, seed=42):
    random.seed(seed)
    n = len(X)
    indices = list(range(n))
    random.shuffle(indices)

    val_size = int(n * val_ratio)
    val_idx = indices[:val_size]
    pool_idx = indices[val_size:]

    X_val = [X[i] for i in val_idx]
    y_val = [y[i] for i in val_idx]

    if train_sizes is None:
        train_sizes = [int(len(pool_idx) * r) for r in [0.1, 0.2, 0.4, 0.6, 0.8, 1.0]]

    train_scores = []
    val_scores = []

    for size in train_sizes:
        subset = pool_idx[:size]
        X_train = [X[i] for i in subset]
        y_train = [y[i] for i in subset]

        model = model_fn()
        model.fit(X_train, y_train)

        train_pred = [model.predict(x) for x in X_train]
        val_pred = [model.predict(x) for x in X_val]

        train_scores.append(metric_fn(y_train, train_pred))
        val_scores.append(metric_fn(y_val, val_pred))

    return train_sizes, train_scores, val_scores
```

### Paso 6: Un clasificador sencillo para pruebas, más la demo completa

```python
class SimpleLogistic:
    def __init__(self, lr=0.1, epochs=100):
        self.lr = lr
        self.epochs = epochs
        self.weights = None
        self.bias = 0.0

    def sigmoid(self, z):
        z = max(-500, min(500, z))
        return 1.0 / (1.0 + math.exp(-z))

    def fit(self, X, y):
        n_features = len(X[0])
        self.weights = [0.0] * n_features
        self.bias = 0.0

        for _ in range(self.epochs):
            for xi, yi in zip(X, y):
                z = sum(w * x for w, x in zip(self.weights, xi)) + self.bias
                pred = self.sigmoid(z)
                error = yi - pred
                for j in range(n_features):
                    self.weights[j] += self.lr * error * xi[j]
                self.bias += self.lr * error

    def predict_proba(self, x):
        z = sum(w * xi for w, xi in zip(self.weights, x)) + self.bias
        return self.sigmoid(z)

    def predict(self, x):
        return 1 if self.predict_proba(x) >= 0.5 else 0


class SimpleLinearRegression:
    def __init__(self, lr=0.001, epochs=200):
        self.lr = lr
        self.epochs = epochs
        self.weights = None
        self.bias = 0.0

    def fit(self, X, y):
        n_features = len(X[0])
        self.weights = [0.0] * n_features
        self.bias = 0.0
        n = len(X)

        for _ in range(self.epochs):
            for xi, yi in zip(X, y):
                pred = sum(w * x for w, x in zip(self.weights, xi)) + self.bias
                error = yi - pred
                for j in range(n_features):
                    self.weights[j] += self.lr * error * xi[j] / n
                self.bias += self.lr * error / n

    def predict(self, x):
        return sum(w * xi for w, xi in zip(self.weights, x)) + self.bias


def standardize(values):
    n = len(values)
    mean = sum(values) / n
    var = sum((v - mean) ** 2 for v in values) / n
    std = math.sqrt(var) if var > 0 else 1.0
    return [(v - mean) / std for v in values], mean, std


def make_classification_data(n=300, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        x1 = random.gauss(0, 1)
        x2 = random.gauss(0, 1)
        label = 1 if (x1 + x2 + random.gauss(0, 0.5)) > 0 else 0
        X.append([x1, x2])
        y.append(label)
    return X, y


def make_regression_data(n=200, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        x1 = random.uniform(0, 10)
        x2 = random.uniform(0, 5)
        target = 3 * x1 + 2 * x2 + random.gauss(0, 2)
        X.append([x1, x2])
        y.append(target)
    return X, y


def make_imbalanced_data(n=300, minority_ratio=0.05, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        if random.random() < minority_ratio:
            x1 = random.gauss(3, 0.5)
            x2 = random.gauss(3, 0.5)
            label = 1
        else:
            x1 = random.gauss(0, 1)
            x2 = random.gauss(0, 1)
            label = 0
        X.append([x1, x2])
        y.append(label)
    return X, y


if __name__ == "__main__":
    X_clf, y_clf = make_classification_data(300)

    print("=== Train/Validation/Test Split ===")
    X_train, y_train, X_val, y_val, X_test, y_test = train_val_test_split(X_clf, y_clf)
    print(f"  Train: {len(X_train)}, Val: {len(X_val)}, Test: {len(X_test)}")
    print(f"  Train class distribution: {sum(y_train)}/{len(y_train)} positive")
    print(f"  Val class distribution: {sum(y_val)}/{len(y_val)} positive")

    model = SimpleLogistic(lr=0.1, epochs=200)
    model.fit(X_train, y_train)

    print("\n=== Classification Metrics ===")
    y_pred = [model.predict(x) for x in X_test]
    tp, tn, fp, fn = confusion_matrix(y_test, y_pred)
    print(f"  Confusion matrix: TP={tp}, TN={tn}, FP={fp}, FN={fn}")
    print(f"  Accuracy:  {accuracy(y_test, y_pred):.4f}")
    print(f"  Precision: {precision(y_test, y_pred):.4f}")
    print(f"  Recall:    {recall(y_test, y_pred):.4f}")
    print(f"  F1 Score:  {f1_score(y_test, y_pred):.4f}")

    y_scores = [model.predict_proba(x) for x in X_test]
    auc = auc_roc(y_test, y_scores)
    print(f"  AUC-ROC:   {auc:.4f}")

    print("\n=== K-Fold Cross-Validation (K=5) ===")
    cv_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        k=5,
        metric_fn=accuracy,
    )
    mean_cv = sum(cv_scores) / len(cv_scores)
    std_cv = math.sqrt(sum((s - mean_cv) ** 2 for s in cv_scores) / len(cv_scores))
    print(f"  Fold scores: {[round(s, 4) for s in cv_scores]}")
    print(f"  Mean: {mean_cv:.4f} (+/- {std_cv:.4f})")

    print("\n=== Stratified K-Fold Cross-Validation (K=5) ===")
    strat_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        k=5,
        metric_fn=accuracy,
        stratified=True,
    )
    strat_mean = sum(strat_scores) / len(strat_scores)
    strat_std = math.sqrt(sum((s - strat_mean) ** 2 for s in strat_scores) / len(strat_scores))
    print(f"  Fold scores: {[round(s, 4) for s in strat_scores]}")
    print(f"  Mean: {strat_mean:.4f} (+/- {strat_std:.4f})")

    print("\n=== Imbalanced Data: Why Accuracy Lies ===")
    X_imb, y_imb = make_imbalanced_data(300, minority_ratio=0.05)
    positives = sum(y_imb)
    print(f"  Class distribution: {positives} positive, {len(y_imb) - positives} negative ({positives/len(y_imb)*100:.1f}% positive)")

    always_negative = [0] * len(y_imb)
    print(f"  Always-negative baseline:")
    print(f"    Accuracy:  {accuracy(y_imb, always_negative):.4f}")
    print(f"    Precision: {precision(y_imb, always_negative):.4f}")
    print(f"    Recall:    {recall(y_imb, always_negative):.4f}")
    print(f"    F1 Score:  {f1_score(y_imb, always_negative):.4f}")

    X_tr_i, y_tr_i, X_v_i, y_v_i, X_te_i, y_te_i = train_val_test_split(X_imb, y_imb)
    model_imb = SimpleLogistic(lr=0.5, epochs=500)
    model_imb.fit(X_tr_i, y_tr_i)
    y_pred_imb = [model_imb.predict(x) for x in X_te_i]
    print(f"\n  Trained model on imbalanced data:")
    print(f"    Accuracy:  {accuracy(y_te_i, y_pred_imb):.4f}")
    print(f"    Precision: {precision(y_te_i, y_pred_imb):.4f}")
    print(f"    Recall:    {recall(y_te_i, y_pred_imb):.4f}")
    print(f"    F1 Score:  {f1_score(y_te_i, y_pred_imb):.4f}")

    print("\n=== Regression Metrics ===")
    X_reg, y_reg = make_regression_data(200)

    col0 = [x[0] for x in X_reg]
    col1 = [x[1] for x in X_reg]
    col0_s, m0, s0 = standardize(col0)
    col1_s, m1, s1 = standardize(col1)
    X_reg_scaled = [[col0_s[i], col1_s[i]] for i in range(len(X_reg))]

    X_tr_r, y_tr_r, X_v_r, y_v_r, X_te_r, y_te_r = train_val_test_split(X_reg_scaled, y_reg)
    reg_model = SimpleLinearRegression(lr=0.01, epochs=500)
    reg_model.fit(X_tr_r, y_tr_r)
    y_pred_r = [reg_model.predict(x) for x in X_te_r]

    print(f"  MSE:       {mse(y_te_r, y_pred_r):.4f}")
    print(f"  RMSE:      {rmse(y_te_r, y_pred_r):.4f}")
    print(f"  MAE:       {mae(y_te_r, y_pred_r):.4f}")
    print(f"  R-squared: {r_squared(y_te_r, y_pred_r):.4f}")

    mean_baseline = [sum(y_tr_r) / len(y_tr_r)] * len(y_te_r)
    print(f"\n  Mean baseline:")
    print(f"    MSE:       {mse(y_te_r, mean_baseline):.4f}")
    print(f"    R-squared: {r_squared(y_te_r, mean_baseline):.4f}")

    print("\n=== Learning Curve ===")
    sizes, train_sc, val_sc = learning_curve(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        metric_fn=accuracy,
    )
    print(f"  {'Size':>6} {'Train':>8} {'Val':>8}")
    for s, tr, va in zip(sizes, train_sc, val_sc):
        print(f"  {s:>6} {tr:>8.4f} {va:>8.4f}")

    print("\n=== Statistical Model Comparison ===")
    model_a_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=100),
        k=5, metric_fn=accuracy,
    )
    model_b_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=500),
        k=5, metric_fn=accuracy,
    )
    diffs = [a - b for a, b in zip(model_a_scores, model_b_scores)]
    mean_diff = sum(diffs) / len(diffs)
    std_diff = math.sqrt(sum((d - mean_diff) ** 2 for d in diffs) / len(diffs))
    t_stat = mean_diff / (std_diff / math.sqrt(len(diffs))) if std_diff > 0 else 0.0
    print(f"  Model A (100 epochs) mean: {sum(model_a_scores)/len(model_a_scores):.4f}")
    print(f"  Model B (500 epochs) mean: {sum(model_b_scores)/len(model_b_scores):.4f}")
    print(f"  Mean difference: {mean_diff:.4f}")
    print(f"  Paired t-statistic: {t_stat:.4f}")
    print(f"  (|t| > 2.78 for significance at p<0.05 with df=4)")
```

## Úsalo

Con scikit-learn, la evaluación está integrada en el flujo de trabajo:

```python
from sklearn.model_selection import cross_val_score, StratifiedKFold, learning_curve
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, confusion_matrix, mean_squared_error, r2_score,
)
from sklearn.linear_model import LogisticRegression

model = LogisticRegression()
scores = cross_val_score(model, X, y, cv=StratifiedKFold(5), scoring="f1")
```

Las versiones hechas desde cero muestran exactamente qué hace la validación cruzada (sin magia, solo bucles for y seguimiento de índices), cómo se calcula cada métrica (solo contar TP/FP/TN/FN) y por qué importa la estratificación (preservar las proporciones de clase en cada fold). Las versiones de la biblioteca añaden paralelismo, más opciones de puntuación e integración con pipelines.

## Publícalo

Esta lección produce:
- `outputs/skill-evaluation.md` - una skill que cubre la estrategia de evaluación para modelos de clasificación y regresión

## Ejercicios

1. Implementa curvas precisión-recall: grafica precisión frente a recall en diferentes umbrales. Calcula la precisión promedio (área bajo la curva PR). Compara la curva PR con la curva ROC en un dataset desbalanceado y explica cuándo es más informativa cada una.
2. Construye un bucle de validación cruzada anidada: el bucle externo evalúa el rendimiento del modelo y el bucle interno ajusta los hiperparámetros. Úsalo para comparar dos modelos de forma justa sin filtrar datos de validación en la evaluación.
3. Implementa una prueba de permutación para comparar modelos: baraja las etiquetas, reentrena y mide el rendimiento. Repite 100 veces para construir una distribución nula. Calcula el valor p del rendimiento observado del modelo respecto a esta distribución.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Sobreajuste | "Memorizar los datos de entrenamiento" | El modelo captura el ruido de los datos de entrenamiento, desempeñándose bien en entrenamiento pero mal en datos no vistos |
| Validación cruzada | "Probar en diferentes subconjuntos" | Rotar sistemáticamente qué porción de los datos se usa para validación, promediando los resultados de todas las rotaciones |
| Precisión | "Cuántos positivos predichos son correctos" | $TP / (TP + FP)$: la fracción de predicciones positivas que son realmente positivas |
| Recall | "Cuántos positivos reales encontramos" | $TP / (TP + FN)$: la fracción de positivos reales que fueron correctamente identificados |
| AUC-ROC | "Qué tan bien el modelo separa las clases" | El área bajo la curva de la tasa de verdaderos positivos frente a la tasa de falsos positivos en todos los umbrales, desde 0.5 (aleatorio) hasta 1.0 (perfecto) |
| R-squared | "Cuánta varianza se explica" | $1 - (\text{sum of squared residuals} / \text{total sum of squares})$: la fracción de la varianza del objetivo capturada por el modelo |
| Fuga de datos | "El modelo hizo trampa" | Usar información durante el entrenamiento que no estaría disponible en el momento de la predicción, lo que lleva a una evaluación optimista |
| Curva de aprendizaje | "Cómo cambia el rendimiento con más datos" | Una gráfica de las puntuaciones de entrenamiento y validación frente al tamaño del conjunto de entrenamiento, que revela subajuste o sobreajuste |
| División estratificada | "Mantener equilibradas las proporciones de clase" | Dividir los datos de modo que cada subconjunto tenga la misma proporción de cada clase que el dataset completo |

## Lecturas adicionales

- [scikit-learn Model Selection Guide](https://scikit-learn.org/stable/model_selection.html) - referencia completa sobre validación cruzada, métricas y ajuste de hiperparámetros
- [Beyond Accuracy: Precision and Recall (Google ML Crash Course)](https://developers.google.com/machine-learning/crash-course/classification/precision-and-recall) - explicación clara con ejemplos interactivos
- [A Survey of Cross-Validation Procedures (Arlot & Celisse, 2010)](https://projecteuclid.org/journals/statistics-surveys/volume-4/issue-none/A-survey-of-cross-validation-procedures-for-model-selection/10.1214/09-SS054.full) - tratamiento riguroso de cuándo y por qué funcionan las distintas estrategias de CV