---
id: feature-engineering
title: Feature Engineering and Pipelines
code: FE
subtitle: Imputa, escala, codifica y selecciona características. Combina modelos en un pipeline sin fugas de datos.
hue: 30
sources: phases/02-ml-fundamentals/08-feature-engineering, phases/02-ml-fundamentals/11-ensemble-methods, phases/02-ml-fundamentals/13-ml-pipelines, phases/02-ml-fundamentals/18-feature-selection
source_hash: 25a47477c7c00c8d
---

## Un pipeline para columnas mixtas
type: architecture
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md

```arch
node | raw | 1,1 | Datos de entrenamiento | solo X_train
node | num | 2,1 | numeric_pipe | imputación por mediana, escala
node | cat | 2,2 | categorical_pipe | most_frequent, one-hot
node | pre | 3,1 | ColumnTransformer | paso de preprocesamiento
node | model | 4,1 | Modelo | GradientBoostingClassifier
node | pred | 4,2 | Predicción | transform, luego predict
edge | raw | num | columnas numéricas
edge | raw | cat | columnas categóricas
edge | num | pre |
edge | cat | pre |
edge | pre | model | ajuste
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
    ("encode", OneHotEncoder(handle_unknown="ignore")),  # una ciudad nueva genera ceros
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

1. **Primero divide los datos**: usa `X_train, X_test = X[:800], X[800:]` antes de ajustar el modelo.
2. **pipe.fit**: cada transformador llama a `fit_transform` con X_train.
3. **pipe.fit**: el último paso llama `fit` sobre el X_train transformado.
4. **pipe.predict**: cada transformer llama `transform`, no `fit_transform`.
5. **pipe.predict**: el modelo llama `predict` sobre el X_test transformado.
6. **Validación cruzada**: ajusta el preprocesador solo con los datos de entrenamiento de cada partición.

## Tareas de transformación y codificación
type: task-table
from: phases/02-ml-fundamentals/08-feature-engineering/code/features.py

| Tarea | Código |
|---|---|
| Escala a [0, 1] | `min_max_scale(values)` |
| Media 0, std 1 | `standardize(values)` |
| Comprime la asimetría a la derecha | `log_transform(values)` usa log(v + 1) |
| Bins de ancho igual | `bin_values(values, n_bins=5)` |
| Cuadrados y pares | `polynomial_features(row, degree=2)` |
| Media del objetivo suavizada | `target_encode(feature_values, target_values, smoothing=10)` |
| Marca huecos primero | `add_missing_indicator(values)` |
| Pesos de texto | `tfidf(documents)` devuelve vectores y vocabulario |

## Tareas de selección de características
type: task-table
from: phases/02-ml-fundamentals/18-feature-selection/code/feature_selection.py, phases/02-ml-fundamentals/18-feature-selection/docs/en.md

| Tarea | Código |
|---|---|
| Elimina columnas casi constantes | `variance_threshold(X, threshold=0.01)` |
| Ordena por MI | `mutual_information(X, y, n_bins=10)` |
| Poda por peso | `rfe(X, y, n_features_to_select=5)` |
| Pone pesos en cero con L1 | `l1_feature_selection(X, y, alpha=0.1)` |
| Importancia por ganancia en cada división | `tree_importance(X, y, n_trees=50)` |
| RFE de sklearn | `RFE(LogisticRegression(), n_features_to_select=10)` |
| L1 de sklearn | `SelectFromModel(Lasso(alpha=0.01))` |
| Árboles de sklearn | `rf.feature_importances_` |

## Conjuntos: usa X cuando
type: command-table
from: phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md

| Comando | Qué hace |
|---|---|
| Bagging / Random Forest | Corta varianza. Datos ruidosos, muchas características |
| AdaBoost | Reduce el sesgo en datos limpios. Es sensible a valores atípicos |
| Gradient Boosting | Reduce el sesgo en datos tabulares. Puede sobreajustarse |
| XGBoost / LightGBM | Ambos. Empieza aquí para ML tabular en producción |
| Stacking | Ambos. Último 1-2% de exactitud. Usa meta-características con CV |
| Votación ponderada por confianza | Promedia las probabilidades de varios modelos |

## Bucles de boosting
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/code/ensembles.py

```python
weights = np.full(n, 1 / n)                  # AdaBoost empieza con pesos iguales
err = np.clip(err, 1e-10, 1 - 1e-10)         # error ponderado del árbol de un nivel
alpha = 0.5 * np.log((1 - err) / err)        # menor error, más peso en el voto
weights *= np.exp(-alpha * y * pred)         # los errores ganan peso
weights /= weights.sum()
self.initial_pred = np.mean(y)               # inicio del refuerzo por gradiente
residuals = y - current_pred                 # gradiente del error cuadrático
current_pred += self.lr * update             # reduce el aporte de cada árbol
```

## Valores por defecto y números
type: defaults
from: phases/02-ml-fundamentals/08-feature-engineering/code/features.py, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/code/ensembles.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `smoothing` de la codificación por objetivo | 10 | Acerca las categorías infrecuentes a la media global |
| Umbral de `remove_correlated` | 0.9 | Elimina la segunda columna de un par |
| `n_estimators` de `AdaBoostScratch` | 50 | Tocones de decisión |
| `GradientBoostingScratch` | 100 | learning_rate=0.1, max_depth=3 |
| `BaggingClassifier` | 20 | n_estimators=20, max_depth=5 |
| Tasa de aprendizaje | 0.01 a 0.3 | Una tasa menor requiere más árboles |
| Filas únicas en bootstrap | 63.2% | 36.8% fuera de bolsa para validación |
| Características por división del bosque | `sqrt(n_features)` | `n_features / 3` para regresión |

## Fallos de pipeline
type: troubleshooting
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/08-feature-engineering/docs/en.md, phases/02-ml-fundamentals/18-feature-selection/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Puntuación de prueba demasiado alta | Se ajustó la escala antes de dividir | Usa Pipeline con `cross_val_score` |
| El entrenamiento y la inferencia difieren | Transformaciones externas | Usa el mismo Pipeline en ambos |
| Error ante una ciudad nueva | Categoría desconocida | `OneHotEncoder(handle_unknown="ignore")` |
| Falla al cambiar el esquema | Columnas fijas en el código | Configura los nombres de las columnas |
| Un ID aleatorio parece importante | Sesgo por alta cardinalidad | Mide la importancia por permutación |
| Sobreajuste al codificar el objetivo | Se usaron filas de prueba | Ajusta solo con datos de entrenamiento y suaviza |
| Stacking con fuga | Meta-características de datos ajustados | Genéralas con validación cruzada |

## Fórmulas
type: concepts
from: phases/02-ml-fundamentals/08-feature-engineering/docs/en.md, phases/02-ml-fundamentals/18-feature-selection/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md

- **TF-IDF**: $\frac{\text{conteo en el doc}}{\text{palabras del doc}} \cdot \log \frac{\text{docs}}{\text{docs con la palabra}}$
- **Información mutua**: $I(X; Y) = \sum_x \sum_y p(x, y) \log \frac{p(x, y)}{p(x) p(y)}$, cero cuando son independientes.
- **Pérdida L1**: error de predicción más $\alpha \sum \lvert w_i \rvert$. Un alpha más alto pone a cero más pesos.
- **Voto mayoritario**: 21 clasificadores al 60% dan ~74%. 101 dan 84%.
- **Costo de RFE**: $N - \text{objetivo}$ entrenamientos. De 500 características a 10 son 490 corridas.
- **Bins de MI**: $\sqrt{n}$ bins o la regla de Sturges $1 + \log_2 n$.

## Preguntas
type: qa
from: phases/02-ml-fundamentals/08-feature-engineering/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/18-feature-selection/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md

- **¿Por qué escalar características?** K-Means, KNN y SVM usan distancia. Escalar hace que todas las características cuenten igual.
- **¿Por qué agregar un missing indicator?** El hecho de que falten datos puede ser informativo por sí mismo.
- **¿Por qué MI y no correlación?** MI atrapa vínculos cuadráticos o periódicos. La correlación puede leerse como cero.
- **¿Por qué promediar probabilidades?** Se aprovecha la confianza de los modelos en vez de contar solo sus votos.
- **¿Qué hace reproducible una corrida?** Seeds fijos, dependencias fijadas por versión, datos y archivos de configuración versionados.
- **¿Qué modelo primero en datos tabulares?** LightGBM o XGBoost con parámetros por defecto.