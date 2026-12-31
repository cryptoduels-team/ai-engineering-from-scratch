# Limita los datos que guardas para la auditoría

**Etapa 4 de 4.** Rust. Calcula unas 2 horas.

Formatea una fila de auditoría estable separada por tabulaciones después de la decisión de política. Rechaza los ids de llamada duplicados y limita las entradas conservadas. Los argumentos se omiten para no registrar contenidos secretos; los ids, el rol, la herramienta y la decisión bastan para contar los resultados de autorización.

```figure
pj-tool-call-firewall-4
```

## Alcance de la implementación

```rust
pub fn audit(log:&mut Vec<String>,c:&Call,d:&Decision,max_entries:usize)->Result<(),Error>
```

Referencia principal: [Referencia oficial](https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices).

## Caso resuelto de Orchard

Antes de programar, repasa [Propiedad y Result de Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Diseño de esquemas de herramientas](../../../../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md). Completa primero la [etapa 3](../../03-consume-a-request-bound-approval-once/docs/en.md).

La auditoría compacta registra resultados sin copiar el contenido de los archivos. El ejecutable devuelve el id de solicitud, el argumento relativo, la decisión, la salida y si se consumió la aprobación y se denegó la repetición. Registra la identidad de la solicitud junto al resultado de la aplicación al integrarla.

```text
request r1 -> one policy row
file write succeeds -> approval_consumed=true
second dispatch -> replay_denied=true
```

## Construye y revisa el resultado

Rechaza los ids de auditoría duplicados y los registros llenos antes de añadir una fila. Esta auditoría acotada en memoria no es un registro duradero a prueba de manipulación.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py tool-call-firewall --stage 4 --path learning-artifacts/tool-call-firewall
```

Cuando pasen las etapas acumulativas, ejecuta tu artefacto sobre la entrada de muestra original desde la raíz del repositorio:

```bash
rustc --edition=2021 learning-artifacts/tool-call-firewall/cli.rs -o learning-artifacts/tool-call-firewall/firewall
learning-artifacts/tool-call-firewall/firewall projects/tool-call-firewall/examples/workspace reader r1 read notes.md
```

La CLI nativa exige un rol de confianza de la aplicación que la invoca. Las lecturas y escrituras pasan por el despacho, que valida la contención canónica y ata las escrituras al contenido exacto. Las aprobaciones son de un solo uso en memoria dentro de una invocación. El código es un ejemplo de aplicación de políticas para herramientas de archivo, no una autoridad persistente entre procesos ni una sandbox del sistema operativo.

## Qué investigar a continuación

¿Qué campos no secretos aplicarías a un hash para conectar un recibo de aprobación duradero con un resultado de ejecución?
