# Guarda el índice mediante una sustitución atómica

**Etapa 3 de 4.** Python. Calcula unas 2 horas.

Escribe la siguiente instantánea completa junto al destino, vacíala a disco y después reemplaza el destino de forma atómica. Una precondición de versión rechaza a los escritores obsoletos. El bloqueo hermano persistente usa POSIX flock para serializar los procesos escritores locales alrededor de la comprobación de versión y el reemplazo. El reemplazo atómico protege a los lectores de archivos parciales, no de toda carrera distribuida.

```figure
pj-rag-freshness-pipeline-3
```

## Alcance de la implementación

```python
def read_snapshot(path):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Reference 1](https://docs.python.org/3/library/os.html#os.replace).

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 2](../../02-changes/docs/en.md).

Dos procesos de ingesta pueden leer la versión 1 a la vez. Un bloqueo hermano persistente serializa sus comprobaciones de versión y sus escrituras de reemplazo. Solo uno puede confirmar con expected_version=1; el siguiente escritor debe releer.

```text
writer A expects 1 -> commits version 2
writer B expects 1 -> stale index version
index.json.lock remains as the stable lock inode
```

## Construye y revisa el resultado

En POSIX, mantén flock durante la lectura, la comparación, fsync y rename. Nunca desvincules el bloqueo después de liberarlo: los procesos en espera podrían bloquear archivos distintos.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py rag-freshness-pipeline --stage 3 --path learning-artifacts/rag-freshness-pipeline
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué ocurre si un proceso sale después de escribir el archivo temporal pero antes del rename?
