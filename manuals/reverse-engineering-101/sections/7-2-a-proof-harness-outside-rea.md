# Un proof harness más allá de compare_functions

> compare_functions hace diff de líneas del texto de Ghidra, así que la igualdad de una función reconstruida necesita un harness que ejecute ambos sobre una grilla de entradas y compare bytes después de enmascarar las reubicaciones.

Reconstruiste `percent_change` desde el pseudocódigo de [la sección 4.6](#s-analyze-function-and-pseudocode), conservaste el `long` que el descompilador ofrecía, y diez tests escritos a mano pasan. [La sección 7.1](#s-verify-reconstruction) mostró que rea solo puede decirte si dos textos de Ghidra coinciden. La prueba de que tu rebuild es igual al original tiene que venir de un harness que tú corras. [La lección 36](phases/13-tools-and-protocols/36-rebuild-and-prove-equal) construye uno con la stdlib de Python.

El kit de la captura corrió ese harness sobre `ledger-x86_64-O1.o` y registró cuatro archivos bajo `17-`. Al terminar esta sección puedes correr las dos piernas del harness sobre tu rebuild y leer las filas de mismatch y el reporte de bytes. Luego puedes decir qué clase de hazard o qué reubicación nombra cada fallo.

## Lo que compare_functions puede ver

`compare_functions` compara dos registros `analyze_function` en ocho dimensiones: `identity`, `pseudocode`, `assembly`, `comments`, `calls`, `references`, `strings_names` y `cfg` ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-20-compare-functions-percent-change.json)). Las dimensiones de pseudocode y assembly son un diff de líneas acotado de dos cadenas. El status es `unknown` cuando el diff toma más de 100 ms o más de 10,000 edits. La dimensión de assembly lleva dos limitations fijas:

```listing
title: la dimensión de assembly de la comparación de percent_change
source: capture/out/10-mcp-20-compare-functions-percent-change.json
lang: json
note: Uno de los ocho objetos de dimensión. Los conteos son caracteres del texto del proveedor. Los digests y el text delta están cortados.
---
              "dimension": "assembly",
              "left_count": 161,
              "right_count": 161,
              "evidence_links": [
                "ev_b492c85e…",
                "ev_142cc943…"
              ],
              "limitations": [
                "Exact provider text is compared without address or generated-name normalization; layout-only differences do not establish a behavior change.",
                "Assembly is opaque provider text; relocation normalization is unavailable."
              ],
              "status": "unchanged",
```

Para `total` la misma comparación reportó `changed` en cinco dimensiones ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-21-compare-functions-total.json)). El pseudocódigo creció de 300 a 2,904 caracteres y el assembly de 336 a 1,866. Los dos registros vinieron de una línea fuente compilada en `-O1` y `-O2`. Una comparación de texto por tanto no dice nada sobre el comportamiento en ninguna dirección. La misma función puede imprimirse como texto diferente, y una función incorrecta puede imprimirse como el mismo texto.

rea 6.7.0 no tiene replay de compilador ni comparación de bytes consciente de reubicaciones. Las dos piernas de abajo son la parte que rea te deja a ti.

## Leg one: execute and compare

**Input grid:** la lista de celdas de entrada que el harness alimenta al original y al rebuild. Cada clase de celdas representa un hazard que el listing muestra. El `input_grid()` de la lección toma cada pareja de diez valores `before` y siete valores `after` para `percent_change`, y 22 puntajes para `grade`, 92 celdas en total. Cada celda tiene una clase, y la clase dice por qué existe.

```listing
title: las 92 celdas por clase de hazard
source: capture/out/17-harness-grid.json
lang: json
note: Los valores de entrada y los diez casos naive están cortados.
---
{
  "cells": 92,
  "classes": {
    "overflow": 32,
    "negative": 17,
    "boundary": 14,
    "plain": 12,
    "zero guard": 7,
    "negative truncation": 5,
    "beyond the switch": 2,
    "rounding": 2,
    "trap": 1
  },
  …
}
```

Las celdas zero guard toman la rama de `before == 0`. Las celdas negative comprueban que la división trunca hacia cero, así que `-9 / 10` es 0 y `-10 / 10` es -1. Las celdas de rounding comprueban que la multiplicación ocurre antes de la división. Las celdas de overflow hacen que `(after - before) * 100` exceda 32 bits. La única celda trap hace que el producto con wrap sea igual a `INT_MIN` con `before` igual a -1.

Para `grade`, las celdas boundary están a ambos lados de 60, 70, 80, 90 y 100. Las dos celdas beyond the switch son 110 y `INT_MAX`.

El harness compila `ledger.c` y un candidato por función en un programa con el `driver.c` de la lección. El candidato se renombra con `-Dpercent_change=cand_percent_change -Dgrade=cand_grade`, así que ambas versiones linkean bajo nombres diferentes. El driver lee una celda por línea, imprime ambos resultados, y convierte un `SIGFPE` en el valor `trap`.

El objeto ELF no puede correr en la Mac que registró la captura. El oráculo ahí es `ledger.c` compilado nativamente en `-O1`, y el reporte lo dice en `original_kind: fixture-source`. La captura corrió dos parejas. La pareja plausible es `percent_change_wide.c`, el `long` del pseudocódigo, con `grade_thresholds.c`, cuatro instrucciones `if` sobre 90, 80, 70 y 60:

```c
int percent_change(int before, int after) {
    if (before == 0) return 0;
    return (int)(((long)after - before) * 100 / before);
}
```

```listing
title: la pareja plausible sobre la grilla
source: capture/out/17-harness-execute-plausible.json
lang: json
note: 26 de las 28 filas de mismatch están cortadas, y también las 92 filas de resultados.
---
  "candidates": {
    "percent_change": "phases/13-tools-and-protocols/36-rebuild-and-prove-equal/code/fixtures/candidates/percent_change_wide.c",
    "grade": "phases/13-tools-and-protocols/36-rebuild-and-prove-equal/code/fixtures/candidates/grade_thresholds.c"
  },
  "original": "fixtures/ledger.c compiled with the host clang at -O1",
  "original_kind": "fixture-source",
  "host": "aarch64 Darwin",
  "arch": "aarch64",
  "naive_passed": true,
  "cells": 92,
  "mismatches": [
    {
      "function": "percent_change",
      "args": [
        3,
        2147483647
      ],
      "kind": "overflow",
      "original": -133,
      "candidate": -1431655899,
      "match": false
    },
    …
    {
      "function": "grade",
      "args": [
        110
      ],
      "kind": "beyond the switch",
      "original": 0,
      "candidate": 4,
      "match": false
    },
    …
  ],
```

Los diez casos naive pasan, y 28 de las 92 celdas fallan. Los 26 fallos de `percent_change` son todos celdas de overflow con `|before| > 1`. El original hace wrap del producto a 32 bits y luego divide, y el rebuild `long` divide el producto sin wrap. Para `before` igual a 1 o -1 los dos coinciden por accidente, porque el cociente de 64 bits trunca de vuelta al valor con wrap. Los dos fallos de `grade` son 110 y `INT_MAX`. El switch original no tiene caso para decenas de 11 o más y devuelve 0, y el rebuild de threshold devuelve 4.

La pareja igual es `percent_change_mul_first.c`, que es `100 * (after - before) / before`, con `grade_switch.c`, la fuente original. Coincide en las 92 celdas y el modelo del listing no discrepa del original observado en ninguna ([la captura](manuals/reverse-engineering-101/capture/out/17-harness-execute-equal.json)). Una fila de ese archivo merece un vistazo:

```listing
title: la celda trap en un host arm64
source: capture/out/17-harness-execute-equal.json
lang: json
note: Una de las 92 filas.
---
    {
      "function": "percent_change",
      "args": [
        -1,
        536870911
      ],
      "kind": "trap",
      "original": -2147483648,
      "candidate": -2147483648,
      "match": true
    },
```

La diferencia es 536870912, el producto de 32 bits hace wrap a -2147483648, y el divisor es -1. En x86-64 `IDIV` lanza la excepción de divide error, porque el cociente no cabe en 32 bits {{spec Intel SDM Vol. 2, IDIV}}. En AArch64 `SDIV` no tiene trap y devuelve -2147483648 {{spec Arm DDI 0487, SDIV}}. El reporte registra `"arch": "aarch64"` con la fila, y una corrida de la misma grilla en un host Linux x86-64 registra la cadena `trap` en su lugar. El oráculo depende de la arquitectura, así que una prueba nombra el host que la corrió.

## Leg two: recompile and compare bytes

**Relocation masking:** poner en cero los bytes de cada campo de reubicación en ambas funciones antes de compararlas. Los dos pasos que siguen comparan los registros de reubicación por offset, tipo y sección destino, y luego leen los bytes a los que apunta cada reubicación. El `ElfObject` de la lección lee el objeto ELF64 con `struct.unpack_from`, y `mask_relocations()`, `prove_bytes()` y `read_table()` hacen los tres pasos. Sin el primer paso una comparación de bytes simple rechaza un rebuild correcto cuya tabla está en otro offset. Sin el tercer paso acepta uno incorrecto.

```listing
title: grade en el objeto original
source: capture/out/17-harness-bytes.json
lang: json
note: Una de las cuatro entradas de función. El inicio es el offset dentro de .text.
---
      "grade": {
        "section": ".text",
        "start": 16,
        "size": 46,
        "bytes": "4863c74869c0676666664889c148c1f92248c1e83f01c183c1fa31c083f904770c89c8488d0d000000008b0481c3",
        "relocations": [
          {
            "offset": 38,
            "type": "R_X86_64_PC32",
            "symbol": ".rodata",
            "addend": 16
          }
        ]
      },
```

`grade` tiene 46 bytes con una reubicación `R_X86_64_PC32` en el offset 38, el displacement del `lea` que carga la dirección de la tabla. En un objeto RELA el addend vive en el registro y los cuatro bytes del campo son cero. El hex de arriba los muestra como `00000000` antes de `8b0481c3`. El destino es `.rodata+0x10`, y como el campo termina su instrucción la CPU suma 4, así que la tabla empieza en `.rodata+0x14`. Cada candidato se compiló con `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c`, el comando del fixture, y se comparó con esta entrada.

```listing
title: una constante incorrecta pasa la comparación enmascarada
source: capture/out/17-harness-bytes.json
lang: json
note: Una de las ocho entradas de candidato. El path de la fuente, los offsets que difieren, los rangos enmascarados y las dos tablas están cortados, y la línea reasons imprime ambas tablas.
---
      "candidate": "grade_case10_wrong",
      …
      "original_size": 46,
      "candidate_size": 46,
      "masked_equal": true,
      …
      "relocations_match": true,
      "relocations": [
        {
          "offset": 38,
          "type": "R_X86_64_PC32",
          "original_target": ".rodata+0x10",
          "candidate_target": ".rodata-0x4",
          "same_shape": true
        }
      ],
      …
      "status": "fail",
      "reasons": [
        "referenced constants differ: [1, 2, 3, 4, 4] vs [1, 2, 3, 4, 3]"
      ]
```

`grade_case10_wrong.c` devuelve 3 para `case 10`. Sus 46 bytes de código igualan al original después de enmascarar, y su única reubicación tiene el mismo offset, tipo y sección. Solo las cinco entradas de la tabla difieren.

Los addends difieren en cada candidato de `grade`, `+0x10` contra `-0x4`. El objeto original guarda la tabla `labels` de `grade_label` en `.rodata` antes de la tabla del switch, y el objeto candidato no. Un addend diferente es un offset diferente, así que el harness compara la forma del registro y luego lee la tabla a través de él. Ambas tablas leen `1, 2, 3, 4, 4` para los dos rebuilds correctos.

| Candidato | Texto fuente | Tamaño | Bytes enmascarados | Registros de reubicación | Tabla | Status |
|---|---|---|---|---|---|---|
| `percent_change_mul_first` | `100 * (after - before) / before` | 16 y 16 | iguales | ninguno | ninguna | pass |
| `percent_change_split` | `(after * 100 - before * 100) / before` | 16 y 16 | iguales | ninguno | ninguna | pass |
| `percent_change_wide` | el `long` del pseudocódigo | 16 y 26 | el tamaño difiere | ninguno | ninguna | fail |
| `percent_change_div_first` | `(after - before) / before * 100` | 16 y 18 | el tamaño difiere | ninguno | ninguna | fail |
| `grade_switch` | el `switch` original | 46 y 46 | iguales | misma forma | `1, 2, 3, 4, 4` en ambos lados | pass |
| `grade_table` | `points[slot]` con una comprobación de límite | 46 y 46 | iguales | misma forma | `1, 2, 3, 4, 4` en ambos lados | pass |
| `grade_thresholds` | cuatro instrucciones `if` | 46 y 39 | el tamaño difiere | 1 contra 0 | ninguna | fail |
| `grade_case10_wrong` | `case 10: return 3;` | 46 y 46 | iguales | misma forma | `1, 2, 3, 4, 4` contra `1, 2, 3, 4, 3` | fail |

Dos filas dicen qué significa una coincidencia de bytes. `percent_change_split.c` tiene texto fuente diferente y bytes idénticos, porque clang trata el overflow con signo como indefinido y pliega las dos multiplicaciones en una. `grade_table.c` llega a la misma tabla desde un índice de array de la que llega el original desde un `switch`. Una coincidencia prueba que este compilador con estas flags produjo el mismo código desde el candidato. No prueba que el candidato sea el texto original.

El tamaño es un diagnóstico y nunca una aceptación. `percent_change_wide` tiene 26 bytes porque `movslq`, `imulq`, `cqto` e `idivq` reemplazaron las formas de 32 bits. El listing ya había mostrado los anchos antes de cualquier compilación.

```figure
id: fig-7-2
kind: flow
title: dos piernas de una prueba
claim: La pierna uno ejecuta el original y el candidato sobre 92 celdas, y la pierna dos compara 46 bytes enmascarados, un registro de reubicación y cinco entradas de tabla.
caption: Lee cada columna de arriba abajo. Las cajas grises son el harness y el compilador, que corren fuera de rea, y las cajas verdes son los bytes del fixture. El teal es una comprobación pasada y el rosa una fallida. De capture/out/17-harness-execute-plausible.json, 17-harness-execute-equal.json y 17-harness-bytes.json.
```

```figure
id: fig-7-3
kind: decision
title: dónde se detiene cada uno de los ocho candidatos
claim: Tres candidatos se detienen en la comprobación de tamaño, uno pasa todas las comprobaciones de bytes y falla en la tabla a la que apunta, y cuatro llegan a pass.
caption: Lee de arriba abajo. Cada caja gris es una comprobación de la pierna dos. Las cajas rosa punteadas a su derecha son los candidatos que fallan ahí, con la razón que imprime el reporte. Las cajas teal de abajo pasaron todas las comprobaciones. De capture/out/17-harness-bytes.json.
```

## Lo que agregan las mediciones de 2026

Los hazards de la grilla no son especiales de este fixture. Liu, Raff y Micinski midieron ocho sistemas de descompilación en nueve configuraciones en 2026 ([arXiv 2609.05370](https://arxiv.org/abs/2609.05370)). Candidatos que pasaron todas las pruebas del benchmark seguían divergiendo en entradas fuzzed. Eso les pasó en el 4.9 por ciento de ellos en total y hasta en el 13 por ciento en un sistema. El conjunto de pruebas era 300 funciones de biblioteca y 287 funciones con vulnerabilidades divulgadas. Ahí el modelo de refinamiento más fuerte subió el build rate de Ghidra de 75 a 90 por ciento, y la tasa de match behavioral bajó de 74 a 62 por ciento.

Ellos trazaron la causa a campos, tipos, callees y guards inventados que reemplazaron los unknowns visibles que un descompilador deja atrás. `percent_change_wide.c` es un tipo inventado, y `grade_thresholds.c` es un guard inventado. Ambos compilan, ambos pasan los diez casos naive, y ambos cuentan como re-ejecutables bajo un benchmark que recompila y corre las aserciones que incluye. Los autores proponen síntesis de driver por función y fuzzing desde la referencia, que es la pierna uno con una grilla generada.

La lección agrega una tercera fuente para la comprobación de la constante. Las páginas de evidencia de rea describen un proyecto de reconstrucción que comparó bytes de instrucción mientras confiaba en el target de la reubicación. Un literal fuente de `0.0` pasó contra un literal target de `128.0` hasta que el proyecto auditó 1,548 referencias de punto flotante. `grade_case10_wrong.c` es la versión de este manual de ese defecto, y `read_table()` es la auditoría.

```takeaways
- Escribe el rebuild desde los anchos del listing, y luego correlo sobre una grilla que haga wrap de cada intermedio.
- Compila el candidato con las flags originales y compara bytes solo después de enmascarar los campos de reubicación.
- Lee los bytes a los que apunta cada reubicación, porque una constante incorrecta pasa una comparación enmascarada.
- Registra el host y el compilador con cada prueba, porque la celda trap y los bytes dependen de ambos.
```

Sources: capture/out/17-harness-grid.json, 17-harness-execute-plausible.json, 17-harness-execute-equal.json, 17-harness-bytes.json, 17-harness.txt, 10-mcp-20-compare-functions-percent-change.json, 10-mcp-21-compare-functions-total.json, 00-versions.txt; capture/README.md; phases/13-tools-and-protocols/36-rebuild-and-prove-equal/code/main.py, driver.c, fixtures/candidates/; rea at rea-agents-6.7.0 (27dc42d): src/domain/functionComparisonDimensions.ts (Liu, Raff, Micinski, arXiv 2609.05370, 2026); Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2, IDIV; Arm Architecture Reference Manual for A-profile, DDI 0487, SDIV