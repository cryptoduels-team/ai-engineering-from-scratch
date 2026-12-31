# Evaluador de resultados

> El runner produjo números. El evaluador decide si esos números son una mejora, una regresión o ruido. Construye la ruta del veredicto que convierte las métricas en una conclusión de una línea.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 20-29 de la Fase 19, Track A
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Comparar una ejecución candidata contra una línea base usando mejora consciente de la dirección y un umbral fijo.
- Ejecutar una prueba t pareada desde cero sobre métricas por semilla e interpretar el valor p resultante.
- Normalizar métricas en escala logarítmica para que un informe posterior pueda combinarlas con métricas lineales.
- Emitir un veredicto por hipótesis que el orquestador pueda adjuntar a la cola de la lección cincuenta.
- Mantener cada paso puro para que las mismas entradas produzcan siempre el mismo veredicto.

## Por qué una prueba pareada

Un solo número del runner no dice si el cambio es real. La misma configuración con una semilla distinta da una perplejidad distinta. El cambio puede ser ruido. La comparación correcta es pareada: las mismas semillas con los mismos datos, ejecutadas una vez con el candidato y otra con la línea base. Cada semilla aporta una diferencia. La media de esas diferencias es el efecto. El error estándar de esas diferencias es el suelo de ruido.

La lección implementa la prueba desde cero. No hay `scipy.stats`. Las matemáticas son lo bastante pequeñas para leerse en una pantalla.

```text
diffs    = [a_i - b_i for i in seeds]
mean     = sum(diffs) / n
variance = sum((d - mean) ** 2 for d in diffs) / (n - 1)
t_stat   = mean / sqrt(variance / n)
df       = n - 1
p_value  = two_sided_p(t_stat, df)
```

El valor p de dos colas usa una función beta incompleta regularizada. La lección incluye una pequeña implementación que usa la fracción continua de Lentz. El conjunto son sesenta líneas de matemáticas de stdlib.

## Mejora consciente de la dirección

Algunas métricas mejoran cuando suben (exactitud, rendimiento). Otras mejoran cuando bajan (pérdida, perplejidad, tiempo de reloj). El evaluador lleva un campo `direction` en cada métrica.

```text
if direction == "higher_is_better":
    improvement = (candidate - baseline) / abs(baseline)
elif direction == "lower_is_better":
    improvement = (baseline - candidate) / abs(baseline)
```

La mejora lleva signo. Una mejora negativa sobre una métrica en la que más alto es mejor significa que el candidato es peor. La ruta del veredicto lee el signo y la magnitud en conjunto.

Un umbral plano (`improvement_threshold=0.02`, dos por ciento) decide si el cambio es lo bastante grande para considerarlo. Por debajo de ese valor el veredicto es "ruido" sin importar el valor p; al bucle no le interesan cambios que el usuario no podría medir.

```figure
cg-paired-verdict
```

## Arquitectura

```mermaid
flowchart TD
    A[candidato ExperimentResult] --> N[normalizar métricas]
    B[línea base ExperimentResult] --> N
    N --> I[mejora según dirección]
    N --> T[prueba t pareada]
    I --> V[ruta de veredicto]
    T --> V
    V --> O[Registro de veredicto]
    O --> Q[vincular a la cola de hipótesis]
```

El evaluador ejecuta tres cálculos independientes y los reúne en la ruta del veredicto. Cada cálculo es una función pura sin estado compartido.

## Normalización logarítmica

La perplejidad es exponencial en la pérdida. Una caída de 0.1 en la pérdida es una caída mucho mayor en la perplejidad. Comparar la perplejidad directamente entre dos configuraciones está bien, pero combinarla con métricas lineales en un único informe requiere normalización.

La lección normaliza cualquier métrica cuyo campo `scale` sea `"log"` tomando el logaritmo natural antes de calcular la mejora. El umbral se aplica entonces en el espacio logarítmico. Una caída de perplejidad de 32 a 28 se convierte en `log(32) = 3.466` frente a `log(28) = 3.332`. La mejora relativa sobre una métrica en la que más bajo es mejor es `(3.466 - 3.332) / 3.466 = 0.039`, que supera el umbral del dos por ciento.

```text
if scale == "log":
    a = log(candidate)
    b = log(baseline)
else:
    a = candidate
    b = baseline
```

Las métricas con `scale="linear"` (por defecto) se saltan la transformación. La misma ruta de código maneja ambas.

## Prueba pareada por semilla

El runner de la lección cincuenta y dos emite un blob final de métricas por ejecución. Para la prueba pareada el evaluador necesita un blob por semilla del candidato y uno por semilla de la línea base. El orquestador ejecuta el mismo experimento bajo ambas configuraciones sobre una lista de semillas y entrega al evaluador dos listas de registros `ExperimentResult`.

El evaluador los empareja por semilla (la semilla vive en `result.metrics["seed"]`) y recorre la métrica solicitada. Si las semillas no coinciden entre las dos listas, el evaluador lanza un `PairingError`. El orquestador debería volver a ejecutar.

## La estructura del veredicto

```text
Verdict
  hypothesis_id          : int
  metric                 : str
  direction              : "higher_is_better" | "lower_is_better"
  scale                  : "linear" | "log"
  candidate_mean         : float
  baseline_mean          : float
  improvement            : float       (signed, fraction; see direction rules)
  p_value                : float | None  (None if n < 2)
  significance_threshold : float
  improvement_threshold  : float
  verdict                : "improved" | "regressed" | "noise" | "failed"
  rationale              : str
```

La ruta del veredicto es una pequeña tabla de decisión:

```text
1. If any candidate result has terminal != "ok": verdict = "failed"
2. else if |improvement| < improvement_threshold:  verdict = "noise"
3. else if p_value is None or p_value > significance: verdict = "noise"
4. else if improvement > 0:                          verdict = "improved"
5. else:                                             verdict = "regressed"
```

Rationale es una frase de una línea, legible por humanos, que el orquestador puede registrar asociada al id de la hipótesis.

## Cómo leer el código

`code/main.py` define `MetricSpec`, `Verdict`, `Evaluator`, las funciones auxiliares del estadístico t y de la beta incompleta, y una demo determinista. La prueba t está implementada con matemáticas puras de stdlib; numpy se usa solo para leer la lista de métricas y calcular medias y varianzas.

`code/tests/test_evaluator.py` cubre la ruta de mejora, la ruta de regresión, la ruta de ruido (mejora pequeña), la ruta de ruido (n bajo), la ruta de fallo terminal, la ruta con normalización logarítmica, la prueba t frente a un valor de referencia conocido y el error de emparejamiento.

## Dónde encaja esto

La lección cincuenta produjo la cola de hipótesis. La lección cincuenta y uno filtró todo lo que la literatura ya había resuelto. La lección cincuenta y dos ejecutó el experimento con configuraciones candidata y de línea base a través de varias semillas. La lección cincuenta y tres lee esas ejecuciones y escribe el veredicto. El orquestador encadena las cuatro:

```text
for hypothesis in queue:
    literature = retrieval.search(hypothesis.text)
    if literature_settles(hypothesis, literature):
        attach(hypothesis, verdict="settled")
        continue
    candidates = runner.run_all(specs_for(hypothesis))
    baselines  = runner.run_all(baseline_specs_for(hypothesis))
    metric_spec = MetricSpec("perplexity", direction=LOWER, scale=LOG)
    verdict = evaluator.evaluate(hypothesis.id, metric_spec, candidates, baselines)
    attach(hypothesis, verdict)
```

Ese orquestador no está en esta lección; las cuatro lecciones se componen en él sin ningún pegamento más allá de las dataclasses que cada una define.