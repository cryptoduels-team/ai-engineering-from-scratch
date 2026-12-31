# Analiza afirmaciones y referencias de cita

**Etapa 1 de 4.** Python. Calcula unas 2 horas.

Un analizador de citas identifica referencias sin decidir si son verdaderas. Deduplica los marcadores dentro de cada oración, conserva el texto de la afirmación e ignora los encabezados de Markdown. Esta gramática deliberadamente estrecha maneja un párrafo por línea; no pretende analizar Markdown ni abreviaturas arbitrarias.

```figure
pj-report-judge-1
```

## Alcance de la implementación

```python
def parse_claims(text):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Reference 1](https://www.rfc-editor.org/rfc/rfc8259).

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md).

Audita cada oración fáctica por separado. Orchard tiene un límite de reintentos con fuente y una afirmación de despliegue sin relación; un marcador válido no debe hacer aprobar todo el párrafo.

```text
Worker A invokes worker B [S1]. Retry limit is 99 [S2].
claim 1 -> cites [S1]
claim 2 -> cites [S2]
```

## Construye y revisa el resultado

Extrae los marcadores antes de quitarlos del texto de la afirmación. Deduplica los marcadores repetidos sin descartar la identidad de la oración.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py report-judge --init learning-artifacts/report-judge
python3 scripts/project_test.py report-judge --stage 1 --path learning-artifacts/report-judge
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué debería ocurrir cuando [S2] está ausente del mapa de evidencia?
