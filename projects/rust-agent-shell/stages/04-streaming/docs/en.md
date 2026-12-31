# Lee la entrada estándar y limita los eventos JSON que emites

**Etapa 4 de 4.** Rust. Calcula unas 2 horas.

Lee la entrada de forma incremental con BufRead y acota cada línea antes de asignar una cadena sin límite. Procesa la última línea sin terminar en EOF y acepta CRLF. Escapa los caracteres de control en la salida JSON y vacía el búfer tras cada evento para que un agente padre vea los resultados de inmediato. La demo compila el binario real y alimenta el mismo bucle con un guion determinista. El modo interactivo lee la terminal del usuario hasta quit, EOF o el presupuesto de acciones.

```figure
pj-rust-agent-shell-4
```

## Caso resuelto de Orchard

Antes de codificar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 3](../../03-session/docs/en.md).

Un cliente lee un evento JSON cada vez y lo empareja con el identificador de solicitud que añadió el adaptador. Vaciar cada línea permite que una UI muestre las observaciones sin esperar a que el proceso termine.

```text
request evidence -> {request_id:evidence, seq:2, kind:ok}
output: 2:Restore evidence: rehearsal completed at 09:20 UTC.
```

## Construye y revisa el resultado

Usa fragmentos de BufRead para acotar la asignación antes de construir una cadena de comando. Escapa la salida de la herramienta como JSON en lugar de concatenar texto crudo de archivo.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py rust-agent-shell --stage 4 --path learning-artifacts/rust-agent-shell
```

Cuando las etapas acumulativas pasen, ejecuta tu artefacto sobre la entrada de muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/rust-agent-shell/client.py projects/rust-agent-shell/examples/workspace projects/rust-agent-shell/examples/requests.jsonl --limit 8 --out observations.jsonl
```

Las solicitudes JSONL usan identificadores de quien llama y objetos explícitos de argumentos de herramienta. El adaptador las traduce a la gramática acotada de stdin de Rust. --limit controla las acciones; las lecturas nativas de archivo siguen limitadas a 16 KiB. Las comprobaciones de ruta de la aplicación no aportan aislamiento del sistema operativo ni cierran las carreras de reemplazo adversarias.

El adaptador de Python suministrado escribe un recibo por cada identificador de entrada y conserva todas las respuestas nativas. Las solicitudes sin respuesta después de quit, del agotamiento del presupuesto o de la terminación del proceso reciben recibos terminales `kind: "not-executed"` con el motivo de la parada. Un error o tiempo de espera del proceso guarda el flujo parcial de recibos y sale con código distinto de cero. Ante una terminación inesperada, una solicitud sin responder no tiene evidencia de ejecución; inspecciona el motivo antes de reintentar. La entrada vacía no produce eventos.

## Qué investigar a continuación

¿Qué pasa si un archivo contiene comillas, tabuladores o un salto de línea?
