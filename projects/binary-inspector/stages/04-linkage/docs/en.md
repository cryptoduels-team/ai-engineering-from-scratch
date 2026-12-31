# Importaciones, exportaciones, reubicaciones y correcciones encadenadas

Etapa 4 de 6. Esta etapa implementa las tablas de enlace de la lección [40](../../../../../phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/docs/en.md): registros de reubicación, directorios de importación y exportación de PE, fixups encadenados de Mach-O y el trie de exportaciones. Los campos de reubicación vienen de la lección [32](../../../../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md).

## Qué vas a construir

Escribes cinco funciones en el módulo `linkage`:

- `uleb128(data, offset)` decodifica un valor LEB128 sin signo.
- `relocations(data)` lista los registros de reubicación de ELF, COFF y Mach-O y las reubicaciones base de PE.
- `imports(data)` lista lo que el archivo necesita de otros sitios y las ranuras que reciben cada dirección.
- `exports(data)` lista lo que el archivo ofrece a otros.
- `chained_fixups(data)` decodes every fixup word of a linked Mach-O file.

## Por qué importa

Los bytes de una llamada o un puntero en un archivo objeto suelen ser cero. El registro de reubicación dice qué escribe ahí el editor de enlaces. En una imagen enlazada, el cargador rellena las ranuras de importación antes de que el programa se ejecute. En macOS actual, la información de fixups vive dentro de las propias ranuras de puntero, como palabras de 64 bits encadenadas. Un desensamblador que lee una de esas ranuras sin decodificarla informa un puntero a una dirección que no existe. La lección 40 abre precisamente con ese error.

Los diseños de registro:

| Formato | Registro | Campos |
|---|---|---|
| ELF `Elf64_Rela` | `<QQq`, 24 bytes | desplazamiento, `r_info` (índice de símbolo en los 32 bits altos, tipo en los 32 bits bajos), addend |
| Reubicación COFF | `<IIH`, 10 bytes | desplazamiento, índice de símbolo crudo, tipo. Sin campo de addend. |
| Mach-O `relocation_info` | `<iI`, 8 bytes | dirección, luego symbolnum:24, pcrel:1, length:2, extern:1, type:4 |
| Bloque de reubicación base de PE | entradas `<II` y luego `<H` | RVA de página, tamaño del bloque, luego tipo (4 bits altos) y desplazamiento de página (12 bits bajos) |

## Resuelve un caso concreto

ELF. El primer registro de `.rela.text` del objeto tally tiene desplazamiento `0x15`, `r_info` `0x0000000a00000002` (índice de símbolo 10, tipo 2) y addend -4. El tipo 2 es `R_X86_64_PC32`. El símbolo 10 es `tally_counter`. `llvm-objdump -r` imprime `0000000000000015 R_X86_64_PC32 tally_counter-0x4`.

PE importaciones. El directorio de importación de la pequeña imagen PE está en RVA `0x2000`, que la sección `.rdata` mapea al desplazamiento de archivo `0x400`. El descriptor de 20 bytes dice: tabla de búsqueda `0x2028`, marca de tiempo 0, forwarder 0, nombre `0x2096`, tabla de direcciones `0x2048`. El RVA del nombre da `kernel32.dll`. La tabla de búsqueda tiene tres entradas de 64 bits y un cero. El bit 63 está apagado en cada una, así que cada una es el RVA de un hint y un nombre: hint 0 `GetStdHandle`, hint 1 `WriteConsoleA`, hint 2 `ExitProcess`. La ranura de la importación *i* es `ImageBase + 0x2048 + 8 * i`: `0x140002048`, `0x140002050`, `0x140002058`.

Fixups encadenados de Mach-O. `LC_DYLD_CHAINED_FIXUPS` apunta a 152 bytes en `__LINKEDIT`. La cabecera son siete campos de 32 bits:

```text
00 00 00 00  20 00 00 00  50 00 00 00  60 00 00 00  04 00 00 00  01 00 00 00  00 00 00 00
version 0    starts 32    imports 80   symbols 96   count 4      format 1     names 0
```

En el desplazamiento 32, `seg_count` es 5, con un desplazamiento de inicio por segmento. Solo el segmento 2 (`__DATA_CONST`) tiene uno, 24. En 32 + 24, `dyld_chained_starts_in_segment` dice: tamaño 24, tamaño de página `0x4000`, formato de puntero 6 (`DYLD_CHAINED_PTR_64_OFFSET`), desplazamiento de segmento `0x4000`, cantidad de páginas 1, inicio de página 0.

La cadena empieza en el desplazamiento de archivo de `__DATA_CONST` (`0x4000`) más la página 0 más 0. Lee cada palabra de 64 bits:

| Desplazamiento | Crudo | Bit 63 | siguiente (bits 51 a 62) | Decodificado |
|---|---|---|---|---|
| `0x4000` | `0x8010000000000000` | 1, bind | 2 (8 bytes) | ordinal 0 |
| `0x4018` | `0x8010000000000003` | 1, bind | 2 | ordinal 3 |
| `0x4020` | `0x001000000000098d` | 0, rebase | 2 | destino `0x98d` + `0x100000000` |
| `0x4038` | `0x000000000000099a` | 0, rebase | 0, fin | destino `0x10000099a` |

La tabla de importaciones en el desplazamiento 80 tiene entradas de 32 bits: ordinal de biblioteca (8 bits), weak (1 bit), desplazamiento de nombre (23 bits). La entrada 3 es `0x5c01`: ordinal 1, no weak, desplazamiento de nombre 46, y en 96 + 46 está `_puts`. El ordinal de biblioteca 1 es el primer `LC_LOAD_DYLIB`, `/usr/lib/libSystem.B.dylib`. Así que la ranura en `0x100004018` recibe la dirección de `_puts`, exactamente como imprime `dyld_info -fixups`.

El trie de exportaciones de la biblioteca empieza `00 01 5f 74 61 6c 6c 79 5f 00 53`: tamaño terminal 0, un hijo, borde `_tally_`, hijo en el desplazamiento `0x53`. Cada nodo terminal guarda banderas ULEB128 y un desplazamiento ULEB128 desde la base de la imagen. `_tally_sum` está en `0x4a8`. Strip elimina los registros `LC_SYMTAB` de la biblioteca pero conserva este trie, porque dyld enlaza a través de él.

```figure
pj-binary-inspector-4
```

Escribe una palabra de fixup de 64 bits en el laboratorio. La divide en sus campos de bits, decide bind o rebase y calcula el siguiente desplazamiento y el destino.

## Implementa el contrato

`uleb128(data: bytes, offset: int) -> tuple[int, int]`: devuelve el valor y el desplazamiento posterior. Lanza `FormatError` cuando los bytes terminan antes de un byte sin el bit 7, o después de 10 bytes.

`relocations(data: bytes) -> list[dict]`, un `{"section", "offset", "type", "symbol", "addend"}` por registro:

- ELF: cada sección `RELA` (24 bytes, addend explícito) y `REL` (16 bytes, addend `None`). `section` es el nombre de `sh_info`, la sección que se parchea. Los símbolos vienen de la tabla en `sh_link`. Los nombres de tipo son `R_X86_64_` o `R_AARCH64_` más el nombre de la tabla suministrada, o el número.
- COFF: registros de cada sección en el orden de la tabla, tipo `IMAGE_REL_AMD64_` más el nombre, addend `None`. El índice de símbolo cuenta los registros auxiliares.
- PE: reubicaciones base del directorio `basereloc`. Salta el tipo 0 (relleno). `offset` es el RVA, `symbol` es `None`, tipo `IMAGE_REL_BASED_DIR64` para el tipo 10.
- Mach-O: registros de cada sección. Un registro `ARM64_RELOC_ADDEND` (tipo 10) lleva un addend con signo de 24 bits para el registro siguiente y no se lista. Cuando `extern` es 0, `symbolnum` es un número de sección que empieza en 1.
- Lanza `FormatError` cuando un registro nombra un símbolo o una sección que no existe.

`imports(data: bytes) -> list[dict]`, un `{"name", "library", "slots", "hint", "ordinal"}` por importación:

- PE: una fila por entrada de la tabla de búsqueda. El bit 63 activo significa importación por ordinal (`name` es `"#n"`). `slots` guarda la dirección absoluta de la ranura IAT.
- Mach-O con fixups encadenados: una fila por importación encadenada, `ordinal` es su índice y `slots` lista las direcciones de los binds que la usan.
- Todo lo demás: símbolos globales indefinidos de la etapa 3, una vez por nombre, `slots` vacío. Las filas de Mach-O toman `library` de `library_ordinal`.

`exports(data: bytes) -> list[dict]`, un `{"name", "address", "ordinal", "forwarder"}` por exportación:

- PE: el directorio de exportación. El nombre *k* mapea a la entrada de dirección `ordinals[k]`, y el ordinal exportado es ese índice más la base de ordinales. Una dirección dentro del directorio de exportación es una cadena de forwarder.
- Mach-O con un `LC_DYLD_EXPORTS_TRIE` no vacío: el trie, ordenado por nombre, dirección = base de `__TEXT` + desplazamiento.
- Todo lo demás: símbolos globales y weak definidos, excluidas las entradas de sección, archivo, `*ABS*` y `*DEBUG*`. Usa solo `.dynsym` cuando el archivo lo tiene.

`chained_fixups(data: bytes) -> dict` devuelve `{"header", "imports", "fixups"}`. Para un archivo sin `LC_DYLD_CHAINED_FIXUPS`, devuelve `{"header": None, "imports": [], "fixups": []}`.

- `header`: `{"version", "imports_count", "imports_format", "pointer_formats"}`.
- `imports`: `{"index", "name", "library", "weak", "addend"}`. Admite los formatos de importación 1, 2 y 3. Los ordinales de biblioteca `0`, `-1` y `-2` son `"self"`, `"main-executable"` y `"flat-lookup"`.
- `fixups`: `{"offset", "address", "section", "raw", "next", "kind"}` más `ordinal`, `name`, `library`, `addend` para un bind, o `target` para un rebase. Admite los formatos de puntero 2 y 6. El formato 6 añade la base de `__TEXT` al destino.
- Lanza `FormatError` para una versión distinta de cero, nombres comprimidos, un formato no admitido y una página con varios inicios. También lanza para un ordinal de bind fuera de la tabla de importaciones y para una cadena que sale de su página.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py binary-inspector --stage 4 --path learning-artifacts/binary-inspector --strict
```

Las pruebas comparan con `llvm-objdump -r`, `llvm-objdump -p` y `dyld_info -fixups -exports`, y le pasan cadenas, tries y registros de reubicación corruptos.

## Investiga en qué condiciones falla

- Fija el campo `next` de la primera palabra de fixup a `0xfff`. La palabra siguiente estaría `0x3ffc` bytes más allá, fuera de la página. Sin la comprobación de página, el lector sigue punteros hacia datos ajenos.
- Fija un ordinal de bind a 50 con solo 4 importaciones. El decodificador debe lanzar. No debe imprimir un nombre de más allá de la tabla.
- Apunta un hijo del trie de vuelta al desplazamiento 0. Un lector sin conjunto de visitados entra en un bucle infinito.
- Mira la reubicación COFF de `bucket_names` en `0x102` y el registro ELF en el mismo sitio. El registro ELF lleva addend -4. El tipo `REL32` de COFF tiene el -4 incorporado.

## Posibles ampliaciones

- Decodifica los opcodes de bind de `LC_DYLD_INFO_ONLY` para archivos enlazados con `-no_fixup_chains`.
- Lee la sección `.dynamic` del ELF y lista las bibliotecas `DT_NEEDED` de un objeto compartido.
- Lee el directorio de importación de carga diferida (delay-load) de PE.

## Referencias

- [System V gABI, relocation](https://www.sco.com/developers/gabi/latest/ch4.reloc.html) y [psABI de AMD64](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Formato PE de Microsoft: reubicaciones COFF, las secciones .idata y .edata, reubicaciones base](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- [Apple dyld, mach-o/fixup-chains.h](https://github.com/apple-oss-distributions/dyld/blob/main/include/mach-o/fixup-chains.h)
- [Apple mach-o/loader.h, exports trie](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h)
- [DWARF 5, section 7.6, LEB128](https://dwarfstd.org/doc/DWARF5.pdf)
