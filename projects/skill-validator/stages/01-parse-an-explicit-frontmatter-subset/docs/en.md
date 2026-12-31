# Analiza un subconjunto explícito de frontmatter

**Etapa 1 de 4.** Rust. Planifica unas 2 horas.

Divide solo un bloque `---` inicial. Acepta pares clave/valor de una línea, simples o entre comillas dobles compatibles con JSON; conserva los dos puntos dentro de los valores, rechaza claves duplicadas y nunca interpretes etiquetas ni alias de YAML. Este analizador es a propósito un subconjunto de YAML, no una implementación de propósito general.

```figure
pj-skill-validator-1
```

## Límite de implementación

```rust
pub fn parse(text: &str) -> Result<std::collections::BTreeMap<String,String>, Error>
```

Referencia principal: [Referencia oficial](https://agentskills.io/specification).

## Caso Orchard resuelto

Antes de programar, repasa [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

El instalador emite metadatos entrecomillados. Acepta escalares simples de una línea y escalares entre comillas dobles compatibles con JSON, incluidas comillas escapadas y Unicode. Rechaza etiquetas, alias y YAML multilínea en lugar de reinterpretarlos en silencio.

```text
description: "Check \"replicas\" first"
parsed description: Check "replicas" first
description: | -> unsupported syntax
```

## Construye e inspecciona

Divide una línea de encabezado en su primer dos puntos. Decodifica los valores entrecomillados antes de validar los metadatos; las claves duplicadas son conflictos.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-validator --init learning-artifacts/skill-validator
python3 scripts/project_test.py skill-validator --stage 1 --path learning-artifacts/skill-validator
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Por qué un subconjunto compatible con el estándar necesita un error explícito de sintaxis no soportada?
