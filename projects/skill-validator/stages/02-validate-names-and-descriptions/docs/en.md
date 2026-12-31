# Valida nombres y descripciones

**Etapa 2 de 4.** Rust. Planifica unas 2 horas.

El cargador acepta solo nombres en minúsculas de 1 a 64 bytes con guiones interiores simples, sin restricción de dígito inicial, y una descripción no vacía de hasta 1024 caracteres. Valida el nombre del directorio de la skill contra los metadatos para que el descubrimiento no pueda renombrar un paquete en silencio.

```figure
pj-skill-validator-2
```

## Límite de implementación

```rust
pub fn validate(fields: &std::collections::BTreeMap<String,String>, directory: &str) -> Result<Skill, Error>
```

Referencia principal: [Referencia oficial](https://agentskills.io/specification).

## Caso Orchard resuelto

Antes de programar, repasa [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 1](../../01-parse-an-explicit-frontmatter-subset/docs/en.md).

Los metadatos identifican un paquete. `Orchard-release` con una letra mayúscula falla la gramática portátil de minúsculas; `orchard-release` en un directorio con otro nombre falla la validación de identidad.

```text
directory=orchard-release
name=orchard-release -> valid
name=orchard--release -> invalid name
```

## Construye e inspecciona

Cuenta los bytes del nombre y los valores escalares Unicode de la descripción según el contrato. Conserva la descripción legible después de analizarla.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-validator --stage 2 --path learning-artifacts/skill-validator
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Por qué cambiar el nombre de un directorio debe exigir cambiar también los metadatos?
