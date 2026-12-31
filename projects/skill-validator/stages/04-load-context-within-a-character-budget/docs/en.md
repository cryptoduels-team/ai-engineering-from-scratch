# Carga el contexto dentro de un presupuesto de caracteres

**Etapa 4 de 4.** Rust. Planifica unas 2 horas.

El descubrimiento devuelve nombre y descripción. La activación agrega el cuerpo solo cuando el presupuesto solicitado puede contener el texto completo. Rechaza instrucciones parciales en lugar de truncar en medio de una restricción. El presupuesto es en caracteres, no una estimación de tokens de modelo.

```figure
pj-skill-validator-4
```

## Límite de implementación

```rust
pub fn disclose(skill: &Skill, activate: bool, budget: usize) -> Result<String, Error>
```

Referencia principal: [Referencia oficial](https://agentskills.io/specification).

## Caso Orchard resuelto

Antes de programar, repasa [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 3](../../03-contain-resource-paths/docs/en.md).

El descubrimiento carga solo metadatos; la activación agrega instrucciones. La CLI puede entonces agregar una referencia explícita si el contexto completo cabe. Cuenta caracteres, no bytes ni tokens de modelo, y nunca trunces la mitad de una instrucción.

```text
metadata length=80; body=120; separators=2
activation needs 202 characters
budget 200 -> Limit
```

## Construye e inspecciona

Ensambla el contexto completo antes de comparar su número de caracteres con el presupuesto. Incluye los separadores y el texto del recurso solicitado.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-validator --stage 4 --path learning-artifacts/skill-validator
```

Cuando aprueben las etapas acumulativas, ejecuta tu artefacto con la muestra original desde la raíz del repositorio:

```bash
rustc --edition=2021 learning-artifacts/skill-validator/cli.rs -o learning-artifacts/skill-validator/validator
learning-artifacts/skill-validator/validator projects/skill-validator/examples/orchard-release 2000 --activate references/restore.md
```

El analizador acepta valores simples de una línea y cadenas entre comillas compatibles con JSON. Rechaza a propósito YAML multilínea, alias, etiquetas y colecciones de flujo. El descubrimiento y el contexto activado usan presupuestos de caracteres, no tokens de modelo. Las rutas canónicas existentes deben permanecer dentro del directorio de la skill suministrado.

## Investiga a continuación

¿Cómo expondrías un presupuesto basado en un tokenizador sin confundirlo con este límite de caracteres?
