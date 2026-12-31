# Propón reglas solo con los errores de desarrollo

**Etapa 3 de 4.** Python. Calcula unas 2 horas.

Genera candidatos solo a partir de errores de la partición de desarrollo. Un token necesita apoyo repetido y una etiqueta inequívoca; eso impide que un nombre aislado o ejemplos contradictorios se conviertan de inmediato en política. La generación de candidatos nunca recibe los casos de retención. Propone un cambio en lugar de publicarlo.

```figure
pj-self-improving-skill-loop-3
```

## Alcance de la implementación

```python
def propose(development,rules,min_support=2):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Referencia 1](https://docs.python.org/3/library/hashlib.html).

## Caso resuelto de Orchard

Antes de codificar, revisa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Evaluación de modelos](../../../../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md). Completa primero la [etapa 2](../../02-skill/docs/en.md).

Propón solo desde los errores de desarrollo. invoice aparece en dos ejemplos de facturación y puede convertirse en una regla; un término usado tanto por ejemplos de facturación como de acceso es ambiguo. Mantén el texto de retención fuera de esta función.

```text
development: invoice wrong; invoice late -> billing
min_support=2 -> candidate terms=[invoice]
holdout: invoice missing -> used only after proposal
```

## Construye y revisa el resultado

Cuenta cada término una vez por caso y recopila todas las etiquetas asociadas. Exige una etiqueta única y suficiente apoyo independiente antes de proponerlo.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py self-improving-skill-loop --stage 3 --path learning-artifacts/self-improving-skill-loop
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué fallo causarían copias repetidas de un mensaje de desarrollo sin deduplicación?
