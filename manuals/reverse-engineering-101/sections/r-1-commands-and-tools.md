# Comandos y herramientas usados en este manual

> Cada comando de rea y herramienta MCP que corrieron las capturas, con lo que responde, el archivo de captura que guarda su salida, y la sección que lo explica.

rea 6.7.0 tiene 153 comandos CLI y 207 herramientas MCP. `binary_session` reporta esos conteos en su catálogo ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-04-binary-session.json)). El kit de captura corrió 17 comandos one-shot y 13 herramientas. Corrió también `rea mcp` y los dos métodos MCP con los que arranca cada sesión.

Los nombres CLI unen palabras con `-` y los nombres MCP con `_`. Tres comandos nativos se mapean a herramientas con otros nombres: `function` llama `analyze_function`, `decompile` llama `procedure_pseudo_code` y `analyze` llama `binary_overview`. La captura pasó `--format json` a cada comando y `--filter-output` con una lista de claves donde un registro no cabía entero ([la captura](manuals/reverse-engineering-101/capture/out/00-commands.txt)).

Los flags de salida `--format`, `--filter-output`, `--token-limit` y `--token-offset` aceptan la forma `--flag=value`, como en `--format=json` {{cli Output and exit status}}. Las corridas de setup usaron la misma forma para `--skill=false`.

## Comandos CLI

| Comando | Responde | Salida registrada | Sección |
|---|---|---|---|
| `rea doctor --provider ghidra` | si el proveedor y su entorno están healthy, una comprobación por fila | [salida](manuals/reverse-engineering-101/capture/out/01-doctor-ghidra.json) | [2.2](#s-rea-doctor-and-the-ghidra-provider) |
| `rea capabilities` | las operaciones de cada proveedor en grupos, con la disponibilidad, los efectos y las limitaciones de cada grupo, y la disponibilidad de cada proveedor | [salida](manuals/reverse-engineering-101/capture/out/02-capabilities.json) | [2.3](#s-rea-capabilities) |
| `rea inspect-artifact <path>` | el grafo de artefacto direccionado por contenido de un archivo o paquete | [salida](manuals/reverse-engineering-101/capture/out/03-inspect-artifact.json) | [3.1](#s-inspect-artifact) |
| `rea inspect-binary-layout <path>` | las secciones, símbolos y reubicaciones de ELF vía el perfil pwntools, solo Linux x64, así que falla en macOS con `capability_unavailable` | [salida](manuals/reverse-engineering-101/capture/out/04-inspect-binary-layout.json) | [3.2](#s-inspect-binary-layout-and-the-load-image) |
| `rea inspect-macho <path>` | los load commands de Mach-O, segmentos, secciones, imports, exports y metadatos de build | [salida](manuals/reverse-engineering-101/capture/out/04-inspect-macho.json) | [3.2](#s-inspect-binary-layout-and-the-load-image) |
| `rea analyze <path> --provider ghidra` | `binary_overview`: el documento, sus segmentos y los conteos de procedimientos y strings | [salida](manuals/reverse-engineering-101/capture/out/05-analyze-arm64-O1.json), [salida](manuals/reverse-engineering-101/capture/out/05-analyze-x86_64-O1.json) | [3.4](#s-analyze-overview) |
| `rea function <path> <name> --provider ghidra` | el dossier `analyze_function` de un procedimiento | [salidas](manuals/reverse-engineering-101/capture/out) | [4.6](#s-analyze-function-and-pseudocode) |
| `rea decompile <path> <name> --provider ghidra` | el `procedure_pseudo_code` de un procedimiento | [salidas](manuals/reverse-engineering-101/capture/out) | [4.6](#s-analyze-function-and-pseudocode) |
| `rea address-to-file-offset <path> <address> --provider ghidra` | el offset de archivo de una dirección virtual | [salida](manuals/reverse-engineering-101/capture/out/08-address-to-file-offset.json) | [3.3](#s-address-to-file-offset) |
| `rea inspect-evidence-bundle '{"path":..., "detail": "summary"}'` | una fila por registro de un bundle, sin los payloads | [salidas](manuals/reverse-engineering-101/capture/out) | [5.4](#s-evidence-bundles-export-and-import) |
| `rea evidence-export <bundle> <out>` | una copia canónica de un bundle, con claves ordenadas | [salida](manuals/reverse-engineering-101/capture/out/12-evidence-export.json), [salida](manuals/reverse-engineering-101/capture/out/12-evidence-export.txt) | [5.4](#s-evidence-bundles-export-and-import) |
| `rea evidence-import <bundle>` | la validación de cada id de registro y manifest de un bundle, y el rechazo de un bundle cuyos ids no verifican | [salida](manuals/reverse-engineering-101/capture/out/13-evidence-import.json), [salida](manuals/reverse-engineering-101/capture/out/13-evidence-import-rea-6.5.0.json) | [5.4](#s-evidence-bundles-export-and-import) |
| `rea compare <left> <right>` | los dos bundles por pertenencia de registros y revisiones de unknowns | [salida](manuals/reverse-engineering-101/capture/out/14-compare-bundles.json) | [5.5](#s-compare-and-compare-functions) |
| `rea analyze-javascript-application <dir>` | el grafo de aplicación de una aplicación JavaScript o Electron, sin ejecutarla | [salida](manuals/reverse-engineering-101/capture/out/15-js-app.json), [salida](manuals/reverse-engineering-101/capture/out/15-js-app-graph.json) | [6.1](#s-analyze-javascript-application) |
| `rea inspect-analysis-view <request.json>` | un resumen o una página de un registro guardado | [salida](manuals/reverse-engineering-101/capture/out/15-js-app-view-summary.json), [salida](manuals/reverse-engineering-101/capture/out/15-js-app-view-modules.json) | [6.1](#s-analyze-javascript-application) |
| `rea inspect-wasm-artifact <path>` | el resultado de validación, las secciones y la interfaz de import y export de un módulo WebAssembly, de WABT 1.0.42 | [salida](manuals/reverse-engineering-101/capture/out/16-inspect-wasm-artifact.json) | [6.2](#s-inspect-wasm-artifact) |
| `rea setup --client claude_code --skill=false` | el plan o el resultado de escribir la entrada de rea en la configuración de Claude Code | [salida](manuals/reverse-engineering-101/capture/out/18-setup-claude-jsonc.json), [salida](manuals/reverse-engineering-101/capture/out/18-setup-claude-duplicate.json), [salida](manuals/reverse-engineering-101/capture/out/18-setup-configs.txt) | [8.1](#s-the-rea-mcp-server) |
| `rea mcp` | el servidor MCP sobre stdio | [salidas](manuals/reverse-engineering-101/capture/out), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-server.log) | [8.1](#s-the-rea-mcp-server) |

El CLI documenta su exit status {{cli Output and exit status}}. Es `0` cuando la operación completó, con evidencia parcial o preguntas abiertas permitidas. Es `1` cuando no pudo completar, y `128 + N` cuando la señal `N` terminó el proceso. Tres comandos salieron con `1` en la captura. Son `inspect-binary-layout` sobre un archivo Mach-O, `evidence-import` sobre un bundle de rea 6.5.0 y un dry run de setup. Un `--provider` explícito gana sobre `REA_ANALYSIS_PROVIDER`, y sin ninguno de los dos rea usa el único proveedor disponible que soporta el objetivo {{cli Choose a provider}}.

## Métodos y herramientas MCP

| Nombre | Responde | Hints | Comando CLI | Salida registrada | Sección |
|---|---|---|---|---|---|
| `initialize` | la versión de protocolo negociada, las capacidades del servidor, `serverInfo` y la cadena de instrucciones | method | | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-01-initialize.json) | [8.1](#s-the-rea-mcp-server) |
| `tools/list` | las 207 herramientas con sus schemas y anotaciones | method | | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-02-tools-list.json) | [8.1](#s-the-rea-mcp-server) |
| `open_binary` | el objetivo abierto: path, formato, clase, SHA-256, arquitectura, con el proveedor bindeado y no iniciado | open world | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-03-open-binary-O1.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-16-open-binary-O2.json) | [4.1](#s-open-binary-and-the-headless-bridge) |
| `binary_session` | el objetivo actual, el binding, el run id, la disponibilidad de herramientas, las client features y la identidad del servidor | open world | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-04-binary-session.json) | [8.1](#s-the-rea-mcp-server) |
| `list_procedures` | cada procedimiento analizado como dirección y nombre, con flags de thunk y external | | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-05-list-procedures.json) | [4.2](#s-list-procedures-and-function-bodies) |
| `procedure_assembly` | el assembly de un procedimiento como una cadena | | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-06-procedure-assembly-grade.json) | [4.3](#s-procedure-assembly) |
| `xrefs` | las direcciones que referencian una dirección | | `rea xrefs` | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-07-xrefs-grade.json) | [4.4](#s-xrefs-and-the-jump-table) |
| `list_strings` | cada string definido con encoding, terminación y longitud en bytes | | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-08-list-strings.json) | [4.5](#s-list-strings) |
| `analyze_function` | el dossier de un procedimiento | | `rea function` | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-09-analyze-function-percent-change-O1.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-10-analyze-function-grade-O1.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-11-analyze-function-total-O1.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-12-analyze-function-grade-label-O1.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-13-analyze-function-missing.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-17-analyze-function-percent-change-O2.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-18-analyze-function-total-O2.json) | [4.6](#s-analyze-function-and-pseudocode) |
| `export_evidence_bundle` | el path, el conteo de bytes, el conteo de registros y el conteo de unknowns del bundle que escribió | destructive | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-14-export-evidence-bundle-O1.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-19-export-evidence-bundle-O2.json) | [5.4](#s-evidence-bundles-export-and-import) |
| `import_evidence_bundle` | los registros importados y el nuevo total | | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-23-import-evidence-bundle-O1.json) | [5.4](#s-evidence-bundles-export-and-import) |
| `compare_functions` | dos dossiers en ocho dimensiones | | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-20-compare-functions-percent-change.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-21-compare-functions-total.json) | [5.5](#s-compare-and-compare-functions) |
| `verify_reconstruction` | pass, fail o unknown por cada claim declarado | | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-22-verify-reconstruction.json) | [7.1](#s-verify-reconstruction) |
| `close_binary` | `null`, después de que el proveedor y el proyecto efímero desaparecieron | destructive, not idempotent | none | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-15-close-binary-O1.json), [salida](manuals/reverse-engineering-101/capture/out/10-mcp-25-close-binary-O2.json) | [4.1](#s-open-binary-and-the-headless-bridge) |
| `inspect_wasm_artifact` | la validación WABT, las secciones y la interfaz de un módulo WebAssembly, como Evidence | open world | `rea inspect-wasm-artifact` | [salida](manuals/reverse-engineering-101/capture/out/10-mcp-24-inspect-wasm-artifact.json) | [6.2](#s-inspect-wasm-artifact) |

La columna de hints lee las cuatro anotaciones de cada herramienta en `tools/list`: `readOnlyHint`, `destructiveHint`, `idempotentHint` y `openWorldHint`. Una celda vacía significa read-only falso, destructivo falso, idempotente verdadero y open world falso. Es la forma de la mayoría de las herramientas de análisis. "None" en la columna CLI significa que la herramienta es de las 65 que no tienen comando CLI.

## Variables de entorno que fijó la captura

| Variable | Efecto en 6.7.0 | Documentado en |
|---|---|---|
| `GHIDRA_INSTALL_DIR` | la instalación de Ghidra, un path absoluto | {{install Ghidra}} |
| `JAVA_HOME` | el JDK, un path absoluto | {{install Ghidra}} |
| `REA_GHIDRA_STARTUP_TIMEOUT_MS` | el deadline de arranque, 330,000 ms por defecto | {{mcp Ghidra first-query deadlines and recovery}} |
| `REA_ANALYSIS_PROVIDER` | la elección de proveedor vigente que `--provider` y `provider_id` sobreescriben | {{cli Choose a provider}} |
| `REA_MCP_INPUT_SCHEMA_PROFILE` | `compact` renderiza cada schema de entrada anunciado dentro de 13,312 bytes | {{mcp Compact input schema profile}} |
| `REA_MCP_MAX_RESPONSE_BYTES` | el presupuesto de respuesta, al menos 10,485,760, leído al arranque | {{mcp Tool results}} |
| `REA_WABT_BIN_DIRECTORY` | el directorio absoluto que guarda `wasm-validate`, `wasm-objdump` y `wasm2wat` de WABT 1.0.42 | rea docs/wasm-artifacts.md, Offline WebAssembly artifacts |
| `HOME` y `CLAUDE_CONFIG_DIR` | solo para las corridas de setup, un directorio de trabajo privado, así setup encontró y escribió solo el archivo de prueba copiado | {{install Limit REA to one project or agent profile}} |

El kit de captura también quitó `PWD` y `JAVA_TOOL_OPTIONS` del entorno de cada proceso de rea ([la captura](manuals/reverse-engineering-101/capture/README.md)). Los paths de los registros y el lanzamiento de Java se mantuvieron iguales de corrida en corrida.

El kit no fijó `REA_KUNA_COMMAND`, el path absoluto de un ejecutable `kuna` que tú aportas. Sin él el proveedor Kuna reporta `not_configured` ([la sección 2.3](#s-rea-capabilities)).

Sources: capture/out/00-commands.txt, 02-capabilities.json, 13-evidence-import-rea-6.5.0.json, 18-setup-claude-jsonc.json, 18-setup-claude-duplicate.json, 10-mcp-session.txt, 10-mcp-02-tools-list.json, 10-mcp-04-binary-session.json, 04-inspect-binary-layout.json, 16-inspect-wasm-artifact.json, 10-mcp-24-inspect-wasm-artifact.json, 00-versions.txt; capture/README.md; rea docs/cli.md (Native analysis, Choose a provider, Import, export and compare Evidence, Output and exit status), docs/installation.md (Limit REA to one project or agent profile), docs/kuna-provider.md, docs/mcp-contracts.md (Compact input schema profile, Tool results), docs/wasm-artifacts.md (Offline WebAssembly artifacts); rea at 27dc42d: src/cliCommandNames.ts, src/config/environment.ts, src/config/providerStartupTimeout.ts, src/contracts/toolEffects.ts, src/contracts/wasm/wasmToolContracts.ts