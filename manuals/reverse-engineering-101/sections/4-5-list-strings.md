# list_strings

> list_strings devuelve cada string que Ghidra definió como Data, lo que incluye metadatos del loader y fragmentos de símbolos, y excluye todo texto que Ghidra no definió.

Esperas cinco etiquetas y tres format strings. `list_strings` devuelve 39 ítems, entre ellos `/usr/lib/dyld`, `_label`, `_`, y un string vacío. Cada uno es una corrida real de bytes en el archivo. La lista es completa para lo que Ghidra definió, y solo eso.

Al terminar esta sección puedes ubicar cada uno de los 39 strings en su load command. También puedes decir qué prueba y qué no prueba un resultado vacío.

## La llamada

```listing
title: list_strings y tres de sus ítems
source: capture/out/10-mcp-08-list-strings.json
lang: json
note: Los argumentos de la petición, tres ítems cortados de los 39, y las dos limitations de string de las siete.
---
"name": "list_strings",
"arguments": {}
…
{
  "address": "0x100000770",
  "value": "F",
  "string": {
    "encoding": "US-ASCII",
    "termination": "present_or_not_required",
    "byte_length": 2
  }
},
…
{
  "address": "0x1000007cf",
  "value": "",
  "string": {
    "encoding": "US-ASCII",
    "termination": "present_or_not_required",
    "byte_length": 1
  }
},
…
{
  "address": "0x1000080c7",
  "value": "_label",
  "string": {
    "encoding": "US-ASCII",
    "termination": "present_or_not_required",
    "byte_length": 7
  }
},
…
"limitations": [
  …
  "Only Ghidra-defined string Data is observed; packed or undefined string bytes may be absent. Completeness applies to that inventory, and an empty search does not establish that text is absent from the artifact. If an address is known, use read_bytes and xrefs to inspect bytes and references.",
  "Charset is reported, while a non-missing terminator cannot distinguish a present terminator from a fixed or Pascal layout.",
  …
],
```

El bridge recorre cada ítem de datos definido en el programa y conserva los que tienen un valor string. Para cada uno registra el charset, si falta un terminador requerido, y la longitud en bytes. Cada ítem es un objeto `Data` que crearon el loader o los analizadores de Ghidra. Una corrida de bytes imprimibles que ningún analizador convirtió en `Data` no está en la lista. La primera limitation está fija en rea, y los docs dicen lo mismo:

```rule
label: qué prueba un resultado vacío
source: ghidra §Admitted inventory semantics
---
Packed or undefined literals, Rust strings among them, can be missing from the list. An empty result does not prove that the text is not in the file.
```

`termination` tiene dos valores. `missing` significa que un tipo de string que necesita un byte null no lo tiene. `present_or_not_required` cubre todo lo demás, porque Ghidra no puede distinguir un terminador presente de un layout que no necesita ninguno. `byte_length` cuenta el terminador: `F` son dos bytes.

## Treinta y nueve strings en seis lugares

Ordena las 39 direcciones y caen en seis corridas. Cada corrida es un load command de [la sección 3.2](#s-inspect-binary-layout-and-the-load-image).

| Dónde | Direcciones | Conteo | Ejemplos |
|---|---|---|---|
| strings de load command en la cabecera | `0x100000404`, `0x100000490` | 2 | `/usr/lib/dyld`, `/usr/lib/libSystem.B.dylib` |
| `__TEXT,__cstring`, archivo 1904 | `0x100000770` a `0x1000007cf` | 10 | `F`, `D`, `C`, `B`, `A`, `usage: ledger <before> <after> [score...]\n`, `change %d%%\n`, `total %d\n`, `score %d grade %s\n`, y un string vacío |
| nombres de import de `LC_DYLD_CHAINED_FIXUPS`, archivo 32768 | `0x100008069` a `0x1000080a7` | 6 | `___stack_chk_fail`, `_atoi`, `_printf` |
| etiquetas de arista de `LC_DYLD_EXPORTS_TRIE`, archivo 32944 | `0x1000080b2` a `0x100008111` | 7 | `_`, `_label`, `grade`, `main`, `percent_change`, `total` |
| tabla de strings de `LC_SYMTAB`, archivo 33304 | `0x10000821a` a `0x1000082a5` | 13 | `__mh_execute_header`, `_grade_label`, `_labels` |
| identificador de `LC_CODE_SIGNATURE`, archivo 33456 | `0x10000831c` | 1 | `ledger-arm64-O1` |

Los diez en `__cstring` son el texto propio del programa. La sección tiene 95 bytes, y el bloque de Ghidra para ella en [la sección 3.4](#s-analyze-overview) tiene 96. El bloque corre hasta el inicio de `__const` en `0x1000007d0`. El byte extra en `0x1000007cf` es el pad de alineación, y Ghidra lo definió como un string vacío de longitud 1. Ese ítem es real e inofensivo, y verás pads como él en toda imagen linkeada.

El trie de exports es un árbol de prefijos de los nombres exportados. Sus aristas llevan los prefijos compartidos una vez. Los datos de string de Ghidra guardan siete fragmentos: `_`, `_label`, `_mh_execute_header`, `grade`, `main`, `percent_change` y `total`, no los seis nombres de export. La tabla de strings de `LC_SYMTAB` guarda los trece nombres completos, que coinciden con los `nsyms` de 13. El último string es el identificador de la firma de código, el nombre del archivo de salida que incrustó el linker. Por eso el kit de captura advierte que un nombre de salida diferente da bytes diferentes.

```figure
id: fig-4-7
kind: structure
title: los 39 strings de ledger-arm64-O1 por load command
claim: Diez de los 39 strings son el texto del programa, y los otros 29 son nombres y paths que el loader y el linker guardan en el archivo.
caption: Lee de arriba abajo por dirección. Cada fila nombra el load command, el rango de direcciones, el conteo y un ejemplo. De capture/out/10-mcp-08-list-strings.json y 04-inspect-macho.json.
```

## Strings a los que refiere una función

El dossier de `_grade_label` tiene una faceta `referenced_strings` con un ítem, `F` en `0x100000770`, desde la carga en `0x1000005c8`. La función no carga `F`. Carga un puntero desde `_labels` en `0x100004030`, el `__const` de 40 bytes en `__DATA_CONST` que guarda cinco punteros a las cinco etiquetas. Ghidra siguió el primer puntero y registró el string detrás de él. Su faceta `referenced_names` lista tanto `_labels` como `s_F_100000770` desde la misma instrucción. Lee un string referenciado como un string que la función puede alcanzar, no como el único.

En el objeto x86-64 las mismas cinco etiquetas están en `.rodata.str1.1`, el bloque de diez bytes de [la sección 3.4](#s-analyze-overview), con `string_count` 20. [La lección 32](phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch) lee las tablas de strings de ELF que guardan los otros diez.

## Lo que el inventario no puede probar

El límite está en la primera palabra de la regla: `defined`. Tres clases de texto no son `Data`. Un compilador puede empaquetar un string dentro de un struct. El analizador puede saltarse un string sin terminador. Un programa puede construir un string en tiempo de ejecución. La lista no tiene ninguno de ellos.

El objetivo de la captura no tiene ninguno de esos, así que los 39 ítems son todo el archivo. Para un objetivo que no compilaste, trata un string ausente como desconocido. Cuando conoces una dirección, `read_bytes` devuelve los bytes y `xrefs` devuelve quién los usa, como dice la limitation. [La sección 5.2](#s-residual-unknowns-and-coverage) muestra cómo rea registra ese tipo de desconocido.

```takeaways
- Ordena las direcciones de los strings y mapea cada corrida a un load command antes de leer los valores.
- Espera nombres de símbolos, paths de biblioteca, fragmentos de trie, y pads en toda imagen linkeada.
- Trata un string ausente como desconocido, y luego usa `read_bytes` sobre una dirección que conoces.
- Lee `referenced_strings` como el texto que una función alcanza a través de una carga. Espera que la función use más.
```

Sources: capture/out/10-mcp-08-list-strings.json, capture/out/04-inspect-macho.json, capture/out/05-analyze-arm64-O1.json, capture/out/10-mcp-12-analyze-function-grade-label-O1.json, capture/fixtures/ledger-arm64-O1, capture/README.md; rea 6.7.0 at 27dc42d: bridge/ghidra/ReaGhidraBridge.java, src/ghidra/GhidraProviderCapabilities.ts; rea docs/ghidra-provider.md