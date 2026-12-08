# inspect-wasm-artifact y el proveedor WABT

> rea 6.7.0 corre tres programas WABT 1.0.42 sobre una copia privada del módulo y devuelve un registro Evidence observado con secciones, una interfaz tipada y WAT decodificado.

Escribiste a mano `capture/fixtures/wasm/ledger.wat`, con las mismas cuatro funciones que `ledger.c`, y lo ensamblaste a `ledger.wasm` con `wat2wasm`. Le pides a rea 6.7.0 inspeccionarlo en el CLI y sobre MCP, y ambos puntos de entrada devuelven el mismo registro Evidence. Al terminar esta sección puedes configurar el proveedor WABT y leer el registro. También puedes decir qué no prueba el registro.

## Configuración

WebAssembly no es un objetivo nativo. `open_binary` sobre un módulo devuelve `target_unavailable` con la restricción `wasm_requires_static_inspection`, y el error nombra la llamada `inspect_wasm_artifact` que hay que hacer. La herramienta necesita tres programas WABT que instalas tú mismo. Fija `REA_WABT_BIN_DIRECTORY` al directorio absoluto que guarda `wasm-validate`, `wasm-objdump` y `wasm2wat`. La herramienta está disponible solo cuando esa variable es absoluta, y `binary_session` reporta esa disponibilidad.

```listing
title: el bloque WABT del registro de versiones
source: capture/out/00-versions.txt
lang: text
note: El cuarto programa, wat2wasm, construyó el fixture. rea no lo corre.
---
REA_WABT_BIN_DIRECTORY=/opt/homebrew/bin
$ /opt/homebrew/bin/wasm-validate --version
1.0.42
[exit 0]
$ /opt/homebrew/bin/wasm-objdump --version
1.0.42
[exit 0]
$ /opt/homebrew/bin/wasm2wat --version
1.0.42
[exit 0]
```

## El comando y el registro

El comando CLI es `rea inspect-wasm-artifact PATH`. En la captura salió con 0 después de cerca de dos segundos e imprimió un registro Evidence.

```listing
title: la llamada CLI
source: capture/out/00-commands.txt
lang: text
note: El tiempo está cortado, porque cambia con cada grabación.
---
$ rea inspect-wasm-artifact fixtures/wasm/ledger.wasm --format json
[exit 0] (…) -> 16-inspect-wasm-artifact.json
```

```listing
title: la cabeza del registro inspect_wasm_artifact
source: capture/out/16-inspect-wasm-artifact.json
lang: json
note: Los ids y digests están cortados a ocho caracteres. Sigue el normalized_result.
---
{
  "evidence_id": "ev_3a09e4b0…",
  "subject": {
    "name": "ledger.wasm",
    "digest": {
      "sha256": "699f6ff7…"
    },
    "local_path": "$CAPTURE/fixtures/wasm/ledger.wasm",
    "format": "file",
    "architecture": null
  },
  "provider": {
    "id": "wabt-artifact",
    "name": "REA WABT artifact adapter",
    "version": "wabt@1.0.42"
  },
  "analysis_profile": null,
  "predicate_type": "rea.analysis",
  "operation": "inspect_wasm_artifact",
  "parameters": {
    "path": "$CAPTURE/fixtures/wasm/ledger.wasm",
    "glue_paths": [],
    "candidate_paths": []
  },
```

El format del subject es `file` y la architecture es `null`, porque no aplica ningún formato nativo. La versión del proveedor nombra la release de WABT. El registro es `observed`, con `shipped-artifact` como su authority, porque los bytes en disco son la fuente. Los dos arrays vacíos son entradas opcionales. `glue_paths` nombra archivos JavaScript cuyos literales string `.wasm` rea linkea a módulos candidatos, y `candidate_paths` nombra esos módulos.

## Lo que corrió rea

rea copia el módulo a un workspace privado como `module.wasm` de solo lectura. Luego corre tres programas desde el directorio que nombra `REA_WABT_BIN_DIRECTORY`. Cada programa debe imprimir exactamente `1.0.42` como su versión. Si uno no lo hace, rea no lo corre. El `tool_profile` registra lo que corrió.

```listing
title: el tool profile, primer comando
source: capture/out/16-inspect-wasm-artifact.json
lang: json
note: El commit fuente, los digests y las entradas de wasm-objdump y wasm2wat están cortados. Tienen los argumentos -h -x y --enable-all.
---
"tool_profile": {
  "source": "https://github.com/WebAssembly/wabt",
  "release": "1.0.42",
  …
  "commands": [
    {
      "tool": "wasm-validate",
      "path": "/opt/homebrew/Cellar/wabt/1.0.42_1/bin/wasm-validate",
      "sha256": "99a52c78…",
      "version_banner": "1.0.42\n",
      "arguments": [
        "--enable-all",
        "module.wasm"
      ]
    },
    …
  ],
  "timeout_ms": 30000,
  "output_budget_bytes": 33554432
},
```

Los límites son 8 MiB de entrada, 30 s por cada programa, y 32 MiB de salida.

rea comprueba el digest de la copia antes y después de cada programa. También comprueba de nuevo el digest de cada programa después del comando. Un digest identifica los bytes de un programa. No prueba quién publicó el programa.

## Secciones

El array `sections` guarda las siete secciones con sus rangos de bytes y el conteo de entradas en cada una.

```listing
title: las siete secciones de ledger.wasm
source: capture/out/16-inspect-wasm-artifact.json
lang: json
note: Las entradas Function, Memory, Export y Code están cortadas. Empiezan en 41, 48, 53 y 113.
---
"artifact": {
  "path": "$CAPTURE/fixtures/wasm/ledger.wasm",
  "sha256": "699f6ff7…",
  "bytes": 290
},
"validation": "valid",
"sections": [
  {
    "kind": "Type",
    "start": 10,
    "end": 26,
    "bytes": 16,
    "description": "count: 3"
  },
  {
    "kind": "Import",
    "start": 28,
    "end": 39,
    "bytes": 11,
    "description": "count: 1"
  },
  …
  {
    "kind": "Data",
    "start": 273,
    "end": 290,
    "bytes": 17,
    "description": "count: 1"
  }
],
```

El archivo tiene 290 bytes. Ocho bytes de magic y versión vienen primero. Cada sección empieza con un id de un byte y una longitud, y sigue el payload. El payload de Type por tanto empieza en el offset `0x0a`, que es 10. El segmento de datos guarda las cinco etiquetas de grade en la dirección 1024, dos bytes separadas.

## La interfaz tipada

El registro guarda los imports y exports dos veces. Los arrays `imports` y `exports` conservan las formas WAT exactas. Las entradas de `interface` agregan la dirección, el índice y una firma resuelta para cada uno.

```listing
title: dos entradas de interface
source: capture/out/16-inspect-wasm-artifact.json
lang: json
note: La export de memoria y tres function exports están cortados.
---
"interface": {
  "state": "complete",
  "entries": [
    {
      "direction": "import",
      "module": "env",
      "name": "log",
      "kind": "func",
      "index": 0,
      "signature": {
        "kind": "func",
        "params": [
          "i32"
        ],
        "results": []
      },
      "wat_form": "(import \"env\" \"log\" (func (;0;) (type 0)))",
      "issue": null
    },
    …
    {
      "direction": "export",
      "module": null,
      "name": "percent_change",
      "kind": "func",
      "index": 1,
      "signature": {
        "kind": "func",
        "params": [
          "i32",
          "i32"
        ],
        "results": [
          "i32"
        ]
      },
      "wat_form": "(export \"percent_change\" (func 1))",
      "issue": null
    },
    …
```

`percent_change` toma dos valores `i32` y devuelve uno, la misma forma que la función C. El import `env.log` es la función 0, así que las cuatro funciones del módulo son 1 a 4. Una segunda herramienta, `compare_wasm_interfaces`, lee dos de estos registros y reporta cada import y export como agregado, removido, cambiado o sin cambio. No lee archivos y no corre ningún programa WABT.

## El WAT

El campo `wat` guarda el texto que imprimió `wasm2wat`, su SHA-256 `37eab56a…`, y la representación `decoded-wat`. El cuerpo de `percent_change` es la función C en forma de stack. Prueba el primer parámetro en cero. Luego empuja 0, o computa la sustracción, la multiplicación por 100 y la división con signo.

```listing
title: percent_change en la forma de texto
source: capture/out/16-inspect-wasm-artifact.json
lang: text
note: Cortado de normalized_result.wat.text. Los otros tres cuerpos de función están cortados.
---
  (func (;1;) (type 1) (param i32 i32) (result i32)
    local.get 0
    i32.eqz
    if (result i32)  ;; label = @1
      i32.const 0
    else
      local.get 1
      local.get 0
      i32.sub
      i32.const 100
      i32.mul
      local.get 0
      i32.div_s
    end)
```

Dos cosas en la forma de texto reflejan la Parte 4. El cuerpo de `grade` es un `br_table` con doce objetivos, la jump table WebAssembly que clang construyó para el `switch` de `ledger-x86_64-O1.o`. El cuerpo de `grade_label` llama la función 2, luego la función 0, que es el `env.log` importado. Luego suma dos veces el grade a 1024, la dirección del segmento de datos, dos bytes por etiqueta. Puedes leer eso del WAT sin un descompilador, porque el módulo no tiene símbolos stripped ni reubicaciones.

## Limitaciones

El registro tiene todo lo que describió [la Parte 5](#s-the-evidence-record): un `evidence_id`, una `confidence`, una `authority`, y cinco `limitations`. El registro no descompila las funciones. Da el texto WAT, y la lectura de ese texto es tu trabajo.

```listing
title: las cinco limitations del registro
source: capture/out/16-inspect-wasm-artifact.json
lang: json
note: Nada está cortado.
---
"limitations": [
  "WAT is a decoded representation, not original source or proof of runtime behavior. Custom annotations may retain payloads, but WAT does not establish original binary layout or round-trip byte identity. Original bytes and objdump output remain authoritative.",
  "Imports and exports retain exact top-level WABT WAT forms. Names remain escaped producer text; unescaped objdump display names are not parsed as unambiguous identifiers.",
  "JavaScript references are AST-observed static literals only. Candidate matches are associations, not proven data flow, URL-to-file identity or runtime loading. Computed references and aliases are not resolved.",
  "No target execution or implicit fetch. WABT tools are trusted caller-supplied executables; SHA-256 identifies their bytes, not publisher authenticity. No OS memory sandbox is claimed.",
  "Each subprocess has a 30-second deadline and 32 MiB combined output budget. Oversized output fails instead of producing truncated success."
],
```

La primera limitation dice que el WAT es una representación decodificada. El WAT no muestra la fuente original, y no prueba el comportamiento en runtime. El registro es `observed` solo para los bytes y la salida de la herramienta. Los campos `runtime_execution` y `network_fetch` leen ambos `not-performed`, porque rea nunca corre el módulo.

## Sobre MCP

Sobre MCP la herramienta es `inspect_wasm_artifact` con el mismo `path`. El paso 24 de la sesión devolvió `ok` después de 404 ms. La respuesta es un tool result. Su `structuredContent` es el mismo registro Evidence, con el mismo id `ev_3a09e4b0…`. Su `_meta` lleva el marcador de contenido no confiable de [la sección 8.1](#s-the-rea-mcp-server).

```listing
title: la cabeza del resultado MCP
source: capture/out/10-mcp-24-inspect-wasm-artifact.json
lang: json
note: La copia de texto y el resto del registro están cortados.
---
"result": {
  "_meta": {
    "provenance": {
      "untrusted_content": true,
      "source": "analysis_target"
    }
  },
  …
  "structuredContent": {
    "evidence_id": "ev_3a09e4b0…",
```

La sesión retiene el registro, así que `export_evidence_bundle` lo escribe a un bundle con los otros registros. Para un módulo grande, pasa `detail: "summary"` en la primera llamada. rea entonces conserva el registro completo. Devuelve conteos, el resultado de la validación y la identidad del WAT, sin el texto WAT. Lees páginas del registro completo con `inspect_analysis_view`.

## Una comprobación cruzada con wabt

La captura también corrió `wasm-objdump -h -x` sobre el módulo sin rea, en `16-wabt.txt`. La tabla de secciones de ahí tiene las mismas siete filas que el texto `headers` del registro. Type empieza en `0x0000000a`, y Data termina en `0x00000122`, que es 290. Los offsets coinciden con `sections`. [La figura](#fig-6-2) dibuja el path desde los dos puntos de entrada hasta el único registro.

```figure
id: fig-6-2
kind: flow
title: inspect_wasm_artifact sobre ledger.wasm
claim: rea copia el módulo, corre tres programas WABT con versiones verificadas, y devuelve un registro observado que comparten el CLI y MCP.
caption: Lee de arriba abajo. Las flechas sólidas son llamadas, y las flechas discontinuas son las salidas de los programas que rea parsea. Las cajas grey son los programas WABT fuera de rea. De capture/out/16-inspect-wasm-artifact.json y 10-mcp-24-inspect-wasm-artifact.json.
```

```takeaways
- Fija `REA_WABT_BIN_DIRECTORY` a un directorio absoluto con WABT 1.0.42 antes de llamar la herramienta.
- Corre `rea inspect-wasm-artifact PATH --format json`, o llama `inspect_wasm_artifact` sobre MCP.
- Lee `sections`, luego `interface`, luego un cuerpo de función en `wat.text`.
- Lee las cinco limitations antes de reportar algo desde el WAT.
```

Sources: src/cliCommandNames.ts, src/contracts/wasm/wasmToolContracts.ts, src/wasm/WabtArtifactProvider.ts, src/wasm/WabtRelease.ts, src/server/createServer.ts, src/application/BinaryTargetResolver.ts at rea-agents-6.7.0 (27dc42d); rea docs/wasm-artifacts.md (Offline WebAssembly artifacts, Compare core-module interfaces); capture/fixtures/wasm/ledger.wat, capture/fixtures/ledger.c; capture/out/16-inspect-wasm-artifact.json, 10-mcp-24-inspect-wasm-artifact.json, 10-mcp-session.txt, 16-wabt.txt, 00-commands.txt, 00-fixtures.txt, 00-versions.txt