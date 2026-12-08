# inspect-binary-layout y el load image

> En macOS, inspect-binary-layout rechaza con capability_unavailable, e inspect-macho es el lector sin motor de segmentos, secciones, load commands, imports y exports.

Corriste `rea inspect-binary-layout fixtures/ledger-x86_64-O1.o --format json` en el Mac de la captura. Salió con 1 e imprimió un error JSON en lugar de un layout. Nada está roto. rea 6.7.0 tiene dos lectores de layout sin motor, y este corre solo en Linux x64.

Al terminar esta sección puedes leer ese envelope de error y nombrar la regla del host detrás de él. También puedes leer el load image de `ledger-arm64-O1` desde `inspect-macho`: cuatro segmentos, 17 load commands, seis imports y seis exports.

## El envelope de error

```listing
title: inspect-binary-layout en macOS
source: capture/out/04-inspect-binary-layout.json
lang: json
note: El archivo entero. El exit status del CLI fue 1.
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

Toda falla en rea tiene esta forma: `code`, `category`, `message`, `retryable`, `remediation.action`, y un objeto `details` opcional. El proveedor es `pwntools-elf`. Su decoder lanza `AnalysisCapabilityUnavailableError` cuando `process.platform` no es `linux` o `process.arch` no es `x64`, antes de buscar Python. El mensaje es una constante en el mismo archivo. El servidor MCP lista la herramienta como no disponible salvo que el host sea Linux x64 y `REA_PWNTOOLS_PYTHON` sea un path absoluto. El exit status sigue la regla del CLI para una operación que no pudo terminar {{cli §Output and exit status}}.

El kit de captura le dio a la herramienta el objeto ELF porque `inspect_binary_layout` está escrito para ELF. En un host Linux x64 con pwntools 4.15.0 devuelve secciones, segmentos, símbolos y reubicaciones. [La sección 2.3](#s-rea-capabilities) muestra cómo cada operación declara su disponibilidad antes de llamarla. [La referencia](#s-ref-errors) lista todos los códigos de error que produjeron las capturas.

## inspect-macho y las herramientas que corre

`inspect-macho` es el lector de macOS, del proveedor `native-macos`, "macOS native inspection utilities". Corre siete comandos del host y registra cada uno como provenance.

```listing
title: la provenance de una corrida de inspect-macho
source: capture/out/04-inspect-macho.json
lang: json
note: Cortado a los nombres de herramienta y tres de los comandos. Cada entrada también registra el SHA-256 del ejecutable, el código de salida y los tamaños de la salida.
---
"provenance": [
  {
    "tool": "lipo",
    "command": [
      "/Library/Developer/CommandLineTools/usr/bin/lipo",
      "-detailed_info",
      "$ARTIFACT"
    ],
    …
  },
  {
    "tool": "otool",
    "command": [
      "/Library/Developer/CommandLineTools/usr/bin/llvm-otool",
      "-h",
      "-l",
      "$ARTIFACT"
    ],
    …
  },
  {
    "tool": "nm",
    …
  },
  {
    "tool": "dyld_info",
    "command": [
      "/Library/Developer/CommandLineTools/usr/bin/dyld_info",
      "-imports",
      "$ARTIFACT"
    ],
    …
  },
  {
    "tool": "dyld_info",
    …
  },
  {
    "tool": "dwarfdump",
    …
  },
  {
    "tool": "vtool",
    …
  }
],
```

La lista de comandos está fija en el proveedor. Corre `lipo -detailed_info` para descubrir los slices. Para cada slice corre `otool -h -l`, `nm -gjU --no-dyldinfo`, `dyld_info -imports`, `dyld_info -exports` y `dwarfdump --uuid`. Corre `vtool -show-build` como extra opcional. La corrida no inicia Java y toma unos segundos. Mantén presente una limitation del registro cuando falte un nombre que esperas: "Imports and exports combine dyld_info and nm; stripped or toolchain-hidden symbols may be absent."

```figure
id: fig-3-2
kind: comparison
title: dos comandos de layout en el Mac de la captura
claim: El mismo host rechaza un lector de layout por plataforma y responde al otro con 17 load commands, porque cada lector nombra sus propios prerequisitos.
caption: De izquierda a derecha en cada columna. Las flechas sólidas son llamadas, la flecha rose discontinua es la falla, y la flecha ink discontinua es una respuesta. De capture/out/04-inspect-binary-layout.json y 04-inspect-macho.json.
```

## El load image

```listing
title: hechos de la cabecera y el punto de entrada
source: capture/out/04-inspect-macho.json
lang: json
note: Cortado de normalized_result hasta la cabecera, el punto de entrada y los metadatos del build. Los nombres de plataforma y de códigos de herramienta vienen de loader.h.
---
"format": "mach-o",
"selected_architecture": {
  "name": "arm64",
  "container_file_offset": 0
},
"endian": "little",
"word_size": 64,
"file_type": "2",
"flags": [
  "0x00200085"
],
"uuid": "59A1CCA5-97D1-3661-99DA-666BC2BB38D7",
"entrypoints": {
  "items": [
    {
      "file_offset": 1488
    }
  ],
  …
},
…
"build_metadata": {
  "items": [
    {
      "platform": "MACOS",
      "minimum_os": "26.0",
      "sdk": "26.2",
      …
```

**Load command:** un registro en la lista que sigue a la cabecera Mach-O, con un tipo `cmd` y un `cmdsize`. Apple no publica una especificación en prosa, así que el header `loader.h` en el fuente de XNU es la referencia. `file_type` 2 es `MH_EXECUTE`. Los flags `0x00200085` son `MH_NOUNDEFS` 0x1, `MH_DYLDLINK` 0x4, `MH_TWOLEVEL` 0x80 y `MH_PIE` 0x200000 sumados. El punto de entrada viene de `LC_MAIN`, cuyo `entryoff` es 1488, o 0x5d0. Súmalo a la dirección `__TEXT` de abajo y obtienes `0x1000005d0`, el export `_main`.

Los cuatro comandos `LC_SEGMENT_64` son el load image. Cada `segment_command_64` nombra un `vmaddr`, un `vmsize`, un `fileoff`, un `filesize`, dos campos de protección, y `nsects`. Sus registros `section_64` siguen dentro del mismo comando.

| Segmento | `vmaddr` | `vmsize` | `fileoff` | `filesize` | `initprot` | `nsects` |
|---|---|---|---|---|---|---|
| `__PAGEZERO` | `0x0` | 4294967296 | 0 | 0 | 0 | 0 |
| `__TEXT` | `0x100000000` | 16384 | 0 | 16384 | 5, lectura y ejecución | 5 |
| `__DATA_CONST` | `0x100004000` | 16384 | 16384 | 16384 | 3, lectura y escritura | 2 |
| `__LINKEDIT` | `0x100008000` | 16384 | 32768 | 1104 | 1, lectura | 0 |

```listing
title: el segmento __TEXT y sus cinco secciones
source: capture/out/04-inspect-macho.json
lang: json
note: Cortado de la colección de segmentos. Permisos, alineación y flags están cortados de cada sección.
---
{
  "name": "__TEXT",
  "vm_address": "0x100000000",
  "vm_size": 16384,
  "file_offset": 0,
  "file_size": 16384,
  …
  "sections": {
    "items": [
      {
        "segment": "__TEXT",
        "name": "__text",
        "address": "0x100000500",
        "size": 576,
        "file_offset": 1280,
        …
      },
      {
        "segment": "__TEXT",
        "name": "__stubs",
        "address": "0x100000740",
        "size": 48,
        "file_offset": 1856,
        …
      },
      {
        "segment": "__TEXT",
        "name": "__cstring",
        "address": "0x100000770",
        "size": 95,
        "file_offset": 1904,
        …
      },
      {
        "segment": "__TEXT",
        "name": "__const",
        "address": "0x1000007d0",
        "size": 64,
        "file_offset": 2000,
        …
      },
      {
        "segment": "__TEXT",
        "name": "__unwind_info",
        "address": "0x100000810",
        "size": 96,
        "file_offset": 2064,
        …
      }
    ],
```

`__PAGEZERO` reserva los primeros 4 GiB del espacio de direcciones sin bytes de archivo, así que un puntero null nunca alcanza memoria mapeada. `__TEXT` empieza en `0x100000000` y mapea los primeros 16384 bytes del archivo. Su sección de código `__text` guarda 576 bytes en `0x100000500`, y [la Parte 4](#s-list-procedures-and-function-bodies) explica cada uno de ellos. `__cstring` guarda los format strings y las cinco etiquetas. `__const` guarda las dos tablas de búsqueda que lee [la sección de la jump table](#s-xrefs-and-the-jump-table).

El segmento `__LINKEDIT` no tiene secciones. Otros load commands apuntan dentro de él por offset de archivo.

| Comando | Offset en el archivo | Tamaño |
|---|---|---|
| `LC_DYLD_CHAINED_FIXUPS` | 32768 | 176 |
| `LC_DYLD_EXPORTS_TRIE` | 32944 | 104 |
| `LC_FUNCTION_STARTS` | 33048 | 8 |
| `LC_SYMTAB`, 13 símbolos | `symoff` 33056, `stroff` 33304 | `strsize` 152 |
| `LC_CODE_SIGNATURE` | 33456 | 416 |

El último comando termina en 33872, el tamaño del archivo. En ELF el loader lee una tabla de cabeceras de programa, y el linker lee una tabla de cabeceras de sección. Ambas tablas las apunta la cabecera ELF. En Mach-O hay una sola lista, y `LC_SEGMENT_64` lleva sus secciones dentro del comando. [La lección 32](phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch) construye un lector para ambos formatos desde las especificaciones y alinea cada load command con su idea de ELF.

```figure
id: fig-3-3
kind: layers
title: el load image de ledger-arm64-O1
claim: Cuatro segmentos mapean 33872 bytes de archivo en tres rangos de direcciones, y todo otro load command apunta dentro del último por offset de archivo.
caption: Lee desde la dirección más abajo arriba. La columna izquierda es la dirección, y la derecha es el offset de archivo. La caja discontinua no tiene bytes de archivo. De capture/out/04-inspect-macho.json.
```

## Imports y exports

```listing
title: las funciones exportadas
source: capture/out/04-inspect-macho.json
lang: json
note: Cortado de la colección de exports. La entrada __mh_execute_header y los campos weak y reexport están cortados.
---
"exports": {
  "items": [
    …
    {
      "name": "_grade",
      "address": "0x100000518",
      …
    },
    {
      "name": "_grade_label",
      "address": "0x100000588",
      …
    },
    {
      "name": "_main",
      "address": "0x1000005d0",
      …
    },
    {
      "name": "_percent_change",
      "address": "0x100000500",
      …
    },
    {
      "name": "_total",
      "address": "0x100000554",
      …
    }
  ],
  "total": null,
  "exhaustive": false,
  "limitations": [
    "Merged nm/dyld_info results may be incomplete for stripped binaries."
  ]
},
```

Seis exports: las cinco funciones y `__mh_execute_header` en `0x100000000`. Seis imports desde `libSystem`: `___stack_chk_fail`, `___stack_chk_guard`, `___stderrp`, `_atoi`, `_fwrite` y `_printf`.

Una dependencia: `/usr/lib/libSystem.B.dylib`. rea lista solo los load commands de dylib como dependencias. El linker dinámico `/usr/lib/dyld` se queda en la fila `LC_LOAD_DYLINKER` de los load commands.

Tanto la colección de imports como la de exports dicen `exhaustive: false`, porque cada una combina el texto de dos herramientas. El registro no promete que la lista esté completa, y tú tampoco deberías prometerlo. [La sección 4.2](#s-list-procedures-and-function-bodies) muestra los mismos nombres como los ve Ghidra, y [la siguiente sección](#s-address-to-file-offset) convierte `0x100000518` en un offset de archivo.

```takeaways
- Espera `capability_unavailable` de `inspect-binary-layout` en cualquier host que no sea Linux x64.
- Lee `code`, `category` y `details.provider_id` antes de reintentar nada.
- En macOS corre `inspect-macho` y lee primero las cuatro filas de `LC_SEGMENT_64`.
- Comprueba `exhaustive` en cada colección antes de decir que un símbolo está ausente.
```

Sources: capture/out/00-commands.txt, capture/out/04-inspect-binary-layout.json, capture/out/04-inspect-macho.json; rea 6.7.0 at 27dc42d: src/contracts/errorSchemas.ts, src/native/pwntools/PwntoolsDecoder.ts, src/server/createServer.ts, src/native/NativeMachoInspection.ts, src/native/parsers/otool.ts; rea docs/cli.md