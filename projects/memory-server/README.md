# Servidor de memoria persistente

Una mesa de trabajo de memoria persistente con historial de revisiones y un solo límite para REST y MCP.

Node 22.18+, Rust 2021 y Python 3 para el calificador; promesas, registros de solo adición, HTTP, espacios de nombres, revisiones y productos punto de vectores. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py memory-server --init learning-artifacts/memory-server
python3 scripts/project_test.py memory-server --stage 1 --path learning-artifacts/memory-server --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py memory-server --all --path learning-artifacts/memory-server --strict
cd learning-artifacts/memory-server
node cli.ts --data-dir memory-data --put samples/memory.json
node cli.ts --data-dir memory-data --query "cache policy"
node cli.ts --data-dir memory-data --history cache-policy
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py memory-server --all --solution --strict
cd projects/memory-server/solution
node cli.ts --data-dir memory-data --put samples/memory.json
node cli.ts --data-dir memory-data --query "cache policy"
node cli.ts --data-dir memory-data --history cache-policy
```

## Observa el cambio

Un primer proceso añade la revisión 1. Un proceso aparte recupera y busca ese registro con su origen. Actualizar con --revision 1 añade la revisión 2; repetir la revisión 0 falla y deja el registro sin cambios.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Define MEMORY_TOKEN en el entorno y ejecuta node cli.ts --data-dir memory-data --serve --port 8788. REST y MCP comparten el mismo almacén; ningún token se escribe en archivos.

Usa un solo proceso escritor por directorio de datos. El JSONL añadido es persistencia entre reinicios, no una garantía de transacción ante pérdida de energía ni entre procesos. Los vectores léxicos con hash no son embeddings semánticos. MCP HTTP es un subconjunto documentado de herramientas sin streaming ni sesiones.

Para un servicio persistente, define MEMORY_TOKEN en tu entorno y después ejecuta:

```bash
node cli.ts --data-dir memory-data --serve --port 8788
```

Reinicia con el mismo directorio para recuperar el historial. Usa un id nuevo o `--revision 1` al actualizar la muestra inicial; volver a ejecutar su creación con la revisión 0 es a propósito un conflicto.

## Etapas

1. [Mantén juntos el texto, el espacio de nombres y la procedencia](stages/01-record-contract/docs/en.md)
2. [Serializa escrituras con revisión](stages/02-durable-log/docs/en.md)
3. [Puntúa vectores en un proceso real de Rust](stages/03-hybrid-search/docs/en.md)
4. [Expón herramientas REST y MCP](stages/04-transports/docs/en.md)


## Referencias principales

[Especificación de herramientas de MCP](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)
[Biblioteca estándar de Rust](https://doc.rust-lang.org/std/)
[API HTTP de Node](https://nodejs.org/api/http.html)

## Verificación opcional con el cliente MCP estándar

La pista opcional usa `mcp==2.1.1`, el cliente oficial de Python instalado, contra el servidor HTTP real de loopback de este proyecto. Negocia el contrato heredado de herramientas declarado para 2025-11-25. Esto no establece soporte para cada función más nueva del protocolo.

```bash
python3 -m venv .venv-mcp
.venv-mcp/bin/python -m pip install -r projects/memory-server/requirements-framework.txt
.venv-mcp/bin/python scripts/project_test.py memory-server --all --solution --optional --strict
```

Usa `--path learning-artifacts/memory-server` para ejecutar el mismo cliente contra tu implementación. La pista predeterminada sigue usando solo la biblioteca estándar; los paquetes opcionales faltantes producen SKIP, lo que falla la calificación opcional estricta.

## Compara un cambio de origen

Después de la escritura inicial de la muestra, ejecuta estos comandos en el mismo espacio de trabajo terminado:

```bash
node cli.ts --data-dir memory-data --put samples/memory-updated.json --revision 1
node cli.ts --data-dir memory-data --history cache-policy --html history.html
```

La tabla de comparación conserva ambos localizadores de origen y las revisiones. La revisión 1 dice sesenta segundos en policies/cache.md:12; la revisión 2 dice noventa segundos en la línea 18. Conservar el origen antiguo hace revisable el cambio. El servidor no verifica que un archivo de origen externo siga coincidiendo con su texto almacenado.
