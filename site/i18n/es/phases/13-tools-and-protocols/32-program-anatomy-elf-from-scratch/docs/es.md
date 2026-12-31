# Anatomía de un programa: un lector de ELF desde cero

> Un programa compilado es un conjunto de tablas que se apuntan entre sí. Un lector escrito por ti da una salida que puedes comprobar byte a byte.

**Tipo:** Construir
**Lenguajes:** Python (biblioteca estándar), TypeScript, C (solo como fixture)
**Prerrequisitos:** Fase 0 · 01 (Entorno de desarrollo) con clang instalado, Python 3.10 o posterior, aritmética hexadecimal
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Enunciar la regla de autorización de cada objetivo de esta ruta y los cuatro límites de 17 U.S.C. 1201(f).
- Leer la cabecera ELF, la tabla de cabeceras de sección y ambas tablas de cadenas con `struct.unpack`.
- Decodificar las entradas `.symtab` y los registros `.rela` con los nombres del gABI y del psABI de x86-64.
- Devolver los bytes exactos de una función identificada por nombre y mapear cada offset del archivo a la estructura que lo posee.
- Leer las cabeceras de programa y mapear una dirección virtual a un offset de archivo mediante `PT_LOAD`.
- Leer los comandos de carga de un objeto Mach-O y nombrar la idea de ELF a la que corresponde cada uno.

## Antes de empezar: autorización y la ley

Cada objetivo de las lecciones 32 a 36 es un programa que escribiste y compilaste. El código fuente es `code/fixtures/ledger.c`, cuatro funciones breves en C. Tú posees el código fuente, el comando de compilación y los archivos objeto que produjo. No hay ninguna licencia que leer, ninguna protección que saltar ni ningún tercero cuyo código abras. La ruta nunca cubre protecciones de software, comprobaciones de licencia ni programas que no posees.

La regla existe porque la ley trata el desensamblado como copia. En *Sega Enterprises Ltd. v. Accolade, Inc.*, 977 F.2d 1510 (9th Cir. 1992), el tribunal resolvió que las copias intermedias realizadas durante el desensamblado son copias conforme a la Copyright Act. Después resolvió que «cuando el desensamblado es la única manera de acceder a las ideas y a los elementos funcionales incorporados en un programa de ordenador protegido por derechos de autor, y cuando existe una razón legítima para buscar ese acceso, el desensamblado constituye un uso legítimo (fair use) de la obra protegida, como cuestión de derecho».

El segundo caso es *Sony Computer Entertainment, Inc. v. Connectix Corp.*, 203 F.3d 596 (9th Cir. 2000). Connectix copió la BIOS de PlayStation mientras construía un emulador, y el tribunal resolvió que esas copias eran un fair use. Ambos casos protegieron el estudio. Ninguno protegió el código copiado en el producto final.

Dos leyes fijan los límites. 17 U.S.C. 1201(f) permite a quien «ha obtenido legítimamente el derecho a usar una copia de un programa de ordenador» eludir un control de acceso «con el único propósito de identificar y analizar los elementos del programa necesarios para lograr la interoperabilidad de un programa de ordenador creado de forma independiente con otros programas». Se acumulan cuatro límites: una copia legítima, el propósito de interoperabilidad, elementos que aún no estaban «fácilmente disponibles» y un análisis que por lo demás no infringe. La sección 1201(f) es una excepción solo a la regla antielusión. La cuestión de la copia sigue siendo materia del fair use.

En la Unión Europea, el artículo 5(3) de la Directiva 2009/24/CE cubre el estudio. Una persona con derecho a usar una copia puede «observar, estudiar o probar el funcionamiento del programa a fin de determinar las ideas y los principios subyacentes a cualquier elemento del programa». El derecho se aplica al cargar, mostrar, ejecutar, transmitir o almacenar el programa.

El artículo 6 permite la descompilación sin autorización del titular de los derechos cuando es «imprescindible para obtener la información necesaria para lograr la interoperabilidad de un programa de ordenador creado de forma independiente». Las condiciones coinciden con 1201(f). Los actos los realiza un licenciatario, la información no estaba ya fácilmente disponible y los actos se mantienen dentro de las partes necesarias. El artículo 6(2) prohíbe usar el resultado para cualquier otro fin o para un programa sustancialmente similar en su expresión. El artículo 8 declara nulos y de ningún efecto los términos contractuales contrarios al artículo 6 o al artículo 5(3).

| Fuente | Qué permite | Condiciones |
|---|---|---|
| 17 U.S.C. 1201(f) | Eludir un control de acceso para analizar un programa | Copia legítima, propósito de interoperabilidad, información no fácilmente disponible, sin infracción |
| Directiva 2009/24/CE art. 5(3) | Observar, estudiar y probar un programa en ejecución | Derecho a usar la copia, actos dentro de la carga y la ejecución normales |
| Directiva 2009/24/CE art. 6 | Descompilación | Licenciatario, propósito de interoperabilidad, información no fácilmente disponible, confinado a las partes necesarias |
| *Sega v. Accolade* | Desensamblado como fair use | La única manera de alcanzar las ideas y los elementos funcionales, una razón legítima |
| *Sony v. Connectix* | Copias intermedias durante la ingeniería inversa | Un producto final no infractor |

Estas notas provienen de las leyes y de las sentencias, y no constituyen asesoramiento jurídico. Cuando un objetivo futuro no sea tuyo, obtén una autorización por escrito antes de abrir el archivo y guarda la autorización junto con tu evidencia. La sección 2.1 del manual Reverse Engineering 101 da las citas completas y los casos del TJUE.

## El problema

Compilaste `ledger.c` y ejecutaste `llvm-objdump -t` sobre el objeto. La salida lista `percent_change` con el valor `0000000000000000` y tamaño `0000000000000010`. ¿Qué 16 bytes del archivo de 1768 bytes son esa función? El listado también muestra `R_X86_64_PC32 .rodata+0x10` en el offset `0x36`, y los cuatro bytes en ese punto del archivo son cero. ¿En qué se convertirán, y por qué el adendo es `0x10` cuando la tabla empieza en `0x14`?

rea responde preguntas de layout con `inspect_binary_layout`, y esa herramienta existe solo en Linux x64 con pwntools 4.15.0 detrás de `REA_PWNTOOLS_PYTHON`. En este Mac está ausente. `address_to_file_offset` necesita una sesión de Ghidra y una copia completa de los bytes originales del archivo con un SHA-256 coincidente. `inspect_artifact` enumera lo que contiene un contenedor por ruta y hash de contenido. Nunca abre las tablas dentro de un archivo objeto. Así que escribes el lector tú mismo, en unas 950 líneas de Python con `struct.unpack` y sin ninguna dependencia. Las pruebas comparan cada tabla con el texto de `llvm-objdump` capturado una sola vez en los fixtures.

```figure
elf-byte-map
```

## El archivo son tablas que apuntan a tablas

El gABI de System V, capítulo 4, figura 4-1, dibuja dos vistas de un mismo archivo. La vista de enlazado tiene una cabecera ELF, una tabla opcional de cabeceras de programa, secciones y una tabla de cabeceras de sección obligatoria. La vista de ejecución tiene una cabecera ELF, una tabla de cabeceras de programa obligatoria, segmentos y una tabla opcional de cabeceras de sección. El gABI añade una frase que gobierna todo el lector: «Solo la cabecera ELF tiene una posición fija en el archivo». Todas las demás estructuras se encuentran mediante un offset almacenado en otra estructura.

El gABI también fija los tipos escalares y dice que «ELF no usa campos de bits» (bit-fields). `Elf64_Addr` y `Elf64_Off` son de 8 bytes, `Elf64_Half` es de 2, `Elf64_Word` es de 4 y `Elf64_Xword` es de 8. El psABI de x86-64, sección 4.1.1, exige `ELFCLASS64`, `ELFDATA2LSB`, `e_machine` `EM_X86_64` (62) y `e_flags` 0. Little-endian con anchos fijos significa que `struct.unpack` con un prefijo `<` lee cada registro en una sola llamada.

Los primeros 64 bytes de `ledger-x86_64-O1.o`:

```text
00000000: 7f45 4c46 0201 0100 0000 0000 0000 0000  .ELF............
00000010: 0100 3e00 0100 0000 0000 0000 0000 0000  ..>.............
00000020: 0000 0000 0000 0000 2804 0000 0000 0000  ........(.......
00000030: 0000 0000 4000 0000 0000 4000 0b00 0100  ....@.....@.....
```

Léelos contra la página «ELF Header» del gABI. `e_ident` son los 16 bytes `7f 45 4c 46` (el número mágico), clase 2 (64 bits), datos 1 (little-endian), versión 1, OS ABI 0 (System V) y relleno.

Después, `e_type` `0x0001` es `ET_REL`, un objeto reubicable. `e_machine` `0x003e` es 62, `EM_X86_64`. `e_entry` es cero porque un objeto no tiene punto de entrada. `e_phoff` es cero porque un objeto no tiene cabeceras de programa. `e_shoff` es `0x428`, el offset de archivo de la tabla de cabeceras de sección. La última fila contiene `e_ehsize` `0x40`, `e_phentsize` 0, `e_phnum` 0, `e_shentsize` `0x40`, `e_shnum` `0x0b` (11 cabeceras) y `e_shstrndx` `0x0001`.

El lector convierte esa fila en una llamada:

```python
fields = struct.unpack_from("<HHIQQQIHHHHHH", data, 16)
```

La cadena de formato es la figura del gABI leída de izquierda a derecha: dos halfwords, un word, tres valores de 8 bytes, un word y seis halfwords. El lector rechaza un archivo cuyo número mágico, clase u orden de bytes difiera, y rechaza valores de `e_shentsize` o `e_phentsize` que no sean 64 y 56. Un ancho erróneo dejaría erróneo cada offset posterior, así que la comprobación está al principio.

## Cabeceras de sección y dos tablas de cadenas

Cada cabecera de sección es un `Elf64_Shdr` de 64 bytes (figura 4-8 del gABI): `sh_name`, `sh_type`, `sh_flags`, `sh_addr`, `sh_offset`, `sh_size`, `sh_link`, `sh_info`, `sh_addralign` y `sh_entsize`. La cadena de formato es `<IIQQQQIIQQ`. `sh_name` es un offset dentro de la sección cuyo índice es `e_shstrndx`, y el nombre termina en el primer byte cero. En este objeto `e_shstrndx` es 1, y clang llamó a esa sección `.strtab`, así que una sola tabla sirve tanto para los nombres de sección como para los nombres de símbolo.

El lector imprime las 11 cabeceras del objeto -O1:

```text
Idx Name             Type         Flags   Offset     Size       Addr Link Info Align
  0                  NULL                    0x0      0x0        0x0    0    0     0
  1 .strtab          STRTAB                0x368     0xbe        0x0    0    0     1
  2 .text            PROGBITS     AX        0x40     0x9f        0x0    0    0    16
  3 .rela.text       RELA         I        0x2a8     0x48        0x0   10    2     8
  4 .rodata          PROGBITS     A         0xe0     0x50        0x0    0    0     8
  5 .rela.rodata     RELA         I        0x2f0     0x78        0x0   10    4     8
  6 .rodata.str1.1   PROGBITS     AMS      0x130      0xa        0x0    0    0     1
  7 .comment         PROGBITS     MS       0x13a     0x2f        0x0    0    0     1
  8 .note.GNU-stack  PROGBITS              0x169      0x0        0x0    0    0     1
  9 .llvm_addrsig    LLVM_ADDRSIG E        0x368      0x0        0x0   10    0     1
 10 .symtab          SYMTAB                0x170    0x138        0x0    1    9     8
```

El índice 0 es la cabecera nula reservada. `.text` contiene 159 bytes de código en el offset de archivo `0x40`, justo después de la cabecera, con las banderas `A` (asignado en memoria) y `X` (ejecutable). `.rodata` contiene 80 bytes de datos de solo lectura. `.rodata.str1.1` contiene las cinco cadenas de etiquetas `F\0D\0C\0B\0A\0`, 10 bytes, con las banderas `M` (fusionable) y `S` (cadenas).

`.comment` contiene el sello de 47 bytes del compilador `\0Apple clang version 17.0.0 (clang-1700.6.3.2)\0`. `.llvm_addrsig` tiene el tipo `0x6fff4c03`, dentro del rango específico del SO de `SHT_LOOS` a `SHT_HIOS` que el gABI reserva, y el `ELF.h` de LLVM lo nombra. Su bandera `E` es `SHF_EXCLUDE`, así que un enlazador la descarta.

Las columnas `sh_link` y `sh_info` son los punteros entre tablas. `.rela.text` tiene `sh_info` 2 y `sh_link` 10: parchea la sección 2 y toma sus símbolos de la sección 10. `.symtab` tiene `sh_link` 1, la tabla de cadenas para los nombres de símbolo, y `sh_info` 9, el índice del primer símbolo no local. `sh_addr` es cero en todas las filas porque un objeto todavía no tiene direcciones. El enlazador las asigna.

Dos reglas del gABI permiten al lector dibujar un mapa completo del archivo. Las secciones «son contiguas y no se superponen», y un archivo «puede contener espacio inactivo». El lector ordena cada estructura por offset y rellena los huecos:

```text
     0x0 +64    header   ELF header
    0x40 +159   section  .text
    0xdf +1     gap      inactive space
    0xe0 +80    section  .rodata
   0x130 +10    section  .rodata.str1.1
   0x13a +47    section  .comment
   0x169 +7     gap      inactive space
   0x170 +312   section  .symtab
   0x2a8 +72    section  .rela.text
   0x2f0 +120   section  .rela.rodata
   0x368 +190   section  .strtab
   0x426 +2     gap      inactive space
   0x428 +704   table    section header table
```

Los tres huecos suman 10 bytes, y cada uno es alineación. `.rodata` tiene `sh_addralign` 8, así que empieza en `0xe0` en lugar de `0xdf`. `.symtab` tiene alineación 8, así que siete bytes quedan sin usar tras `.comment`. La propia tabla de cabeceras de sección está alineada a 8.

Las secciones de tipo `SHT_NOBITS` no ocupan ningún byte del archivo, así que el mapa las salta. Nada en este objeto tiene ese tipo. Una `.bss` en un programa enlazado sí lo tiene, y un lector que confía en `sh_size` allí lee más allá del final del archivo.

## Símbolos: enlace, tipo, sección, valor y tamaño

Un `Elf64_Sym` es de 24 bytes (figura 4-18 del gABI): `st_name`, `st_info`, `st_other`, `st_shndx`, `st_value`, `st_size`, con formato `<IBBHQQ`. `st_info` empaqueta dos campos: el enlace (binding) en los cuatro bits altos y el tipo en los cuatro bajos. El gABI nombra los enlaces `STB_LOCAL` 0, `STB_GLOBAL` 1, `STB_WEAK` 2, y los tipos `STT_NOTYPE` 0, `STT_OBJECT` 1, `STT_FUNC` 2, `STT_SECTION` 3, `STT_FILE` 4. Los dos bits bajos de `st_other` contienen la visibilidad, `STV_DEFAULT` 0 aquí en todo el archivo.

```text
Idx            Value   Size Bind   Type    Section          Name
  0              0x0      0 LOCAL  NOTYPE  *UND*
  1              0x0      0 LOCAL  FILE    *ABS*            ledger.c
  2              0x0     20 LOCAL  OBJECT  .rodata          labels.rel
  3              0x0      0 LOCAL  SECTION .rodata          .rodata
  4              0x2      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.1
  5              0x4      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.2
  6              0x6      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.3
  7              0x8      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.4
  8              0x0      0 LOCAL  SECTION .rodata.str1.1   .rodata.str1.1
  9              0x0     16 GLOBAL FUNC    .text            percent_change
 10             0x10     46 GLOBAL FUNC    .text            grade
 11             0x40     31 GLOBAL FUNC    .text            total
 12             0x60     63 GLOBAL FUNC    .text            grade_label
```

El índice 0 es el símbolo indefinido reservado. `st_shndx` nombra la sección que define el símbolo, con tres valores reservados: `SHN_UNDEF` 0, `SHN_ABS` `0xfff1` para el nombre del archivo y `SHN_COMMON` `0xfff2`. Los símbolos de sección tienen un nombre vacío, así que `llvm-objdump` imprime para ellos el propio nombre de la sección, y el lector hace lo mismo. La regla del gABI de que «todos los símbolos con enlace STB_LOCAL preceden a los símbolos débiles y globales» se ve en las primeras nueve filas, y `.symtab` registró 9 en `sh_info` por esa razón.

En un objeto reubicable, `st_value` es un offset dentro de la sección del símbolo, porque `sh_addr` es cero. Por tanto, el offset de archivo de una función es `sh_offset + st_value - sh_addr`, y su longitud es `st_size`:

```python
section = elf.sections[symbol.st_shndx]
file_offset = section.sh_offset + (symbol.st_value - section.sh_addr)
code = elf.data[file_offset : file_offset + symbol.st_size]
```

Para `percent_change` eso da `0x40 + 0`, y los 16 bytes son `85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3`. Los tamaños importan tanto como los inicios. `grade` termina en el offset `0x3e` de `.text`. Los dos bytes `66 90` que siguen son un `nop` que el compilador añadió para que `total` empiece en `0x40`, un límite de 16 bytes. Esos dos bytes no pertenecen a ningún símbolo. La lección 33 usa `st_size` como condición de parada de un desensamblador, y la lección 36 los enmascara antes de comparar una recompilación.

## Reubicaciones: qué significan los bytes cero

Una `Elf64_Rela` es de 24 bytes (figura 4-23 del gABI): `r_offset`, `r_info` y un `r_addend` con signo, formato `<QQq`. El gABI descompone `r_info` con dos macros: `ELF64_R_SYM(i)` es `i >> 32` y `ELF64_R_TYPE(i)` es `i & 0xffffffff`. En un archivo reubicable, `r_offset` es un offset dentro de la sección nombrada por el `sh_info` de la tabla. Los nombres de los tipos y las fórmulas provienen del psABI de x86-64, tabla 4.9. Allí, `S` es el valor del símbolo, `A` el adendo, `P` el lugar que se parchea y `L` la entrada de la PLT. `R_X86_64_64` es `S + A`, `R_X86_64_PC32` es `S + A - P` y `R_X86_64_PLT32` es `L + A - P`.

El objeto -O1 tiene ocho registros:

```text
  .rela.text       0x36 R_X86_64_PC32          .rodata+0x10
  .rela.text       0x84 R_X86_64_PC32          .rodata+0x24
  .rela.text       0x93 R_X86_64_PC32          .rodata-0x4
  .rela.rodata      0x0 R_X86_64_PC32          .rodata.str1.1
  .rela.rodata      0x4 R_X86_64_PC32          .L.str.1+0x4
  .rela.rodata      0x8 R_X86_64_PC32          .L.str.2+0x8
  .rela.rodata      0xc R_X86_64_PC32          .L.str.3+0xc
  .rela.rodata     0x10 R_X86_64_PC32          .L.str.4+0x10
```

Desmonta el primero. El offset `0x36` cae dentro de `grade`, que abarca de `0x10` a `0x3e`. La instrucción en `0x33` es `48 8d 0d 00 00 00 00`, un `lea` de una dirección relativa a RIP, y su desplazamiento de cuatro bytes está en `0x36`. El procesador suma el desplazamiento a la dirección de la siguiente instrucción, `0x3a`.

El compilador quiere que el resultado sea `.rodata + 0x14`, donde comienza una tabla de cinco entradas de valores de 32 bits `1, 2, 3, 4, 4`. Así que el valor almacenado debe ser `(.rodata + 0x14) - 0x3a`. La fórmula `S + A - P` con `P = 0x36` da `.rodata + A - 0x36`. Igualando ambas se obtiene `A = 0x14 - 4 = 0x10`. El adendo lleva el offset de destino menos los cuatro bytes entre el desplazamiento y el final de la instrucción.

Esa tabla es cómo clang compiló el `switch` de `grade` a -O1. El código calcula `score / 10` con una multiplicación por `0x66666667` y dos desplazamientos de bits, resta 6, compara con 4 e indexa la tabla. El objeto ELF -O1 no guarda ningún símbolo para la tabla. La referencia es el símbolo de sección `.rodata` más un adendo, y solo la compilación arm64 del mismo código fuente lo nombra `l_switch.table.grade`. El segundo registro, en `0x84` dentro de `grade_label`, apunta a una segunda tabla de valores de 8 bytes en `.rodata + 0x28`. El tercero, en `0x93`, apunta a `.rodata + 0x0`, el inicio de `labels.rel`.

Los cinco registros `.rela.rodata` rellenan `labels.rel`. Cada entrada está en el offset `4i` y recibe el adendo `4i`, de modo que `S + A - P` se reduce a la dirección de la cadena menos la base de la tabla. `grade_label` lee una entrada con `movslq`, vuelve a sumar la base de la tabla y ya tiene el puntero. El primer registro nombra al símbolo de sección `.rodata.str1.1` con adendo 0 porque la cadena `F` es el primer byte de esa sección. Los demás nombran `.L.str.1` a `.L.str.4`, las etiquetas locales del compilador para `D`, `C`, `B` y `A`.

El mismo código fuente compila a tres tablas distintas en tres niveles de optimización. El lector muestra la diferencia sin un desensamblador:

| Compilación | Dónde vive `labels` | Cómo selecciona `grade` | Cómo llega `grade_label` a `grade` |
|---|---|---|---|
| -O0 | `.data`, cinco punteros de 8 bytes, cinco registros `R_X86_64_64` | Una tabla de salto en `.rodata`: cinco registros `R_X86_64_PC32` que apuntan dentro de `.text` | Una llamada con `R_X86_64_PLT32 grade-0x4` |
| -O1 | `.rodata` como `labels.rel`, cinco entradas relativas de 32 bits | Una tabla de valores en `.rodata+0x14`, un `R_X86_64_PC32` | Integrado, sin llamada |
| -O2 | Igual que a -O1 | Igual que a -O1 | Integrado, `total` crece a 140 bytes |

A -O0, el `switch` es una tabla de salto real cuyas cinco entradas apuntan de vuelta dentro de `.text` en `+0x91`, `+0x8c`, `+0x87`, `+0x82` y `+0x86`. La llamada a `grade` lleva el mismo adendo `-0x4` por la misma razón que el `lea`. A -O1 el optimizador vio que cada caso devuelve una constante y reemplazó los saltos por una tabla de resultados. La lección 33 decodifica ambas formas.

## Cabeceras de programa: la vista del cargador

Un objeto reubicable no tiene cabeceras de programa, así que `e_phnum` es 0. Un ejecutable o un objeto compartido sí las tiene, y el cargador no lee nada más. Un `Elf64_Phdr` es de 56 bytes (figura 5-1 del gABI): `p_type`, `p_flags`, `p_offset`, `p_vaddr`, `p_paddr`, `p_filesz`, `p_memsz`, `p_align`, con formato `<IIQQQQQQ`. El gABI fija tres reglas para las entradas `PT_LOAD`. Aparecen en orden ascendente de `p_vaddr`, y un `p_memsz` mayor que `p_filesz` significa relleno de ceros. `p_vaddr` es congruente con `p_offset` módulo `p_align`.

Cada objetivo de esta ruta es un programa que tú construiste, y ningún enlazador de este Mac produce un ejecutable de Linux a partir de `ledger.o`. Así que el fixture `tiny-x86_64` proviene de `code/fixtures/build_tiny_elf.py`, que escribe 736 bytes con `struct.pack`. El archivo contiene una cabecera ELF, dos cabeceras de programa, un `_start` de 36 bytes, un `.rodata` de 3 bytes, una tabla de símbolos y seis cabeceras de sección. `_start` escribe `ok\n` en el descriptor de archivo 1 y termina con el estado 42. En Linux x86-64 se ejecuta. Aquí es un fixture para la ruta de las cabeceras de programa.

```text
Program headers:
  PT_LOAD          r-x offset=0x0 vaddr=0x400000 filesz=0x2e0 memsz=0x2e0 align=0x1000
  PT_GNU_STACK     rw- offset=0x0 vaddr=0x0 filesz=0x0 memsz=0x0 align=0x10

entry 0x4000b0 is file offset 0xb0 through PT_LOAD
```

La única `PT_LOAD` mapea el archivo completo de 736 bytes en `0x400000`. El lector mapea una dirección a un offset del archivo encontrando el `PT_LOAD` que la contiene y calculando `p_offset + (address - p_vaddr)`. Para el punto de entrada eso es `0 + (0x4000b0 - 0x400000) = 0xb0`, el inicio de `.text`.

Este es el cálculo que hay detrás del `address_to_file_offset` de rea. Para un objetivo de Ghidra, esa herramienta devuelve `{address, file_offset}`. El proveedor de Hopper también devuelve `provider_file_offset` y `image_base_file_offset`. La herramienta necesita una copia original completa del archivo, y el SHA-256 de esa copia debe coincidir con el objetivo. La documentación del `inspect_binary_layout` de rea añade una frase que conviene recordar: «Una dirección enlazada no es una dirección de ejecución». Un ejecutable independiente de la posición se carga en una base que elige el kernel, y el offset del archivo es la única coordenada estable.

Las cabeceras de programa también explican por qué un ejecutable stripped sigue ejecutándose. Un enlazador puede eliminar por completo la tabla de cabeceras de sección, y `e_shoff` pasa a ser cero. Una herramienta que recorre secciones entonces no ve nada. El cargador nunca las miró.

## Las mismas ideas en Mach-O

Apple no publica una especificación en prosa para Mach-O. Las cabeceras del código fuente de XNU son la especificación: `EXTERNAL_HEADERS/mach-o/loader.h`, `nlist.h` y `reloc.h`. El fixture `ledger-arm64-O1.o` es el mismo `ledger.c` compilado con `clang -target arm64-apple-macos -O1 -fno-asynchronous-unwind-tables -c`.

Un `mach_header_64` es de 32 bytes: `magic`, `cputype`, `cpusubtype`, `filetype`, `ncmds`, `sizeofcmds`, `flags`, `reserved`. El número mágico es `0xfeedfacf`, `MH_MAGIC_64`. `cputype` es `0x0100000c`, `CPU_TYPE_ARM64`. `filetype` es 1, `MH_OBJECT`. `ncmds` es 5 y `sizeofcmds` es 616: los comandos de carga ocupan los 616 bytes posteriores a la cabecera, y cada uno empieza con `{cmd, cmdsize}`. La bandera `0x2000` es `MH_SUBSECTIONS_VIA_SYMBOLS`.

```text
Load commands:
  0 LC_SEGMENT_64                cmdsize=472 at 0x20
  1 LC_BUILD_VERSION             cmdsize=24 at 0x1f8
  2 LC_LINKER_OPTIMIZATION_HINT  cmdsize=16 at 0x210
  3 LC_SYMTAB                    cmdsize=24 at 0x220
  4 LC_DYSYMTAB                  cmdsize=80 at 0x238
```

`LC_SEGMENT_64` (0x19) es la respuesta de Mach-O a ambas tablas de ELF. Su `segment_command_64` tiene `segname`, `vmaddr`, `vmsize`, `fileoff`, `filesize`, `maxprot`, `initprot`, `nsects` y `flags`. Después siguen, en el mismo comando, `nsects` registros del tipo `section_64`, de 80 bytes cada uno. El comentario `loader.h` en `MH_OBJECT` dice que las secciones viven «en un segmento sin nombre y sin relleno de segmento». El fixture lo muestra: un segmento con un nombre vacío, `fileoff` 648, `filesize` 456 y cinco secciones.

```text
  Idx Section                    Addr   Size Offset Reloff Nreloc Type
    1 __TEXT,__text               0x0   0xd0    648   1104      6 S_REGULAR
    2 __DATA,__const             0xd0   0x28    856   1152      5 S_REGULAR
    3 __TEXT,__cstring           0xf8    0xa    896      0      0 S_CSTRING_LITERALS
    4 __TEXT,__const            0x108   0x40    912      0      0 S_REGULAR
    5 __LD,__compact_unwind     0x148   0x80    976   1192      4 S_REGULAR
```

Cada sección nombra a su segmento padre en `segname`, así que dos secciones llamadas `__const` son distintas porque una es `__DATA,__const` y la otra `__TEXT,__const`. Las reubicaciones son por sección mediante `reloff` y `nreloc`, donde ELF tiene una sección `.rela.X` separada por cada objetivo.

Cada `relocation_info` es de 8 bytes. Primero viene un `r_address` con signo. Después sigue un campo de 32 bits, empaquetado como `r_symbolnum` (24 bits), `r_pcrel` (1), `r_length` (2), `r_extern` (1) y `r_type` (4). Los seis registros `__text` son tres pares de `ARM64_RELOC_PAGE21` y `ARM64_RELOC_PAGEOFF12`, un par por referencia de tabla. Un `adrp` arm64 más un `add` hacen lo que hace un `lea` de x86-64, así que cada referencia necesita dos registros. Los cinco registros `__DATA,__const` son `ARM64_RELOC_UNSIGNED` con `r_length` 3, así que cada uno parchea un puntero absoluto de 8 bytes.

A -O1, la compilación arm64 mantuvo `labels` como punteros simples, mientras la compilación x86-64 hizo una tabla relativa.

`LC_SYMTAB` (0x2) contiene `symoff` 1240, `nsyms` 17, `stroff` 1512, `strsize` 176, y 1512 más 176 es 1688, el tamaño del archivo. Cada `nlist_64` es de 16 bytes: `n_strx`, `n_type`, `n_sect`, `n_desc`, `n_value`. `n_type` es un campo de bits. `N_TYPE` (máscara `0x0e`) igual a `N_SECT` (`0xe`) significa definido en la sección cuyo ordinal basado en 1 es `n_sect`. `N_EXT` (`0x01`) marca un símbolo externo.

`nlist_64` no tiene campo de tamaño. Para obtener los 24 bytes de `_percent_change`, el lector toma la dirección del siguiente símbolo en la misma sección, `_grade` en `0x18`. Los símbolos de C llevan aquí un `_` inicial, así que la función es `_percent_change`.

`LC_DYSYMTAB` (0xb) registra la misma regla de locales primero que el `sh_info` de ELF: `ilocalsym` 0, `nlocalsym` 13, `iextdefsym` 13, `nextdefsym` 4. `LC_BUILD_VERSION` (0x32) registra `platform` 1 (macOS), `minos` 26.0 y `sdk` 26.2 como enteros `XXXX.YY.ZZ` empaquetados. Ese comando es la razón por la que el fixture arm64 se guarda en el repositorio como bytes. Una compilación en un Mac con otro SDK produce un archivo distinto.

El `compare_formats` del lector coloca los dos archivos lado a lado:

| Idea | ELF, `ledger-x86_64-O1.o` | Mach-O, `ledger-arm64-O1.o` |
|---|---|---|
| Identidad del archivo | `e_ident` `7f 45 4c 46`, clase 64, datos LSB | `magic` `0xfeedfacf` |
| Máquina | `e_machine` 62, `EM_X86_64` | `cputype` `0x100000c`, `CPU_TYPE_ARM64` |
| Tipo de archivo | `e_type` 1, `ET_REL` | `filetype` 1, `MH_OBJECT` |
| Dónde están las tablas | `e_shoff` `0x428`, 11 cabeceras de sección | 5 comandos de carga, 616 bytes tras la cabecera |
| El código | `.text` en `0x40`, tamaño `0x9f`, banderas `AX` | `__TEXT,__text` en 648, tamaño `0xd0`, en el segmento sin nombre |
| Nombres de símbolo | `.symtab` (sección 10), nombres en `.strtab` a través de `sh_link` 1 | `LC_SYMTAB` `symoff` 1240, `nsyms` 17, nombres en `stroff` 1512 |
| Tamaño del símbolo | `st_size`: `percent_change` es de 16 bytes | Sin campo: el siguiente símbolo menos este, 24 bytes |
| Reubicaciones | `.rela.text`, 3 registros, `R_X86_64_PC32` | `__text` `reloff` 1104, 6 registros, `PAGE21` y `PAGEOFF12` |
| Bytes de la función | `percent_change`: 16 bytes en `0x40` | `_percent_change`: 24 bytes en `0x288` |

rea lee Mach-O a través de `inspect_macho`, que ejecuta `otool -h -l`, `nm -gjU`, `dyld_info -imports -exports` y `dwarfdump --uuid` mediante `xcrun`. Tu lector no necesita nada de eso, y lee el mismo `symoff` y `stroff` que imprime `otool -l`. La herramienta `open_binary` de rea detecta ELF, MZ, PE y Mach-O thin o universal a partir de los bytes mágicos. También lee `e_machine` en el offset 18 por sí misma. Eso son los primeros 20 bytes de lo que construiste aquí. Para un archivo sin cabecera, das `format: raw-binary`, la arquitectura y la dirección de entrada. El proveedor de Ghidra rechaza un binario universal y pide un slice thin. Tu lector hace lo mismo cuando ve `0xcafebabe`.

## Constrúyelo

Ejecuta el lector de la biblioteca estándar:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/main.py
npx tsx code/main.ts
```

La demo lee `ledger-x86_64-O1.o` e imprime su cabecera, sus secciones, sus símbolos, sus reubicaciones y su mapa de offsets del archivo. Después imprime las cuatro cadenas de bytes de las funciones, lee `ledger-arm64-O1.o` e imprime la tabla de comparación. Termina con las cabeceras de programa de `tiny-x86_64`. Líneas esperadas:

```text
percent_change: 16 bytes at file offset 0x40: 85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3
grade: 46 bytes at file offset 0x50: 48 63 c7 48 69 c0 67 66 66 66 ...
entry 0x4000b0 is file offset 0xb0 through PT_LOAD
```

Pásale una ruta para leer un único archivo: `python3 code/main.py code/fixtures/ledger-x86_64-O0.o`. El lector elige ELF o Mach-O a partir de los primeros cuatro bytes.

Lee `code/main.py` en este orden:

1. `ElfFile._read_header()` comprueba el número mágico, la clase, el orden de bytes y los tamaños de las entradas, y luego desempaqueta la cabecera.
2. `ElfFile._read_sections()` y `read_cstring()` leen la tabla de cabeceras de sección y resuelven los nombres a través de `e_shstrndx`.
3. `ElfFile._read_symbols()` divide `st_info`, resuelve los nombres a través de `sh_link` y mantiene legibles los índices de sección reservados.
4. `ElfFile._read_relocations()` recorre cada sección `SHT_RELA`, divide `r_info` y nombra los tipos a partir de la tabla 4.9.
5. `ElfFile.function_span()` y `function_bytes()` convierten un símbolo en un rango del archivo y los bytes dentro de él.
6. `ElfFile.file_offset_map()` ordena cada estructura por offset y rellena el espacio inactivo.
7. `ElfFile._read_program_headers()` y `address_to_file_offset()` manejan los ejecutables.
8. `MachOFile` lee la cabecera, los comandos de carga, `LC_SEGMENT_64` con sus secciones, `LC_SYMTAB`, `LC_BUILD_VERSION` y las reubicaciones por sección.
9. `compare_formats()` nombra la misma idea en ambos archivos con los valores leídos de cada uno.

## Úsalo

Importa el lector desde lecciones posteriores con `from main import ElfFile` después de añadir el directorio `code` de esta lección a `sys.path`. La lección 33 le pide `function_bytes` y `relocations_for(".text")`. La lección 35 registra su salida como evidencia observada. La lección 36 le pide los offsets de reubicación que hay que enmascarar antes de una comparación de bytes.

Compila tu propio C en un objeto con el mismo comando `clang -target x86_64-unknown-linux-gnu -c` y ejecuta el lector sobre él. Añade un nombre de reubicación solo cuando la tabla 4.9 del psABI de x86-64 lo liste. Añade un tipo de sección solo cuando el gABI o la cadena de herramientas que lo produce lo documente. Cuando el lector se encuentra con un valor para el que no tiene nombre, imprime el número en hexadecimal en lugar de adivinar.

## Laboratorio interactivo

### Laboratorio A: la cabecera a mano

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/code
python3 -q
```

Ejecuta:

```python
import struct
from main import ElfFile, FIXTURES
data = (FIXTURES / "ledger-x86_64-O1.o").read_bytes()
data[:4], data[4], data[5]
struct.unpack_from("<HHIQQQIHHHHHH", data, 16)
elf = ElfFile(data)
elf.header.e_shoff, elf.header.e_shnum, elf.sections[elf.header.e_shstrndx].name
```

La tupla muestra `e_type` 1, `e_machine` 62 y `e_shoff` 1064, que es `0x428`. La última línea muestra que la sección 1, `.strtab`, contiene los nombres de las secciones.

### Laboratorio B: la tabla de valores detrás del switch

```python
rodata = elf.section_bytes(elf.section(".rodata"))
[int.from_bytes(rodata[i : i + 4], "little") for i in range(0x14, 0x28, 4)]
[int.from_bytes(rodata[i : i + 8], "little") for i in range(0x28, 0x50, 8)]
[r for r in elf.relocations_for(".text") if r.symbol == ".rodata"]
```

Ambas tablas leen `1, 2, 3, 4, 4`. Contrastalas con `ledger.c`: `grade(65)` calcula `65 / 10 - 6 = 0` y lee la entrada 0, que es 1, el valor de `case 6`. `grade(100)` lee la entrada 4, que es 4, el valor compartido por `case 10` y `case 9`.

### Laboratorio C: tres compilaciones de un mismo código fuente

```python
for level in ("O0", "O1", "O2"):
    obj = ElfFile.from_path(FIXTURES / f"ledger-x86_64-{level}.o")
    print(level, [s.name for s in obj.sections if s.name in (".data", ".rodata")])
    print(level, sorted({r.type_name for r in obj.relocations}))
    print(level, {s.name: s.st_size for s in obj.symbols if s.type == "FUNC"})
```

El objeto -O0 tiene una sección `.data` y tres tipos de reubicación. Los objetos -O1 y -O2 no tienen `.data` y tienen un solo tipo. `total` es de 66 bytes a -O0, 31 a -O1 y 140 a -O2.

### Laboratorio D: la misma función en Mach-O

```python
from main import MachOFile
macho = MachOFile.from_path(FIXTURES / "ledger-arm64-O1.o")
[(c.name, c.cmdsize) for c in macho.load_commands]
macho.function_span("_percent_change")
macho.function_bytes("_percent_change")[:4].hex()
```

El intervalo es de 24 bytes en el offset de archivo 648. Los primeros cuatro bytes son `a0000034`, la forma little-endian de la instrucción `0x340000a0`, que `llvm-objdump -d` imprime como `cbz w0, 0x14`. Esa es la guarda de `before == 0`, la misma comprobación que la compilación x86-64 codifica como `85 ff 74 09`.

## Laboratorio de práctica

Extiende el lector a un programa enlazado. En una máquina Linux x86-64, construye `clang -O1 -shared -fPIC code/fixtures/ledger.c -o libledger.so` y `clang -O1 code/fixtures/ledger.c -o ledger_main` con un `main` que añadas, y luego ejecuta el lector sobre ambos.

Requisitos:

- Leer `.dynsym` con el mismo diseño de `Elf64_Sym`, ya que `SHT_DYNSYM` es 11 y el registro no cambia.
- Leer `.dynamic` como registros `Elf64_Dyn` de `d_tag` y `d_val`, y nombrar `DT_NEEDED`, `DT_STRTAB`, `DT_SYMTAB`, `DT_RELA` y `DT_JMPREL` a partir de la página «Dynamic Section» del gABI.
- Listar los símbolos indefinidos con `st_shndx` `SHN_UNDEF` como las importaciones, y los registros `R_X86_64_JUMP_SLOT` en `.rela.plt` como los puntos de llamada que los alcanzan.
- Mapear cada segmento `PT_LOAD` a las secciones que contiene, usando la regla del gABI de que «un segmento de archivo objeto contiene una o más secciones».
- Probar con `address_to_file_offset` que los bytes de cada función definida en el objeto compartido son los bytes que devuelve `function_bytes`.
- Capturar el texto de `llvm-objdump -h -t -r -p` y `llvm-objdump -T` para ambos archivos en `code/fixtures/` y comparar el lector contra ellos en las pruebas.

El éxito significa que la lista de importaciones, el mapa de segmentos y cada rango de función coinciden con la salida capturada de la herramienta, sin ejecutar la herramienta durante las pruebas.

## Laboratorio evaluado

Cinco preguntas sobre los fixtures de esta lección. Encuentra cada respuesta con el código que construiste y luego escríbela en `code/lab_answers.json`. Escribe los números como números o como cadenas hexadecimales como `"0x40"`, y las listas como listas JSON.

1. `t1`: e_shoff de ledger-x86_64-O1.o, como número.
2. `t2`: st_size de percent_change en ledger-x86_64-O1.o.
3. `t3`: offset de archivo de .text en ledger-x86_64-O1.o, en hexadecimal.
4. `t4`: nombres de tipos de reubicación en ledger-x86_64-O0.o, ordenados, como lista.
5. `t5`: los cinco valores int en .rodata+0x14 de ledger-x86_64-O1.o, como lista.

Comprueba tus respuestas:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/lab.py
npx tsx code/lab.ts
```

El verificador calcula cada valor esperado desde `code/main.py` sobre los fixtures registrados en el repositorio. Imprime `PASS`, `FAIL` o `TODO` para cada tarea y una puntuación, y termina con 0 solo cuando pasan las cinco. `python3 code/lab.py my-answers.json` comprueba otro archivo. `code/tests/test_lab.py` demuestra que el verificador acepta las respuestas correctas y rechaza una incorrecta.

### Míralo en ejecución

La máquina [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler) ejecuta esta lección como sus dos primeras estaciones. El carrete lee la cabecera del archivo objeto que contiene `percent_change`, y la vitrina abre `.text` y lee el símbolo. Desactiva Symbols para ver qué hechos llevaba la tabla de símbolos.

## Artefacto de la lección

Esta lección produce `outputs/skill-program-anatomy-elf-from-scratch.md`. Úsalo con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md. La skill convierte un objeto o ejecutable compilado que el usuario construyó en un informe de layout. El informe da el rango de archivo de cada estructura, símbolo y reubicación, comprobado contra la salida capturada de la herramienta.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La suite demuestra:

- cada índice, nombre, tamaño, dirección y clase de sección coincide con el texto capturado de `llvm-objdump -h` para los tres objetos x86-64 y el ejecutable mínimo
- cada valor, enlace, tipo, sección, tamaño y nombre de símbolo coincide con el texto capturado de `llvm-objdump -t`
- cada offset de reubicación, nombre de tipo, símbolo y adendo coincide con el texto capturado de `llvm-objdump -r`, incluidos `R_X86_64_PLT32` y `R_X86_64_64` a -O0
- las dos cabeceras de programa de `tiny-x86_64` coinciden con el texto capturado de `llvm-objdump -p`, y los objetos no tienen ninguna
- `percent_change` es de 16 bytes en el offset de archivo `0x40` con los bytes esperados, y cada función queda dentro de `.text`
- el mapa de offsets del archivo cubre cada byte de cada fixture exactamente una vez, con los tres huecos de alineación del objeto -O1 en sus lugares
- el punto de entrada de `tiny-x86_64` se mapea al offset de archivo `0xb0` mediante `PT_LOAD`, y un objeto reubicable rechaza el mapeo de direcciones
- la cabecera Mach-O, cada comando de carga, el segmento, las cinco secciones, `LC_SYMTAB` y `LC_BUILD_VERSION` coinciden con el texto capturado de `--private-headers`
- los símbolos Mach-O y las 15 reubicaciones coinciden con el texto capturado de `llvm-objdump`, y `_percent_change` es de 24 bytes en el offset 648
- un número mágico erróneo, una clase de 32 bits, un archivo big-endian, una tabla truncada, un binario universal y un archivo fuente C lanzan todos `FormatError`
- `build_tiny_elf.py` reproduce el `tiny-x86_64` registrado en el repositorio byte a byte
- el módulo de figuras `site/figures-re-32.js` contiene los bytes exactos de `ledger-x86_64-O1.o`

## Modos de fallo en producción

| Fallo | Lo que informa la lectura débil | Lo que el lector debe demostrar |
|---|---|---|
| `st_value` usado como offset de archivo | «`percent_change` está en 0» | El offset es `sh_offset + st_value - sh_addr`, aquí `0x40` |
| Relleno contado como código | «`grade` es de 48 bytes» | `st_size` es de 46 y el `66 90` posterior no pertenece a ningún símbolo |
| Nombres de sección leídos de la tabla equivocada | Nombres basura o una excepción | `e_shstrndx` nombra la tabla, aquí la sección 1 |
| Confianza en `sh_size` para `SHT_NOBITS` | Una lectura más allá del final del archivo | `.bss` no ocupa bytes del archivo y el mapa lo salta |
| Bytes cero leídos como el operando | «`lea 0(%rip)`» | El registro `.rela.text` en `0x36` nombra a `.rodata+0x10` |
| Adendo leído como el offset de destino | «la tabla empieza en `0x10`» | `S + A - P` con el final de la instrucción da `0x14` |
| Secciones recorridas en un ejecutable stripped | «el archivo no tiene código» | `PT_LOAD` mapea cada dirección que usa el cargador |
| Una dirección enlazada tratada como dirección de ejecución | Un offset erróneo bajo una base aleatoria | El offset de archivo de `PT_LOAD` es la coordenada estable |
| Una sección Mach-O buscada solo por `sectname` | Dos secciones `__const` se colapsan en una | `segname,sectname` es el nombre |
| Se espera un campo de tamaño en `nlist_64` | Una excepción o cero bytes | El siguiente símbolo en la misma sección termina la función |
| Un binario universal leído como un único Mach-O | «número mágico `0xcafebabe` desconocido» | Rechazarlo y pedir un slice thin |
| El objeto arm64 recompilado en otro Mac | «el fixture cambió» | `LC_BUILD_VERSION` registra el SDK, así que los bytes registrados en el repositorio son el fixture |

## Regla operativa

Lee la cabecera en la que puedes confiar, sigue los offsets que contiene y nombra cada campo a partir de la especificación que lo define. Conserva la salida de la herramienta con la que comparaste como un fixture registrado en el repositorio, de modo que la comparación se ejecute sin la herramienta. Cuando un valor no tiene nombre en la especificación, imprime el número. El lector que puedes comprobar byte a byte es aquel sobre el que toda lección posterior se apoya.

## Lecturas adicionales

- [System V gABI, capítulo 4: Object Files](https://www.sco.com/developers/gabi/latest/ch4.intro.html) y las páginas [ELF Header](https://www.sco.com/developers/gabi/latest/ch4.eheader.html), [Sections](https://www.sco.com/developers/gabi/latest/ch4.sheader.html), [Symbol Table](https://www.sco.com/developers/gabi/latest/ch4.symtab.html) y [Relocation](https://www.sco.com/developers/gabi/latest/ch4.reloc.html)
- [System V gABI, capítulo 5: Program Header](https://www.sco.com/developers/gabi/latest/ch5.pheader.html) y [Dynamic Linking](https://www.sco.com/developers/gabi/latest/ch5.dynamic.html)
- [System V ABI, AMD64 Architecture Processor Supplement](https://gitlab.com/x86-psABIs/x86-64-ABI), tabla 4.9 Relocation Types
- [Apple XNU `loader.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h), [`nlist.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/nlist.h) y [`reloc.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/reloc.h)
- [17 U.S.C. 1201](https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title17-section1201&num=0&edition=prelim) y [Directiva 2009/24/CE](https://eur-lex.europa.eu/eli/dir/2009/24/oj/eng)
- [Sega v. Accolade, 977 F.2d 1510](https://law.resource.org/pub/us/case/reporter/F2/977/977.F2d.1510.92-15655.html) y [Sony v. Connectix, 203 F.3d 596](https://law.resource.org/pub/us/case/reporter/F3/203/203.F3d.596.99-15852.html)
- [rea 6.5.0 `docs/binary-diagnostics.md`](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/binary-diagnostics.md) y [`docs/ghidra-provider.md`](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/ghidra-provider.md)