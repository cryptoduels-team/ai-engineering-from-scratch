# Detecta el formato y analiza la cabecera

Etapa 1 de 6. Lee primero el [README del proyecto](../../../README.md). Esta etapa aplica el lector de cabeceras ELF de la lección [32](../../../../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md). Añade COFF, PE32+ y Mach-O con las tablas de la lección [40](../../../../../phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/docs/en.md).

## Qué vas a construir

Escribes tres funciones en el módulo `formats`:

- `detect_format(data)` lee los primeros bytes y devuelve `"elf64"`, `"coff"`, `"pe"` o `"macho64"`.
- `parse_header(data)` devuelve una sola forma de diccionario para los cuatro formatos.
- `load_commands(data)` devuelve los comandos de carga Mach-O en el orden del archivo.

Todas las etapas posteriores llaman primero a `parse_header`. Si la cabecera está mal, también lo estarán cada sección, símbolo y fixup que venga después.

## Por qué importa

Una extensión de archivo no identifica a un binario. Un archivo `.o` de clang puede ser ELF o Mach-O. Un archivo `.obj` es un objeto COFF y no tiene número mágico alguno. El inspector debe decidir a partir de los bytes y debe rechazar un archivo que no pueda leer correctamente. Una herramienta que adivina y continúa imprime tablas que parecen correctas y no lo son.

Los cuatro formatos de este proyecto son little-endian. El ayudante provisto `unpack(fmt, data, offset)` lee un registro con `struct.unpack_from` y lanza `FormatError` cuando el registro se pasa del final del archivo. Úsalo en cada lectura, para que un archivo truncado siempre falle con un mensaje que nombre el desplazamiento.

## Resuelve un caso concreto

Los primeros 32 bytes de la compilación arm64 sin símbolos son:

```text
cf fa ed fe 0c 00 00 01 00 00 00 00 02 00 00 00
12 00 00 00 a8 05 00 00 85 00 20 00 00 00 00 00
```

Léelos como ocho campos little-endian de 32 bits (`<IiiIIIII`):

| Cabecera | Bytes | Valor | Significado |
|---|---|---|---|
| magic | `cf fa ed fe` | `0xfeedfacf` | Mach-O 64, little-endian |
| cputype | `0c 00 00 01` | `0x0100000c` | arm64 (`CPU_TYPE_ARM` con la bandera de 64 bits) |
| filetype | `02 00 00 00` | 2 | `MH_EXECUTE`, así que el tipo es `"executable"` |
| ncmds | `12 00 00 00` | 18 | 18 comandos de carga lo siguen |
| sizeofcmds | `a8 05 00 00` | 1448 | ocupan los bytes 32 a 1480 |
| flags | `85 00 20 00` | `0x00200085` | `MH_NOUNDEFS`, `MH_DYLDLINK`, `MH_TWOLEVEL`, `MH_PIE` |

Los comandos de carga empiezan en el desplazamiento 32. Cada uno comienza con `cmd` y `cmdsize`. El primero es `LC_SEGMENT_64` (`0x19`). El siguiente empieza en 32 más su `cmdsize`. Uno de los 18 es `LC_MAIN` (`0x80000028`), cuyo `entryoff` es `0x5e8`. El segmento `__TEXT` empieza en la dirección virtual `0x100000000`, así que el punto de entrada es `0x1000005e8`. Esa es la dirección de `_main` en la compilación sin despojar.

Los otros formatos siguen el mismo patrón:

- ELF: `7f 45 4c 46`, luego `EI_CLASS` 2 (64 bits) y `EI_DATA` 1 (little-endian). `e_type` 1 es reubicable. `e_machine` 62 (`0x3e`) es x86-64. El objeto tally tiene `e_shnum` 13 y `e_shstrndx` 1.
- Objeto COFF: sin número mágico. Los bytes `64 86` son la máquina `0x8664`; después `0a 00` son 10 secciones. `SizeOfOptionalHeader` es 0, que es lo que lo convierte en objeto.
- Imagen PE: `MZ` en el desplazamiento 0, `e_lfanew` en `0x3c` es `0x40` y `PE\0\0` está en `0x40`. La cabecera opcional empieza en `0x58` con el número mágico `0x20b` (PE32+). `AddressOfEntryPoint` `0x1000` más `ImageBase` `0x140000000` da la entrada `0x140001000`.

```figure
pj-binary-inspector-1
```

Elige un formato en el laboratorio y cambia los campos. El laboratorio calcula la misma decisión que toma `detect_format` y muestra qué comprobación falla primero.

## Implementa el contrato

`detect_format(data: bytes) -> str`

- Menos de 4 bytes: lanza `FormatError`.
- `\x7fELF`: exige `EI_CLASS` 2 y `EI_DATA` 1; si no, lanza `FormatError` que diga "ELF64" o "little-endian". Devuelve `"elf64"`.
- `MZ`: lee `e_lfanew` en `0x3c` y exige `PE\0\0` ahí. Devuelve `"pe"`.
- `0xfeedfacf` leído como palabra little-endian: devuelve `"macho64"`. Lanza para `0xfeedface` ("32-bit") y para `ca fe ba be` ("universal").
- Si no, y los primeros 20 bytes se analizan como cabecera de archivo COFF con una máquina en `COFF_MACHINES`, `SizeOfOptionalHeader` 0 y de 1 a 96 secciones, devuelve `"coff"`.
- Cualquier otra cosa: lanza `FormatError("unknown format: ...")`.

`parse_header(data: bytes) -> dict` devuelve:

```python
{
    "format": "elf64" | "coff" | "pe" | "macho64",
    "arch": "x86_64" | "arm64" | ...,
    "bits": 64,
    "endian": "little",
    "kind": "relocatable" | "executable" | "shared" | ...,
    "entry": int | None,
    "fields": {...},
}
```

Claves obligatorias de `fields`, que leen las etapas posteriores y las pruebas:

- ELF: `e_type`, `e_machine`, `e_flags`, `e_phoff`, `e_phnum`, `e_shoff`, `e_shnum`, `e_shstrndx`. Lanza cuando una tabla de cabeceras se pasa del final del archivo. También lanza cuando el tamaño de una entrada no es 64 (secciones) o 56 (cabeceras de programa), o cuando `e_shstrndx` no es menor que `e_shnum`. `entry` es `None` para un archivo reubicable.
- COFF y PE: `machine`, `number_of_sections`, `time_date_stamp`, `pointer_to_symbol_table`, `number_of_symbols`, `size_of_optional_header`, `characteristics` y `section_table` (el desplazamiento en el archivo de la primera entrada de sección).
- PE añade `magic`, `entry_rva`, `image_base`, `section_alignment`, `file_alignment`, `size_of_image`, `size_of_headers`, `subsystem`, `dll_characteristics`, `dll_flags` (nombres de `DLL_CHARACTERISTICS`) y `data_directories`, un diccionario de los nombres de `PE_DIRECTORIES` a `{"rva", "size"}` solo para entradas no nulas. Rechaza el número mágico `0x10b` (PE32). `kind` es `"shared"` cuando está activo el bit `0x2000` (DLL) de characteristics.
- Mach-O: `cputype`, `filetype`, `ncmds`, `sizeofcmds`, `flags`, `flag_names` y `load_commands` (la lista de nombres).

`load_commands(data: bytes) -> list[dict]` devuelve un `{"cmd", "name", "offset", "size"}` por comando. Usa `LOAD_COMMANDS` para los nombres y `LC_0x...` para los valores desconocidos. Lanza cuando `sizeofcmds` se pasa del archivo, o cuando un `cmdsize` es menor que 8, no es múltiplo de 8 o se pasa de `sizeofcmds`.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez y después califica:

```bash
python3 scripts/project_test.py binary-inspector --init learning-artifacts/binary-inspector
python3 scripts/project_test.py binary-inspector --stage 1 --path learning-artifacts/binary-inspector --strict
```

Un espacio de trabajo nuevo falla con `not implemented yet: stage 1: implement parse_header`. Las pruebas comprueban los cuatro formatos, los 18 comandos de carga Mach-O en el orden de `otool -l`, los campos PE que imprime `llvm-objdump -p`, cinco variantes rechazadas y el programa reservado.

## Investiga en qué condiciones falla

- Fija el `e_shoff` del ELF a un valor cerca del final del archivo. `parse_header` debe lanzar antes de leer cualquier sección.
- Fija el primer `cmdsize` del archivo Mach-O a 0. Sin la comprobación de tamaño, el bucle lee el mismo comando para siempre.
- Fija `e_lfanew` más allá del final del archivo PE. La comprobación de límites de `unpack` debe nombrar el desplazamiento.
- Pásale un archivo fuente C. La última comprobación de COFF debe rechazarlo, porque el campo machine no coincide.

## Posibles ampliaciones

- Añade ELF32 y PE32 leyendo los diseños de campos de 32 bits. Mantén la misma forma de salida.
- Lee una porción de un Mach-O universal: la cabecera fat lista cada arquitectura con un desplazamiento y un tamaño.
- Decodifica `LC_BUILD_VERSION` en una plataforma y una versión mínima del sistema operativo.

## Referencias

- [System V gABI, ELF header](https://www.sco.com/developers/gabi/latest/ch4.eheader.html)
- [Microsoft PE Format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- [Apple mach-o/loader.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h)
- [Python struct module](https://docs.python.org/3/library/struct.html)
