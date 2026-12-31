# Conserva los bytes exactos de cada fragmento de origen

**Etapa 1 de 4.** Rust. Calcula unas 2 horas.

Divide un origen UTF-8 en líneas numeradas y conserva los desplazamientos exclusivos en bytes dentro del búfer original. Elimina solo el terminador de línea. Un hallazgo debe citar el fragmento exacto en lugar de reconstruir la evidencia después de normalizar.

```figure
pj-skill-scanner-1
```

## Alcance de la implementación

```rust
pub fn spans(text:&str,max_bytes:usize)->Result<Vec<Span>,Error>
```

Referencia principal: [Referencia oficial](https://agentskills.io/specification).

## Caso resuelto de Orchard

Antes de programar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

La evidencia de origen usa desplazamientos en bytes. Una línea con café ocupa más bytes UTF-8 que letras visibles, así que los índices de caracteres no pueden cortar con seguridad una cadena de Rust. Conserva los desplazamientos de inicio y fin al dividir las líneas.

```text
text="café\n.env"
first line bytes [0,5)
second line bytes [6,10)
```

## Construye y revisa el resultado

Avanza el cursor con los bytes originales de la línea, incluido el salto de línea. Elimina CRLF solo de la cita mostrada.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-scanner --init learning-artifacts/skill-scanner
python3 scripts/project_test.py skill-scanner --stage 1 --path learning-artifacts/skill-scanner
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Cómo convertiría un desplazamiento erróneo un hallazgo por lo demás correcto en evidencia inválida?
