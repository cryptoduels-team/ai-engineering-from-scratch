# Métodos de ensamble

> Un grupo de aprendices débiles, combinado correctamente, se convierte en un aprendiz fuerte. Esto no es una metáfora. Es un teorema.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 2, Lección 10 (Compromiso entre sesgo y varianza)
**Time:** ~120 minutos

## Objetivos de aprendizaje

- Implementar AdaBoost y gradient boosting desde cero y explicar cómo el boosting reduce secuencialmente el sesgo
- Construir un ensamble de bagging y demostrar cómo el promediado de modelos descorrelacionados reduce la varianza sin aumentar el sesgo
- Comparar bagging, boosting y stacking en términos de qué componente del error ataca cada método
- Evaluar la diversidad del ensamble y explicar por qué la precisión de la votación por mayoría mejora con más aprendices débiles independientes

## El problema

Un único árbol de decisión es rápido de entrenar y fácil de interpretar, pero sobreajusta. Un único modelo lineal subajusta en fronteras complejas. Podrías pasar días diseñando la arquitectura de modelo perfecta. O podrías combinar un montón de modelos imperfectos y obtener algo mejor que cualquiera de ellos por separado.

Los métodos de ensamble hacen exactamente esto. Son la técnica más fiable para ganar competiciones de Kaggle con datos tabulares, impulsan la mayoría de los sistemas de ML en producción e ilustran el compromiso entre sesgo y varianza en acción. El bagging reduce la varianza. El boosting reduce el sesgo. El stacking aprende en qué modelos confiar según las entradas.

## El concepto

### Por qué funcionan los ensambles

Supón que tienes $N$ clasificadores independientes, cada uno con una precisión de $p > 0.5$. La votación por mayoría tiene una precisión de:

```math
P(\text{majority correct}) = \sum_{k > N/2} \binom{N}{k} p^k (1-p)^{N-k}
```

Con 21 clasificadores con 60% de precisión cada uno, la precisión de la votación por mayoría es de aproximadamente 74%. Con 101 clasificadores, sube a 84%. Los errores se cancelan cuando los modelos cometen errores distintos.

El requisito clave es la **diversidad**. Si todos los modelos cometen los mismos errores, combinarlos no aporta nada. Los ensambles funcionan porque producen modelos diversos mediante:

- Distintos subconjuntos de entrenamiento (bagging)
- Distintos subconjuntos de características (random forests)
- Corrección secuencial de errores (boosting)
- Distintas familias de modelos (stacking)

### Bagging (agregación bootstrap)

El bagging crea diversidad entrenando cada modelo con una muestra bootstrap distinta de los datos de entrenamiento.

```mermaid
flowchart TD
    D[Training Data] --> B1[Bootstrap Sample 1]
    D --> B2[Bootstrap Sample 2]
    D --> B3[Bootstrap Sample 3]
    D --> BN[Bootstrap Sample N]

    B1 --> M1[Model 1]
    B2 --> M2[Model 2]
    B3 --> M3[Model 3]
    BN --> MN[Model N]

    M1 --> V[Average or Majority Vote]
    M2 --> V
    M3 --> V
    MN --> V

    V --> P[Final Prediction]
```

Una muestra bootstrap se extrae con reemplazo de los datos originales, del mismo tamaño que el original. Aproximadamente el 63.2% de las muestras únicas aparecen en cada bootstrap. El 36.8% restante (muestras out-of-bag) proporciona un conjunto de validación gratuito.

El bagging reduce la varianza sin aumentar mucho el sesgo. Cada árbol individual sobreajusta a su muestra bootstrap, pero el sobreajuste es distinto para cada árbol, así que el promediado cancela el ruido.

Los **Random Forests** son bagging con un giro extra: en cada división, solo se considera un subconjunto aleatorio de características. Esto fuerza una diversidad aún mayor entre los árboles. El número típico de características candidatas es `sqrt(n_features)` para clasificación y `n_features / 3` para regresión.

### Boosting (corrección secuencial de errores)

El boosting entrena modelos secuencialmente. Cada nuevo modelo se centra en los ejemplos que los modelos anteriores clasificaron mal.

```mermaid
flowchart LR
    D[Data with weights] --> M1[Model 1]
    M1 --> E1[Find errors]
    E1 --> W1[Increase weights on errors]
    W1 --> M2[Model 2]
    M2 --> E2[Find errors]
    E2 --> W2[Increase weights on errors]
    W2 --> M3[Model 3]
    M3 --> F[Weighted sum of all models]
```

El boosting reduce el sesgo. Cada nuevo modelo corrige los errores sistemáticos del ensamble hasta ese momento. La predicción final es una suma ponderada de todos los modelos, donde los mejores modelos reciben pesos mayores.

El compromiso: el boosting puede sobreajustar si ejecutas demasiadas rondas, porque sigue ajustando ejemplos cada vez más difíciles, algunos de los cuales pueden ser ruido.

### AdaBoost

AdaBoost (Adaptive Boosting) fue el primer algoritmo de boosting práctico. Funciona con cualquier aprendiz base, típicamente decision stumps (árboles de profundidad 1).

El algoritmo:

```
1. Initialize sample weights: w_i = 1/N for all i

2. For t = 1 to T:
   a. Train weak learner h_t on weighted data
   b. Compute weighted error:
      err_t = sum(w_i * I(h_t(x_i) != y_i)) / sum(w_i)
   c. Compute model weight:
      alpha_t = 0.5 * ln((1 - err_t) / err_t)
   d. Update sample weights:
      w_i = w_i * exp(-alpha_t * y_i * h_t(x_i))
   e. Normalize weights to sum to 1

3. Final prediction: H(x) = sign(sum(alpha_t * h_t(x)))
```

Los modelos con menor error obtienen un alpha mayor. Las muestras mal clasificadas reciben pesos mayores para que el siguiente modelo se centre en ellas.

### Gradient Boosting

El gradient boosting generaliza el boosting a funciones de pérdida arbitrarias. En lugar de reponderar las muestras, ajusta cada nuevo modelo a los residuos (el gradiente negativo de la pérdida) del ensamble actual.

```
1. Initialize: F_0(x) = argmin_c sum(L(y_i, c))

2. For t = 1 to T:
   a. Compute pseudo-residuals:
      r_i = -dL(y_i, F_{t-1}(x_i)) / dF_{t-1}(x_i)
   b. Fit a tree h_t to the residuals r_i
   c. Find optimal step size:
      gamma_t = argmin_gamma sum(L(y_i, F_{t-1}(x_i) + gamma * h_t(x_i)))
   d. Update:
      F_t(x) = F_{t-1}(x) + learning_rate * gamma_t * h_t(x)

3. Final prediction: F_T(x)
```

Para la pérdida de error cuadrático, los pseudo-residuos son simplemente los residuos reales: $r_i = y_i - F_{t-1}(x_i)$. Cada árbol ajusta literalmente los errores del ensamble anterior.

La tasa de aprendizaje (shrinkage) controla cuánto contribuye cada árbol. Tasas de aprendizaje más pequeñas requieren más árboles pero generalizan mejor. Valores típicos: de 0.01 a 0.3.

### XGBoost: por qué domina en los datos tabulares

XGBoost (eXtreme Gradient Boosting) es gradient boosting con optimizaciones de ingeniería que lo hacen rápido, preciso y resistente al sobreajuste:

- **Objetivo regularizado:** las penalizaciones L1 y L2 sobre los pesos de las hojas evitan que los árboles individuales sean demasiado confiados
- **Aproximación de segundo orden:** usa tanto la primera como la segunda derivada de la pérdida, lo que da mejores decisiones de división
- **Divisiones conscientes de la dispersión (sparsity-aware):** maneja los valores faltantes de forma nativa aprendiendo la mejor dirección para los datos faltantes en cada división
- **Submuestreo de columnas:** como los random forests, muestrea características en cada división para lograr diversidad
- **Weighted quantile sketch:** encuentra de manera eficiente puntos de división para características continuas en datos distribuidos
- **Estructura de bloques consciente de la caché:** diseño de memoria optimizado para las líneas de caché de CPU

Para datos tabulares, XGBoost (y su sucesor LightGBM) supera consistentemente a las redes neuronales. Esto no va a cambiar a corto plazo. Si tus datos caben en una tabla con filas y columnas, empieza con gradient boosting.

### Stacking (meta-aprendizaje)

El stacking usa las predicciones de varios modelos base como características para un meta-aprendiz.

```mermaid
flowchart TD
    D[Training Data] --> M1[Model 1: Random Forest]
    D --> M2[Model 2: SVM]
    D --> M3[Model 3: Logistic Regression]

    M1 --> P1[Predictions 1]
    M2 --> P2[Predictions 2]
    M3 --> P3[Predictions 3]

    P1 --> META[Meta-Learner]
    P2 --> META
    P3 --> META

    META --> F[Final Prediction]
```

El meta-aprendiz aprende en qué modelo base confiar según las entradas. Si el random forest es mejor en ciertas regiones y la SVM en otras, el meta-aprendiz aprenderá a dirigir las predicciones en consecuencia.

Para evitar la fuga de datos, las predicciones de los modelos base deben generarse mediante validación cruzada sobre el conjunto de entrenamiento. Nunca entrenas los modelos base y generas las meta-características sobre los mismos datos.

### Votación

El ensamble más simple. Simplemente combina las predicciones directamente.

- **Votación dura (hard voting):** voto por mayoría sobre las etiquetas de clase.
- **Votación suave (soft voting):** promedia las probabilidades predichas y elige la clase con la mayor probabilidad promedio. Suele ser mejor porque usa información de confianza.

```figure
f3-ensemble-average
```

## Constrúyelo

### Paso 1: Decision Stump (aprendiz base)

El código en `code/ensembles.py` implementa todo desde cero. Empezamos con un decision stump: un árbol con una sola división.

```python
class DecisionStump:
    def __init__(self):
        self.feature_idx = None
        self.threshold = None
        self.polarity = 1
        self.alpha = None

    def fit(self, X, y, weights):
        n_samples, n_features = X.shape
        best_error = float("inf")

        for f in range(n_features):
            thresholds = np.unique(X[:, f])
            for thresh in thresholds:
                for polarity in [1, -1]:
                    pred = np.ones(n_samples)
                    pred[polarity * X[:, f] < polarity * thresh] = -1
                    error = np.sum(weights[pred != y])
                    if error < best_error:
                        best_error = error
                        self.feature_idx = f
                        self.threshold = thresh
                        self.polarity = polarity

    def predict(self, X):
        n = X.shape[0]
        pred = np.ones(n)
        idx = self.polarity * X[:, self.feature_idx] < self.polarity * self.threshold
        pred[idx] = -1
        return pred
```

### Paso 2: AdaBoost desde cero

```python
class AdaBoostScratch:
    def __init__(self, n_estimators=50):
        self.n_estimators = n_estimators
        self.stumps = []
        self.alphas = []

    def fit(self, X, y):
        n = X.shape[0]
        weights = np.full(n, 1 / n)

        for _ in range(self.n_estimators):
            stump = DecisionStump()
            stump.fit(X, y, weights)
            pred = stump.predict(X)

            err = np.sum(weights[pred != y])
            err = np.clip(err, 1e-10, 1 - 1e-10)

            alpha = 0.5 * np.log((1 - err) / err)
            weights *= np.exp(-alpha * y * pred)
            weights /= weights.sum()

            stump.alpha = alpha
            self.stumps.append(stump)
            self.alphas.append(alpha)

    def predict(self, X):
        total = sum(a * s.predict(X) for a, s in zip(self.alphas, self.stumps))
        return np.sign(total)
```

### Paso 3: Gradient Boosting desde cero

```python
class GradientBoostingScratch:
    def __init__(self, n_estimators=100, learning_rate=0.1, max_depth=3):
        self.n_estimators = n_estimators
        self.lr = learning_rate
        self.max_depth = max_depth
        self.trees = []
        self.initial_pred = None

    def fit(self, X, y):
        self.initial_pred = np.mean(y)
        current_pred = np.full(len(y), self.initial_pred)

        for _ in range(self.n_estimators):
            residuals = y - current_pred
            tree = SimpleRegressionTree(max_depth=self.max_depth)
            tree.fit(X, residuals)
            update = tree.predict(X)
            current_pred += self.lr * update
            self.trees.append(tree)

    def predict(self, X):
        pred = np.full(X.shape[0], self.initial_pred)
        for tree in self.trees:
            pred += self.lr * tree.predict(X)
        return pred
```

### Paso 4: Comparar con sklearn

El código verifica que nuestras implementaciones desde cero producen una precisión similar a la de `AdaBoostClassifier` y `GradientBoostingClassifier` de sklearn, y compara todos los métodos lado a lado.

## Úsalo

### Cuándo usar cada método

| Método | Reduce | Mejor para | Precauciones |
|--------|---------|----------|---------------|
| Bagging / Random Forest | Varianza | Datos ruidosos, muchas características | No ayuda con el sesgo |
| AdaBoost | Sesgo | Datos limpios, aprendices base simples | Sensible a valores atípicos y al ruido |
| Gradient Boosting | Sesgo | Datos tabulares, competiciones | Lento de entrenar, fácil de sobreajustar sin ajuste |
| XGBoost / LightGBM | Ambos | ML tabular en producción | Muchos hiperparámetros |
| Stacking | Ambos | Obtener el último 1-2% de precisión | Complejo, riesgo de sobreajuste del meta-aprendiz |
| Votación | Varianza | Combinación rápida de modelos diversos | Solo ayuda si los modelos son diversos |

### El stack de producción para datos tabulares

Para la mayoría de los problemas de predicción tabular, este es el orden a probar:

1. **LightGBM o XGBoost** con parámetros por defecto
2. Ajusta n_estimators, learning_rate, max_depth, min_child_weight
3. Si necesitas el último 0.5%, construye un ensamble de stacking con 3-5 modelos diversos
4. Usa validación cruzada en todo el proceso

Las redes neuronales sobre datos tabulares son casi siempre peores que el gradient boosting, a pesar de los continuos intentos de investigación. TabNet, NODE y arquitecturas similares ocasionalmente igualan pero rara vez superan un XGBoost bien ajustado.

## Publícalo

Esta lección produce `outputs/prompt-ensemble-selector.md` -- un prompt que te ayuda a elegir el método de ensamble adecuado para un conjunto de datos dado. Describe tus datos (tamaño, tipos de características, nivel de ruido, balance de clases) y el problema que estás resolviendo. El prompt recorre una lista de verificación para tomar la decisión, recomienda un método, sugiere hiperparámetros iniciales y advierte sobre los errores comunes de ese método. También produce `outputs/skill-ensemble-builder.md` con la guía completa de selección.

## Ejercicios

1. Modifica la implementación de AdaBoost para registrar la precisión de entrenamiento después de cada ronda. Grafica la precisión frente al número de estimadores. ¿Cuándo converge?

2. Implementa un random forest desde cero añadiendo submuestreo aleatorio de características al árbol de regresión. Entrena 100 árboles con `max_features=sqrt(n_features)` y promedia las predicciones. Compara la reducción de varianza con un solo árbol.

3. En la implementación de gradient boosting, añade parada temprana (early stopping): registra la pérdida de validación tras cada ronda y detente cuando no haya mejorado durante 10 rondas consecutivas. ¿Cuántos árboles necesita en realidad?

4. Construye un ensamble de stacking con tres modelos base (regresión logística, árbol de decisión, k vecinos más cercanos) y un meta-aprendiz de regresión logística. Usa validación cruzada de 5 pliegues para generar las meta-características. Compara con cada modelo base por separado.

5. Ejecuta XGBoost en el mismo conjunto de datos con parámetros por defecto. Compara su precisión con tu gradient boosting desde cero. Mide el tiempo de ambos. ¿Qué tan grande es la diferencia de velocidad?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Bagging | "Entrenar con subconjuntos aleatorios" | Agregación bootstrap: entrenar modelos con muestras bootstrap y promediar las predicciones para reducir la varianza |
| Boosting | "Centrarse en los ejemplos difíciles" | Entrenar modelos secuencialmente, cada uno corrigiendo los errores del ensamble hasta ese momento, para reducir el sesgo |
| AdaBoost | "Reponderar los datos" | Boosting mediante actualizaciones de los pesos de las muestras; los puntos mal clasificados reciben mayor peso para el siguiente aprendiz |
| Gradient boosting | "Ajustar los residuos" | Boosting ajustando cada nuevo modelo al gradiente negativo de la función de pérdida |
| XGBoost | "El arma de Kaggle" | Gradient boosting con regularización, optimización de segundo orden y trucos de velocidad a nivel de sistemas |
| Stacking | "Modelos sobre modelos" | Usar las predicciones de los modelos base como características de entrada para un meta-aprendiz |
| Random forest | "Muchos árboles aleatorizados" | Bagging con árboles de decisión, añadiendo submuestreo aleatorio de características en cada división para lograr diversidad |
| Diversidad del ensamble | "Cometer errores distintos" | Los modelos deben estar descorrelacionados en sus errores para que el ensamble supere a los modelos individuales |
| Error out-of-bag | "Validación gratuita" | Las muestras no incluidas en una extracción bootstrap (~36.8%) sirven como conjunto de validación sin necesidad de un conjunto holdout |

## Lecturas adicionales

- [Schapire & Freund: Boosting: Foundations and Algorithms](https://mitpress.mit.edu/9780262526036/) -- el libro de los creadores de AdaBoost
- [Friedman: Greedy Function Approximation: A Gradient Boosting Machine (2001)](https://doi.org/10.1214/aos/1013203451) -- el artículo original del gradient boosting
- [Chen & Guestrin: XGBoost (2016)](https://arxiv.org/abs/1603.02754) -- el artículo de XGBoost
- [Wolpert: Stacked Generalization (1992)](https://www.sciencedirect.com/science/article/abs/pii/S0893608005800231) -- el artículo original del stacking
- [scikit-learn Ensemble Methods](https://scikit-learn.org/stable/modules/ensemble.html) -- referencia práctica