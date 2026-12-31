---
id: ml-system-design
title: ML System Design, Drift and Feature Stores
code: MS
subtitle: Define la tarea, estima el costo de inferencia, compara modelos y detecta deriva y diferencias entre fases.
hue: 220
sources: phases/02-ml-fundamentals/01-what-is-machine-learning, phases/02-ml-fundamentals/19-ml-system-design, phases/02-ml-fundamentals/20-model-monitoring-and-drift, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew
source_hash: 89d7b8dde8c0353a
---

## Una definición, dos lectores
type: architecture
from: phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md

```arch
node | raw | 1,1 | Eventos brutos |
node | reg | 2,1 | Registro | definiciones de características |
node | off | 3,1 | Almacén offline | historial con marcas de tiempo
node | pit | 4,1 | Cruce point-in-time | etiquetas al conjunto de entrenamiento
node | on | 3,2 | Almacén online | último valor por entidad
node | serve | 2,2 | Petición de servicio | unos pocos milisegundos
node | log | 2,3 | Características registradas | momento del servicio
node | skew | 4,3 | Chequeo de descalce | tasa de desajuste por característica
edge | raw | reg |
edge | reg | off | backfill
edge | off | pit |
edge | off | on | materializar
edge | on | serve |
edge | serve | log |
edge | log | skew |
edge | pit | skew |
```

## Del objetivo al lanzamiento seguro
type: flow
from: phases/02-ml-fundamentals/19-ml-system-design/docs/en.md

1. **Tarea**: nombra la predicción, la entidad, el horizonte y la decisión que la usa.
2. **Métricas**: elige métricas offline, online, de negocio y de guarda antes del modelo.
3. **Líneas base**: trivial, heurístico y sistema actual. Fija una mejora mínima primero.
4. **Datos**: verifica la fuente de la etiqueta, el retardo de la etiqueta y que cada característica exista en el momento de predecir.
5. **Presupuestos**: fija latencia p99, QPS pico, costo por día y antigüedad.
6. **Shadow**: el modelo nuevo puntúa una copia del tráfico en vivo. Nadie usa su salida.
7. **Canary**: decisiones reales para 1 a 5 por ciento del tráfico. Revierte ante el incumplimiento de una salvaguarda.
8. **Test A/B**: división aleatoria de usuarios. Mide la métrica de negocio con una prueba estadística.

## Llamadas del toolkit
type: task-table
from: phases/02-ml-fundamentals/19-ml-system-design/code/main.py, phases/02-ml-fundamentals/20-model-monitoring-and-drift/code/main.py, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/code/main.py

| Tarea | Código |
|---|---|
| Plan más barato dentro del presupuesto | `choose_serving(workload, costs)` |
| Mejora sobre la mejor línea base | `compare_to_baselines(..., min_lift=0.02)` |
| Puntúa un documento de diseño | `review_design_doc(doc, ready_score=0.85)` |
| Deriva numérica, bins por deciles | `psi(reference, current, bins=10)` |
| Mayor brecha de CDF | `ks_statistic(sample_a, sample_b)` |
| Deriva categórica | `chi_square_test(reference_counts, current_counts)` |
| Cruce hasta la fecha con TTL | `point_in_time_join(labels, rows, ttl_days)` |
| Compara características registradas | `detect_skew(training, serving, features)` |

## Cotiza el servicio por lotes y en línea
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/19-ml-system-design/code/main.py

```python
refresh_hours = workload.max_staleness_hours - costs.batch_job_hours
if refresh_hours <= 0:                       # trabajo más largo que el límite
    return ServingPlan("batch", False, ...)
runs_per_day = 24.0 / refresh_hours
predictions = workload.entities * runs_per_day
dollars = (predictions / 1e6 * costs.batch_dollars_per_million
    + workload.requests_per_day / 1e6 * costs.lookup_dollars_per_million)
replicas = max(costs.min_replicas, math.ceil(workload.peak_qps / costs.replica_qps))
dollars = replicas * costs.replica_dollars_per_hour * 24.0   # online paga la inactividad
feasible = costs.online_latency_ms <= workload.latency_budget_ms
```

## Comandos
type: command-table
from: phases/02-ml-fundamentals/19-ml-system-design/docs/en.md, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Corre cada demo de la lección con la biblioteca estándar |
| `python3 code/main.py my_design_doc.json` | Revisa tu propio documento de diseño |
| `stats.ks_2samp(reference_amounts, current_amounts)` | Estadístico KS y p-value en scipy |
| `stats.chi2_contingency(table)` | Estadístico chi-square, p-value y dof |
| `DummyClassifier(strategy="most_frequent")` | Línea base de clase mayoritaria |
| `feast apply` | Registra definiciones de features en Feast |
| `feast materialize-incremental <end time>` | Copia los valores más recientes al almacén online |
| `store.get_historical_features(entity_df=...)` | Características de entrenamiento point-in-time |

## Fórmulas de deriva y descalce
type: concepts
from: phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md, phases/02-ml-fundamentals/19-ml-system-design/docs/en.md

- **Deriva de covariables**: cambia `P(x)`. Lo ven los monitores de entrada.
- **Deriva de prior**: cambia `P(y)`. Lo ven monitores de predicción y resultado.
- **Deriva de concepto**: cambia `P(y | x)`. Solo lo ven monitores de resultado.
- **PSI**: $\sum (\text{current} - \text{reference}) \cdot \ln(\text{current} / \text{reference})$ sobre bins.
- **KS D**: mayor brecha entre dos CDF empíricas. 0 para idénticas, 1 para sin superposición.
- **V de Cramér**: raíz cuadrada de chi2 / grand_total para una tabla de dos filas.
- **Ley de Little**: en progreso = rendimiento por latencia. 400 rps a 50 ms son 20.
- **Lift**: puntaje del modelo menos el puntaje de la línea base más fuerte.

## Valores por defecto y números
type: defaults
from: phases/02-ml-fundamentals/20-model-monitoring-and-drift/code/main.py, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `family_alpha` | 0.01 | Bonferroni, 0.005 para cada uno de dos tests |
| `psi_warn` | 0.10 | PSI bajo 0.1 es estable |
| `psi_drift` | 0.25 | Sobre 0.25 es un cambio significativo |
| `ks_drift` | 0.10 | D debe pasar y p bajo alpha |
| `min_cramers_v` | 0.10 | Tamaño del efecto para categorías |
| `patience` | 2 | Ventanas de deriva consecutivas antes de una alerta |
| `window_size` | 500 | step=250, label_delay=500 |
| Recorte de share de PSI | 0.0001 | Evita un log infinito |

## Fallos y arreglos
type: troubleshooting
from: phases/02-ml-fundamentals/19-ml-system-design/docs/en.md, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El servicio de modelo hace timeout | Sin plan para el fallo | Usa la línea base heurística |
| Falla el trabajo batch nocturno | Los scores desaparecen | Sirve los últimos scores buenos, luego la regla |
| La distribución de puntajes salta | Decisiones incorrectas a escala | Pausa acciones y alerta a una persona |
| Las entradas tienen deriva, la exactitud es estable | Deriva de covariables | A menudo nada. Vigila el resultado |
| La exactitud cae, las entradas tranquilas | Deriva de concepto | Recolecta etiquetas nuevas, luego reentrena |
| Offline 0.948, en vivo peor | Un cruce ingenuo lee filas futuras | Cruce point-in-time |
| Valor por defecto -1 en servicio, 365 en entrenamiento | Dos rutas de código | Una definición en el registro |
| 60 falsas alarmas al día | 50 características por hora a 0.05 | Bonferroni, tamaño del efecto, persistencia |

## Abreviaturas
type: glossary
from: phases/02-ml-fundamentals/19-ml-system-design/docs/en.md, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md

- **PSI**: Population Stability Index. Del credit scoring.
- **KS**: Kolmogorov-Smirnov. Test de dos muestras sobre CDFs. No necesita bins.
- **TTL**: time to live. Un valor más viejo cuenta como faltante.
- **QPS**: queries per second. Dimensiona para el pico, no el promedio.
- **p99**: la latencia bajo la cual se mantienen 99 de 100 peticiones.
- **CBPE**: Confidence-based Performance Estimation. Falla con deriva de concepto.

## Preguntas
type: qa
from: phases/02-ml-fundamentals/01-what-is-machine-learning/docs/en.md, phases/02-ml-fundamentals/19-ml-system-design/docs/en.md, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md

- **¿Cuándo NO usar ML?** Una regla corta funciona, no hay etiquetas, nadie actúa, o un error es inaceptable.
- **¿Por qué no AUC?** Promedia sobre umbrales que nunca usas. Iguala con la decisión en vez de eso.
- **¿Cómo divido datos?** Entrenamiento 60-80%, validación 10-20%, prueba 10-20%. Reserva el período más nuevo.
- **¿Cómo rompo un bucle de retroalimentación?** Mantén un holdout aleatorio que nunca reciba la intervención.
- **¿Cómo encuentro la causa del descalce?** Compara lectura online, cálculo fresco y la segunda ruta de código.
- **¿Y tras reentrenar?** Prueba con etiquetas recientes, shadow y canary, luego reinicia la ventana de referencia.