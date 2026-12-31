# Planifica altas, bajas y cambios de contenido o metadatos

**Etapa 2 de 4.** Python. Calcula unas 2 horas.

Planifica todos los cambios antes de modificar el índice. Si un identificador anterior ya no aparece, elimina la entrada. Si cambia el hash, actualiza el contenido. Si el contenido sigue igual y solo cambian los metadatos, actualiza únicamente esos campos. Rechaza los identificadores duplicados: si eligieras uno sin avisar, el resultado dependería del orden de entrada.

```figure
pj-rag-freshness-pipeline-2
```

## Alcance de la implementación

```python
def diff(previous,incoming):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Reference 1](https://docs.python.org/3/library/os.html#os.replace).

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 1](../../01-fingerprint/docs/en.md).

La ingesta recibe una instantánea completa del corpus. La entrada de después sustituye una nota de respaldo retirada y edita la vigencia del token. Los ids ausentes deben eliminarse para que la evidencia obsoleta no siga siendo buscable.

```text
before ids: orchard-auth, retired-backup
after ids: orchard-auth, restore-runbook
update: orchard-auth; delete: retired-backup; insert: restore-runbook
```

## Construye y revisa el resultado

Construye el mapa de ids entrantes antes de decidir cualquier operación. Un id entrante duplicado es un error, no el que escribe el último gana.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py rag-freshness-pipeline --stage 2 --path learning-artifacts/rag-freshness-pipeline
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Cómo cambiaría el contrato si el importador recibiera solo un flujo de cambios parcial?
