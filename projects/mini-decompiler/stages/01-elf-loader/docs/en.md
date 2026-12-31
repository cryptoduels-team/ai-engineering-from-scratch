# Lee un archivo objeto ELF reubicable

Etapa 1 de 8. Lee primero los [requisitos previos del proyecto](../../../README.md). Esta etapa aplica [Anatomía de un programa: un lector ELF desde cero](../../../../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md) y la parte de reubicaciones de [Desensamblado y flujo de control](../../../../../phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md).

## Qué vas a construir

Construyes el cargador del que leen todas las etapas posteriores. Acepta los bytes de un objeto reubicable ELF64 little-endian x86-64 (`ET_REL`) y devuelve:

- las cabeceras de sección, cada una con su nombre y sus bytes,
- la tabla de símbolos, con nombre, valor, tamaño, tipo, enlace y nombre de sección,
- cada registro RELA, agrupado por la sección que parchea y ordenado por desplazamiento,
- una función a la vez: sus bytes, las reubicaciones que contiene y el relleno de alineación que le sigue.

También resuelve una reubicación al sitio al que apunta después de enlazar.

## Por qué importa

Un objeto reubicable es la salida de `clang -c`. El editor de enlaces aún no ha corrido, así que cada dirección que refiere a otra sección es un campo de ceros más un registro RELA. La tabla de saltos de `band`, la tabla de búsqueda con `-O1` y cada llamada a otra función solo son visibles a través de esos registros. Si el cargador los descarta, la etapa 3 no encuentra la tabla de saltos, la 7 no puede nombrar la tabla de búsqueda y la 8 compara bytes que el editor de enlaces sobrescribirá.

Un símbolo de función da el inicio y el tamaño. Los bytes entre el final de una función y el inicio de la siguiente son relleno de alineación. La etapa 3 decodifica el relleno con un barrido lineal para mostrar dónde discrepan el barrido y el descenso recursivo, así que el cargador lo informa por separado.

## Resuelve un caso concreto

Compila el dato de ejemplo tú mismo o usa los objetos versionados. Los objetos se compilaron con:

```bash
clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c samples.c -o samples-x86_64-O1.o
```

La cabecera de `samples-x86_64-O1.o` empieza con `7f 45 4c 46 02 01`: el número mágico, `ELFCLASS64` (2) y little-endian (1). En el desplazamiento 16, `e_type` es 1 (`ET_REL`) y `e_machine` es 62 (`EM_X86_64`). La tabla de cabeceras de sección está en `e_shoff`, cada entrada mide 64 bytes y los cinco primeros nombres de sección son la sección nula vacía, `.strtab`, `.text`, `.rela.text` y `.rodata`. `.text` mide 0xb2 bytes.

Los cinco símbolos de función, en orden de dirección, con sus tamaños:

| nombre | valor | tamaño | inicio siguiente | relleno |
|---|---|---|---|---|
| `tenths_and_fifths` | 0x0 | 0x23 | 0x30 | 13 |
| `thirds` | 0x30 | 0x1a | 0x50 | 6 |
| `band` | 0x50 | 0x17 | 0x70 | 9 |
| `fold` | 0x70 | 0x26 | 0xa0 | 10 |
| `record` | 0xa0 | 0x12 | 0xb2 | 0 |

`band` contiene una reubicación. El registro de `.rela.text` tiene `r_offset` 0x5f, tipo 2 (`R_X86_64_PC32`), el símbolo de sección `.rodata` y addend -4. Dentro de la función el desplazamiento es 0x5f - 0x50 = 0xf.

El campo pertenece a `leaq (%rip), %rcx`, que empieza en 0x5c y termina en 0x63. El psABI dice que el editor de enlaces guarda S + A - P en un campo relativo a PC, donde S es el valor del símbolo, A el addend y P la dirección del campo. El procesador suma el campo a la dirección de la instrucción siguiente. Así, el operando alcanza:

```text
S + A - P + end = 0 + (-4) - 0x5f + 0x63 = 0
```

La tabla empieza en `.rodata+0x0`. Sus primeros ocho bytes son `05 00 00 00 08 00 00 00`: los valores 5 y 8 del `switch` de `band`.

Con `-O0`, `.rodata` tiene seis reubicaciones, una por entrada de la tabla de saltos. Cada una es un registro relativo a PC contra `.text` cuyo destino, resuelto con la base de la tabla como final, es 0x78, 0x81, 0x8a, 0x93, 0x9c y 0xa5. Son los seis bloques de caso de `band`.

```figure
pj-mini-decompiler-1
```

Cambia el addend, el desplazamiento del campo y la longitud de la instrucción en el laboratorio. El destino se mueve lo mismo que la distancia del campo al final de la instrucción, por eso `relocation_target` rechaza un registro relativo a PC sin ese final.

## Implementa el contrato

Implementa estas piezas en el módulo `elf`. El esqueleto conserva las dataclasses, las constantes, `_cstring`, `_slice`, `section`, `has_section`, `functions`, `relocation_at` y `symbolize`.

| función | contrato |
|---|---|
| `ElfObject(data: bytes)` | Lanza `ElfError` salvo que los datos tengan el número mágico ELF, `ELFCLASS64`, codificación little-endian, `EM_X86_64`, `ET_REL` y `e_shentsize` 64. Lee cada cabecera de sección; `SHT_NOBITS` no tiene bytes. Nombra las secciones desde `e_shstrndx`. Luego fija `self.symbols` y `self.relocations`. Cualquier tabla fuera del archivo lanza `ElfError`. |
| `ElfObject._read_symbols() -> list[Symbol]` | Cada `Elf64_Sym` de 24 bytes de cada `SHT_SYMTAB`, nombrado mediante la tabla de cadenas en `sh_link`. El tipo es `st_info & 0xf`, el enlace es `st_info >> 4`. |
| `ElfObject._read_relocations() -> dict[str, list[Relocation]]` | Cada `Elf64_Rela` de 24 bytes de cada `SHT_RELA`, con clave del nombre de la sección `sh_info`, ordenado por desplazamiento. Un índice de símbolo fuera de la tabla lanza `ElfError`. |
| `ElfObject.function_extent(name, section=".text") -> (start, end, padding_end)` | Del símbolo de función: `start` es el valor, `end` es `start + size`, `padding_end` es el inicio de la función siguiente o el tamaño de la sección. Los nombres desconocidos lanzan `ElfError`. |
| `ElfObject.function(name, section=".text") -> FunctionBytes` | Los bytes en `[start, end)` y las reubicaciones dentro de ese rango, con desplazamientos relativos a `start`. |
| `relocation_target(relocation, field_end=None) -> Target` | Absoluta: `S + A`. Relativa a PC (`R_X86_64_PC32`, `R_X86_64_PLT32`): `S + A + (field_end - P)`. Un registro relativo a PC sin `field_end` lanza `ValueError`. Un símbolo de sección tiene S = 0. |

La CLI viene provista. Tras esta etapa el cargador funciona, y el comando `disasm` empieza a funcionar tras la etapa 2.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa un espacio de trabajo una vez:

```bash
python3 scripts/project_test.py mini-decompiler --init learning-artifacts/mini-decompiler
python3 scripts/project_test.py mini-decompiler --stage 1 --path learning-artifacts/mini-decompiler --strict
```

Un espacio de trabajo nuevo falla con `not implemented yet: Stage 1: implement ElfObject.__init__`. Las pruebas comprueban el orden de secciones, la tabla de símbolos de arriba, la reubicación de `band`, los destinos de la tabla de saltos con `-O0`, el objeto reservado y estos casos de fallo.

## Casos de fallo

- Unos bytes que empiezan con `MZ`, o solo los cuatro bytes mágicos, lanzan `ElfError`.
- Una clase de 32 bits, datos big-endian, otra máquina o un ejecutable (`ET_EXEC`) lanzan `ElfError` con el campo que falló.
- Un archivo cortado a 200 bytes, o un `e_shoff` más allá del final, lanza `ElfError` en lugar de leer basura.
- Un registro RELA que nombra el símbolo 0xffff, más allá del final de la tabla de símbolos, lanza `ElfError`.
- `relocation_at(".text", 0x60)` devuelve `None`, porque 0x60 está dentro del campo pero no es su inicio.

## Posibles ampliaciones

- Lee entradas de `.symtab` con `SHN_COMMON` y `SHN_ABS` e infórmalas como secciones desconocidas.
- Acepta `R_X86_64_GOTPCREL` y registra que el destino es una ranura GOT, que solo existe tras enlazar.
- Lee un objeto compartido `ET_DYN` a través de sus cabeceras de programa y su tabla de símbolos dinámica.
