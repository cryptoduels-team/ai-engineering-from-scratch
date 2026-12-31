# Traduce los metadatos y calcula el hash del contenido

**Etapa 2 de 4.** Typescript. Calcula unas 2 horas.

Mantén un solo cuerpo de instrucciones mientras regeneras una pequeña cabecera de metadatos entrecomillada. Conserva las referencias byte a byte. Calcula un digest SHA-256 sobre pares ruta/contenido ordenados, de modo que el orden de inserción de los archivos no pueda cambiar la integridad. El digest detecta contenido modificado, pero no establece la identidad del editor; obtener un digest esperado de confianza es responsabilidad de quien llama.

El límite de esta etapa es `digest, translate`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta cada etapa contra el mismo espacio de trabajo.

```figure
pj-skill-installer-2
```

## Caso resuelto de Orchard

Antes de programar, revisa [Objetos y tipos en TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 1](../../01-bundle/docs/en.md).

Serializa name y description como escalares YAML entrecomillados dobles compatibles con JSON. El validador en Rust acepta ese mismo subconjunto, incluidos los escapes. El digest del origen y el del contenido traducido difieren porque la traducción reescribe los metadatos.

```text
source bundle digest -> expected source identity
translated SKILL.md: name: "orchard-release"
translated digest -> installed content identity
```

## Construye y revisa el resultado

Ordena las entradas de archivo antes de calcular el hash. Un digest verifica el contenido contra una expectativa de confianza; calcularlo a partir de bytes no confiables no establece la identidad del editor.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-installer --stage 2 --path learning-artifacts/skill-installer
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Cómo debe sobrevivir una descripción que contiene una comilla al ida y vuelta entre instalador y validador?
