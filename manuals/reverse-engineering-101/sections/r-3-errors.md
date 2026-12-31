# Errores vistos en las capturas

> Tres envelopes de error, dos códigos de indisponibilidad, una negativa de setup, y dos conclusiones rechazadas aparecen en las capturas, y cada error de rea tiene los cinco campos.

El kit de captura registró tres llamadas que fallaron y guardó cada respuesta entera. Las tres vinieron de la propia proyección de errores de rea, dos de la CLI y una del servidor MCP. Otros archivos guardan códigos que no son errores. Muestran providers que no están instalados, un plan de setup que necesita a una persona, y una comparación sin conclusión. Esta sección los lista a todos, y luego el esquema que siguen.

## Los tres envelopes de error

La CLI imprimió su envelope a stdout y salió con 1 cuando `inspect-binary-layout` encontró un archivo Mach-O en macOS:

```listing
title: capability_unavailable desde la CLI
source: capture/out/04-inspect-binary-layout.json
lang: json
note: No se recorta nada. El código de salida 1 está en [el registro del comando](manuals/reverse-engineering-101/capture/out/00-commands.txt).
---
{
  "code": "capability_unavailable",
  "category": "unsupported_provider",
  "message": "The initial real-verified pwntools artifact profile supports Linux x64 only.",
  "retryable": false,
  "remediation": {
    "action": "The initial real-verified pwntools artifact profile supports Linux x64 only."
  },
  "details": {
    "provider_id": "pwntools-elf",
    "operation": "inspect_binary_layout",
    "reason": "The initial real-verified pwntools artifact profile supports Linux x64 only."
  }
}
```

Por MCP la misma proyección viaja como texto. Un `tools/call` fallido devuelve `isError: true` y el `{ "error":... }` como JSON en `content[0].text`, sin `structuredContent`, porque el esquema de salida anunciado describe solo el éxito {{mcp Tool results}}. El kit de captura decodificó ese texto en `decoded_text` junto a la respuesta cruda:

```listing
title: invalid_request para un procedimiento que no existe
source: capture/out/10-mcp-13-analyze-function-missing.json
lang: json
note: La petición y la respuesta cruda están recortadas, y también la mayoría de los campos de details.diagnostics. La respuesta cruda guarda el mismo objeto como una cadena JSON. Los diagnostics recortados guardan el id del run de Ghidra, el endpoint del bridge, la salida del launch, y el mensaje de fallo remoto.
---
  "decoded_text": {
    "error": {
      "code": "invalid_request",
      "category": "invalid_input",
      "message": "Analysis input is invalid. Check the arguments and try again.",
      "retryable": true,
      "remediation": {
        "action": "Correct the listed arguments and retry."
      },
      "details": {
        "operation": "analyze_function",
        "issues": [
          {
            "path": [],
            "reason": "invalid_value",
            "message": "Unknown Ghidra procedure name or address: _nothing"
          }
        ],
        "diagnostics": {
          …
          "configured_jvm_max_heap": "2G",
          …
          "output_incomplete": false,
          …
          "failure_output": {
            …
            "complete": true
          },
          …
          "remote_code": "not_found",
          …
```

El bridge lanzó `not_found` con el mensaje en `issues[0].message`, y rea mapeó un `not_found` remoto a `AnalysisInputError`, cuyo código es `invalid_request`. El log del servidor lo registró dos veces, una por capa, la del bridge y la del servidor, ambas en nivel 40 ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-server.log)).

Los diagnostics te dicen si el lado de Ghidra puede explicar un fallo. `configured_jvm_max_heap` es el heap que rea dio a la JVM, `2G` cuando no se fija ni `GHIDRA_HEADLESS_MAXMEM` ni `GHIDRA_MAXMEM`. `failure_output` guarda el stdout y el stderr que Ghidra escribió durante la petición, vacíos aquí, y `complete: true` dice que no se perdió nada. `output_incomplete: false` dice lo mismo para toda la salida del proceso. Con salida vacía y un código remoto, el fallo está en tu entrada y no en el motor.

La CLI rechazó un bundle que escribió rea 6.5.0, antes de leer ningún registro en una sesión:

```listing
title: evidence_integrity_mismatch para un bundle viejo
source: capture/out/13-evidence-import-rea-6.5.0.json
lang: json
note: Recortado a la cabecera del envelope. La remediation repite el mensaje, y los details están recortados.
---
{
  "error": "Analysis failed",
  "code": "evidence_integrity_mismatch",
  "category": "integrity_mismatch",
  "message": "Evidence bundle does not match the bundle schema at records.3.evidence_id: Evidence semantic identifier does not match its record. Supply an unmodified bundle written by export_evidence_bundle or rea evidence-export.",
  "retryable": false,
…
```

El bundle no fue modificado. Cambió la regla del id: el hash ahora cubre `relationship_coverage` también cuando es `null`. Los records 0 a 2 son dossiers de `analyze_function` con un objeto de coverage. El record 3 es un record de `list_procedures` con coverage `null`, así que su id es el primero que falla ([R.2](#s-ref-evidence-fields)). La CLI salió con 1. La Evidence guardada no se migra, así que regenérala con la release que ejecutes.

Una llamada a una tool que el servidor no tiene nunca llega a la proyección de rea. El MCP SDK responde con un error JSON-RPC `-32602` y el mensaje `Tool <name> not found`, sin ningún tool result. La captura de 6.7.0 no tiene ninguna llamada así.

Un comando CLI mal escrito recibe el envelope del parser `COMMAND_NOT_FOUND` con un objeto `cta` que sugiere el comando más cercano. `analysisErrorProjectionSchema` no los define. Un script que lee errores de rea necesita una rama para un comando mal escrito o faltante antes de leer `category`. La captura de 6.7.0 tampoco tiene ninguna llamada así.

## Códigos que no son errores

`rea capabilities` lista cada provider con un objeto `availability`. Tres providers estaban ausentes en el host de captura, y sus códigos nombran la causa sin fallar el comando:

```listing
title: dos providers no disponibles
source: capture/out/02-capabilities.json
lang: json
note: Los objetos de availability de hopper e ida. Los diagnostics que siguen a cada uno están recortados, y también el objeto de kuna, que tiene el mismo código que ida.
---
      "availability": {
        "status": "unavailable",
        "code": "executable_missing",
        "reason": "Hopper launcher is missing or not executable: /Applications/Hopper Disassembler.app/Contents/MacOS/hopper",
…
      "availability": {
        "status": "unavailable",
        "code": "not_configured",
        "reason": "Set REA_IDA_MCP_CONFIG to an upstream IDA MCP JSON registration; see docs/ida-provider.md.",
```

`rea setup` sobre un archivo de Claude Code con un comentario devolvió `status: "needs_human"` y salió con 1 ([la captura](manuals/reverse-engineering-101/capture/out/18-setup-claude-jsonc.json), [la sección 8.1](#s-the-rea-mcp-server)). No planificó ninguna acción y reportó el estado de registro `invalid`. Es un resultado de setup y no un envelope de error, así que un script lee `status` y `remediation`, no `code`.

Dos resultados en las capturas rechazaron una conclusión y salieron con 0. `rea compare` sobre los dos bundles devolvió `status: "unknown"` con diez records sin resolver ([la captura](manuals/reverse-engineering-101/capture/out/14-compare-bundles.json), [la sección 5.5](#s-compare-and-compare-functions)). Ningún record es miembro de ambos bundles, y un bundle no dice si está completo. `verify_reconstruction` devolvió `status: "fail"` con dos claims fallidos ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-22-verify-reconstruction.json), [la sección 7.1](#s-verify-reconstruction)). Ninguno es un envelope de error, y los dos son resultados que dicen que la pregunta queda abierta o el claim es falso. Un script que trata un exit distinto de cero como la única señal de fallo se pierde los dos.

## La forma que tiene cada error de rea

| Campo | Significado |
| --- | --- |
| `code` | el discriminador, uno de los 20 códigos listados abajo |
| `category` | uno de diez: `invalid_input`, `unsupported_provider`, `unsupported_target`, `integrity_mismatch`, `truncated`, `cancelled`, `timeout`, `resource_constraint`, `unavailable`, `execution_failure` |
| `message` | una frase plana para una persona, sin nombres de providers ni razones internas |
| `retryable` | true para `artifact_changed`, `invalid_request`, `provider_timeout`, `cancelled`, `revision_conflict`, y `provider_unavailable`, para un error `capability_unavailable` que el provider marca como retryable, y para un error `resource_constraint` marcado retryable, o que trata sobre capacidad cuando no lleva marca |
| `remediation.action` | una frase que dice qué hacer |
| `details` | opcional, JSON libre para códigos genéricos, y un objeto fijo con `logical_path`, `declared_sha256`, `calculated_sha256`, y `unpacked` para `artifact_integrity_mismatch` |

Los códigos son `invalid_request`, `access_denied`, `artifact_changed`, `unreadable_output`, `capability_unavailable`, `unsupported_target`, `provider_unavailable`, `provider_timeout`, `resource_constraint`, `cancelled`, `artifact_integrity_mismatch`, `artifact_operation_failed`, `evidence_integrity_mismatch`, `truncated`, `process_capture_failed`, `cleanup_incomplete`, `revision_conflict`, `configuration_invalid`, `target_unavailable`, y `execution_failure`. Cada clase de error interna mapea a un código. `AnalysisInputError` mapea a `invalid_request`, `AnalysisCapabilityUnavailableError` a `capability_unavailable`, `AnalysisTimeoutError` a `provider_timeout`, y `ConfigurationError` a `configuration_invalid`. `NoBinaryOpenError` mapea a `target_unavailable`, y `ProviderAdapterError` a `execution_failure`. Un fallo cuyo cleanup dejó recursos propios detrás toma el código `cleanup_incomplete` cual fue el código base, y los lista en `details`. La documentación de rea publica la misma unión como un JSON Schema, `error-contract.schema.json`.

Dos códigos merecen una nota para el provider de Ghidra. `provider_timeout` es lo que devuelve la primera llamada con Ghidra cuando pasa el deadline de arranque de [la sección 8.1](#s-the-rea-mcp-server). `target_unavailable` es lo que devuelve cada tool del provider antes de `open_binary`, con el mensaje "No app is open. Ask the user which app to investigate, then call open_binary with its local path.". Ninguno apareció en las capturas, porque el kit fijó un deadline largo del cliente y abrió un target primero.

Sources: capture/out/04-inspect-binary-layout.json, 10-mcp-13-analyze-function-missing.json, 13-evidence-import-rea-6.5.0.json, 18-setup-claude-jsonc.json, 02-capabilities.json, 14-compare-bundles.json, 10-mcp-22-verify-reconstruction.json, 10-mcp-server.log, 00-commands.txt; rea docs/mcp-contracts.md (Tool results); rea at 27dc42d: src/contracts/errorSchemas.ts, src/domain/analysisErrorProjection.ts, src/domain/analysisErrorPresentation.ts, src/domain/configurationErrors.ts, src/ghidra/GhidraProviderClient.ts, src/ghidra/GhidraDiagnostics.ts, src/ghidra/GhidraClient.ts, src/ghidra/GhidraJavaLaunch.ts, src/domain/evidence.ts, bridge/ghidra/ReaGhidraBridge.java, docs/user-visible-errors.csv, docs/error-contract.schema.json
