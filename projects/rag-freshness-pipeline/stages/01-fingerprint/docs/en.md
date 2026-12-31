# Normaliza documentos y calcula la huella del contenido

**Etapa 1 de 4.** Python. Calcula unas 2 horas.

La identidad y el contenido son claves distintas. Conserva el id del llamador mientras calculas el hash del contenido Unicode normalizado, para que las codificaciones equivalentes no provoquen indexación innecesaria. Las marcas de tiempo siguen siendo metadatos: cambiar una marca de tiempo no debe fingir que el contenido del documento cambió.

```figure
pj-rag-freshness-pipeline-1
```

## Alcance de la implementación

```python
def normalize(doc):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Reference 1](https://docs.python.org/3/library/os.html#os.replace).

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

La política de Orchard conserva el mismo id de documento cuando cambia su timeout. Normaliza el Unicode y los finales de línea antes de calcular el hash del cuerpo, y conserva la hora de actualización por separado. Una observación posterior de contenido sin cambios es un refresco, no una reescritura.

```text
id=orchard-auth
text: tokens expire after 60 minutes
updated: 100 -> 200
content hash: unchanged
```

## Construye y revisa el resultado

Calcula el hash de los bytes UTF-8 normalizados. No incluyas la marca de tiempo en la identidad del contenido.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py rag-freshness-pipeline --init learning-artifacts/rag-freshness-pipeline
python3 scripts/project_test.py rag-freshness-pipeline --stage 1 --path learning-artifacts/rag-freshness-pipeline
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué deberían dos versiones de café codificadas de forma distinta producir la misma huella?
