# Evalúa la versión candidata con datos independientes antes de adoptarla

**Etapa 4 de 4.** Python. Calcula unas 2 horas.

Compara la línea base y el candidato sobre los mismos casos reservados. Exige una ganancia agregada mínima y cero pérdidas en casos que antes eran correctos, y después identifica el candidato exacto con un digest. Esta puerta evalúa un artefacto; nunca reescribe ni despliega una skill de usuario. Ajustar repetidamente sobre el mismo conjunto de retención filtra información, así que rota un conjunto de evaluación genuinamente nuevo para las rondas posteriores.

```figure
pj-self-improving-skill-loop-4
```

## Alcance de la implementación

```python
def gate(holdout,baseline,candidate,min_gain=.05):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Referencia 1](https://docs.python.org/3/library/hashlib.html).

## Caso resuelto de Orchard

Antes de codificar, revisa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Evaluación de modelos](../../../../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md). Completa primero la [etapa 3](../../03-propose/docs/en.md).

Si la versión candidata supera la evaluación con los casos reservados, el sistema muestra su huella digital para que una persona la revise. Solo puedes activar esa versión si proporcionas la misma huella. El sistema guarda las nuevas reglas en un archivo con versión y conserva el anterior por si necesitas volver atrás. Las solicitudes de soporte publicadas son ejemplos, no casos de evaluación inéditos.

```text
baseline accuracy=0; candidate accuracy=1; no regression -> eligible
wrong digest -> no write
exact digest -> promote and retain .previous
```

## Construye y revisa el resultado

Vincula la aprobación al contenido serializado de las reglas y vuelve a calcular su huella antes de escribir el archivo. Una buena puntuación no sustituye la aprobación.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py self-improving-skill-loop --stage 4 --path learning-artifacts/self-improving-skill-loop
```

Cuando las etapas acumulativas pasen, ejecuta tu artefacto sobre la entrada de muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/self-improving-skill-loop/cli.py projects/self-improving-skill-loop/examples/support-cases.json --out experiment.json
```

El experimento propone reglas de enrutamiento deterministas a partir de los datos de desarrollo. Comprueba que los conjuntos de desarrollo y evaluación no compartan contenido ni grupos. Para activar las reglas, indica el destino con --promote-to y pasa a --approve-digest la huella exacta que aparece al superar la evaluación. Las reglas anteriores se conservan en <destination>.previous para que puedas restaurarlas manualmente. Solo un proceso debe escribir en el archivo.

## Qué investigar a continuación

¿Cómo congelarías la próxima retención antes de editar la skill de nuevo?

La opción `--dataset-audit audit.json` consume los registros versionados `partitions.train` y `partitions.test` del auditor de divisiones del conjunto de datos, conserva etiquetas y fuentes y vuelve a comprobar las fugas en local. `--export-skill orchard-routing` escribe un borrador nuevo de `SKILL.md` más `references/rules.json`; no instala ni activa el candidato.
