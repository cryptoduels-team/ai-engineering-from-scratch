# Resuelve las dependencias antes de ejecutar

**Etapa 3 de 4.** Typescript. Calcula unas 2 horas.

Usa un recorrido en profundidad con conjuntos separados de nodos activos y visitados. La pertenencia a activos detecta un ciclo; la pertenencia a visitados evita la ejecución duplicada en un diamante. Valida los requisitos de permisos tanto en las dependencias como en la habilidad seleccionada. Emite las dependencias antes que sus consumidores y rechaza los ids de dependencia desconocidos en lugar de omitir trabajo en silencio.

El límite de esta etapa es `plan`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta cada etapa contra el mismo espacio de trabajo.

```figure
pj-skill-router-3
```

## Caso resuelto de Orchard

Antes de programar, revisa [Objetos y tipos en TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Diseño de esquemas de herramientas](../../../../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md). Completa primero la [etapa 2](../../02-score/docs/en.md).

Seleccionar release-review requiere primero check-tests. Un recorrido en profundidad emite las dependencias antes que la habilidad seleccionada y valida los permisos en todo el grafo. Una dependencia denegada bloquea el plan completo.

```text
release-review requires check-tests
allowed=[read]
plan=[check-tests,release-review]
```

## Construye y revisa el resultado

Rastrea los conjuntos de activos y visitados por separado: los activos encuentran ciclos, los visitados impiden la ejecución repetida. No agregues un padre antes que sus dependencias.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-router --stage 3 --path learning-artifacts/skill-router
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué ocurriría si check-tests requiriera en secreto un permiso de red?
