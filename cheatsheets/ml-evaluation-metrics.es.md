---
id: ml-evaluation-metrics
title: Model Evaluation, Bias-Variance and Tuning
code: ME
subtitle: Particiones, validación cruzada, métricas, sesgo y varianza, estrategias de búsqueda y clases desequilibradas.
hue: 210
sources: phases/02-ml-fundamentals/09-model-evaluation, phases/02-ml-fundamentals/10-bias-variance, phases/02-ml-fundamentals/12-hyperparameter-tuning, phases/02-ml-fundamentals/17-imbalanced-data
source_hash: cea3e6a1e5fa41e7
---

## Diagnostica error de entrenamiento y de prueba
type: troubleshooting
from: phases/02-ml-fundamentals/10-bias-variance/docs/en.md, phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Error de entrenamiento alto, error de prueba alto | Sesgo alto | Más características, modelo complejo, menos regularización |
| Error de entrenamiento bajo, error de prueba alto | Varianza alta | Más datos, regularización, modelo más simple |
| El error de entrenamiento baja, el de prueba sube | Sobreajuste en curso | Parada temprana |
| Ambas curvas planas y altas | Sesgo. Más datos no ayudará | Cambia el modelo |
| Brecha grande, la validación aún baja | Varianza que los datos arreglan | Recolecta más datos |
| 99% de exactitud, cero positivos atrapados | Desbalance de clases | F1, AUPRC o MCC |
| Puntuación de validación demasiado optimista | Escalador ajustado antes de la partición | Preprocesa dentro de un `Pipeline` |
| El mejor valor está en el borde de la búsqueda | Rango muy estrecho | Ensancha el espacio de búsqueda |

## Divide, ajusta, reporta
type: architecture
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md

```arch
node | data | 1,2 | Conjunto completo |
node | train | 2,1 | Conjunto de entrenamiento | 60-70%
node | val | 2,2 | Conjunto de validación | 15-20%
node | test | 2,3 | Conjunto de prueba | 15-20%, usar una vez
node | fit | 3,1 | Ajustar modelo |
node | tune | 3,2 | Ajustar hiperparámetros | seleccionar modelos
node | final | 4,2 | Modelo final |
node | report | 4,3 | Reportar rendimiento |
edge | data | train |
edge | data | val |
edge | data | test |
edge | train | fit |
edge | fit | tune | validar
edge | tune | final |
edge | final | report |
edge | test | report |
```

## Fórmulas de métricas
type: concepts
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/docs/en.md

- **Exactitud**: $(TP + TN) / (TP + TN + FP + FN)$. Engañosa con clases desbalanceadas.
- **Precisión**: $TP / (TP + FP)$. Úsala cuando los falsos positivos son costosos.
- **Exhaustividad (recall)**: $TP / (TP + FN)$. Úsala cuando los falsos negativos son costosos.
- **F1**: $2PR / (P + R)$, la media armónica de precisión y exhaustividad.
- **F-beta**: $(1+\beta^2) P R / (\beta^2 P + R)$. $\beta > 1$ pondera la exhaustividad. F2 es común para fraude.
- **MCC**: $(TP \cdot TN - FP \cdot FN) / \sqrt{\ldots}$. Va de -1 a +1.
- **AUC-ROC**: 0.5 es adivinación aleatoria, 1.0 es separación perfecta.
- **AUPRC**: un modelo aleatorio puntúa la tasa de la clase positiva.
- **RMSE y MAE**: RMSE es $\sqrt{\text{MSE}}$ en unidades del objetivo. MAE es robusto a valores atípicos.
- **Descomposición**: error esperado $= \text{Sesgo}^2 + \text{Varianza} + \sigma^2$.

## Arregla un modelo paso a paso
type: flow
from: phases/02-ml-fundamentals/10-bias-variance/docs/en.md

1. **Entrena**: calcula el error de entrenamiento y el de prueba.
2. **Ambos altos**: un problema de sesgo. Ve al paso 4.
3. **Entrenamiento bajo, prueba alto**: un problema de varianza. Grafica una curva de aprendizaje. Regulariza si los datos no ayudan.
4. **Curva de validación**: barre la perilla principal de complejidad. Encuentra el punto óptimo.
5. **Curva de aprendizaje**: grafícala en el punto óptimo. Una brecha grande necesita datos o regularización.
6. **Barrido de alpha**: prueba alfas de Ridge o Lasso con `cross_val_score`. Conserva el CV de menor error.

## Valida de forma cruzada y ajusta
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md

```python
scores = cross_val_score(model, X, y, cv=StratifiedKFold(5), scoring="f1")
param_dist = {
    "learning_rate": loguniform(1e-4, 0.5),      # escala logarítmica
    "max_depth": randint(2, 10),
    "n_estimators": randint(50, 500),
}
search = RandomizedSearchCV(GradientBoostingRegressor(), param_dist,
    n_iter=100, cv=5, scoring="neg_mean_squared_error", n_jobs=-1)
search.fit(X_train, y_train)
search.best_params_                               # mejores ajustes
outer_scores = cross_val_score(inner_cv, X, y, cv=5, scoring="neg_mean_squared_error")
```

## Estrategias de búsqueda
type: command-table
from: phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md

| Comando | Qué hace |
|---|---|
| Búsqueda en rejilla | Cada combinación. El costo crece exponencialmente |
| Búsqueda aleatoria | Muestrea distribuciones. Más valores únicos por presupuesto |
| Optimización bayesiana | Modelo sustituto más adquisición. 2-5x menos evaluaciones |
| Hyperband | Muchas configuraciones en presupuestos chicos. 10-50x más rápido |
| `MedianPruner` | Detiene un ensayo peor que la mediana en ese paso |
| `GridSearchCV` | Rejilla exhaustiva con validación cruzada |
| `RandomizedSearchCV` | Búsqueda aleatoria con CV. `n_jobs=-1` usa todos los núcleos |
| `trial.suggest_float` | Muestreo de Optuna. Agrega `log=True` para lr |

## Elige un arreglo de desbalance
type: defaults
from: phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Leve, bajo 70/30 | pesos de clase | Pruébalos primero |
| Moderado, 70/30 a 95/5 | SMOTE + pesos de clase | O SMOTE con ajuste de umbral |
| Severo, sobre 95/5 | combina varias estrategias | SMOTE, pesos de clase y umbral |
| Bajo 1000 muestras | Sobremuestreo o SMOTE, evita el submuestreo | Datos chicos |
| 1000-10000 muestras | SMOTE + ajuste de umbral | Datos medianos |
| Sobre 10000 muestras | Submuestreo OK, o pesos de clase | Datos grandes |

## Números que hay que conocer
type: defaults
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/code/bias_variance.py, phases/02-ml-fundamentals/17-imbalanced-data/code/imbalanced.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Folds K | 5 | O 10 |
| Umbral de decisión | 0.5 | Bájalo para positivos raros |
| Ensayos de búsqueda aleatoria | 60 | 95% de caer dentro del 5% del óptimo |
| Inicio de Hyperband | 81 | Configuraciones en 1 época. Conserva el tercio superior |
| Ajustes de CV anidada | 675 | 5 exterior x 5 interior x 27 puntos de rejilla |
| Ajustes de bootstrap | 200 | `n_bootstrap=200` en la descomposición |
| `k` de SMOTE | 5 | `n_synthetic=100` |
| Peso de clase positiva | 10.0 | 1000 muestras, 50 positivas |

## Preguntas
type: qa
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/10-bias-variance/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

- **¿Por qué folds estratificados?** Cada fold conserva la proporción de clases del conjunto completo.
- **¿Por qué usar el conjunto de prueba una sola vez?** Cada vista y ajuste lo convierte en un segundo conjunto de validación.
- **¿Por qué aleatoria sobre rejilla?** Usualmente solo 1-2 de 6 hiperparámetros importan.
- **¿Bagging o boosting?** Bagging para varianza alta. Boosting para sesgo alto.
- **¿Pesos de clase o sobremuestreo?** Los pesos igualan el sobremuestreo en expectativa, sin duplicados.
- **¿Dónde está la peor capacidad?** En el umbral de interpolación, donde los parámetros están cerca de las muestras.
- **¿Cómo reporto un puntaje final?** Usa CV anidada o un conjunto de prueba que nunca tocaste mientras ajustabas.

## Consejos
type: tips
from: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md, phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md, phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md

- Divide primero, luego preprocesa.
- Ajusta la tasa de aprendizaje primero. Búscala en escala logarítmica.
- Usa parada temprana en vez de ajustar `n_estimators`.
- Gasta 60% del presupuesto de ajuste en los 2 hiperparámetros principales.
- Empieza con los valores por defecto de la biblioteca. Búsqueda gruesa 20-50 ensayos, luego fina 50-100.
- Barre umbrales de 0.0 a 1.0 en datos de validación. Conserva el mejor F1.

## Funciones desde cero
type: task-table
from: phases/02-ml-fundamentals/09-model-evaluation/code/evaluation.py, phases/02-ml-fundamentals/17-imbalanced-data/code/imbalanced.py

| Tarea | Código |
|---|---|
| Folds estratificados | `stratified_kfold_split(y, k=5, seed=42)` |
| Área ROC | `auc_roc(y_true, y_scores)` |
| Filas sintéticas de la minoría | `smote(X_minority, k=5, n_synthetic=100)` |
| Pesos de clase balanceados | `compute_class_weights(y)` |
| Mejor umbral por F1 | `find_optimal_threshold(y_true, y_probs)` |