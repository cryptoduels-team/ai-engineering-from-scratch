# Escáner de cadena de suministro de habilidades

Un asistente de revisión de cambios de habilidades que cita las capacidades introducidas recientemente.

La evidencia de origen usa desplazamientos en bytes. Una línea que contiene café ocupa más bytes UTF-8 que letras visibles, así que los índices de carácter no pueden cortar una cadena de Rust con seguridad. Conserva los desplazamientos de inicio y fin al dividir líneas.

## Empieza con un espacio de trabajo de aprendiz

[Gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md), [Auditoría de seguridad y secretos](../../phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md). Base del lenguaje: [propiedad y Result de Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html).

Instala Rust (`rustc`) y Python 3.10+. El núcleo usa la biblioteca estándar de Rust; los adaptadores de Python compilan en directorios temporales privados.

```bash
python3 scripts/project_test.py skill-scanner --init learning-artifacts/skill-scanner
python3 scripts/project_test.py skill-scanner --stage 1 --path learning-artifacts/skill-scanner
```

## Ruta de construcción

1. [Conserva tramos de origen exactos en bytes](stages/01-retain-byte-accurate-source-spans/docs/en.md)
2. [Detecta patrones de aviso nombrados](stages/02-detect-named-advisory-patterns/docs/en.md)
3. [Puntúa evidencia distinta sin inflarla](stages/03-score-distinct-evidence-without-inflation/docs/en.md)
4. [Construye una puerta de revisión explícita](stages/04-build-an-explicit-review-gate/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
rustc --edition=2021 learning-artifacts/skill-scanner/cli.rs -o learning-artifacts/skill-scanner/scanner
learning-artifacts/skill-scanner/scanner projects/skill-scanner/examples/reviewable 3
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/skill-scanner` por `projects/skill-scanner/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

El escáner emite JSON versionado con rutas de archivo, tramos exactos en bytes UTF-8 y reglas de aviso. Los patrones explícitos pueden dejar pasar la ofuscación y marcar documentación benigna. below-threshold no significa seguro; el estado del escaneo nunca sustituye la integridad de la instalación ni la revisión humana.

```bash
python3 scripts/project_test.py skill-scanner --all --solution --strict
python3 scripts/project_test.py skill-scanner --all --path learning-artifacts/skill-scanner --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

## Referencias principales

- [Referencia oficial](https://agentskills.io/specification)
