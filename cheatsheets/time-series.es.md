---
id: time-series
title: Time Series Fundamentals
code: TS
subtitle: Check stationarity, build lag features, validate walk-forward, beat naive baselines. Random walks and Markov chains.
hue: 170
sources: phases/02-ml-fundamentals/15-time-series, phases/01-math-foundations/22-stochastic-processes, phases/02-ml-fundamentals/16-anomaly-detection
source_hash: 32f26254a2e7a0f0
---

## De la serie al pronóstico honesto
type: architecture
from: phases/02-ml-fundamentals/15-time-series/docs/en.md, phases/02-ml-fundamentals/15-time-series/code/time_series.py

```arch
node | raw | 1,1 | Raw series | plot it first
node | stat | 2,1 | Stationarity check | rolling mean and std
node | diff | 3,1 | Differencing | at most two rounds
node | lags | 4,1 | Lag features | values at t-1 or earlier
node | wf | 4,2 | walk_forward_split | train before test
node | model | 3,2 | Model | Ridge, SimpleAR, ARIMA
node | base | 2,2 | Baselines | persistence, seasonal naive
node | score | 1,2 | Score | MAE, RMSE, MAPE
edge | raw | stat |
edge | stat | diff | drifts
edge | diff | lags |
edge | lags | wf |
edge | wf | model | folds
edge | model | base | must beat
edge | base | score |
```

## Validación walk-forward
type: flow
from: phases/02-ml-fundamentals/15-time-series/docs/en.md

1. **Train**: ajusta con datos hasta el tiempo t.
2. **Predict**: pronostica t+1, o t+1 a t+k para multi-paso.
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
| Stats rodantes y un veredicto | `check_stationarity(series, window=50)` |
| ACF hasta un lag | `autocorrelation(series, max_lag=20)` |
| Serie a X e y | `make_lag_features(series, n_lags)` |
| Folds en orden temporal | `walk_forward_split(n_samples, n_splits=5, min_train=50)` |
| AR sobre lag features | `SimpleAR(n_lags=5).fit_series(series)` |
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
forecast = fitted.forecast(steps=30)            # 30 steps ahead
tscv = TimeSeriesSplit(n_splits=5)                # sklearn walk-forward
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
- **Alineación del target**: target en t. Cada feature usa t-1 o anterior.

## Elegir un enfoque
type: command-table
from: phases/02-ml-fundamentals/15-time-series/docs/en.md

| Comando | Qué hace |
|---|---|
| Lag features + ML | Muchas features externas. El arranque más fuerte con boosting |
| ARIMA | Una serie univariante, corto plazo. SARIMA para estaciones |
| Suavizado exponencial | Tendencia simple + estacionalidad con Holt-Winters |
| Redes neuronales | Secuencias largas, muchas series |
| Pronóstico recursivo | Realimenta predicciones. Úsalo para 1-5 pasos |
| Pronóstico directo | Un modelo por horizonte. Úsalo para horizontes largos |
| Multi-output | Un modelo emite todos los horizontes |

## Valores por defecto y números
type: defaults
from: phases/02-ml-fundamentals/15-time-series/docs/en.md, phases/02-ml-fundamentals/15-time-series/code/time_series.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Ventana de `check_stationarity` | 50 | Tamaño de ventana rodante |
| Límite de shift de media | 0.5 | Por la std de la serie, mitad contra mitad |
| Límite de ratio de varianza | 2.0 | Por encima se marca como no estacionaria |
| p-value ADF | 0.05 | Por debajo, se rechaza la no estacionariedad |
| `max_lag` | 20 | Default de autocorrelación |
| `n_splits`, `min_train` | 5 | min_train=50 filas antes del primer test |
| Ventanas rodantes | 7 y 14 | Media, std, min, max en días |
| Estacionalidad semanal | lag 7 | Posiblemente también 14 |

## Errores y arreglos
type: troubleshooting
from: phases/02-ml-fundamentals/15-time-series/docs/en.md, phases/02-ml-fundamentals/15-time-series/code/time_series.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| MSE más bajo con split aleatorio | Fuga del futuro | Walk-forward o split temporal |
| Backtest casi perfecto | Feature del tiempo t incluida | Audita la alineación de cada feature |
| Pierde el patrón estacional | Set de test más corto que un ciclo | Saca un ciclo estacional completo |
| Los ingresos se duplican, el modelo va tarde | Cambió la escala absoluta | Modela el cambio porcentual |
| Overfit con muchos lags | "Más history es mejor" | Elige lags desde el ACF |
| El modelo lineal deriva | Tendencia no eliminada | Diferencia primero, modela después |
| Pierde contra el seasonal naive | Fuga, eval equivocada, o serie aleatoria | Arregla el bug antes de tunear |
| Los errores suben en producción | El mundo cambió | Reentrena con datos recientes |

## Procesos estocásticos en código
type: annotated-code
lang: python
from: phases/01-math-foundations/22-stochastic-processes/code/stochastic.py, phases/01-math-foundations/22-stochastic-processes/docs/en.md

```python
positions = random_walk_1d(n_steps, seed=None)    # std grows as sqrt(n)
mc = MarkovChain(P, state_names=names)            # rows of P sum to 1
pi = mc.stationary_distribution()                 # left eigenvector, eigenvalue 1
states = mc.simulate(start_state=0, n_steps=100000, seed=42)
traj = langevin_dynamics(grad_U, x0, dt, temperature, n_steps)
samples, acc_rate = metropolis_hastings(
    target_log_prob=bimodal_log_prob,
    proposal_std=2.0, x0=np.array([0.0]), n_samples=100000, seed=42)
samples_flat = samples[10000:, 0]                 # burn-in discarded
```

## Random walks y cadenas de Markov
type: concepts
from: phases/01-math-foundations/22-stochastic-processes/docs/en.md

- **Random walk**: media 0, desviación estándar $\sqrt{n}$. 10000 pasos dan alrededor de 100.
- **Propiedad markoviana**: el siguiente estado depende solo del estado actual.
- **Distribución estacionaria**: $\pi P = \pi$. La cadena del clima da [0.55, 0.18, 0.27].
- **Convergencia**: necesita una cadena irreducible y aperiódica.
- **Spectral gap**: 1 menos el segundo valor propio. Un gap de 0.2 mezcla en unos 5 pasos.
- **Paso browniano**: $B(t + dt) = B(t) + \sqrt{dt} \, z$
- **Langevin**: $x_{t+1} = x_t - dt \, \nabla U(x_t) + \sqrt{2 T \, dt} \, z_t$
- **Metropolis-Hastings**: acepta con $\min(1, a)$. Apunta a ~23% de aceptación.

## Anomalías en el tiempo
type: tips
from: phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md

- 90 grados es normal en verano y anómalo en invierno. Las anomalías contextuales necesitan features de tiempo.
- Las anomalías colectivas necesitan métodos conscientes de la secuencia. Cincuenta logins fallidos seguidos son un ataque.
- Añade stats rodantes, ratios y features de tiempo-desde-el-último-evento.
- Las stats rodantes de 30 días necesitan 30 días de history en buffer al puntuar.
- Rastrea la distribución del anomaly score. Un threshold fijo queda desfasado.

## Preguntas
type: qa
from: phases/02-ml-fundamentals/15-time-series/docs/en.md

- **¿Por qué no k-fold?** Las muestras no son independientes. Los folds aleatorios filtran el futuro al entrenamiento.
- **¿Cuántas diferenciaciones?** La mayoría de series reales necesitan como máximo dos rondas.
- **¿Cuántos lags?** Usa el ACF. Picos en el lag 12 en datos mensuales significan estacionalidad anual.
- **¿Los árboles necesitan diferenciación?** Los modelos de árbol manejan tendencias. Los lineales necesitan estacionariedad.
- **¿Ingresos sesgados?** Pronostica en espacio log y luego exponentia.
- **¿Qué baseline primero?** Último valor, luego seasonal naive, luego media móvil.