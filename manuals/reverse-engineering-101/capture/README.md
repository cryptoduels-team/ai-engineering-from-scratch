# Kit de captura de Reverse Engineering 101

Cada listado del manual se corta de un archivo en `out/`. Este kit maneja la línea de comandos real `rea` 6.7.0 y su servidor MCP en el host donde corre, con el proveedor de Ghidra 12.1.4, y graba lo que devuelven. Usa solo la biblioteca estándar de Python.

```bash
python3 run.py                   # writes out/
python3 run.py --check           # captures again into a temporary directory and compares with out/ after masking
python3 run.py --build-fixtures  # rebuilds the fixture binaries and the WASM module, then prints their SHA-256
```

El tema necesita Ghidra, un JDK y Node, así que no puede correr en la CI del repositorio. `--check` imprime `skipped: <reason>` y sale con 0 cuando faltan rea 6.7.0, Ghidra 12.1.4 o JDK 21. Una ejecución normal imprime el motivo y sale con 1. Una ejecución elimina primero cada archivo de `out/`, así que `out/` siempre guarda una captura completa.

## Grabado con

| Elemento | Valor |
|---|---|
| Host | laptop Apple silicon, macOS 26.2 (build 25C56), arm64 |
| rea | rea-agents 6.7.0 de la caché de npx, iniciado como `node .../node_modules/rea-agents/scripts/rea.mjs`, Node 22.22.0 |
| Ghidra | 12.1.4 PUBLIC (build 2026-Sep-21) de Homebrew, `GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec` |
| JDK | OpenJDK 21.0.12.1 de Homebrew, `JAVA_HOME=/opt/homebrew/opt/openjdk@21` |
| clang | Apple clang 17.0.0 (clang-1700.6.3.2), objetivo arm64-apple-darwin25.2.0 |
| WABT | 1.0.42 (fórmula de Homebrew `wabt` 1.0.42_1), `REA_WABT_BIN_DIRECTORY=/opt/homebrew/bin` |
| Grabado el | 2026-10-18 |

`00-versions.txt` guarda la salida de versión de cada herramienta tal como se imprimió en el host de grabación.

Cómo encuentra `run.py` las herramientas, en orden: `REA_COMMAND` (una cadena argv) cuando está definida, luego `rea` en el `PATH` cuando su `--version` imprime 6.7.0, luego la caché de npx `~/.npm/_npx/*/node_modules/rea-agents` con versión 6.7.0. Ghidra viene de `GHIDRA_INSTALL_DIR` o de la ruta de Homebrew, y `Ghidra/application.properties` debe decir `application.version=12.1.4`. El JDK viene de `JAVA_HOME` o de `/opt/homebrew/opt/openjdk@21`. WABT viene de `REA_WABT_BIN_DIRECTORY` o de `/opt/homebrew/bin`. Sin WABT, `inspect-wasm-artifact` no puede ejecutar sus herramientas.

Cada comando de rea corre con este directorio como directorio de trabajo, con `GHIDRA_INSTALL_DIR`, `JAVA_HOME` y `REA_WABT_BIN_DIRECTORY` definidas, y con `PWD` y `JAVA_TOOL_OPTIONS` quitados del entorno. Las rutas se pasan absolutas y se muestran relativas en `00-commands.txt`.

## Tiempos

Una ejecución completa tarda unos 125 s en el host de grabación. Cada llamada puntual de la CLI que necesita Ghidra importa el objetivo en un proyecto nuevo sin ventana y tarda de 7 a 9 s. `00-commands.txt` guarda el tiempo de cada llamada. Dentro de la sesión MCP, la primera llamada respaldada por Ghidra tras `open_binary` tarda de 5 a 7 s, y cada llamada posterior sobre el mismo objetivo tarda menos de 100 ms (`10-mcp-session.txt`). `--check` ejecuta toda la captura de nuevo, así que dale tiempo en `manual.json`:

```json
"capture": {
  "run": ["python3", "capture/run.py"],
  "check": ["python3", "capture/run.py", "--check"],
  "timeoutSeconds": 900
}
```

## Archivos en out/

| Archivo | Contiene |
|---|---|
| `00-commands.txt` | cada comando de la CLI en orden, con su código de salida, su tiempo, su error estándar y el archivo que escribió |
| `00-versions.txt` | las versiones de rea, node, clang, llvm-objdump, macOS, Ghidra, el JDK y WABT |
| `00-fixtures.txt` | SHA-256 y tamaño de cada archivo fixture |
| `01-doctor-ghidra.json` | `rea doctor --provider ghidra`, filtrado a `healthy`, `environment_healthy`, `scope` y `scope_checks`. Las comprobaciones informativas nombran los registros de agente de este usuario y el filtro las deja fuera |
| `02-capabilities.json` | `rea capabilities`: cada operación con su disponibilidad, sus efectos y sus limitaciones |
| `03-inspect-artifact.json` | `inspect-artifact` sobre el ejecutable arm64 |
| `04-inspect-binary-layout.json` | el sobre de error en macOS: `capability_unavailable`, el perfil de pwntools soporta solo Linux x64 |
| `04-inspect-macho.json` | `inspect-macho` sobre el ejecutable arm64, la herramienta de diseño que funciona en macOS |
| `05-analyze-arm64-O1.json`, `05-analyze-x86_64-O1.json` | Evidence de `binary_overview` para el ejecutable Mach-O y para el objeto relocalizable ELF |
| `06-function-*.json` | dossiers de `analyze_function` para `_percent_change`, `_grade`, `_total` y `_grade_label` en el ejecutable arm64 -O1, y para `grade` en el objeto x86-64 -O1 |
| `07-decompile-total.json`, `07-decompile-grade-x86_64-O1.json` | `procedure_pseudo_code` para `_total` (arm64) y `grade` (x86-64) |
| `08-address-to-file-offset.json` | `0x100000518`, la entrada de `_grade`, resuelta al desplazamiento de archivo 1304 |
| `10-mcp-NN-<tool>.json` | un intercambio MCP cada uno: `request`, `response`, `notifications` cuando el servidor envió alguna, y `decoded_text` (el `content[0].text` analizado) cuando el resultado es un error |
| `10-mcp-session.txt` | el orden de los intercambios con método, herramienta, estado, archivo y tiempo |
| `10-mcp-server.log` | el error estándar de `rea mcp`: una línea JSON de pino por llamada a herramienta |
| `11-bundle-O1.json`, `11-bundle-O2.json` | los paquetes que escribió `export_evidence_bundle`, bytes tal como se escribieron, con la ruta de captura enmascarada y un salto de línea añadido |
| `11-inspect-evidence-bundle-O1.json`, `-O2.json` | resumen de `rea inspect-evidence-bundle` de cada paquete: una fila por registro |
| `11-bundles.txt` | SHA-256 y tamaño de los dos archivos de paquete |
| `12-evidence-export.json`, `12-evidence-export.txt` | `rea evidence-export` del paquete O1 a un archivo canónico, y los digests de ambos archivos |
| `13-evidence-import.json` | `rea evidence-import` del paquete O1 |
| `13-evidence-import-rea-6.5.0.json` | `rea evidence-import` de `fixtures/bundle-rea-6.5.0-O1.json`, el paquete O1 que escribió rea 6.5.0: el rechazo `evidence_integrity_mismatch` |
| `14-compare-bundles.json` | `rea compare` del paquete O1 y del paquete O2 |
| `15-js-app.json` | el registro de `analyze_javascript_application` sin `graph` ni `semantic_graph`, seleccionado con `--filter-output` |
| `15-js-app-graph.json` | `normalized_result.graph` del mismo registro: 42 nodos y 59 aristas |
| `15-js-app-view-summary.json`, `15-js-app-view-modules.json` | resumen y página de módulos de `rea inspect-analysis-view` sobre el registro completo |
| `16-inspect-wasm-artifact.json` | `inspect-wasm-artifact` sobre `wasm/ledger.wasm`: el registro de Evidence del proveedor `wabt-artifact` |
| `16-wabt.txt` | los tres comandos de WABT que rea ejecuta sobre el módulo, corridos directamente |
| `17-harness-grid.json` | las 92 celdas de entrada del harness de la lección 36: los pares de `percent_change`, los puntajes de `grade`, los recuentos de clases de peligro y los diez casos ingenuos |
| `17-harness-execute-plausible.json`, `17-harness-execute-equal.json` | ejecuciones de ejecutar y comparar: el original y un candidato compilados en un solo programa y corridos sobre la rejilla, con cada fila, las discrepancias y los desacuerdos del modelo. Plausible es `percent_change_wide.c` con `grade_thresholds.c`, equal es `percent_change_mul_first.c` con `grade_switch.c` |
| `17-harness-bytes.json` | recompilar y comparar para ocho candidatos contra `ledger-x86_64-O1.o`: bytes de función, registros de relocalización, rangos enmascarados, la tabla referenciada, el estado y los motivos |
| `17-harness.txt` | qué es el harness, de dónde se cargó, y el host y el compilador que lo ejecutaron |
| `18-setup-claude-jsonc.json` | `rea setup --client claude_code --skill=false --dry-run` sobre una configuración de Claude Code con un comentario y una coma final: `needs_human`, registro `invalid` |
| `18-setup-claude-duplicate.json` | `rea setup --client claude_code --skill=false --yes` sobre una configuración con dos miembros `rea`: `ready` |
| `18-setup-configs.txt` | los dos archivos de configuración tal como quedaron tras el setup |

## La sesión MCP

`Mcp` en `run.py` es un cliente JSON-RPC 2.0 pequeño sobre stdio delimitado por saltos de línea. Inicia `rea mcp`, envía `initialize` con la versión de protocolo 2025-06-18, la notificación `notifications/initialized`, y luego las llamadas de abajo. La sesión registra cada llamada en orden:

1. `tools/list`, 207 herramientas.
2. `open_binary` sobre `fixtures/ledger-arm64-O1` con `provider_id: "ghidra"`, y luego `binary_session`.
3. `list_procedures`, `procedure_assembly` para `_grade`, `xrefs` para la entrada de `_grade`, `list_strings`.
4. `analyze_function` para las cuatro funciones de ledger, y luego para `_nothing`, que falla con `invalid_request`.
5. `export_evidence_bundle` a un archivo de trabajo, copiado a `11-bundle-O1.json`, y luego `close_binary`.
6. `open_binary` sobre `fixtures/ledger-arm64-O2`, `analyze_function` para `_percent_change` y `_total`, `export_evidence_bundle` a `11-bundle-O2.json`.
7. `compare_functions` para `_percent_change` (las ocho dimensiones sin cambio) y para `_total` (cinco dimensiones cambiadas).
8. `verify_reconstruction` con cuatro afirmaciones `structural-function` sobre esos dos registros de comparación: las dos afirmaciones `percent_change` pasan, las dos de `total` fallan.
9. `import_evidence_bundle` del paquete O1, `inspect_wasm_artifact` sobre `wasm/ledger.wasm`, `close_binary`.

## El paso de setup

`step_setup` ejecuta `rea setup` para Claude Code contra dos copias de los archivos de `fixtures/setup/`. Cada ejecución recibe su propia `HOME` y su propio `CLAUDE_CONFIG_DIR` dentro del directorio de trabajo, así el setup nunca lee ni escribe una configuración del usuario del host. `--skill=false` mantiene fuera de la ejecución la instalación de la habilidad. El caso JSONC es una ejecución en seco. El caso duplicado aplica la edición con `--yes`, y `18-setup-configs.txt` muestra que el setup escribió el último miembro `rea` y dejó el primero como estaba.

## El harness de la lección 36

Los archivos `17-*` no son salida de rea. `run.py` carga `phases/13-tools-and-protocols/36-rebuild-and-prove-equal/code/main.py` de este repositorio y ejecuta sus dos demostraciones sobre `fixtures/ledger-x86_64-O1.o`, los mismos bytes que la copia de la lección. La rama uno compila `fixtures/ledger.c` y un candidato por función con el clang del host en `-O1`, renombra los candidatos con `-Dpercent_change=cand_percent_change -Dgrade=cand_grade`, los enlaza con el `driver.c` de la lección y corre las 92 celdas. En este host arm64 el original es el código fuente compilado de forma nativa (`original_kind: fixture-source`), así que la celda trampa devuelve `-2147483648` en vez de una trampa de división. La rama dos compila cada una de las ocho fuentes candidatas con `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c`, lee ambos objetos con el lector ELF de la lección, pone en cero los campos de relocalización, compara los bytes, los registros de relocalización y las cinco entradas de tabla que apunta la relocalización de `grade`. El paso necesita clang y tarda unos dos segundos. Cuando faltan clang o el código de la lección, `17-harness.txt` lo dice y no se escribe ningún otro archivo `17-*`.

## Cortes que hace run.py

Cada corte está marcado en el lugar con una cadena que empieza `<cut by run.py:`.

- `tools/list`: `inputSchema` y `outputSchema` se guardan solo para las doce herramientas que llama la sesión. Las otras 195 herramientas guardan `name`, `title`, `description` y `annotations`.
- `binary_session`: el kit guarda tres entradas de `tool_availability` o de `server_identity.catalog.tools` cuando alguno es una lista. En 6.7.0 `tool_availability` guarda grupos y el catálogo guarda solo recuentos y digests, así que este corte no quita nada.
- Cada resultado de herramienta cuyo `content[0].text` es el texto JSON de `structuredContent` guarda `structuredContent` y reemplaza la copia de texto. El marcador nombra el recuento de bytes de la copia.
- La petición de `compare_functions` guarda `evidence_id` para `left` y `right` y nombra el archivo que guarda cada dossier completo.

Nada dentro de un registro de Evidence se corta. Cada `evidence_id` en `out/` puede recalcularse desde el registro que está a su lado.

## Máscaras

Los archivos escritos nunca guardan una ruta del host ni un nombre de usuario. Al escribir, el kit reemplaza el directorio de captura con `$CAPTURE`, el directorio de salida con `$OUT`, el directorio de trabajo con `$WORK`, el directorio home con `$HOME`, el nombre de usuario como segmento de ruta con `$USER`, y el hash de la caché de npx con `_npx/<hash>`.

`--check` compara los archivos frescos con `out/` después de enmascarar, en ambos, los valores que cambian en cada ejecución: marcas de tiempo RFC 3339, milisegundos de época en el registro del servidor, `durationMs`, los tiempos `(N s)` y `(N ms)` de los archivos de índice, UUIDs como `analysis_run.run_id`, directorios temporales de macOS, raíces de runtime `rea-ghidra-*`, e ids de proceso. Los ids de Evidence son hashes de contenido y se comparan sin máscara. Dos ejecuciones en el host de grabación produjeron registros idénticos, y la comprobación pasó.

## Fallos registrados

- `04-inspect-binary-layout.json`: `capability_unavailable`, categoría `unsupported_provider`. El perfil ELF de pwntools soporta solo Linux x64, así que el kit registra `inspect-macho` como la herramienta de diseño para macOS.
- `10-mcp-13-analyze-function-missing.json`: `analyze_function` con `procedure: "_nothing"` devuelve `isError: true` y el sobre `invalid_request` en `content[0].text`.
- `12-evidence-export.txt`: el archivo canónico que escribe `rea evidence-export` tiene el mismo contenido JSON que el archivo que escribió `export_evidence_bundle` por MCP, con otro orden de bytes. La CLI ordena las claves y no escribe salto de línea final.
- `13-evidence-import-rea-6.5.0.json`: `evidence_integrity_mismatch`, categoría `integrity_mismatch`, en `records.3.evidence_id`. rea 6.7.0 pone un `relationship_coverage` `null` en la identidad de un registro, así que el primer registro de 6.5.0 sin cobertura ya no verifica.
- `18-setup-claude-jsonc.json`: `needs_human`. Claude Code lee JSON estricto, así que el setup rechaza el comentario y la coma final antes de hacer una copia o escribir.
- `14-compare-bundles.json`: `status: "unknown"` con 10 registros sin resolver. Los dos paquetes vienen de compilaciones distintas, así que ningún registro es miembro de ambos, y el paquete no lleva marcador de completitud de inventario.

## Fixtures

Todos los fixtures son programas escritos para este manual. `ledger.c` tiene cuatro funciones: `percent_change` (división con una guarda de cero), `grade` (un switch sobre `score / 10`, compilado a una tabla de búsqueda y una multiplicación por `0x66666667`), `total` (un bucle sobre memoria) y `grade_label` (una llamada y una referencia a datos). `ledger-main.c` es un `main` pequeño que analiza sus argumentos e imprime los resultados.

| Ruta | Comando de compilación, corrido en `fixtures/` | Reproducible |
|---|---|---|
| `ledger-x86_64-O0.o`, `-O1.o`, `-O2.o` | `clang -target x86_64-unknown-linux-gnu -O<n> -fno-asynchronous-unwind-tables -c ledger.c -o ledger-x86_64-O<n>.o` | byte a byte |
| `ledger-arm64-O1.o`, `ledger-arm64-O2.o` | `clang -O<n> -fno-asynchronous-unwind-tables -c ledger.c -o ledger-arm64-O<n>.o` | byte a byte |
| `ledger-arm64-O1`, `ledger-arm64-O2` | `clang -O<n> -o ledger-arm64-O<n> ledger.c ledger-main.c` | byte a byte con el mismo nombre de salida. La firma de código ad hoc del enlazador lleva el nombre del archivo, así que un enlace a otro nombre da otros bytes |
| `wasm/ledger.wasm` | `wat2wasm wasm/ledger.wat -o wasm/ledger.wasm` | byte a byte |
| `js-app/` | ninguno, seis archivos de origen | |

Los bytes confirmados son los que describe cada registro en `out/`. `--build-fixtures` los reconstruye todos en el lugar e imprime qué archivos cambiaron. Con la cadena de herramientas de grabación cada reconstrucción reprodujo los bytes confirmados. Un clang distinto cambia los ejecutables y los objetos, y con ellos cada SHA-256, `evidence_id` y digest de paquete en `out/`, así que `run.py` debe correr de nuevo tras tal cambio.

`js-app/` es una aplicación pequeña al estilo Electron: `main.js` crea una `BrowserWindow` con un script de precarga y tres manejadores de `ipcMain`, `preload.js` expone una API `ledger` por `contextBridge`, `renderer.js` llama a `fetch`, `localStorage` y la API expuesta, y `ledger.js` porta las cuatro funciones de C a JavaScript. `wasm/ledger.wat` es un módulo de texto de WebAssembly escrito a mano con las mismas cuatro funciones como exportaciones, una importación (`env.log`), una memoria y un segmento de datos con las etiquetas de calificación.

`bundle-rea-6.5.0-O1.json` es el paquete O1 que grabó la edición 6.5.0 de este kit, guardado byte a byte para mostrar cómo trata 6.7.0 un paquete más viejo. `setup/claude-jsonc.json` y `setup/claude-duplicate.json` son dos archivos pequeños de configuración de Claude Code para el paso de setup. Ninguno de los tres lo reconstruye `--build-fixtures`.

`invoice` e `invoice.c` son el programa de prueba de humo de la coordinación y este kit no los usa. `00-fixtures.txt` los enumera con los demás.
