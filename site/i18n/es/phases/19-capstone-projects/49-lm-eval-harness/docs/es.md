# Entorno de evaluación de modelos de lenguaje

> Un modelo que funciona bien en una tarea que no puedes definir es un modelo que funciona bien por accidente. El harness es la definición de la tarea, la métrica, el runner y el leaderboard, en una sola forma breve e intercambiable.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 19, lecciones 42 a 45
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Definir una tarea como un archivo JSONL con `prompt`, `targets`, `metric` y `extras` opcional por ejemplo.
- Implementar cinco métricas: coincidencia exacta, F1 de rouge-l, verificación ejecutable, opción múltiple y comprobación de subcadena.
- Construir un runner que agrupe por lotes los ejemplos de cada tarea y los envíe a un adaptador de modelo intercambiable.
- Emitir un JSON de leaderboard con puntuaciones por tarea, latencia y un promedio general reproducible.

## El problema

Cada semana aparece un modelo de lenguaje nuevo. La afirmación de marketing es que funciona bien. La pregunta honesta es: ¿bien en qué? La respuesta honesta es el leaderboard que escribiste tú mismo, porque el leaderboard del proveedor es el que ellos mismos han ajustado.

Sin un harness en tu repo comparas dos modelos por corazonada. Con un harness los comparas por puntuación sobre un conjunto fijo de tareas con una métrica fija, sobre una salida JSON que puedes comparar con diff. El harness es el contrato entre la ejecución de ayer y la de hoy. Sin él, las regresiones llegan a producción.

La trampa es sobreajustar el harness a un solo modelo. La solución es mantener fuera del harness toda decisión específica del modelo: el harness es lo bastante pequeño para leerse en quince minutos, las tareas son lo bastante pequeñas para incluirse en el repo, las métricas se escriben desde cero para que un colega pueda auditarlas, y el adaptador es el único lugar donde vive el código específico del modelo. Cambia el adaptador y el leaderboard se mueve; cambia las tareas y el leaderboard se mueve. Nada más debe moverse.

## El concepto

```mermaid
flowchart TD
  tasks[JSONL de tareas: prompt, targets, metric, extras] --> loader[load_all_tasks]
  loader --> runner[run_leaderboard]
  runner --> adapter[ModelAdapter.generate por lotes]
  adapter --> metrics[METRIC_FNS dispatch by name]
  metrics --> scores[puntuación por ejemplo]
  scores --> board[Tabla de posiciones: por tarea + global]
  board --> out[leaderboard.json]
```

### Especificación de tarea

Cada ejemplo es una línea JSONL:

```json
{"id": "arith-00", "prompt": "compute: 2 + 2", "targets": ["4"], "metric": "exact_match"}
```

Para las métricas que necesitan funciones auxiliares de puntuación, `extras` transporta los datos adicionales:

```json
{
  "id": "code-00",
  "prompt": "python: write a function f that doubles its input",
  "targets": ["ok"],
  "metric": "code_exec",
  "extras": {"io_pairs": [[1, 2], [3, 6]]}
}
```

Una tarea es un archivo `.jsonl` bajo `outputs/tasks/`. El nombre del archivo es el nombre de la tarea. Todos los ejemplos de un archivo comparten una métrica.

### Las cinco tareas fixture

| Tarea | Métrica | Qué prueba |
|------|--------|---------------|
| arithmetic | exact_match | Corrección a nivel de token sobre una respuesta determinista |
| summary | rouge_l | F1 de la subsecuencia común más larga frente a un resumen de referencia de una línea |
| code-exec | code_exec | Prueba ejecutable: la función predicha debe satisfacer una lista de pares entrada-salida |
| multiple-choice | multiple_choice | La primera letra de la predicción debe coincidir con una letra permitida |
| generation | substring_contains | El texto en forma libre debe contener al menos una subcadena objetivo |

### El contrato de la métrica

Toda métrica es una función desde `(prediction, targets, extras) -> float in [0.0, 1.0]`. El harness promedia las puntuaciones por ejemplo para obtener una puntuación de tarea y luego promedia las puntuaciones de las tareas para obtener el promedio general. Las funciones de métrica son muy pequeñas:

- `exact_match`: pasar a minúsculas, colapsar espacios en blanco, igualdad.
- `substring_contains`: la misma normalización, prueba de subcadena.
- `multiple_choice`: primer carácter en mayúsculas.
- `rouge_l`: longitud de la LCS dividida por las longitudes de predicción y referencia, F1 de precisión y recall.
- `code_exec`: ejecutar la predicción en un espacio de nombres restringido, invocar `f(x)` en cada par entrada-salida y contar las coincidencias.

La métrica code_exec ejecuta la predicción en un espacio de nombres de builtins reducido. La prueba de la lección comprueba que `import os` explota porque `os` no está en el espacio de nombres; no se puede acceder al sistema de archivos desde una predicción de código.

### El adaptador de modelo

```python
class ModelAdapter(Protocol):
    def generate(self, prompts: Sequence[str]) -> List[str]: ...
    @property
    def name(self) -> str: ...
```

El adaptador es el punto de intercambio. La lección incluye `ToyAdapter`, un emparejador de patrones determinista que devuelve la respuesta correcta para cada prompt de las cinco tareas fixture. Un adaptador real invoca al modelo y devuelve su salida. Al harness no le importa cuál.

### El runner

`run_task` procesa lotes de `batch_size` prompts a la vez y los envía a la función de métrica. `run_leaderboard` recorre todas las tareas y promedia. `write_leaderboard` emite JSON con una cadena de esquema para que los cambios futuros de formato no rompan silenciosamente los dashboards.

```mermaid
flowchart LR
  examples[N ejemplos] --> batches[lotes de tamaño B]
  batches --> adapter[adapter.generate]
  adapter --> per[puntuación por ejemplo 0..1]
  per --> avg[puntuación de la tarea]
  avg --> over[global = media de las puntuaciones de tareas]
```

```figure
eval-harness-matrix
```

## Constrúyelo

`code/main.py` es el artefacto ejecutable.

### Paso 1: sembrar las tareas fixture

`seed_fixture_tasks(target_dir)` escribe los cinco archivos `.jsonl`. La primera ejecución de `main.py` los siembra cuando el directorio está vacío.

### Paso 2: cargar las tareas

`load_all_tasks(task_dir)` lee cada `.jsonl` y devuelve un dict del nombre de la tarea a una lista de registros `Example`. Las líneas de comentario que empiezan con `#` y las líneas en blanco se omiten para que los colaboradores puedan anotar los archivos.

### Paso 3: implementar las métricas

Cada métrica es una función pequeña con una prueba unitaria. La suite de pruebas de la lección incluye 13 casos que cubren normalización, solapamiento parcial, ejecución de código y rechazo de código inseguro.

### Paso 4: escribir el runner

`run_task` itera los lotes y produce un `TaskResult` con puntuación, conteo de aciertos, conteo total y latencia. `run_leaderboard` recorre todas las tareas y produce un `Leaderboard` con el promedio general.

### Paso 5: emitir JSON

`write_leaderboard` serializa el leaderboard. El flag `--include-per-example` vuelca los registros por ejemplo para que puedas comparar con diff las predicciones contra la ejecución anterior cuando las puntuaciones se muevan.

Ejecútalo:

```bash
python3 code/main.py
npx tsx code/main.ts
```

El script siembra los fixtures en la primera ejecución, los puntúa con el adaptador de juguete (que acierta todos los fixtures) y escribe `outputs/leaderboard.json`. La puntuación general es 1.0 con el adaptador de juguete; la prueba del adaptador stub en `test_main.py` muestra que el mismo harness produce 0.0 cuando el adaptador no puede responder.

## Úsalo

Para conectar un modelo real, escribe un adaptador. La forma:

```python
class HttpAdapter:
    name = "vendor.v1"

    def __init__(self, endpoint, api_key):
        self.endpoint = endpoint
        self.api_key = api_key

    def generate(self, prompts):
        out = []
        for prompt in prompts:
            response = http_post(self.endpoint, prompt, self.api_key)
            out.append(response["text"])
        return out
```

Sustituye `ToyAdapter` por `HttpAdapter` al principio de `main()`. El harness, las tareas, las métricas y el leaderboard permanecen igual.

Tres patrones que aplicar al llevar el harness a un proyecto real:

- **Fija los archivos de tareas.** El leaderboard.json lleva el contenido de las tareas anclado por hash o lleva los archivos JSONL al lado; de lo contrario, la puntuación se mueve cuando se mueve el archivo de la tarea, y no puedes saber cuál.
- **Compara las predicciones con diff, no solo las puntuaciones.** El flag `--include-per-example` te permite ver qué dijo el modelo el día que la puntuación bajó.
- **Limita el tamaño del lote.** Los adaptadores reales tienen rate limits. Un tamaño de lote pequeño mantiene el harness compatible entre proveedores.

## Ponlo en producción

`outputs/skill-lm-eval-harness.md` contiene la receta: especificación de tarea en JSONL, cinco métricas, adaptador intercambiable, runner por lotes, JSON de leaderboard con cadena de esquema. Los archivos de tareas en `outputs/tasks/` son los fixtures; cópialos a un proyecto real como punto de partida.

## Ejercicios

1. Añade una sexta tarea con una métrica personalizada que escribas desde cero (solapamiento tipo BLEU, puntuación de referencias tipo BLEURT, cualquier cosa con un contrato claro).
2. Extiende `code_exec` para capturar stdout y aceptar una lista de stdouts esperados como targets.
3. Añade un comando de diff de leaderboards: dados dos archivos `leaderboard.json`, imprime qué tareas se movieron y cuánto.
4. Limita la latencia por ejemplo. Envuelve la llamada al adaptador en un timeout; añade una columna separada `timeouts` en el leaderboard.
5. Fija el contenido de las tareas con un sha256 en el leaderboard para que un lector futuro pueda verificar que puntuó las mismas tareas.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Especificación de tarea | "El formato de eval" | Archivo JSONL con prompt, targets, métrica y extras opcionales por ejemplo |
| Métrica | "Cómo puntuas" | Función de (predicción, targets, extras) a un float en [0, 1] |
| Adaptador | "El cliente del modelo" | Objeto con un método generate(prompts) -> list[str]; el único código específico del modelo |
| Leaderboard | "El marcador" | JSON con puntuaciones por tarea, conteos totales, latencia y un promedio general |
| Métrica de ejecución de código | "Ejecútalo y comprueba" | Ejecutar la predicción en un espacio de nombres restringido y comparar contra pares entrada-salida |

## Lecturas adicionales

- El lm-evaluation-harness original como referencia de producción, mucho más grande pero con la misma forma.
- El lighteval de HuggingFace como implementación alternativa del mismo contrato.
- La lección 46 de la Fase 19 cubre los patrones de acumulación de gradientes usados en el stack de entrenamiento que el harness puntúa.
- La lección 47 de la Fase 19 cubre el formato de checkpoint contra el que puntúas; fija el hash del checkpoint en el leaderboard.
- La lección 48 de la Fase 19 cubre el stack de entrenamiento distribuido que produjo el modelo bajo prueba.