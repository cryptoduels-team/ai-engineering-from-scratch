# rea function, de extremo a extremo

> Una llamada `rea function` abre el archivo, bindea Ghidra, importa una copia privada, hace una pregunta sobre un socket e imprime un registro Evidence en unos ocho segundos.

Escribiste `rea function fixtures/ledger-arm64-O1 _percent_change --provider ghidra --format json`. Unos ocho segundos después llegaron 1881 líneas de JSON a stdout, y el exit status fue 0. En algún lugar de ahí está la respuesta a tu pregunta sobre `before == 0`, junto a un artefacto del descompilador que la fuente nunca tuvo.

Al terminar esta sección puedes leer cada campo de primer nivel de ese registro y decir qué parte del sistema lo escribió. También puedes señalar el único lugar donde el pseudocódigo de Ghidra y tu C discrepan.

## El comando

```listing
title: el comando registrado
source: capture/out/00-commands.txt
lang: text
note: El tiempo está cortado, porque cambia con cada grabación y se queda entre 7 y 9 s, como registran [las notas del kit](manuals/reverse-engineering-101/capture/README.md).
---
$ rea function fixtures/ledger-arm64-O1 _percent_change --provider ghidra --format json
[exit 0] (… s) -> 06-function-percent-change.json
```

`function` toma un path y un procedimiento, y corre la operación MCP `analyze_function` con `{ procedure }` como sus parámetros. `--provider ghidra` nombra el motor, y `--format json` y `--filter-output` se leen en el límite del ejecutable antes de que el comando corra. Sin `--format`, la salida de terminal es TOON, y el exit `0` significa que la operación terminó. El resultado aún puede guardar evidencia parcial, advertencias o preguntas abiertas {{cli Output and exit status}}. [La figura](#fig-1-2) sigue la llamada a través del sistema.

```figure
id: fig-1-2
kind: sequence
title: una corrida de rea function, paso a paso
claim: Un comando abre el archivo, bindea Ghidra, lanza una JVM headless sobre una copia privada, hace una pregunta en un socket y devuelve un registro Evidence.
caption: Lee de arriba abajo, una fila numerada por paso. Las filas 1 y 12 vienen del registro del comando, y los nombres y el digest de la captura de la función. El nombre de la copia del archivo viene de la captura del overview. Los deadlines vienen del fuente en el tag.
```

## Del comando al bridge

1. La sesión parsea la cabecera Mach-O, lee la arquitectura y hashea el archivo. El `subject` del registro trae el resultado: `mach-o`, `arm64` y el SHA-256 que `00-fixtures.txt` lista para `ledger-arm64-O1`.
2. El registry selecciona `ghidra`, porque el comando lo pidió, y registra `selection_source: "request"`.
3. El proveedor construye el analysis profile, una lista de nombres de contrato versionados como `function_body_evidence: "complete-inclusive-ranges-v1"`, y lo hashea. El digest `3fc72c9b…` del registro es este hash.
4. El cliente crea una raíz de runtime privada y asigna `bridge.sock`. Copia el archivo como `target-<sha256[0:12]>.bin` mientras lo hashea de nuevo. Luego lanza `java` con `ghidra.Ghidra ghidra.app.util.headless.AnalyzeHeadless`, `-import`, `-readOnly` y `-deleteProject`. La copia es `target-01b5d08b08fb.bin`, y el registro del overview muestra ese nombre como su `document` ([la captura](manuals/reverse-engineering-101/capture/out/05-analyze-arm64-O1.json)). El deadline de arranque es 330,000 ms.
5. El cliente envía `ping`. Acepta la sesión solo cuando `run_id`, el token, el digest del profile, el SHA-256 del objetivo y `analysis_complete` coinciden todos.
6. El cliente escribe una línea JSON que pide `analyze_function`. Ghidra corre el análisis y escribe una línea JSON de vuelta.
7. rea agrega las oraciones de limitation de la operación a la respuesta y guarda el resultado como un registro Evidence.
8. El cliente envía `shutdown` con un deadline de 10 s, y Ghidra borra el proyecto.

## El registro, campo por campo

```listing
title: la cabeza del registro
source: capture/out/06-function-percent-change.json
lang: json
note: Cortado después del provider. El analysis profile y los resultados siguen en los siguientes listados.
---
{
  "evidence_id": "ev_b492c85e…",
  "subject": {
    "name": "ledger-arm64-O1",
    "digest": {
      "sha256": "01b5d08b…"
    },
    "local_path": "$CAPTURE/fixtures/ledger-arm64-O1",
    "format": "mach-o",
    "architecture": "arm64"
  },
  "provider": {
    "id": "ghidra",
    "name": "Ghidra",
    "version": "12.1.4"
  },
…
```

`evidence_id` hashea el contenido semántico y deja fuera `subject.name` y `subject.local_path`, así que los mismos bytes bajo otro path dan el mismo id. `provider` nombra el motor y su versión. El siguiente campo bindea la respuesta a las configuraciones del motor:

```listing
title: el analysis profile
source: capture/out/06-function-percent-change.json
lang: json
note: Cortado a cinco de los 25 parámetros y al digest.
---
  "analysis_profile": {
    "provider": {
      "id": "ghidra",
      "name": "Ghidra",
      "version": "12.1.4"
    },
    "parameters": {
      "target_kind": "executable",
      "target_format": "mach-o",
      "architecture": "arm64",
      …
      "import_mode": "ephemeral-source-immutable",
      …
      "loader": "auto-from-header",
      …
    },
    "digest": "3fc72c9b…"
  },
  "predicate_type": "rea.analysis",
  "operation": "analyze_function",
  "parameters": {
    "procedure": "_percent_change"
  },
```

**Analysis profile:** las configuraciones fijadas del proveedor, hasheadas sobre JSON canónico RFC 8785. Cambia una versión de contrato y el digest cambia, que es como rea rechaza un snapshot viejo ([la sección 5.3](#s-snapshots-and-the-answer-cache)). `predicate_type` es el tag por defecto `rea.analysis`, y `operation` es el nombre MCP. `parameters` es la entrada del llamante, y es parte de la identidad.

`raw_result` guarda el dossier nativo del proveedor bajo `value` con sus propias `limitations` vacías, y `normalized_result` guarda el mismo dossier como resultado canónico. `confidence` es `observed` y `authority` es `shipped-artifact`, los valores por defecto para una lectura estática del archivo en disco. `environment` es `null`, porque nada corrió.

`limitations` tiene diez cadenas. Cuatro lleva toda operación de Ghidra, cinco son para `analyze_function` y una es para macOS sobre el descompilador nativo ([las capturas](manuals/reverse-engineering-101/capture/out)). `locations` y `evidence_links` están vacíos. `relationship_coverage` tiene el status `complete`, y su único diagnóstico dice que solo se devuelven referencias de llamadas resueltas de Ghidra. [La figura](#fig-1-3) dispone los 16 campos.

```figure
id: fig-1-3
kind: structure
title: los 16 campos de un registro Evidence
claim: Cada campo del registro es identidad, procedencia, la respuesta, o un límite sobre la respuesta, y el id cubre todos excepto los nombres de display.
caption: Lee el campo, su valor en este registro y la nota. De capture/out/06-function-percent-change.json, con la lista de campos de src/domain/evidence.ts en el tag.
```

## Dentro de normalized_result

**Procedure:** la identidad de la función. `_percent_change` está en `0x100000500`, su cuerpo es un rango de `0x100000500` a `0x100000517` inclusivo, 24 bytes, y `contains_entry` es true. La firma de FunctionManager lee `undefined _percent_change()`, porque el símbolo de Ghidra no trae tipos. La vista del descompilador bajo `native_api` lee `ulong _percent_change(ulong param_1,int param_2)` con `confidence: "low"` en cada parámetro. Tu fuente dice `int percent_change(int before, int after)`. Ambas son observaciones, como dice la limitation: "Types and calling conventions are Ghidra decompiler observations, not source declarations."

```listing
title: las seis instrucciones
source: capture/out/06-function-percent-change.json
lang: json
note: Nada está cortado del array assembly.
---
    "assembly": [
      "0x100000500: cbz w0, 0x100000514",
      "0x100000504: sub w8, w1, w0",
      "0x100000508: mov w9, #0x64",
      "0x10000050c: mul w8, w8, w9",
      "0x100000510: sdiv w0, w8, w0",
      "0x100000514: ret"
    ],
```

Seis instrucciones de cuatro bytes cada una hacen los 24 bytes. `cbz w0` es tu `if (before == 0) return 0;`, con `before` en `w0`, y `mov w9, #0x64` es el 100. El pseudocódigo cuenta una historia más larga:

```listing
title: el pseudocódigo, con sus newlines expandidos
source: capture/out/06-function-percent-change.json
lang: text
note: El campo de pseudocódigo es una cadena JSON. Este listado lo muestra línea por línea, y cada línea es un substring de esa cadena.
---
ulong _percent_change(ulong param_1,int param_2)
{
  uint uVar1;
  int iVar2;
  iVar2 = (int)param_1;
  if (iVar2 != 0) {
    uVar1 = 0;
    if (iVar2 != 0) {
      uVar1 = ((param_2 - iVar2) * 100) / iVar2;
    }
    param_1 = (ulong)uVar1;
  }
  return param_1;
}
```

El `if` externo es tu guard. El `if` interno no está en tu fuente. `native_value_flow` muestra de dónde viene. Las operaciones `0x100000510#7`, `#8`, `#9` y `#10` son un `COPY` de la constante 0, un `INT_NOTEQUAL`, un `CBRANCH` y un `INT_SDIV`. Las cuatro llevan la dirección de la instrucción `sdiv`. El modelo de Ghidra de `sdiv` da 0 cuando el divisor es 0, y el descompilador imprimió ese modelo como una segunda comprobación.

Ambas comprobaciones son correctas, una es redundante, y solo la fuente te dice cuál. [La sección 4.6](#s-analyze-function-and-pseudocode) y [la lección de lifting](phases/13-tools-and-protocols/34-lifting-to-pseudocode) van más a fondo.

**References:** el dossier lista dos referencias entrantes. Una es un `UNCONDITIONAL_CALL` desde `0x1000006a0` dentro de la función que Ghidra nombra `entry` en `0x1000005d0`, de 368 bytes. La otra es una referencia `DATA` desde `0x100008118` sin procedimiento dueño, dentro del segmento `__LINKEDIT` que el overview lista desde `0x100008000` ([la captura](manuals/reverse-engineering-101/capture/out/05-analyze-arm64-O1.json)). La única referencia saliente es el `CONDITIONAL_JUMP` de `cbz`. `callers` nombra `entry`, y `callees` está vacío, porque la función no llama a nada. `unresolved_calls` está vacío, y `facet_availability` marca las ocho facetas del dossier como disponibles.

**Basic blocks:** tres, en `0x100000500`, `0x100000504` y `0x100000514`, con valores `end` exclusivos. El rango del cuerpo usa fines inclusivos, como dice su nombre de contrato `complete-inclusive-ranges-v1`. Mantén separadas las dos convenciones cuando compares direcciones.

`native_value_flow` guarda 13 operaciones p-code y 13 aristas def-use con `truncated: false`. Cada operación lleva `is_dead: true`, y la limitation explica que el flag refleja el AST de Java y que `block_membership` reporta la pertenencia real. Lee las limitations antes que los números, siempre.

```takeaways
- Corre `rea function PATH NAME --provider ghidra --format json` y guarda el registro entero.
- Comprueba `subject.digest.sha256` contra tu propio `shasum -a 256` antes de confiar en otra cosa.
- Lee `confidence`, `authority` y `limitations` antes que `normalized_result`.
- Compara el pseudocódigo con el assembly, y espera comprobaciones del descompilador que la fuente nunca tuvo.
```

Sources: cli Output and exit status (rea docs/cli.md); rea at 27dc42d: src/cli/coreBinaryCommands.ts, src/cliCommandNames.ts, src/cliOutput.ts, src/domain/binaryTarget.ts, src/application/BinaryTargetResolver.ts, src/application/binary/AnalysisProviderRegistry.ts, src/ghidra/GhidraAnalysisProfile.ts, src/ghidra/GhidraClient.ts, src/ghidra/GhidraTargetSnapshot.ts, src/ghidra/GhidraJavaLaunch.ts, src/ghidra/GhidraLauncher.ts, src/config/providerStartupTimeout.ts, src/ghidra/GhidraClientStartup.ts, src/ghidra/GhidraSessionValues.ts, src/ghidra/GhidraClientWire.ts, bridge/ghidra/ReaGhidraBridge.java, src/ghidra/GhidraProviderClient.ts, src/server/registerEvidenceTools.ts, src/domain/evidence.ts, src/domain/analysisProfile.ts, src/domain/relationshipCoverage.ts; capture/README.md; capture/fixtures/ledger.c; capture/out/00-commands.txt, 00-fixtures.txt, 02-capabilities.json, 05-analyze-arm64-O1.json, 06-function-percent-change.json