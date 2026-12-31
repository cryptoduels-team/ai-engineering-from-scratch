# Aprueba y selecciona reglas acotadas

**Etapa 3 de 4.** TypeScript. Planifica unas 2 horas.

Exige respaldo de sesiones independientes antes de una transición de aprobación explícita. Las reglas retiradas no pueden resucitar en silencio. Al ejecutarse el hook, incluye solo las reglas aprobadas que coincidan con el alcance actual o con el alcance global. Devuelve los ids de origen junto al texto de la regla inyectada para que quien usa pueda rastrear de dónde vino la guía persistente.

La frontera de esta etapa es `transition, hook`. Conserva intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

```figure
pj-workflow-hooks-3
```

## Caso Orchard resuelto

Antes de programar, repasa [tipos de objeto de TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Memoria y estado del repositorio](../../../../../phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md). Completa primero la [etapa 2](../../02-consolidate/docs/en.md).

La aprobación se aplica a un resumen exacto del candidato. Una segunda fuente puede cambiar ese resumen y forzar otra revisión. Retirar una regla la quita del contexto emitido mientras conserva su evidencia disponible para inspección.

```text
candidate -> inspect approval_digest
approve exact digest -> approved
emit orchard -> original rule + evidence
retire -> next emit omits rule
```

## Construye e inspecciona

Aplica juntos el estado y el filtrado por alcance. Nunca dejes que un candidato global o repetido con frecuencia se salte la aprobación explícita.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py workflow-hooks --stage 3 --path learning-artifacts/workflow-hooks
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Qué debería hacer la CLI cuando quien usa entrega el resumen de ayer después de que llegó evidencia nueva?
