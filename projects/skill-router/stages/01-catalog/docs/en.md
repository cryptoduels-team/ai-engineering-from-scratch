# Analiza un catálogo de habilidades tipado

**Etapa 1 de 4.** Typescript. Calcula unas 2 horas.

Un manifiesto de habilidad declara un id, una descripción, palabras clave, patrones de ruta, prioridad, dependencias y permisos. Valida los arreglos y los números en tiempo de ejecución en lugar de confiar en un cast de JSON. La tokenización normaliza la puntuación y las mayúsculas y elimina las palabras repetidas, de modo que repetir un prompt no puede inflar su puntuación.

El límite de esta etapa es `parseSkill, tokens`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta cada etapa contra el mismo espacio de trabajo.

```figure
pj-skill-router-1
```

## Caso resuelto de Orchard

Antes de programar, revisa [Objetos y tipos en TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Diseño de esquemas de herramientas](../../../../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md).

Descubre una habilidad a partir del name y la description de su SKILL.md y luego lee routing.json como extensión local de enrutamiento. El nombre del directorio debe coincidir con el nombre de la habilidad. Los metadatos de enrutamiento no forman parte del formato portable de habilidades.

```text
skills/release-review/SKILL.md -> name release-review
routing.json -> keywords,paths,priority,requires,permissions
```

## Construye y revisa el resultado

Valida el registro fusionado con parseSkill. Rechaza los archivos de descubrimiento enlazados simbólicamente o demasiado grandes antes de analizarlos.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-router --init learning-artifacts/skill-router
python3 scripts/project_test.py skill-router --stage 1 --path learning-artifacts/skill-router
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué debería ocurrir cuando el directorio release-review declara el name publish?
