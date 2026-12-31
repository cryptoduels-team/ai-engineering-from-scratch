# Excluye la evidencia caducada en el momento de la consulta

**Etapa 4 de 4.** Python. Calcula unas 2 horas.

La frescura es un contrato del momento de la consulta además de una preocupación de la ingesta. Una tarea en segundo plano puede fallar, así que cada candidato debe cumplir el límite de antigüedad antes de ordenarse. Inyecta el reloj en lugar de llamar al reloj del sistema dentro de las pruebas, y rechaza las marcas de tiempo futuras en vez de tratarlas como extra frescas.

```figure
pj-rag-freshness-pipeline-4
```

## Alcance de la implementación

```python
def retrieve(documents,query,now,max_age=3600,k=3):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Reference 1](https://docs.python.org/3/library/os.html#os.replace).

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 3](../../03-snapshot/docs/en.md).

Después de la edición, una consulta debe devolver la política de 15 minutos y nunca el texto retirado de 60 minutos. La frescura se aplica al responder, aunque no se haya ejecutado ninguna tarea de ingesta desde la última instantánea.

```text
updated=200; now=210; max_age=60 -> age 10, eligible
updated=200; now=500; max_age=60 -> age 300, excluded
```

## Construye y revisa el resultado

Lee una instantánea confirmada para la consulta. Devuelve su versión y el hash del origen con cada resultado para que los llamadores puedan detectar citas obsoletas.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py rag-freshness-pipeline --stage 4 --path learning-artifacts/rag-freshness-pipeline
```

Cuando las etapas acumulativas pasen, ejecuta tu artefacto con la entrada de muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/rag-freshness-pipeline/cli.py ingest orchard-index.json projects/rag-freshness-pipeline/examples/before.json
python3 learning-artifacts/rag-freshness-pipeline/cli.py ingest orchard-index.json projects/rag-freshness-pipeline/examples/after.json
python3 learning-artifacts/rag-freshness-pipeline/cli.py query orchard-index.json tokens --now 210 --max-age 60
```

El importador espera el corpus completo, no un flujo de cambios parcial. POSIX flock coordina a los escritores locales; no es un bloqueo de base de datos distribuida. La recuperación es léxica y las marcas de tiempo de origen las proporciona el llamador.

## Qué investigar a continuación

¿Debería un documento con fecha futura recibir una antigüedad negativa y convertirse en el mejor resultado?
