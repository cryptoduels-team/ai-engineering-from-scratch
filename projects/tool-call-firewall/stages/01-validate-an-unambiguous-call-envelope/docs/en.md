# Valida un sobre de llamada sin ambigüedades

**Etapa 1 de 4.** Rust. Calcula unas 2 horas.

Analiza un sobre acotado de cuatro campos con un delimitador de barra vertical para este ejercicio local. Rechaza la identidad ausente, los caracteres de control y la entrada demasiado larga. Esta gramática es a propósito más estrecha que JSON y no debe reutilizarse en silencio como protocolo de red general.

```figure
pj-tool-call-firewall-1
```

## Alcance de la implementación

```rust
pub fn call(line:&str,max_bytes:usize)->Result<Call,Error>
```

Referencia principal: [Referencia oficial](https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices).

## Caso resuelto de Orchard

Antes de programar, repasa [Propiedad y Result de Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Diseño de esquemas de herramientas](../../../../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md).

La aplicación llamadora suministra la identidad; el modelo suministra solo una operación propuesta. El sobre compacto de Rust lleva un id de solicitud estable, rol, herramienta y argumento relativo sin delimitadores ni controles ambiguos.

```text
r1|reader|read|notes.md -> typed request
r1|reader|read|notes.md|extra -> reject
```

## Construye y revisa el resultado

Valida el sobre acotado completo antes de evaluar la política. En la CLI, trusted-role es un argumento del operador, no un campo aceptado del texto del modelo.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py tool-call-firewall --init learning-artifacts/tool-call-firewall
python3 scripts/project_test.py tool-call-firewall --stage 1 --path learning-artifacts/tool-call-firewall
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué se rompería si un modelo pudiera sustituir reader por editor?
