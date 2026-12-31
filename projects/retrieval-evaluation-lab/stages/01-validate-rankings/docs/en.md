# Valida las listas de resultados y los grados de relevancia

**Etapa 1 de 4.** Python. Calcula unas 2 horas.

La evaluación supone que un documento aparece una sola vez en una lista ordenada. Si el mismo documento relevante se repite, la precisión y la ganancia ingenuas pueden contarlo muchas veces. Valida los identificadores de la lista y las notas de relevancia antes de medir nada.

Las notas usan enteros de cero a tres. Los documentos ausentes se tratan como no puntuados y reciben ganancia cero, pero el informe final también los cuenta para que un etiquetado incompleto siga siendo visible.

```figure
pj-retrieval-evaluation-lab-1
```

Referencia principal: [Referencia técnica principal](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html).

## Caso resuelto de Orchard

Antes de codificar, revisa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md).

La lista de resultados contiene identificadores de documentos sin repetir, ordenados por relevancia. La consulta de restauración de Orchard tiene evidencia graduada: un procedimiento de recuperación es más útil que una mención de pasada en las notas de versión.

```text
judgments: restore=3, release=1, cafe=0
ranking: [release, restore, restore] -> duplicate error
```

## Construye y revisa el resultado

Valida las listas ordenadas y los juicios antes de puntuar. Mantén visibles los documentos no puntuados en lugar de suponer que se revisaron y resultaron irrelevantes.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py retrieval-evaluation-lab --init learning-artifacts/retrieval-evaluation-lab
python3 scripts/project_test.py retrieval-evaluation-lab --stage 1 --path learning-artifacts/retrieval-evaluation-lab
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué significa un juicio ausente cuando tu corpus acaba de ganar una nota nueva?
