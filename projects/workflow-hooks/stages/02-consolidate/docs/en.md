# Cuenta sesiones independientes

**Etapa 2 de 4.** TypeScript. Planifica unas 2 horas.

Agrupa por alcance y por texto de regla con mayúsculas conservadas y espacios normalizados. Deduplica los ids de evento y rechaza un id reutilizado con contenido distinto. Cuenta sesiones únicas en lugar de eventos, para que la entrega repetida del hook no pueda promover una regla. Conserva cada id de origen unido al candidato y ordena la salida final para archivos reproducibles.

La frontera de esta etapa es `consolidate`. Conserva intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

```figure
pj-workflow-hooks-2
```

## Caso Orchard resuelto

Antes de programar, repasa [tipos de objeto de TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Memoria y estado del repositorio](../../../../../phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md). Completa primero la [etapa 1](../../01-corrections/docs/en.md).

La entrega repetida no es evidencia independiente. Dos correcciones distintas en una misma sesión siguen aportando una sola sesión de respaldo. Conserva extractos y localizadores con el candidato para que sus ids de origen sigan siendo resolubles más tarde.

```text
events a1,a2 from session A -> sessions=[A]
event b1 from session B -> sessions=[A,B]
rule remains candidate until approval
```

## Construye e inspecciona

Deduplica los ids de evento usando su contenido validado completo. La reutilización conflictiva de un id debe fallar en lugar de reemplazar la procedencia en silencio.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py workflow-hooks --stage 2 --path learning-artifacts/workflow-hooks
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Por qué las reglas sobre `API_KEY` y `api_key` deben seguir siendo candidatos separados?
