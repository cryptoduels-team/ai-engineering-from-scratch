# Mantén las rutas de los recursos dentro del directorio permitido

**Etapa 3 de 4.** Rust. Planifica unas 2 horas.

Resuelve los nombres de recursos relativos a la raíz de una skill. Rechaza rutas absolutas, componentes `..` y separadores de Windows antes de unir, y después canonicaliza las rutas existentes para que un enlace simbólico no pueda escapar. La canonicalización comprueba el sistema de archivos actual; un cargador adversario de producción necesita aperturas relativas a descriptores para cerrar carreras posteriores de reemplazo.

```figure
pj-skill-validator-3
```

## Límite de implementación

```rust
pub fn reference_path(root: &std::path::Path, resource: &str) -> Result<std::path::PathBuf, Error>
```

Referencia principal: [Referencia oficial](https://agentskills.io/specification).

## Caso Orchard resuelto

Antes de programar, repasa [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 2](../../02-validate-names-and-descriptions/docs/en.md).

La búsqueda de recursos es relativa a la carpeta de la skill. Resuelve `references/restore.md` y verifica que su ruta canónica permanezca dentro de esa carpeta; rechaza el recorrido a la carpeta superior antes de leer cualquier cosa.

```text
resource references/restore.md -> contained file
resource ../private.md -> invalid component
symlink outside root -> escapes root
```

## Construye e inspecciona

Valida los componentes de la ruta antes de unir y después canonicaliza. Este cargador didáctico no cierra carreras adversarias de reemplazo de rutas.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-validator --stage 3 --path learning-artifacts/skill-validator
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Por qué `starts_with` sobre el texto de la ruta sin procesar no basta para la contención?
