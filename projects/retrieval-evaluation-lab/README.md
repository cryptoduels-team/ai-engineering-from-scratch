# Laboratorio de evaluación de recuperación

Un detective de regresiones de recuperación que revela qué evidencia se movió y por qué cambió el agregado.

Una clasificación es una lista ordenada de ids de documento únicos. La consulta de restauración de Orchard tiene evidencia graduada: un procedimiento de recuperación es más útil que una mención de paso en las notas de versión.

## Empieza con un espacio de trabajo de aprendiz

[Generación aumentada por recuperación](../../phases/11-llm-engineering/06-rag/docs/en.md), [Evaluación de modelos](../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md). Base del lenguaje: [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html).

Usa Python 3.10+ y su biblioteca estándar. Se requiere POSIX donde el proyecto usa bloqueos de archivo o supervisión de grupos de procesos.

```bash
python3 scripts/project_test.py retrieval-evaluation-lab --init learning-artifacts/retrieval-evaluation-lab
python3 scripts/project_test.py retrieval-evaluation-lab --stage 1 --path learning-artifacts/retrieval-evaluation-lab
```

## Ruta de construcción

1. [Valida clasificaciones y juicios graduados](stages/01-validate-rankings/docs/en.md)
2. [Calcula precisión y exhaustividad en k](stages/02-precision-and-recall/docs/en.md)
3. [Premia la evidencia útil cerca del principio](stages/03-rank-sensitive-metrics/docs/en.md)
4. [Compara sistemas consulta por consulta](stages/04-compare-systems/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/retrieval-evaluation-lab/cli.py projects/retrieval-evaluation-lab/examples/baseline.json projects/retrieval-evaluation-lab/examples/candidate.json projects/retrieval-evaluation-lab/examples/judgments.json --out retrieval-diff.json
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/retrieval-evaluation-lab` por `projects/retrieval-evaluation-lab/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

Las métricas se aplican a las etiquetas suministradas. Los documentos sin juzgar reciben ganancia cero y siguen contándose como no juzgados. Usa --fail-on-regression para devolver el código de salida 1 en cualquier consulta con un NDCG menor.

```bash
python3 scripts/project_test.py retrieval-evaluation-lab --all --solution --strict
python3 scripts/project_test.py retrieval-evaluation-lab --all --path learning-artifacts/retrieval-evaluation-lab --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

## Referencias principales

- [Referencia del mecanismo y de la API](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html)
