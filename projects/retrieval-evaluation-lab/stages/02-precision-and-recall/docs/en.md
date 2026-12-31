# Calcula precisión y exhaustividad en k

**Etapa 2 de 4.** Python. Calcula unas 2 horas.

La precisión responde cuánto de la lista mostrada fue útil. La exhaustividad (recall) responde cuánta de toda la evidencia relevante conocida se recuperó. Estos denominadores son distintos.

Usa k como denominador de la precisión, incluso cuando un sistema devuelve menos de k resultados. Así penalizas de forma consistente las listas de resultados incompletas. Define la exhaustividad con relevancia vacía como cero e informa el recuento de juicios.

```figure
pj-retrieval-evaluation-lab-2
```

Referencia principal: [Referencia técnica principal](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html).

## Caso resuelto de Orchard

Antes de codificar, revisa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 1](../../01-validate-rankings/docs/en.md).

Con k=2, recuperar una nota relevante y una irrelevante da una precisión de 1/2. Si las etiquetas contienen dos notas relevantes, la exhaustividad también es 1/2. El denominador viene de un lugar distinto en cada métrica.

```text
ranking[:2]=[restore,cafe]
relevant labels={restore,release}
precision=1/2; recall=1/2
```

## Construye y revisa el resultado

Cuenta como relevantes las etiquetas de relevancia positivas, no solo las claves del mapa de juicios. Mantén el corte suministrado incluso cuando se devuelvan menos resultados.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py retrieval-evaluation-lab --stage 2 --path learning-artifacts/retrieval-evaluation-lab
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué puede aumentar k la exhaustividad mientras baja la precisión?
