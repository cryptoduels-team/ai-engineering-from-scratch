---
id: classical-ml
title: Classical Machine Learning
code: CM
subtitle: Fit, validate, tune and fix regression, classification and clustering models with scikit-learn.
hue: 120
sources: phases/02-ml-fundamentals/02-linear-regression, phases/02-ml-fundamentals/03-logistic-regression, phases/02-ml-fundamentals/04-decision-trees, phases/02-ml-fundamentals/05-support-vector-machines, phases/02-ml-fundamentals/06-knn-and-distances, phases/02-ml-fundamentals/07-unsupervised-learning, phases/02-ml-fundamentals/08-feature-engineering, phases/02-ml-fundamentals/09-model-evaluation, phases/02-ml-fundamentals/10-bias-variance, phases/02-ml-fundamentals/11-ensemble-methods, phases/02-ml-fundamentals/12-hyperparameter-tuning, phases/02-ml-fundamentals/13-ml-pipelines, phases/02-ml-fundamentals/14-naive-bayes, phases/02-ml-fundamentals/17-imbalanced-data, phases/02-ml-fundamentals/18-feature-selection
source_hash: e9148bde41cb124d
---

## Ajusta un modelo
type: task-table
col: 1
from: phases/02-ml-fundamentals/02-linear-regression/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md

| Tarea | Código |
|---|---|
| Regresión regularizada L2 | `Ridge(alpha=1.0)` |
| Clasificador para positivos raros | `LogisticRegression(class_weight="balanced")` |
| Random forest | `RandomForestClassifier(n_estimators=100, random_state=42)` |
| SVM con kernel | `SVC(kernel="rbf", C=1.0, gamma="scale")` |
| SVM lineal para datos grandes | `LinearSVC(C=1.0, max_iter=10000)` |
| k vecinos más cercanos | `KNeighborsClassifier(n_neighbors=5, metric="euclidean")` |
| Clusters K-Means | `KMeans(n_clusters=3, random_state=42).fit(data)` |
| Clusters de densidad y ruido | `DBSCAN(eps=1.5, min_samples=5).fit(data)` |

## Métricas
type: command-table
col: 2
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

| Métrica | Fórmula y uso |
|---|---|
| Accuracy | $(TP + TN) / (TP + TN + FP + FN)$. Engañosa con clases desbalanceadas |
| Precision | $TP / (TP + FP)$. Úsala cuando los falsos positivos son costosos |
| Recall | $TP / (TP + FN)$. Úsalo cuando los falsos negativos son costosos |
| F1 | $2 \cdot P \cdot R / (P + R)$. Media armónica de ambas |
| AUC-ROC | 0.5 es aleatorio, 1.0 es perfecto. Independiente del umbral |
| R-squared | $1 - SS_{\text{res}} / SS_{\text{tot}}$. Bajo 0 es peor que la media |

## Fórmulas clave
type: concepts
col: 3
from: phases/02-ml-fundamentals/02-linear-regression/docs/en.md, phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/docs/en.md

- **MSE**: $\text{MSE} = \frac{1}{n} \sum (y_{\text{predicted}} - y_{\text{actual}})^2$
- **Ecuación normal**: $w = (X^T X)^{-1} X^T y$. El costo es $O(n^3)$ en features.
- **Ridge**: $\text{Cost} = \text{MSE} + \lambda \sum w_i^2$
- **Log loss**: $-\frac{1}{n} \sum \left( y \log(p) + (1-y) \log(1-p) \right)$, $p = \sigma(wx + b)$
- **Gini**: $\text{Gini}(S) = 1 - \sum_k p_k^2$. 0 es un nodo puro.
- **SVM de margen suave**: $\min \frac{1}{2} \lVert w \rVert^2 + C \sum_i \max(0, 1 - y_i (w^T x_i + b))$
- **Kernel RBF**: $K(x, z) = \exp(-\gamma \lVert x - z \rVert^2)$
- **Split de error**: $\text{Bias}^2 + \text{Variance} + \text{Irreducible Noise}$

## Preprocessing sin fugas
type: annotated-code
col: 2
lang: python
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/code/pipeline.py

```python
# Leaky: the scaler sees the test rows
X_scaled = scaler.fit_transform(X)
# Correct: fit on train, reuse on test
X_train_scaled = scaler.fit_transform(X_train)   # learn mean and std
X_test_scaled = scaler.transform(X_test)         # train statistics only
# Best: one Pipeline object for train and serve
pipe = Pipeline([
    ("scaler", StandardScaler()),
    ("model", LogisticRegression()),
])
pipe.fit(X_train, y_train)                       # fit_transform, then fit
predictions = pipe.predict(X_test)               # transform, then predict
scores = cross_val_score(full_pipe, df, y, cv=5, scoring="accuracy")  # refit per fold
```

## Valida sin leakage
type: flow
col: 4
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md

1. **Split**: reserva un test set. Tócalo exactamente una vez, al final.
2. **Folds**: divide el resto en $K$ folds. Estratifica para las ratios de clase.
3. **Fit**: el scaler llama `fit_transform` sobre los $K-1$ folds de entrenamiento.
4. **Train**: el modelo llama `fit` sobre los folds de entrenamiento escalados.
5. **Score**: el scaler llama `transform` sobre el fold de validación, y luego el modelo predice.
6. **Average**: repite para cada fold y promedia los $K$ scores.
7. **Report**: pontúa el modelo final sobre el test set.

## Preguntas
type: qa
col: 4
from: phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/09-model-evaluation/docs/en.md

- **¿Por qué no MSE para regresión logística?** Con una sigmoid es no convexo. El log loss es convexo.
- **¿Por qué escalar antes de un SVM?** El margen depende de $\lVert w \rVert$.
- **¿Por qué L1 selecciona features?** Empuja algunos pesos exactamente a cero.
- **¿Arregla más data un bias alto?** No. Cambia el modelo.
- **¿Por qué class weights sobre oversampling?** Lo mismo en expectativa, sin filas duplicadas.

## Consejos
type: tips
col: 1
from: phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/08-feature-engineering/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

- Barré primero el learning rate. Fija el resto en los valores por defecto.
- Busca learning rate y regularización en escala log.
- Pon n_estimators alto y deja que early stopping decida.
- Usa validación cruzada anidada para la estimación final.
- Agrega una columna was_this_missing antes de imputar.
- Elige el umbral en el validation set, no en el test set.

## Pipeline con ColumnTransformer
type: architecture
col: 1
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/code/pipeline.py

```arch
node | raw | 1,1 | DataFrame | numeric and categorical
node | num | 1,2 | Numeric columns | age, income, score
node | cat | 2,2 | Categorical columns | city, plan
node | nimp | 1,3 | SimpleImputer | median, then StandardScaler
node | cimp | 2,3 | SimpleImputer | most_frequent, then OneHotEncoder
node | ct | 1,4 | ColumnTransformer | joins both outputs
node | model | 2,4 | Model | GradientBoostingClassifier, predict
edge | raw | num | select
edge | raw | cat | select
edge | num | nimp |
edge | cat | cimp |
edge | nimp | ct |
edge | cimp | ct |
edge | ct | model |
```

## Tunnea hiperparámetros
type: annotated-code
col: 1
lang: python
from: phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md

```python
param_dist = {
    "learning_rate": loguniform(1e-4, 0.5),      # log scale for rates
    "max_depth": randint(2, 10),                 # integer range
    "n_estimators": randint(50, 500),
}
search = RandomizedSearchCV(
    GradientBoostingRegressor(), param_dist,
    n_iter=100, cv=5,                            # 100 samples, 5 folds each
    scoring="neg_mean_squared_error",            # negated, higher is better
    random_state=42, n_jobs=-1,                  # all CPU cores
)
search.fit(X_train, y_train)
print(search.best_params_, -search.best_score_)  # negate back to MSE
```

## Solución de problemas
type: troubleshooting
col: 3
from: phases/02-ml-fundamentals/10-bias-variance/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Error alto en train y test | bias alto | más features, modelo complejo, menos regularización |
| Error bajo en train, alto en test | varianza alta | más datos, regularización, modelo más simple |
| El error de test sube, el de train baja | overfitting en curso | early stopping |
| El score de CV más alto que en producción | scaler ajusteado con todos los datos | Pipeline con cross_val_score |
| Crash con una categoría nueva | el encoder nunca vio el valor | `OneHotEncoder(handle_unknown="ignore")` |
| 99% de accuracy, ningún positivo encontrado | desbalance de clases | class weights, tuning del umbral |
| SVM o KNN puntúan bajo | features sin escalar | `StandardScaler()` primero |
| El mejor valor está en el borde del search | rango demasiado estrecho | ensancha el espacio de búsqueda |

## Valores de partida
type: defaults
col: 3
from: phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Umbral de decisión | 0.5 | bájalo para positivos raros |
| Folds de CV K | 5 | 10 también es estándar |
| Features por split, forest | sqrt(n_features) | n_features / 3 para regresión |
| Árboles en un forest | 100 | n_estimators en el código de la lección |
| learning_rate de boosting | 0.1 | típico 0.01 a 0.3 |
| max_depth de boosting | 3 | clase GradientBoosting de la lección |
| alpha de Naive Bayes | 1.0 | suavizado de Laplace |
| Porción out of bag | 36.8% | validation set gratis |

## Abreviaciones
type: glossary
col: 3
span: 2
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md, phases/02-ml-fundamentals/18-feature-selection/docs/en.md

- **AUC-ROC**: Area Under the Receiver Operating Characteristic curve.
- **SMOTE**: muestras sintéticas de la minoría por interpolación k-NN.
- **GMM**: Gaussian Mixture Model. Clusters suaves por Expectation-Maximization.
- **RFE**: Recursive Feature Elimination. Entrena, rankea, poda, repite.