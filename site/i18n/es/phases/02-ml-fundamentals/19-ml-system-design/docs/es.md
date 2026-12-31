# Diseño de sistemas de ML — Del problema al modelo desplegado

> Un modelo es una parte de un sistema. El diseño decide qué predice el modelo, quién actúa sobre sus predicciones, cuánto cuesta y qué ocurre cuando falla.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 2, Lecciones 09 (Evaluación de modelos) y 13 (Pipelines de ML)
**Tiempo:** ~110 minutos

## Objetivos de aprendizaje

- Plantear un problema de negocio como una tarea de ML con una predicción, una decisión que la usa y una razón por la que las reglas no bastan
- Separar las métricas offline, online, de negocio y de salvaguarda, y comparar cada modelo contra líneas base triviales y heurísticas
- Estimar el coste diario, la latencia y la obsolescencia de la inferencia por lotes y online a partir de los números de tráfico
- Elegir un patrón de despliegue (shadow, canary, prueba A/B) y un valor por defecto seguro para cada modo de fallo
- Identificar bucles de retroalimentación en los que el modelo cambia los datos que entrenan su siguiente versión
- Redactar un documento de diseño de ML y puntuarlo contra una lista de verificación fija

## El problema

Una empresa de suscripciones pide «un modelo de churn». Un científico de datos entrena un clasificador de gradient boosting y reporta un AUC de 0.91. Tres meses después, nadie lo usa.

Las razones no tienen nada que ver con el algoritmo. Nadie decidió qué acción pone en marcha una puntuación. Las puntuaciones llegan una vez por semana, pero el equipo de retención llama a los clientes todos los días. La etiqueta provenía de una tabla de bajas que también almacenaba el motivo de la baja, así que una característica contenía la respuesta. Nadie comparó el modelo con la regla que el equipo de soporte ya usaba: llamar a cualquier cliente inactivo durante dos semanas.

Cada uno de estos fallos ocurrió antes de que empezara el entrenamiento. Son fallos de diseño, y un documento de diseño de una página pregunta por cada uno de ellos. Esta lección enseña las decisiones de ese documento. Construirás un kit de herramientas que pone precio al servido por lotes y online, compara un modelo con sus líneas base y puntúa un documento de diseño contra una lista de verificación.

## El concepto

### De un objetivo de negocio a una tarea de ML

Un objetivo de negocio no es una tarea de ML. Lo conviertes en una con cuatro preguntas:

1. ¿Qué predice exactamente el modelo y para qué entidad (usuario, pago, tienda, ítem)?
2. ¿Qué decisión usa la predicción y quién o qué toma esa decisión?
3. ¿Cuándo se necesita la predicción y qué datos existen en ese momento?
4. ¿Cómo sabrás que la decisión mejoró?

| Objetivo de negocio | Predicción | Decisión que la usa | Tarea de ML |
|---|---|---|---|
| Reducir el churn | Probabilidad de que un usuario cancele en los próximos 30 días | Enviar una oferta de retención al 5 por ciento superior cada noche | Clasificación binaria |
| Reducir pérdidas por fraude | Probabilidad de que un pago sea fraude | Aprobar, revisar o bloquear en menos de 100 ms | Clasificación binaria |
| Mantener el inventario | Unidades vendidas por tienda por día la próxima semana | Cantidad a pedir para cada tienda | Pronóstico |
| Mostrar ítems relevantes | Puntuación de relevancia para un par (usuario, ítem) | Orden de los ítems en el feed | Ranking |

La segunda columna requiere el mayor cuidado. «Predecir el churn» deja abiertos el horizonte, la entidad y la acción. «Predecir si este usuario cancela en los próximos 30 días, para que el trabajo de esta noche pueda elegir quién recibe una oferta» fija las tres.

### Cuándo no usar ML

La regla n.º 1 de las Rules of Machine Learning de Google dice que no hay que tener miedo de lanzar un producto sin aprendizaje automático. El aprendizaje automático necesita datos, y una heurística simple a menudo te lleva parte del camino. No uses ML en estos casos:

- Una regla corta alcanza el objetivo y sigue siendo correcta. Una regla es más barata de ejecutar, probar y explicar.
- No tienes etiquetas ni una forma práctica de recolectarlas.
- Nadie actúa sobre la predicción, así que una mejor predicción no cambia nada.
- Los datos que existen en el momento de la predicción no contienen la señal.
- Un solo error es inaceptable y ninguna persona puede revisar la salida.
- Construir y operar el sistema cuesta más de lo que valen las mejores decisiones.

Cuando una regla se vuelve larga y frágil, ML empieza a valer la pena. La regla n.º 3 de la misma guía prefiere ML por encima de una heurística compleja, porque un modelo aprendido es más fácil de actualizar y mantener.

### Tres capas de métricas

Mides un sistema de ML en tres capas, más un conjunto de límites:

| Capa | Cuándo puedes medirla | Ejemplo de churn |
|---|---|---|
| Métrica offline | Antes del lanzamiento, sobre datos pasados reservados | F1 en el umbral de la oferta, precisión en el 5 por ciento superior |
| Métrica online | Durante el lanzamiento, sobre tráfico real | Tasa de aceptación de la oferta, proporción de usuarios puntuados, distribución de puntuaciones |
| Métrica de negocio | Semanas después del lanzamiento, con un experimento | Tasa de churn a 30 días en el grupo tratado frente a un grupo de control (holdout) |
| Métrica de salvaguarda | Todo el tiempo | Coste de oferta por usuario retenido, tasa de bajas de suscripción, latencia p99 |

```mermaid
flowchart LR
    A[Métrica sin conexión<br/>Datos reservados] --> B[Métrica en línea<br/>Tráfico real]
    B --> C[Métrica de negocio<br/>Resultado del experimento]
    G[Métricas de protección<br/>No deben empeorar] -.-> B
    G -.-> C
```

Las capas a menudo no coinciden. Una métrica offline puntúa datos pasados, y el pasado no contenía tu modelo. Una métrica online depende de cómo reacciona la gente a la decisión. Una métrica de negocio se mueve despacio y arrastra ruido de todo lo demás en la empresa.

Elige la métrica offline que corresponde a la decisión. Si el trabajo contacta al 5 por ciento superior de los usuarios, mide la precisión en el 5 por ciento superior. El AUC promedia sobre todos los umbrales, incluidos umbrales que nunca usas. La regla n.º 2 de la misma guía dice que hay que diseñar e implementar las métricas primero, antes de decidir qué hará el sistema de ML.

### Líneas base

El valor de una métrica no significa nada por sí solo. Un F1 de 0.56 es bueno si la mejor alternativa llega a 0.30 y malo si una regla llega a 0.60. Compara cada modelo con tres tipos de línea base:

- **Línea base trivial.** Predecir siempre la clase mayoritaria, o predecir siempre la media del entrenamiento. Usamos esta comprobación en la lección de evaluación de modelos.
- **Línea base heurística.** Una regla derivada del conocimiento del dominio, o un umbral sobre una única característica ajustado con los datos de entrenamiento.
- **Sistema actual.** Lo que toma la decisión hoy, incluso cuando es una persona con una hoja de cálculo.

El lift es la puntuación del modelo menos la puntuación de la línea base más fuerte. Fija un lift mínimo antes de mirar los resultados, y hazlo lo bastante grande para pagar el sistema extra. La línea base trivial suele ser débil. La línea base heurística es la difícil de superar.

### Requisitos de datos y de etiquetas

Responde estas preguntas antes de entrenar:

- **Fuente de la etiqueta.** ¿Qué tabla o evento define la etiqueta y quién es su propietario?
- **Retraso de la etiqueta.** ¿Cuánto tiempo después de la predicción llega el resultado verdadero? Los contracargos por fraude (chargebacks) pueden llegar semanas después del pago. Las etiquetas de churn llegan al final del horizonte de 30 días.
- **Calidad de la etiqueta.** ¿Quién asigna la etiqueta y con qué frecuencia es errónea?
- **Disponibilidad en el momento de la predicción.** ¿Existe cada característica en el momento de la predicción? Una característica que el sistema escribe después del resultado hace que la etiqueta se filtre al entrenamiento.
- **Volumen por clase.** ¿Cuántos ejemplos positivos existen? Doscientos positivos te limitan a modelos simples.
- **División temporal.** Reserva el periodo más reciente. Dividimos los datos por tiempo en la lección de series temporales por la misma razón.

### Presupuestos de latencia, rendimiento y coste

Tres números acotan todo diseño de servido:

- **Presupuesto de latencia.** La latencia p99 es el tiempo por debajo del cual se mantienen 99 de cada 100 peticiones. Una comprobación de pago puede necesitar 50 ms. Un reporte nocturno puede tardar horas.
- **Rendimiento pico.** Dimensiona el sistema para el minuto más ocupado, no para el promedio diario. El QPS pico suele ser varias veces el promedio.
- **Presupuesto de coste.** Exprésalo en dólares por día o en dólares por 1000 predicciones, para poder comparar diseños.

La ley de Little conecta los dos primeros. El número de peticiones en curso es igual al rendimiento multiplicado por la latencia. A 400 peticiones por segundo y 50 ms cada una, hay 20 peticiones en curso en cualquier momento.

### Inferencia por lotes frente a inferencia online

Hay dos formas básicas de servir predicciones:

- **Inferencia por lotes.** Un trabajo programado puntúa cada entidad y escribe las puntuaciones en una tabla o en un almacén clave-valor. La aplicación lee la puntuación almacenada en el momento de la petición.
- **Inferencia online.** La aplicación envía las características a un servicio de modelos en el momento de la petición y espera la puntuación.

| Propiedad | Lotes | Online |
|---|---|---|
| Frescura | Tan antigua como la última ejecución, más el tiempo de ejecución | Usa los datos de la petición |
| Latencia de la petición | Una lectura clave-valor, unos pocos ms | Obtención de características más el tiempo del modelo |
| Factor de coste | Número de entidades por ejecuciones por día | Réplicas dimensionadas para el QPS pico |
| Entidades nuevas | Sin puntuación hasta la siguiente ejecución | Puntuadas en la primera petición |
| Cuando falla | Las puntuaciones antiguas siguen legibles | Las peticiones fallan o agotan el tiempo de espera |

El kit de herramientas de esta lección pone precio a ambos. El coste por lotes crece con el número de entidades y con el número de ejecuciones por día. Un límite de obsolescencia más corto significa más ejecuciones. El coste online crece con el tráfico pico, porque pagas por réplicas inactivas entre picos. Un trabajo por lotes que tarda una hora no puede cumplir un límite de obsolescencia menor a una hora a ningún precio.

Un diseño híbrido es común. Un trabajo por lotes nocturno puntúa a los usuarios conocidos, y una ruta online puntúa a los usuarios nuevos y las peticiones que necesitan datos frescos.

### Patrones de despliegue

Un modelo nuevo llega a los usuarios por etapas:

1. **Shadow.** El modelo nuevo recibe una copia del tráfico real. El sistema registra sus predicciones y nunca las usa. Comparas la latencia, la tasa de error y la distribución de predicciones con el modelo actual.
2. **Canary.** El modelo nuevo toma decisiones reales para una pequeña parte del tráfico, a menudo del 1 al 5 por ciento. Amplías esa parte por pasos y haces rollback cuando se rompe una salvaguarda.
3. **Prueba A/B.** Una división aleatoria de usuarios ve cada modelo. Mides la métrica de negocio con una prueba estadística, y necesitas suficiente tráfico y suficiente tiempo para ver la diferencia.

Cada etapa necesita un rollback que tome minutos. Mantén desplegada la versión antigua del modelo y cambia el tráfico mediante configuración. La fase de servido de LLM cubre los mismos tres patrones para modelos de lenguaje en la [lección de shadow y canary](../../../17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md) y la [lección de pruebas A/B](../../../17-infrastructure-and-production/21-ab-testing-llm-features/docs/en.md).

### Bucles de retroalimentación

Existe un bucle de retroalimentación cuando las decisiones del modelo cambian los datos que entrenan su siguiente versión. Sculley et al. enumeran los bucles de retroalimentación directos y ocultos entre las principales fuentes de deuda técnica en sistemas de ML. Tres casos comunes:

- **Las intervenciones ocultan la etiqueta.** Un modelo de churn envía ofertas, y las ofertas retienen a algunos usuarios. El mes siguiente, los usuarios de alto riesgo parecen leales, y el modelo reentrenado aprende que sus características no predicen churn.
- **Las acciones bloqueadas no tienen resultado.** Un modelo de fraude bloquea un pago, así que ese pago nunca recibe una etiqueta de contracargo. Los modelos reentrenados ven menos ejemplos de fraude de la región bloqueada.
- **La exposición limita la retroalimentación.** Un modelo de ranking muestra sus ítems superiores, así que solo esos ítems recolectan clics.

Las correcciones comparten una idea: conservar algunos datos en los que el modelo no influyó. Reserva un pequeño grupo aleatorio que nunca reciba la intervención. Da a una pequeña parte del tráfico una decisión aleatoria. Registra la puntuación y la decisión con cada ejemplo, para que el entrenamiento posterior pueda distinguir los datos influidos de los datos limpios.

### Modos de fallo y valores por defecto seguros

Cada parte del sistema falla tarde o temprano. Decide la acción por defecto para cada fallo en el diseño, no durante el incidente:

| Fallo | Resultado sin un plan | Valor por defecto seguro |
|---|---|---|
| El servicio de modelos agota el tiempo de espera | La petición falla | Usar la línea base heurística |
| El trabajo por lotes nocturno falla | Las puntuaciones se pierden o quedan obsoletas | Servir las últimas puntuaciones buenas durante un tiempo fijo, y después la regla |
| Falta una característica o está fuera de rango | El modelo puntúa una entrada errónea | Usar el valor por defecto documentado y registrar el evento |
| Entidad nueva sin historial | No existe puntuación | Usar la regla o el promedio poblacional |
| La distribución de puntuaciones cambia de repente | Decisiones erróneas a gran escala | Pausar las acciones automáticas y alertar a una persona |

La línea base heurística de tu sección de métricas es también el valor por defecto para la mayoría de los fallos, así que constrúyela primero.

### El documento de diseño

El documento de diseño registra cada decisión anterior en un solo lugar, antes de que empiece el entrenamiento. El verificador de esta lección puntúa una versión JSON del documento. Seis ítems bloquean una revisión, porque cada uno hace que el sistema sea inseguro o inútil:

| Sección | Pregunta que responde | Bloqueo |
|---|---|---|
| Problema | ¿Qué se predice, qué decisión la usa y por qué las reglas no bastan? | La decisión |
| Métricas | ¿Qué métricas offline, online, de negocio y de salvaguarda aplican? | La métrica de negocio |
| Líneas base | ¿Qué líneas base triviales, heurísticas y del sistema actual aplican? | Una línea base heurística o del sistema actual |
| Datos | ¿De dónde vienen las etiquetas, con cuánto retraso, y existe cada característica en el momento de la predicción? | Sin fuga de datos |
| Presupuestos y servido | ¿Qué límites de latencia, QPS pico, coste y obsolescencia aplican, y qué modo de servido se ajusta a ellos? | No |
| Despliegue | ¿Qué etapas de shadow, canary y A/B aplican, y cómo haces rollback? | Shadow o canary, más rollback |
| Bucles de retroalimentación | ¿Cómo puede el modelo cambiar sus propios datos futuros y qué mantiene los datos limpios? | No |
| Modos de fallo | ¿Cuál es la acción por defecto para cada fallo? | Un valor por defecto para cada fallo |
| Monitorización | ¿Qué vigilas después del lanzamiento? | No |

```figure
mlprod-serving-cost
```

## Constrúyelo

El código en `code/main.py` usa solo la biblioteca estándar. Tiene tres herramientas: un modelo de coste de servido, un comparador de líneas base y un verificador de documentos de diseño.

### Paso 1: Describe la carga de trabajo y los precios

Una carga de trabajo contiene los números de tráfico y los presupuestos. Un modelo de coste contiene los precios. Los precios son números redondos para el ejercicio, no cotizaciones de proveedores.

```python
@dataclass(frozen=True)
class Workload:
    name: str
    entities: int
    requests_per_day: int
    peak_qps: float
    max_staleness_hours: float
    latency_budget_ms: float


@dataclass(frozen=True)
class CostModel:
    batch_dollars_per_million: float = 0.40
    batch_job_hours: float = 1.0
    lookup_dollars_per_million: float = 0.25
    lookup_latency_ms: float = 4.0
    replica_dollars_per_hour: float = 0.50
    replica_qps: float = 200.0
    min_replicas: int = 2
    online_latency_ms: float = 35.0
```

### Paso 2: Pon precio al servido por lotes y online

Un trabajo por lotes debe terminar dentro del límite de obsolescencia. El tiempo entre ejecuciones es el límite menos el tiempo del trabajo. Cada ejecución puntúa cada entidad, independientemente de que alguien pida o no esa puntuación.

```python
def batch_plan(workload: Workload, costs: CostModel) -> ServingPlan:
    refresh_hours = workload.max_staleness_hours - costs.batch_job_hours
    if refresh_hours <= 0:
        return ServingPlan(
            "batch", False, math.inf, costs.lookup_latency_ms, math.inf, 0.0,
            "staleness limit is shorter than one batch job",
        )
    runs_per_day = 24.0 / refresh_hours
    predictions = workload.entities * runs_per_day
    dollars = (
        predictions / 1e6 * costs.batch_dollars_per_million
        + workload.requests_per_day / 1e6 * costs.lookup_dollars_per_million
    )
    ...
```

El servido online paga por suficientes réplicas para manejar el pico, con un mínimo de dos para disponibilidad:

```python
def online_plan(workload: Workload, costs: CostModel) -> ServingPlan:
    replicas = max(costs.min_replicas, math.ceil(workload.peak_qps / costs.replica_qps))
    dollars = replicas * costs.replica_dollars_per_hour * 24.0
    feasible = costs.online_latency_ms <= workload.latency_budget_ms
    ...
```

`choose_serving` conserva los planes que cumplen los límites de latencia y obsolescencia y devuelve el más barato. Devuelve `None` cuando ningún plan encaja, lo que te indica que debes cambiar los presupuestos.

### Paso 3: Compara un modelo con sus líneas base

El comparador puntúa el modelo y cada línea base con la misma métrica. Mide el lift contra la línea base más fuerte, no contra la más débil.

```python
def compare_to_baselines(
    y_true: list,
    model_pred: list,
    baselines: dict[str, list],
    metric,
    metric_name: str,
    higher_is_better: bool = True,
    min_lift: float = 0.02,
) -> BaselineReport:
    if not baselines:
        raise ValueError("a model needs at least one baseline")
    scores = {name: metric(y_true, pred) for name, pred in baselines.items()}
    pick = max if higher_is_better else min
    best_name = pick(scores, key=scores.get)
    model_score = metric(y_true, model_pred)
    lift = model_score - scores[best_name] if higher_is_better else scores[best_name] - model_score
    return BaselineReport(metric_name, {"model": model_score, **scores}, best_name, lift, min_lift)
```

La línea base heurística es una regla de una sola característica. `fit_rule` prueba cada valor de la característica como umbral sobre los datos de entrenamiento y conserva el umbral con el mejor F1. La demostración entrena una pequeña regresión logística sobre datos de churn sintéticos y la compara con tres líneas base.

### Paso 4: Puntúa un documento de diseño

Cada ítem de la lista de verificación tiene una clave, un peso, un indicador de bloqueo, un mensaje y una función de comprobación. Un ítem bloqueante tiene peso 2.

```python
CheckItem("decision", 2, True, "name the action that uses each prediction", lambda d: _text(d, "problem.decision")),
CheckItem("baselines", 2, True, "add a heuristic or current-system baseline", check_baselines),
CheckItem("no_leakage", 2, True, "confirm every feature exists at prediction time",
          lambda d: get_path(d, "data.features_available_at_prediction_time") is True),
CheckItem("serving_fit", 1, False, "pick a serving mode that meets the staleness, latency, and cost budgets",
          check_serving_fit),
```

`check_serving_fit` reutiliza el modelo de coste. Lee los números de la carga de trabajo del documento y pone precio al modo elegido. La comprobación falla cuando ese modo incumple el límite de obsolescencia, el presupuesto de latencia o el presupuesto de coste diario. Un documento que dice «batch» con un límite de obsolescencia de three minutos no: un límite de obsolescencia de tres minutos falla esta comprobación. El modelo de coste no tiene un plan híbrido, así que un documento que dice «hybrid» falla esta comprobación hasta que añadas ese plan en el Ejercicio 1.

`review_design_doc` suma los pesos de los ítems que pasan y divide por el total. El veredicto es «listo para revisión» solo cuando la puntuación alcanza 0.85 y ningún ítem bloqueante falla.

### Paso 5: Ejecútalo

```bash
python3 code/main.py
npx tsx code/main.ts
```

```console
nightly churn scores
  ok batch        $0.91/day      4 ms  1.0 runs per day over 2,000,000 entities
  ok online      $24.00/day     35 ms  2 replicas sized for 40 peak QPS
  choose: batch

feed ranking, 2-hour freshness
  ok batch       $48.50/day      4 ms  24.0 runs per day over 5,000,000 entities
  ok online      $24.00/day     35 ms  2 replicas sized for 120 peak QPS
  choose: online

=== Model versus baselines (churn, metric F1) ===
  model                    0.564
  days_idle > 12.8688      0.500
  random at base rate      0.232
  majority class           0.000
  model beats the strongest baseline (days_idle > 12.8688) by +0.064
```

La línea base mayoritaria puntúa 0 en F1, porque nunca predice churn. La regla ajustada es la competidora real. El modelo la supera por 0.064, así que el modelo se gana su lugar. Con características más débiles la regla puede ganar, y entonces la regla es el sistema correcto para desplegar.

La revisión del documento de diseño imprime el documento débil con seis ítems bloqueantes y el documento completo con una puntuación de 1.00. Pasa una ruta para revisar tu propio documento:

```bash
python3 code/main.py my_design_doc.json
npx tsx code/main.ts my_design_doc.json
```

## Úsalo

Cada parte del kit de herramientas se corresponde con herramientas que los equipos usan en producción.

**Líneas base.** scikit-learn proporciona las líneas base triviales como estimadores, así que encajan en el mismo pipeline que el modelo:

```python
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.metrics import f1_score

majority = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
base_rate = DummyClassifier(strategy="stratified", random_state=0).fit(X_train, y_train)
mean_value = DummyRegressor(strategy="mean").fit(X_train, y_reg_train)

print(f1_score(y_test, majority.predict(X_test)))
```

`most_frequent` corresponde a `majority_baseline`, y `stratified` corresponde a `base_rate_baseline`. scikit-learn no tiene una línea base heurística, porque la heurística proviene de tu dominio.

**Servido por lotes.** Un planificador de flujos de trabajo como Apache Airflow o Dagster ejecuta el trabajo de puntuación. El trabajo escribe las puntuaciones en una tabla de un data warehouse o en un almacén clave-valor como Redis o DynamoDB.

**Servido online.** Servidores de modelos como KServe, BentoML, NVIDIA Triton y TorchServe envuelven un modelo detrás de un endpoint HTTP o gRPC. Un servicio web sencillo con un modelo cargado también funciona para modelos pequeños.

**Despliegues.** Herramientas de Kubernetes como Argo Rollouts dividen el tráfico para lanzamientos canary. Plataformas de experimentos como GrowthBook y Statsig asignan usuarios a grupos A/B y calculan las estadísticas.

**Revisión de diseño.** Breck et al. publicaron el ML Test Score, una rúbrica de 28 pruebas y necesidades de monitorización para sistemas de ML en producción. Nuestro verificador es más pequeño. Plantea las preguntas de diseño que anteceden a esas pruebas.

## Lánzalo

Esta lección produce `outputs/skill-ml-design-review.md`. La skill revisa un documento de diseño de ML sección por sección y nombra primero los huecos bloqueantes. También comprueba la elección de servido con la aritmética de coste por lotes y online de esta lección.

## Ejercicios

1. Añade un plan híbrido a `choose_serving`. Puntúa a los usuarios conocidos por lotes y a los usuarios nuevos online. Compara su coste diario.
2. Cambia los datos de churn hasta que el modelo ya no supere a la regla. Reporta el cambio de coeficiente más pequeño que elimina el lift.
3. Añade un ítem `budgets.max_dollars_per_1k_predictions` a la lista de verificación. Escribe una prueba que falle sin él.
4. Escribe un documento de diseño JSON para una comprobación de fraude en pagos. Ejecuta el verificador y corrige cada ítem bloqueante.
5. Simula el bucle de retroalimentación del churn. Elimina las etiquetas de los usuarios que recibieron una oferta, reentrena y mide el cambio en F1.

## Términos clave

| Término | Lo que la gente dice | Lo que significa |
|------|----------------|----------------------|
| Tarea de ML | «Construye un modelo de churn» | Un objetivo de predicción, una entidad, un horizonte y la decisión que usa la predicción |
| Métrica offline | «La puntuación del modelo» | Una métrica calculada sobre datos pasados reservados antes del lanzamiento |
| Métrica online | «Los números en vivo» | Una métrica medida sobre tráfico real mientras el modelo corre |
| Métrica de negocio | «El objetivo» | El resultado de la empresa que la decisión debe cambiar, medido con un experimento |
| Métrica de salvaguarda | «No hacer daño» | Una métrica que no debe empeorar cuando el modelo nuevo se lanza |
| Línea base | «El modelo tonto» | Un predictor trivial, heurístico o del sistema actual que el modelo debe superar por un margen fijado |
| Inferencia por lotes | «Puntuaciones precalculadas» | Un trabajo programado puntúa cada entidad y almacena los resultados para consulta |
| Inferencia online | «Modelo en tiempo real» | El modelo puntúa cada petición cuando llega |
| Despliegue shadow | «Lanzamiento oscuro» | El modelo nuevo puntúa el tráfico real y nadie usa su salida |
| Lanzamiento canary | «Despliegue lento» | El modelo nuevo decide para una parte pequeña y creciente del tráfico, con un rollback preparado |
| Bucle de retroalimentación | «El modelo se entrena a sí mismo» | Las decisiones del modelo cambian los datos que entrenan su siguiente versión |

## Lecturas adicionales

- [Sculley et al., Hidden Technical Debt in Machine Learning Systems (NeurIPS 2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html): bucles de retroalimentación, entrelazamiento y los costes de sistema alrededor de un modelo
- [Google, Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml): reglas prácticas para el primer modelo, las métricas y la consistencia entre entrenamiento y servido
- [Breck et al., The ML Test Score (IEEE Big Data 2017)](https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/): 28 pruebas que miden la preparación para producción
- [Kohavi, Tang y Xu, Trustworthy Online Controlled Experiments (Cambridge University Press, 2020)](https://experimentguide.com/): cómo ejecutar pruebas A/B que dan respuestas correctas
- [Sato, Wider y Windheuser, Continuous Delivery for Machine Learning (2019)](https://martinfowler.com/articles/cd4ml.html): datos versionados, modelos y pipelines de despliegue
- [Google Cloud, MLOps: Continuous delivery and automation pipelines in machine learning](https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning): tres niveles de madurez para la automatización del entrenamiento y del servido