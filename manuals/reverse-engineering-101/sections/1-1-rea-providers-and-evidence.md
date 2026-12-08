# rea, proveedores y Evidence

> rea estandariza la pregunta, la sesión y el registro de Evidence, y deja importación, análisis y descompilación al motor que bindea, aquí Ghidra 12.1.4.

Compilaste `ledger.c` con `clang -O1` y quieres saber qué hace el código de máquina de `percent_change` cuando `before` es 0. Puedes abrir el archivo en Ghidra y leer el listado tú mismo. También puedes pedirselo a rea. Rea se lo pide a Ghidra por ti y devuelve un registro que dice qué encontró y cómo lo sabe. Esta sección traza la línea entre los dos programas.

Al terminar esta sección puedes nombrar lo que rea agrega a Ghidra, lo que nunca hace, y qué adapter usar para una pregunta.

## Tres cosas que estandariza rea

**Evidence:** el único tipo de registro que devuelve toda llamada de análisis exitosa. Es un objeto estricto con 16 campos. Los campos son `evidence_id`, `subject`, `provider`, `analysis_profile`, `predicate_type`, `operation`, `parameters`, `raw_result`, `normalized_result`, `confidence`, `authority`, `environment`, `limitations`, `relationship_coverage`, `locations` y `evidence_links`.

El id es `ev_` y un SHA-256 del contenido semántico. La misma observación de los mismos bytes recibe el mismo id en cualquier máquina. El id cubre `relationship_coverage` también cuando su valor es `null`. Así que un registro de un rea más viejo puede fallar la comprobación en uno más nuevo ([la sección 5.4](#s-evidence-bundles-export-and-import)). `confidence` es una de `observed`, `derived` o `inferred`, y `authority` dice qué tipo de fuente respalda el hecho.

Los docs de MCP fijan la regla para las herramientas. Una herramienta que produce evidencia devuelve el registro Evidence canónico completo dos veces: una vez como texto y otra como structured content {{mcp Tool results}}. [La sección 1.2](#s-rea-function-end-to-end) lee un registro campo por campo, y [la Parte 5](#p-5) cubre el registro completo.

**Provider:** un motor de análisis detrás de una interfaz. `GhidraProvider implements AnalysisProviderCandidate` y ofrece `identity()`, `capabilities()`, `inspectAvailability()`, `inspectTargetSupport(target)`, `resolveAnalysisProfile(...)` y `createClient(...)`. En 6.7.0 la sesión guarda cuatro proveedores profundos, `hopper`, `ghidra`, `ida` y `kuna`, más proveedores auxiliares que no necesitan motor. Este manual usa solo `ghidra`. Kuna es un programa que tú instalas, su cobertura registrada es en Linux, y el Mac de la captura lo reporta `not_configured`.

El registry ordena candidatos por id y selecciona uno sin iniciarlo. El orden de registro nunca cambia la elección ni lo que ve el llamante. Una vez bindeado, un proveedor se queda bindeado: rea no intercambia otro proveedor después de un fallo en runtime {{mcp Identity and discovery}}.

**Adapter:** la manera en que un llamante alcanza la sesión. El CLI one-shot tiene 153 comandos y un alias, y el servidor MCP tiene 207 herramientas y 6 prompts. `server_identity.catalog.counts` de la captura reporta esos números ([la captura](manuals/reverse-engineering-101/capture/out/02-capabilities.json)). Los dos adapters comparten un `BinarySession`, que posee el único objetivo activo para el CLI y el servidor MCP. Los nombres CLI usan guiones y los nombres MCP usan `_` entre palabras. La familia nativa rompe la regla: `rea function` llama `analyze_function`, `rea decompile` llama `procedure_pseudo_code` y `rea analyze` llama `binary_overview`.

rea no planea una investigación por ti. Los maintainers escriben el reparto en su roadmap ([rea issue 32](https://github.com/morluto/rea/issues/32)). El agent escoge el objetivo y construye la investigación desde resultados de inspección, captura, tracing y comparación. El mismo texto pide a los resultados de herramientas mantener separados observations, inferences y unknowns. Así que el plan se queda contigo o con tu agent, y rea responde cada pregunta con un registro que puedes comprobar.

La captura usó los dos adapters sobre el mismo archivo:

```listing
title: cuatro comandos one-shot y su exit status
source: capture/out/00-commands.txt
lang: text
note: Cortado a los primeros cuatro comandos. El tiempo de cada comando está cortado, porque cambia con cada grabación, y los otros comandos están cortados.
---
$ rea doctor --provider ghidra --format json --filter-output healthy,environment_healthy,scope,scope_checks
[exit 0] (… s) -> 01-doctor-ghidra.json

$ rea capabilities --format json
[exit 0] (… s) -> 02-capabilities.json

$ rea inspect-artifact fixtures/ledger-arm64-O1 --format json
[exit 0] (… s) -> 03-inspect-artifact.json

$ rea inspect-binary-layout fixtures/ledger-x86_64-O1.o --format json
[exit 1] (… s) -> 04-inspect-binary-layout.json
…
```

Los primeros tres comandos terminan en cerca de un segundo, porque ninguno inicia Ghidra. El cuarto falla, y [la sección 3.2](#s-inspect-binary-layout-and-the-load-image) explica por qué. [La figura](#fig-1-1) coloca cada nombre en su lado de la línea.

```figure
id: fig-1-1
kind: layers
title: lo que estandariza rea y lo que deja a Ghidra
claim: rea posee los adapters, la sesión y el registro de Evidence, y Ghidra posee la importación, el análisis y la descompilación.
caption: Lee cada stack de arriba abajo. Los conteos vienen de las capturas de capabilities y overview, y los nombres de archivo de la lista de fixtures. Los nombres de clase vienen del diagrama de arquitectura de rea en el tag.
```

## Lo que rea deja a Ghidra

rea no tiene desensamblador ni descompilador propio. Para un ejecutable nativo inicia `analyzeHeadless` sobre un proyecto temporal nuevo e importa una copia privada del archivo. Deja correr el auto-análisis por defecto de Ghidra, y luego hace preguntas sobre un socket. Las respuestas son de Ghidra.

Cada registro `analyze_function` dice en sus limitations que el dossier de la función junta lo que reportaron Ghidra. Esos son el FunctionManager, Listing, ReferenceManager, BasicBlockModel y el descompilador ([la captura](manuals/reverse-engineering-101/capture/out/06-function-percent-change.json)). Los docs del proveedor trazan la misma línea. El pseudocódigo es lo que produjo el descompilador de Ghidra, y ni él ni el assembly son la fuente original {{ghidra Admitted function-analysis semantics}}.

**Bridge:** `ReaGhidraBridge.java`, un `GhidraScript` que `analyzeHeadless` corre como su último post-script y que después sirve peticiones sobre un Unix socket. Una petición es una línea JSON, `{ id, token, method, params }`, y una respuesta es `{ id, ok: true, result }` o `{ id, ok: false, error }`. El bridge responde 17 métodos de inventario y 13 métodos de función a través de un `switch` de Java. [La Parte 4](#p-4) sigue cada uno de ellos.

Ghidra también posee el costo. Cada comando one-shot que necesita Ghidra tomó 7 a 9 s en el Mac de la captura ([las capturas](manuals/reverse-engineering-101/capture)). La importación y el auto-análisis toman la mayor parte de ese tiempo. Dentro de una sesión MCP la primera llamada a Ghidra tomó 5 a 7 s ([las capturas](manuals/reverse-engineering-101/capture)). Cada llamada posterior sobre el mismo archivo tomó menos de 100 ms.

## Lo que rea lee por sí mismo

Antes de que corra cualquier motor, rea lee el archivo. Detecta ELF desde `7f 45 4c 46`, `MZ` y los cuatro valores mágicos de Mach-O. Hashea cada objetivo con SHA-256 en chunks de 64 KiB. Conoce diez arquitecturas: `x86`, `x86_64`, `arm`, `arm64`, `mips`, `6502`, `riscv`, `powerpc`, `m68k` y `hexagon`. Un raw binary no tiene cabecera, así que el llamante nombra su arquitectura. Solo un raw binary puede ser `6502` o `m68k` big-endian, y su dirección de entrada debe convenir al procesador.

Dos comandos muestran el resultado sin Java. `rea inspect-artifact` recorre el archivo con el proveedor `rea-artifact-graph` y devuelve un registro Evidence en menos de un segundo, sin Java ([la captura](manuals/reverse-engineering-101/capture/out/03-inspect-artifact.json)). En macOS, `rea inspect-macho` corre las herramientas de Xcode vía `xcrun` y tomó cerca de tres segundos ([la captura](manuals/reverse-engineering-101/capture/out/04-inspect-macho.json)). [La Parte 3](#p-3) lee esos registros.

## Formatos más allá del código nativo

rea tiene tres lectores más que este manual toca. `inspect-wasm-artifact` lee un módulo WebAssembly a través de las herramientas WABT. `inspect-go-binary` lee información de build de Go. El formato raw-binary abre un archivo que no tiene cabecera, en una arquitectura y una dirección de entrada que tú nombres. La captura corrió `inspect-wasm-artifact` sobre el módulo fixture, y el comando salió con 0 ([la captura](manuals/reverse-engineering-101/capture/out/16-inspect-wasm-artifact.json)). [La sección 6.2](#s-inspect-wasm-artifact) lee ese registro.

```takeaways
- Pídele a rea un registro de Evidence, y lee el listado de Ghidra cuando dudes.
- Usa el CLI para una pregunta y el servidor MCP para una sesión de muchas.
- Trata los 16 campos como el contrato, y el dossier dentro de `normalized_result` como la respuesta de Ghidra.
- Espera 7 a 9 s por la primera pregunta a Ghidra sobre un archivo, y milisegundos después.
```

Sources: mcp Tool results, Identity and discovery (rea docs/mcp-contracts.md); ghidra Admitted function-analysis semantics (rea docs/ghidra-provider.md); rea at 27dc42d: src/domain/evidence.ts, src/ghidra/GhidraProvider.ts, src/composition/binary.ts, src/application/binary/AnalysisProviderRegistry.ts, src/application/binary/BinarySession.ts, src/cliCommandNames.ts, src/ghidra/GhidraClient.ts, src/ghidra/GhidraClientWire.ts, src/ghidra/protocol.ts, src/ghidra/GhidraInventoryValues.ts, src/ghidra/GhidraFunctionValues.ts, bridge/ghidra/ReaGhidraBridge.java, src/domain/binaryTarget.ts, src/application/BinaryTargetResolver.ts, src/domain/binaryTargetTypes.ts, src/catalogIdentity.ts, src/go/GoBinaryProvider.ts, src/wasm/WabtArtifactProvider.ts, src/kuna/KunaProvider.ts, docs/architecture.mermaid, docs/roadmap.md; rea issue 32 (roadmap); capture/README.md; capture/out/00-commands.txt, 00-fixtures.txt, 02-capabilities.json, 03-inspect-artifact.json, 04-inspect-macho.json, 05-analyze-arm64-O1.json, 06-function-percent-change.json, 10-mcp-session.txt, 16-inspect-wasm-artifact.json