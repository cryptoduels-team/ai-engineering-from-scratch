# Shell de agente en streaming en Rust

Un proceso de observación de repositorio inspeccionable, utilizable por distintos agentes de código.

El proceso en Rust acepta un lenguaje de herramientas deliberadamente pequeño. Su adaptador de Python acepta JSONL con ids del llamador y argumentos de herramienta, y después traduce solo los comandos conocidos. Ningún argumento se convierte en un comando de shell del sistema operativo.

## Empieza con un espacio de trabajo de aprendiz

[Gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md), [Diseño de esquemas de herramientas](../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md). Base del lenguaje: [propiedad y Result de Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html).

Instala Rust (`rustc`) y Python 3.10+. El núcleo usa la biblioteca estándar de Rust; los adaptadores de Python compilan en directorios temporales privados.

```bash
python3 scripts/project_test.py rust-agent-shell --init learning-artifacts/rust-agent-shell
python3 scripts/project_test.py rust-agent-shell --stage 1 --path learning-artifacts/rust-agent-shell
```

## Ruta de construcción

1. [Analiza un lenguaje de acciones deliberadamente pequeño](stages/01-grammar/docs/en.md)
2. [Confina las herramientas de archivo a una raíz acotada](stages/02-filesystem/docs/en.md)
3. [Sigue presupuestos y estado terminal](stages/03-session/docs/en.md)
4. [Emite eventos JSON acotados por stdin real](stages/04-streaming/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/rust-agent-shell/client.py projects/rust-agent-shell/examples/workspace projects/rust-agent-shell/examples/requests.jsonl --limit 8 --out observations.jsonl
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/rust-agent-shell` por `projects/rust-agent-shell/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

Las solicitudes JSONL usan ids del llamador y objetos explícitos de argumentos de herramienta. El adaptador los traduce a la gramática acotada de stdin de Rust. --limit controla las acciones; las lecturas nativas de archivos siguen limitadas a 16 KiB. Las comprobaciones de rutas en la aplicación no ofrecen aislamiento del sistema operativo ni cierran carreras de reemplazo adversariales.

```bash
python3 scripts/project_test.py rust-agent-shell --all --solution --strict
python3 scripts/project_test.py rust-agent-shell --all --path learning-artifacts/rust-agent-shell --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

## Referencias principales

- [Rust BufRead](https://doc.rust-lang.org/std/io/trait.BufRead.html)
- [Rutas del sistema de archivos de Rust](https://doc.rust-lang.org/std/path/struct.Path.html)
- [Intercambio de datos JSON](https://www.rfc-editor.org/rfc/rfc8259)
