---
id: classical-ml
title: Classical Machine Learning
code: CM
subtitle: Ajusta, valida, calibra y corrige modelos de regresión, clasificación y agrupamiento con scikit-learn.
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
| Exactitud | $(TP + TN) / (TP + TN + FP + FN)$. Engañosa con clases desbalanceadas |
| Precisión | $TP / (TP + FP)$. Úsala si los falsos positivos son costosos |
| Exhaustividad | $TP / (TP + FN)$. Úsala si los falsos negativos son costosos |
| F1 | $2 \cdot P \cdot R / (P + R)$. Media armónica de ambas |
| AUC-ROC | 0.5 es aleatorio, 1.0 es perfecto. Sin dependencia del umbral |
| R cuadrado | $1 - SS_{\text{res}} / SS_{\text{tot}}$. Bajo 0 es peor que la media |

## Fórmulas clave
type: concepts
col: 3
from: phases/02-ml-fundamentals/02-linear-regression/docs/en.md, phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/docs/en.md

- **MSE**: $\text{MSE} = \frac{1}{n} \sum (y_{\text{predicted}} - y_{\text{actual}})^2$
- **Ecuación normal**: $w = (X^T X)^{-1} X^T y$. El costo es $O(n^3)$ en características.
- **Ridge**: $\text{Cost} = \text{MSE} + \lambda \sum w_i^2$
- **Pérdida logarítmica**: $-\frac{1}{n} \sum \left( y \log(p) + (1-y) \log(1-p) \right)$, $p = \sigma(wx + b)$
- **Gini**: $\text{Gini}(S) = 1 - \sum_k p_k^2$. 0 es un nodo puro.
- **SVM de margen suave**: $\min \frac{1}{2} \lVert w \rVert^2 + C \sum_i \max(0, 1 - y_i (w^T x_i + b))$
- **Kernel RBF**: $K(x, z) = \exp(-\gamma \lVert x - z \rVert^2)$
- **División del error**: $\text{Bias}^2 + \text{Variance} + \text{Irreducible Noise}$

## Preprocesamiento sin fugas de datos
type: annotated-code
col: 2
lang: python
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/code/pipeline.py

```python
# Con fuga: el escalador ve las filas de prueba
X_scaled = scaler.fit_transform(X)
# Bien: ajusta en train y reutiliza en test
X_train_scaled = scaler.fit_transform(X_train)   # aprende media y desviación
X_test_scaled = scaler.transform(X_test)         # solo estadísticas de train
# Mejor: un objeto Pipeline para train y servicio
pipe = Pipeline([
    ("scaler", StandardScaler()),
    ("model", LogisticRegression()),
])
pipe.fit(X_train, y_train)                       # fit_transform y luego fit
predictions = pipe.predict(X_test)               # transform y luego predict
scores = cross_val_score(full_pipe, df, y, cv=5, scoring="accuracy")  # reajuste por pliegue
```

## Valida sin fuga de datos
type: flow
col: 4
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md

1. **División**: reserva un conjunto de prueba. Tócalo una vez, al final.
2. **Pliegues**: divide el resto en $K$ pliegues. Estratifica las clases.
3. **Ajuste**: el escalador llama `fit_transform` sobre los $K-1$ pliegues de entrenamiento.
4. **Entrena**: el modelo llama `fit` sobre los pliegues ya escalados.
5. **Puntúa**: el escalador llama `transform` sobre el pliegue de validación y el modelo predice.
6. **Promedia**: repite por pliegue y promedia los $K$ resultados.
7. **Reporta**: puntúa el modelo final sobre el conjunto de prueba.

## Preguntas
type: qa
col: 4
from: phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/09-model-evaluation/docs/en.md

- **¿Por qué no MSE en regresión logística?** Con una sigmoid no es convexo. La pérdida logarítmica sí.
- **¿Por qué escalar antes de un SVM?** El margen depende de $\lVert w \rVert$.
- **¿Por qué L1 elige características?** Empuja pesos a cero exacto.
- **¿Arregla más datos un sesgo alto?** No. Cambia el modelo.
- **¿Por qué pesos de clase en vez de sobremuestreo?** Igual en expectativa, sin filas duplicadas.

## Consejos
type: tips
col: 1
from: phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/08-feature-engineering/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

- Recorre primero la tasa de aprendizaje. Fija el resto en los valores por defecto.
- Busca la tasa de aprendizaje y la regularización en escala logarítmica.
- Pon n_estimators alto y deja que la parada temprana decida.
- Usa validación cruzada anidada para la estimación final.
- Agrega una columna was_this_missing antes de imputar.
- Elige el umbral en el conjunto de validación, no en el de prueba.

## Pipeline con ColumnTransformer
type: architecture
col: 1
from: phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/code/pipeline.py

```arch
node | raw | 1,1 | DataFrame | numéricas y categóricas
node | num | 1,2 | Columnas numéricas | edad, ingreso, puntaje
node | cat | 2,2 | Columnas categóricas | ciudad, plan
node | nimp | 1,3 | SimpleImputer | mediana, luego StandardScaler
node | cimp | 2,3 | SimpleImputer | most_frequent, luego OneHotEncoder
node | ct | 1,4 | ColumnTransformer | une ambas salidas
node | model | 2,4 | Modelo | GradientBoostingClassifier, predict
edge | raw | num | seleccionar
edge | raw | cat | seleccionar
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
    "learning_rate": loguniform(1e-4, 0.5),      # escala logarítmica para tasas
    "max_depth": randint(2, 10),                 # rango entero
    "n_estimators": randint(50, 500),
}
search = RandomizedSearchCV(
    GradientBoostingRegressor(), param_dist,
    n_iter=100, cv=5,                            # 100 muestras, 5 pliegues cada una
    scoring="neg_mean_squared_error",            # negado, más alto es mejor
    random_state=42, n_jobs=-1,                  # todos los núcleos de CPU
)
search.fit(X_train, y_train)
print(search.best_params_, -search.best_score_)  # niega de nuevo para obtener MSE
```

## Solución de problemas
type: troubleshooting
col: 3
from: phases/02-ml-fundamentals/10-bias-variance/docs/en.md, phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Error alto en entrenamiento y prueba | sesgo alto | más características, modelo complejo, menos regularización |
| Error bajo en entrenamiento, alto en prueba | varianza alta | más datos, regularización, modelo más simple |
| El error de prueba sube, el de entrenamiento baja | sobreajuste en curso | parada temprana |
| El puntaje de CV más alto que en producción | escalador ajustado con todos los datos | Pipeline con cross_val_score |
| Falla con una categoría nueva | el codificador nunca vio el valor | `OneHotEncoder(handle_unknown="ignore")` |
| 99% de exactitud, ningún positivo encontrado | desbalance de clases | pesos de clase, ajuste del umbral |
| SVM o KNN puntúan bajo | características sin escalar | `StandardScaler()` primero |
| El mejor valor está en el borde de la búsqueda | rango demasiado estrecho | ensancha el espacio de búsqueda |

## Valores de partida
type: defaults
col: 3
from: phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Umbral de decisión | 0.5 | bájalo para positivos raros |
| Pliegues de CV K | 5 | 10 también es estándar |
| Caract. por división, bosque | sqrt(n_features) | n_features / 3 en regresión |
| Árboles en un bosque | 100 | n_estimators en el código de la lección |
| learning_rate de boosting | 0.1 | típico 0.01 a 0.3 |
| max_depth de boosting | 3 | clase GradientBoosting de la lección |
| alpha de Naive Bayes | 1.0 | suavizado de Laplace |
| Porción fuera de bolsa | 36.8% | validación gratuita |

## Abreviaciones
type: glossary
col: 3
span: 2
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/07-unsupervised-learning/docs/en.md, phases/02-ml-fundamentals/18-feature-selection/docs/en.md

- **AUC-ROC**: área bajo la curva característica operativa del receptor.
- **SMOTE**: muestras sintéticas de la minoría por interpolación k-NN.
- **GMM**: modelo de mezcla gaussiana. Clusters suaves por maximización de la expectativa.
- **RFE**: eliminación recursiva de características. Entrena, ordena, poda, repite.