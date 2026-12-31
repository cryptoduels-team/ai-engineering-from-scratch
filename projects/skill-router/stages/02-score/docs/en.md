# Puntúa palabras y rutas del repositorio

**Etapa 2 de 4.** Typescript. Calcula unas 2 horas.

Otorga dos puntos por cada palabra clave coincidente y tres por cada ruta de archivo coincidente. Devuelve los motivos de la puntuación junto con la puntuación. Admita un asterisco dentro de un solo segmento de ruta y doble asterisco entre segmentos, escapa la puntuación de las expresiones regulares y rechaza rutas de archivo absolutas o que ascienden al directorio padre. `**/` coincide con cero o más directorios completos: `**/*.ts` coincide con `main.ts`, y `src/**/*.ts` coincide con `src/main.ts` y `src/lib/main.ts`. Normaliza las barras invertidas y rechaza tanto las rutas absolutas de unidad de Windows como las que empiezan por barra. Resuelve los empates por prioridad y después por id, para que el orden sea reproducible.

El límite de esta etapa es `matchPath, rank`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta cada etapa contra el mismo espacio de trabajo.

```figure
pj-skill-router-2
```

## Caso resuelto de Orchard

Antes de programar, revisa [Objetos y tipos en TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Diseño de esquemas de herramientas](../../../../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md). Completa primero la [etapa 1](../../01-catalog/docs/en.md).

La evidencia repetida no debe inflar una coincidencia. La petición de Orchard repite la misma ruta modificada, pero debe ganar su contribución de ruta solo una vez. Las palabras clave aportan dos puntos y las rutas distintas coincidentes aportan tres.

```text
keywords release,replicas -> 4 points
files deploy/orchard.yaml repeated twice -> 3 points
score=7, not 10
```

## Construye y revisa el resultado

Canoniza los separadores y deduplica antes de puntuar. Mantén los motivos alineados con la evidencia exacta contada.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-router --stage 2 --path learning-artifacts/skill-router
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Deberían contar como dos observaciones independientes dos reglas de ruta distintas que coinciden con un mismo archivo?
