# xrefs y la jump table

> xrefs lista las direcciones que refieren a una dirección, y la única referencia a _grade muestra lo que el optimizador hizo al switch y a sus llamantes.

`main` llama `grade_label`, y `grade_label` llama `grade`. Le preguntas a `xrefs` quién refiere a `_grade` en `0x100000518` y obtienes una dirección, `0x10000811a`, que no está en ninguna función. La respuesta es correcta, y te dice dos cosas sobre el build.

Al terminar esta sección puedes leer un resultado de `xrefs` y encontrar la clase de cada referencia en el dossier. También puedes distinguir una jump table de una value table en dos builds de `grade`.

## La llamada

```listing
title: xrefs para la entrada de _grade
source: capture/out/10-mcp-07-xrefs-grade.json
lang: json
note: Los argumentos de la petición, el resultado, y dos de las siete limitations.
---
"name": "xrefs",
"arguments": {
  "address": "0x100000518"
}
…
"normalized_result": [
  "0x10000811a"
],
…
"limitations": [
  …
  "The direct address list projects exact Ghidra references to one address but does not expose their kinds; procedure_references and analyze_function preserve available kind metadata.",
  "Synthetic Ghidra entry-point references without actionable memory sources are omitted.",
  …
],
```

El bridge le pide a `ReferenceManager` de Ghidra toda referencia a la dirección. Omite las referencias sintéticas de punto de entrada, recolecta las direcciones fuente distintas, y las ordena. El resultado son solo direcciones. La faceta `incoming_references` del dossier guarda la clase de cada referencia, llamada, salto o dato.

## Qué hay en 0x10000811a

La dirección está en `__LINKEDIT`, que empieza en `0x100008000` y mapea el offset de archivo 32768. La diferencia `0x11a` es 282, así que el byte está en el offset de archivo 33050. [La sección 3.2](#s-inspect-binary-layout-and-the-load-image) lista `LC_FUNCTION_STARTS` en el offset 33048 con 8 bytes. La referencia apunta dentro de la tabla function starts.

**Function starts:** una tabla de deltas unsigned LEB128 que dyld y los depuradores usan para hallar entradas en imágenes stripped, uno por función. Los ocho bytes en el fixture son `80 0a 18 3c 34 48 00 00`. El primer delta es `0x500`, que da `0x100000500`, `_percent_change`. El segundo, en el offset 33050, es `0x18`, que da `0x100000518`, `_grade`. Luego `0x3c` da `_total`, `0x34` da `_grade_label`, y `0x48` da `entry`. El loader de Mach-O de Ghidra marca cada entrada como referencia de datos a la función que nombra, y el dossier muestra eso.

```listing
title: la única referencia entrante de _grade
source: capture/out/06-function-grade.json
lang: json
note: Cortado de incoming_references. El bloque target_procedure repite el bloque procedure de la sección 4.2 y está cortado.
---
"incoming_references": [
  {
    "source_address": "0x10000811a",
    "target_address": "0x100000518",
    "source_procedure": null,
    …
    "kind": {
      "available": true,
      "provenance": "ghidra-reference-manager",
      "type": "DATA",
      "flow": false,
      "call": false,
      "jump": false,
      "data": true,
      …
    }
  }
],
```

`source_procedure` es `null` porque ninguna función posee la tabla. La clase es `DATA`, y `call` es false. Así que nada en el código llama `_grade`. Compara `_grade_label`, cuyo dossier lista dos referencias entrantes. Una es un `UNCONDITIONAL_CALL` desde `0x1000006ec` dentro de `entry`. La otra es una referencia `DATA` desde `0x10000811c`, la cuarta entrada de la misma tabla.

```listing
title: las dos referencias entrantes de _grade_label
source: capture/out/10-mcp-12-analyze-function-grade-label-O1.json
lang: json
note: Cortado de incoming_references hasta las direcciones y los tipos de referencia.
---
"source_address": "0x1000006ec",
"target_address": "0x100000588",
…
"type": "UNCONDITIONAL_CALL",
…
"source_address": "0x10000811c",
"target_address": "0x100000588",
"source_procedure": null,
…
"type": "DATA",
```

La llamada que hace la fuente, `grade_label` a `grade`, desapareció. En `-O1` clang inlinó `grade` dentro de `grade_label`. El assembly de `_grade_label` repite la secuencia completa de multiplicación y comparación de [la sección 4.3](#s-procedure-assembly) en `0x100000588` a `0x1000005a4`. El dossier de `_grade` dice lo mismo desde el otro lado: `callers` es una lista vacía, y `relationship_coverage.status` es `complete`. Ghidra devolvió toda referencia de llamada resuelta, y ninguna apunta a `_grade`. `_grade` aún existe como función porque está exportada, y lo único que refiere a ella es una tabla que escribió el linker.

```figure
id: fig-4-6
kind: tree
title: cada referencia a las cuatro funciones de ledger
claim: entry llama a tres de las cuatro funciones, la tabla function starts refiere a las cuatro, y nada llama _grade porque su cuerpo fue inlinado.
caption: Lee a lo ancho de cada fila. Las cajas green de la izquierda son sitios de llamada dentro de entry. Las violet son las funciones, y las green de la derecha son entradas de LC_FUNCTION_STARTS. De los cuatro dossiers analyze_function y capture/fixtures/ledger-arm64-O1.
```

## La jump table que no está

Cada dossier en las capturas tiene `"jump_tables": []` en su faceta `native_api`, y el profile nombra el contrato `jump_table_evidence: "typed-case-default-blocks-v1"`. Ghidra llenaría el campo si encontrara una. No encontró ninguna, porque en `-O1` ningún compilador emitió una jump table para el switch en `grade`. Ambos convirtieron los cinco casos en una tabla de los cinco valores de retorno y un chequeo de límites.

| Build | Transferencia | Tabla | Bloques en `grade` |
|---|---|---|---|
| `ledger-x86_64-O0.o`, fixture de la lección 33 | `jmpq *%rax` | `.rodata+0x0`, cinco reubicaciones `R_X86_64_PC32`, objetivos `0x91`, `0x88`, `0x7f`, `0x76`, `0x76` | 8 con la tabla, 3 sin ella |
| `ledger-x86_64-O1.o`, esta captura | ninguna, un `JA` | `DAT_001000b4`, `.rodata+0x14`, valores `1, 2, 3, 4, 4` | 3 |
| `ledger-arm64-O1`, esta captura | ninguna, un `b.hi` | `0x1000007d0` en `__TEXT,__const`, valores `1, 2, 3, 4, 4` | 3 |

**Jump table:** una tabla de direcciones de código que indexa un salto indirecto, así una instrucción alcanza uno de varios bloques. **Value table:** una tabla de datos que indexa una carga, así una instrucción devuelve uno de varios valores. La primera cambia el grafo de flujo de control. La segunda cambia una carga. En `-O0` el objeto x86-64 tiene la primera, y en el object file sus cinco entradas son bytes cero con cinco reubicaciones en `.rela.rodata`. En `-O1` los dos builds tienen la segunda.

Los `outgoing_references` de `_grade` nombran las dos aristas que el dossier sí ve. Una es un `CONDITIONAL_JUMP` desde `0x100000538` a `0x10000054c`. La otra es una lectura `DATA` desde `0x100000544` a `0x1000007d0`. La faceta `referenced_names` etiqueta los objetivos `LAB_10000054c` y `DAT_1000007d0`. El descompilador de [la sección 4.6](#s-analyze-function-and-pseudocode) conserva la segunda como una dirección de byte y nunca lista los cinco valores.

```figure
id: fig-4-5
kind: comparison
title: una jump table en -O0 y una value table en -O1
claim: En -O0 un salto indirecto a través de cinco entradas reubicadas alcanza cinco bloques de caso, y en -O1 una carga desde cinco valores reemplaza todos.
caption: Lee cada columna de arriba abajo. La columna izquierda viene del fixture de la lección 33 ledger-x86_64-O0.o, y la derecha del dossier arm64. Las cajas green son datos en el archivo, y las cajas violet son lo que vio Ghidra. De phases/13-tools-and-protocols/33-disassembly-and-control-flow/code/fixtures y capture/out/06-function-grade.json.
```

[La lección 33](phases/13-tools-and-protocols/33-disassembly-and-control-flow) recupera la tabla `-O0` desde las reubicaciones con la regla `S + A - P`. Muestra el grafo de flujo de control con y sin la tabla: 8 bloques y 11 aristas contra 3 bloques y un salto sin resolver.

Cuando Ghidra no resuelve una jump table, los bloques de caso faltan en `callers`, `callees` y `basic_blocks`. La limitation del dossier dice que los flujos computados sin resolver no se representan como aristas. La faceta `unresolved_calls` lista cada sitio de llamada cuyo destino no tiene un procedimiento conocido. Un salto indirecto sin resolver a través de una tabla no es una llamada, así que no aparece en esa faceta. Una lista `jump_tables` vacía no prueba que la función no tenga switch. Lee la instrucción de transferencia y los bytes de la tabla, como hiciste aquí.

```takeaways
- Resuelve una dirección de `xrefs` a su segmento y load command antes de llamarla un caller.
- Usa `incoming_references` en el dossier para saber si una referencia es una llamada o datos.
- Lee `callers: []` en una función exportada como una señal de inlining, y luego comprueba el cuerpo del caller.
- Nombra lo que muestran los bytes: una jump table cambia el grafo, una value table cambia una carga.
```

Sources: capture/out/10-mcp-07-xrefs-grade.json, capture/out/06-function-grade.json, capture/out/10-mcp-12-analyze-function-grade-label-O1.json, capture/out/10-mcp-09-analyze-function-percent-change-O1.json, capture/out/10-mcp-11-analyze-function-total-O1.json, capture/out/06-function-grade-x86_64-O1.json, capture/out/04-inspect-macho.json, capture/fixtures/ledger-arm64-O1; phases/13-tools-and-protocols/33-disassembly-and-control-flow/code/fixtures/ledger-x86_64-O0.objdump.txt; rea 6.7.0 at 27dc42d: bridge/ghidra/ReaGhidraBridge.java, src/ghidra/GhidraProviderCapabilities.ts