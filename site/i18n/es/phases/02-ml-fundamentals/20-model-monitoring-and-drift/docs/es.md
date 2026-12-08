# Monitoreo de modelos en producción — Data drift y concept drift

> Un modelo desplegado falla sin un mensaje de error. Sigue devolviendo puntuaciones mientras el mundo se aleja de sus datos de entrenamiento, y solo el monitoreo muestra la brecha.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 2, Lecciones 09 (Evaluación de modelos), 16 (Detección de anomalías) y 19 (Diseño de sistemas de ML)
**Time:** ~110 minutos

## Objetivos de aprendizaje

- Elegir señales de monitoreo en cuatro capas: salud del sistema, entradas, predicciones y resultados
- Distinguir covariate drift, prior drift y concept drift según la parte de la distribución conjunta que cambia
- Implementar desde cero el Índice de Estabilidad de la Población (PSI), el estadístico Kolmogorov-Smirnov de dos muestras y la prueba de chi-cuadrado
- Comparar una ventana de referencia fija con ventanas actuales deslizantes, y explicar cómo el tamaño de la ventana cambia el ruido y el retraso
- Diseñar una política de alertas que limite las falsas alarmas con tamaños de efecto, una corrección por pruebas múltiples y una regla de persistencia
- Decidir qué tipo de drift requiere reentrenamiento, cuál requiere etiquetas nuevas y cuál no requiere ninguna acción

## El problema

Un modelo de riesgo de pagos entra en producción con una exactitud de 95 por ciento. Dos meses después, una campaña de marketing atrae usuarios de la app con compras más grandes. Cuatro meses después, los estafadores cambian de tácticas y los pagos que antes eran seguros empiezan a convertirse en contracargos.

El servicio del modelo devuelve HTTP 200 para cada solicitud durante todo esto. La latencia es normal y los logs no muestran errores. El primer signo de problema es un informe de finanzas sobre contracargos, semanas después del daño.

El monitoreo de software comprueba si un servicio responde. El monitoreo de modelos comprueba si las respuestas siguen siendo correctas y si los datos todavía se parecen a los datos que entrenaron el modelo. Esta lección construye los estadísticos, las ventanas y la política de alertas para ese segundo trabajo. Los ejecutas sobre un flujo sintético con dos cambios inyectados y observas qué monitor reacciona a qué cambio.

## El concepto

### Qué monitorear

Monitorea cuatro capas. Las tres primeras dan avisos tempranos. Solo la cuarta mide la corrección, y llega tarde.

| Capa | Señales | Disponibilidad | Pregunta que responde |
|---|---|---|---|
| Salud del sistema | Latencia p50 y p99, tasa de errores, throughput, memoria | De inmediato | ¿Responde el servicio? |
| Entradas | Distribución de cada feature, tasa de valores faltantes, esquema, categorías nuevas | De inmediato | ¿Se parecen los datos en vivo a los datos de entrenamiento? |
| Predicciones | Distribución de las puntuaciones, tasa de positivos, proporción de respuestas por defecto | De inmediato | ¿Se comporta el modelo como antes? |
| Resultados | Exactitud, precisión, calibración, métrica de negocio | Tras el retraso de las etiquetas | ¿Sigue siendo correcto el modelo? |

El monitoreo de entradas es el tema central de esta lección, porque funciona antes de que lleguen las etiquetas. Tiene un límite que muestra la demostración: algunos cambios dejan las entradas intactas.

### Tres clases de drift

Escribe la distribución conjunta de las entradas `x` y las etiquetas `y` de dos maneras:

```math
P(x, y) = P(x) \cdot P(y \mid x) = P(y) \cdot P(x \mid y)
```

Cada tipo de drift cambia un factor distinto:

| Drift | Qué cambia | Qué se mantiene | Ejemplo de pagos | Qué monitor lo ve |
|---|---|---|---|---|
| Covariate drift | `P(x)` | `P(y \| x)` | Más usuarios de la app con compras más grandes | Monitores de entradas |
| Prior drift | `P(y)` | `P(x \| y)` | La tasa de fraude se duplica durante un ataque, y el fraude se ve igual | Monitores de predicciones y de resultados |
| Concept drift | `P(y \| x)` | Puede permanecer igual | La misma compra ahora tiene un riesgo de fraude distinto | Solo monitores de resultados |

Gama et al. llaman real concept drift a un cambio en `P(y | x)`. Llaman virtual drift a un cambio en `P(x)` que deja `P(y | x)` intacta. Su artículo de revisión también clasifica el drift según cómo ocurre en el tiempo: repentino, incremental, gradual o como un concepto que reaparece.

El covariate drift no siempre hace daño. Si el modelo aprendió bien `P(y | x)`, sigue siendo correcto para cada entrada. Aun así puede perder exactitud cuando el tráfico se mueve hacia regiones con pocos datos de entrenamiento o cerca de la frontera de decisión.

### Etiquetas retrasadas

El resultado llega después de la predicción. El retraso depende del problema:

| Problema | Cuándo llega la etiqueta |
|---|---|
| Clic en un anuncio | Segundos |
| Churn en los próximos 30 días | 30 días |
| Fraude con tarjeta | Cuando llega el contracargo, a menudo semanas después |
| Impago de un préstamo | Meses o años |

Durante el retraso tienes entradas y predicciones, pero no resultados. Monitorea las entradas y las predicciones, une las etiquetas cuando llegan y calcula las métricas de resultados solo sobre la parte etiquetada. La demostración usa un retraso de etiquetas de 500 eventos, así que el monitor de resultados siempre mira 500 eventos hacia el pasado.

### Ventanas de referencia y actuales

Cada prueba de drift compara dos muestras:

- **Ventana de referencia.** Los datos de entrenamiento, o un período de producción que revisaste a mano. Permanece fija hasta que reentrenas.
- **Ventana actual.** Los eventos más recientes, ya sean los últimos `N` eventos o las últimas `T` horas.

Una ventana deslizante avanza un paso menor que su tamaño, por lo que las ventanas consecutivas se superponen. Una ventana tumbling avanza su tamaño completo. El tamaño de la ventana es un compromiso. Una ventana pequeña reacciona rápido, pero puntúa ruido como drift. Una ventana grande es estable, pero reporta un cambio tarde.

La estacionalidad rompe las ventanas ingenuas. El tráfico de los lunes es distinto al de los sábados en muchos productos. Haz que la referencia cubra un ciclo completo, o compara cada ventana con el mismo período de un ciclo anterior.

### Índice de Estabilidad de la Población

El PSI proviene del scoring crediticio. Corta los valores de referencia en bins, normalmente diez bins en los deciles de la referencia, de modo que cada bin contenga el 10 por ciento de la referencia. Cuenta la proporción de valores actuales en cada bin. Luego suma un término por bin:

```math
\text{PSI} = \sum_{\text{bins}} (\text{current\_share} - \text{reference\_share}) \cdot \ln\left(\frac{\text{current\_share}}{\text{reference\_share}}\right)
```

Un bin con proporción cero hace infinito el logaritmo, así que recorta cada proporción a un valor pequeño como 0.0001. El PSI es simétrico. Equivale a la divergencia KL de actual a referencia más la divergencia KL de referencia a actual.

Los profesionales leen el PSI con bandas fijas: por debajo de 0.1 es estable, de 0.1 a 0.25 es un desplazamiento moderado, y por encima de 0.25 es un desplazamiento significativo. Trata estas bandas como una convención, no como una prueba. El PSI crece con el número de bins y se reduce con el tamaño de la muestra. En la demostración, las ventanas de 500 eventos sin drift puntúan entre 0.01 y 0.04.

### Estadístico Kolmogorov-Smirnov

El estadístico KS de dos muestras `D` es la mayor brecha vertical entre las dos funciones de distribución acumulada empíricas:

```math
D = \max_x \left\lvert F_{\text{reference}}(x) - F_{\text{current}}(x) \right\rvert
```

`D` vale 0 para muestras idénticas y 1 para muestras que no se superponen. No necesita bins. El valor p proviene de la distribución de Kolmogorov con el tamaño de muestra efectivo `n * m / (n + m)`.

Con muestras grandes, el valor p va a cero para una brecha que a nadie le importa. Un desplazamiento de 0.02 desviaciones estándar es "significativo" con un millón de eventos por ventana. Usa el propio `D` como tamaño de efecto, y alerta solo cuando tanto `D` como el valor p pasen sus umbrales.

### Prueba de chi-cuadrado para features categóricas

Para una feature categórica, como el canal de pago, construye una tabla con dos filas (referencia, actual) y una columna por categoría. El conteo esperado en cada celda proviene de los totales de fila y columna:

```math
\begin{aligned}
\text{expected}[r][c] &= \text{row\_total}[r] \cdot \text{column\_total}[c] / \text{grand\_total} \\
\text{chi2} &= \sum_{\text{cells}} (\text{observed} - \text{expected})^2 / \text{expected}
\end{aligned}
```

La prueba tiene `k - 1` grados de libertad para `k` categorías. Una categoría que aparece solo en la ventana actual añade un término grande, así que la prueba reacciona a los valores nuevos. La V de Cramér es el tamaño de efecto. Para una tabla con dos filas, equivale a la raíz cuadrada de `chi2 / grand_total`.

### Umbrales de alerta y falsas alarmas

Cada prueba tiene una tasa de falsas alarmas `alpha` cuando no cambió nada. El monitoreo ejecuta muchas pruebas. Con 50 features revisadas cada hora a `alpha = 0.05`, esperas unas 60 falsas alarmas por día cuando no cambió nada. La gente deja de leer las alertas mucho antes de eso.

Cuatro reglas mantienen la tasa de alertas en un nivel útil:

1. **Corregir por pruebas múltiples.** La corrección de Bonferroni divide `alpha` entre el número de pruebas. La demostración usa una familia `alpha` de 0.01 sobre dos pruebas, así que cada prueba usa 0.005.
2. **Exigir un tamaño de efecto.** Alerta solo cuando el PSI, `D` o la V de Cramér también supera un umbral.
3. **Exigir persistencia.** Alerta solo después de `k` ventanas de drift consecutivas. La demostración usa `k = 2`.
4. **Separar advertencias de alertas.** Una advertencia va a un dashboard. Una alerta va a una persona.

La demostración muestra la regla 2 en acción. Una ventana limpia tiene un valor p de chi-cuadrado de 0.0009, por debajo del `alpha` por prueba. Su V de Cramér está por debajo de 0.1, así que la política registra una advertencia, no una alerta.

### Disparadores de reentrenamiento

Hay tres disparadores comunes para reentrenar:

- **Programación.** Reentrenar cada semana o cada mes. Es simple, pero reentrena cuando nada cambió y espera cuando algo cambió.
- **Drift.** Reentrenar cuando el drift de entrada en features importantes se mantiene por encima del umbral.
- **Rendimiento.** Reentrenar cuando una métrica de resultados cae por debajo del valor de referencia menos una tolerancia.

El tipo de drift decide qué puede hacer el reentrenamiento:

| Drift | Acción útil |
|---|---|
| Covariate drift, exactitud estable | A menudo, ninguna. Sigue vigilando la métrica de resultados. |
| Covariate drift hacia regiones con pocos datos | Reentrenar con datos recientes que incluyan esas regiones |
| Prior drift | Recalibrar las puntuaciones o mover el umbral de decisión |
| Concept drift | Recolectar etiquetas nuevas primero. Reentrenar con etiquetas viejas enseña de nuevo el concepto viejo. |

Después de reentrenar, prueba el modelo nuevo con los datos etiquetados más recientes. Despliega el modelo con las etapas de shadow y canary de la lección de diseño de sistemas. Luego restablece la ventana de referencia a los nuevos datos de entrenamiento.

```figure
mlprod-drift-psi
```

## Constrúyelo

El código en `code/main.py` usa solo la biblioteca estándar.

### Paso 1: Bins por cuantiles y PSI

Los bordes de los bins son los deciles de la referencia. `bisect_right` encuentra el bin de cada valor.

```python
def quantile_edges(reference: list[float], bins: int = 10) -> list[float]:
    ordered = sorted(reference)
    n = len(ordered)
    edges = [ordered[min(n - 1, (n * i) // bins)] for i in range(1, bins)]
    return sorted(set(edges))


def psi_from_fractions(expected: list[float], actual: list[float], eps: float = 1e-4) -> float:
    total = 0.0
    for e, a in zip(expected, actual):
        e, a = max(e, eps), max(a, eps)
        total += (a - e) * math.log(a / e)
    return total
```

### Paso 2: El estadístico KS y su valor p

Recorre juntas ambas muestras ordenadas. En cada valor distinto, pasa por delante de todas sus copias en ambas muestras y luego compara las dos proporciones acumuladas. Esto maneja los empates de forma correcta.

```python
def ks_statistic(sample_a: list[float], sample_b: list[float]) -> float:
    a, b = sorted(sample_a), sorted(sample_b)
    n, m = len(a), len(b)
    i = j = 0
    d = 0.0
    while i < n and j < m:
        x = min(a[i], b[j])
        while i < n and a[i] <= x:
            i += 1
        while j < m and b[j] <= x:
            j += 1
        d = max(d, abs(i / n - j / m))
    return d
```

El valor p usa la serie para la distribución de Kolmogorov, `2 * sum((-1)^(k-1) * exp(-2 k^2 lambda^2))`, con `lambda = sqrt(n * m / (n + m)) * D`.

### Paso 3: La prueba de chi-cuadrado

`chi2_sf` calcula la función de supervivencia de chi-cuadrado por medio de la función gamma incompleta superior regularizada. Usa una serie para argumentos pequeños y una fracción continua para los grandes. `chi_square_test` construye la tabla de dos filas, calcula el estadístico y devuelve el valor p y la V de Cramér.

```python
def chi_square_test(reference_counts: dict[str, int], current_counts: dict[str, int]) -> ChiSquareResult:
    categories = [c for c in sorted(set(reference_counts) | set(current_counts))
                  if reference_counts.get(c, 0) + current_counts.get(c, 0) > 0]
    rows = [[reference_counts.get(c, 0) for c in categories], [current_counts.get(c, 0) for c in categories]]
    row_totals = [sum(r) for r in rows]
    grand = sum(row_totals)
    if len(categories) < 2 or 0 in row_totals:
        return ChiSquareResult(0.0, 0, 1.0, 0.0)
    statistic = 0.0
    for col, _ in enumerate(categories):
        col_total = rows[0][col] + rows[1][col]
        for r in range(2):
            expected = row_totals[r] * col_total / grand
            statistic += (rows[r][col] - expected) ** 2 / expected
    dof = len(categories) - 1
    return ChiSquareResult(statistic, dof, chi2_sf(statistic, dof), math.sqrt(statistic / grand))
```

### Paso 4: Ventanas y el monitor de drift

`SlidingWindow` conserva los últimos `size` eventos en un `deque`. `DriftMonitor` calcula los bins y los conteos de referencia una sola vez. Su método `check` devuelve el PSI, `D` y el valor p de KS para cada feature numérica, y el resultado de chi-cuadrado para cada feature categórica.

### Paso 5: La política de alertas

La política convierte cada conjunto de métricas en un nivel y cuenta las ventanas de drift consecutivas por señal:

```python
def level(self, metrics: dict[str, float]) -> str:
    if "psi" in metrics:
        if metrics["psi"] >= self.psi_drift or (metrics["ks"] >= self.ks_drift and metrics["ks_p"] < self.alpha):
            return "drift"
        return "warn" if metrics["psi"] >= self.psi_warn else "ok"
    if metrics["p"] < self.alpha and metrics["v"] >= self.min_cramers_v:
        return "drift"
    return "warn" if metrics["p"] < self.alpha else "ok"
```

`update` devuelve `ALERT` en la ventana que completa la racha, y `resolved` en la primera ventana limpia después de una alerta.

### Paso 6: Un flujo con drift inyectado

El flujo tiene 9000 eventos de pago con `amount`, `channel` y `label` de fraude. Cuatro segmentos lo definen:

| Eventos | Monto | Mezcla de canales (app, tienda, web) | Frontera de etiqueta | Cambio |
|---|---|---|---|---|
| 0 a 2999 | media 100, sd 20 | 35, 15, 50 por ciento | 120 | Período de referencia |
| 3000 a 4999 | media 118, sd 24 | 60, 10, 30 por ciento | 120 | Covariate drift |
| 5000 a 6499 | media 100, sd 20 | 35, 15, 50 por ciento | 120 | De vuelta a lo normal |
| 6500 a 8999 | media 100, sd 20 | 35, 15, 50 por ciento | 105 | Concept drift |

El modelo es un umbral sobre `amount`, ajustado con los primeros 2000 eventos. Las ventanas contienen 500 eventos y avanzan 250. Las etiquetas llegan con 500 eventos de retraso.

```bash
python3 code/main.py
npx tsx code/main.ts
```

```console
  end    PSI   KS D   chi2 p    acc  levels (amount/channel/accuracy)  events
 3000  0.010  0.041  3.0e-01  0.932  ok/ok/ok
 3250  0.152  0.163  7.6e-06  0.924  drift/warn/ok
 3500  0.463  0.298  2.8e-26  0.936  drift/drift/ok                     ALERT amount
 3750  0.609  0.343  3.5e-35  0.942  drift/drift/ok                     ALERT channel
 ...
 5500  0.026  0.044  2.6e-01  0.898  ok/ok/ok                           resolved amount, resolved channel
 ...
 7250  0.040  0.048  7.1e-01  0.848  ok/ok/drift
 7500  0.022  0.039  6.1e-01  0.778  ok/ok/drift                        ALERT accuracy
```

Lee el resultado en tres partes:

- **Covariate drift.** El drift empieza en el evento 3000, y la alerta de `amount` aparece en el 3500. La exactitud se mantiene entre 0.89 y 0.95, porque la regla de etiquetas no cambió.
- **Recuperación.** Las entradas vuelven a la normalidad en el 5000, y ambas alertas se resuelven en el 5500.
- **Concept drift.** El drift empieza en el 6500, y los monitores de entradas se quedan callados porque las entradas no cambiaron. La exactitud cae de 0.946 a entre 0.76 y 0.79. La alerta de exactitud llega en el 7500, 1000 eventos después del cambio, y el retraso de las etiquetas explica 500 de ellos.

## Úsalo

**scipy.** `scipy.stats` implementa ambas pruebas. Los estadísticos coinciden con el código escrito desde cero. No se necesita scipy para ejecutar esta lección.

```python
from scipy import stats

result = stats.ks_2samp(reference_amounts, current_amounts)
print(result.statistic, result.pvalue)

table = [[1000, 700, 300], [140, 290, 70]]
chi2 = stats.chi2_contingency(table)
print(chi2.statistic, chi2.pvalue, chi2.dof)
```

Verificamos `ks_statistic` y `chi_square_test` contra scipy 1.18.1 con muestras aleatorias. El estadístico KS, el estadístico de chi-cuadrado y el valor p de chi-cuadrado coincidieron con precisión de punto flotante. En 200 pares aleatorios de muestras, los valores p de KS difirieron de los de scipy en hasta 18 por ciento del valor de scipy. Las mayores brechas ocurrieron en valores p muy pequeños.

La brecha proviene del método. Nuestro código usa la distribución límite de Kolmogorov. Por defecto, `ks_2samp` usa un método exacto cuando ambas muestras tienen como máximo 10,000 valores. Su modo asintótico usa una distribución de muestra finita con el tamaño de muestra efectivo redondeado. Con dos categorías, `chi2_contingency` aplica por defecto la corrección de continuidad de Yates, así que ahí los estadísticos difieren.

**Bibliotecas de monitoreo.** Varias bibliotecas de código abierto empaquetan estas pruebas con informes y dashboards:

- **Evidently** elige una prueba de drift por columna. Para una referencia con 1000 filas o menos, usa la prueba de KS para las columnas numéricas y la prueba de chi-cuadrado para las categóricas. Para datos más grandes, usa la distancia de Wasserstein y la divergencia Jensen-Shannon con un umbral de 0.1. El PSI es uno de los otros métodos que puedes seleccionar.
- **NannyML** estima el desempeño del modelo antes de que lleguen las etiquetas. Su Confidence-based Performance Estimation (CBPE) usa las probabilidades predichas por el modelo, que deben estar bien calibradas. La documentación de NannyML indica que CBPE maneja el covariate shift pero no hace frente al concept drift. El flujo de la demostración muestra por qué: solo las etiquetas revelaron el concept drift.
- **TensorFlow Data Validation** compara tramos consecutivos de datos. Usa la distancia L-infinity para las features categóricas y una divergencia Jensen-Shannon aproximada para las numéricas. También compara los datos de entrenamiento con los datos de servicio, algo que cubre la lección del feature store.

El código escrito desde cero muestra lo que cada una de estas herramientas calcula. Las herramientas añaden almacenamiento, programación de tareas, dashboards y muchas más pruebas.

Para aplicaciones de LLM, la [lección de observabilidad de LLM](../../../17-infrastructure-and-production/13-llm-observability/docs/en.md) de la fase de infraestructura cubre herramientas de tracing y evaluación. Las ideas de esta lección siguen aplicándose a las entradas y salidas de esos sistemas.

## Publícalo

Esta lección produce `outputs/skill-drift-monitoring.md`. La skill planifica los monitores para un modelo nuevo y hace el triage de una alerta de drift. Pregunta qué capa se disparó, qué tipo de drift encaja con la evidencia y si la acción correcta es esperar, recalibrar, recolectar etiquetas o reentrenar.

## Ejercicios

1. Ejecuta el flujo con ventanas de 200 y 2000 eventos. Registra las advertencias falsas antes del evento 3000 y el retraso de las alertas.
2. Configura `n_tests=1`, `patience=1` y `min_cramers_v=0`. Cuenta las alertas en el período limpio de 5000 a 6500.
3. Añade una feature cuya media crece 0.01 cada 100 eventos. Descubre qué señal, el PSI o el KS, reacciona primero.
4. Implementa la distancia Jensen-Shannon sobre los mismos bins de deciles. Compárala con el PSI en cada ventana.
5. Añade un monitor para la tasa de predicciones positivas del modelo. Explica por qué permanece en silencio durante el concept drift.

## Términos clave

| Término | Lo que la gente dice | Lo que significa |
|------|----------------|----------------------|
| Data drift | "Los datos cambiaron" | Un cambio en la distribución de las entradas, las predicciones o las etiquetas en comparación con una ventana de referencia |
| Covariate drift | "Nuevos tipos de usuarios" | `P(x)` cambia mientras `P(y \| x)` se mantiene igual |
| Prior drift | "Más positivos que antes" | `P(y)` cambia mientras `P(x \| y)` se mantiene igual; también llamado label shift |
| Concept drift | "Cambiaron las reglas del juego" | `P(y \| x)` cambia, así que la misma entrada ahora tiene una respuesta correcta distinta |
| Ventana de referencia | "Los datos de línea base" | Una muestra fija, a menudo los datos de entrenamiento, con la que se compara cada ventana actual |
| PSI | "La puntuación de estabilidad" | Una suma simétrica sobre los bins de (proporción actual menos proporción de referencia) por el logaritmo de su razón |
| Estadístico KS | "La prueba de KS" | La mayor brecha entre dos funciones de distribución acumulada empíricas |
| V de Cramér | "Tamaño de efecto para categorías" | El estadístico de chi-cuadrado escalado al rango de 0 a 1 |
| Retraso de las etiquetas | "El ground truth llega después" | El tiempo entre una predicción y la llegada de su resultado verdadero |
| Fatiga de alertas | "Demasiados avisos" | La gente ignora las alertas porque la mayoría fueron falsas alarmas |

## Lecturas adicionales

- [Gama et al., A Survey on Concept Drift Adaptation (ACM Computing Surveys, 2014)](https://research.tue.nl/en/publications/a-survey-on-concept-drift-adaptation): drift real y virtual, patrones de drift y métodos de adaptación
- [Rabanser, Günnemann y Lipton, Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift (NeurIPS 2019)](https://arxiv.org/abs/1810.11953): pruebas de dos muestras para la detección de shifts
- [Lu et al., Learning under Concept Drift: A Review (2020)](https://arxiv.org/abs/2004.05785): detección de drift, comprensión y métodos de adaptación
- [Yurdakul, Statistical Properties of Population Stability Index (Western Michigan University, 2018)](https://scholarworks.wmich.edu/dissertations/3208/): cómo se comporta el PSI con el tamaño de la muestra y el número de bins
- [Documentación de scipy.stats.ks_2samp](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ks_2samp.html): métodos de valor p exactos y asintóticos para la prueba KS de dos muestras
- [Evidently, How data drift detection works](https://docs.evidentlyai.com/metrics/explainer_drift): selección de prueba por defecto según el tipo de columna y el tamaño de los datos
- [NannyML, Performance estimation](https://nannyml.readthedocs.io/en/stable/how_it_works/performance_estimation.html): CBPE y sus supuestos