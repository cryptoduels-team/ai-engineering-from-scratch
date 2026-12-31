---
id: time-series
title: Time Series Fundamentals
code: TS
subtitle: Evalúa estacionariedad, rezagos y modelos de referencia con validación temporal. Caminatas y cadenas de Markov.
hue: 170
sources: phases/02-ml-fundamentals/15-time-series, phases/01-math-foundations/22-stochastic-processes, phases/02-ml-fundamentals/16-anomaly-detection
source_hash: 32f26254a2e7a0f0
---

## De la serie al pronóstico honesto
type: architecture
from: phases/02-ml-fundamentals/15-time-series/docs/en.md, phases/02-ml-fundamentals/15-time-series/code/time_series.py

```arch
node | raw | 1,1 | Serie original | primero grafícala
node | stat | 2,1 | Estacionariedad | media y desviación móviles
node | diff | 3,1 | Diferenciación | hasta dos veces
node | lags | 4,1 | Variables rezagadas | valores hasta t-1
node | wf | 4,2 | walk_forward_split | entrena antes de probar
node | model | 3,2 | Modelo | Ridge, SimpleAR, ARIMA
node | base | 2,2 | Referencias | persistencia y ciclo estacional
node | score | 1,2 | Métricas | MAE, RMSE, MAPE
edge | raw | stat |
edge | stat | diff | deriva
edge | diff | lags |
edge | lags | wf |
edge | wf | model | particiones
edge | model | base | superar
edge | base | score |
```

## Validación con ventanas temporales sucesivas
type: flow
from: phases/02-ml-fundamentals/15-time-series/docs/en.md

1. **Entrenar**: ajusta con datos hasta el tiempo t.
2. **Predecir**: pronostica t+1, o t+1 a t+k para multi-paso.
3. **Deslizar**: mueve la ventana hacia adelante.
4. **Repetir**: cada fold de test viene después de todos sus datos de entrenamiento.
5. **Ventana expansiva**: el set de entrenamiento crece. Úsala cuando los datos viejos siguen siendo relevantes.
6. **Ventana deslizante**: tamaño fijo. Úsala cuando el mundo cambia y los datos viejos perjudican.

## Tareas en código
type: task-table
from: phases/02-ml-fundamentals/15-time-series/code/time_series.py

| Tarea | Código |
|---|---|
| Quitar una tendencia | `difference(series, order=1)` |
| Estadísticas rodantes y un veredicto | `check_stationarity(series, window=50)` |
| ACF hasta un lag | `autocorrelation(series, max_lag=20)` |
| Serie a X e y | `make_lag_features(series, n_lags)` |
| Particiones en orden temporal | `walk_forward_split(n_samples, n_splits=5, min_train=50)` |
| AR sobre características rezagadas | `SimpleAR(n_lags=5).fit_series(series)` |
| Multi-paso recursivo | `forecast(last_values, n_steps)` |
| Error porcentual, salta ceros | `mape(y_true, y_pred)` |

## Versiones de librería
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/15-time-series/docs/en.md

```python
X, y = make_lag_features(series, n_lags=10)
for train_idx, test_idx in walk_forward_split(len(X)):
    model = Ridge(alpha=1.0)
    model.fit(X[train_idx], y[train_idx])
    predictions = model.predict(X[test_idx])
model = ARIMA(train_series, order=(5, 1, 2))      # p, d, q
fitted = model.fit()
forecast = fitted.forecast(steps=30)            # 30 pasos por delante
tscv = TimeSeriesSplit(n_splits=5)                # validación temporal con sklearn
scores = cross_val_score(model, X, y, cv=TimeSeriesSplit(n_splits=5))
```

## Definiciones centrales
type: concepts
from: phases/02-ml-fundamentals/15-time-series/docs/en.md

- **Componentes**: tendencia, estacionalidad y residual. Un residual de ruido blanco significa que el split funcionó.
- **Estacionaria**: media, varianza y autocorrelación no cambian con el tiempo.
- **Diferenciación**: $\text{diff}[t] = \text{value}[t] - \text{value}[t-1]$
- **ACF**: correlación de la serie con una copia retardada. Usa lags hasta donde sea despreciable.
- **PACF**: autocorrelación en el lag k tras quitar el efecto de los lags más cortos.
- **ARIMA(p, d, q)**: p valores pasados, d rondas de diferenciación, q errores pasados.
- **MAE / RMSE / MAPE**: error absoluto medio, raíz del error cuadrático, error porcentual.
- **Alineación del objetivo**: objetivo en t. Cada característica usa t-1 o anterior.

## Elegir un enfoque
type: command-table
from: phases/02-ml-fundamentals/15-time-series/docs/en.md

| Comando | Qué hace |
|---|---|
| Características rezagadas + ML | Muchas características externas. El arranque más fuerte con boosting |
| ARIMA | Una serie univariante, corto plazo. SARIMA para estaciones |
| Suavizado exponencial | Tendencia simple + estacionalidad con Holt-Winters |
| Redes neuronales | Secuencias largas, muchas series |
| Pronóstico recursivo | Realimenta predicciones. Úsalo para 1-5 pasos |
| Pronóstico directo | Un modelo por horizonte. Úsalo para horizontes largos |
| Salida múltiple | Un modelo emite todos los horizontes |

## Valores por defecto y números
type: defaults
from: phases/02-ml-fundamentals/15-time-series/docs/en.md, phases/02-ml-fundamentals/15-time-series/code/time_series.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Ventana de `check_stationarity` | 50 | Tamaño de ventana rodante |
| Límite de desplazamiento de la media | 0.5 | Por la desviación estándar de la serie, mitad contra mitad |
| Límite de ratio de varianza | 2.0 | Por encima se marca como no estacionaria |
| p-value ADF | 0.05 | Por debajo, se rechaza la no estacionariedad |
| `max_lag` | 20 | Valor por defecto de autocorrelación |
| `n_splits`, `min_train` | 5 | min_train=50 filas antes de la primera prueba |
| Ventanas móviles | 7 y 14 | Media, desviación estándar, mínimo y máximo en días |
| Estacionalidad semanal | rezago de 7 | También se puede probar con 14 |

## Errores y arreglos
type: troubleshooting
from: phases/02-ml-fundamentals/15-time-series/docs/en.md, phases/02-ml-fundamentals/15-time-series/code/time_series.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| MSE más bajo con split aleatorio | Fuga del futuro | Walk-forward o split temporal |
| Backtest casi perfecto | Característica del tiempo t incluida | Audita la alineación de cada característica |
| Pierde el patrón estacional | Conjunto de test más corto que un ciclo | Reserva un ciclo estacional completo |
| Los ingresos se duplican, el modelo va tarde | Cambió la escala absoluta | Modela el cambio porcentual |
| Sobreajuste con muchos lags | "Más historial es mejor" | Elige lags desde el ACF |
| El modelo lineal deriva | Tendencia no eliminada | Diferencia primero, modela después |
| Pierde contra el seasonal naive | Fuga, evaluación equivocada o serie aleatoria | Arregla el error antes de ajustar |
| Los errores suben en producción | El mundo cambió | Reentrena con datos recientes |

## Procesos estocásticos en código
type: annotated-code
lang: python
from: phases/01-math-foundations/22-stochastic-processes/code/stochastic.py, phases/01-math-foundations/22-stochastic-processes/docs/en.md

```python
positions = random_walk_1d(n_steps, seed=None)    # la desviación crece como sqrt(n)
mc = MarkovChain(P, state_names=names)            # las filas de P suman 1
pi = mc.stationary_distribution()                 # autovector izquierdo, autovalor 1
states = mc.simulate(start_state=0, n_steps=100000, seed=42)
traj = langevin_dynamics(grad_U, x0, dt, temperature, n_steps)
samples, acc_rate = metropolis_hastings(
    target_log_prob=bimodal_log_prob,
    proposal_std=2.0, x0=np.array([0.0]), n_samples=100000, seed=42)
samples_flat = samples[10000:, 0]                 # descarta la fase inicial
```

## Caminatas aleatorias y cadenas de Markov
type: concepts
from: phases/01-math-foundations/22-stochastic-processes/docs/en.md

- **Caminata aleatoria**: media 0, desviación estándar $\sqrt{n}$. 10000 pasos dan alrededor de 100.
- **Propiedad markoviana**: el siguiente estado depende solo del estado actual.
- **Distribución estacionaria**: $\pi P = \pi$. La cadena del clima da [0.55, 0.18, 0.27].
- **Convergencia**: necesita una cadena irreducible y aperiódica.
- **Brecha espectral**: 1 menos el segundo valor propio. Una brecha de 0.2 mezcla en unos 5 pasos.
- **Paso browniano**: $B(t + dt) = B(t) + \sqrt{dt} \, z$
- **Langevin**: $x_{t+1} = x_t - dt \, \nabla U(x_t) + \sqrt{2 T \, dt} \, z_t$
- **Metropolis-Hastings**: acepta con $\min(1, a)$. Apunta a ~23% de aceptación.

## Anomalías en el tiempo
type: tips
from: phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md

- 90 grados es normal en verano y anómalo en invierno. Las anomalías contextuales necesitan características de tiempo.
- Las anomalías colectivas necesitan métodos conscientes de la secuencia. Cincuenta inicios de sesión fallidos seguidos son un ataque.
- Añade estadísticas rodantes, ratios y características de tiempo desde el último evento.
- Las estadísticas rodantes de 30 días necesitan 30 días de historial en búfer al puntuar.
- Rastrea la distribución de la puntuación de anomalía. Un umbral fijo queda desfasado.

## Preguntas
type: qa
from: phases/02-ml-fundamentals/15-time-series/docs/en.md

- **¿Por qué no k-fold?** Las muestras no son independientes. Las particiones aleatorias filtran el futuro al entrenamiento.
- **¿Cuántas diferenciaciones?** La mayoría de series reales necesitan como máximo dos rondas.
- **¿Cuántos lags?** Usa el ACF. Picos en el lag 12 en datos mensuales significan estacionalidad anual.
- **¿Los árboles necesitan diferenciación?** Los modelos de árbol manejan tendencias. Los lineales necesitan estacionariedad.
- **¿Ingresos sesgados?** Pronostica en espacio log y luego aplica la exponencial.
- **¿Qué línea base primero?** Último valor, luego seasonal naive, luego media móvil.