# Enrutador de habilidades

Un depurador de enrutamiento que muestra por qué se activó la habilidad equivocada y cómo corregir una regla.

Descubre una habilidad a partir de su nombre y descripción en SKILL.md y después lee routing.json como una extensión local de enrutamiento. El nombre del directorio debe coincidir con el nombre de la habilidad. Los metadatos de enrutamiento no forman parte del formato portable de habilidades.

## Empieza con un espacio de trabajo de aprendiz

[Diseño de esquemas de herramientas](../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md), [Puertas de verificación](../../phases/14-agent-engineering/38-verification-gates/docs/en.md). Base del lenguaje: [tipos de objeto de TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html).

Usa Node 22.18+ y Python 3.10+ para el calificador. El núcleo de TypeScript se ejecuta sin instalar paquetes.

```bash
python3 scripts/project_test.py skill-router --init learning-artifacts/skill-router
python3 scripts/project_test.py skill-router --stage 1 --path learning-artifacts/skill-router
```

## Ruta de construcción

1. [Analiza un catálogo tipado de habilidades](stages/01-catalog/docs/en.md)
2. [Puntúa palabras y rutas del repositorio](stages/02-score/docs/en.md)
3. [Resuelve dependencias antes de la ejecución](stages/03-dependencies/docs/en.md)
4. [Abstente ante solicitudes ambiguas o bloqueadas](stages/04-route/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
node learning-artifacts/skill-router/cli.ts projects/skill-router/examples/skills projects/skill-router/examples/request.json
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/skill-router` por `projects/skill-router/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

SKILL.md proporciona el nombre y la descripción estándar; routing.json es la extensión local documentada de este proyecto. El enrutador emite planes y explicaciones y nunca ejecuta una habilidad seleccionada. La tokenización de palabras clave es una línea base léxica ASCII; un modelo de enrutamiento multilingüe es una extensión.

```bash
python3 scripts/project_test.py skill-router --all --solution --strict
python3 scripts/project_test.py skill-router --all --path learning-artifacts/skill-router --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

## Referencias principales

- [Especificación de Agent Skills](https://agentskills.io/specification)
- [API de rutas de Node](https://nodejs.org/api/path.html)
