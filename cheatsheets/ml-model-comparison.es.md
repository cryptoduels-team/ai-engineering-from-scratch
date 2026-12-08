---
id: ml-model-comparison
title: Classical Models Compared
code: CC
subtitle: Linear and logistic regression, trees and forests, SVM, KNN and Naive Bayes side by side, with when to use each.
hue: 30
sources: phases/02-ml-fundamentals/02-linear-regression, phases/02-ml-fundamentals/03-logistic-regression, phases/02-ml-fundamentals/04-decision-trees, phases/02-ml-fundamentals/05-support-vector-machines, phases/02-ml-fundamentals/06-knn-and-distances, phases/02-ml-fundamentals/14-naive-bayes
source_hash: e76464be4e3d4e8a
---

## Modelos, lado a lado
type: comparison
span: 2
from: phases/02-ml-fundamentals/02-linear-regression/docs/en.md, phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

| Modelo | Entrena con | Boundary, costo de predicción y memoria |
|---|---|---|
| Regresión lineal | Gradient descent | Un hiperplano. La ecuación normal es $O(n^3)$ en features |
| Regresión logística | binary cross-entropy | Siempre lineal. Boundary donde p = 0.5 |
| Árbol de decisión | Gini impurity | Regiones rectangulares de splits greedy. Alta varianza |
| Random forest | Bagging | Voto mayoritario o promedio de muchos árboles |
| SVM | Hinge loss | Margin máximo. Almacena solo los support vectors |
| KNN | Lazy | Sin entrenamiento. $O(n \cdot d)$ por query, guarda todos los datos |
| Naive Bayes | Frecuencias de conteo | Lineal. La predicción es un matrix multiply |

## Scaling y mejores datos
type: comparison
from: phases/02-ml-fundamentals/02-linear-regression/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

| Modelo | Escala features | Gana en |
|---|---|---|
| Regresión lineal | sí | Baselines para toda tarea de regresión |
| Árboles y bosques | no | Datos tabulares, tipos mixtos, bajo 10k filas |
| SVM | sí | Datos chicos o dispersos de alta dimensionalidad |
| KNN | sí | Datos chicos, hasta ~20-50 features |
| Multinomial NB | no | Texto con pocas muestras de entrenamiento |
| Gaussian NB | no | Features continuas cerca de una campana |

## Usa cada modelo cuando
type: tips
from: phases/02-ml-fundamentals/02-linear-regression/docs/en.md, phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

- Usa regresión lineal como baseline para toda tarea de regresión.
- Usa regresión logística para respuestas de sí o no con probabilidades y un boundary lineal.
- Usa un random forest para tablas planas. Casi no necesita tuning de hiperparámetros.
- Usa un SVM para datos chicos o texto disperso con features TF-IDF.
- Usa KNN cuando los datos cambian seguido y quieres cero tiempo de entrenamiento.
- Usa TF-IDF con MultinomialNB para texto con menos de 10,000 muestras de entrenamiento.
- Usa BernoulliNB para texto corto. Pon `binary=True` en CountVectorizer.

## Losses y fórmulas
type: concepts
from: phases/02-ml-fundamentals/02-linear-regression/docs/en.md, phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

- **MSE**: $\frac{1}{n} \sum (\hat{y} - y)^2$. El gradiente para w es $\frac{2}{n} \sum (\hat{y} - y) x$.
- **R cuadrado**: $1 - SS_{\text{res}} / SS_{\text{tot}}$. 1.0 es perfecto. 0.0 iguala la media.
- **Sigmoid**: $\sigma(z) = 1 / (1 + e^{-z})$. En $z = 0$ da 0.5.
- **Binary cross-entropy**: $-\frac{1}{n} \sum (y \log p + (1-y) \log(1-p))$. Gradiente $\frac{1}{n} \sum (p - y) x$.
- **Gini**: $1 - \sum_k p_k^2$. 6 gatos y 4 perros dan 0.48.
- **Hinge**: $\max(0, 1 - y f(x))$. Cero más allá del margin.
- **Kernel RBF**: $\exp(-\gamma \lVert x - z \rVert^2)$. Cerca de 1 para puntos cercanos.
- **Multinomial NB**: $(\text{count} + \alpha) / (\text{total} + \alpha \cdot V)$, sumado en espacio log.

## Escala, luego ajusta
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

```python
clf = Pipeline([
    ("scaler", StandardScaler()),                       # SVM and KNN need it
    ("svm", SVC(kernel="rbf", C=1.0, gamma="scale")),   # dual form, kernels
])
clf.fit(X_train, y_train)
clf.score(X_test, y_test)                               # accuracy
clf['svm'].n_support_                                   # support vectors
("svm", LinearSVC(C=1.0, max_iter=10000))               # large data, primal
("knn", KNeighborsClassifier(n_neighbors=5, metric="euclidean"))
mnb = MultinomialNB(alpha=1.0)                          # counts, no scaling
mnb.fit(X_train_counts, y_train)
```

## Crece un random forest
type: flow
from: phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/code/trees.py

1. **Bootstrap**: muestrea filas con reemplazo. Aparece ~63% de las filas.
2. **Out-of-bag**: las otras filas pueden validar el árbol.
3. **Subset de features**: cada split ve $\sqrt{n_{\text{features}}}$ features para clasificación.
4. **Split greedy**: elige la feature y el threshold con el mayor information gain.
5. **Para**: un nodo puro o un límite de pre-pruning termina la rama.
6. **Repite**: construye `n_trees` árboles. El default es 100.
7. **Agrega**: voto mayoritario para clases, promedio para regresión.

## Perillas que cambian bias y varianza
type: command-table
from: phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md, phases/02-ml-fundamentals/02-linear-regression/docs/en.md

| Comando | Qué hace |
|---|---|
| `C` grande | Margin estrecho, menos malaclasificaciones. Haces overfit |
| `C` chico | Margin amplio, más violaciones. Haces underfit |
| `K = 1` | Error de entrenamiento cero. Alta varianza |
| `K = N` | Predice la clase mayoritaria. Bias máximo |
| Profundidad máx | Detiene el árbol temprano. Pre-pruning |
| `alpha` de NB | Un alpha más alto da smoothing más fuerte |
| $\lambda$ de Ridge | Más alto da pesos más chicos |
| $\epsilon$ de SVR | Tubo más ancho, menos support vectors |

## Valores por defecto en el código de la lección
type: defaults
from: phases/02-ml-fundamentals/04-decision-trees/code/trees.py, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/code/knn.py, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/code/svm.py, phases/02-ml-fundamentals/14-naive-bayes/code/naive_bayes.py, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_depth` del árbol | None | Crece hasta que cada hoja sea pura |
| `min_samples_split` del árbol | 2 | Un control de pre-pruning |
| `criterion` del árbol | "gini" | Gini y entropy splitean casi igual |
| `n_trees` del bosque | 100 | scikit-learn usa `n_estimators=100` |
| `max_features` del bosque | "sqrt" | Regresión usa n_features/3 |
| `k` de KNN | 5 | Empieza cerca de sqrt(N). K impar para binario |
| gamma de `rbf_kernel` en SVM | 0.5 | `polynomial_kernel` grado 3 |
| `var_smoothing` de GaussianNB | 1e-9 | Detiene división por varianza cero |

## Fallos y arreglos
type: troubleshooting
from: phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La logística falla en círculos | El boundary siempre es lineal | Agrega features polinómicas |
| La accuracy del SVM es pobre | Features sin escalar distorsionan el margin | `StandardScaler` en un `Pipeline` |
| `SVC` muy lento | La forma dual es $O(n^2)$ a $O(n^3)$ | `LinearSVC` en forma primal |
| KNN degrada con muchas features | Maldición de la dimensionalidad | PCA o UMAP primero |
| Un árbol cambia con los datos | Un árbol único es de alta varianza | Usa un random forest |
| MDI rankea alto una feature de ruido | Sesgo a alta cardinalidad | Permutation importance |
| NB da probabilidad 0 | Palabra no vista en una clase | Laplace smoothing, alpha 1 |
| MultinomialNB rechaza features | Valores de feature negativos | GaussianNB o desplaza los valores |

## Preguntas
type: qa
from: phases/02-ml-fundamentals/02-linear-regression/docs/en.md, phases/02-ml-fundamentals/03-logistic-regression/docs/en.md, phases/02-ml-fundamentals/04-decision-trees/docs/en.md, phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md, phases/02-ml-fundamentals/14-naive-bayes/docs/en.md

- **¿Por qué no MSE para regresión logística?** Con un sigmoid, MSE es no-convexo. Binary cross-entropy es convexo.
- **¿Por qué NB funciona con una suposición equivocada?** La clasificación necesita rankings correctos, no probabilidades correctas.
- **¿Por qué un bosque bate a un árbol?** Promediar árboles descorrelacionados baja la varianza sin más bias.
- **¿Por qué solo cuentan los support vectors?** Los puntos más allá del margin tienen hinge loss cero.
- **¿NB o regresión logística?** Empieza con NB. Cambia cuando los datos son grandes y NB se estanca.
- **¿Ecuación normal o gradient descent?** Ecuación normal para datos chicos. Gradient descent para datos grandes.
- **¿Confío en las probabilidades de NB?** No. Usa `CalibratedClassifierCV` con `cv=5`.

## Clases desde cero
type: task-table
from: phases/02-ml-fundamentals/02-linear-regression/code/linear_regression.py, phases/02-ml-fundamentals/03-logistic-regression/code/logistic_regression.py, phases/02-ml-fundamentals/04-decision-trees/code/trees.py, phases/02-ml-fundamentals/05-support-vector-machines/code/svm.py, phases/02-ml-fundamentals/14-naive-bayes/code/naive_bayes.py

| Tarea | Código |
|---|---|
| Recta en forma cerrada | `LinearRegressionNormal()` |
| Impureza de nodo | `gini_impurity(labels)` |
| Valor de kernel | `rbf_kernel(x, z, gamma=0.5)` |
| Hinge loss por batch | `hinge_loss(X, y, w, b)` |
| Clasificador de texto | `MultinomialNB(alpha=1.0)` |