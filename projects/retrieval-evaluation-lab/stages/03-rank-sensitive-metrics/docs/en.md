# Da más peso a los resultados útiles en las primeras posiciones

**Etapa 3 de 4.** Python. Calcula unas 2 horas.

La posición recíproca es la inversa de la posición del primer resultado relevante. La ganancia acumulada descontada normalizada usa cada acierto graduado, con ganancia 2^grade-1 y descuento log2(rank+1). Bajar un resultado fuerte de posición debería reducir el NDCG aunque la exhaustividad no cambie.

La lista ideal de resultados sale de todos los juicios ordenados por nota, truncados a k. Una ganancia ideal de cero da NDCG cero en lugar de una división entre cero.

```figure
pj-retrieval-evaluation-lab-3
```

Referencia principal: [Referencia técnica principal](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html).

## Caso resuelto de Orchard

Antes de codificar, revisa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 2](../../02-precision-and-recall/docs/en.md).

Coloca la evidencia más fuerte antes. Con ganancias 3 y 1, poner primero la fuente más débil reduce la ganancia descontada aunque el conjunto de documentos recuperados no cambie.

```text
ranking [release,restore]: DCG=1 + 7/log2(3)=5.4165
ideal [restore,release]: DCG=7 + 1/log2(3)=7.6309
NDCG=0.7098
```

## Construye y revisa el resultado

Usa ganancia 2^relevance-1 y descuento log2(rank+1). Normaliza contra la mejor ordenación de las etiquetas en el mismo corte.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py retrieval-evaluation-lab --stage 3 --path learning-artifacts/retrieval-evaluation-lab
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué debería devolver el NDCG si toda ganancia etiquetada es cero?
