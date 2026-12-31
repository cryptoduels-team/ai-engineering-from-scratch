# Presenta la precisión, la cobertura y la exhaustividad de las fuentes

**Etapa 3 de 4.** Python. Calcula unas 2 horas.

Mantén separadas las métricas antes de combinarlas. La precisión mide el respaldo publicado, la exhaustividad de fuentes mide la selección esperada de evidencia y la cobertura de hechos mide si aparecen las frases clave. Un informe vacío tiene precisión cero, lo que impide que abstenerse parezca perfectamente exacto.

```figure
pj-report-judge-3
```

## Alcance de la implementación

```python
def score_report(text,evidence,expected_sources=(),facts=()):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Reference 1](https://www.rfc-editor.org/rfc/rfc8259).

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 2](../../02-support/docs/en.md).

Un informe vacío no tiene evidencia y puntúa cero. La exhaustividad y la cobertura de hechos requieren etiquetas; sin etiquetas no están disponibles, en lugar de ser perfectas automáticamente. Solo las afirmaciones respaldadas ganan exhaustividad de fuentes o cobertura.

```text
empty claims -> score 0, state no_evidence
3 lexical matches, no reference labels -> recall null, coverage null
score is computed only from available metrics
```

## Construye y revisa el resultado

Registra una sola vez las afirmaciones respaldadas y deriva de esa colección todas las métricas de evidencia respaldada. No dejes que una cita huérfana infle la exhaustividad de fuentes.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py report-judge --stage 3 --path learning-artifacts/report-judge
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué puede una puntuación de 100 en coincidencias léxicas convivir con una exhaustividad no disponible?
