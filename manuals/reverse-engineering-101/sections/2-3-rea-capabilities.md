# rea capabilities

> rea capabilities agrupa cada operación con sus efectos secundarios declarados, así sabes antes de la llamada si inicia un proceso, escribe archivos o edita la base de datos.

Un agent está por llamar una herramienta sobre un archivo que le diste. Algunas operaciones de rea inician un proceso Java, y algunas escriben un directorio de runtime. Tres editan los nombres en la base de datos de análisis, y una operación de Hopper abriría una ventana. Quieres esa lista antes de la llamada, no después. `rea capabilities` la imprime, y el mismo registro llega a un agent como la herramienta MCP `binary_session`.

Al terminar esta sección puedes leer un capability group, nombrar los siete flags de efectos, y elegir las operaciones que no cambian nada.

## El comando y su registro

`capabilities` y `providers` se registran juntos, y la ayuda describe `capabilities` como la lista de capacidades y efectos secundarios de los proveedores. Ambos imprimen el status de la sesión, el mismo objeto que `binary_session` devuelve sobre MCP. Sin ningún objetivo abierto empieza con `open: false`:

```listing
title: la cabeza del registro de status
source: capture/out/02-capabilities.json
lang: json
note: Cortado a la primera agrupación del primer bloque de proveedor y a los primeros campos del candidato ghidra. Las otras tres agrupaciones de ese bloque, los otros tres bloques sin objetivo y los otros tres candidatos están cortados.
---
{
  "open": false,
  "cleanup_pending": false,
  "capabilities": [
    {
      "provider": {
        "id": "native-macos",
        "name": "macOS native inspection utilities",
        "version": null
      },
      "shared_limitations": [
        "Availability and textual formats depend on the installed macOS/Xcode toolchain."
      ],
      "groups": [
        {
          "operations": [
            "capture_native_ui_scenario",
            "observe_native_calls"
          ],
          "effects": [
            "launches_process",
            "may_show_ui",
            "may_access_network",
            "may_write_filesystem"
          ],
          "limitations": [],
          "available": true,
          "reason": null,
          "availability_code": null
        },
        …
  ],
  "analysis_provider_binding": null,
  "analysis_provider_candidates": [
    {
      "provider": {
        "id": "ghidra",
        "name": "Ghidra",
        "version": null
      },
      "availability": {
        "status": "available",
…
```

El registro tiene nueve campos de primer nivel en la captura: `open`, `cleanup_pending`, `capabilities`, `analysis_provider_binding`, `analysis_provider_candidates`, `analysis_run`, `analysis_activity`, `provider_operation_health` y `server_identity`. `capabilities` guarda las 19 operaciones que no necesitan un proveedor bindeado, en cuatro bloques de proveedor: `native-macos`, `rea-artifact-graph`, `rea-dotnet-static` y `sqlite`. Los ejemplos son `inspect_artifact`, `inspect_macho` y los lectores .NET gestionados. `analysis_provider_candidates` guarda los cuatro proveedores profundos con su disponibilidad y sus propios bloques de proveedor. `analysis_provider_binding` es `null` porque no hay ningún objetivo abierto, y cada candidato reporta `target_support.status: "unknown"` con la razón `No target is open.`.

`cleanup_pending` es false en la captura. Se vuelve true mientras la sesión guarda un proceso de proveedor o un archivo que no pudo limpiar. Puede ser true con `open: false` {{mcp Identity and discovery}}. Léelo antes de abrir el siguiente objetivo, porque un objetivo cerrado no prueba que sus recursos fueran liberados.

Una operación sin objetivo no está disponible en el Mac de la captura. `inspect_sqlite_database` tiene `available: false` y el código `unsupported_version`. Su razón dice que necesita Node.js 24.15 o una release 24.x posterior, o Node.js 26 o posterior. El Mac de la captura corre Node 22.22.0.

**Capability group:** una lista de operaciones que comparten un flag `available`, una lista de efectos y una lista de limitaciones. La lista `effects` nombra solo los flags que son true. La lista de limitaciones completa de una operación es el `shared_limitations` del bloque seguido de las `limitations` de la agrupación. Cuando una agrupación no está disponible, `reason` y `availability_code` dicen por qué. La sesión construye las agrupaciones desde los descriptors de cada proveedor, así que los nombres de campo son los mismos para todo proveedor. [La figura](#fig-2-3) muestra una.

```figure
id: fig-2-3
kind: structure
title: un capability group, analyze_function bajo ghidra
claim: Un capability group responde cuatro preguntas antes de cualquier llamada: si la operación está disponible, qué inicia, qué escribe y qué cambia.
caption: Lee el campo, su valor para la agrupación analyze_function en el bloque ghidra, y la nota. De capture/out/02-capabilities.json, con el schema de src/contracts/toolOutputSchemaPrimitives.ts en el tag.
```

## Los siete efectos

La lista `effects` de una agrupación nombra flags de un set fijo de siete. Un flag que la lista no nombra es false para toda operación de la agrupación.

| Flag | Significado | True en la captura para |
|---|---|---|
| `mutates_artifact` | la operación edita la base de datos de análisis: nombres o comentarios | 3 operaciones de Ghidra, 6 de Hopper |
| `launches_process` | la operación inicia un programa, aquí la JVM de Ghidra o una herramienta de macOS | toda operación de Ghidra, Hopper y Kuna, 12 sin objetivo |
| `may_show_ui` | puede abrirse una ventana | toda operación de Hopper, 4 de IDA, 2 sin objetivo |
| `may_access_network` | la operación puede abrir una conexión | toda operación del adapter de IDA, 2 sin objetivo |
| `may_write_filesystem` | la operación escribe archivos, aquí la raíz de runtime y el proyecto | toda operación de Ghidra y Kuna, 6 de Hopper, 6 sin objetivo |
| `changes_permissions` | la operación cambia permisos de archivo o de proceso | nada |
| `requires_root` | la operación necesita root | nada |

Dos flags necesitan una segunda mirada. `mutates_artifact` suena a una escritura sobre tu archivo, y no lo es. Una limitation compartida del bloque de Ghidra dice: "The imported Program and temporary project are ephemeral and deleted on close. Annotation operations edit session database metadata; original executable bytes are never written." ([la captura](manuals/reverse-engineering-101/capture/out/02-capabilities.json)). Las tres operaciones que lo fijan, `annotate_native_function`, `set_address_name` y `set_addresses_names`, renombran símbolos en la base de datos de Ghidra. La edición muere con la sesión.

`may_write_filesystem` es true para toda operación de Ghidra, incluso `list_documents`. La primera llamada escribe la raíz de runtime, la copia privada y el proyecto ([la sección 1.2](#s-rea-function-end-to-end)). [La figura](#fig-2-4) cuenta los flags por proveedor.

```figure
id: fig-2-4
kind: comparison
title: efectos declarados por proveedor en la captura
claim: Toda operación de Ghidra declara launches_process y may_write_filesystem, tres también declaran mutates_artifact, y ninguna operación en la captura declara changes_permissions o requires_root.
caption: Lee una columna por proveedor y una fila por flag, y cada celda cuenta las operaciones que declaran el flag. Contado desde la captura de capabilities.
```

## Cuatro candidatos, uno bindeado

```listing
title: los tres candidatos que no están disponibles
source: capture/out/02-capabilities.json
lang: json
note: Cortado al provider y la disponibilidad de hopper, ida y kuna. Sus diagnósticos, su target support y sus bloques de proveedor están cortados.
---
    {
      "provider": {
        "id": "hopper",
        "name": "Hopper Disassembler",
        "version": null
      },
      "availability": {
        "status": "unavailable",
        "code": "executable_missing",
        "reason": "Hopper launcher is missing or not executable: /Applications/Hopper Disassembler.app/Contents/MacOS/hopper",
…
    {
      "provider": {
        "id": "ida",
        "name": "IDA MCP adapter",
        "version": "1"
      },
      "availability": {
        "status": "unavailable",
        "code": "not_configured",
        "reason": "Set REA_IDA_MCP_CONFIG to an upstream IDA MCP JSON registration; see docs/ida-provider.md.",
…
    {
      "provider": {
        "id": "kuna",
        "name": "Kuna",
        "version": null
      },
      "availability": {
        "status": "unavailable",
        "code": "not_configured",
        "reason": "Set REA_KUNA_COMMAND to the absolute path of a caller-supplied kuna executable (verified with 1.833). REA does not download, install or update Kuna.",
…
```

El candidato `ghidra` está `available`, y sus `diagnostics` repiten las ocho comprobaciones de [la sección 2.2](#s-rea-doctor-and-the-ghidra-provider) con los mismos paths. Su bloque tiene 22 agrupaciones y 30 operaciones. Una agrupación es `read_binary_inventory_summary`, la operación detrás de los conteos de [la sección 3.4](#s-analyze-overview). `hopper` no está disponible con el código `executable_missing`, e `ida` y `kuna` con `not_configured`.

Cada candidato no disponible aún lista sus operaciones, 37 para Hopper, 13 para IDA y 13 para Kuna. Las agrupaciones de Hopper e IDA tienen `available: true` excepto el `search_bytes` de Hopper, que tiene `available: false` y la razón "Masked byte search has not been verified for Hopper.". Toda agrupación de Kuna tiene `available: false` con el código `not_configured` y la razón del candidato. Kuna no se corrió para este manual, porque su cobertura registrada es solo en Linux y el host de captura es un Mac.

La disponibilidad del motor y la disponibilidad de una operación son dos hechos distintos. Los docs mantienen las dos separadas: estos comandos describen los proveedores de sesiones binarias y las capacidades auxiliares {{cli Choose a provider}}. Con `--provider ghidra` o `provider_id: "ghidra"`, solo aplica el bloque de Ghidra.

## Las limitaciones son parte de la declaración

Toda operación de Ghidra lleva cuatro limitaciones compartidas antes de las suyas. La sesión sirve operaciones solo después de que el auto-análisis por defecto completa. El Program y el proyecto son efímeros. Cancelar una petición termina la base de datos y descarta anotaciones. Las direcciones son hexadecimales `0x` en minúsculas en el espacio por defecto ([la captura](manuals/reverse-engineering-101/capture/out/02-capabilities.json)).

Luego cada agrupación agrega las suyas, y estas son las oraciones que debes leer antes de confiar en una lista vacía. `list_strings` dice que una búsqueda vacía no prueba que el texto falte en el archivo. `procedure_callers` no declara ninguna limitation propia.

Su respuesta lleva `relationship_coverage`. El diagnóstico de Ghidra en ese campo dice que rea devuelve solo referencias de llamadas resueltas. Las llamadas computadas o indirectas que Ghidra no resolvió quedan desconocidas ([la captura](manuals/reverse-engineering-101/capture/out/06-function-percent-change.json)). La regla de diseño detrás de todas ellas: la cobertura que falta significa desconocido, no ausente {{design Define the contract}}.

## Un segundo vocabulario en tools/list

El registro termina con `server_identity`. Su `catalog` guarda dos cosas: los conteos, y tres digests SHA-256 del catálogo:

```listing
title: el catálogo en server_identity
source: capture/out/02-capabilities.json
lang: json
note: Cortado al catálogo. Los digests están cortados a ocho dígitos hex, y los otros campos de server_identity están cortados.
---
    "catalog": {
      "counts": {
        "cli_commands": 153,
        "mcp_tools": 207,
        "mcp_prompts": 6
      },
      "digests": {
        "tools_sha256": "af39310c…",
        "prompts_sha256": "7152916a…",
        "combined_sha256": "96d8f6e6…"
      }
    },
```

El catálogo no tiene entradas por herramienta. Los efectos secundarios de cada herramienta MCP están en las anotaciones de herramienta que devuelve `tools/list`:

```listing
title: la entrada de tools/list para xrefs
source: capture/out/10-mcp-02-tools-list.json
lang: json
note: Cortado al nombre, el título y las anotaciones. La descripción y los dos schemas están cortados.
---
        {
          "name": "xrefs",
          "title": "Xrefs",
          …
          "annotations": {
            "readOnlyHint": false,
            "destructiveHint": false,
            "idempotentHint": true,
            "openWorldHint": false
          },
          …
```

En el fuente, `xrefs` tiene `mutatesSession: true`, porque cada respuesta entra al ledger de Evidence. De ahí, rea deriva las anotaciones desde esos efectos, así que `readOnlyHint` es false. La capability de proveedor de `xrefs` aún no nombra `mutates_artifact`. Los dos vocabularios responden dos preguntas. La capability dice qué hace el motor a tu máquina, y las anotaciones dicen qué hace la herramienta a la sesión MCP. Lee la que coincide con tu pregunta, y no las mezcles.

```takeaways
- Corre `rea capabilities --format json` antes de la primera llamada en una máquina nueva.
- Trata `launches_process` y `may_write_filesystem` como el costo de toda operación de Ghidra.
- Evita `annotate_native_function`, `set_address_name` y `set_addresses_names` salvo que quieras renombres de sesión.
- Lee las limitaciones compartidas y las `limitations` de cada agrupación antes de leer un resultado vacío como ausencia.
```

Sources: cli Choose a provider (rea docs/cli.md); mcp Identity and discovery (rea docs/mcp-contracts.md); design Define the contract (rea docs/tool-design.md); rea at 27dc42d: src/cli/utilityCommands.ts, src/application/binary/BinarySessionStatus.ts, src/contracts/toolOutputSchemaPrimitives.ts, src/contracts/toolEffects.ts, src/serverIdentity.ts, src/catalogIdentity.ts, src/domain/relationshipCoverage.ts, src/ghidra/GhidraProviderCapabilities.ts, src/kuna/KunaProvider.ts, docs/kuna-provider.md, bridge/ghidra/ReaGhidraBridge.java; capture/out/02-capabilities.json, 06-function-percent-change.json, 10-mcp-02-tools-list.json