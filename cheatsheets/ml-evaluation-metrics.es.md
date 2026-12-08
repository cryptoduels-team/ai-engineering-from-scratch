---
id: ml-evaluation-metrics
title: Model Evaluation, Bias-Variance and Tuning
code: ME
subtitle: Splits and cross-validation, metric formulas, bias-variance diagnosis, search strategies and imbalanced classes.
hue: 210
sources: phases/02-ml-fundamentals/09-model-evaluation, phases/02-ml-fundamentals/10-bias-variance, phases/02-ml-fundamentals/12-hyperparameter-tuning, phases/02-ml-fundamentals/17-imbalanced-data
source_hash: cea3e6a1e5fa41e7
---

## Diagnostica error de train y de test
type: troubleshooting
from: phases/02-ml-fundamentals/10-bias-variance/docs/en.md, phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Error de train alto, error de test alto | Bias alto | Más features, modelo complejo, menos regularización |
| Error de train bajo, error de test alto | Varianza alta | Más datos, regularización, modelo más simple |
| El error de train baja, el de test sube | Overfitting en curso | Early stopping |
| Ambas curvas planas y altas | Bias. Más datos no ayudará | Cambia el modelo |
| Gap grande, la validación aún baja | Varianza que los datos arreglan | Recolecta más datos |
| 99% accuracy, cero positivos atrapados | Desbalance de clases | F1, AUPRC o MCC |
| Score de validación demasiado optimista | Scaler ajustado antes del split | Preprocesa dentro de un `Pipeline` |
| El mejor valor está en el borde del search | Rango muy estrecho | Ensancha el espacio de búsqueda |

## Split, tune, report
type: architecture
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md

```arch
node | data | 1,2 | Full dataset |
node | train | 2,1 | Train set | 60-70%
node | val | 2,2 | Validation set | 15-20%
node | test | 2,3 | Test set | 15-20%, use once
node | fit | 3,1 | Fit model |
node | tune | 3,2 | Tune hyperparameters | select models
node | final | 4,2 | Final model |
node | report | 4,3 | Report performance |
edge | data | train |
edge | data | val |
edge | data | test |
edge | train | fit |
edge | fit | tune | validate
edge | tune | final |
edge | final | report |
edge | test | report |
```

## Fórmulas de métricas
type: concepts
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/docs/en.md

- **Accuracy**: $(TP + TN) / (TP + TN + FP + FN)$. Engañosa con clases desbalanceadas.
- **Precision**: $TP / (TP + FP)$. Úsala cuando los falsos positivos son costosos.
- **Recall**: $TP / (TP + FN)$. Úsala cuando los falsos negativos son costosos.
- **F1**: $2PR / (P + R)$, la media armónica de precision y recall.
- **F-beta**: $(1+\beta^2) P R / (\beta^2 P + R)$. $\beta > 1$ pondera recall. F2 es común para fraude.
- **MCC**: $(TP \cdot TN - FP \cdot FN) / \sqrt{\ldots}$. Va de -1 a +1.
- **AUC-ROC**: 0.5 es adivinación aleatoria, 1.0 es separación perfecta.
- **AUPRC**: un modelo aleatorio puntúa la tasa de la clase positiva.
- **RMSE y MAE**: RMSE es $\sqrt{\text{MSE}}$ en unidades del target. MAE es robusto a outliers.
- **Descomposición**: error esperado $= \text{Bias}^2 + \text{Variance} + \sigma^2$.

## Arregla un modelo paso a paso
type: flow
from: phases/02-ml-fundamentals/10-bias-variance/docs/en.md

1. **Entrena**: calcula el error de train y el de test.
2. **Ambos altos**: un problema de bias. Ve al paso 4.
3. **Train bajo, test alto**: un problema de varianza. Grafica una learning curve. Regulariza si los datos no ayudan.
4. **Curva de validación**: barre la perilla principal de complejidad. Encuentra el sweet spot.
5. **Learning curve**: grafícala en el sweet spot. Un gap grande necesita datos o regularización.
6. **Sweep de alpha**: prueba alphas de Ridge o Lasso con `cross_val_score`. Conserva el CV de menor error.

## Cross-valida y tunea
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md

```python
scores = cross_val_score(model, X, y, cv=StratifiedKFold(5), scoring="f1")
param_dist = {
    "learning_rate": loguniform(1e-4, 0.5),      # log scale
    "max_depth": randint(2, 10),
    "n_estimators": randint(50, 500),
}
search = RandomizedSearchCV(GradientBoostingRegressor(), param_dist,
    n_iter=100, cv=5, scoring="neg_mean_squared_error", n_jobs=-1)
search.fit(X_train, y_train)
search.best_params_                               # best settings
outer_scores = cross_val_score(inner_cv, X, y, cv=5, scoring="neg_mean_squared_error")
```

## Estrategias de búsqueda
type: command-table
from: phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md

| Comando | Qué hace |
|---|---|
| Grid search | Cada combinación. El costo crece exponencialmente |
| Random search | Muestrea distribuciones. Más valores únicos por budget |
| Bayesian optimization | Surrogate más acquisition. 2-5x menos evaluaciones |
| Hyperband | Muchas configs en budgets chicos. 10-50x más rápido |
| `MedianPruner` | Detiene un trial peor que la mediana en ese paso |
| `GridSearchCV` | Grid exhaustivo con cross-validation |
| `RandomizedSearchCV` | Random search con CV. `n_jobs=-1` usa todos los cores |
| `trial.suggest_float` | Sample de Optuna. Agrega `log=True` para lr |

## Elige un arreglo de desbalance
type: defaults
from: phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Leve, bajo 70/30 | class weights | Pruébalos primero |
| Moderado, 70/30 a 95/5 | SMOTE + class weights | O SMOTE con tuning de threshold |
| Severo, sobre 95/5 | combina varias estrategias | SMOTE, class weights y threshold |
| Bajo 1000 muestras | Oversample o SMOTE, evita undersampling | Datos chicos |
| 1000-10000 muestras | SMOTE + tuning de threshold | Datos medianos |
| Sobre 10000 muestras | Undersampling OK, o class weights | Datos grandes |

## Números que hay que conocer
type: defaults
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/code/bias_variance.py, phases/02-ml-fundamentals/17-imbalanced-data/code/imbalanced.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Folds K | 5 | O 10 |
| Threshold de decisión | 0.5 | Bájalo para positivos raros |
| Trials de random search | 60 | 95% de caer dentro del 5% del óptimo |
| Arranque de Hyperband | 81 | Configs en 1 epoch. Conserva el tercio superior |
| Fits de nested CV | 675 | 5 outer x 5 inner x 27 puntos de grid |
| Fits de bootstrap | 200 | `n_bootstrap=200` en la descomposición |
| `k` de SMOTE | 5 | `n_synthetic=100` |
| Peso de clase positiva | 10.0 | 1000 muestras, 50 positivas |

## Preguntas
type: qa
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

- **¿Por qué folds estratificados?** Cada fold conserva el ratio de clases del dataset completo.
- **¿Por qué usar el test set una sola vez?** Cada vista y ajuste lo convierte en un segundo validation set.
- **¿Por qué random sobre grid?** Usualmente solo 1-2 de 6 hiperparámetros importan.
- **¿Bagging o boosting?** Bagging para varianza alta. Boosting para bias alto.
- **¿Class weights u oversampling?** Los pesos igualan el oversampling en expectativa, sin duplicados.
- **¿Dónde está la peor capacidad?** En el threshold de interpolación, donde los parámetros están cerca de las muestras.
- **¿Cómo reporto un score final?** Usa nested CV o un test set que nunca tocaste mientras tuneabas.

## Consejos
type: tips
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

- Haz split primero, luego preprocesa.
- Tunea el learning rate primero. Búscalo en escala log.
- Usa early stopping en vez de tuneear `n_estimators`.
- Gasta 60% del budget de tuning en los top 2 hiperparámetros.
- Empieza con los defaults de la librería. Búsqueda gruesa 20-50 trials, luego fina 50-100.
- Barre thresholds de 0.0 a 1.0 en datos de validación. Conserva el mejor F1.

## Funciones desde cero
type: task-table
from: phases/02-ml-fundamentals/09-model-evaluation/code/evaluation.py, phases/02-ml-fundamentals/17-imbalanced-data/code/imbalanced.py

| Tarea | Código |
|---|---|
| Folds estratificados | `stratified_kfold_split(y, k=5, seed=42)` |
| Área ROC | `auc_roc(y_true, y_scores)` |
| Filas sintéticas de la minoría | `smote(X_minority, k=5, n_synthetic=100)` |
| Pesos de clase balanceados | `compute_class_weights(y)` |
| Mejor cutoff por F1 | `find_optimal_threshold(y_true, y_probs)` |