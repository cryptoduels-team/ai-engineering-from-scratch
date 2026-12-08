# Campos de Evidence

> Los 16 campos de cada registro Evidence en 6.7.0, con sus tipos, sus valores permitidos, y un valor de cada uno tomado del dossier capturado de _percent_change.

El esquema de Evidence es un objeto Zod estricto con 16 campos. El esquema rechaza un registro con un campo desconocido. `relationship_coverage` es el decimosexto campo. Un registro debe traerlo, como objeto o como `null`, y el hash del id lo cubre en ambos casos.

La columna del dossier toma sus valores del registro `analyze_function` de `_percent_change` en `ledger-arm64-O1`, `ev_b492c85e` ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-09-analyze-function-percent-change-O1.json)). La columna derivada los toma del registro `verify_reconstruction` `ev_ccbaea4b` ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-22-verify-reconstruction.json)). [La sección 5.1](#s-the-evidence-record) lee el registro en prosa.

## Los 16 campos

| Campo | Tipo | En el dossier de _percent_change | En el registro de verificación |
|---|---|---|---|
| `evidence_id` | `ev_` y 64 dígitos hex, el SHA-256 de la proyección semántica | `ev_b492c85eb9570bd5f8e866f94523122c8600ea0106603d90e9ea5445cf757b2a` | `ev_ccbaea4b45697017422c68a0dcabbe574c7e1b498aa3f0f3a0b47e351b389e23` |
| `subject` | el archivo analizado, `{ name, digest.sha256, format, architecture, local_path }`, o `null` | `ledger-arm64-O1`, `01b5d08b…`, `mach-o`, `arm64`, `$CAPTURE/fixtures/ledger-arm64-O1` | `null` |
| `provider` | `{ id, name, version }`, version nullable | `ghidra`, `Ghidra`, `12.1.4` | `rea-reconstruction-verifier`, `REA reconstruction verifier`, `1` |
| `analysis_profile` | `{ provider, parameters, digest }` o `null`, siempre presente | 25 parámetros, digest `3fc72c9b…` | `null` |
| `predicate_type` | una cadena no vacía | `rea.analysis` | `rea.reconstruction-verification` |
| `operation` | el nombre de la herramienta | `analyze_function` | `verify_reconstruction` |
| `parameters` | el objeto de entrada del llamante | `{ "procedure": "_percent_change" }` | `specification_sha256` y cuatro `claim_ids` |
| `raw_result` | un valor nativo del proveedor o `null` | el valor del bridge con `procedure`, `pseudocode` y el resto | `null` |
| `normalized_result` | el resultado canónico que usa el lector | 16 claves de `procedure` a `limitations` | `status`, `specification_sha256`, `summary`, `claims`, `recommended_probes`, `evidence_links`, `limitations` |
| `confidence` | `observed`, `derived` o `inferred` | `observed` | `derived` |
| `authority` | uno de cinco valores, listados abajo | `shipped-artifact` | `analyst-inference` |
| `environment` | `{ id, platform, architecture, isolation }` o `null` | `null` | `null` |
| `limitations` | un array de cadenas | diez cadenas, del auto-análisis al descompilador de macOS | dos cadenas, la identidad del artefacto y la regla del pass |
| `relationship_coverage` | `{ status, ... }` con status `complete`, `partial` o `unknown`, o `null` | `complete`, con un diagnóstico sobre las referencias de llamadas resueltas | `null` |
| `locations` | un array de cinco formas de ubicación, listadas abajo | `[]` | `[]` |
| `evidence_links` | ids `ev_` de los que este registro se derivó | `[]` | seis ids: cuatro dossiers y dos comparaciones |

El `normalized_result` de un dossier tiene las claves `procedure`, `pseudocode`, `assembly`, `comments`, `callers`, `callees`, `incoming_references`, `outgoing_references`, `unresolved_calls`, `referenced_strings`, `referenced_names`, `basic_blocks`, `native_api`, `native_value_flow`, `facet_availability` y `limitations`. `facet_availability` dice cuáles de las ocho facetas entregó el proveedor. Esas limitaciones internas describen las facetas, y las `limitations` del propio registro describen la sesión del proveedor.

## Las enumeraciones

| Campo | Valores permitidos |
| --- | --- |
| `confidence` | `observed`, `derived`, `inferred` |
| `authority` | `shipped-artifact`, `controlled-replay`, `historical-reference`, `external-service`, `analyst-inference` |
| `environment.isolation` | `none`, `process`, `container`, `virtual-machine` |
| `locations[].kind` | `address` con `address`, `address-range` con `start` y `end`, `artifact-path` con `path`, `file-offset` con `offset`, `file-offset-range` con `start` y `end` |
| `subject.format` | `hopper`, `analysis-database`, `mach-o`, `elf`, `pe`, `dos-mz`, `dos-com`, `raw-binary`, `zip`, `ipa`, `apk`, `msix`, `appx`, `hap`, `hsp`, `app-pack`, `asar`, `dmg`, `pkg`, `plist`, `javascript`, `source-map`, `directory`, `file`, `unknown`, `mach-o-universal`, `javascript-bundle`, `entitlements` |
| `subject.architecture` | `x86`, `x86_64`, `arm`, `arm64`, `mips`, `riscv`, `powerpc`, `hexagon`, o `null`, y `6502` o `m68k` solo para un subject `raw-binary` |

El formato posee la afirmación de arquitectura. rea conoce diez familias. `6502` y `m68k` son solo-raw, porque la detección de cabecera nunca los reporta. Un subject `raw-binary` puede tener cualquiera de las diez, y todo otro formato excluye esas dos. `hexagon` viene de una cabecera ELF.

## El id

El id hashea la proyección semántica del registro. Esa proyección guarda el `digest`, el `format` y la `architecture` del subject, y todo otro campo excepto `evidence_id`. Deja fuera el `name` y el `local_path` del subject. La misma observación de los mismos bytes recibe por tanto el mismo id en cualquier directorio en cualquier máquina. La comprobación de la captura compara ids sin enmascarar ([la captura](manuals/reverse-engineering-101/capture/README.md)).

`parseEvidence` recalcula el hash de cada registro que lee y rechaza una discrepancia. Un registro sin subject recibe al crearse la limitación "Artifact identity is unavailable for this observation." añadida.

La proyección guarda `relationship_coverage` también cuando es `null`. Una versión anterior dejaba una coverage `null` fuera del hash, así que sus registros fallan esta comprobación. `evidence-import` rechaza un bundle así con `evidence_integrity_mismatch` ([la captura](manuals/reverse-engineering-101/capture/out/13-evidence-import-rea-6.5.0.json)). Regenera el Evidence guardado con la versión que ejecutes.

Dos prefijos de id más aparecen en las capturas. Los ids `unk_` nombran residual unknowns y hashean `{ domain, question, scope_digest }`, y `comparison_conclusion_scope` cuando el unknown lo tiene ([la sección 5.2](#s-residual-unknowns-and-coverage)). El `analysis_profile.digest` es el SHA-256 del JSON canónico del proveedor y sus parámetros. Dos registros con digests distintos no son comparables en `compare_functions`.

Sources: capture/out/10-mcp-09-analyze-function-percent-change-O1.json, 10-mcp-22-verify-reconstruction.json, 13-evidence-import-rea-6.5.0.json; capture/README.md; rea at 27dc42d: src/domain/evidence.ts, src/domain/relationshipCoverage.ts, src/domain/binaryTargetTypes.ts, src/domain/elfFixedHeader.ts, src/domain/residualUnknown.ts, src/domain/analysisProfile.ts