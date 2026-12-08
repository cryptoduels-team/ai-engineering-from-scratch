# Fundamentos de series temporales

> El rendimiento pasado sí predice resultados futuros -- si primero compruebas la estacionariedad.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 2, Lecciones 01-09
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Descomponer una serie temporal en componentes de tendencia, estacionalidad y residuo, y comprobar la estacionariedad
- Implementar características de desfase (lag features) y estadísticas móviles para convertir una serie temporal en un problema de aprendizaje supervisado
- Construir un marco de validación walk-forward que impida que datos futuros se filtren en el entrenamiento
- Explicar por qué las divisiones aleatorias de entrenamiento/prueba son inválidas para series temporales y demostrar la brecha de rendimiento frente a divisiones temporales adecuadas

## El problema

Tienes datos ordenados en el tiempo. Ventas diarias, temperatura por horas, uso de CPU por minuto, precios de acciones semanales. Quieres predecir el siguiente valor, la próxima semana, el próximo trimestre.

Recurres a tu kit estándar de ML: división aleatoria de entrenamiento/prueba, validación cruzada, matriz de características entra, predicción sale. Cada paso está mal.

Las series temporales rompen los supuestos en los que se apoya el ML estándar. Las muestras no son independientes -- la temperatura de hoy depende de la de ayer. Las divisiones aleatorias filtran información del futuro al pasado. Las características que lucen muy bien en backtest fallan en producción porque se apoyan en patrones que cambian con el tiempo.

Un modelo que alcanza un 95 % de precisión con validación cruzada aleatoria puede alcanzar solo un 55 % con una evaluación temporal adecuada. La diferencia no es un detalle técnico. Es la diferencia entre un modelo que funciona sobre el papel y uno que funciona en producción.

Esta lección cubre los fundamentos: qué hace diferentes a los datos temporales, cómo evaluar modelos con honestidad y cómo convertir una serie temporal en características que los modelos de ML estándar puedan consumir.

## El concepto

### Qué hace diferentes a las series temporales

El ML estándar asume i.i.d. -- independiente e idénticamente distribuido. Cada muestra se extrae de la misma distribución, de forma independiente de las demás muestras. Las series temporales violan ambos supuestos:

- **No independientes.** El precio de las acciones de hoy depende del de ayer. Las ventas de esta semana se correlacionan con las de la semana pasada.
- **No idénticamente distribuidas.** La distribución cambia con el tiempo. Las ventas de diciembre se ven distintas de las de marzo.

Estas violaciones no son menores. Cambian cómo construyes características, cómo evalúas modelos y qué algoritmos funcionan.

```mermaid
flowchart LR
    subgraph IID["Standard ML (i.i.d.)"]
        direction TB
        S1[Sample 1] ~~~ S2[Sample 2]
        S2 ~~~ S3[Sample 3]
    end
    subgraph TS["Time Series (not i.i.d.)"]
        direction LR
        T1[t=1] --> T2[t=2]
        T2 --> T3[t=3]
        T3 --> T4[t=4]
    end

    style S1 fill:#dfd
    style S2 fill:#dfd
    style S3 fill:#dfd
    style T1 fill:#ffd
    style T2 fill:#ffd
    style T3 fill:#ffd
    style T4 fill:#ffd
```

En el ML estándar, las muestras son intercambiables. Barajarlas no cambia nada. En las series temporales, el orden lo es todo. Barajar destruye la señal.

### Componentes de una serie temporal

Toda serie temporal es una combinación de:

```mermaid
flowchart TD
    A[Observed Time Series] --> B[Trend]
    A --> C[Seasonality]
    A --> D[Residual/Noise]

    B --> E[Long-term direction: up, down, flat]
    C --> F[Repeating patterns: daily, weekly, yearly]
    D --> G[Random variation after removing trend and seasonality]
```

- **Tendencia**: La dirección a largo plazo. Ingresos creciendo un 10 % al año. Temperatura global en aumento.
- **Estacionalidad**: Patrones que se repiten a intervalos fijos. Las ventas minoristas se disparan en diciembre. El uso de aire acondicionado alcanza su pico en julio.
- **Residuo**: Lo que queda tras eliminar la tendencia y la estacionalidad. Si el residuo parece ruido blanco, la descomposición capturó la señal.

### Estacionariedad

Una serie temporal es estacionaria si sus propiedades estadísticas (media, varianza, autocorrelación) no cambian con el tiempo. La mayoría de los métodos de pronóstico asumen estacionariedad.

**Por qué importa:** Una serie no estacionaria tiene una media que deriva. Un modelo entrenado con datos de enero ha aprendido una media distinta de la que mostrará febrero. Estará sistemáticamente equivocado.

**Cómo comprobarlo:** Calcula la media móvil y la desviación estándar móvil en ventanas. Si derivan, la serie es no estacionaria.

**Cómo solucionarlo:** Diferenciación. En lugar de modelar los valores en bruto, modela el cambio entre valores consecutivos:

```math
\text{diff}[t] = \text{value}[t] - \text{value}[t-1]
```

Si una ronda de diferenciación no hace estacionaria la serie, aplícala de nuevo (diferenciación de segundo orden). La mayoría de las series del mundo real necesitan como máximo dos rondas.

**Ejemplo:**

Serie original: [100, 102, 106, 112, 120]
Primera diferencia:  [2, 4, 6, 8] (todavía con tendencia ascendente)
Segunda diferencia:  [2, 2, 2] (constante -- estacionaria)

La serie original tenía una tendencia cuadrática. La primera diferenciación la convirtió en una tendencia lineal. La segunda diferenciación la dejó plana. En la práctica, rara vez necesitas más de dos rondas.

**Prueba formal:** La prueba de Dickey-Fuller aumentada (ADF) es la prueba estadística estándar de estacionariedad. La hipótesis nula es "la serie no es estacionaria". Un valor p por debajo de 0.05 significa que puedes rechazar la hipótesis nula y concluir estacionariedad. No implementamos ADF desde cero (requiere tablas de distribuciones asintóticas), pero el enfoque de estadísticas móviles de nuestro código ofrece una comprobación visual práctica.

### Autocorrelación

La autocorrelación mide cuánto se correlaciona un valor en el tiempo $t$ con el valor en el tiempo $t-k$ ($k$ pasos en el pasado). La función de autocorrelación (ACF) representa esta correlación para cada desfase $k$.

**Lo que te dice la ACF:**
- Cuánto recuerda la serie hacia atrás. Si la ACF cae a cero después del desfase 5, los valores de hace más de 5 pasos son irrelevantes.
- Si existe estacionalidad. Si la ACF tiene un pico en el desfase 12 (datos mensuales), hay estacionalidad anual.
- Cuántas características de desfase crear. Usa desfases hasta donde la ACF se vuelve despreciable.

**PACF (función de autocorrelación parcial)** elimina las correlaciones indirectas. Si hoy se correlaciona con hace 3 días solo porque ambos se correlacionan con ayer, la PACF en el desfase 3 será cero mientras que la ACF en el desfase 3 no lo será.

### Características de desfase: convertir series temporales en aprendizaje supervisado

Los modelos de ML estándar necesitan una matriz de características X y un objetivo y. Las series temporales te dan una sola columna de valores. El puente son las características de desfase.

Toma la serie [10, 12, 14, 13, 15] y crea características de lag-1 y lag-2:

| lag_2 | lag_1 | target |
|-------|-------|--------|
| 10    | 12    | 14     |
| 12    | 14    | 13     |
| 14    | 13    | 15     |

Ahora tienes un problema de regresión estándar. Cualquier modelo de ML (regresión lineal, bosque aleatorio, gradient boosting) puede predecir el objetivo a partir de los desfases.

Características adicionales que puedes construir:
- **Estadísticas móviles:** media, desviación estándar, mínimo y máximo sobre los últimos k valores
- **Características de calendario:** día de la semana, mes, is_holiday, is_weekend
- **Valores diferenciados:** cambio respecto al paso anterior
- **Estadísticas acumulativas (expanding):** media acumulada, suma acumulada
- **Características de razón:** valor actual / media móvil (cuánto se aleja del promedio reciente)
- **Características de interacción:** lag_1 * day_of_week (efectos del día de la semana sobre el impulso)

**¿Cuántos desfases?** Usa la función de autocorrelación. Si la ACF es significativa hasta el desfase 10, usa al menos 10 desfases. Si hay estacionalidad semanal, incluye el desfase 7 (y posiblemente el 14). Más desfases dan al modelo más historial, pero también más características que ajustar, lo que aumenta el riesgo de sobreajuste.

**La trampa de la alineación del objetivo.** Al crear características de desfase, el objetivo debe ser el valor en el tiempo $t$, y todas las características deben usar valores del tiempo $t-1$ o anteriores. Si por accidente incluyes el valor en el tiempo $t$ como característica, tienes un predictor perfecto -- y un modelo completamente inútil. Este es el error más común en la ingeniería de características para series temporales.

### Validación walk-forward

Este es el concepto más importante de esta lección. La validación cruzada estándar de k-fold asigna aleatoriamente las muestras a entrenamiento y prueba. Para series temporales, esto filtra información del futuro.

```mermaid
flowchart TD
    subgraph WRONG["Random Split (WRONG)"]
        direction LR
        W1[Jan] --> W2[Mar]
        W2 --> W3[Feb]
        W3 --> W4[May]
        W4 --> W5[Apr]
        style W1 fill:#fdd
        style W3 fill:#fdd
        style W5 fill:#fdd
        style W2 fill:#dfd
        style W4 fill:#dfd
    end

    subgraph RIGHT["Walk-Forward (CORRECT)"]
        direction LR
        R1["Train: Jan-Mar"] --> R2["Test: Apr"]
        R3["Train: Jan-Apr"] --> R4["Test: May"]
        R5["Train: Jan-May"] --> R6["Test: Jun"]
        style R1 fill:#dfd
        style R2 fill:#fdd
        style R3 fill:#dfd
        style R4 fill:#fdd
        style R5 fill:#dfd
        style R6 fill:#fdd
    end
```

Validación walk-forward:
1. Entrena con datos hasta el tiempo $t$
2. Predice en el tiempo $t+1$ (o de $t+1$ a $t+k$ para varios pasos)
3. Desliza la ventana hacia adelante
4. Repite

Cada pliegue de prueba contiene solo datos posteriores a todos los datos de entrenamiento. Sin fuga de futuro. Esto te da una estimación honesta de cómo funcionará el modelo una vez desplegado.

La **ventana expansiva** usa todos los datos históricos para entrenar (la ventana crece). La **ventana deslizante** usa una ventana de entrenamiento de tamaño fijo (la ventana se desliza). Usa la expansiva cuando creas que los datos antiguos siguen siendo relevantes. Usa la deslizante cuando el mundo cambia y los datos antiguos perjudican.

### Intuición de ARIMA

ARIMA es el modelo clásico de series temporales. Tiene tres componentes:

- **AR (autorregresivo):** Predice a partir de valores pasados. AR(p) usa los últimos $p$ valores.
- **I (integrado):** Diferenciación para lograr estacionariedad. I(d) aplica $d$ rondas de diferenciación.
- **MA (media móvil):** Predice a partir de errores de pronóstico pasados. MA(q) usa los últimos $q$ errores.

ARIMA(p, d, q) combina los tres. Eliges $p$, $d$, $q$ basándote en el análisis de ACF/PACF o en una búsqueda automatizada (auto-ARIMA).

No implementaremos ARIMA desde cero -- requiere optimización numérica que está fuera del alcance de esta lección. La idea clave es entender qué hace cada componente para poder interpretar los resultados de ARIMA y saber cuándo usarlo.

### Cuándo usar qué

| Enfoque | Mejor para | Maneja estacionalidad | Maneja características externas |
|----------|---------|-------------------|------------------------|
| Características de desfase + ML | Datos tabulares con muchas características externas | Con características de calendario | Sí |
| ARIMA | Serie univariada única, corto plazo | Variante SARIMA | No (ARIMAX de forma limitada) |
| Suavizado exponencial | Tendencia simple + estacionalidad | Sí (Holt-Winters) | No |
| Prophet | Pronóstico de negocio, días festivos | Sí (términos de Fourier) | Limitado |
| Redes neuronales (LSTM, Transformer) | Secuencias largas, muchas series | Aprendidas | Sí |

Para la mayoría de los problemas prácticos, las características de desfase + gradient boosting son el punto de partida más sólido. Maneja características externas de forma natural, no requiere estacionariedad y es fácil de depurar.

### Horizontes de pronóstico y estrategias

El pronóstico de un paso predice un paso de tiempo por adelantado. El pronóstico de varios pasos predice múltiples pasos. Hay tres estrategias:

**Recursivo (iterado):** Predice un paso por adelantado y usa la predicción como entrada para el siguiente paso. Sencillo, pero los errores se acumulan -- cada predicción usa la predicción anterior, de modo que los fallos se agravan.

**Directo:** Entrena un modelo separado para cada horizonte. El Modelo-1 predice $t+1$, el Modelo-5 predice $t+5$. No hay acumulación de errores, pero cada modelo tiene menos muestras de entrenamiento y no comparten información.

**Multi-salida:** Entrena un solo modelo que produce todos los horizontes simultáneamente. Comparte información entre horizontes, pero requiere un modelo que admita múltiples salidas (o una función de pérdida personalizada).

Para la mayoría de los problemas prácticos, empieza con el recursivo para horizontes cortos (1-5 pasos) y con el directo para horizontes más largos.

### Errores comunes en series temporales

| Error | Por qué ocurre | Cómo corregirlo |
|---------|---------------|-----------|
| División aleatoria de entrenamiento/prueba | Hábito del ML estándar | Usa validación walk-forward o división temporal |
| Usar características futuras | Característica en el tiempo $t$ incluida por error | Audita cada característica para comprobar la alineación temporal |
| Sobreajuste a la estacionalidad | El modelo memoriza patrones de calendario | Reserva un ciclo estacional completo en el conjunto de prueba |
| Ignorar cambios de escala | Los ingresos se duplican pero los patrones se mantienen | Modela el cambio porcentual en lugar del absoluto |
| Demasiadas características de desfase | "Más historial es mejor" | Usa la ACF para determinar los desfases relevantes |
| No diferenciar | "El modelo ya lo resolverá" | Los modelos de árbol manejan tendencias; los modelos lineales necesitan estacionariedad |

```figure
f3-series-decompose
```

## Constrúyelo

El código en `code/time_series.py` implementa los bloques de construcción fundamentales desde cero.

### Creador de características de desfase

```python
def make_lag_features(series, n_lags):
    n = len(series)
    X = np.full((n, n_lags), np.nan)
    for lag in range(1, n_lags + 1):
        X[lag:, lag - 1] = series[:-lag]
    valid = ~np.isnan(X).any(axis=1)
    return X[valid], series[valid]
```

Esto convierte una serie 1D en una matriz de características donde cada fila tiene los últimos `n_lags` valores como características, y el valor actual como objetivo.

### Validación cruzada walk-forward

```python
def walk_forward_split(n_samples, n_splits=5, min_train=50):
    assert min_train < n_samples, "min_train must be less than n_samples"
    step = max(1, (n_samples - min_train) // n_splits)
    for i in range(n_splits):
        train_end = min_train + i * step
        test_end = min(train_end + step, n_samples)
        if train_end >= n_samples:
            break
        yield slice(0, train_end), slice(train_end, test_end)
```

Cada división garantiza que los datos de entrenamiento vayan estrictamente antes que los datos de prueba. La ventana de entrenamiento se expande con cada pliegue.

### Modelo autorregresivo simple

Un modelo AR puro es simplemente regresión lineal sobre características de desfase:

```python
class SimpleAR:
    def __init__(self, n_lags=5):
        self.n_lags = n_lags
        self.weights = None
        self.bias = None

    def fit(self, series):
        X, y = make_lag_features(series, self.n_lags)
        # Solve via normal equations
        X_b = np.column_stack([np.ones(len(X)), X])
        theta = np.linalg.lstsq(X_b, y, rcond=None)[0]
        self.bias = theta[0]
        self.weights = theta[1:]
        return self
```

Esto es conceptualmente idéntico a la regresión lineal de la Lección 02, pero aplicado a versiones desfasadas en el tiempo de la misma variable.

### Comprobación de estacionariedad

El código calcula estadísticas móviles para evaluar la estacionariedad visual y numéricamente:

```python
def check_stationarity(series, window=50):
    rolling_mean = np.array([
        series[max(0, i - window):i].mean()
        for i in range(1, len(series) + 1)
    ])
    rolling_std = np.array([
        series[max(0, i - window):i].std()
        for i in range(1, len(series) + 1)
    ])
    return rolling_mean, rolling_std
```

Si la media móvil deriva o la desviación estándar móvil cambia, la serie es no estacionaria. Aplica diferenciación y vuelve a comprobar.

El código también comprueba la estacionariedad comparando la primera mitad y la segunda mitad de la serie. Si las medias difieren en más de media desviación estándar o el cociente de varianzas supera 2x, la serie se marca como no estacionaria.

### Autocorrelación

```python
def autocorrelation(series, max_lag=20):
    n = len(series)
    mean = series.mean()
    var = series.var()
    acf = np.zeros(max_lag + 1)
    for k in range(max_lag + 1):
        cov = np.mean((series[:n-k] - mean) * (series[k:] - mean))
        acf[k] = cov / var if var > 0 else 0
    return acf
```

## Úsalo

Con sklearn, usas las características de desfase directamente con cualquier regresor:

```python
from sklearn.linear_model import Ridge
from sklearn.ensemble import GradientBoostingRegressor

X, y = make_lag_features(series, n_lags=10)

for train_idx, test_idx in walk_forward_split(len(X)):
    model = Ridge(alpha=1.0)
    model.fit(X[train_idx], y[train_idx])
    predictions = model.predict(X[test_idx])
```

Para ARIMA, usa statsmodels:

```python
from statsmodels.tsa.arima.model import ARIMA

model = ARIMA(train_series, order=(5, 1, 2))
fitted = model.fit()
forecast = fitted.forecast(steps=30)
```

El código en `time_series.py` demuestra ambos enfoques y los compara usando validación walk-forward.

### TimeSeriesSplit de sklearn

sklearn proporciona `TimeSeriesSplit`, que implementa la validación walk-forward:

```python
from sklearn.model_selection import TimeSeriesSplit

tscv = TimeSeriesSplit(n_splits=5)
for train_index, test_index in tscv.split(X):
    X_train, X_test = X[train_index], X[test_index]
    y_train, y_test = y[train_index], y[test_index]
    model.fit(X_train, y_train)
    score = model.score(X_test, y_test)
```

Esto es equivalente a nuestro `walk_forward_split` implementado desde cero, pero integrado en el marco de validación cruzada de sklearn. Puedes usarlo con `cross_val_score`:

```python
from sklearn.model_selection import cross_val_score

scores = cross_val_score(model, X, y, cv=TimeSeriesSplit(n_splits=5))
print(f"Mean score: {scores.mean():.4f} +/- {scores.std():.4f}")
```

### Métricas de evaluación

El pronóstico de series temporales usa métricas de regresión, pero con un contexto consciente del tiempo:

- **MAE (error absoluto medio):** Promedio de $\lvert y_{\text{true}} - y_{\text{pred}} \rvert$. Fácil de interpretar en las unidades originales. "En promedio, las predicciones se desvían 3.2 grados."
- **RMSE (raíz del error cuadrático medio):** Raíz cuadrada del error cuadrático medio. Penaliza los errores grandes más que el MAE. Úsalo cuando los errores grandes son peores que muchos errores pequeños.
- **MAPE (error porcentual absoluto medio):** Promedio de |error / true_value| * 100. Independiente de la escala, útil para comparar entre series distintas. Pero no está definido cuando los valores reales son cero.
- **Comparación con la línea base naive:** Compara siempre contra líneas base simples. La línea base naive estacional predice el valor de un período atrás (ayer, la semana pasada). Si tu modelo no puede superar al naive, algo está mal.

### Características móviles

El código demuestra cómo añadir estadísticas móviles (media, desviación estándar, mínimo y máximo sobre ventanas de 7 y 14 días) a las características de desfase. Estas dan al modelo información sobre tendencias recientes y volatilidad que las características de desfase por sí solas no capturan.

Por ejemplo, si la media móvil está subiendo, sugiere una tendencia ascendente. Si la desviación estándar móvil está aumentando, sugiere una volatilidad creciente. Estos son los tipos de patrones de los que los modelos basados en árboles pueden aprender, pero los modelos lineales no.

## Publícalo

Esta lección produce:
- `outputs/prompt-time-series-advisor.md` -- un prompt para plantear problemas de series temporales
- `code/time_series.py` -- características de desfase, validación walk-forward, modelo AR, comprobaciones de estacionariedad

### Líneas base que debes superar

Antes de construir cualquier modelo, establece líneas base:

1. **Último valor (persistencia).** Predice que mañana será igual que hoy. Para muchas series, esto es sorprendentemente difícil de superar.
2. **Naive estacional.** Predice que hoy será igual que el mismo día de la semana pasada (o del año pasado). Si tu modelo no puede superar esto, no ha aprendido ningún patrón útil más allá de la estacionalidad.
3. **Media móvil.** Predice el promedio de los últimos k valores. Suaviza el ruido pero no puede capturar cambios repentinos.

Si tu sofisticado modelo de ML pierde contra la línea base naive estacional, tienes un bug. Lo más común: fuga de futuro en las características, un método de evaluación incorrecto, o que la serie sea verdaderamente aleatoria e impredecible.

### Consejos prácticos

1. **Empieza con gráficos.** Antes de cualquier modelado, grafica la serie en bruto. Busca tendencias, estacionalidad, valores atípicos, rupturas estructurales (cambios repentinos de comportamiento). Una inspección visual de 30 segundos a menudo te dice más que una hora de análisis automatizado.

2. **Diferencia primero, modela después.** Si la serie tiene una tendencia clara, diferénciala antes de crear características de desfase. Los modelos basados en árboles pueden manejar tendencias, pero los modelos lineales sin un término de tendencia explícito no pueden. Detente una vez que la serie sea estacionaria: cada ronda adicional de diferenciación añade ruido y descarta información sobre el nivel.

3. **Reserva al menos un ciclo estacional completo.** Si tienes estacionalidad semanal, tu conjunto de prueba necesita al menos una semana completa. Si es mensual, al menos un mes completo. De lo contrario, no puedes evaluar si el modelo capturó el patrón estacional.

4. **Monitorea en producción.** Los modelos de series temporales se degradan con el tiempo a medida que el mundo cambia. Sigue los errores de predicción de forma continua. Cuando los errores empiecen a aumentar, reentrena el modelo con datos recientes.

5. **Cuidado con los cambios de régimen.** Un modelo entrenado con datos prepandemia no predecirá el comportamiento pospandemia. Incluye indicadores de cambios de régimen conocidos como características, o usa una ventana deslizante que olvide los datos antiguos.

6. **Transforma con logaritmo las series sesgadas.** Los ingresos, los precios y los recuentos suelen estar sesgados a la derecha. Tomar el logaritmo estabiliza la varianza y convierte los patrones multiplicativos en aditivos, cosa que los modelos lineales pueden manejar. Pronostica en el espacio logarítmico y luego aplica la exponencial para volver a las unidades originales.

## Ejercicios

1. **Experimento de estacionariedad.** Genera una serie con una tendencia lineal. Comprueba la estacionariedad con estadísticas móviles. Aplica la primera diferenciación. Comprueba de nuevo. ¿Cuántas rondas de diferenciación hacen falta para una tendencia cuadrática?

2. **Selección de desfases.** Calcula la ACF sobre una serie estacional (period=7). ¿Qué desfases tienen la autocorrelación más alta? Crea características de desfase usando solo esos desfases (no desfases consecutivos). ¿Mejora la precisión en comparación con usar los desfases 1 a 7?

3. **Walk-forward frente a división aleatoria.** Entrena una regresión Ridge sobre características de desfase. Evalúa con una división aleatoria 80/20 y con validación walk-forward. ¿Cuánto sobreestima el rendimiento la división aleatoria?

4. **Ingeniería de características.** Añade media móvil (window=7), desviación estándar móvil (window=7) y características de día de la semana a las características de desfase. Compara la precisión con y sin estos extras usando validación walk-forward.

5. **Pronóstico de varios pasos.** Modifica el modelo AR para predecir 5 pasos por adelantado en lugar de 1. Compara dos estrategias: (a) predecir un paso y usar la predicción como entrada para el siguiente paso (recursivo), y (b) entrenar modelos separados para cada horizonte (directo). ¿Cuál es más preciso?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|----------------------|
| Estacionariedad | "Las estadísticas no cambian con el tiempo" | Una serie cuya media, varianza y estructura de autocorrelación son constantes en el tiempo |
| Diferenciación | "Restar valores consecutivos" | Calcular $y[t] - y[t-1]$ para eliminar tendencias y lograr estacionariedad |
| Autocorrelación (ACF) | "Cómo se correlaciona una serie consigo misma" | La correlación entre una serie temporal y una copia desfasada de sí misma, en función del desfase |
| Autocorrelación parcial (PACF) | "Solo correlación directa" | La autocorrelación en el desfase $k$ tras eliminar el efecto de todos los desfases más cortos |
| Características de desfase | "Valores pasados como entradas" | Usar $y[t-1], y[t-2], \ldots, y[t-k]$ como características para predecir $y[t]$ |
| Validación walk-forward | "Validación cruzada que respeta el tiempo" | Evaluación en la que los datos de entrenamiento siempre preceden cronológicamente a los datos de prueba |
| ARIMA | "El modelo clásico de series temporales" | Autorregresivo integrado de media móvil: combina valores pasados (AR), diferenciación (I) y errores pasados (MA) |
| Estacionalidad | "Patrones de calendario que se repiten" | Ciclos regulares y predecibles en una serie temporal ligados a períodos de calendario (diario, semanal, anual) |
| Tendencia | "La dirección a largo plazo" | Un aumento o disminución persistente del nivel de la serie a lo largo del tiempo |
| Ventana expansiva | "Usar todo el historial" | Validación walk-forward en la que el conjunto de entrenamiento crece con cada pliegue |
| Ventana deslizante | "Historial de tamaño fijo" | Validación walk-forward en la que el conjunto de entrenamiento es una ventana de longitud fija que se desliza hacia adelante |

## Lecturas adicionales

- [Hyndman y Athanasopoulos, Forecasting: Principles and Practice (3rd ed.)](https://otexts.com/fpp3/) -- el mejor libro de texto gratuito sobre pronóstico de series temporales
- [scikit-learn Time Series Split](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html) -- el divisor walk-forward de sklearn
- [Documentación de ARIMA de statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.tsa.arima.model.ARIMA.html) -- implementación de ARIMA con diagnósticos
- [Makridakis et al., The M5 Competition (2022)](https://www.sciencedirect.com/science/article/pii/S0169207021001874) -- competencia de pronóstico a gran escala que compara métodos de ML con métodos estadísticos