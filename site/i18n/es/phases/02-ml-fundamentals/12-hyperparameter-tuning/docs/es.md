# Ajuste de hiperparámetros

> Los hiperparámetros son las perillas que giras antes de que comience el entrenamiento. Ajustarlos bien es la diferencia entre un modelo mediocre y uno excelente.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 2, Lección 11 (Métodos de ensamble)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar la búsqueda en cuadrícula, la búsqueda aleatoria y la optimización bayesiana desde cero, y comparar su eficiencia muestral
- Explicar por qué la búsqueda aleatoria supera a la búsqueda en cuadrícula cuando la mayoría de los hiperparámetros tienen una dimensionalidad efectiva baja
- Construir un bucle de optimización bayesiana usando un modelo sustituto y una función de adquisición para guiar la búsqueda
- Diseñar una estrategia de ajuste de hiperparámetros que evite el sobreajuste al conjunto de validación mediante una validación cruzada adecuada

## El problema

Tu modelo de gradient boosting tiene una tasa de aprendizaje, un número de árboles, una profundidad máxima, un mínimo de muestras por hoja, una proporción de submuestreo y una proporción de muestreo de columnas. Eso son seis hiperparámetros. Si cada uno tiene 5 valores razonables, la cuadrícula tiene $5^6 = 15{,}625$ combinaciones. Entrenar cada una toma 10 segundos. Eso son 43 horas de cómputo para probarlas todas.

La búsqueda en cuadrícula es el enfoque obvio y el peor a gran escala. La búsqueda aleatoria funciona mejor con menos cómputo. La optimización bayesiana funciona aún mejor al aprender de las evaluaciones pasadas. Saber qué estrategia usar y qué hiperparámetros importan realmente ahorra días de tiempo de GPU desperdiciado.

## El concepto

### Parámetros vs. hiperparámetros

Los parámetros se aprenden durante el entrenamiento (pesos, sesgos, umbrales de división). Los hiperparámetros se fijan antes de que comience el entrenamiento y controlan cómo ocurre el aprendizaje.

| Hiperparámetro | Qué controla | Rango típico |
|---------------|-----------------|---------------|
| Tasa de aprendizaje | Tamaño del paso por actualización | 0.001 a 1.0 |
| Número de árboles/épocas | Cuánto tiempo entrenar | 10 a 10,000 |
| Profundidad máxima | Complejidad del modelo | 1 a 30 |
| Regularización ($\lambda$) | Prevención del sobreajuste | 0.0001 a 100 |
| Tamaño de lote | Ruido en la estimación del gradiente | 16 a 512 |
| Tasa de dropout | Fracción de neuronas eliminadas | 0.0 a 0.5 |

### Búsqueda en cuadrícula

La búsqueda en cuadrícula evalúa cada combinación de los valores especificados. Es exhaustiva y fácil de entender, pero escala exponencialmente con el número de hiperparámetros.

```
Grid for 2 hyperparameters:

  learning_rate: [0.01, 0.1, 1.0]
  max_depth:     [3, 5, 7]

  Evaluations: 3 x 3 = 9 combinations

  (0.01, 3)  (0.01, 5)  (0.01, 7)
  (0.1,  3)  (0.1,  5)  (0.1,  7)
  (1.0,  3)  (1.0,  5)  (1.0,  7)
```

La búsqueda en cuadrícula tiene un fallo fundamental: si un hiperparámetro importa y el otro no, la mayoría de las evaluaciones se desperdician. Obtienes solo 3 valores únicos del parámetro importante a partir de 9 evaluaciones.

### Búsqueda aleatoria

La búsqueda aleatoria muestrea hiperparámetros a partir de distribuciones en lugar de una cuadrícula. Con el mismo presupuesto de 9 evaluaciones, obtienes 9 valores únicos de cada hiperparámetro.

```mermaid
flowchart LR
    subgraph "Búsqueda en cuadrícula"
        G1[3 tasas de aprendizaje distintas]
        G2[3 profundidades máximas distintas]
        G3[9 evaluaciones en total]
    end

    subgraph "Búsqueda aleatoria"
        R1[9 tasas de aprendizaje distintas]
        R2[9 profundidades máximas distintas]
        R3[9 evaluaciones en total]
    end
```

Por qué la búsqueda aleatoria supera a la búsqueda en cuadrícula (Bergstra & Bengio, 2012):

- La mayoría de los hiperparámetros tienen una dimensionalidad efectiva baja. Para un problema dado, solo 1-2 de 6 hiperparámetros suelen importar.
- La búsqueda en cuadrícula desperdicia evaluaciones en dimensiones poco importantes.
- La búsqueda aleatoria cubre las dimensiones importantes con mayor densidad y con el mismo presupuesto.
- Con 60 pruebas aleatorias, tienes un 95% de probabilidad de encontrar un punto dentro del 5% del óptimo (si existe en el espacio de búsqueda).

### Optimización bayesiana

La búsqueda aleatoria ignora los resultados. No aprende que las tasas de aprendizaje altas causan divergencia ni que la profundidad 3 supera consistentemente a la profundidad 10. La optimización bayesiana usa las evaluaciones pasadas para decidir dónde buscar a continuación.

```mermaid
flowchart TD
    A[Definir el espacio de búsqueda] --> B[Evaluar puntos iniciales al azar]
    B --> C[Ajustar un modelo sustituto a los resultados]
    C --> D[Elegir el siguiente punto<br/>con la función de adquisición]
    D --> E[Evaluar el modelo en ese punto]
    E --> F{¿Se agotó el presupuesto?}
    F -->|No| C
    F -->|Sí| G[Devolver los mejores hiperparámetros encontrados]
```

Los dos componentes clave:

**Modelo sustituto:** Un modelo barato de evaluar (normalmente un proceso gaussiano) que aproxima la función objetivo costosa. Da tanto una predicción como una estimación de incertidumbre en cualquier punto del espacio de búsqueda.

**Función de adquisición:** Decide dónde evaluar a continuación equilibrando la explotación (buscar cerca de los puntos buenos conocidos) y la exploración (buscar donde la incertidumbre es alta). Opciones comunes:

- **Mejora esperada (EI):** ¿Cuánta mejora sobre el mejor resultado actual esperamos en este punto?
- **Cota superior de confianza (UCB):** La predicción más un múltiplo de la incertidumbre. Un UCB alto significa que el punto es prometedor o inexplorado.
- **Probabilidad de mejora (PI):** ¿Cuál es la probabilidad de que este punto supere al mejor actual?

La optimización bayesiana normalmente encuentra mejores hiperparámetros que la búsqueda aleatoria con 2-5 veces menos evaluaciones. La sobrecarga de ajustar el modelo sustituto es insignificante en comparación con entrenar el modelo real.

### Parada temprana

No toda ejecución de entrenamiento necesita terminar. Si una configuración es claramente mala después de 10 épocas, detenla y sigue adelante. Esto es la parada temprana en el contexto de la búsqueda de hiperparámetros.

Estrategias:
- **Basada en paciencia:** Detener si la pérdida de validación no ha mejorado durante N épocas consecutivas
- **Poda por mediana:** Detener si el resultado intermedio de la prueba es peor que la mediana de las pruebas completadas en el mismo paso
- **Hyperband:** Asignar presupuestos pequeños a muchas configuraciones y luego aumentar progresivamente el presupuesto de las mejores

Hyperband es particularmente efectivo. Comienza con 81 configuraciones de 1 época cada una, conserva el tercio superior, les da 3 épocas, conserva el tercio superior, y así sucesivamente. Esto encuentra buenas configuraciones 10-50 veces más rápido que evaluar todas las configuraciones con el presupuesto completo.

### Planificadores de la tasa de aprendizaje

La tasa de aprendizaje es casi siempre el hiperparámetro más importante. En lugar de mantenerla fija, los planificadores la ajustan durante el entrenamiento.

| Planificador | Fórmula | Cuándo usarlo |
|-----------|---------|-------------|
| Decaimiento por pasos | Multiplicar por 0.1 cada N épocas | Entrenamiento clásico de CNN |
| Recocido coseno | $\text{lr} \cdot 0.5 \cdot (1 + \cos(\pi t / T))$ | Predeterminado moderno |
| Calentamiento + decaimiento | Aumento lineal y luego decaimiento coseno | Transformers |
| One-cycle | Aumento y luego disminución a lo largo de un ciclo | Convergencia rápida |
| Reducción en meseta | Reducir por un factor cuando la métrica se estanca | Predeterminado seguro |

### Importancia de los hiperparámetros

No todos los hiperparámetros importan por igual. La investigación sobre bosques aleatorios (Probst et al., 2019) y gradient boosting muestra patrones consistentes:

**Importancia alta:**
- Tasa de aprendizaje (ajustar siempre primero)
- Número de estimadores / épocas (usar la parada temprana en lugar de ajustarlo)
- Fuerza de regularización

**Importancia media:**
- Profundidad máxima / número de capas
- Mínimo de muestras por hoja / weight decay
- Proporción de submuestreo

**Importancia baja:**
- Número máximo de características (para bosques aleatorios)
- Elección específica de la función de activación
- Tamaño de lote (dentro de un rango razonable)

Ajusta primero los importantes y deja el resto con sus valores por defecto.

### Estrategia práctica

```mermaid
flowchart TD
    A[Empezar con los valores predeterminados] --> B[Búsqueda aleatoria inicial: 20-50 ensayos]
    B --> C[Identificar los hiperparámetros más influyentes]
    C --> D[Búsqueda aleatoria o bayesiana detallada:<br/>50-100 ensayos en un espacio reducido]
    D --> E[Modelo final con los mejores hiperparámetros]
    E --> F[Volver a entrenar con todos los datos de entrenamiento]
```

El flujo de trabajo concreto:

1. **Comienza con los valores por defecto de la biblioteca.** Los eligen profesionales con experiencia y a menudo ya te llevan al 80% del camino.
2. **Búsqueda aleatoria gruesa.** Rangos amplios, 20-50 pruebas. Usa la parada temprana para eliminar rápido las ejecuciones malas.
3. **Analiza los resultados.** ¿Qué hiperparámetros se correlacionan con el rendimiento? Reduce el espacio de búsqueda.
4. **Búsqueda fina.** Optimización bayesiana o búsqueda aleatoria enfocada en el espacio reducido. 50-100 pruebas.
5. **Reentrena con todos los datos de entrenamiento** con los mejores hiperparámetros encontrados.

### Integración con la validación cruzada

Ajustar hiperparámetros con una única división de validación es arriesgado. Los mejores hiperparámetros pueden sobreajustarse al fold de validación específico. La validación cruzada anidada resuelve esto usando dos bucles:

- **Bucle externo** (evaluación): divide los datos en train+val y test. Informa un rendimiento sin sesgo.
- **Bucle interno** (ajuste): divide train+val en train y val. Encuentra los mejores hiperparámetros.

```mermaid
flowchart TD
    D[Conjunto de datos completo] --> O1[Partición externa 1: prueba]
    D --> O2[Partición externa 2: prueba]
    D --> O3[Partición externa 3: prueba]
    D --> O4[Partición externa 4: prueba]
    D --> O5[Partición externa 5: prueba]

    O1 --> I1[Validación cruzada interna de 5 particiones<br/>con los datos restantes]
    I1 --> T1[Mejores hiperparámetros para la partición 1]
    T1 --> E1[Evaluar en la partición externa de prueba 1]

    O2 --> I2[Validación cruzada interna de 5 particiones<br/>con los datos restantes]
    I2 --> T2[Mejores hiperparámetros para la partición 2]
    T2 --> E2[Evaluar en la partición externa de prueba 2]
```

Cada fold externo encuentra sus propios mejores hiperparámetros de forma independiente. Las puntuaciones del bucle externo son una estimación sin sesgo del rendimiento de generalización.

Con sklearn:

```python
from sklearn.model_selection import cross_val_score, GridSearchCV
from sklearn.ensemble import GradientBoostingRegressor

inner_cv = GridSearchCV(
    GradientBoostingRegressor(),
    param_grid={
        "learning_rate": [0.01, 0.05, 0.1],
        "max_depth": [2, 3, 5],
        "n_estimators": [50, 100, 200],
    },
    cv=5,
    scoring="neg_mean_squared_error",
)

outer_scores = cross_val_score(
    inner_cv, X, y, cv=5, scoring="neg_mean_squared_error"
)

print(f"Nested CV MSE: {-outer_scores.mean():.4f} +/- {outer_scores.std():.4f}")
```

Esto es costoso (5 folds externos x 5 folds internos x 27 puntos de la cuadrícula = 675 ajustes de modelo), pero te da una estimación confiable del rendimiento. Úsalo al informar los resultados finales en artículos o cuando la decisión tenga mucho en juego.

### Consejos prácticos

**Comienza con la tasa de aprendizaje.** Es siempre el hiperparámetro más importante para los métodos basados en gradientes. Una mala tasa de aprendizaje hace irrelevante todo lo demás. Fija los demás hiperparámetros en sus valores por defecto y haz primero un barrido de la tasa de aprendizaje.

**Usa distribuciones log-uniformes para la tasa de aprendizaje y la regularización.** La diferencia entre 0.001 y 0.01 importa tanto como la diferencia entre 0.1 y 1.0. Buscar linealmente desperdicia presupuesto en el extremo superior.

**Usa la parada temprana en lugar de ajustar n_estimators.** Para boosting y redes neuronales, fija n_estimators o las épocas en un valor alto y deja que la parada temprana decida cuándo detenerse. Esto elimina un hiperparámetro de la búsqueda.

**Asignación del presupuesto.** Gasta el 60% de tu presupuesto de ajuste en los 2 hiperparámetros más importantes. Gasta el 40% restante en todo lo demás. Los 2 principales explican la mayor parte de la variación del rendimiento.

**La escala importa.** Nunca busques el tamaño de lote en escala logarítmica (16, 32, 64 están bien). Busca siempre la tasa de aprendizaje en escala logarítmica. Ajusta la distribución de búsqueda a cómo afecta el hiperparámetro al modelo.

| Tipo de modelo | Hiperparámetros principales | Búsqueda recomendada | Presupuesto |
|-----------|--------------------|--------------------|--------|
| Bosque aleatorio | n_estimators, max_depth, min_samples_leaf | Búsqueda aleatoria, 50 pruebas | Bajo (entrenamiento rápido) |
| Gradient Boosting | learning_rate, n_estimators, max_depth | Bayesiana, 100 pruebas + parada temprana | Medio |
| Red neuronal | learning_rate, weight_decay, batch_size | Bayesiana o aleatoria, 100+ pruebas | Alto (entrenamiento lento) |
| SVM | C, gamma (kernel RBF) | Cuadrícula en escala logarítmica, 25-50 pruebas | Bajo (2 parámetros) |
| Lasso/Ridge | alpha | Búsqueda 1D en escala logarítmica, 20 pruebas | Muy bajo |
| XGBoost | learning_rate, max_depth, subsample, colsample | Bayesiana, 100-200 pruebas + parada temprana | Medio |

**Ante la duda:** búsqueda aleatoria con el doble del número de hiperparámetros en pruebas (p. ej., 6 hiperparámetros = 12+ pruebas como mínimo). Te sorprenderá la frecuencia con la que la búsqueda aleatoria con 50 pruebas supera a una búsqueda en cuadrícula cuidadosamente diseñada.

```figure
k-fold-cv
```

## Constrúyelo

### Paso 1: Búsqueda en cuadrícula desde cero

El código en `code/tuning.py` implementa la búsqueda en cuadrícula, la búsqueda aleatoria y un optimizador bayesiano simple desde cero.

```python
def grid_search(model_fn, param_grid, X_train, y_train, X_val, y_val):
    keys = list(param_grid.keys())
    values = list(param_grid.values())
    best_score = -float("inf")
    best_params = None
    n_evals = 0

    for combo in itertools.product(*values):
        params = dict(zip(keys, combo))
        model = model_fn(**params)
        model.fit(X_train, y_train)
        score = evaluate(model, X_val, y_val)
        n_evals += 1

        if score > best_score:
            best_score = score
            best_params = params

    return best_params, best_score, n_evals
```

### Paso 2: Búsqueda aleatoria desde cero

```python
def random_search(model_fn, param_distributions, X_train, y_train,
                  X_val, y_val, n_iter=50, seed=42):
    rng = np.random.RandomState(seed)
    best_score = -float("inf")
    best_params = None

    for _ in range(n_iter):
        params = {k: sample(v, rng) for k, v in param_distributions.items()}
        model = model_fn(**params)
        model.fit(X_train, y_train)
        score = evaluate(model, X_val, y_val)

        if score > best_score:
            best_score = score
            best_params = params

    return best_params, best_score, n_iter
```

### Paso 3: Optimización bayesiana (simplificada)

La idea central: ajustar un proceso gaussiano a los pares (hiperparámetro, puntuación) observados y luego usar una función de adquisición para decidir dónde mirar a continuación.

```python
class SimpleBayesianOptimizer:
    def __init__(self, search_space, n_initial=5):
        self.search_space = search_space
        self.n_initial = n_initial
        self.X_observed = []
        self.y_observed = []

    def _kernel(self, x1, x2, length_scale=1.0):
        dists = np.sum((x1[:, None, :] - x2[None, :, :]) ** 2, axis=2)
        return np.exp(-0.5 * dists / length_scale ** 2)

    def _fit_gp(self, X_new):
        X_obs = np.array(self.X_observed)
        y_obs = np.array(self.y_observed)
        y_mean = y_obs.mean()
        y_centered = y_obs - y_mean

        K = self._kernel(X_obs, X_obs) + 1e-4 * np.eye(len(X_obs))
        K_star = self._kernel(X_new, X_obs)

        L = np.linalg.cholesky(K)
        alpha = np.linalg.solve(L.T, np.linalg.solve(L, y_centered))
        mu = K_star @ alpha + y_mean

        v = np.linalg.solve(L, K_star.T)
        var = 1.0 - np.sum(v ** 2, axis=0)
        var = np.maximum(var, 1e-6)

        return mu, var

    def _expected_improvement(self, mu, var, best_y):
        sigma = np.sqrt(var)
        z = (mu - best_y) / (sigma + 1e-10)
        ei = sigma * (z * norm_cdf(z) + norm_pdf(z))
        return ei

    def suggest(self):
        if len(self.X_observed) < self.n_initial:
            return sample_random(self.search_space)

        candidates = [sample_random(self.search_space) for _ in range(500)]
        X_cand = np.array([to_vector(c) for c in candidates])
        mu, var = self._fit_gp(X_cand)
        ei = self._expected_improvement(mu, var, max(self.y_observed))
        return candidates[np.argmax(ei)]

    def observe(self, params, score):
        self.X_observed.append(to_vector(params))
        self.y_observed.append(score)
```

El modelo sustituto de proceso gaussiano (GP) da dos cosas en cada punto candidato: una puntuación predicha (mu) y una incertidumbre (var). La mejora esperada (EI) equilibra ambas: favorece los puntos donde el modelo predice puntuaciones altas O donde la incertidumbre es alta. Al principio, la mayoría de los puntos tienen alta incertidumbre, así que el optimizador explora. Después, se concentra en la región más prometedora.

### Paso 4: Comparar todos los métodos

Ejecuta los tres métodos sobre el mismo objetivo sintético y compáralos. Esta comparación usa un envoltorio simplificado que llama a cada optimizador con una función objetivo directa (sin entrenamiento de modelo), por lo que la API difiere de las implementaciones basadas en modelos de arriba:

```python
def synthetic_objective(params):
    lr = params["learning_rate"]
    depth = params["max_depth"]
    return -(np.log10(lr) + 2) ** 2 - (depth - 4) ** 2 + 10

param_grid = {
    "learning_rate": [0.001, 0.01, 0.1, 1.0],
    "max_depth": [2, 3, 4, 5, 6, 7, 8],
}

grid_best = None
grid_score = -float("inf")
grid_history = []
for combo in itertools.product(*param_grid.values()):
    params = dict(zip(param_grid.keys(), combo))
    score = synthetic_objective(params)
    grid_history.append((params, score))
    if score > grid_score:
        grid_score = score
        grid_best = params

param_dist = {
    "learning_rate": ("log_float", 0.001, 1.0),
    "max_depth": ("int", 2, 8),
}

rand_best = None
rand_score = -float("inf")
rand_history = []
rng = np.random.RandomState(42)
for _ in range(28):
    params = {k: sample(v, rng) for k, v in param_dist.items()}
    score = synthetic_objective(params)
    rand_history.append((params, score))
    if score > rand_score:
        rand_score = score
        rand_best = params

optimizer = SimpleBayesianOptimizer(param_dist, n_initial=5)
bayes_history = []
for _ in range(28):
    params = optimizer.suggest()
    score = synthetic_objective(params)
    optimizer.observe(params, score)
    bayes_history.append((params, score))
bayes_score = max(s for _, s in bayes_history)

print(f"{'Method':<20} {'Best Score':>12} {'Evaluations':>12}")
print("-" * 50)
print(f"{'Grid Search':<20} {grid_score:>12.4f} {len(grid_history):>12}")
print(f"{'Random Search':<20} {rand_score:>12.4f} {len(rand_history):>12}")
print(f"{'Bayesian Opt':<20} {bayes_score:>12.4f} {len(bayes_history):>12}")
```

Con el mismo presupuesto, la optimización bayesiana normalmente encuentra la mejor puntuación más rápido porque no desperdicia evaluaciones en regiones claramente malas. La búsqueda aleatoria cubre más terreno que la búsqueda en cuadrícula. La búsqueda en cuadrícula solo gana cuando tienes muy pocos hiperparámetros y puedes permitirte ser exhaustivo.

## Úsalo

### Optuna en la práctica

Optuna es la biblioteca recomendada para el ajuste serio de hiperparámetros. Soporta la poda, la búsqueda distribuida y la visualización sin configuración adicional.

```python
import optuna

def objective(trial):
    lr = trial.suggest_float("learning_rate", 1e-4, 1e-1, log=True)
    n_est = trial.suggest_int("n_estimators", 50, 500)
    max_depth = trial.suggest_int("max_depth", 2, 10)

    model = GradientBoostingRegressor(
        learning_rate=lr,
        n_estimators=n_est,
        max_depth=max_depth,
    )
    model.fit(X_train, y_train)
    return mean_squared_error(y_val, model.predict(X_val))

study = optuna.create_study(direction="minimize")
study.optimize(objective, n_trials=100)

print(f"Best params: {study.best_params}")
print(f"Best MSE: {study.best_value:.4f}")
```

Características clave de Optuna:
- `suggest_float(..., log=True)` para los parámetros que conviene buscar en escala logarítmica (tasa de aprendizaje, regularización)
- `suggest_int` para parámetros enteros
- `suggest_categorical` para opciones discretas
- MedianPruner integrado para la parada temprana de las pruebas malas
- `study.trials_dataframe()` para análisis

### Optuna con poda

La poda detiene a tiempo las pruebas poco prometedoras, ahorrando una enorme cantidad de cómputo. Aquí está el patrón:

```python
import optuna
from sklearn.model_selection import cross_val_score

def objective(trial):
    params = {
        "learning_rate": trial.suggest_float("lr", 1e-4, 0.5, log=True),
        "max_depth": trial.suggest_int("max_depth", 2, 10),
        "n_estimators": trial.suggest_int("n_estimators", 50, 500),
        "subsample": trial.suggest_float("subsample", 0.5, 1.0),
    }

    model = GradientBoostingRegressor(**params)
    scores = cross_val_score(model, X_train, y_train, cv=3,
                             scoring="neg_mean_squared_error")
    mean_score = -scores.mean()

    trial.report(mean_score, step=0)
    if trial.should_prune():
        raise optuna.TrialPruned()

    return mean_score

pruner = optuna.pruners.MedianPruner(n_startup_trials=10, n_warmup_steps=5)
study = optuna.create_study(direction="minimize", pruner=pruner)
study.optimize(objective, n_trials=200)
```

El `MedianPruner` detiene una prueba si su valor intermedio es peor que la mediana de todas las pruebas completadas en el mismo paso. La poda requiere llamar a `trial.report()` para informar las métricas intermedias y a `trial.should_prune()` para comprobar si la prueba debe detenerse. El `n_startup_trials=10` garantiza que al menos 10 pruebas se completen por completo antes de que la poda entre en acción. Esto normalmente ahorra entre el 40 y el 60% del cómputo total.

### Ajustadores integrados de sklearn

Para experimentos rápidos, sklearn ofrece `GridSearchCV`, `RandomizedSearchCV` y `HalvingRandomSearchCV`:

```python
from sklearn.model_selection import RandomizedSearchCV
from scipy.stats import loguniform, randint

param_dist = {
    "learning_rate": loguniform(1e-4, 0.5),
    "max_depth": randint(2, 10),
    "n_estimators": randint(50, 500),
}

search = RandomizedSearchCV(
    GradientBoostingRegressor(),
    param_dist,
    n_iter=100,
    cv=5,
    scoring="neg_mean_squared_error",
    random_state=42,
    n_jobs=-1,
)
search.fit(X_train, y_train)
print(f"Best params: {search.best_params_}")
print(f"Best CV MSE: {-search.best_score_:.4f}")
```

Usa `loguniform` de scipy para la tasa de aprendizaje y la regularización. Usa `randint` para los hiperparámetros enteros. El flag `n_jobs=-1` paraleliza el trabajo entre todos los núcleos de CPU.

### Errores comunes en el ajuste de hiperparámetros

**Fuga de datos a través del preprocesamiento.** Si ajustas un escalador sobre el conjunto de datos completo antes de la validación cruzada, la información del fold de validación se filtra al entrenamiento. Pon siempre el preprocesamiento dentro de un `Pipeline` para que se ajuste solo con el fold de entrenamiento.

**Sobreajuste al conjunto de validación.** Ejecutar miles de pruebas equivale efectivamente a entrenar sobre el conjunto de validación. Usa la validación cruzada anidada para las estimaciones finales de rendimiento, o reserva un conjunto de prueba separado que no toques durante el ajuste.

**Buscar en un rango demasiado estrecho.** Si tu mejor valor está en el límite de tu espacio de búsqueda, no has buscado lo bastante amplio. El valor óptimo podría estar fuera de tu rango. Comprueba siempre si los mejores parámetros se encuentran en los bordes.

**Ignorar los efectos de interacción.** La tasa de aprendizaje y el número de estimadores interactúan fuertemente en boosting. Una tasa de aprendizaje baja necesita más estimadores. Ajustarlos por separado da peores resultados que ajustarlos juntos.

**No usar la parada temprana en los modelos iterativos.** Para gradient boosting y redes neuronales, fija n_estimators o las épocas en un valor alto y usa la parada temprana. Esto es estrictamente mejor que ajustar el número de iteraciones como hiperparámetro.

## Ejercicios

1. Ejecuta la búsqueda en cuadrícula y la búsqueda aleatoria con el mismo presupuesto total (p. ej., 50 evaluaciones). Compara las mejores puntuaciones encontradas. Ejecuta el experimento 10 veces con semillas diferentes. ¿Con qué frecuencia gana la búsqueda aleatoria?

2. Implementa Hyperband desde cero. Comienza con 81 configuraciones, cada una entrenada durante 1 época. Conserva el 1/3 superior en cada ronda y triplica su presupuesto. Compara el cómputo total (suma de todas las épocas de todas las configuraciones) con ejecutar las 81 configuraciones con el presupuesto completo.

3. Añade un planificador de tasa de aprendizaje (recocido coseno) a la implementación de gradient boosting de la Lección 11. ¿Ayuda en comparación con una tasa de aprendizaje fija?

4. Usa Optuna para ajustar un RandomForestClassifier en un conjunto de datos real (p. ej., el conjunto de datos de cáncer de mama de sklearn). Usa `optuna.visualization.plot_param_importances(study)` para ver qué hiperparámetros importan más. ¿Coincide con el ranking de importancia de esta lección?

5. Implementa una función de adquisición simple (mejora esperada) y demuestra la exploración frente a la explotación. Grafica la media y la incertidumbre del modelo sustituto y muestra dónde elige EI evaluar a continuación.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Hiperparámetro | "Una configuración que eliges" | Un valor fijado antes del entrenamiento que controla el proceso de aprendizaje; no se aprende de los datos |
| Búsqueda en cuadrícula | "Probar todas las combinaciones" | Búsqueda exhaustiva sobre una cuadrícula de parámetros especificada. Costo exponencial. |
| Búsqueda aleatoria | "Solo muestrear al azar" | Muestrea hiperparámetros a partir de distribuciones. Cubre las dimensiones importantes mejor que la búsqueda en cuadrícula. |
| Optimización bayesiana | "Búsqueda inteligente" | Usa un modelo sustituto del objetivo para decidir dónde evaluar a continuación, equilibrando exploración y explotación |
| Modelo sustituto | "Una aproximación barata" | Un modelo (normalmente un proceso gaussiano) que aproxima la función objetivo costosa a partir de las evaluaciones observadas |
| Función de adquisición | "Dónde mirar a continuación" | Puntúa los puntos candidatos equilibrando la mejora esperada con la incertidumbre. EI y UCB son opciones comunes. |
| Parada temprana | "Deja de perder tiempo" | Terminar el entrenamiento antes de tiempo cuando el rendimiento en validación deja de mejorar |
| Hyperband | "Cuadro de torneo para las configuraciones" | Asignación adaptativa de recursos: comienza con muchas configuraciones y presupuestos pequeños, conserva las mejores y aumenta sus presupuestos |
| Planificador de la tasa de aprendizaje | "Cambiar la lr durante el entrenamiento" | Una función que ajusta la tasa de aprendizaje a lo largo del entrenamiento para lograr una mejor convergencia |

## Lecturas adicionales

- [Bergstra & Bengio: Random Search for Hyper-Parameter Optimization (2012)](https://jmlr.org/papers/v13/bergstra12a.html) -- el artículo que demostró que la búsqueda aleatoria supera a la búsqueda en cuadrícula
- [Snoek et al., Practical Bayesian Optimization of Machine Learning Algorithms (2012)](https://arxiv.org/abs/1206.2944) -- optimización bayesiana para ML
- [Li et al., Hyperband: A Novel Bandit-Based Approach (2018)](https://jmlr.org/papers/v18/16-558.html) -- el artículo de Hyperband
- [Optuna: A Next-generation Hyperparameter Optimization Framework](https://arxiv.org/abs/1907.10902) -- el artículo de Optuna
- [Probst et al., Tunability: Importance of Hyperparameters (2019)](https://jmlr.org/papers/v20/18-444.html) -- qué hiperparámetros importan