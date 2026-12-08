---
id: feature-engineering
title: Feature Engineering and Pipelines
code: FE
subtitle: Impute, scale, encode, select and ensemble inside one leak-free pipeline. Python from the lessons.
hue: 30
sources: phases/02-ml-fundamentals/08-feature-engineering, phases/02-ml-fundamentals/11-ensemble-methods, phases/02-ml-fundamentals/13-ml-pipelines, phases/02-ml-fundamentals/18-feature-selection
source_hash: 25a47477c7c00c8d
---

## Un pipeline para columnas mixtas
type: architecture
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md

```arch
node | raw | 1,1 | Training data | X_train only
node | num | 2,1 | numeric_pipe | median impute, scale
node | cat | 2,2 | categorical_pipe | most_frequent, one-hot
node | pre | 3,1 | ColumnTransformer | preprocess step
node | model | 4,1 | Model | GradientBoostingClassifier
node | pred | 4,2 | Prediction | transform, then predict
edge | raw | num | numeric cols
edge | raw | cat | categorical cols
edge | num | pre |
edge | cat | pre |
edge | pre | model | fit
edge | model | pred |
```

## Constrúyelo en sklearn
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md

```python
numeric_pipe = Pipeline([
    ("impute", SimpleImputer(strategy="median")),
    ("scale", StandardScaler()),
])
categorical_pipe = Pipeline([
    ("impute", SimpleImputer(strategy="most_frequent")),
    ("encode", OneHotEncoder(handle_unknown="ignore")),  # unseen city gives zeros
])
preprocessor = ColumnTransformer([
    ("num", numeric_pipe, ["age", "income", "score"]),
    ("cat", categorical_pipe, ["city", "gender", "plan"]),
])
full_pipeline = Pipeline([("preprocess", preprocessor),
                          ("model", GradientBoostingClassifier())])
```

## Qué hacen fit y predict
type: flow
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/code/pipeline.py

1. **Split primero**: `X_train, X_test = X[:800], X[800:]` antes de cualquier fit.
2. **pipe.fit**: cada transformer llama `fit_transform` sobre X_train.
3. **pipe.fit**: el último paso llama `fit` sobre el X_train transformado.
4. **pipe.predict**: cada transformer llama `transform`, no `fit_transform`.
5. **pipe.predict**: el modelo llama `predict` sobre el X_test transformado.
6. **Cross-validation**: cada fold fittea el preprocessor con su propio split de entrenamiento.

## Tareas de transform y encode
type: task-table
from: phases/02-ml-fundamentals/08-feature-engineering/code/features.py

| Tarea | Código |
|---|---|
| Escala a [0, 1] | `min_max_scale(values)` |
| Media 0, std 1 | `standardize(values)` |
| Comprime la asimetría derecha | `log_transform(values)` usa log(v + 1) |
| Bins de ancho igual | `bin_values(values, n_bins=5)` |
| Cuadrados y pares | `polynomial_features(row, degree=2)` |
| Media del objetivo suavizada | `target_encode(feature_values, target_values, smoothing=10)` |
| Marca huecos primero | `add_missing_indicator(values)` |
| Pesos de texto | `tfidf(documents)` devuelve vectores y vocabulario |

## Tareas de feature selection
type: task-table
from: phases/02-ml-fundamentals/18-feature-selection/code/feature_selection.py, phases/02-ml-fundamentals/18-feature-selection/docs/en.md

| Tarea | Código |
|---|---|
| Elimina columnas casi constantes | `variance_threshold(X, threshold=0.01)` |
| Ordena por MI | `mutual_information(X, y, n_bins=10)` |
| Poda por peso | `rfe(X, y, n_features_to_select=5)` |
| Pone pesos en cero con L1 | `l1_feature_selection(X, y, alpha=0.1)` |
| Importancia por split-gain | `tree_importance(X, y, n_trees=50)` |
| RFE de sklearn | `RFE(LogisticRegression(), n_features_to_select=10)` |
| L1 de sklearn | `SelectFromModel(Lasso(alpha=0.01))` |
| Árboles de sklearn | `rf.feature_importances_` |

## Ensembles: usa X cuando
type: command-table
from: phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md

| Comando | Qué hace |
|---|---|
| Bagging / Random Forest | Corta varianza. Datos ruidosos, muchas features |
| AdaBoost | Corta bias. Datos limpios. Le afectan los outliers |
| Gradient Boosting | Corta bias. Datos tabulares. Fácil de overfitear |
| XGBoost / LightGBM | Ambos. Empieza aquí para ML tabular en producción |
| Stacking | Ambos. Último 1-2% de accuracy. Usa meta-features con CV |
| Soft voting | Promedia probabilidades de modelos diversos |

## Loops de boosting
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/code/ensembles.py

```python
weights = np.full(n, 1 / n)                  # AdaBoost starts uniform
err = np.clip(err, 1e-10, 1 - 1e-10)         # weighted stump error
alpha = 0.5 * np.log((1 - err) / err)        # low error, high vote
weights *= np.exp(-alpha * y * pred)         # misses gain weight
weights /= weights.sum()
self.initial_pred = np.mean(y)               # gradient boosting start
residuals = y - current_pred                 # squared error gradient
current_pred += self.lr * update             # shrink each tree
```

## Valores por defecto y números
type: defaults
from: phases/02-ml-fundamentals/08-feature-engineering/code/features.py, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/code/ensembles.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `smoothing` de target encoding | 10 | Atrae categorías raras hacia la media global |
| Umbral de `remove_correlated` | 0.9 | Elimina la segunda columna de un par |
| `n_estimators` de `AdaBoostScratch` | 50 | Decision stumps |
| `GradientBoostingScratch` | 100 | learning_rate=0.1, max_depth=3 |
| `BaggingClassifier` | 20 | n_estimators=20, max_depth=5 |
| Rango de learning rate | 0.01 a 0.3 | Menor necesita más árboles |
| Filas únicas en bootstrap | 63.2% | 36.8% out-of-bag para validación |
| Features por split del forest | `sqrt(n_features)` | `n_features / 3` para regresión |

## Fallos de pipeline
type: troubleshooting
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/08-feature-engineering/docs/en.md, phases/02-ml-fundamentals/18-feature-selection/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Score de test demasiado alto | El scaler se fittea antes del split | Usa Pipeline con `cross_val_score` |
| Los outputs de train y serve difieren | Transforms fuera del pipeline | Un solo objeto Pipeline para ambos |
| Crash con una ciudad nueva | El encoder nunca vio el valor | `OneHotEncoder(handle_unknown="ignore")` |
| Se rompe con un cambio de schema | Nombres de columna hardcodeados | Listas de nombres de columna desde config |
| Un ID aleatorio rankea alto | Sesgo de cardinalidad de la importancia por árboles | Verifica con permutation importance |
| El target encoding hace overfit | Se encodeó sobre filas de test | Fittee solo con datos de train, suaviza |
| Stacking con fuga | Meta-features de datos fitted | Genera con cross-validation |

## Fórmulas
type: concepts
from: phases/02-ml-fundamentals/08-feature-engineering/docs/en.md, phases/02-ml-fundamentals/18-feature-selection/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md

- **TF-IDF**: $\frac{\text{count in doc}}{\text{words in doc}} \cdot \log \frac{\text{docs}}{\text{docs with word}}$
- **Información mutua**: $I(X; Y) = \sum_x \sum_y p(x, y) \log \frac{p(x, y)}{p(x) p(y)}$, cero cuando son independientes.
- **Loss L1**: error de predicción más $\alpha \sum \lvert w_i \rvert$. Un alpha más alto ceros más pesos.
- **Voto mayoritario**: 21 clasificadores al 60% dan ~74%. 101 dan 84%.
- **Costo de RFE**: $N - \text{target}$ entrenamientos. De 500 features a 10 son 490 corridas.
- **Bins de MI**: $\sqrt{n}$ bins o la regla de Sturges $1 + \log_2 n$.

## Preguntas
type: qa
from: phases/02-ml-fundamentals/08-feature-engineering/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/18-feature-selection/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md

- **¿Por qué escalar features?** K-Means, KNN y SVM usan distancia. Escalar hace que todas las features cuenten igual.
- **¿Por qué agregar un missing indicator?** El hecho de que falten datos puede ser informativo por sí mismo.
- **¿Por qué MI y no correlación?** MI atrapa vínculos cuadráticos o periódicos. La correlación puede leer cero.
- **¿Por qué soft voting?** Usa la información de confianza. Suele ser mejor que el hard voting.
- **¿Qué hace reproducible una corrida?** Seeds fijos, dependencias pineadas, datos y archivos de config versionados.
- **¿Qué modelo primero en datos tabulares?** LightGBM o XGBoost con parámetros por defecto.