# Compensación sesgo-varianza

> Cada error de un modelo proviene de una de tres fuentes: sesgo, varianza o ruido. Solo puedes controlar las dos primeras.

**Type:** Learn
**Language:** Python
**Prerequisites:** Fase 2, Lecciones 01-09 (fundamentos de ML, regresión, clasificación, evaluación)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Derivar la descomposición sesgo-varianza del error de predicción esperado y explicar el papel del ruido irreducible
- Diagnosticar si un modelo sufre de sesgo alto o de varianza alta usando los patrones de error de entrenamiento y de prueba
- Explicar cómo las técnicas de regularización (L1, L2, dropout, early stopping) intercambian sesgo por varianza
- Implementar experimentos que visualicen la compensación sesgo-varianza en modelos de complejidad creciente

## El problema

Entrenaste un modelo. Tiene cierto error en los datos de prueba. ¿De dónde proviene ese error?

Si tu modelo es demasiado simple (regresión lineal sobre un conjunto de datos curvo), fallará de manera consistente en capturar el patrón verdadero. Eso es el sesgo. Si tu modelo es demasiado complejo (un polinomio de grado 20 sobre 15 puntos de datos), ajustará perfectamente los datos de entrenamiento pero dará predicciones totalmente distintas sobre datos nuevos. Eso es la varianza.

No puedes minimizar ambos al mismo tiempo para una capacidad de modelo fija. Si reduces el sesgo, la varianza sube. Si reduces la varianza, el sesgo sube. Entender esta compensación es la habilidad de diagnóstico más útil en machine learning. Te indica si hacer tu modelo más complejo o menos complejo, si conseguir más datos o diseñar mejores características, si regularizar más o menos.

## El concepto

### Sesgo: error sistemático

El sesgo mide qué tan lejos está la predicción promedio de tu modelo del valor verdadero. Si entrenaras el mismo modelo en muchos conjuntos de entrenamiento diferentes extraídos de la misma distribución y promediaras las predicciones, el sesgo es la brecha entre ese promedio y la verdad.

Sesgo alto significa que el modelo es demasiado rígido para capturar el patrón real. Una línea recta ajustada a una parábola siempre fallará en capturar la curva, sin importar cuántos datos le des. Esto es subajuste (underfitting).

```
High bias (underfitting):
  Model always predicts roughly the same wrong thing.
  Training error: HIGH
  Test error: HIGH
  Gap between them: SMALL
```

### Varianza: sensibilidad a los datos de entrenamiento

La varianza mide cuánto cambian tus predicciones cuando entrenas con diferentes subconjuntos de datos. Si pequeños cambios en el conjunto de entrenamiento causan grandes cambios en el modelo, la varianza es alta.

Varianza alta significa que el modelo está ajustando el ruido en los datos de entrenamiento, no la señal subyacente. Un polinomio de grado 20 pasará por cada punto de entrenamiento pero oscilará de forma errática entre ellos. Esto es sobreajuste (overfitting).

```
High variance (overfitting):
  Model fits training data perfectly but fails on new data.
  Training error: LOW
  Test error: HIGH
  Gap between them: LARGE
```

### La descomposición

Para cualquier punto $x$, el error de predicción esperado bajo pérdida cuadrática se descompone exactamente:

```math
\begin{aligned}
& \text{Expected Error} = \text{Bias}^2 + \text{Variance} + \text{Irreducible Noise} \\[6pt]
& \text{where:} \\
& \quad \text{Bias}^2 = (\mathbb{E}[\hat{f}(x)] - f(x))^2 \\
& \quad \text{Variance} = \mathbb{E}[(\hat{f}(x) - \mathbb{E}[\hat{f}(x)])^2] \\
& \quad \text{Noise} = \mathbb{E}[(y - f(x))^2] \quad (\sigma^2)
\end{aligned}
```

- $f(x)$ es la función verdadera
- $\hat{f}(x)$ es la predicción de tu modelo
- $\mathbb{E}[\ldots]$ es el valor esperado sobre diferentes conjuntos de entrenamiento
- $y$ es la etiqueta observada (función verdadera más ruido)

El término de ruido es irreducible. Ningún modelo puede rendir mejor que $\sigma^2$ en datos ruidosos. Tu trabajo es encontrar el equilibrio adecuado entre $\text{bias}^2$ y la varianza.

### Complejidad del modelo frente al error

```mermaid
graph LR
    A[Simple Model] -->|increase complexity| B[Sweet Spot]
    B -->|increase complexity| C[Complex Model]

    style A fill:#f9f,stroke:#333
    style B fill:#9f9,stroke:#333
    style C fill:#f99,stroke:#333
```

La clásica curva en forma de U:

| Complejidad | Sesgo | Varianza | Error total |
|-----------|------|----------|-------------|
| Demasiado baja | ALTO | BAJO | ALTO (subajuste) |
| Adecuada | MODERADO | MODERADO | EL MÁS BAJO |
| Demasiado alta | BAJO | ALTO | ALTO (sobreajuste) |

### La regularización como control de la compensación sesgo-varianza

La regularización aumenta deliberadamente el sesgo para reducir la varianza. Restringe al modelo para que no pueda perseguir el ruido.

- **L2 (Ridge):** Encoge todos los pesos hacia cero. Conserva todas las características pero reduce su influencia.
- **L1 (Lasso):** Empuja algunos pesos exactamente a cero. Realiza selección de características.
- **Dropout:** Desactiva neuronas aleatoriamente durante el entrenamiento. Fuerza representaciones redundantes.
- **Early stopping:** Detiene el entrenamiento antes de que el modelo se ajuste completamente a los datos de entrenamiento.

La fuerza de regularización (lambda, tasa de dropout, número de épocas) controla directamente dónde te ubicas en la curva sesgo-varianza. Más regularización significa más sesgo y menos varianza.

### Double descent: la perspectiva moderna

La teoría clásica dice: después del punto óptimo, más complejidad siempre perjudica. Pero la investigación desde 2019 ha mostrado algo inesperado. Si sigues aumentando la capacidad del modelo mucho más allá del umbral de interpolación (donde el modelo tiene suficientes parámetros para ajustar perfectamente los datos de entrenamiento), el error de prueba puede volver a disminuir.

```mermaid
graph LR
    A[Underfit Zone] --> B[Classical Sweet Spot]
    B --> C[Interpolation Threshold]
    C --> D[Double Descent - Error Drops Again]

    style A fill:#fdd,stroke:#333
    style B fill:#dfd,stroke:#333
    style C fill:#fdd,stroke:#333
    style D fill:#dfd,stroke:#333
```

Este fenómeno de "double descent" explica por qué las redes neuronales enormemente sobreparametrizadas (con muchos más parámetros que ejemplos de entrenamiento) aún generalizan bien. La compensación sesgo-varianza clásica no es incorrecta, pero es incompleta para el régimen moderno.

Observaciones clave sobre el double descent:
- Ocurre en modelos lineales, árboles de decisión y redes neuronales
- Más datos pueden incluso perjudicar en la región de interpolación (double descent por muestra)
- Más épocas de entrenamiento también pueden causarlo (double descent por época)
- La regularización suaviza el pico pero no lo elimina

¿Por qué sucede esto? En el umbral de interpolación, el modelo tiene justo la capacidad necesaria para ajustar todos los puntos de entrenamiento. Se ve obligado a una solución muy específica que pasa por cada punto, y pequeñas perturbaciones en los datos causan grandes cambios en el ajuste. Aquí es donde la varianza alcanza su máximo. Más allá del umbral, el modelo tiene muchas soluciones posibles que ajustan los datos perfectamente. El algoritmo de aprendizaje (p. ej., descenso de gradiente con regularización implícita) tiende a elegir la más simple entre ellas. Este sesgo implícito hacia las soluciones simples es la razón por la que los modelos sobreparametrizados generalizan.

| Régimen | Parámetros vs muestras | Comportamiento |
|--------|----------------------|----------|
| Subparametrizado | $p \ll n$ | Se aplica la compensación clásica |
| Umbral de interpolación | $p \sim n$ | La varianza alcanza su pico, el error de prueba se dispara |
| Sobreparametrizado | $p \gg n$ | Actúa la regularización implícita, el error de prueba desciende |

Para fines prácticos: si usas redes neuronales o ensambles de árboles grandes, no te detengas en el umbral de interpolación. O bien quédate bien por debajo (con regularización explícita) o bien avanza mucho más allá de él. El peor lugar para estar es justo en el umbral.

### Cómo diagnosticar tu modelo

```mermaid
flowchart TD
    A[Compare train error vs test error] --> B{Large gap?}
    B -->|Yes| C[High variance - overfitting]
    B -->|No| D{Both errors high?}
    D -->|Yes| E[High bias - underfitting]
    D -->|No| F[Good fit]

    C --> G[More data / Regularize / Simpler model]
    E --> H[More features / Complex model / Less regularization]
    F --> I[Deploy]
```

| Síntoma | Diagnóstico | Solución |
|---------|-----------|-----|
| Error de entrenamiento alto, error de prueba alto | Sesgo | Más características, modelo más complejo, menos regularización |
| Error de entrenamiento bajo, error de prueba alto | Varianza | Más datos, regularización, modelo más simple, dropout |
| Error de entrenamiento bajo, error de prueba bajo | Buen ajuste | A producción |
| Error de entrenamiento decreciente, error de prueba creciente | Sobreajuste en curso | Early stopping |

### Estrategias prácticas

**Cuando el sesgo es el problema:**
- Añade características polinómicas o de interacción
- Usa un modelo más flexible (un ensamble de árboles en lugar de lineal)
- Reduce la fuerza de regularización
- Entrena por más tiempo (si aún no ha convergido)

**Cuando la varianza es el problema:**
- Consigue más datos de entrenamiento
- Usa bagging (random forests)
- Aumenta la regularización (lambda más alto, más dropout)
- Selección de características (elimina características ruidosas)
- Usa validación cruzada para detectarlo a tiempo

### Métodos de ensamble y reducción de varianza

Los métodos de ensamble son la herramienta más práctica para combatir la varianza.

**Bagging (Bootstrap Aggregating)** entrena varios modelos sobre diferentes muestras bootstrap de los datos de entrenamiento y luego promedia sus predicciones. Cada modelo individual tiene varianza alta, pero el promedio tiene una varianza mucho menor. Los random forests son bagging aplicado a árboles de decisión.

Por qué funciona matemáticamente: si promedias $N$ predicciones independientes, cada una con varianza $\sigma^2$, la varianza del promedio es $\sigma^2 / N$. Los modelos no son verdaderamente independientes (todos ven datos similares), así que la reducción es menor que $1/N$, pero sigue siendo sustancial.

**Boosting** reduce el sesgo construyendo modelos de manera secuencial, donde cada nuevo modelo se centra en los errores del ensamble hasta ese momento. Gradient boosting y AdaBoost son los ejemplos principales. Boosting puede sobreajustar si añades demasiados modelos, así que necesitas early stopping o regularización.

| Método | Efecto principal | Cambio en sesgo | Cambio en varianza |
|--------|---------------|-------------|-----------------|
| Bagging | Reduce la varianza | Sin cambio | Disminuye |
| Boosting | Reduce el sesgo | Disminuye | Puede aumentar |
| Stacking | Reduce ambos | Depende del meta-learner | Depende de los modelos base |
| Dropout | Bagging implícito | Aumento leve | Disminuye |

**Regla práctica:** si tu modelo base tiene varianza alta (árboles profundos, polinomios de grado alto), usa bagging. Si tu modelo base tiene sesgo alto (stumps poco profundos, modelos lineales simples), usa boosting.

### Curvas de aprendizaje

Las curvas de aprendizaje grafican el error de entrenamiento y de validación en función del tamaño del conjunto de entrenamiento. Son la herramienta de diagnóstico más práctica de la que dispones. A diferencia de una simple comparación entrenamiento/prueba, las curvas de aprendizaje te muestran la trayectoria de tu modelo y te dicen si más datos ayudarán.

```mermaid
flowchart TD
    subgraph HB["High Bias Learning Curve"]
        direction LR
        HB1["Small N: both errors high"]
        HB2["Large N: both errors converge to HIGH error"]
        HB1 --> HB2
    end

    subgraph HV["High Variance Learning Curve"]
        direction LR
        HV1["Small N: train low, test high (big gap)"]
        HV2["Large N: gap shrinks but slowly"]
        HV1 --> HV2
    end

    subgraph GF["Good Fit Learning Curve"]
        direction LR
        GF1["Small N: some gap"]
        GF2["Large N: both converge to LOW error"]
        GF1 --> GF2
    end
```

Cómo leerlas:

| Escenario | Error de entrenamiento | Error de validación | Brecha | Qué significa | Qué hacer |
|----------|---------------|-----------------|-----|---------------|------------|
| Sesgo alto | Alto | Alto | Pequeña | El modelo no puede capturar el patrón | Más características, modelo más complejo, menos regularización |
| Varianza alta | Bajo | Alto | Grande | El modelo memoriza los datos de entrenamiento | Más datos, regularización, modelo más simple |
| Buen ajuste | Moderado | Moderado | Pequeña | El modelo generaliza bien | A producción |
| Varianza alta, mejorando | Bajo | Disminuye con más datos | Se reduce | Problema de varianza que los datos pueden resolver | Recopila más datos |
| Sesgo alto, plano | Alto | Alto y plano | Pequeña y plana | Más datos NO ayudarán | Cambia la arquitectura del modelo |

La observación crítica: si ambas curvas se han estabilizado y la brecha es pequeña pero ambos errores son altos, más datos son inútiles. Necesitas un mejor modelo. Si la brecha es grande y todavía se está reduciendo, más datos ayudarán.

### Cómo generar curvas de aprendizaje

Hay dos enfoques:

**Enfoque 1: variar el tamaño del conjunto de entrenamiento, modelo fijo.** Mantén constantes el modelo y los hiperparámetros. Entrena con subconjuntos del entrenamiento de tamaño creciente. Mide el error de entrenamiento y el de validación en cada tamaño. Esta es la curva de aprendizaje estándar.

**Enfoque 2: variar la complejidad del modelo, datos fijos.** Mantén los datos constantes. Haz un barrido sobre un parámetro de complejidad (grado del polinomio, profundidad del árbol, número de capas). Mide el error de entrenamiento y el de validación en cada complejidad. Esta es una curva de validación y muestra la compensación sesgo-varianza directamente.

Ambos enfoques se complementan. El primero te dice si más datos ayudarán. El segundo te dice si un modelo diferente ayudará. Ejecuta ambos antes de tomar decisiones sobre tu siguiente paso.

```mermaid
flowchart TD
    A[Model underperforming] --> B[Generate learning curve]
    B --> C{Gap between train and val?}
    C -->|Large gap, val still decreasing| D[More data will help]
    C -->|Small gap, both high| E[More data will NOT help]
    C -->|Large gap, val flat| F[Regularize or simplify]
    E --> G[Generate validation curve]
    G --> H[Try more complex model]
```

```figure
bias-variance
```

## Constrúyelo

El código en `code/bias_variance.py` ejecuta el experimento completo de descomposición sesgo-varianza. Aquí está el enfoque, paso a paso.

### Paso 1: generar datos sintéticos a partir de una función conocida

Usamos `f(x) = sin(1.5x) + 0.5x` con ruido gaussiano. Conocer la función verdadera nos permite calcular el sesgo y la varianza exactos.

```python
def true_function(x):
    return np.sin(1.5 * x) + 0.5 * x

def generate_data(n_samples=30, noise_std=0.5, x_range=(-3, 3), seed=None):
    rng = np.random.RandomState(seed)
    x = rng.uniform(x_range[0], x_range[1], n_samples)
    y = true_function(x) + rng.normal(0, noise_std, n_samples)
    return x, y
```

### Paso 2: muestreo bootstrap y ajuste polinómico

Para cada grado de polinomio, extraemos muchos conjuntos de entrenamiento bootstrap, ajustamos el polinomio y registramos las predicciones sobre una rejilla de prueba fija. Esto nos da una distribución de predicciones en cada punto de prueba.

```python
def fit_polynomial(x_train, y_train, degree, lam=0.0):
    X = np.column_stack([x_train ** d for d in range(degree + 1)])
    if lam > 0:
        penalty = lam * np.eye(X.shape[1])
        penalty[0, 0] = 0
        w = np.linalg.solve(X.T @ X + penalty, X.T @ y_train)
    else:
        w = np.linalg.lstsq(X, y_train, rcond=None)[0]
    return w
```

Ajustamos sobre 200 muestras bootstrap diferentes. Cada muestra bootstrap se extrae de la misma distribución subyacente pero contiene puntos distintos.

### Paso 3: cálculo de la descomposición en sesgo^2 y varianza

Con 200 conjuntos de predicciones en cada punto de prueba, podemos calcular la descomposición directamente a partir de la definición:

```python
mean_pred = predictions.mean(axis=0)
bias_sq = np.mean((mean_pred - y_true) ** 2)
variance = np.mean(predictions.var(axis=0))
total_error = np.mean(np.mean((predictions - y_true) ** 2, axis=1))
```

- `mean_pred` es $\mathbb{E}[\hat{f}(x)]$ estimado a partir de muestras bootstrap
- `bias_sq` es la brecha al cuadrado entre la predicción promedio y la verdad
- `variance` es la dispersión promedio de las predicciones entre muestras bootstrap
- `total_error` debería ser aproximadamente igual a $\text{bias}^2 + \text{variance} + \text{noise}$

### Paso 4: curvas de aprendizaje

Las curvas de aprendizaje hacen un barrido sobre el tamaño del conjunto de entrenamiento manteniendo fija la complejidad del modelo. Muestran si tu modelo está limitado por los datos o por la capacidad.

```python
def demo_learning_curves():
    sizes = [10, 15, 20, 30, 50, 75, 100, 150, 200, 300]
    degree = 5

    for n in sizes:
        train_errors = []
        test_errors = []
        for seed in range(50):
            x_train, y_train = generate_data(n_samples=n, seed=seed * 100)
            w = fit_polynomial(x_train, y_train, degree)
            train_pred = predict_polynomial(x_train, w)
            train_mse = np.mean((train_pred - y_train) ** 2)
            test_pred = predict_polynomial(x_test, w)
            test_mse = np.mean((test_pred - y_test) ** 2)
            train_errors.append(train_mse)
            test_errors.append(test_mse)
        # Average over runs gives the learning curve point
```

Para un modelo con varianza alta (grado 5 con pocos datos), ves:
- El error de entrenamiento empieza bajo y aumenta a medida que más datos hacen más difícil la memorización
- El error de prueba empieza alto y disminuye a medida que el modelo obtiene más señal
- La brecha se reduce con más datos

Para un modelo con sesgo alto (grado 1), ambos errores convergen rápidamente al mismo valor alto y más datos no ayudan.

### Paso 5: barrido de regularización

El código también incluye `demo_regularization_sweep()`, que fija un polinomio de grado alto (grado 15) y hace un barrido de la fuerza de regularización Ridge de 0.001 a 100. Esto muestra la compensación sesgo-varianza desde otro ángulo: en lugar de variar la complejidad del modelo, variamos la fuerza de la restricción.

```python
def demo_regularization_sweep():
    alphas = [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1.0, 5.0, 10.0, 50.0, 100.0]
    for alpha in alphas:
        results = bias_variance_decomposition([15], lam=alpha)
        r = results[15]
        print(f"alpha={alpha:.3f}  bias={r['bias_sq']:.4f}  var={r['variance']:.4f}")
```

Con alpha bajo, el polinomio de grado 15 está prácticamente sin restricciones. La varianza domina porque el modelo persigue el ruido en cada muestra bootstrap. Con alpha alto, la penalización es tan fuerte que el modelo se convierte efectivamente en una función casi constante. El sesgo domina. El alpha óptimo se encuentra entre estos extremos.

Esta es la misma curva en U que se obtiene al variar el grado del polinomio, pero controlada por un control continuo en lugar de uno discreto. En la práctica, la regularización es la forma preferida de controlar la compensación porque permite un control fino sin cambiar el conjunto de características.

## Úsalo

sklearn proporciona `learning_curve` y `validation_curve` para automatizar estos diagnósticos sin escribir bucles de bootstrap.

### Curva de validación: barrido de la complejidad del modelo

```python
from sklearn.model_selection import validation_curve
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures
from sklearn.linear_model import Ridge

degrees = list(range(1, 16))
train_scores_all = []
val_scores_all = []

for d in degrees:
    pipe = make_pipeline(PolynomialFeatures(d), Ridge(alpha=0.01))
    train_scores, val_scores = validation_curve(
        pipe, X, y, param_name="polynomialfeatures__degree",
        param_range=[d], cv=5, scoring="neg_mean_squared_error"
    )
    train_scores_all.append(-train_scores.mean())
    val_scores_all.append(-val_scores.mean())
```

Esto te da directamente la curva de la compensación sesgo-varianza. Donde la puntuación de validación es peor respecto a la de entrenamiento, domina la varianza. Donde ambas son malas, domina el sesgo.

### Curva de aprendizaje: barrido del tamaño del conjunto de entrenamiento

```python
from sklearn.model_selection import learning_curve

pipe = make_pipeline(PolynomialFeatures(5), Ridge(alpha=0.01))
train_sizes, train_scores, val_scores = learning_curve(
    pipe, X, y, train_sizes=np.linspace(0.1, 1.0, 10),
    cv=5, scoring="neg_mean_squared_error"
)
train_mse = -train_scores.mean(axis=1)
val_mse = -val_scores.mean(axis=1)
```

Grafica `train_mse` y `val_mse` frente a `train_sizes`. La forma te lo dice todo sobre tu modelo.

### Validación cruzada con barrido de regularización

```python
from sklearn.model_selection import cross_val_score

alphas = [0.001, 0.01, 0.1, 1.0, 10.0, 100.0]
for alpha in alphas:
    pipe = make_pipeline(PolynomialFeatures(10), Ridge(alpha=alpha))
    scores = cross_val_score(pipe, X, y, cv=5, scoring="neg_mean_squared_error")
    print(f"alpha={alpha:>7.3f}  MSE={-scores.mean():.4f} +/- {scores.std():.4f}")
```

Esto hace un barrido de la fuerza de regularización para una complejidad de modelo fija. Verás la misma compensación sesgo-varianza: alpha bajo significa varianza alta, alpha alto significa sesgo alto.

### Poniéndolo todo junto: un flujo de trabajo de diagnóstico completo

En la práctica, ejecutas estos diagnósticos en secuencia:

1. Entrena tu modelo. Calcula el error de entrenamiento y el de prueba.
2. Si ambos son altos: tienes un problema de sesgo. Salta al paso 4.
3. Si el de entrenamiento es bajo pero el de prueba es alto: tienes un problema de varianza. Genera una curva de aprendizaje para ver si más datos ayudarán. Si no, regulariza.
4. Genera una curva de validación haciendo un barrido de tu parámetro principal de complejidad. Encuentra el punto óptimo.
5. En el punto óptimo, genera una curva de aprendizaje. Si la brecha sigue siendo grande, necesitas más datos o regularización.
6. Prueba Ridge/Lasso con distintos valores de alpha usando `cross_val_score`. Elige el alpha donde el error de validación cruzada sea el más bajo.

Esto toma 10-15 minutos de cómputo para la mayoría de los conjuntos de datos tabulares y ahorra horas de conjeturas.

## Pásalo a producción

Esta lección produce: `outputs/prompt-model-diagnostics.md`

## Ejercicios

1. Ejecuta la descomposición con `noise_std=0` (sin ruido). ¿Qué ocurre con el término de error irreducible? ¿Cambia la complejidad óptima?

2. Aumenta el tamaño del conjunto de entrenamiento de 30 a 300. ¿Cómo afecta esto a la componente de varianza? ¿Se desplaza el grado polinómico óptimo?

3. Añade regularización L2 (regresión Ridge) al experimento. Para un polinomio fijo de grado alto (grado 15), haz un barrido de lambda de 0 a 100. Grafica $\text{bias}^2$ y la varianza como funciones de lambda.

4. Modifica la función verdadera de un polinomio a `sin(x)`. ¿Cómo cambia la descomposición sesgo-varianza? ¿Siguen existiendo un grado óptimo claro?

5. Implementa un envoltorio simple de bootstrap aggregating (bagging): entrena 10 modelos sobre muestras bootstrap y promedia las predicciones. Demuestra que esto reduce la varianza sin aumentar mucho el sesgo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Sesgo | "El modelo es demasiado simple" | Error sistemático por suposiciones incorrectas. La brecha entre la predicción promedio del modelo y la verdad. |
| Varianza | "El modelo está sobreajustando" | Error por sensibilidad a los datos de entrenamiento. Cuánto cambian las predicciones entre diferentes conjuntos de entrenamiento. |
| Error irreducible | "Ruido en los datos" | Error por aleatoriedad en el verdadero proceso generador de datos. Ningún modelo puede eliminarlo. |
| Subajuste (underfitting) | "No aprende lo suficiente" | El modelo tiene sesgo alto. No captura el patrón real ni siquiera en los datos de entrenamiento. |
| Sobreajuste (overfitting) | "Memoriza los datos" | El modelo tiene varianza alta. Ajusta el ruido de los datos de entrenamiento, que no generaliza. |
| Regularización | "Restringir el modelo" | Añadir una penalización para reducir la complejidad del modelo, intercambiando sesgo por menor varianza. |
| Double descent | "Más parámetros pueden ayudar" | El error de prueba vuelve a disminuir cuando la capacidad del modelo supera con mucho el umbral de interpolación. |
| Complejidad del modelo | "Qué tan flexible es el modelo" | La capacidad de un modelo para ajustar patrones arbitrarios. Controlada por la arquitectura, las características o la regularización. |

## Lecturas adicionales

- [Hastie, Tibshirani, Friedman: Elements of Statistical Learning, Ch. 7](https://hastie.su.domains/ElemStatLearn/) -- el tratamiento definitivo de la descomposición sesgo-varianza
- [Belkin et al., Reconciling modern machine learning practice and the bias-variance trade-off (2019)](https://arxiv.org/abs/1812.11118) -- el artículo sobre double descent
- [Nakkiran et al., Deep Double Descent (2019)](https://arxiv.org/abs/1912.02292) -- double descent por época y por muestra
- [Scott Fortmann-Roe: Understanding the Bias-Variance Tradeoff](http://scott.fortmann-roe.com/docs/BiasVariance.html) -- una explicación visual clara