# analyze y el registro binary_overview

> rea analyze es el nombre CLI de binary_overview, un registro derivado que cuenta lo que encontró Ghidra: segmentos, procedimientos y strings definidos, para un build a la vez.

Tienes dos builds de las mismas cuatro funciones: el ejecutable arm64 `ledger-arm64-O1` y el objeto x86-64 `ledger-x86_64-O1.o`. Antes de leer cualquier función, quieres una pantalla por build que diga qué tan grande es y qué hizo Ghidra de ella. `rea analyze` es esa pantalla.

Al terminar esta sección puedes correr `rea analyze` en los dos builds y leer los doce y los diez segmentos. También puedes explicar por qué un build tiene 13 procedimientos y el otro 4.

## Un CLI verb, una operación compuesta

`analyze` e `inspect` son alias de la operación MCP `binary_overview`. Con Ghidra, la operación le hace una pregunta al bridge, `read_binary_inventory_summary`, y obtiene los segmentos y ambos conteos en una respuesta. Un proveedor sin esa pregunta toma el camino viejo: `list_segments`, `list_procedures` y `list_strings` al mismo tiempo. En cualquier caso, el resultado son los segmentos con sus longitudes y los dos conteos. El schema de salida tiene seis campos: `document`, `image_base`, `segments`, `segment_count`, `procedure_count` y `string_count`. Cada segmento también puede llevar `image_base` y `address_space`.

```listing
title: los dos comandos de overview
source: capture/out/00-commands.txt
lang: text
note: Cuatro líneas del índice de comandos. Cada llamada importó su objetivo a un proyecto headless nuevo y tomó 7 a 9 s. Los tiempos cambian en cada corrida y están cortados.
---
$ rea analyze fixtures/ledger-arm64-O1 --provider ghidra --format json
[exit 0] (…) -> 05-analyze-arm64-O1.json
$ rea analyze fixtures/ledger-x86_64-O1.o --provider ghidra --format json
[exit 0] (…) -> 05-analyze-x86_64-O1.json
```

**Composed operation:** una operación de rea cuyo resultado se construye a partir de otras operaciones. Su registro Evidence nombra al proveedor `rea-workflow`, lleva el profile de Ghidra como `upstream_analysis_profile`, y tiene `confidence: "derived"`. Su primera limitation es "Derived by an REA composed workflow.". Las limitations de Ghidra siguen a esa y empiezan con el motor, su versión y la operación, como `Ghidra (ghidra 12.1.4) read_binary_inventory_summary:`. El parámetro del profile `source_limitations: "provider-operation-caveats-v1"` nombra esa regla. Una operación primitiva como `list_procedures` es `observed`.

```listing
title: el bloque del proveedor de un registro compuesto
source: capture/out/05-analyze-arm64-O1.json
lang: json
note: Cortado al proveedor, al inicio del analysis profile y a los dos parámetros del workflow. Los parámetros restantes del profile son los mismos en todo registro de Ghidra de este manual.
---
"provider": {
  "id": "rea-workflow",
  "name": "REA composed investigation workflow",
  "version": "1"
},
"analysis_profile": {
  …
  "parameters": {
    "upstream_analysis_profile": {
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
      },
      …
    },
    "source_limitations": "provider-operation-caveats-v1",
    "workflow_revision": 4
  },
  …
},
```

## El ejecutable arm64

```listing
title: binary_overview de ledger-arm64-O1
source: capture/out/05-analyze-arm64-O1.json
lang: json
note: Cortado al resultado. Nueve de las doce entradas de segmento y ocho de las nueve limitations están cortadas.
---
"normalized_result": {
  "document": "target-01b5d08b08fb.bin",
  "image_base": "0x100000000",
  "segments": [
    {
      "name": "__TEXT",
      "start": "0x100000000",
      "end": "0x100000500",
      "length": 1280,
      "image_base": "0x100000000",
      "address_space": "ram"
    },
    {
      "name": "__text",
      "start": "0x100000500",
      "end": "0x100000740",
      "length": 576,
      "image_base": "0x100000000",
      "address_space": "ram"
    },
    …
    {
      "name": "EXTERNAL",
      "start": "0x10000c000",
      "end": "0x10000c200",
      "length": 512,
      "image_base": "0x100000000",
      "address_space": "ram"
    }
  ],
  "segment_count": 12,
  "procedure_count": 13,
  "string_count": 39
},
"confidence": "derived",
"authority": "shipped-artifact",
"environment": null,
"limitations": [
  "Derived by an REA composed workflow.",
  …
],
```

El `document` no es el archivo que nombraste. Es `target-01b5d08b08fb.bin`, la copia privada que rea hace bajo su runtime root. El nombre es `target-` más los primeros doce dígitos hex del SHA-256. [La sección 4.1](#s-open-binary-and-the-headless-bridge) muestra cómo se hace esa copia.

Los doce segmentos son bloques de memoria de Ghidra. Son distintos de los cuatro comandos `LC_SEGMENT_64` de [la sección 3.2](#s-inspect-binary-layout-and-the-load-image). Ghidra parte `__TEXT` en el rango de cabecera de 1280 bytes y sus cinco secciones. Parte `__DATA_CONST` en `__got`, `__const` y los 16296 bytes después de ellos. Parte `__LINKEDIT` en los 1104 bytes usados y el padding hasta la siguiente página.

Los fines son exclusivos: `__text` corre de `0x100000500` a `0x100000740`, y el siguiente bloque empieza en `0x100000740`. El último bloque, `EXTERNAL`, no está en el archivo en absoluto. Ghidra lo crea para las funciones importadas, y [la sección 4.2](#s-list-procedures-and-function-bodies) muestra cuatro de ellas viviendo ahí.

Los 13 procedimientos son las cuatro funciones de `ledger.c`, la función `entry` a la que apunta `LC_MAIN`, cuatro thunks y cuatro funciones externas. Los thunks están en `__stubs` y los externos están en `EXTERNAL`. Los 39 strings son todo lo que Ghidra definió como datos string, y [la sección 4.5](#s-list-strings) ubica cada uno.

## El objeto reubicable x86-64

```listing
title: binary_overview de ledger-x86_64-O1.o
source: capture/out/05-analyze-x86_64-O1.json
lang: json
note: Cortado al resultado. Las entradas .comment, .rela.rodata, .rela.text, .strtab, .symtab y _elfHeader están cortadas.
---
"normalized_result": {
  "document": "target-9a4a8082ba5e.o",
  "image_base": "0x100000",
  "segments": [
    {
      "name": ".text",
      "start": "0x100000",
      "end": "0x10009f",
      "length": 159,
      "image_base": "0x100000",
      "address_space": "ram"
    },
    {
      "name": ".rodata",
      "start": "0x1000a0",
      "end": "0x1000f0",
      "length": 80,
      "image_base": "0x100000",
      "address_space": "ram"
    },
    {
      "name": ".rodata.str1.1",
      "start": "0x1000f0",
      "end": "0x1000fa",
      "length": 10,
      "image_base": "0x100000",
      "address_space": "ram"
    },
    …
    {
      "name": "_elfSectionHeaders",
      "start": "_elfSectionHeaders:0x0",
      "end": "_elfSectionHeaders:0x2c0",
      "length": 704,
      "image_base": "0x100000",
      "address_space": "_elfSectionHeaders"
    }
  ],
  "segment_count": 10,
  "procedure_count": 4,
  "string_count": 20
},
```

El objeto tiene tres bloques cargados y siete más. `.text` guarda 159 bytes de código para las cuatro funciones. `.rodata` guarda 80 bytes, con la tabla de valores de `grade` en `0x1000b4` y la tabla de offsets de `grade_label`. `.rodata.str1.1` guarda diez bytes: las cinco etiquetas `F`, `D`, `C`, `B`, `A`, cada una con su terminador.

Los otros siete bloques viven en sus propios espacios de direcciones. El registro nombra cada espacio en `address_space` y escribe las direcciones como `.comment:0x0` o `_elfSectionHeaders:0x0`. Esa escritura es la regla de la limitation de Ghidra que lleva todo registro: "Default-space addresses use lowercase 0x-prefixed hexadecimal; other address spaces use <percent-encoded-space>:0x<hex>."

Cuatro procedimientos, no 13. Un archivo objeto no tiene `main`, ni stubs, ni imports, así que no hay nada externo que listar. Los 704 bytes de `_elfSectionHeaders` son once cabeceras de sección de 64 bytes, la tabla que [la lección 32](phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch) parsea primero.

| | `ledger-arm64-O1` | `ledger-x86_64-O1.o` |
|---|---|---|
| `document` | `target-01b5d08b08fb.bin` | `target-9a4a8082ba5e.o` |
| `target_format`, `architecture` | `mach-o`, `arm64` | `elf`, `x86_64` |
| `segment_count` | 12 | 10 |
| bloque de código | `__text`, 576 bytes | `.text`, 159 bytes |
| `procedure_count` | 13 | 4 |
| `string_count` | 39 | 20 |
| `digest` del profile | `3fc72c9b` y 56 dígitos más | `769518a8` y 56 dígitos más |

```figure
id: fig-3-5
kind: comparison
title: los dos overviews lado a lado
claim: Cuatro funciones dan 13 procedimientos en un ejecutable linkeado y 4 en un objeto reubicable, porque stubs, externos y entry point solo existen después de linkear.
caption: Lee cada columna de arriba abajo. La caja green nombra el documento de Ghidra, la lista es cada bloque con su longitud, y la caja violet es la confianza del registro. De capture/out/05-analyze-arm64-O1.json y 05-analyze-x86_64-O1.json.
```

## Lo que el overview no dice

El registro no tiene tamaños de función ni punto de entrada. Reporta la imagen base: `0x100000000` para el ejecutable y `0x100000` para el objeto. Para el objeto, esa base es la colocación que escogió Ghidra.

Los conteos también tienen un límite, y el registro lo dice: "Counts use the complete defined-string inventory and the same local/external function inventory as list_strings and list_procedures. They do not establish discovery of undefined strings or unidentified functions." Un conteo de 13 procedimientos es lo que Ghidra identificó. El código que Ghidra no encontró como función no está en el conteo.

Para los tamaños, usa el `body` de cada función en [la sección 4.2](#s-list-procedures-and-function-bodies). Para el punto de entrada, usa `LC_MAIN` en [la sección 3.2](#s-inspect-binary-layout-and-the-load-image). Los dos digests del profile difieren, `3fc72c9b` contra `769518a8`, porque `target_format` y `architecture` están dentro de los parámetros del profile. [La sección 5.3](#s-snapshots-and-the-answer-cache) muestra que una respuesta cacheada se reproduce solo cuando el digest entero coincide.

```takeaways
- Corre `rea analyze` una vez por build y guarda el nombre del `document` con el registro.
- Cuenta los bloques de memoria de Ghidra aparte de los load commands y las secciones ELF.
- Espera thunks, externos y `entry` solo en un ejecutable linkeado.
- Lee `confidence: "derived"` como una señal de que tres registros primitivos están detrás de este.
```

Sources: capture/out/00-commands.txt, capture/out/05-analyze-arm64-O1.json, capture/out/05-analyze-x86_64-O1.json; rea 6.7.0 at 27dc42d: src/cliCommandNames.ts, src/application/InvestigationProviders.ts, src/application/EnhancedTools.ts, src/application/WorkflowEvidence.ts, src/contracts/toolOutputSchemaGroups.ts, src/contracts/toolOutputSchemaPrimitives.ts, src/ghidra/GhidraTargetSnapshot.ts, src/ghidra/GhidraInventoryValues.ts, bridge/ghidra/ReaGhidraBridge.java