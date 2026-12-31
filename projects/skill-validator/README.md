# Validador y cargador de SKILL.md

Un linter de compatibilidad que explica por qué una skill funciona en un agente pero falla en otro.

El instalador emite metadatos entrecomillados. Acepta escalares simples de una línea y escalares entre comillas dobles compatibles con JSON, incluidas comillas escapadas y Unicode. Rechaza etiquetas, alias y YAML multilínea en lugar de reinterpretarlos en silencio.

## Empieza con un espacio de trabajo de aprendizaje

[Gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md), [Salidas estructuradas](../../phases/11-llm-engineering/03-structured-outputs/docs/en.md). Base del lenguaje: [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html).

Instala Rust (`rustc`) y Python 3.10+. El núcleo usa la biblioteca estándar de Rust; los adaptadores de Python compilan en directorios temporales privados.

```bash
python3 scripts/project_test.py skill-validator --init learning-artifacts/skill-validator
python3 scripts/project_test.py skill-validator --stage 1 --path learning-artifacts/skill-validator
```

## Ruta de construcción

1. [Analiza un subconjunto explícito de frontmatter](stages/01-parse-an-explicit-frontmatter-subset/docs/en.md)
2. [Valida nombres y descripciones](stages/02-validate-names-and-descriptions/docs/en.md)
3. [Contén las rutas de recursos](stages/03-contain-resource-paths/docs/en.md)
4. [Carga el contexto dentro de un presupuesto de caracteres](stages/04-load-context-within-a-character-budget/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Reemplaza las rutas de muestra por tus propios archivos.

```bash
rustc --edition=2021 learning-artifacts/skill-validator/cli.rs -o learning-artifacts/skill-validator/validator
learning-artifacts/skill-validator/validator projects/skill-validator/examples/orchard-release 2000 --activate references/restore.md
```

Para inspeccionar primero la referencia completa, reemplaza `learning-artifacts/skill-validator` por `projects/skill-validator/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

El analizador acepta valores simples de una línea y cadenas entre comillas compatibles con JSON. Rechaza a propósito YAML multilínea, alias, etiquetas y colecciones de flujo. El descubrimiento y el contexto activado usan presupuestos de caracteres, no tokens de modelo. Las rutas canónicas existentes deben permanecer dentro del directorio de la skill suministrado.

```bash
python3 scripts/project_test.py skill-validator --all --solution --strict
python3 scripts/project_test.py skill-validator --all --path learning-artifacts/skill-validator --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y pruebas publicados son evidencia de regresión, no una certificación de producción ni un benchmark no visto.

## Referencias principales

- [Referencia oficial](https://agentskills.io/specification)
