# Secciones, segmentos, permisos y entropía

Etapa 2 de 6. Esta etapa usa la tabla de cabeceras de sección de la lección [32](../../../../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md) y las tablas de segmentos y secciones de los tres formatos de la lección [40](../../../../../phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/docs/en.md).

## Qué vas a construir

Escribes cinco funciones en el módulo `layout`:

- `shannon_entropy(data)` devuelve bits por byte, redondeados a 4 decimales.
- `sections(data)` lista cada sección con una cadena de permisos y la entropía de sus bytes.
- `segments(data)` lista las cabeceras de programa ELF y los segmentos Mach-O.
- `section_at_offset(section_list, offset)` y `section_at_address(section_list, address)` encuentran el dueño de un desplazamiento de archivo o de una dirección virtual. Las usan las etapas 4, 5 y 6.

## Por qué importa

Las secciones dicen qué hizo el editor de enlaces. Los segmentos dicen qué mapea el cargador y con qué permisos. Una sección escribible y ejecutable, o una sección de datos con entropía cercana a 8, es un hecho que quien revisa debe ver antes de una versión. La entropía mide cuán parejos se reparten los valores de byte. El máximo es 8 bits por byte, cuando los 256 valores aparecen con igual frecuencia, y el relleno de ceros es 0. En los datos de ejemplo, las secciones de código miden de 5,5 a 5,9 y las de cadenas de 4,0 a 4,7. El relleno entre segmentos mide 0,0. Los datos comprimidos o cifrados se acercan a 8.

Cada formato guarda los permisos en un sitio distinto:

| Formato | Dónde | Bits |
|---|---|---|
| Sección ELF | `sh_flags` | `SHF_WRITE 0x1`, `SHF_ALLOC 0x2`, `SHF_EXECINSTR 0x4` |
| Segmento ELF | `p_flags` | `PF_X 0x1`, `PF_W 0x2`, `PF_R 0x4` |
| Sección COFF y PE | `Characteristics` | `MEM_EXECUTE 0x20000000`, `MEM_READ 0x40000000`, `MEM_WRITE 0x80000000` |
| Segmento Mach-O | `initprot`, `maxprot` | `VM_PROT_READ 1`, `VM_PROT_WRITE 2`, `VM_PROT_EXECUTE 4` |

Una sección ELF sin `SHF_ALLOC` no se carga, así que su cadena es `"---"`. Una sección Mach-O no tiene bits de permisos propios. Toma `initprot` del segmento con el mismo nombre. En un objeto Mach-O el único segmento tiene nombre vacío, así que usa los atributos de instrucción (`0x80000400`) para `"r-x"` y la tabla `MACHO_SEGMENT_PERMS` para el resto.

## Resuelve un caso concreto

El objeto ELF del programa tally tiene 13 cabeceras de sección de 64 bytes en `e_shoff` 1320. La entrada 2 es `.text`. Su `sh_flags` es `0x6`, así que `SHF_ALLOC` y `SHF_EXECINSTR` están activos y `SHF_WRITE` está apagado: `"r-x"`. Su `sh_offset` es 64 y `sh_size` es `0x13c` (316). La entrada 5 es `.bss` con tipo `SHT_NOBITS` (8). Su tamaño es 4, pero no guarda bytes en el archivo. Por eso `file_size` es 0 y su entropía es 0,0.

Ahora calcula la entropía para la cadena de 15 bytes `tally report v3`. Cuenta cada valor de byte:

| Byte | Recuento | p | p log2(1/p) |
|---|---|---|---|
| `t`, `l`, `r`, espacio | 2 cada uno | 2/15 | 0,3876 cada uno |
| `a`, `y`, `e`, `p`, `o`, `v`, `3` | 1 cada uno | 1/15 | 0,2605 cada uno |

La suma es 4 × 0,3876 + 7 × 0,2605 = 3,3736 bits por byte. Los bytes `aabb` dan exactamente 1,0, y los 256 valores de 0 a 255 una vez cada uno dan exactamente 8,0.

En el ejecutable arm64, `__TEXT,__text` tiene 768 bytes con entropía 5,8595, `__TEXT,__cstring` tiene 4,6413 y `__DATA,__common` es zerofill con `file_size` 0. El segmento `__PAGEZERO` mapea 4 GiB sin bytes de archivo y con permiso `"---"`.

```figure
pj-binary-inspector-2
```

Mueve los controles deslizantes para fijar cuántos valores de byte distintos tiene una región y con qué frecuencia aparece el más común. El laboratorio calcula la entropía y la cadena de permisos a partir de los bits de bandera que seleccionas.

## Implementa el contrato

`shannon_entropy(data: bytes) -> float`: devuelve 0,0 para una entrada vacía. En otro caso, H = suma sobre los valores de byte de p × log2(1/p), con p = count / length, redondeado con `round(value, 4)`.

`sections(data: bytes) -> list[dict]`, un diccionario por sección con exactamente estas claves:

| Clave | ELF | Objeto COFF | Imagen PE | Mach-O |
|---|---|---|---|---|
| `index` | índice de cabecera (salta el índice 0) | base 1 | base 1 | base 1 en todos los segmentos |
| `name` | de `.shstrtab` | nombre de 8 bytes, o `/n` hacia la tabla de cadenas | igual | `sectname` |
| `segment` | `None` | `None` | `None` | `segname` |
| `type` | nombre de `ELF_SECTION_TYPES` | `"code"`, `"initialized"`, `"uninitialized"`, `"other"` | igual | nombre de `MACHO_SECTION_TYPES` |
| `addr` | `sh_addr` | 0 | `ImageBase + VirtualAddress` | `addr` |
| `offset` | `sh_offset` | `PointerToRawData`, o 0 sin bytes de archivo | igual | `offset`, o 0 para zerofill |
| `size` | `sh_size` | `SizeOfRawData` | `VirtualSize` | `size` |
| `file_size` | 0 para `NOBITS`, si no `sh_size` | 0 para datos sin inicializar | `min(SizeOfRawData, VirtualSize)` | 0 para tipos zerofill |
| `perms` | de `sh_flags` | de `Characteristics` | igual | del segmento |
| `code` | `SHF_EXECINSTR` | `CNT_CODE 0x20` o `MEM_EXECUTE` | igual | atributos de instrucción |
| `entropy` | de `data[offset:offset + file_size]` | igual | igual | igual |

Lanza `FormatError` cuando los bytes de archivo de una sección se pasan del final del archivo. También lanza cuando un `LC_SEGMENT_64` de Mach-O es demasiado pequeño para sus `nsects` entradas de 80 bytes.

`segments(data: bytes) -> list[dict]` devuelve `{"name", "addr", "size", "offset", "file_size", "perms", "max_perms", "entropy"}`. Los nombres ELF vienen de `ELF_SEGMENT_TYPES` y `max_perms` es `None`. Mach-O usa `segname`, `vmsize`, `initprot` y `maxprot`. El ELF reubicable, los objetos COFF y las imágenes PE devuelven `[]`, porque una imagen PE mapea cada sección directamente.

`section_at_offset(section_list, offset)` devuelve la sección con el `file_size` más pequeño cuyo rango de archivo contiene el desplazamiento, o `None`. `section_at_address(section_list, address)` devuelve la primera sección cuyo `[addr, addr + size)` contiene la dirección, o `None`.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py binary-inspector --stage 2 --path learning-artifacts/binary-inspector --strict
```

Las pruebas comparan nombres, tamaños y desplazamientos con la salida de `llvm-objdump -h` y `otool -l` para los mismos archivos, y comprueban los valores de entropía de arriba.

## Investiga en qué condiciones falla

- Fija el `sh_offset` de `.text` cerca del final del archivo. `sections` debe lanzar antes de calcular la entropía sobre una porción corta.
- Sube `nsects` del comando Mach-O `__PAGEZERO` a 40. El comando mide 72 bytes, así que las entradas de sección se solaparían con el comando siguiente.
- Compara `.bss` con `__common`. Una herramienta que lee `size` bytes para una sección de relleno de ceros informa la entropía de bytes que pertenecen a otra región.
- Mira `__DATA_CONST`. Su `initprot` es `"rw-"` en el archivo. La bandera `SG_READ_ONLY` le indica a dyld que la vuelva de solo lectura después de aplicar los fixups de la etapa 4.

## Posibles ampliaciones

- Marca toda región que sea a la vez escribible y ejecutable.
- Añade un perfil de entropía de ventana deslizante de 256 bytes para la sección de código.
- Lee la cabecera de programa `GNU_RELRO` del ELF e informa qué secciones cubre.

## Referencias

- [System V gABI, secciones](https://www.sco.com/developers/gabi/latest/ch4.sheader.html) y [cabecera de programa](https://www.sco.com/developers/gabi/latest/ch5.pheader.html)
- [Microsoft PE Format, section flags](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format#section-flags)
- [Apple mach-o/loader.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h)
- [Shannon, "A Mathematical Theory of Communication", 1948](https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf)
