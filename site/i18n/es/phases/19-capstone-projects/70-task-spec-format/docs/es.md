# Formato de la especificación de tareas

> Un harness de evaluación solo es tan bueno como el contrato que sus tareas honran. Congela la forma del JSONL y el vocabulario de métricas antes de escribir una sola función de puntuación.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fundamentos de la Fase 19 Track B
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Definir un esquema de registro de tareas JSONL que cubra aritmética, opción múltiple, ejecución de código, clasificación y resumen de texto libre en una única forma.
- Fijar un vocabulario cerrado de nombres de métricas para que las lecciones posteriores (71-73) puedan despachar sobre un único campo.
- Especificar los ejemplos few-shot y las reglas de post-procesado como parte de la tarea, no del runner, para que el mismo prompt produzca el mismo target en todos los modelos.
- Implementar un validador estricto que rechace los registros mal formados antes de que lleguen al runner.
- Entregar un conjunto de fixtures de 10 tareas que ejerza cada rama de la especificación para que el validador tenga algo real que procesar.

```figure
ci-task-spec-gate
```

## Por qué una especificación congelada

Una base de código de investigación acumula scripts de evaluación más rápido de lo que acumula tests. A los seis meses, cada notebook tiene su propia forma de JSON, cada métrica está reimplementada dos veces y nada puede compararse entre ejecuciones. La solución es aburrida. Elige un esquema. Escribe un validador. Rechaza todo lo demás. Eso es lo que hace esta lección.

La forma toma ideas de los harnesses estilo BIG-bench, HELM y lm-eval, pero los nombres de los campos son nuestros. Cada campo tiene un único propietario. El runner lee la tarea. La métrica lee los targets. El paso de post-procesado normaliza la generación. Ningún campo es mutable a mitad del pipeline.

## La forma del registro

Una tarea es un objeto JSON en una sola línea. El harness lee `tasks.jsonl` y valida cada línea de forma independiente. Una línea defectuosa aborta ese registro, no la ejecución.

```json
{
  "task_id": "arith_001",
  "category": "arithmetic",
  "prompt": "Compute the result. Question: 17 + 24\nAnswer:",
  "targets": ["41"],
  "metric_name": "exact_match",
  "few_shot_examples": [
    {"prompt": "Question: 2 + 2\nAnswer:", "completion": "4"}
  ],
  "post_process": "strip_whitespace",
  "metadata": {"difficulty": "easy"}
}
```

Los campos obligatorios son `task_id`, `category`, `prompt`, `targets`, `metric_name`, `post_process`. `few_shot_examples` y `metadata` son opcionales. Los campos de nivel superior desconocidos fallan la validación.

## Reglas de los campos

`task_id` es una cadena sin espacios en blanco. El validador exige unicidad en todo el archivo.

`category` es uno de `arithmetic`, `mcq`, `code_exec`, `classification`, `summary`. La categoría restringe qué par de métrica y post-procesado es legal. Una tarea `code_exec` debe usar `metric_name = code_exec` y una tarea `mcq` debe usar `metric_name = exact_match` contra un target de una sola letra.

`prompt` es una cadena no vacía. El validador prohíbe los espacios en blanco finales y rechaza los registros que ya contienen un bloque few-shot en el cuerpo del prompt. El renderizado few-shot ocurre en el runner, no en el autor.

`targets` es una lista no vacía de cadenas. Para `exact_match`, cualquier elemento que coincida cuenta. Para `f1` y `rouge_l`, gana el target con la puntuación más alta. Para `mcq`, la lista contiene exactamente un elemento.

`metric_name` es uno de `exact_match`, `f1`, `bleu_4`, `rouge_l`, `accuracy`, `code_exec`. El vocabulario es cerrado. Una métrica nueva requiere una lección nueva y una entrada nueva aquí.

`few_shot_examples` es una lista de pares `{prompt, completion}`. El validador limita la lista a ocho entradas para mantener los prompts acotados.

`post_process` es uno de `none`, `strip_whitespace`, `lower`, `extract_letter`, `extract_code_block`, `extract_first_line`. Cada regla tiene un único comportamiento determinista. El validador prohíbe combinar reglas.

## Comportamiento del validador

```mermaid
flowchart TD
    A[leer tasks.jsonl] --> B[analizar línea como JSON]
    B -->|error| Z[registrar error, continuar]
    B --> C[verificar campos obligatorios]
    C -->|faltante| Z
    C --> D[verificar tipos de campos]
    D -->|tipo incorrecto| Z
    D --> E[verificar par categoría-métrica]
    E -->|ilegal| Z
    E --> F[verificar unicidad de task_id]
    F -->|duplicado| Z
    F --> G[agregar al conjunto validado]
    Z --> H{¿más líneas?}
    G --> H
    H -->|sí| B
    H -->|no| I[devolver validados, errores]
```

El validador devuelve dos listas: registros validados y registros de error con la línea infractora, la regla violada y el campo responsable. El runner se niega a arrancar si la lista de errores no está vacía, salvo que se establezca el flag explícito `--allow-bad-tasks`.

## Renderizado few-shot

El runner concatena los ejemplos few-shot delante del prompt con una línea en blanco como separador. La misma ruta de código se ejecuta para todos los modelos, de modo que la única fuente de varianza es el propio modelo. Los autores escriben los ejemplos una vez, no una por proveedor.

```python
def render(task):
    parts = []
    for ex in task.get("few_shot_examples", []):
        parts.append(ex["prompt"] + " " + ex["completion"])
    parts.append(task["prompt"])
    return "\n\n".join(parts)
```

## Reglas de post-procesado

El paso de post-procesado se ejecuta después de la generación, antes de la métrica. Es determinista y sin estado.

- `none` devuelve la cadena sin cambios.
- `strip_whitespace` elimina los espacios en blanco iniciales y finales.
- `lower` convierte la cadena a minúsculas.
- `extract_letter` devuelve el primer carácter que coincide con `[A-E]`, usado para MCQ.
- `extract_code_block` devuelve el cuerpo del primer bloque delimitado con triple backtick, usado para code-exec.
- `extract_first_line` devuelve la primera línea no vacía, usado para la clasificación de resúmenes.

Una tarea que necesite una regla fuera de esta lista pertenece a una lección nueva.

## Lo que esta lección no hace

No puntúa. No llama a un modelo. No ejecuta código. Eso llega en las lecciones 71, 72 y 75. Esta lección congela el contrato que todas ellas honran.

El fixture de 10 tareas cubre dos ítems de aritmética, dos ítems de MCQ, dos ítems de code-exec, dos ítems de clasificación y dos ítems de resumen. El validador pasa en los 10. Un fixture separado (`tasks_bad.jsonl`) incumple todas las reglas y el validador devuelve exactamente esa cantidad de errores.

## Cómo leer el código

`main.py` define `TaskSpec`, `validate_task`, `validate_file` y un punto de entrada CLI. El cargador de fixtures es `load_fixtures`. Los helpers de renderizado y post-procesado viven junto a la validación para que el runner de la lección 75 importe un único módulo.

Lee `main.py` de arriba abajo. Después lee `code/tests/test_spec.py`. Los tests fijan cada regla de validación y cada comportamiento de post-procesado. La demo al final de `main.py` valida el fixture incluido e imprime un resumen.

## Para profundizar

Las suites de evaluación reales añaden categorías igual que los esquemas añaden columnas. La decisión sensata es negarse a añadir una categoría sin añadir también una métrica, una regla de post-procesado y al menos una tarea de fixture. Trata la especificación como una migración de base de datos. Cada cambio se revisa, se versiona y va acompañado de tests. El validador de esta lección es la puerta.