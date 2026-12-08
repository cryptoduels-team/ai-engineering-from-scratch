# list_procedures y cuerpos de función

> list_procedures devuelve cada función que definió Ghidra, internas y externas, con los thunks mantenidos aparte, y el cuerpo del dossier te dice cuántos bytes posee cada una.

Escribiste cuatro funciones y un `main`. Ghidra lista 13 procedimientos, cuatro de ellos en direcciones como `EXTERNAL:0x1`, y el que llamaste `main` se nombra `entry`. Cada uno de esos hechos tiene una razón en el archivo, y la lista es el lugar para aprenderlos.

Al terminar esta sección puedes explicar los 13 procedimientos completos y distinguir un thunk de su objetivo externo. También puedes leer un cuerpo de función como rangos de direcciones inclusivos.

## El inventario

```listing
title: cinco de los trece procedimientos
source: capture/out/10-mcp-05-list-procedures.json
lang: json
note: Cortado de normalized_result: una función externa, dos funciones internas y un thunk. Las otras nueve entradas tienen la misma forma.
---
"normalized_result": [
  {
    "address": "EXTERNAL:0x1",
    "value": "/usr/lib/libSystem.B.dylib::___stack_chk_fail",
    "procedure": {
      "external": true,
      "thunk": false,
      "thunk_target": null
    }
  },
  …
  {
    "address": "0x100000518",
    "value": "_grade",
    "procedure": {
      "external": false,
      "thunk": false,
      "thunk_target": null
    }
  },
  …
  {
    "address": "0x1000005d0",
    "value": "entry",
    "procedure": {
      "external": false,
      "thunk": false,
      "thunk_target": null
    }
  },
  {
    "address": "0x100000740",
    "value": "___stack_chk_fail",
    "procedure": {
      "external": false,
      "thunk": true,
      "thunk_target": "EXTERNAL:0x1"
    }
  },
  …
],
```

El bridge construye la lista una vez por programa desde dos iteradores de Ghidra, las funciones internas y las funciones externas. Descarta duplicados por dirección de entrada. Para cada función registra `external`, `thunk` y el `thunk_target` resuelto cuando existe. El valor es el nombre de símbolo calificado, y por eso las entradas externas llevan su path de biblioteca. La limitation del registro dice la regla: "External functions and local thunks are distinct; procedure metadata identifies both and preserves a thunk target when Ghidra resolves one.".

| Dirección | Nombre | Clase | De dónde viene |
|---|---|---|---|
| `EXTERNAL:0x1` a `EXTERNAL:0x4` | `___stack_chk_fail`, `_atoi`, `_fwrite`, `_printf` | externo | cuatro de los seis imports de `libSystem` en la sección 3.2 |
| `0x100000500` | `_percent_change` | interna, 24 bytes | `ledger.c` |
| `0x100000518` | `_grade` | interna, 60 bytes | `ledger.c` |
| `0x100000554` | `_total` | interna, 52 bytes | `ledger.c` |
| `0x100000588` | `_grade_label` | interna, 72 bytes | `ledger.c` |
| `0x1000005d0` | `entry` | interna, 368 bytes | `main` en `ledger-main.c`, nombrado por `LC_MAIN` |
| `0x100000740` a `0x100000764` | los mismos cuatro nombres | thunk, 12 bytes cada uno | la sección `__stubs`, 48 bytes |

**Thunk:** una función pequeña cuyo único trabajo es transferir el control a otra función. Los cuatro thunks se sientan en `__stubs`, la sección de 48 bytes en `0x100000740` de [la sección 3.2](#s-inspect-binary-layout-and-the-load-image). Cada uno es un stub de 12 bytes que alcanza la función real de `libSystem`. Ghidra representa esa función como una entrada en su bloque `EXTERNAL`, el último segmento en [la sección 3.4](#s-analyze-overview). Los dos imports que no son funciones, `___stack_chk_guard` y `___stderrp`, no aparecen aquí, porque son datos.

`entry` es `_main`. `inspect-macho` exporta `_main` en `0x1000005d0`, y `LC_MAIN` apunta ahí con `entryoff` 1488. Ghidra nombra el punto de entrada `entry` y conserva `_main` como un segundo símbolo en la misma dirección. Los docs dicen que un símbolo secundario en una entrada de función, como una etiqueta `_main` importada, se acepta como selector {{native §Exact CLI selectors}}. Así que `rea function fixtures/ledger-arm64-O1 _main` funciona.

```figure
id: fig-4-3
kind: structure
title: los trece procedimientos de ledger-arm64-O1
claim: Cinco funciones internas llenan los 576 bytes de __text sin un gap, cuatro thunks llenan __stubs, y cuatro externos viven en un bloque que hizo Ghidra.
caption: Lee de arriba abajo por dirección. Las filas grey están fuera del archivo, las green son código en __text, y las violet son los thunks que resolvió Ghidra. De capture/out/10-mcp-05-list-procedures.json y los cinco dossiers.
```

## Cuerpos de función

El inventario no tiene tamaños. El tamaño de una función está en `procedure.body` de su dossier `analyze_function`, y [la sección 4.6](#s-analyze-function-and-pseudocode) lee el resto de ese registro.

```listing
title: el bloque procedure del dossier de _grade
source: capture/out/06-function-grade.json
lang: json
note: Cortado de normalized_result. El pseudocódigo y cada faceta posterior están cortados.
---
"procedure": {
  "address": "0x100000518",
  "name": "_grade",
  "classification": {
    "external": false,
    "thunk": false,
    "thunk_target": null,
    "provenance": "ghidra-function-manager"
  },
  "body": {
    "available": true,
    "provenance": "ghidra-function-body-address-set",
    "ranges": [
      {
        "start": "0x100000518",
        "end": "0x100000553"
      }
    ],
    "total_bytes": 60,
    "span_bytes": 60,
    "non_contiguous": false,
    "contains_entry": true
  },
  "signature": "undefined _grade()",
  "locals": []
},
```

**Function body:** el conjunto de direcciones que Ghidra asigna a una función, reportado como rangos con fines inclusivos. `_grade` posee `0x100000518` a `0x100000553`, 60 bytes, y `_total` empieza en `0x100000554`. El profile nombra este contrato `function_body_evidence: "complete-inclusive-ranges-v1"`. Tres otros campos del registro usan fines exclusivos: los segmentos de `binary_overview`, los `basic_blocks` de un dossier y los bloques de memoria de `list_segments`. Lee el nombre del campo antes de sumar uno.

Los cinco cuerpos internos suman: 24 + 60 + 52 + 72 + 368 es 576, el tamaño de `__text`. Ningún byte de la sección de código pertenece a dos funciones, y ningún byte se queda sin dueño. `span_bytes` iguala `total_bytes` y `non_contiguous` es false para los cinco. Cuando difieren, la función tiene un gap, y los bytes en el gap no son de esa función. La investigación anota un caso de 16 bits donde un cuerpo de 503 bytes abarca 517.

## Seleccionar un procedimiento

Toda operación de función toma una cadena `procedure`. La regla para leerla:

```rule
label: nombres antes que direcciones
source: native §Exact CLI selectors
---
When a selector matches an exact symbol name in the database, the name wins over a bare hexadecimal address.
```

Una cadena con prefijo `0x` o con prefijo de espacio de direcciones es una dirección. Toda otra cadena se prueba primero como nombre de símbolo. Un nombre que coincide con más de una función falla con `ambiguous` y la lista de direcciones de entrada. Un nombre que no coincide con nada falla con `not_found`, que [la sección 4.6](#s-analyze-function-and-pseudocode) muestra como el error MCP `invalid_request`.

```takeaways
- Cuenta los procedimientos como internos, thunk y externo antes de comparar dos builds.
- Lee el tamaño de `__stubs` y divide entre el conteo de thunks para hallar el tamaño del stub.
- Suma los `total_bytes` de los cuerpos internos y compara con el tamaño de la sección de código.
- Trata `end` en `body.ranges` como inclusivo y todo otro `end` como exclusivo.
```

Sources: capture/out/10-mcp-05-list-procedures.json, capture/out/06-function-grade.json, capture/out/10-mcp-09-analyze-function-percent-change-O1.json, capture/out/10-mcp-11-analyze-function-total-O1.json, capture/out/10-mcp-12-analyze-function-grade-label-O1.json, capture/out/04-inspect-macho.json; rea 6.7.0 at 27dc42d: bridge/ghidra/ReaGhidraBridge.java, src/ghidra/GhidraProviderCapabilities.ts; rea docs/native-investigation.md