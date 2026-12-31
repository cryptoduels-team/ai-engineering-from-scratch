# Ejecutor de evaluación de extremo a extremo

> Cinco lecciones de fontanería, una lección para unirlas. El ejecutor lee la especificación de la tarea de la lección 70, llama a un modelo a través de un adaptador, puntúa con las lecciones 71 y 72, adjunta el informe de calibración de la lección 73 y emite la tabla de clasificación de la lección 74. La demo se autofinaliza.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fundamentos de Fase 19 Track B, lecciones 70 a 74
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Define una interfaz `ModelAdapter` que cualquier modelo (mock, local, API) pueda satisfacer con una superficie de métodos reducida.
- Ejecuta la evaluación sobre un archivo JSONL de fixture con ejecución de tareas en paralelo mediante un pool de workers.
- Compón la capa de métricas (exact_match, F1, BLEU-4, ROUGE-L, code_exec) con la capa de calibración en una sola pasada.
- Emite registros `EvalRun` por modelo y aliméntalos directamente al agregador de la tabla de clasificación.
- Genera tanto un informe JSON como una tabla markdown; se autofinaliza con código de salida cero en una ejecución limpia y con un código distinto de cero ante un fallo de validación o de ejecución.

```figure
eval-grid
```

## El pipeline

```mermaid
flowchart TD
    A[tasks.jsonl de la lección 70] --> B[validar]
    B --> C[renderizar prompts]
    C --> D[generar con adaptador de modelo]
    D --> E[post_process]
    E --> F{metric_name}
    F -->|exact_match/f1/bleu_4/rouge_l/accuracy| G[puntuación de la lección 71]
    F -->|code_exec| H[run_candidate de la lección 72]
    G --> R[registro de EvalRun]
    H --> R
    D --> S[confianza y nll por token]
    S --> T[CalibrationReport de la lección 73]
    R --> U[agregado de la lección 74]
    T --> V[bloque de calibración por modelo]
    U --> W[JSON de tabla de posiciones + markdown]
    V --> W
```

El ejecutor es el punto de integración. Cada lección de la 70 a la 74 posee un módulo que el ejecutor compone. El ejecutor no duplica ninguna lógica de esos módulos: los importa.

## La interfaz del adaptador

El adaptador es la costura entre el ejecutor y cualquier modelo. La interfaz es deliberadamente pequeña.

```python
class ModelAdapter:
    model_id: str

    def generate(self, prompt: str, task: TaskSpec) -> Generation: ...
```

`Generation` es una dataclass con:

- `text`: la salida en formato libre del modelo
- `confidence`: un float en `[0, 1]` que representa la probabilidad autoinformada por el modelo para la respuesta
- `token_nll`: suma opcional de log-verosimilitudes negativas sobre los tokens generados
- `token_count`: número opcional de tokens generados

Los adaptadores mock del ejecutor ofrecen tres variantes: `RuleBasedAdapter` (determinista, casi perfecto), `NoisyAdapter` (sobreconfiado, a menudo erróneo) y `BiasedAdapter` (bueno en una categoría, pésimo en otra). La demo ejecuta los tres sobre el fixture de la lección 70.

## Ejecución en paralelo

El ejecutor usa `concurrent.futures.ThreadPoolExecutor` para ejecutar las tareas en paralelo por modelo. Por defecto, el número de workers es el menor entre ocho y el número de tareas. Los hilos son suficientes porque el cuello de botella de las llamadas a modelos reales es la E/S de red. La ruta code-exec lanza su propio subproceso dentro de la tarea, y el executor solo programa la espera.

Para pruebas deterministas, el ejecutor expone `run_eval(adapters, tasks, parallel=False)` para que las pruebas puedan fijar el orden de ejecución.

## El bucle de puntuación en una sola pasada

Para cada tarea:

1. Renderiza el prompt (prefijo few-shot más el cuerpo del prompt).
2. Llama al adaptador y mide el tiempo de la llamada.
3. Posprocesa la generación según la regla de la tarea.
4. Despacha a la capa de métricas.
5. Construye un registro `EvalRun` con la puntuación y los metadatos de la métrica.
6. Añade el par `(confidence, correct)` al búfer de calibración.

La señal `correct` es `score >= 1.0` para las métricas de estilo exact_match (`exact_match`, `accuracy`, `code_exec`) y `score >= 0.5` para las métricas graduadas. El umbral reside en `_correct_from_score` y el ejecutor no expone ninguna anulación pública.

## Agregación

Una vez que cada tarea tiene un resultado, el ejecutor llama a `aggregate` y `pairwise_diffs` de la lección 74 y a `CalibrationReport.from_predictions` de la lección 73. La salida es un único sobre JSON:

```json
{
  "leaderboard": [...],
  "pairwise": [...],
  "calibration": {
    "model_id_a": {"ece": 0.04, "brier": 0.10, "populated_bins": 8, ...},
    ...
  },
  "summary": {
    "tasks": 10,
    "models": 3,
    "wall_seconds": 1.2
  }
}
```

El ejecutor también escribe una tabla markdown en stdout para que el usuario pueda pegar el resultado en una revisión de PR.

## Demo que se autofinaliza

La demo ejecuta tres adaptadores mock sobre las diez tareas del fixture de la lección 70. El tiempo de reloj debería situarse por debajo de diez segundos. El código de salida es cero en una ejecución limpia.

Los criterios de ejecución limpia son:

- Cada tarea validada según la lección 70.
- Cada tarea puntuada según las lecciones 71 y 72.
- El informe de calibración agregado según la lección 73 sin errores.
- La tabla de clasificación situó al adaptador basado en reglas estrictamente por encima del adaptador aleatorio.

Si alguno de esos criterios falla, el ejecutor termina con un código de salida distinto de cero y un error estructurado en el sobre JSON.

## Lo que esta lección no hace

No llama a un modelo real. No implementa un flujo de clave de API ni el manejo de límites de tasa. No implementa streaming ni generación parcial; el adaptador devuelve una generación por llamada. No hace reintentos ni caché. Esas responsabilidades residen en la capa del adaptador; el ejecutor es agnóstico respecto a las métricas y a los proveedores.

## Cómo leer el código

`main.py` es la integración. Importa los módulos de las otras cinco lecciones mediante un pequeño helper `_load_sibling` que los resuelve por ruta relativa. Las dataclasses `Generation`, `EvalReport` y `ModelAdapter` se definen localmente. Los adaptadores mock están al final del archivo.

Lee `main.py` de arriba abajo. Hojea los imports, luego mira `run_eval`, después `_score_one` y después los adaptadores. La demo del final es el punto de entrada.

Las pruebas en `code/tests/test_runner.py` fijan la interfaz del adaptador, el bucle de una sola pasada, la equivalencia entre la ejecución en paralelo y la secuencial, el búfer de calibración y la forma del sobre JSON.

## Para ir más allá

Este ejecutor es el punto de partida. Un sistema de evaluación de producción añade: una caché de resultados indexada por `(task_id, model_id, model_version)`, un registro de costes que lleva la cuenta de dólares y tokens por ejecución, una capa de reintentos que aplica backoff ante los límites de tasa, una política de muestreo para tareas pass-at-k y un formato de salida en streaming para suites largas. Cada uno de ellos es una única responsabilidad que envuelve al ejecutor sin cambiar las capas de métricas ni de agregación. Esa separación es el propósito del contrato.

Añade un adaptador para un proveedor real cuando tengas los mocks funcionando. Elige uno con un nivel gratuito, escribe treinta líneas de código pegamento y observa cómo se ilumina la tabla de clasificación. Después añade el segundo proveedor y deja que el harness haga el trabajo.