# Compara sistemas consulta por consulta

**Etapa 4 de 4.** Python. Calcula unas 2 horas.

El promedio macro da a cada consulta el mismo peso, y evita que una consulta con cientos de juicios domine el benchmark. Conserva las métricas por consulta junto a la media para que las regresiones sigan visibles.

Exige que todas las consultas juzgadas aparezcan en cada sistema, incluida una lista ordenada explícitamente vacía cuando la recuperación falla. Descartar en silencio las consultas difíciles mejoraría el promedio sin mejorar la recuperación.

```figure
pj-retrieval-evaluation-lab-4
```

Referencia principal: [Referencia técnica principal](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html).

## Caso resuelto de Orchard

Antes de codificar, revisa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 3](../../03-rank-sensitive-metrics/docs/en.md).

El fixture de tres consultas suministrado mejora la recuperación de release y café, pero empeora la de restore. Ordena los deltas por consulta para que la evidencia de recuperación perdida aparezca antes que el agregado.

```text
release: improved
cafe: improved
restore: regressed
--fail-on-regression -> exit 1
```

## Construye y revisa el resultado

Alinea los sistemas por los identificadores de consulta de los juicios. Guarda los identificadores de la lista ordenada antes y después con cada delta; un número solo no identifica la fuente que se movió.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py retrieval-evaluation-lab --stage 4 --path learning-artifacts/retrieval-evaluation-lab
```

Cuando las etapas acumulativas pasen, ejecuta tu artefacto sobre la entrada de muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/retrieval-evaluation-lab/cli.py projects/retrieval-evaluation-lab/examples/baseline.json projects/retrieval-evaluation-lab/examples/candidate.json projects/retrieval-evaluation-lab/examples/judgments.json --out retrieval-diff.json
```

Las métricas se aplican a las etiquetas suministradas. Los documentos no juzgados reciben ganancia cero y siguen contados como no juzgados. Usa --fail-on-regression para devolver la salida 1 en cualquier consulta con NDCG más bajo.

## Qué investigar a continuación

¿Qué consulta merece revisión primero si el NDCG medio sube?
