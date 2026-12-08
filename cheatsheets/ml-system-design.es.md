---
id: ml-system-design
title: ML System Design, Drift and Feature Stores
code: MS
subtitle: Frame the task, price serving, beat baselines, roll out safely, catch drift and training-serving skew.
hue: 220
sources: phases/02-ml-fundamentals/01-what-is-machine-learning, phases/02-ml-fundamentals/19-ml-system-design, phases/02-ml-fundamentals/20-model-monitoring-and-drift, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew
source_hash: 89d7b8dde8c0353a
---

## Una definición, dos lectores
type: architecture
from: phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md

```arch
node | raw | 1,1 | Raw events |
node | reg | 2,1 | Registry | feature definitions
node | off | 3,1 | Offline store | history with timestamps
node | pit | 4,1 | Point-in-time join | labels to training set
node | on | 3,2 | Online store | latest value per entity
node | serve | 2,2 | Serving request | a few milliseconds
node | log | 2,3 | Logged features | serving time
node | skew | 4,3 | Skew check | mismatch rate per feature
edge | raw | reg |
edge | reg | off | backfill
edge | off | pit |
edge | off | on | materialize
edge | on | serve |
edge | serve | log |
edge | log | skew |
edge | pit | skew |
```

## Del objetivo al lanzamiento seguro
type: flow
from: phases/02-ml-fundamentals/19-ml-system-design/docs/en.md

1. **Tarea**: nombra la predicción, la entidad, el horizonte y la decisión que la usa.
2. **Métricas**: elige métricas offline, online, de negocio y de guardrail antes del modelo.
3. **Baselines**: trivial, heurístico y sistema actual. Fija un lift mínimo primero.
4. **Datos**: checa la fuente del label, el delay del label y que cada feature exista en el momento de predecir.
5. **Presupuestos**: fija latencia p99, QPS pico, costo por día y staleness.
6. **Shadow**: el modelo nuevo puntúa una copia del tráfico en vivo. Nadie usa su output.
7. **Canary**: decisiones reales para 1 a 5 percent del tráfico. Rollback ante un break de guardrail.
8. **A/B test**: split aleatorio de usuarios. Mide la métrica de negocio con un test estadístico.

## Llamadas del toolkit
type: task-table
from: phases/02-ml-fundamentals/19-ml-system-design/code/main.py, phases/02-ml-fundamentals/20-model-monitoring-and-drift/code/main.py, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/code/main.py

| Tarea | Código |
|---|---|
| Plan más barato dentro del presupuesto | `choose_serving(workload, costs)` |
| Lift sobre el mejor baseline | `compare_to_baselines(..., min_lift=0.02)` |
| Pontúa un design doc | `review_design_doc(doc, ready_score=0.85)` |
| Drift numérico, bins por deciles | `psi(reference, current, bins=10)` |
| Mayor gap de CDF | `ks_statistic(sample_a, sample_b)` |
| Drift categórico | `chi_square_test(reference_counts, current_counts)` |
| Join as-of con TTL | `point_in_time_join(labels, rows, ttl_days)` |
| Compara features logeadas | `detect_skew(training, serving, features)` |

## Precifica serving batch y online
type: annotated-code
lang: python
from: phases/02-ml-fundamentals/19-ml-system-design/code/main.py

```python
refresh_hours = workload.max_staleness_hours - costs.batch_job_hours
if refresh_hours <= 0:                       # job longer than the limit
    return ServingPlan("batch", False, ...)
runs_per_day = 24.0 / refresh_hours
predictions = workload.entities * runs_per_day
dollars = (predictions / 1e6 * costs.batch_dollars_per_million
    + workload.requests_per_day / 1e6 * costs.lookup_dollars_per_million)
replicas = max(costs.min_replicas, math.ceil(workload.peak_qps / costs.replica_qps))
dollars = replicas * costs.replica_dollars_per_hour * 24.0   # online pays for idle
feasible = costs.online_latency_ms <= workload.latency_budget_ms
```

## Comandos
type: command-table
from: phases/02-ml-fundamentals/19-ml-system-design/docs/en.md, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Corre cada demo de la lección con la librería estándar |
| `python3 code/main.py my_design_doc.json` | Revisa tu propio documento de diseño |
| `stats.ks_2samp(reference_amounts, current_amounts)` | Estadístico KS y p-value en scipy |
| `stats.chi2_contingency(table)` | Estadístico chi-square, p-value y dof |
| `DummyClassifier(strategy="most_frequent")` | Baseline de clase mayoritaria |
| `feast apply` | Registra definiciones de features en Feast |
| `feast materialize-incremental <end time>` | Copia los valores más recientes al online store |
| `store.get_historical_features(entity_df=...)` | Features de entrenamiento point-in-time |

## Fórmulas de drift y skew
type: concepts
from: phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md, phases/02-ml-fundamentals/19-ml-system-design/docs/en.md

- **Covariate drift**: cambia `P(x)`. Lo ven los monitores de input.
- **Prior drift**: cambia `P(y)`. Lo ven monitores de predicción y outcome.
- **Concept drift**: cambia `P(y | x)`. Solo lo ven monitores de outcome.
- **PSI**: $\sum (\text{current} - \text{reference}) \cdot \ln(\text{current} / \text{reference})$ sobre bins.
- **KS D**: mayor gap entre dos CDFs empíricas. 0 para idénticas, 1 para sin overlap.
- **V de Cramér**: raíz cuadrada de chi2 / grand_total para una tabla de dos filas.
- **Ley de Little**: en progreso = throughput por latencia. 400 rps a 50 ms son 20.
- **Lift**: score del modelo menos el score del baseline más fuerte.

## Valores por defecto y números
type: defaults
from: phases/02-ml-fundamentals/20-model-monitoring-and-drift/code/main.py, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `family_alpha` | 0.01 | Bonferroni, 0.005 para cada uno de dos tests |
| `psi_warn` | 0.10 | PSI bajo 0.1 es estable |
| `psi_drift` | 0.25 | Sobre 0.25 es un shift significativo |
| `ks_drift` | 0.10 | D debe pasar y p bajo alpha |
| `min_cramers_v` | 0.10 | Effect size para categorías |
| `patience` | 2 | Ventanas de drift consecutivas antes de una alerta |
| `window_size` | 500 | step=250, label_delay=500 |
| Clip de share de PSI | 0.0001 | Detiene un log infinito |

## Fallos y arreglos
type: troubleshooting
from: phases/02-ml-fundamentals/19-ml-system-design/docs/en.md, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El servicio de modelo hace timeout | Sin plan para el fallo | Usa el baseline heurístico |
| Falla el batch nocturno | Los scores desaparecen | Sirve los últimos scores buenos, luego la regla |
| La distribución de scores salta | Decisiones incorrectas a escala | Pausa acciones y alerta a una persona |
| Los inputs tienen drift, la accuracy es estable | Covariate drift | A menudo nada. Vigila el outcome |
| La accuracy cae, los inputs tranquilos | Concept drift | Recolecta labels nuevos, luego reentrena |
| Offline 0.948, en vivo peor | Un join ingenuo lee filas futuras | Join point-in-time |
| Serving default -1, training 365 | Dos rutas de código | Una definición en el registry |
| 60 falsas alarmas al día | 50 features por hora a 0.05 | Bonferroni, effect size, persistencia |

## Abreviaturas
type: glossary
from: phases/02-ml-fundamentals/19-ml-system-design/docs/en.md, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md

- **PSI**: Population Stability Index. De credit scoring.
- **KS**: Kolmogorov-Smirnov. Test de dos muestras sobre CDFs. No necesita bins.
- **TTL**: time to live. Un valor más viejo cuenta como faltante.
- **QPS**: queries per second. Dimensiona para el pico, no el promedio.
- **p99**: la latencia bajo la cual se mantienen 99 de 100 requests.
- **CBPE**: Confidence-based Performance Estimation. Falla con concept drift.

## Preguntas
type: qa
from: phases/02-ml-fundamentals/01-what-is-machine-learning/docs/en.md, phases/02-ml-fundamentals/19-ml-system-design/docs/en.md, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md, phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md

- **¿Cuándo NO usar ML?** Una regla corta funciona, no hay labels, nadie actúa, o un error es inaceptable.
- **¿Por qué no AUC?** Promedia sobre thresholds que nunca usas. Empara con la decisión en vez de eso.
- **¿Cómo spliteo datos?** Train 60-80%, validation 10-20%, test 10-20%. Reserva el período más nuevo.
- **¿Cómo rompo un loop de feedback?** Mantén un holdout aleatorio que nunca reciba la intervención.
- **¿Cómo encuentro la causa del skew?** Compara lectura online, cálculo fresco y la segunda ruta de código.
- **¿Tras reentrenar?** Testea en labels recientes, shadow y canary, luego resetea la ventana de referencia.