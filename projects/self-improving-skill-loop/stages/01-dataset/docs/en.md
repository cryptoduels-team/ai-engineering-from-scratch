# Divide los casos etiquetados sin que una identidad aparezca en ambos grupos

**Etapa 1 de 4.** Python. Calcula unas 2 horas.

Aplica un hash a cada id estable de caso para elegir una partición independiente del orden de los archivos. Una identidad duplicada se rechaza antes de la evaluación. La división es determinista, pero no promete recuentos de etiquetas perfectamente equilibrados; inspecciona ambas particiones y reserva la partición de evaluación antes de proponer reglas.

```figure
pj-self-improving-skill-loop-1
```

## Alcance de la implementación

```python
def split_cases(cases,holdout_fraction=.25):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Referencia 1](https://docs.python.org/3/library/hashlib.html).

## Caso resuelto de Orchard

Antes de codificar, revisa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Evaluación de modelos](../../../../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md).

La separación de retención debe seguir el contenido y los grupos, no solo los ids. Dos tickets con ids distintos pueden repetir el mismo mensaje de cliente. Normaliza el contenido y une los registros relacionados antes de asignar el componente a una partición.

```text
id d1: "Invoice wrong"
id h1: "INVOICE   wrong"
fingerprint equal -> one partition, or reject explicit split
```

## Construye y revisa el resultado

Une tanto las aristas de contenido duplicado como las aristas de grupo antes de hashear un componente. Rechaza las etiquetas en conflicto para un mismo contenido normalizado.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py self-improving-skill-loop --init learning-artifacts/self-improving-skill-loop
python3 scripts/project_test.py self-improving-skill-loop --stage 1 --path learning-artifacts/self-improving-skill-loop
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Pueden dos mensajes distintos de un mismo hilo de cliente tratarse con seguridad como ejemplos independientes?
