# Analiza un lenguaje de acciones deliberadamente pequeño

**Etapa 1 de 4.** Rust. Calcula unas 2 horas.

Define una enumeración de acciones para help, pwd, list, read, búsqueda literal y quit. Los comandos desconocidos se rechazan, incluidas las instrucciones tipo shell. La búsqueda separa su patrón y su ruta con un tabulador para que los espacios sigan siendo válidos dentro de cualquiera de los dos argumentos. El análisis nunca invoca un subproceso y tiene un límite de entrada de 4096 bytes. Es un bucle de herramientas agnóstico del modelo, no un modelo de lenguaje natural ni un shell del sistema operativo.

```figure
pj-rust-agent-shell-1
```

## Caso resuelto de Orchard

Antes de codificar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

El proceso Rust acepta un lenguaje de herramientas deliberadamente pequeño. Su adaptador de Python acepta JSONL con identificadores de quien llama y argumentos de herramienta, y luego traduce solo los comandos conocidos. Ningún argumento se convierte en un comando de shell del sistema operativo.

```text
{"id":"evidence","tool":"search","arguments":{"pattern":"Restore","path":"release.md"}}
wire: search Restore<TAB>release.md
```

## Construye y revisa el resultado

Rechaza los caracteres de control en los argumentos del adaptador para que una ruta no pueda inyectar un segundo comando. Distingue el rechazo del análisis del fallo de ejecución.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py rust-agent-shell --init learning-artifacts/rust-agent-shell
python3 scripts/project_test.py rust-agent-shell --stage 1 --path learning-artifacts/rust-agent-shell
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué hay que rechazar un salto de línea literal en la ruta de quien llama antes de serializar a stdin?
