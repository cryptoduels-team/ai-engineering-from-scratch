# Usa la aprobación una sola vez y solo para la solicitud autorizada

**Etapa 3 de 4.** Rust. Calcula unas 2 horas.

Una aprobación guarda la solicitud tipada completa: id, rol, herramienta y argumento. Solo se consume para una decisión que requiere aprobación. Una solicitud que no coincide, ya usada o denegada falla sin modificar la aprobación. Cambiar los argumentos conservando el mismo id mostrado es un conflicto. La aplicación crea este registro solo después de que el usuario aprueba esa solicitud exacta.

```figure
pj-tool-call-firewall-3
```

## Alcance de la implementación

```rust
pub fn authorize(c:&Call,approval:Option<&mut Approval>)->Result<(),Error>
```

Referencia principal: [Referencia oficial](https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices).

## Caso resuelto de Orchard

Antes de programar, repasa [Propiedad y Result de Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Diseño de esquemas de herramientas](../../../../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md). Completa primero la [etapa 2](../../02-evaluate-role-and-path-policy/docs/en.md).

El despachador de archivos real vincula la aprobación a la solicitud tipada y al contenido de la escritura. Consume el recibo antes de ejecutar la escritura. Una carga modificada o una repetición falla y no puede volver a escribir.

```text
approved content="approved after restore"
changed content -> Conflict, file unchanged
exact content -> write, used=true
replay -> Conflict
```

## Construye y revisa el resultado

Valida el tamaño de la carga y la contención real antes de consumir la aprobación. Mantén el recibo de un solo uso en el mismo límite de confianza de la aplicación que el despacho.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py tool-call-firewall --stage 3 --path learning-artifacts/tool-call-firewall
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué almacén persistente de recibos necesitarías antes de permitir reutilizar una aprobación entre reinicios de proceso?
