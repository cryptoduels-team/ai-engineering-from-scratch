# Captura correcciones con procedencia

**Etapa 1 de 4.** TypeScript. Planifica unas 2 horas.

Exige un id de corrección, un id de sesión, un alcance, una regla y un extracto de origen. Normaliza el alcance conservando las mayúsculas de la regla y la evidencia de origen. Rechaza valores demasiado grandes y contenido con forma de credencial evidente. Esta heurística no es un escáner de secretos completo: quien llama debe redactar los datos de origen antes de la ingesta.

La frontera de esta etapa es `normalize, ingest`. Conserva intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

```figure
pj-workflow-hooks-1
```

## Caso Orchard resuelto

Antes de programar, repasa [tipos de objeto de TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Memoria y estado del repositorio](../../../../../phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md).

Una corrección es evidencia de una sesión concreta y un localizador de origen. Conserva las mayúsculas exactas de `API_KEY` en la regla; plegar mayúsculas convertiría una instrucción útil en una contradictoria.

```text
rule: Read API_KEY; never rename it to api_key.
scope: Orchard -> orchard
source locator: local:orchard/config.py:12
```

## Construye e inspecciona

Normaliza el alcance para la comparación, pero en la regla solo colapsa espacios. Rechaza datos con forma de credencial evidente antes de que entren en el almacén duradero.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py workflow-hooks --init learning-artifacts/workflow-hooks
python3 scripts/project_test.py workflow-hooks --stage 1 --path learning-artifacts/workflow-hooks
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Qué partes de un extracto de origen debe sanear quien llama antes de la ingesta?
