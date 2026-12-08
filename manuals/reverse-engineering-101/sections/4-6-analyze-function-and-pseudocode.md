# analyze_function and pseudocode

> analyze_function devuelve un dossier con dieciséis facetas, y su pseudocódigo es la lectura del descompilador que tú compruebas contra el assembly y los bytes en el mismo registro.

Pediste `percent_change` y recibiste una función que devuelve `ulong` y prueba `iVar2 != 0` dos veces. La fuente devuelve `int` y prueba una vez. Las instrucciones en el mismo registro están bien, y el texto alrededor de ellas es una lectura de esas instrucciones. Saber distinguir las dos cosas es para lo que existe esta sección.

Al terminar esta sección puedes leer las dieciséis facetas de un dossier. Puedes marcar qué líneas de pseudocódigo siguen de una instrucción y cuáles son una suposición. También puedes leer el error de un nombre que no existe.

## El dossier

`rea function` es el nombre CLI de `analyze_function`. La corrida del CLI sobre `_grade` y la llamada MCP en la misma sesión produjeron el mismo `evidence_id`, `ev_41e8ca1c` y 56 dígitos más. El id es un hash del contenido semántico del registro, y el path del archivo y el nombre de display quedan fuera de él. [La sección 5.1](#s-the-evidence-record) lee cada campo del registro. Esta sección lee su `normalized_result`, que tiene dieciséis facetas.

```listing
title: el pseudocódigo, los bloques y los datos de la firma de _grade
source: capture/out/06-function-grade.json
lang: json
note: Cortado de normalized_result. Las facetas de procedimiento, assembly, referencia y value-flow están cortadas, y también las entradas de parámetro de native_api.
---
"pseudocode": "\nundefined4 _grade(int param_1)\n\n{\n  uint uVar1;\n  \n  uVar1 = param_1 / 10 - 6;\n  if (uVar1 < 5) {\n    return *(undefined4 *)(&DAT_1000007d0 + (ulong)uVar1 * 4);\n  }\n  return 0;\n}\n\n",
…
"basic_blocks": [
  {
    "start": "0x100000518",
    "end": "0x10000053c",
    "successors": [
      "0x10000053c",
      "0x10000054c"
    ]
  },
  …
],
"native_api": {
  "available": true,
  "provenance": "ghidra-high-function",
  "signature_source": "default",
  "calling_convention": "__cdecl",
  …
      "data_type": "undefined4",
      "size_bytes": 4,
      "storage": "w0:4",
      "confidence": "low",
  …
  "jump_tables": [],
  "pseudocode": {
    "classification": "decompiler-generated-non-source",
    "compilable": false
  },
  …
  "limitations": [
    "Types and calling conventions are Ghidra decompiler observations, not source declarations.",
    "Register variables, compiler-generated blocks, and pointer arithmetic remain decompiler artifacts.",
    "Pseudocode is neither original source nor guaranteed to compile."
  ]
},
```

El pseudocódigo es una cadena JSON. Decodificado, se lee:

```c
undefined4 _grade(int param_1)

{
  uint uVar1;
  
  uVar1 = param_1 / 10 - 6;
  if (uVar1 < 5) {
    return *(undefined4 *)(&DAT_1000007d0 + (ulong)uVar1 * 4);
  }
  return 0;
}
```

| Facet | En `_grade` | Qué guarda |
|---|---|---|
| `procedure` | entrada `0x100000518`, cuerpo de 60 bytes | la identidad y el cuerpo de [la sección 4.2](#s-list-procedures-and-function-bodies) |
| `pseudocode` | una cadena | el texto del descompilador |
| `assembly` | 15 líneas | el texto del Listing de [la sección 4.3](#s-procedure-assembly) |
| `comments` | vacío | comentarios de la base de datos en la entrada |
| `callers`, `callees` | vacío, vacío | solo funciones resueltas |
| `incoming_references`, `outgoing_references` | 1, 2 | aristas tipadas, como en [la sección 4.4](#s-xrefs-and-the-jump-table) |
| `unresolved_calls` | vacío | call sites cuyo destino no tiene procedimiento conocido |
| `referenced_strings`, `referenced_names` | vacío, 2 | `LAB_10000054c`, `DAT_1000007d0` |
| `basic_blocks` | 3 | inicios, fines exclusivos, sucesores |
| `native_api` | `__cdecl`, `signature_source` default | tipos, storage, confidence, `jump_tables` |
| `native_value_flow` | 14 operaciones, 12 aristas def-use | p-code alto, `truncated: false` |
| `facet_availability` | ocho facetas, todas `available: true` | si cada faceta fue observada |
| `limitations` | 4 | los límites de la propia faceta |

**Dossier:** el nombre de rea para el registro compuesto de una función. El bridge lo construye de cinco fuentes de Ghidra: el FunctionManager, el Listing, el ReferenceManager, el BasicBlockModel y el descompilador. La limitation a nivel de registro nombra las cinco. El registro lleva diez limitations, el resultado cuatro más, `native_api` tres y `native_value_flow` cinco. Léelas una vez. Dicen en las palabras de rea lo que esta sección muestra con ejemplos.

Los datos de la firma son lo primero que se lee. `signature_source` es `default`, lo que significa que ningún analizador ni usuario fijó el prototipo, y cada parámetro y el valor de retorno llevan `confidence: "low"`. El bridge da `medium` solo cuando la fuente es `analysis`. `native_api.pseudocode.compilable` es `false`, y la tercera limitation de `native_api` está escrita en el fuente Java mismo.

```figure
id: fig-4-8
kind: structure
title: las dieciséis facetas del dossier de _grade
claim: Un registro guarda la identidad, el texto, las aristas, los bloques, los datos de la firma y el value flow de una función, cada uno con sus propios límites.
caption: Lee de arriba abajo. La columna izquierda es el nombre de la faceta, la columna media es su valor para _grade, y la columna derecha dice qué guarda la faceta. De capture/out/06-function-grade.json.
```

## procedure_pseudo_code: solo el texto

`rea decompile` es el nombre CLI de `procedure_pseudo_code`. Devuelve el texto y nada más.

```listing
title: el pseudocódigo de _total
source: capture/out/07-decompile-total.json
lang: json
note: Cortado a la operación, el inicio del texto y las dos limitations del descompilador de las siete.
---
"operation": "procedure_pseudo_code",
"parameters": {
  "procedure": "_total"
},
"raw_result": {
  "value": "\nint _total(int *param_1,uint param_2)\n\n{\n  int iVar1;\n  ulong uVar2;\n  \n  if (0 < (int)param_2) {\n…
  "limitations": []
},
…
"limitations": [
  …
  "Pseudocode is Ghidra decompiler output, not original source and not text-equivalent to Hopper output.",
  "External functions and functions without an analyzable body return null; other decompiler failures remain explicit.",
  …
],
```

```c
int _total(int *param_1,uint param_2)

{
  int iVar1;
  ulong uVar2;
  
  if (0 < (int)param_2) {
    iVar1 = 0;
    uVar2 = (ulong)param_2;
    do {
      iVar1 = *param_1 + iVar1;
      uVar2 = uVar2 - 1;
      param_1 = param_1 + 1;
    } while (uVar2 != 0);
    return iVar1;
  }
  return 0;
}
```

El bridge abre un `DecompInterface` por programa con la salida C, el árbol de sintaxis y los jump loads activados, y sin límite de instrucciones. Cada llamada es `decompileFunction(function, 0, monitor)`, sin timeout, y una función externa o sin cuerpo devuelve `null`. El texto es la salida `getC()` del resultado.

`_total` se lee bien. El `do` loop con `uVar2 - 1` es el loop rotado que `subs x9, x9, #0x1` y `b.ne` hacen en el assembly. El tipo de puntero `int *param_1` sigue de la carga `ldr w10, [x0], #0x4`. La única pregunta abierta es `uint param_2`. La fuente dice `int count`. Las instrucciones comparan `w1` como con signo una vez y luego lo cuentan hacia abajo en `x9`, así que ambos tipos encajan, y Ghidra escogió uno.

## Dónde el texto está incompleto o es incorrecto

**Decompiler artifact:** una línea de pseudocódigo que el descompilador necesitó para expresar el código de máquina y que ninguna línea fuente produjo. Las limitations de `native_api` nombran tres clases: variables de registro, bloques generados por el compilador y aritmética de punteros. Tres registros en las capturas muestran tres clases de hueco entre el texto y las instrucciones.

```listing
title: _percent_change, el texto y las instrucciones
source: capture/out/10-mcp-09-analyze-function-percent-change-O1.json
lang: json
note: La cadena de pseudocódigo y el array de assembly completo del dossier.
---
"pseudocode": "\nulong _percent_change(ulong param_1,int param_2)\n\n{\n  uint uVar1;\n  int iVar2;\n  \n  iVar2 = (int)param_1;\n  if (iVar2 != 0) {\n    uVar1 = 0;\n    if (iVar2 != 0) {\n      uVar1 = ((param_2 - iVar2) * 100) / iVar2;\n    }\n    param_1 = (ulong)uVar1;\n  }\n  return param_1;\n}\n\n",
"assembly": [
  "0x100000500: cbz w0, 0x100000514",
  "0x100000504: sub w8, w1, w0",
  "0x100000508: mov w9, #0x64",
  "0x10000050c: mul w8, w8, w9",
  "0x100000510: sdiv w0, w8, w0",
  "0x100000514: ret"
],
```

Seis instrucciones. `cbz w0, 0x100000514` salta al `ret` cuando `before` es cero, y en esa ruta `w0` es cero y la función lo devuelve. La otra ruta computa `(w1 - w0) * 100` y divide con `sdiv w0, w8, w0`. Ambas rutas devuelven 32 bits en `w0`.

El pseudocódigo dice que la función devuelve `ulong`, ocho bytes, y devuelve `param_1`, el entero de `x0`. La ABI y la fuente dicen cuatro bytes. Nada en el texto marca la diferencia. El registro sí: `return_type.data_type` es `ulong`, `confidence` es `low`, y `signature_source` es `default`. El segundo `if (iVar2 != 0)` repite una prueba que una instrucción hizo una vez. No cambia ningún valor, y no está en las instrucciones.

```figure
id: fig-4-9
kind: comparison
title: percent_change como está escrito y como quedó descompilado
claim: Cuatro líneas fuente se volvieron catorce líneas de pseudocódigo, y las tres líneas marcadas describen solo los registros.
caption: Lee primero la fuente, luego el pseudocódigo. Las marcas en rosa nombran el ancho del retorno, la prueba repetida y el retorno del registro entero. De capture/fixtures/ledger.c y capture/out/10-mcp-09-analyze-function-percent-change-O1.json.
```

`_grade` muestra la segunda clase de hueco. El texto descompilado conserva la tabla como `*(undefined4 *)(&DAT_1000007d0 + (ulong)uVar1 * 4)`. La dirección está bien, el tamaño del elemento está bien, y los cinco valores no están ahí. [La sección 3.3](#s-address-to-file-offset) convierte `0x1000007d0` en el file offset 2000, y los 20 bytes ahí son `1, 2, 3, 4, 4`. El tipo de retorno es `undefined4`, cuatro bytes de significado desconocido. El texto está incompleto, y tú lo completas desde los bytes.

El build x86-64 de `grade` muestra la tercera clase. Su pseudocódigo tiene la línea `uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);` para el valor de retorno por defecto.

```listing
title: grade en x86-64, el valor por defecto como expresión
source: capture/out/07-decompile-grade-x86_64-O1.json
lang: json
note: El inicio de la cadena de pseudocódigo, cortado después de la línea que escribe el valor por defecto.
---
"value": "\nuint grade(int param_1)\n\n{\n  uint uVar1;\n  uint uVar2;\n  \n  uVar2 = param_1 / 10 - 6;\n  uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);\n…
```

La instrucción detrás de esa línea es `XOR EAX, EAX` en `0x10002a` en [la sección 4.3](#s-procedure-assembly). El registro es cero. Ghidra lo escribió como el signo de `param_1` xor el bit de signo del producto. Esas son dos ortografías del mismo bit, y el descompilador no las canceló. El valor es 0 para todo `int`, así que el texto no es falso. Un lector que confía en el texto cree que el valor por defecto depende del puntaje, y eso es falso.

[La lección 34](phases/13-tools-and-protocols/34-lifting-to-pseudocode) compila este texto y lo prueba contra la fuente sobre una grilla. Luego pone su propia salida de lifter al lado de la de Ghidra y explica cada diferencia en `percent_change`, `grade` y `total`.

La regla de los tres casos es corta. La faceta de assembly es observada. El pseudocódigo es texto observado sobre una lectura derivada. Comprueba un tipo contra el storage, una constante contra los bytes y una rama contra los bloques antes de repetir lo que dice el texto.

## A name that does not exist

```listing
title: analyze_function para un procedimiento que no está ahí
source: capture/out/10-mcp-13-analyze-function-missing.json
lang: json
note: Los argumentos de la petición, el flag de error y el error decodificado. El contenido de texto es el mismo JSON en una línea. El objeto `diagnostics` en `details` está cortado. Lleva el run id, los paths temporales, el process id, la salida de Ghidra y `remote_code: "not_found"`.
---
"name": "analyze_function",
"arguments": {
  "procedure": "_nothing"
}
…
"isError": true
…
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
      …
    }
  }
}
```

El bridge probó `_nothing` como nombre de símbolo, luego como dirección, y falló con `not_found`. El objeto `diagnostics` del error muestra el remote code `not_found` que el bridge envió. El cliente mapea los códigos remotos `invalid_request`, `not_found` y `ambiguous` a `AnalysisInputError`. Ese error se proyecta al código `invalid_request`. Un error llega al cliente MCP como texto con `isError: true` y sin resultado. El log del servidor muestra dónde se fue el tiempo.

```listing
title: la llamada fallida en el log del servidor
source: capture/out/10-mcp-server.log
lang: jsonl
note: Las líneas 10 y 11. La primera es la capa del bridge, la segunda es la capa del servidor. Los valores de time y durationMs cambian en cada corrida y están cortados.
---
{"level":40,"time":…,"application":"rea","mode":"mcp","layer":"ghidra-bridge","method":"analyze_function","status":"error","msg":"Ghidra bridge request completed"}
{"level":40,"time":…,"application":"rea","mode":"mcp","layer":"server","tool":"analyze_function","durationMs":…,"status":"error","msg":"MCP tool execution completed"}
```

La búsqueda fue un ida y vuelta en el socket a Ghidra, un par de milliseconds en total. `retryable` es `true`: corrige el nombre desde [la sección 4.2](#s-list-procedures-and-function-bodies) y llama de nuevo. La sesión queda abierta y el proyecto de Ghidra queda importado.

## Qué hacer con un dossier

Lee las dieciséis facetas en este orden. Empieza con `procedure` para el cuerpo y `assembly` para lo que hace el procesador. Luego lee `basic_blocks` para la forma y las referencias para las aristas, y deja `pseudocode` para el final. [La sección 5.5](#s-compare-and-compare-functions) compara dos dossiers de la misma función de dos builds. [La sección 7.2](#s-a-proof-harness-outside-rea) muestra la prueba que decide si un rebuild desde este texto es igual al original.

Para ver de dónde viene cada línea de pseudocódigo, corre la máquina [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler). Descompila `percent_change` desde el objeto fixture x86-64 en nueve estaciones, desde la cabecera hasta el pseudocódigo. Las instrucciones, el IR y el pseudocódigo en la página son los que la lección 34 imprime. Cambia el build a `-O0` para ver los stack slots volverse locales, y apaga los símbolos para ver el nombre volverse un desconocido.

```takeaways
- Lee `signature_source` y la `confidence` de cada parámetro antes de confiar en un tipo del pseudocódigo.
- Comprueba cada constante y dirección de tabla del texto contra el assembly y los bytes.
- Trata `compilable: false` como un hecho sobre el texto del pseudocódigo, y no lo reportes como un defecto.
- Espera `invalid_request` con `retryable: true` para un nombre desconocido, y luego corrige el nombre.
```

Sources: capture/out/06-function-grade.json, capture/out/10-mcp-10-analyze-function-grade-O1.json, capture/out/07-decompile-total.json, capture/out/07-decompile-grade-x86_64-O1.json, capture/out/10-mcp-09-analyze-function-percent-change-O1.json, capture/out/10-mcp-11-analyze-function-total-O1.json, capture/out/10-mcp-12-analyze-function-grade-label-O1.json, capture/out/10-mcp-13-analyze-function-missing.json, capture/out/10-mcp-server.log, capture/fixtures/ledger.c, capture/fixtures/ledger-arm64-O1; rea 6.7.0 at 27dc42d: src/cliCommandNames.ts, src/domain/evidence.ts, src/ghidra/GhidraProviderCapabilities.ts, src/ghidra/GhidraProviderClient.ts, src/domain/analysisErrorProjection.ts, src/server/toolResult.ts, bridge/ghidra/ReaGhidraBridge.java; the Inside a Decompiler machine: scripts/decompiler-machine/fixture.mjs, scripts/decompiler-machine/model.mjs