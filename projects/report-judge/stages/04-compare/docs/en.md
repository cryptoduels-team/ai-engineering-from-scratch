# Compara revisiones emparejadas con intervalos de bootstrap

**Etapa 4 de 4.** Python. Calcula unas 2 horas.

Empareja las puntuaciones por id de pregunta y después remuestrea las diferencias. El emparejamiento controla el hecho de que algunas preguntas son más difíciles. El intervalo es descriptivo para la partición provista; un conjunto de datos diminuto no se vuelve fiable porque extraigas muchas muestras de bootstrap. La promoción también rechaza cualquier regresión por pregunta.

```figure
pj-report-judge-4
```

## Alcance de la implementación

```python
def compare(baseline,candidate,seed=7,samples=2000):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Reference 1](https://www.rfc-editor.org/rfc/rfc8259).

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 3](../../03-metrics/docs/en.md).

Compara las mismas preguntas antes y después de un cambio del informe. Una ganancia en preguntas fáciles puede ocultar una regresión dañina; conserva los deltas por pregunta junto al intervalo de bootstrap.

```text
baseline: q1=80,q2=70,q3=90
candidate: q1=85,q2=75,q3=60
deltas: +5,+5,-30; q3 remains a regression
```

## Construye y revisa el resultado

Remuestrea los deltas emparejados con una semilla determinista. El intervalo describe esta muestra etiquetada, no la exactitud factual de todo informe futuro.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py report-judge --stage 4 --path learning-artifacts/report-judge
```

Cuando las etapas acumulativas pasen, ejecuta tu artefacto con la entrada de muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/report-judge/cli.py projects/report-judge/examples/claims.json --out evidence-audit.json --html evidence-audit.html
```

El juez ofrece comprobaciones léxicas conservadoras de evidencia. El orden, los números y la negación exponen algunas coincidencias falsas; las paráfrasis todavía pueden rechazarse y otras coincidencias falsas permanecen. Las etiquetas de exhaustividad y cobertura ausentes son null. Ninguna puntuación automática demuestra la verdad.

## Qué investigar a continuación

¿Añadir una segunda copia de q1 crearía evidencia independiente?
