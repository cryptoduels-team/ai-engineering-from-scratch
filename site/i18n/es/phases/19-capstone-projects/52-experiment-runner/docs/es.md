# Experiment Runner

> El bucle no es más honesto que sus mediciones. Construye el runner que toma una spec, la ejecuta en un subproceso aislado y emite un blob de métricas json en el que el evaluador puede confiar.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 19 Track A, lecciones 20-29
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Codificar un experimento como una spec tipada que el runner pueda serializar a un subproceso.
- Lanzar un subproceso con un timeout de reloj de pared duro y un límite de memoria blando, y exponer ambos como condiciones terminales.
- Capturar stdout, stderr y el blob de métricas estructurado en un único registro de resultado.
- Construir una tabla de ablación que barre un knob de configuración a la vez sobre una spec base fija.
- Mantener todos los resultados deterministas dada una semilla, de modo que el evaluador vea los mismos números entre ejecuciones.

## Por qué un subproceso

Un bucle de investigación ejecuta código que no es de confianza. La hipótesis vino de un muestreador, el script de experimento vino del mismo camino; tratar a cualquiera de los dos como seguro dentro del proceso es invitar a un crash que derribe al orquestador. Los subprocesos son el aislamiento más simple que ofrece el lenguaje: un proceso aparte, un espacio de direcciones independiente y un manejador de señales del lado del padre.

Este runner no implementa un sandbox completo. No hay cgroup, ni filtro seccomp, ni remapeo de namespaces. Lo que sí tiene es un timeout de reloj de pared, un bucle de sondeo para el crecimiento de memoria y una ruta de kill que termina el proceso cuando se alcanza cualquiera de los dos límites. Ese es el contrato de ejecución que extiende todo sandbox más elaborado. La lección mantiene el contrato lo bastante pequeño para leerlo de una sentada.

## La estructura de ExperimentSpec

```text
ExperimentSpec
  spec_id        : str            (id estable, "exp_001")
  hypothesis_id  : int            (enlace de vuelta a la cola de la lección 50)
  script_path    : str            (ruta del script de python a ejecutar)
  config         : dict           (pasado al script como un único arg json)
  seed           : int            (semilla determinista del experimento)
  wall_timeout_s : float          (timeout duro, se mata al excederlo)
  memory_cap_mb  : int            (límite blando, sondeado; se mata al excederlo)
  metric_keys    : list[str]      (qué campos leerá el evaluador)
```

El script vive en disco; el runner escribe la config en una ruta de archivo temporal que el script lee. Se espera que el script imprima en stdout una única línea json cuyas claves sean un superconjunto de `metric_keys`. Cualquier otra cosa en stdout se captura, pero el parser de métricas la ignora.

```figure
cg-runner-limits
```

## Arquitectura

```mermaid
flowchart TD
    A[ExperimentSpec] --> B[serializar configuración a archivo temporal]
    B --> C[lanzar subproceso]
    C --> D[tuberías stdout / stderr]
    C --> E[temporizador de reloj de pared]
    C --> F[sondeador de memoria]
    E -- excedido --> K[matar proceso]
    F -- excedido --> K
    D --> P[analizar línea json final]
    K --> R[resultado con terminal=timeout u oom]
    P --> R[resultado con métricas]
    R --> O[ExperimentResult]
```

El runner es una sola clase con un único método principal. El poller es un pequeño hilo que se despierta una vez por cada intervalo de sondeo y lee el equivalente de `psutil` del subproceso desde el sistema de archivos proc cuando está disponible, recurriendo a un no-op cuando la plataforma no lo expone.

## Por qué un límite blando de memoria

Los límites de memoria duros necesitan `resource.setrlimit` y solo funcionan en POSIX. La lección incluye un enfoque portable: sondear el resident set size desde la plataforma y matar el subproceso si excede el límite. El límite es blando porque el poller tiene un intervalo distinto de cero; un proceso puede dispararse por encima del límite entre sondeos y luego volver a bajar. El runner registra el RSS máximo observado para que el evaluador vea lo cerca que quedó la ejecución del límite.

En sistemas sin soporte de inspección de procesos, el poller registra una advertencia una única vez y se desactiva. El timeout de reloj de pared sigue aplicándose. Las pruebas de la lección cubren ambos caminos.

## Captura de stdout y stderr

El runner lee ambas pipes drenadas al completarse. Stdout se escanea línea por línea; la última línea que se parsea como json con todos los `metric_keys` requeridos se toma como el blob de métricas. Las líneas json anteriores se conservan en el resultado como `intermediate_metrics`; el evaluador puede usarlas para las curvas de aprendizaje.

Stderr se captura verbatim en el resultado. El runner nunca lanza una excepción ante un código de salida distinto de cero; en su lugar, registra ese código en el resultado. Cualquier salida distinta de cero se etiqueta como `"crash"` incluso cuando el script imprimió métricas, de modo que el evaluador trata las ejecuciones parciales como fallos por defecto.

## Tabla de ablación

```python
def ablate(base: ExperimentSpec, knob: str, values: list[Any]) -> list[ExperimentSpec]:
    ...
```

Dada una spec base y un nombre de knob, el helper devuelve una spec por valor con `config[knob]` sobrescrito. Cada spec obtiene un `spec_id` derivado (`f"{base.spec_id}_{knob}_{value}"`). El runner incluye un `AblationRunner` que las ejecuta en orden y devuelve un `AblationTable` indexado por valor de knob.

Por qué un knob a la vez. Los barridos factoriales completos crecen exponencialmente y producen resultados que el evaluador no puede interpretar. Un knob a la vez produce un eje limpio que el evaluador puede graficar. La lección admite los barridos multi-knob solo como ablaciones de knob único repetidas, compuestas por el llamador.

## Determinismo

Cada spec lleva una semilla. El runner pasa la semilla al script a través del dict de config (`config["__seed"] = spec.seed`). Los scripts de experimento simulados en `code/experiments/` respetan la semilla y producen métricas idénticas entre ejecuciones. El evaluador de la lección cincuenta y tres depende de esto; sin determinismo, una "regresión" podría ser una inicialización aleatoria distinta.

## El script de experimento simulado

La lección incluye un script de experimento: `code/experiments/sparsity_experiment.py`. Es un script real que lee su archivo de config, simula una pequeña ejecución de entrenamiento con un pase aleatorio de numpy e imprime un blob de métricas json. El script respeta un knob `sleep_s` para probar timeouts y un knob `allocate_mb` para probar el poller de memoria.

La simulación no entrena nada real. Es un cálculo numérico que imita la forma de un bucle de entrenamiento: una curva de pérdida, una perplejidad final y un tiempo de reloj de pared. El objetivo de la lección es el runner, no la simulación. Un script de experimento real importaría un modelo.

## Estructura del resultado

```text
ExperimentResult
  spec_id              : str
  hypothesis_id        : int
  exit_code            : int
  terminal             : "ok" | "timeout" | "oom" | "crash"
  wall_time_s          : float
  peak_rss_mb          : float | None
  metrics              : dict
  intermediate_metrics : list[dict]
  stdout_tail          : str
  stderr_tail          : str
```

El evaluador lee primero `metrics` y `terminal`. Si terminal es cualquier cosa distinta de `"ok"`, el experimento cuenta como una ejecución fallida y el veredicto del evaluador es automático. En caso contrario, las métricas pasan por la prueba de significancia.

## Cómo leer el código

`code/main.py` define `ExperimentSpec`, `ExperimentResult`, `ExperimentRunner`, `AblationRunner` y una demo determinista. La gestión de subprocesos es una sola clase. El poller de memoria es un pequeño hilo. El helper de ablación es una única función.

`code/experiments/sparsity_experiment.py` es el experimento simulado que se usa en las pruebas. Lee la ruta de su archivo de config desde argv y escribe una única línea de métricas json al completarse.

`code/tests/test_runner.py` cubre el camino de éxito, el camino de timeout, el camino de crash, la tabla de ablación y la comprobación de determinismo entre dos ejecuciones.

## Dónde encaja esto

La lección cincuenta genera la hipótesis. La lección cincuenta y uno filtra todo lo que la literatura ya resolvió. La lección cincuenta y dos ejecuta el experimento con lo que queda. La lección cincuenta y tres lee el resultado, ejecuta la prueba de significancia y escribe el veredicto que el orquestador guarda asociado al id de la hipótesis.