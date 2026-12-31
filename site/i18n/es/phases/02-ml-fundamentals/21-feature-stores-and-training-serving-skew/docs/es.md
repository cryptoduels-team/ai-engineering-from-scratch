# Feature stores y skew entre entrenamiento y servicio

> Una característica tiene una definición y dos lectores. El entrenamiento lee su histórico tal como estaba en el momento de cada etiqueta, y el servicio lee su último valor. Cuando los dos lectores no coinciden, el modelo ve entradas con las que nunca entrenó.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 2, Lecciones 08 (Feature Engineering), 13 (ML Pipelines), 15 (Time Series) y 19 (ML System Design)
**Tiempo:** ~100 minutos

## Objetivos de aprendizaje

- Describir el almacén offline, el almacén online, las entidades, los timestamps de evento y los TTL, y la función de cada uno
- Implementar un join point-in-time correcto y mostrar cómo un join naive copia valores futuros en los datos de entrenamiento
- Enunciar cuatro causas del skew entre entrenamiento y servicio: dos rutas de código, características desactualizadas, valores por defecto distintos y viaje en el tiempo
- Construir un registro de características en el que una sola definición alimenta tanto la ruta de entrenamiento como la de servicio
- Hacer backfill de una característica nueva sobre fechas pasadas sin leer datos posteriores a cada fecha
- Detectar el skew comparando las características de servicio registradas con la ruta de entrenamiento para la misma entidad y el mismo momento

## El problema

Un equipo construye un modelo de churn. Cada etiqueta indica si un usuario no hizo ninguna compra en los 30 días posteriores a un día de etiqueta. El equipo hace un join de las etiquetas con la tabla de características de usuario por `user_id` y entrena una regla sobre `days_since_last_purchase`. La precisión offline es 0.948.

Con tráfico real, el modelo rinde peor que una versión anterior y más simple. La tabla de características guardaba el valor más reciente de cada usuario, de semanas posteriores a los días de etiqueta. Un usuario cuya última compra fue el día 115 mostraba 60 días de inactividad en la instantánea del día 175, así que la característica contenía la respuesta. Mientras tanto, otro equipo reescribió las características de servicio en un servicio distinto. Su ventana de 30 días incluía un día extra, y su valor por defecto para un usuario nuevo era -1 en lugar de 365.

Ambos defectos tienen la misma causa. Entrenamiento y servicio calcularon "la misma característica" de dos maneras distintas. Esta lección construye las piezas de un feature store desde cero. Escribes un registro, un backfill, un join point-in-time, un almacén online con TTL y una comprobación de skew. La demo reproduce ambos defectos con números.

## El concepto

### Dos lectores de la misma característica

Entrenamiento y servicio piden las características con formas distintas:

| Propiedad | Entrenamiento (offline) | Servicio (online) |
|---|---|---|
| Pregunta | "¿Cuál era el valor para cada uno de los 10 millones de pares (entidad, tiempo)?" | "¿Cuál es el valor para esta única entidad ahora?" |
| Tiempo | Muchos puntos del pasado | El presente |
| Volumen | Millones de filas por trabajo | Una fila por petición |
| Latencia | Minutos son suficientes | Unos pocos milisegundos |
| Almacenamiento | Almacén offline: histórico completo con timestamps, en archivos columnares o un data warehouse | Almacén online: el último valor por entidad, en una base de datos clave-valor |

Un feature store mantiene ambos almacenes llenos a partir de un único conjunto de definiciones de características. La materialización es el trabajo que copia los últimos valores del almacén offline al almacén online.

```mermaid
flowchart LR
    R[Eventos sin procesar] --> D[Definiciones de características<br/>en el registro]
    D --> O[Almacén histórico<br/>con marcas de tiempo]
    O --> J[Unión con etiquetas<br/>según el instante de referencia]
    J --> T[Conjunto de entrenamiento]
    O --> M[Materializar]
    M --> N[Almacén en línea<br/>Último valor por entidad]
    N --> S[Solicitud de inferencia]
    S --> L[Características registradas]
    L --> K[Detección de discrepancias]
    J --> K
```

### Entidades, timestamps y TTL

Cuatro términos describen cada fila de característica:

- **Entidad.** La clave que describe una característica, como `user_id` o `card_id`.
- **Timestamp de evento.** El momento en que el valor se volvió cierto. Un recuento de compras "al día 14" tiene como timestamp de evento el día 14.
- **Timestamp de creación.** El momento en que el sistema escribió la fila. Un backfill que se ejecuta hoy escribe filas con timestamps de evento antiguos y un timestamp de creación nuevo.
- **TTL (time to live).** La edad máxima de un valor. Un valor más antiguo que el TTL cuenta como ausente, así que el lector usa el valor por defecto.

A un grupo de características con la misma entidad, fuente y TTL se le suele llamar feature view.

### Joins point-in-time correctos

Una fila de entrenamiento empareja una etiqueta con los valores de característica que existían en el momento de la etiqueta. El join point-in-time hace esto para cada etiqueta:

1. Busca las filas de característica de la misma entidad.
2. Conserva las filas cuyo timestamp de evento sea anterior o igual al timestamp de la etiqueta.
3. Toma la más reciente de esas filas.
4. Descártala si el timestamp de la etiqueta menos su timestamp de evento supera el TTL.

Este es un usuario, una etiqueta en el día 16 y filas semanales de característica:

| Día de la fila de característica | `purchases_30d` | Join point-in-time | Join naive por `user_id` |
|---|---|---|---|
| 7 | 4 | | |
| 14 | 3 | Seleccionada | |
| 21 | 1 | Futura | |
| 28 | 0 | Futura | Seleccionada |

La etiqueta pregunta si el usuario compra algo entre los días 17 y 46. La fila del día 28 ya cuenta los días sin compras posteriores al día de la etiqueta. Muestra 0 compras porque el usuario dejó de comprar, que es justamente el evento que la etiqueta mide. El join naive copia la respuesta a la entrada.

Por la misma razón dividimos los datos por tiempo en la lección de series temporales. Un join point-in-time aplica esa regla a cada fila en lugar de a un único punto de división.

### Causas del skew entre entrenamiento y servicio

Las Rules of Machine Learning de Google definen el skew entre entrenamiento y servicio como una diferencia entre el rendimiento durante el entrenamiento y el rendimiento durante el servicio. Nombran tres causas: un manejo de datos distinto en las dos pipelines, un cambio en los datos entre entrenamiento y servicio, y un bucle de retroalimentación. En las pipelines de características, cuatro causas concretas aparecen una y otra vez:

| Causa | Qué ocurre | Ejemplo de la demo |
|---|---|---|
| Dos rutas de código | Entrenamiento y servicio calculan la característica con código distinto | La ventana de servicio incluye el día `now - 30`, y la de entrenamiento no |
| Características desactualizadas | El valor que lee el servicio tiene una edad distinta del valor que usó el entrenamiento | El entrenamiento lee instantáneas semanales, y un servicio nuevo calcula valores frescos |
| Valores por defecto distintos | Las dos rutas rellenan un valor ausente de forma distinta | El entrenamiento usa 365 para "todavía sin compra", y el servicio usa -1 |
| Viaje en el tiempo | El entrenamiento lee un valor de después del momento de la etiqueta | El join naive lee la instantánea más reciente para cada etiqueta |

La regla #32 de la misma guía dice que se reutilice código entre la pipeline de entrenamiento y la pipeline de servicio siempre que sea posible. Un feature store sigue esa regla con una única definición que ambas rutas invocan.

### Un registro de características

El registro es el catálogo de definiciones de características. Cada entrada contiene un nombre, una entidad, una fuente, una transformación, una ventana, un valor por defecto, un TTL, un responsable, una versión y una descripción.

Dos reglas lo mantienen seguro:

- Ambas rutas leen la definición del registro. Ningún servicio guarda una copia privada de la transformación.
- Un cambio en una definición crea una versión nueva. La versión antigua permanece, así que los modelos antiguos conservan la característica con la que entrenaron.

### Backfills

Una característica nueva no tiene histórico, pero el entrenamiento necesita su valor en cada momento antiguo de etiqueta. Un backfill ejecuta la definición en cada fecha pasada y escribe una fila por entidad y fecha. Cada ejecución lee solo los eventos con timestamps anteriores o iguales a su fecha.

Los backfills cuestan cómputo que crece con el número de entidades por el número de fechas. También traen una fuga sutil. Un backfill que se ejecuta hoy escribe filas con timestamps de evento antiguos, pero puede leer datos que llegaron tarde o que se corrigieron después. Un join point-in-time estricto también comprueba que el timestamp de creación sea anterior o igual al momento de la etiqueta.

### Detección del skew

La regla #29 de la misma guía dice que se registren las características en el momento del servicio y que se usen en el entrenamiento. Incluso una pequeña muestra registrada permite comprobar la consistencia. Compara cada valor registrado con el valor que la ruta de entrenamiento produce para la misma entidad y el mismo momento. Para cada característica, informa de la proporción de discrepancias y de la diferencia absoluta media.

Para encontrar la causa, compara tres pares:

1. Lectura del almacén online frente al join de entrenamiento. Esto prueba el sistema completo y debería mostrar cero skew.
2. Cálculo fresco frente al join de entrenamiento. Esto aísla la desactualización.
3. Segunda ruta de código frente al cálculo fresco. Esto aísla las diferencias de código, como las ventanas y los valores por defecto.

```figure
mlprod-pit-join
```

## Constrúyelo

El código en `code/main.py` usa solo la biblioteca estándar. El tiempo es un número entero de días. Un trabajo por lotes semanal escribe instantáneas de características en los días 7, 14 y así sucesivamente hasta 175.

### Paso 1: Definiciones de características y el registro

Un `FeatureDefinition` guarda la transformación como datos: un agregado, una ventana y un valor por defecto. Su método `compute` nunca lee eventos posteriores a `as_of`.

```python
@dataclass(frozen=True)
class FeatureDefinition:
    name: str
    entity: str
    aggregate: str
    window_days: int | None
    default: float
    version: int = 1
    owner: str = "growth-team"
    description: str = ""

    def compute(self, events: list[Event], as_of: int) -> float:
        visible = [e for e in events if e.day <= as_of]
        if self.window_days is not None:
            visible = [e for e in visible if e.day > as_of - self.window_days]
        if self.aggregate == "count":
            return float(len(visible))
        if self.aggregate == "sum":
            return round(sum(e.amount for e in visible), 2)
        if self.aggregate == "days_since_last":
            return float(as_of - max(e.day for e in visible)) if visible else self.default
        raise ValueError(f"unknown aggregate {self.aggregate!r}")
```

`FeatureRegistry.register` acepta la misma definición dos veces, pero rechaza una definición distinta con el mismo nombre y versión. `fill_defaults` da a ambas rutas el mismo valor por defecto para un valor ausente.

Un modelo fija una definición con una referencia como `spend_30d@1`. `compute` y `fill_defaults` resuelven la referencia, y un nombre sin `@` lee la versión más reciente. Una referencia con `@` y sin número de versión lanza `ValueError`, así que una errata no puede leer la última versión sin aviso. La referencia es también la clave de cada fila almacenada, así que el backfill, el almacén online y la lectura de servicio usan todos la definición fijada.

### Paso 2: Backfill del almacén offline

```python
def backfill(registry: FeatureRegistry, names: list[str], events: list[Event], days: list[int]) -> list[FeatureRow]:
    rows = []
    for entity, entity_events in sorted(group_events(events).items()):
        for day in days:
            rows.append(FeatureRow(entity, day, registry.compute(names, entity_events, day)))
    return rows
```

La demo hace backfill de tres características para 299 usuarios en 25 días de instantánea, lo que da 7475 filas.

### Paso 3: El join point-in-time

Ordena las filas de cada entidad por día una sola vez. Para cada etiqueta, `bisect_right` encuentra la última fila anterior o igual al día de la etiqueta. La comprobación del TTL descarta una fila demasiado antigua.

```python
def point_in_time_join(labels: list[LabelRow], rows: list[FeatureRow], ttl_days: int | None = None) -> list[JoinedRow]:
    by_entity: dict[str, list[FeatureRow]] = defaultdict(list)
    for row in rows:
        by_entity[row.entity].append(row)
    days_index = {}
    for entity, entity_rows in by_entity.items():
        entity_rows.sort(key=lambda r: r.day)
        days_index[entity] = [r.day for r in entity_rows]
    joined = []
    for label in labels:
        days = days_index.get(label.entity, [])
        pos = bisect.bisect_right(days, label.day) - 1
        match = by_entity[label.entity][pos] if pos >= 0 else None
        if match is not None and ttl_days is not None and label.day - match.day > ttl_days:
            match = None
        joined.append(JoinedRow(
            label.entity, label.day, label.label,
            match.day if match else None, match.values if match else None,
        ))
    return joined
```

### Paso 4: Medir la fuga de un join naive

`naive_latest_join` hace el join solo por la entidad, así que devuelve la fila más reciente para cada etiqueta. La demo construye etiquetas en los días 100, 120 y 140 y ajusta una regla de una sola característica en cada conjunto de entrenamiento. Después prueba ambas reglas sobre etiquetas del día 145, con características point-in-time:

```console
  naive join used a snapshot from after the label day for 100% of rows
  offline accuracy, naive join: 0.948 (rule: idle > 53 days)
  offline accuracy, PIT join:   0.893 (rule: idle > 19 days)
  accuracy on day 145, trained with naive join: 0.763
  accuracy on day 145, trained with PIT join:   0.876
```

El join naive parece mejor offline, 0.948 frente a 0.893. Con datos nuevos es peor, 0.763 frente a 0.876. La característica con fuga movió el umbral ajustado de 19 a 53 días de inactividad.

### Paso 5: El almacén online y la materialización

El almacén online guarda una fila por entidad y rechaza las filas más antiguas que el TTL. `materialize` escribe solo las filas cuyo día es anterior o igual al momento del trabajo.

```python
class OnlineStore:
    def __init__(self, ttl_days: int):
        self.ttl_days = ttl_days
        self._latest: dict[str, FeatureRow] = {}

    def write(self, row: FeatureRow) -> None:
        current = self._latest.get(row.entity)
        if current is None or row.day >= current.day:
            self._latest[row.entity] = row

    def read(self, entity: str, now: int) -> dict[str, float] | None:
        row = self._latest.get(entity)
        if row is None or row.day > now or now - row.day > self.ttl_days:
            return None
        return dict(row.values)
```

Con un TTL de 10 días, una lectura en el día 145 devuelve la fila del día 140. Una lectura en el día 160, sin nueva materialización, devuelve los valores por defecto, porque la fila tiene 20 días de antigüedad.

### Paso 6: La comprobación de skew

`detect_skew` compara dos vistas indexadas por `(entity, day)`. Informa de la tasa de discrepancias y de la diferencia absoluta media por característica, y marca una característica cuando más del 1 por ciento de los valores difieren. Lanza `ValueError` cuando las dos vistas tienen claves distintas o no tienen claves. Una petición que falte puede ocultar skew, y una comprobación sin peticiones no muestra nada.

```python
def detect_skew(
    training: dict[tuple[str, int], dict[str, float]],
    serving: dict[tuple[str, int], dict[str, float]],
    features: list[str],
    tolerance: float = 1e-6,
    max_mismatch_rate: float = 0.01,
) -> list[SkewReport]:
    if set(training) != set(serving):
        raise ValueError(f"{len(set(training) ^ set(serving))} keys are in only one view: log and compare the same requests")
    if not training:
        raise ValueError("no requests to compare")
    keys = sorted(training)
    reports = []
    for feature in features:
        diffs = [abs(training[k][feature] - serving[k][feature]) for k in keys]
        mismatches = sum(1 for d in diffs if d > tolerance)
        rate = mismatches / len(keys)
        mean_diff = sum(diffs) / len(keys)
        reports.append(SkewReport(feature, len(keys), rate, mean_diff, rate > max_mismatch_rate))
    return reports
```

La demo registra peticiones en los días 141 a 150 y ejecuta las tres comparaciones de la sección de conceptos. El conjunto de peticiones incluye 20 usuarios nuevos sin histórico.

```bash
python3 code/main.py
npx tsx code/main.ts
```

```console
=== Skew checks on 383 logged requests, days 141 to 150 ===
  online store read  vs  training join (one definition, same snapshots)
    ok   days_since_last_purchase   mismatch   0.0%  mean |diff|    0.00
    ok   purchases_30d              mismatch   0.0%  mean |diff|    0.00
    ok   spend_30d                  mismatch   0.0%  mean |diff|    0.00
  fresh compute      vs  training join (staleness only)
    SKEW days_since_last_purchase   mismatch  83.0%  mean |diff|    2.77
    SKEW purchases_30d              mismatch  30.5%  mean |diff|    0.38
    SKEW spend_30d                  mismatch  37.1%  mean |diff|   16.77
  second code path   vs  fresh compute (code differences only)
    SKEW days_since_last_purchase   mismatch   5.5%  mean |diff|   20.07
    SKEW purchases_30d              mismatch  12.5%  mean |diff|    0.13
    SKEW spend_30d                  mismatch  12.5%  mean |diff|    5.09
```

Lee los tres bloques en orden:

- **Una definición, mismas instantáneas.** El almacén online y el join de entrenamiento leen las mismas filas materializadas, así que el skew es cero.
- **Desactualización.** Un valor fresco difiere de la instantánea semanal en la mayoría de las peticiones. Los datos más frescos no son automáticamente mejores aquí, porque el modelo aprendió de valores de hasta seis días de antigüedad.
- **Diferencias de código.** La segunda ruta de código difiere en el 12.5 por ciento de los recuentos de ventana, porque su ventana incluye un día extra. Difiere en `days_since_last_purchase` solo para usuarios nuevos, pero por una cantidad grande: -1 frente a 365.

## Úsalo

Feast es un feature store de código abierto. Cada pieza del código escrito desde cero tiene una contrapartida en Feast:

| Desde cero | Feast |
|---|---|
| `FeatureDefinition`, `FeatureRegistry` | `Entity`, `FeatureView` y `Field` en un repositorio de características, registrados con `feast apply` |
| Histórico de `FeatureRow` | Un almacén offline, por ejemplo un `FileSource` sobre archivos Parquet o una tabla de data warehouse |
| `point_in_time_join` con TTL | `store.get_historical_features(entity_df=..., features=[...])` |
| `materialize` | `feast materialize-incremental <end time>` |
| `OnlineStore.read` | `store.get_online_features(features=[...], entity_rows=[...])` |
| Comprobación del timestamp de creación | `created_timestamp_column` en la fuente y `filter_by_created_timestamp=True` |

Las definiciones tienen este aspecto. El código sigue el quickstart de Feast y no es necesario para ejecutar esta lección.

```python
from datetime import timedelta

from feast import Entity, FeatureView, Field, FileSource
from feast.types import Float32, Int64

user = Entity(name="user", join_keys=["user_id"])

user_activity_source = FileSource(
    name="user_activity_source",
    path="data/user_activity.parquet",
    timestamp_field="event_timestamp",
    created_timestamp_column="created",
)

user_activity = FeatureView(
    name="user_activity",
    entities=[user],
    ttl=timedelta(days=10),
    schema=[
        Field(name="purchases_30d", dtype=Int64),
        Field(name="spend_30d", dtype=Float32),
        Field(name="days_since_last_purchase", dtype=Int64),
    ],
    source=user_activity_source,
)
```

Entrenamiento y servicio leen entonces la misma feature view:

```python
from feast import FeatureStore

store = FeatureStore(repo_path=".")

training_df = store.get_historical_features(
    entity_df=labels_df,
    features=["user_activity:purchases_30d", "user_activity:days_since_last_purchase"],
    filter_by_created_timestamp=True,
).to_df()

online = store.get_online_features(
    features=["user_activity:purchases_30d", "user_activity:days_since_last_purchase"],
    entity_rows=[{"user_id": 42}],
).to_dict()
```

`labels_df` contiene una fila por etiqueta con `user_id`, `event_timestamp` y la etiqueta. La documentación de Feast indica que el TTL es relativo a cada timestamp del entity dataframe, no al momento de la consulta. Eso coincide con la comprobación del TTL en `point_in_time_join`. La misma página describe `filter_by_created_timestamp=True`, que evita que los valores de los backfills se filtren en los datos de entrenamiento. No todos los almacenes offline admiten esta opción. Un almacén sin soporte lanza un error en lugar de ignorarla.

Tecton, Hopsworks y los feature stores de las grandes plataformas de ML en la nube usan la misma división entre almacenes offline y online. Para la comprobación de skew, TensorFlow Data Validation puede comparar los datos de entrenamiento con los de servicio para detectar skew. Breck et al. describen el sistema de validación de datos en TFX, la plataforma de ML de extremo a extremo de Google, incluido el skew entre entrenamiento y servicio.

## Envíalo a producción

Esta lección produce `outputs/skill-feature-skew-audit.md`. La skill audita una pipeline de características en busca de viaje en el tiempo y de skew entre entrenamiento y servicio. Repasa el join, las definiciones, los valores por defecto, la frescura de cada ruta y el registro que necesita una comprobación de skew.

## Ejercicios

1. Cambia el intervalo de instantáneas de 7 días a 1 día. Vuelve a ejecutar la comparación de desactualización y explica el resultado.
2. Fija el TTL en 3 días. Cuenta las filas de entrenamiento que pierden sus características y reciben valores por defecto.
3. Añade un día de creación a `FeatureRow`. Haz que el join ignore las filas escritas después del día de la etiqueta.
4. Registra `spend_7d` como versión 2 de `spend_30d`. Hazle backfill e imprime ambas versiones desde el registro.
5. Corrige `legacy_serving_features` hasta que la tercera comprobación de skew pase. Enumera cada cambio.

## Términos clave

| Término | Lo que dice la gente | Lo que significa |
|------|----------------|----------------------|
| Feature store | "Una base de datos para características" | Un sistema que calcula características a partir de un conjunto de definiciones y las sirve al entrenamiento y al servicio |
| Almacén offline | "Los datos de entrenamiento" | El histórico completo de características con timestamps de evento, leído por los trabajos de entrenamiento y los backfills |
| Almacén online | "La caché de características" | El último valor por entidad, leído por la ruta de servicio en milisegundos |
| Entidad | "El ID" | La clave que describe una característica, como un usuario o una tarjeta |
| Timestamp de evento | "Cuándo ocurrió" | El momento en que un valor de característica se volvió cierto |
| Join point-in-time | "Un join as-of" | Un join que empareja cada etiqueta con la última fila de característica anterior o igual al momento de la etiqueta |
| TTL | "Caducidad" | La edad máxima de un valor de característica antes de que un lector lo trate como ausente |
| Materialización | "Sincronizar al online" | El trabajo que copia los últimos valores de características del almacén offline al almacén online |
| Backfill | "Calcular el histórico" | Ejecutar una definición de característica en fechas pasadas para crear su histórico |
| Skew entre entrenamiento y servicio | "Funcionaba offline" | Una diferencia entre las características o el comportamiento en entrenamiento y en servicio |

## Lecturas adicionales

- [Feast, Point-in-time joins](https://docs.feast.dev/getting-started/concepts/point-in-time-joins): semántica del TTL y el filtro por timestamp de creación
- [Documentación de Feast](https://docs.feast.dev/): feature views, almacenes offline, almacenes online y materialización
- [Google, Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml): las reglas sobre el skew entre entrenamiento y servicio, de la regla #29 a la #37
- [Breck et al., Data Validation for Machine Learning (SysML 2019)](https://research.google/pubs/data-validation-for-machine-learning/): validación de datos en Google, incluido el skew entre entrenamiento y servicio
- [Guía de TensorFlow Data Validation](https://www.tensorflow.org/tfx/guide/tfdv): comprobaciones de esquema, detección de skew y detección de drift
- [Sculley et al., Hidden Technical Debt in Machine Learning Systems (NeurIPS 2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html): dependencias de datos y deuda de pipelines en torno a un modelo