# Valida los casos antes de puntuar

**Etapa 1 de 4.** Python. Planifica unas 2 horas.

Un caso de evaluación necesita un id estable, un prompt y un pequeño conjunto de aserciones. Los ids duplicados sobrescriben en silencio la evidencia cuando los resultados pasan a ser un diccionario. Valida los ids y los tipos de aserción antes de reproducir cualquier respuesta.

Aquí las aserciones son comprobaciones literales de texto y comprobaciones de sintaxis JSON. Son útiles para detectar deriva de contrato, pero no pueden probar corrección factual ni tono. Separa esas limitaciones de lo que tu puerta realmente exige.

```figure
pj-prompt-regression-tester-1
```

Referencia principal: [Referencia técnica principal](https://docs.python.org/3/library/difflib.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Salidas estructuradas](../../../../../phases/11-llm-engineering/03-structured-outputs/docs/en.md).

Orchard debe devolver JSON y conservar un localizador de fuente. Mantén `format-json` y `source-link` como ids de caso distintos: son promesas separadas para quien llama. La casete calcula el hash de toda la lista de casos, incluidos los prompts y las comprobaciones, antes de comparar ejecuciones.

```text
case ids: [format-json, source-link]
checks: json; contains("source:")
repeat format-json -> reject before replay
```

## Construye e inspecciona

Construye un conjunto de ids mientras validas. Valida cada tipo de comprobación antes de buscar una respuesta grabada.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py prompt-regression-tester --init learning-artifacts/prompt-regression-tester
python3 scripts/project_test.py prompt-regression-tester --stage 1 --path learning-artifacts/prompt-regression-tester
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

Cambia solo la redacción del prompt. ¿Por qué debe dejar de coincidir el hash del caso anterior?
