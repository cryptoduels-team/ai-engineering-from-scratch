# Enlazado, carga y binarios sin símbolos: PLT, GOT, imports, fixups e identificación de funciones

> Un programa enlazado llama a funciones que no contiene. Esta lección lee las tablas que el enlazador escribió para esas llamadas en tres formatos, sigue una llamada hasta el slot que llena el cargador, y encuentra las funciones de un build después de que sus nombres desaparezcan.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript, C, ensamblador x86-64 y arm64
**Prerrequisitos:** Fase 13 · 32 (ELF desde cero), 33 (desensamblado y flujo de control), 38 (convenciones de llamada)
**Tiempo:** ~160 minutos

## Objetivos de aprendizaje

- Decidir, a partir de un registro de reubicación y las tablas de símbolos, qué hace el enlazador con él: una distancia fija, una entrada de PLT con un slot de GOT, o una reubicación dinámica.
- Leer la sección dinámica, la PLT y la GOT de un ejecutable ELF independiente de la posición y seguir una llamada a través de ellas con las fórmulas de la psABI.
- Leer un objeto COFF (cabecera de archivo de 20 bytes, entradas de sección de 40 bytes, símbolos de 18 bytes, reubicaciones de 10 bytes) y los directorios de import, export y reubicaciones base de una imagen PE32+.
- Decodificar una cadena de chained fixups de Mach-O palabra por palabra y contrastar cada palabra con `dyld_info`.
- Indicar qué elimina `strip` y qué sobrevive en cada formato, y ejecutar el programa sin símbolos para demostrar que sigue funcionando.
- Recuperar los inicios de función de un build arm64 sin símbolos con `LC_FUNCTION_STARTS`, barridos de prólogo y objetivos de llamada, puntuar cada método contra la tabla de símbolos del gemelo con símbolos, y nombrar las funciones con una firma en forma de FLIRT.

## El problema

Enlazaste `main.c` contra `libledger.dylib` y le preguntaste a un agente qué función llama `main` en `0x1000005a0`. El agente desensambló la instrucción y leyó `bl 0x100000694`. Esa dirección contiene doce bytes: `adrp x16`, `ldr x16, [x16, #0x38]`, `br x16`. El agente siguió la carga hasta `0x100004038`, leyó los ocho bytes `00 00 00 00 00 00 10 80` y reportó una llamada a través de un puntero corrupto hacia el espacio del kernel.

Luego quitaste los símbolos del build estático del mismo programa y preguntaste cuántas funciones tiene. El agente ejecutó `nm`, vio un nombre, `__mh_execute_header`, y respondió una.

Ambas respuestas leen el archivo como si fuera el proceso en ejecución. La palabra en `0x100004038` es un chained fixup. El bit 63 dice bind, doce bits dicen dónde está el siguiente fixup, y los bits bajos dicen qué import enlazar. dyld reemplaza la palabra con la dirección de `_puts` antes de que `main` se ejecute. El archivo sin símbolos perdió su tabla de símbolos y conservó `LC_FUNCTION_STARTS`, que lista los cinco inicios de función en nueve bytes.

Esta lección construye cinco lectores en Python de biblioteca estándar. Un lector COFF para nuestros propios objetos y un lector PE32+ para los directorios de import, export y reubicaciones base. Un lector Mach-O para load commands, stubs, la tabla indirecta de símbolos, la cadena de chained fixups y el trie de exports, comprobado palabra por palabra contra `dyld_info`. Un lector ELF para la sección dinámica, la PLT y la GOT, más un planificador que dice qué crearía un enlace PIE de nuestros objetos. Un buscador de funciones para un build sin símbolos con cuatro métodos y una puntuación para cada uno. Un constructor de firmas en la forma de FLIRT, con bytes de reubicación comodín y un CRC16 de la cola.

Solo Mach-O enlaza en esta máquina. Los ejecutables arm64 y la dylib se enlazaron, se les quitaron los símbolos y se ejecutaron. Los objetos ELF y COFF se compilaron aquí con `clang -target`, y no hay ningún enlazador ELF o PE instalado, así que las dos imágenes enlazadas en esos formatos se escribieron byte a byte desde las especificaciones mediante dos scripts de Python en la carpeta de fixtures. `llvm-objdump` los lee, y también lo hace la sonda de bibliotecas. No se ejecutaron, y el texto lo dice donde importa.

```figure
re-40-call-through-three-formats
```

## Qué hace el enlazador con una reubicación

La lección 32 leyó registros de reubicación y la lección 33 aplicó `S + A - P` a un `lea`. Un registro nombra un lugar `P`, un tipo, un símbolo `S` y un addendo `A`. La Tabla 4.9 de la psABI de x86-64 da una fórmula por tipo, con `L` para el lugar de la entrada de PLT del símbolo, `G` para su offset de GOT, `GOT` para la dirección de GOT y `B` para la base de carga de la imagen. Tres resultados cubren nuestros objetos.

El enlazador escribe el valor en el campo y el registro desaparece. `R_X86_64_PC32` contra un símbolo definido en las entradas es este caso. La distancia entre dos bytes de una imagen nunca cambia, cualquiera que sea la dirección de carga.

El enlazador crea una entrada de PLT y un slot de GOT. `R_X86_64_PLT32` contra una función no definida es este caso. La llamada recibe `L + A - P`, la distancia a la entrada. La entrada salta a través del slot. Un registro `R_X86_64_JUMP_SLOT` en `.rela.plt` le dice al enlazador dinámico que llene el slot.

El enlazador conserva una reubicación para el cargador. `R_X86_64_64` es una dirección absoluta de ocho bytes, y un ejecutable independiente de la posición no conoce su dirección hasta que se carga. El registro pasa a ser `R_X86_64_RELATIVE` con la fórmula `B + A` en `.rela.dyn`.

`main-x86_64-O1.o` tiene 18 registros: 14 en `.text`, 2 en `.data.rel.ro` y 2 en `.rodata`. `plan_dynamic_link()` en `code/main.py` aplica las tres reglas a ellos junto con `ledger-x86_64-O1.o`:

| Registro | Cantidad | Decisión | Por qué |
|---|---|---|---|
| `R_X86_64_PC32` a `.rodata`, `.L.str`, `fns`, la tabla en `.rodata` | 16 | en el sitio | el símbolo está definido en las entradas |
| `R_X86_64_PLT32` a `percent_change`, `grade`, `total`, `grade_label` | 4 | directo, sin PLT | definido en `ledger-x86_64-O1.o`, así que el enlazador reduce PLT32 a PC32 |
| `R_X86_64_PLT32` a `puts` dos veces y `printf` dos veces | 4 | entrada de PLT y slot de GOT | no definido, lo provee una biblioteca compartida |
| `R_X86_64_64` a `grade` en `fns[]` | 2 | `R_X86_64_RELATIVE` | un campo absoluto en un PIE |

Dos imports dan un `.plt` de 48 bytes (PLT0 más dos entradas de 16), un `.got.plt` de 40 bytes (tres slots reservados más dos) y un `.rela.plt` de 48 bytes. Los dos registros relativos dan un `.rela.dyn` de 48 bytes. Estos números salen de la especificación aplicada a nuestros registros. El `tiny-dyn-x86_64` construido a mano implementa la parte de PLT de este plan para los mismos dos imports, y sus tamaños coinciden con el plan.

El compilador escribe `PLT32` en cada llamada, definida o no definida, desde binutils 2.31 (H.J. Lu, 2018-02-13) y LLVM 7.0.0 (D43383, 2018-02-20). El enlazador decide. Por lo tanto, un `PLT32` en un objeto dice "una llamada", y no dice nada sobre si existirá una entrada de PLT. Dos tipos más aparecen en otros builds. `R_X86_64_GOTPCRELX` y `R_X86_64_REX_GOTPCRELX` (`G + GOT + A - P`) piden un slot de GOT sin PLT, que produce `-fno-plt` y que el enlazador puede relajar a un `lea` o `call` directo cuando el símbolo es local (Apéndice B de la psABI). `R_X86_64_32` y `R_X86_64_32S` no pueden contener una dirección en un PIE y el enlace falla. Ninguno de esos dos tipos aparece en nuestros dos objetos.

## La sección dinámica, la PLT y la GOT

El capítulo 5 de la gABI dice que un ejecutable que participa en el enlazado dinámico tiene un program header `PT_INTERP`, que debe preceder a cualquier segmento cargable, y uno `PT_DYNAMIC`, que cubre la sección `.dynamic`. La sección es un arreglo de pares `Elf64_Dyn`, una etiqueta con signo y un valor, terminado por `DT_NULL`.

`tiny-dyn-x86_64` son 5184 bytes escritos por `build_tiny_dyn_elf.py` a partir de la gABI y la psABI. Su sección dinámica contiene doce pares en `0x1000`:

| Etiqueta | Número | Valor | Significado |
|---|---|---|---|
| `DT_NEEDED` | 1 | `libc.so.6` | un offset de la tabla de strings, `0xb`, la biblioteca a cargar |
| `DT_HASH` | 4 | `0x1a0` | la tabla hash de SysV |
| `DT_STRTAB` | 5 | `0x188` | `.dynstr` |
| `DT_SYMTAB` | 6 | `0x140` | `.dynsym`, 24 bytes por entrada |
| `DT_STRSZ` | 10 | `0x15` | 21 bytes de strings |
| `DT_SYMENT` | 11 | `0x18` | 24 |
| `DT_PLTGOT` | 3 | `0x10c0` | `.got.plt` |
| `DT_PLTRELSZ` | 2 | `0x30` | dos registros de 24 bytes |
| `DT_PLTREL` | 20 | 7 | los registros son `DT_RELA` |
| `DT_JMPREL` | 23 | `0x1b8` | `.rela.plt` |
| `DT_FLAGS_1` | `0x6ffffffb` | `0x08000000` | `DF_1_PIE`, una etiqueta de GNU |
| `DT_NULL` | 0 | 0 | fin |

La gABI dice por qué `DT_JMPREL` está separado: contiene "la dirección de las entradas de reubicación asociadas únicamente con la procedure linkage table. Separar estas entradas de reubicación permite que el enlazador dinámico las ignore durante la inicialización del proceso, si el lazy binding está activado". `DF_BIND_NOW` en `DT_FLAGS`, `DF_1_NOW` en `DT_FLAGS_1`, o `LD_BIND_NOW` en el entorno desactivan el lazy binding y el enlazador dinámico los procesa al arrancar.

### PLT0 y la entrada de puts

La sección 5.2 de la psABI da las dos formas en la Figura 5.2. Aquí están los bytes de nuestro archivo:

```text
     1f0: ff 35 d2 0e 00 00    pushq  0xed2(%rip)      # 0x10c8 = GOT+8
     1f6: ff 25 d4 0e 00 00    jmpq   *0xed4(%rip)     # 0x10d0 = GOT+16
     1fc: 0f 1f 40 00          nopl   (%rax)

     200: ff 25 d2 0e 00 00    jmpq   *0xed2(%rip)     # 0x10d8 = GOT+24, la entrada de puts
     206: 68 00 00 00 00       pushq  $0x0             # index 0 into DT_JMPREL
     20b: e9 e0 ff ff ff       jmp    0x1f0            # PLT0
```

Haz la aritmética una vez. El desplazamiento RIP-relativo es relativo a la instrucción siguiente. `0x1f6 + 0xed2 = 0x10c8`, que es `.got.plt + 8`. `0x1fc + 0xed4 = 0x10d0`, que es `.got.plt + 16`. `0x206 + 0xed2 = 0x10d8`, el cuarto slot. `0x210 - 0x20 = 0x1f0`, PLT0. Cada entrada tiene 16 bytes, así que la entrada de `exit` empieza en `0x210`, hace push de `$0x1` y lee `0x10e0`.

La GOT reserva tres slots. psABI 5.2: la entrada cero contiene la dirección de `_DYNAMIC`, y "las entradas uno y dos de la global offset table también están reservadas". Nuestro `.got.plt` lee `0x1000, 0, 0, 0x206, 0x216`. glibc llena el slot uno con su `struct link_map` y el slot dos con `_dl_runtime_resolve` cuando carga el archivo. El slot tres contiene `0x206` en el archivo, que es el `pushq` dentro de `puts@plt`. psABI: el slot "inicialmente ... contiene la dirección de la instrucción pushq siguiente".

Así, la primera llamada ejecuta `call 0x200`, `jmpq *0x10d8` cae en `pushq $0`, `jmp 0x1f0` hace push de GOT+8 y salta a través de GOT+16 hacia el resolvedor, que lee el registro 0 de `DT_JMPREL`, `R_X86_64_JUMP_SLOT puts`, busca `puts` en `libc.so.6`, escribe su dirección en `0x10d8` y salta allí. La segunda llamada ejecuta `call`, `jmpq *0x10d8`, y llega. Drepper escribe que "el coste para todas salvo la primera llamada es por tanto 'solo' un salto indirecto". La nota al pie de la psABI sobre `%r11` explica una elección de registro de la lección 38: es un registro temporal para que "el código en la PLT no necesite hacer spill de ningún registro".

El sitio de llamada en `.text` lee `e8 d4 ff ff ff` en `0x227`, y `0x22c - 0x2c = 0x200`. `llvm-objdump` imprime `callq 0x200 <puts@plt>` para él y nombra la entrada desde el registro `.rela.plt`, que es también cómo lo nombra `plt_entries()`.

### Lo que el archivo no tiene

El archivo no tiene `PT_GNU_RELRO`. Jakub Jelinek propuso RELRO en la lista de binutils el 2004-01-06: mover las secciones escritas solo durante la reubicación al inicio del segmento escribible, para que el enlazador dinámico pueda ponerlas `mprotect` en solo lectura después. El script por defecto de GNU ld pone dentro `.init_array`, `.fini_array`, `.data.rel.ro`, `.dynamic` y `.got`, y mantiene dentro solo los tres slots reservados de `.got.plt`, 24 bytes, porque los otros slots se escriben de forma perezosa. Eso es RELRO parcial. `-z now` fija `DF_BIND_NOW` y mueve todo `.got.plt` dentro, RELRO completo, porque después del arranque no se escribe nada. El `_dl_protect_relro` de glibc llama a `mprotect(start, end - start, PROT_READ)` sobre el rango alineado a página. `-fno-plt` va un paso más allá en el lado del compilador: las llamadas pasan por `jmpq *name@GOTPCREL(%rip)`, el lazy binding es imposible, y el manual de GCC dice que "todos los símbolos externos se resuelven en tiempo de carga".

El archivo tampoco tiene secciones de versión. Un enlace real contra `libc.so.6` añade `.gnu.version`, un `Elfxx_Half` por cada entrada `.dynsym`, y `.gnu.version_r`, un `Verneed` por cada biblioteca con registros `Vernaux` por cada nombre de versión. `printf@GLIBC_2.2.5` significa: la entrada de `printf` en `.gnu.version` contiene un índice, el `Vernaux` cuyo `vna_other` es igual a ese índice tiene `vna_name` "GLIBC_2.2.5", bajo el `Verneed` cuyo `vn_file` es "libc.so.6". El índice 0 es local, 1 es global, y el bit 15 (`VERSYM_HIDDEN`, `0x8000`) oculta una versión al enlazador.

La tabla hash es un `DT_HASH` de SysV con un bucket y una cadena de tres entradas, 24 bytes. El enlazador dinámico necesita `DT_HASH` o `DT_GNU_HASH` para buscar símbolos en el archivo. Este archivo no exporta nada, y aquí no se ejecutó, así que si glibc acepta una tabla de un solo bucket está sin verificar.

### .dynsym, .symtab y strip

La gABI convierte `.dynsym` y `.dynstr` en secciones asignadas y `.symtab` y `.strtab` en no asignadas. El enlazador dinámico lee el primer par y nunca el segundo. Drepper: "La tabla de símbolos normal no se usa en tiempo de ejecución y por lo tanto no es necesario stripear un binario de ella. No tiene impacto en el rendimiento".

GNU `strip --strip-all` elimina `.symtab`, `.strtab`, `.debug_*` y `.comment`. Todas las secciones asignadas se quedan: `.interp`, `.dynsym`, `.dynstr`, `.gnu.hash`, `.gnu.version*`, `.rela.dyn`, `.rela.plt`, `.plt`, `.text`, `.rodata`, `.eh_frame`, `.init_array`, `.dynamic`, `.got`, `.got.plt`, `.data`, `.bss`, y las notas. Las cabeceras de sección se quedan salvo que añadas `--strip-section-headers` (binutils 2.41) o ejecutes `llvm-strip --strip-sections`. `--strip-debug` conserva los símbolos. `--only-keep-debug` escribe el archivo de depuración que `--add-gnu-debuglink` nombra a partir del sin símbolos, con un CRC32 en `.gnu_debuglink`, y `ld --build-id` escribe `.note.gnu.build-id` para que un depurador pueda emparejar los dos.

## El objeto COFF

`clang -target x86_64-pc-windows-msvc -O1 -fno-asynchronous-unwind-tables -c` produjo `main-x86_64.obj` y `ledger-x86_64.obj`. La página del PE Format define el objeto: una cabecera de archivo de 20 bytes, sin optional header, una tabla de secciones de entradas de 40 bytes, una tabla de símbolos de registros de 18 bytes, y registros de reubicación de 10 bytes por sección.

`CoffObject` en `code/main.py` lee las cuatro. La cabecera de archivo dice máquina `0x8664`, 10 secciones, 37 registros de símbolos, `SizeOfOptionalHeader` 0. La tabla de secciones nombra `.text`, `.data`, `.bss`, seis secciones llamadas `.rdata` y `/16`. Un nombre que empieza con `/` es un offset decimal en la tabla de strings, que comienza con su propio tamaño de cuatro bytes; `/16` se resuelve a `.llvm_addrsig`, que es el nombre que imprime `llvm-objdump -h`.

Los 37 registros incluyen registros auxiliares. Un símbolo de sección (clase de almacenamiento 3) lleva uno que contiene la longitud de la sección, el número de reubicaciones, un checksum y una selección COMDAT. Cinco de las secciones `.rdata` tienen selección 2, "any", y contienen cada una un literal de string bajo un nombre ofuscado de MSVC: `??_C@_04JDDJEAHN@even?$AA@` es el string "even". El enlazador conserva una copia de cada uno. El último registro es `.file` con el registro auxiliar "main.c". `llvm-objdump -t` los imprime como `[ 0]`, `AUX scnlen ...`, `[ 2]`, y así sucesivamente, saltándose los índices auxiliares, y el test compara nuestros pares de índice y nombre con ese texto.

Las reubicaciones: 14 `IMAGE_REL_AMD64_REL32` en `.text` y 4 `IMAGE_REL_AMD64_ADDR64` en `.rdata`. `REL32` es "la dirección relativa de 32 bits desde el byte siguiente a la reubicación". Eso es `R_X86_64_PC32` con el `-4` integrado: el registro ELF lleva el addendo `-4` porque el registro tiene un campo de addendo, y el registro COFF no tiene ninguno. `ledger-x86_64.obj` tiene tres `REL32` en `0x36`, `0x84` y `0x93`, y el `ledger-x86_64-O1.o` de la lección 32 tiene sus tres `R_X86_64_PC32` en los mismos tres offsets. El código es el mismo, y los formatos solo difieren en dónde se escribe el cuatro. `ADDR64` es una dirección absoluta de ocho bytes, la tabla `labels` de punteros a strings, y se convierte en una reubicación base en la imagen, igual que `R_X86_64_64` pasa a ser `R_X86_64_RELATIVE`.

| | `Elf64_Rela` de ELF | reubicación COFF | `relocation_info` de Mach-O |
|---|---|---|---|
| tamaño del registro | 24 bytes | 10 bytes | 8 bytes |
| campos | offset, tipo y símbolo en `r_info`, addendo | offset, índice de símbolo, tipo | dirección, y luego una palabra de 32 bits con symbolnum:24, pcrel:1, length:2, extern:1, type:4 |
| addendo | explícito | ninguno, vive en el campo | ninguno, o un registro `ARM64_RELOC_ADDEND` antes del real |
| la llamada a `puts` | `R_X86_64_PLT32 puts-0x4` | `IMAGE_REL_AMD64_REL32 puts` | `ARM64_RELOC_BRANCH26 _puts` |

## La imagen PE: imports, exports y reubicaciones base

`tiny-x86_64.exe` son 2560 bytes escritos por `build_tiny_pe.py`. Tiene el mismo trabajo que el ELF diminuto: llamar a `puts` y `exit` desde `msvcrt.dll`. También exporta un nombre y lleva una reubicación base, así que los tres directorios que necesita esta lección están todos presentes. `pefile` 2024.8.26 y `llvm-objdump -p` lo leen, y ambas capturas son fixtures.

Recorre las cabeceras. El stub de MS-DOS empieza con `MZ` y en el offset `0x3c` contiene `e_lfanew`, `0x40`. En `0x40` la firma `PE\0\0`. Luego la cabecera de archivo COFF: máquina `0x8664`, 4 secciones, `SizeOfOptionalHeader` 240, características `0x22` (imagen ejecutable, consciente de direcciones grandes). El optional header empieza con el campo `Magic`, `0x20b`, que significa PE32+. `AddressOfEntryPoint` es `0x1000`, `ImageBase` es `0x140000000`, `SectionAlignment` `0x1000`, `FileAlignment` `0x200`, `SizeOfImage` `0x5000`, `Subsystem` 3 (consola). `DllCharacteristics` `0x8160` se decodifica en `HIGH_ENTROPY_VA 0x0020`, `DYNAMIC_BASE 0x0040`, `NX_COMPAT 0x0100` y `TERMINAL_SERVER_AWARE 0x8000`. Luego 16 data directories de RVA y tamaño. Cuatro están fijados: Export en `0x2080` tamaño `0x4d`, Import en `0x2000` tamaño `0x28`, Base Relocation en `0x4000` tamaño `0xc`, IAT en `0x2040` tamaño `0x18`.

Las direcciones en una imagen son RVAs, offsets desde la base de carga. La tabla de secciones los mapea a offsets de archivo: `.text` RVA `0x1000` en el archivo `0x200`, `.rdata` RVA `0x2000` en `0x400`, `.data` RVA `0x3000` en `0x600`, `.reloc` RVA `0x4000` en `0x800`. `PeImage.rva_to_offset()` es esa tabla.

### El directorio de imports

En el RVA `0x2000` hay un arreglo de descriptores de import de 20 bytes terminado por un descriptor cero. El nuestro tiene uno: Import Lookup Table `0x2028`, timestamp 0, cadena de forwarders 0, nombre `0x2068`, Import Address Table `0x2040`. El RVA del nombre apunta a "msvcrt.dll". La lookup table contiene entradas de 64 bits terminadas en cero. El bit 63 activo significa import por ordinal, con el ordinal en los bits 15 a 0. El bit 63 a cero significa que los bits 30 a 0 son el RVA de una entrada hint/nombre: un hint de 16 bits, "un índice en la export name pointer table", y luego el nombre ASCII. Los nuestros son `0x2058` (hint 0, "puts") y `0x2060` (hint 0, "exit").

La especificación dice que la IAT es "idéntica al contenido de la import lookup table hasta que la imagen se enlaza". Nuestra IAT en `0x2040` contiene los mismos dos RVAs, y el test comprueba que los 24 bytes en `0x2028` son iguales a los 24 bytes en `0x2040`. "Durante el enlazado, las entradas de la import address table se sobrescriben con las direcciones de 32 bits (para PE32) o 64 bits (para PE32+) de los símbolos que se están importando". El cargador de Windows lo hace antes de que se ejecute el entry point. No hay lazy binding ni stub. El código alcanza el slot directamente:

```text
    100b: ff 15 2f 10 00 00    call qword ptr [rip + 0x102f]   # 0x1011 + 0x102f = 0x2040, la entrada de puts en la IAT
    1013: ff 15 2f 10 00 00    call qword ptr [rip + 0x102f]   # 0x1019 + 0x102f = 0x2048, la entrada de exit en la IAT
```

`FF /2` es la llamada cercana indirecta. Las dos instrucciones tienen los mismos bytes porque cada una está ocho bytes después de la otra y lee un slot ocho bytes después del otro. `iat_calls()` escanea la sección de código buscando `ff 15`, suma seis y el desplazamiento, y nombra el slot desde el directorio de imports.

### El directorio de exports

En el RVA `0x2080` la tabla de export directory de 40 bytes: flags, timestamp, versión, un RVA de nombre que apunta a "tiny-x86_64.exe", base de ordinal 1, 1 entrada en la address table, 1 name pointer. Siguen tres tablas. La Export Address Table en `0x20a8` contiene un RVA, `0x1000`. La Export Name Pointer Table en `0x20ac` contiene un RVA al string "tiny_entry". La Export Ordinal Table en `0x20b0` contiene un índice unbiased de 16 bits, 0. El nombre `k` se mapea a la entrada de dirección `ordinals[k]`, y el ordinal exportado es `ordinals[k] + ordinal base`. La especificación añade una regla que no usamos: una entrada de dirección que apunta dentro de la sección de export es un string de forwarder como `MYDLL.expfunc`, y la name pointer table está "ordenada léxicamente para permitir búsquedas binarias".

### Reubicaciones base

`.reloc` contiene bloques. Cada bloque empieza con un RVA de página y un tamaño de bloque, y luego entradas de 16 bits con el tipo en los cuatro bits altos y un offset de página en los doce bajos. Nuestro único bloque: página `0x3000`, tamaño 12, entrada `0xa000`, tipo 10, `IMAGE_REL_BASED_DIR64`, offset 0, y una entrada de relleno de tipo 0, `IMAGE_REL_BASED_ABSOLUTE`. Los ocho bytes en el RVA `0x3000` contienen `0x1400020d0`, la base de la imagen más el RVA del string "linked by hand". Si el cargador coloca la imagen en cualquier otro lugar, suma la diferencia a ese campo. La especificación: "Los archivos de imagen no contienen reubicaciones COFF ... Una imagen contiene información de reubicación en forma de reubicaciones base en la sección .reloc (a menos que la imagen tenga el atributo IMAGE_FILE_RELOCS_STRIPPED)". `/DYNAMICBASE` está activado por defecto en el link.exe actual, así que las imágenes llevan `.reloc` y `DYNAMIC_BASE`.

Una imagen PE no tiene ninguna tabla de símbolos que se pueda strippar. Su `PointerToSymbolTable` en la cabecera de archivo "debería ser cero en una imagen porque la información de depuración COFF está obsoleta", y los nombres viven en un PDB aparte. Lo que sobrevive en cada imagen es el directorio de imports, el directorio de exports y, para código de 64 bits, `.pdata`, cuyas entradas `RUNTIME_FUNCTION` nombran el inicio y el fin de cada función que asigna stack o llama a otra función. Las funciones hoja no aparecen en él.

## La imagen Mach-O: load commands, stubs y la tabla indirecta de símbolos

`ledger_main` es el ejecutable arm64 enlazado. `otool -h` imprime 19 load commands y marca `0x00200085`. `MH_NOUNDEFS 0x1`, `MH_DYLDLINK 0x4`, `MH_TWOLEVEL 0x80` y `MH_PIE 0x200000` suman ese valor. Los 19 comandos son cuatro `LC_SEGMENT_64` (`__PAGEZERO`, `__TEXT`, `__DATA_CONST`, `__LINKEDIT`), dos `LC_LOAD_DYLIB` (`@rpath/libledger.dylib` y luego `/usr/lib/libSystem.B.dylib`), y uno cada uno de `LC_DYLD_CHAINED_FIXUPS`, `LC_DYLD_EXPORTS_TRIE`, `LC_SYMTAB`, `LC_DYSYMTAB`, `LC_LOAD_DYLINKER`, `LC_UUID`, `LC_BUILD_VERSION`, `LC_SOURCE_VERSION`, `LC_MAIN`, `LC_RPATH`, `LC_FUNCTION_STARTS`, `LC_DATA_IN_CODE` y `LC_CODE_SIGNATURE`. `MachoFile.command_names()` devuelve la misma lista en el mismo orden que `otool -l`.

`__TEXT` empieza en `0x100000000`. `__text` son 256 bytes en `0x100000558`, `main` y nada más, porque las cuatro funciones del ledger viven en la dylib. `__stubs` son 84 bytes en `0x100000658`, siete stubs de doce bytes. `__DATA_CONST` empieza en `0x100004000` con `__got`, 64 bytes, ocho slots de puntero de tipo de sección `S_NON_LAZY_SYMBOL_POINTERS`, y `__const`, 32 bytes, las tablas `fns[]` y `names[]` de `main.c`.

### Un stub, a mano

El stub de `_puts` está en `0x100000694`:

```text
    30 00 00 90    adrp x16, 0x100004000
    10 1e 40 f9    ldr  x16, [x16, #0x38]
    00 02 1f d6    br   x16
```

`0x90000030` es `adrp`. El registro son los cinco bits bajos, 16. `immlo` son los bits 30 a 29, 0. `immhi` son los bits 23 a 5, 1. El valor es `immhi << 2 | immlo = 4`, en páginas de 4096 bytes, así que la página objetivo es la página de la instrucción, `0x100000000`, más `0x4000`. `0xf9401e10` es `ldr` con un offset sin signo de 12 bits escalado por 8: los bits 21 a 10 son 7, por 8 es `0x38`, así que la carga lee `0x100004038`. `0xd61f0200` es `br x16`. El stub arm64 en el código fuente de ld64 es exactamente esta secuencia de tres instrucciones `StubAtom`.

A qué nombre pertenece el slot lo dice la tabla indirecta de símbolos. `LC_DYSYMTAB` apunta a 15 índices en la tabla de símbolos. Una sección de stubs dice en `reserved1` dónde empieza su secuencia de índices y en `reserved2` cuánto mide cada stub (12). Una sección de punteros usa `reserved1` y ocho bytes por slot. `__stubs` empieza en el índice 0 y `__got` en el índice 7, así que el stub 5 se mapea a la entrada 10 de la tabla de símbolos, `_puts`, y el slot 7 de `__got` se mapea a la misma entrada. `otool -Iv` imprime ambas secuencias, y `indirect_table()` reproduce cada fila.

### Namespace de dos niveles

`nm -m` imprime `(undefined) external _puts (from libSystem)` y `(undefined) external _grade (from libledger)`. La biblioteca sale del registro de símbolos mismo. `nlist.h` define `GET_LIBRARY_ORDINAL(n_desc)` como los bits 15 a 8 de `n_desc`, 1 para el primer `LC_LOAD_DYLIB`, 2 para el segundo, `0xfe` para la búsqueda dinámica, `0xff` para el ejecutable. `ld(1)`: "Con -two_levelnamespace (el valor por defecto), el enlazador solo busca símbolos en las dylibs de la línea de comandos, y registra en qué dylib los encontró". `nm_lines()` muestra los doce registros de `n_type`, `n_sect`, `n_desc` y `n_value`, y el test compara su salida línea por línea con la captura `nm -m`. Vuelve a enlazar con `-Wl,-flat_namespace` y lee `otool -h` para ver desaparecer el bit `MH_TWOLEVEL`.

## Chained fixups, byte a byte

`LC_DYLD_CHAINED_FIXUPS` es un `linkedit_data_command`: `dataoff 0x8000`, `datasize 208`. Los 208 bytes siguen a `fixup-chains.h`.

La cabecera son siete campos de 32 bits: `fixups_version 0`, `starts_offset 32`, `imports_offset 80`, `symbols_offset 112`, `imports_count 8`, `imports_format 1` (`DYLD_CHAINED_IMPORT`), `symbols_format 0` (sin comprimir). `llvm-objdump --macho --chained-fixups` imprime estos siete valores y el test los compara.

En el offset 32, `dyld_chained_starts_in_image`: `seg_count 4` y cuatro offsets, uno por segmento, cero para los segmentos sin fixups. Solo `__DATA_CONST` tiene uno. Su `dyld_chained_starts_in_segment` lee `size 24`, `page_size 0x4000`, `pointer_format 6` (`DYLD_CHAINED_PTR_64_OFFSET`, "el objetivo es un vm offset"), `segment_offset 0x4000`, `max_valid_pointer 0`, `page_count 1` y un `page_start` de 0. `DYLD_CHAINED_PTR_START_NONE`, `0xffff`, significaría una página sin fixups.

La cadena empieza en el offset de archivo `0x4000 + 0`. Cada palabra de 64 bits lleva dos cosas: qué escribir allí, y dónde está la palabra siguiente.

```text
  dyld_chained_ptr_64_bind    ordinal:24  addend:8  reserved:19  next:12  bind:1 = 1
  dyld_chained_ptr_64_rebase  target:36   high8:8   reserved:7   next:12  bind:1 = 0
```

Lee la primera palabra, `0x8010000000000000`. El bit 63 está activo, un bind. `next` son los bits 62 a 51, `0x002`, en unidades de 4 bytes, así que el siguiente fixup está 8 bytes más adelante. El ordinal es 0. Lee la duodécima palabra en `0x4058`, `0x00000000000006db`. Bit 63 a cero, un rebase. `next` es 0, el fin de la cadena. El objetivo es `0x6db`, un vm offset, y la base de la imagen `0x100000000` lo convierte en `0x1000006db`, el string "odd" en `__cstring`. La palabra anterior, `0x00100000000006d6`, hace rebase de `names[0]` a "even".

El recorrido visita doce palabras: ocho binds en `__got` con ordinals 0 a 7, dos binds en `__const` con ordinal 0 (las dos entradas de `fns[]` apuntan a `_grade`), y los dos rebases de `names[]`. `chained_fixups()` los devuelve con sus offsets de archivo y sus palabras crudas, y el test compara los doce pares `(offset, raw)` con `dyld_info -fixup_chain_details`, que imprime `raw: 0x8010000000000000 bind: (next: 002, bindOrdinal: 0x000000)` para el primero.

La tabla de imports en el offset 80 tiene ocho entradas de 32 bits: `lib_ordinal:8`, `weak_import:1`, `name_offset:23`, con los nombres en el offset 112. Los ordinals 0 a 3 son `_grade`, `_grade_label`, `_percent_change`, `_total` de la biblioteca 1, y 4 a 7 son `___stack_chk_fail`, `___stack_chk_guard`, `_printf`, `_puts` de la biblioteca 2. `fixup_rows()` une las dos tablas en las líneas que imprime `dyld_info -fixups`, como `__DATA_CONST __got 0x100004038 bind libSystem/_puts`, y el test compara las doce.

Así que el "puntero corrupto" en `0x100004038` es el import 7. dyld recorre esta cadena una vez, al cargar, y escribe la dirección de `_puts` en el slot. La sesión de WWDC22 de Apple lo dijo así: "en la ubicación de puntero de 64 bits en DATA, algunos bits contienen el offset a la ubicación del siguiente fixup. También empaquetado allí hay un bit que dice si el fixup es un bind o un rebase". Xcode 13 hizo que este formato fuera el por defecto para un deployment target de macOS 12 o iOS 15, y Xcode 13.3 lo extendió a macOS 11 e iOS 13.4. En este formato no hay lazy binding. Cada slot queda enlazado antes de que `main` se ejecute.

### El layout que reemplazó

`ledger_main_nochain` es el mismo enlace con `-Wl,-no_fixup_chains`. Tiene `LC_DYLD_INFO_ONLY` en su lugar, con cuatro tablas codificadas en bytes: rebase 8 bytes, bind 72, lazy bind 120, export 64. También tiene tres secciones que le faltan al archivo con chained fixups: `__TEXT,__stub_helper` (108 bytes), un `__got` de solo 16 bytes que contiene `___stack_chk_guard` y `dyld_stub_binder`, y `__DATA,__la_symbol_ptr` (56 bytes, siete slots). `dyld_info -fixups` lista siete filas `lazy-bind` y siete rebases que apuntan cada slot perezoso a su propio trampoline en `__stub_helper`. El trampoline hace push de un índice y salta a `dyld_stub_binder`, que resuelve el nombre y escribe el slot. Esa es la PLT y la GOT de la sección anterior en formas Mach-O: `__la_symbol_ptr` es `.got.plt`, `__stub_helper` es PLT0 y el `pushq $index`, y `dyld_stub_binder` es `_dl_runtime_resolve`. `code/main.py` reporta los offsets y las secciones de este archivo y no decodifica los opcodes de bind; el laboratorio de práctica lo pide.

### El trie de exports

`LC_DYLD_EXPORTS_TRIE` es un árbol de prefijos. Cada nodo es un tamaño terminal uleb128, luego, si es distinto de cero, flags uleb128 y un offset uleb128, y luego un byte con el número de hijos y, por cada hijo, una arista de string y un offset de nodo uleb128. `exports_trie()` lo recorre. En `libledger.dylib` devuelve `_percent_change 0x410`, `_grade 0x428`, `_total 0x464`, `_grade_label 0x498`, los cuatro offsets que imprime `dyld_info -exports`. En el ejecutable devuelve `__mh_execute_header`, `_fns` y `_main`.

## Lo que deja strip

El `strip(1)` de Apple dice que, sin opciones y en un ejecutable enlazado dinámicamente, se comporta como `-u -r`: guarda los símbolos no definidos y los símbolos referenciados dinámicamente. `-x` elimina los símbolos locales. `-N` elimina toda la tabla de símbolos y la tabla de strings. "Para bibliotecas compartidas dinámicas, el nivel máximo de strippado suele ser -x", porque "Solo los símbolos globales los usa el proceso de enlazado dinámico".

Observado en nuestros fixtures. `strip ledger_main` pasó `LC_SYMTAB` de 12 a 10 registros y eliminó `_main`, `_fns` y `_names`. Los ocho imports no definidos se quedan, porque dyld necesita sus nombres para enlazar, y `__mh_execute_header` se queda porque es `REFERENCED_DYNAMICALLY`. El décimo registro es un stab de tipo `N_OPT` llamado `radr://5614542`, que las herramientas de Apple escriben para que la tabla nunca esté vacía; `nm` no lo imprime. El programa sin símbolos imprime las mismas tres líneas que el original y sale con 0. `LC_FUNCTION_STARTS` todavía tiene un inicio, `main`.

`strip libledger.dylib` sin opciones fue más allá del `-x` habitual de la página del man: `LC_SYMTAB` tiene 0 registros y `nm` imprime "no symbols". El trie de exports sigue listando las cuatro funciones en los mismos offsets, porque dyld enlaza a través del trie y nunca a través de `LC_SYMTAB`. `LC_FUNCTION_STARTS` sigue listando cuatro inicios. El laboratorio C enlaza un `main.c` nuevo contra la dylib sin símbolos para mostrar que el enlazador también se sirve del trie.

| Qué | ELF tras `--strip-all` | imagen PE | Mach-O tras `strip` |
|---|---|---|---|
| tabla de símbolos estática | eliminada | nunca está presente en una imagen | los nombres locales y definidos se eliminan, los imports no definidos se quedan |
| nombres que enlaza el cargador | `.dynsym` y `.dynstr` se quedan | el directorio de imports se queda | los imports se quedan en `LC_SYMTAB` y en la tabla de imports con chained fixups |
| nombres exportados | `.dynsym` se queda | el directorio de exports se queda | el trie de exports se queda |
| inicios de función | los FDE de `.eh_frame`, salvo que se compile sin tablas de unwind | `.pdata` para funciones que no son hoja | `LC_FUNCTION_STARTS` se queda |
| información de depuración | `.debug_*` eliminada | en el PDB, nunca en la imagen | en el dSYM, nunca en la imagen |
| cabeceras de sección o de load command | se quedan salvo `--strip-section-headers` | se quedan | se quedan |

## Encontrar funciones sin símbolos

`static-arm64-O2` enlaza `main-arm64-O2.o` y `ledger-arm64-O2.o` en un ejecutable con cinco funciones en `__text`. `nm -n` del archivo con símbolos es la verdad de referencia: `_main` en `0x100000500` (244 bytes), `_percent_change` en `0x1000005f4` (24), `_grade` en `0x10000060c` (60), `_total` en `0x100000648` (248), `_grade_label` en `0x100000740` (72). `static-arm64-O2.stripped` no tiene ningún símbolo `N_SECT` dentro de `__text`. `FunctionFinder` ejecuta cuatro métodos sobre él y `score()` compara cada lista con la verdad.

### LC_FUNCTION_STARTS

El comando apunta a nueve bytes en `__LINKEDIT`: `80 0a f4 01 18 3c f8 01 00`. El formato son deltas uleb128, el primero desde la dirección `__TEXT`. `80 0a` es `0x500`, así que el primer inicio es `0x100000500`. `f4 01` es `0xf4`, así que `0x1000005f4`. `18` da `0x10000060c`, `3c` da `0x100000648`, `f8 01` da `0x100000740`, y `00` termina la lista. Cinco de cinco, sin falsos positivos, en `-O0` y en `-O2`. El enlazador escribe esta tabla para el unwinder y el informe de fallos, y `strip` no la toca. Ghidra la lee en su analizador "Mach-O Function Starts", `dyld_info -function_starts` la imprime, y LIEF la expone como `function_starts`.

### Barridos de prólogo

Los patrones de inicio AARCH64 de Ghidra empiezan con `fd 7b bf a9`, que es `stp x29, x30, [sp, #-0x10]!`. En nuestros archivos encuentra 0 de 5 en ambos niveles. clang emite primero `sub sp, sp, #N` y luego `stp x29, x30, [sp, #M]` con un offset positivo, así que la forma con pre-index nunca aparece. Una máscara para `sub sp, sp, #imm`, `(word & 0xff0003ff) == 0xd10003ff`, encuentra 5 de 5 en `-O0`, donde todas las funciones tienen frame, y 1 de 5 en `-O2`, donde `percent_change`, `grade`, `total` y `grade_label` son funciones hoja sin frame alguno. `percent_change` empieza con `cbz w0, ...`. Un barrido de prólogo reporta lo que el compilador decidió emitir, y la lección 38 mostró con qué frecuencia eso es nada.

Ninguno de los dos barridos produjo un falso positivo aquí, porque el programa es pequeño. Patrones de un byte como el `55` de x86-64 en `push rbp` caen dentro de otras instrucciones, y por eso los archivos de patrones de x86-64 de Ghidra emparejan un post-patrón como `55 48 89 e5` con un pre-patrón como `ret` o `nop` que debe terminar la función anterior.

### Objetivos de llamada

Cada `bl` en `__text` nombra un inicio de función, porque un `bl` a mitad de una función es algo que un compilador no emite para C. La codificación es `0x94000000` con un offset de palabra con signo de 26 bits. El `bl` en `0x1000005a0` lee `3d 00 00 94`: `0x3d` es 61, por 4 es `0xf4`, así que el objetivo es `0x100000694`. En `ledger_main` ese es el stub de `_puts`. En el build estático, `call_targets()` recoge los objetivos dentro de `__text`, descarta los que caen en `__stubs` y añade la entrada `LC_MAIN`, porque nada llama a `main`. Cinco de cinco en ambos niveles. Nucleus (Andriesse, Slowinska, Bos, 2017) construye su detección de funciones sobre esta idea para código generado por el compilador, y Andriesse y otros midieron en 2016 que los límites de función son la parte difícil del desensamblado, más difícil que los límites de instrucción.

## Una firma en forma de FLIRT

Hex-Rays describe FLIRT en su documentación: un patrón son "los primeros 32 bytes de una función donde todos los bytes variantes están marcados", los bytes variantes vienen de fixups y referencias externas, los patrones viven en un árbol, y más allá del patrón "calculamos el CRC16 de los bytes desde la posición 33 hasta el primer byte variante" y guardamos esa longitud. Dos funciones con el mismo patrón y el mismo CRC se distinguen por un byte de cola en una posición donde difieren, y luego por los nombres que referencian. Un choque que nada separa se "resuelve con inteligencia natural". Se excluyen las funciones más cortas de cuatro bytes sin referencias externas, y "el archivo de firmas no contiene ningún byte de las bibliotecas originales, salvo los nombres de las funciones".

`signatures_from_object()` construye eso a partir de `ledger-arm64-O2.o` y `main-arm64-O2.o`, igual que FLAIR lo construye a partir de los objetos de una biblioteca. Cada registro `relocation_info` cubre una palabra de cuatro bytes, y esos bytes pasan a ser variantes. El layout de línea `.pat`, documentado en el parser de rizin, es el patrón, la longitud del CRC, el CRC16, la longitud de la función, `:0000` y el nombre, y `^offset name` por cada nombre referenciado:

```text
A00000342800004B890C8052087D091B000DC01AC0035FD6 00 0000 0018 :0000 _percent_change
E8CC8C52C8CCAC72087C289B09FD7FD308FD62930801090B081900511F110071 04 9AAF 003C :0000 _grade ^0000 l_switch.table.grade ^0001 l_switch.table.grade
E8CC8C52C8CCAC72087C289B09FD7FD308FD62930801090B081900511F110071 04 9AAF 0048 :0000 _grade_label ^0000 l_switch.table.grade_label ^0001 l_switch.table.grade_label ^0002 _labels ^0003 _labels
```

`_percent_change` tiene 24 bytes, así que su patrón es toda la función y la longitud del CRC es 0. `_grade` tiene 60 bytes con su primera reubicación en el byte 36, así que el CRC cubre cuatro bytes. El CRC16 es el que usan los parsers públicos `.pat`: polinomio `0x8408`, valor inicial `0xffff`, complemento, y luego intercambiar los dos bytes. Su valor para el string ASCII "123456789" es `0x6e90`, y el test lo fija.

`match_signatures()` prueba cada firma en cada inicio de función del build sin símbolos, primero el patrón y luego el CRC. En `-O0` las cinco funciones reciben sus nombres y nada choca. En `-O2` chocan las dos líneas anteriores. `grade_label` inlineó `grade`, así que las dos funciones comparten sus primeros 36 bytes y los cuatro bytes del CRC. Ambas firmas coinciden en `0x10000060c` y en `0x100000740`. La cola las separa: en el byte 44 `_grade` tiene `20` y `_grade_label` tiene `28`, que es `ldr w0, [x9, w8, uxtw #2]` contra `ldr x8, [x9, w8, uxtw #3]`, y las longitudes son 60 contra 72. El informe registra ambos choques y el byte que los decidió. Cinco de cinco con nombre, en ambos niveles.

El test `test_object_bytes_equal_linked_bytes_outside_relocated_words` comprueba la premisa: cada byte no variante de cada función del objeto es igual al byte en el mismo offset del ejecutable enlazado, así que el enlazador solo cambió las palabras reubicadas. `_total` no tiene reubicación ni byte variante alguno.

### Qué hacen las herramientas con la misma idea

IDA Pro 9.4 trae firmas FLIRT por procesador y la herramienta `sigmake` para construirlas; IDA Free cubre solo x86 y x86-64 y es para uso no comercial. Lumina es un servidor que indexa los metadatos de función por un md5 de la función y omite las funciones de menos de 32 bytes. Ghidra 12.1.4 (Apache-2.0) tiene Function ID: un hash completo sobre mnemónicos y modos de direccionamiento que es "robusto frente a cambios debidos al enlazado", y un hash específico que añade operandos constantes, puntuado por instrucción coincidente, con funciones padre e hijas como desempate; sus bases de datos incluidas cubren solo bibliotecas de Visual Studio, y tú poblas la tuya con tus propios binarios. Binary Ninja 6.0 Krypton (comercial, con edición Free) usa WARP (Apache-2.0): el GUID de función es un UUIDv5 sobre los GUID de los bloques básicos, cada uno un UUIDv5 sobre los bytes del bloque tras poner a cero "todas las instrucciones reubicables" y descartar los NOP, con funciones llamadas, llamantes y adyacentes como restricciones. BinDiff 8 (Apache-2.0) empareja funciones entre dos binarios con un orden fijo de pasos, desde el emparejamiento por hash y los índices MD del flow graph hasta el emparejamiento de secuencias de llamadas, y pondera la similitud a partir de aristas, bloques, instrucciones coincidentes y el índice MD del flow graph. Diaphora 3.4.3 (AGPL-3.0, solo IDA) añade el producto de primos pequeños, donde cada mnemónico se mapea a un primo y una función es el producto, una huella multiconjunto sin orden. radare2 6.2.4 (LGPL-3.0) tiene zignatures (`zg`, `z/`, `zb`) y lee archivos FLIRT `.sig` con `zfs`; rizin 0.9.1 (LGPL-3.0) crea `.pat` o `.sig` a partir de un binario abierto con `Fc` y aplica uno con `Fs`.

IDA y Binary Ninja son cerrados y aquí se describen a partir de su documentación. radare2 y rizin no están instalados en esta máquina, y sus comandos se citan de sus libros y fuentes. Las herramientas que se ejecutaron sobre estos fixtures son `clang`, `ld`, `llvm-objdump`, `otool`, `nm`, `strip` y `dyld_info` de las Command Line Tools, y LIEF 1.0.0, pyelftools 0.33 y pefile 2024.8.26 a través de la sonda. LIEF leyó todos los formatos aquí, incluidos los objetos COFF, que soporta desde 0.17.0, y reportó diez binds y dos rebases en `ledger_main`, los mismos doce fixups. pyelftools leyó solo los archivos ELF. pefile rechazó `main-x86_64.obj` con `PEFormatError: 'DOS Header magic not found.'` y leyó la imagen diminuta.

## Constrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries
python3 code/main.py
npx tsx code/main.ts
```

La salida es un informe JSON con cinco partes. `elf` contiene los recuentos de reubicaciones de los dos objetos, el plan de enlace y la sección dinámica, la PLT y la GOT de `tiny-dyn-x86_64`. `coff` contiene las secciones, reubicaciones, funciones y nombres no definidos de los dos objetos. `pe` contiene las cabeceras, los directorios, los imports, los exports, las reubicaciones base y las llamadas a la IAT de `tiny-x86_64.exe`. `macho` contiene `ledger_main` con sus stubs, chained fixups, filas de fixups y exports, el layout legacy de `ledger_main_nochain`, la dylib y los dos informes de strip. `identification` contiene la verdad, los cuatro métodos con sus puntuaciones y las firmas con sus choques, en `-O0` y `-O2`.

Forma esperada:

```json
{
  "elf": {"linkPlan": {"pltSymbols": ["puts", "printf"], "sizes": {".plt": 48, ".got.plt": 40, ".rela.plt": 48, ".rela.dyn": 48}, "...": "..."}, "tiny-dyn-x86_64": {"...": "..."}},
  "coff": {"main-x86_64.obj": {"...": "..."}},
  "pe": {"imports": [{"dll": "msvcrt.dll", "iat": "0x2040", "...": "..."}], "...": "..."},
  "macho": {"ledger_main": {"flags": "0x200085", "fixupRows": ["__DATA_CONST __got 0x100004000 bind libledger/_grade", "..."], "...": "..."}, "strip": {"...": "..."}},
  "identification": {"O2": {"methods": {"functionStarts": {"recall": "5/5"}, "prologueSub": {"recall": "1/5"}, "...": "..."}, "correctNames": 5}}
}
```

Lee `code/main.py` en este orden:

1. `ElfFile` lee cabeceras, secciones, ambas tablas de símbolos y reubicaciones, y `dynamic_entries()`, `jump_slots()`, `plt_entries()` y `plt0()` leen la imagen enlazada.
2. `plan_dynamic_link()` aplica la Tabla 4.9 y la sección 5.2 a los registros de reubicación de objetos reubicables.
3. `CoffObject` lee la cabecera de archivo, la tabla de secciones, los símbolos de 18 bytes con sus registros auxiliares y las reubicaciones de 10 bytes.
4. `PeImage` lee el stub de MS-DOS, la firma PE, el optional header, los data directories, las secciones y los directorios de import, export y reubicaciones base, y `iat_calls()` decodifica `ff 15`.
5. `MachoFile` lee load commands, segmentos, registros `nlist`, la tabla indirecta de símbolos, stubs, chained fixups, el trie de exports y las reubicaciones del objeto.
6. `FunctionFinder` ejecuta los cuatro buscadores de inicios y `score()` compara cada uno con la verdad.
7. `signatures_from_object()` y `match_signatures()` construyen y aplican las firmas en forma de FLIRT.
8. Las funciones `parse_*` leen el texto de herramienta capturado contra el que comparan los tests.

Más comandos: `python3 code/main.py elf FILE`, `coff FILE`, `pe FILE` y `macho FILE` imprimen un informe. `python3 code/main.py plan OBJECT...` imprime el plan de enlace para cualquier conjunto de objetos ELF. `python3 code/main.py functions STRIPPED UNSTRIPPED OBJECT...` puntúa los buscadores y las firmas sobre otro par de builds propios.

## Úsalo

Usa los lectores en este orden sobre un programa que hayas compilado.

1. Lee las cabeceras y di el formato y la clase: objeto reubicable, ejecutable o biblioteca compartida. El lector rechaza lo que no conoce, y ese rechazo es información.
2. Lista los imports con sus proveedores: `DT_NEEDED` y `.dynsym`, el directorio de imports, o la tabla de imports con chained fixups y `LC_LOAD_DYLIB`. Cada llamada a un nombre de esa lista sale de la imagen.
3. Sigue una llamada a mano hasta su slot. Anota los bytes de la llamada, los bytes del stub o de la PLT, la dirección del slot, la palabra en el archivo y lo que el cargador escribe ahí. Si la palabra del archivo parece basura, decodifícala como fixup antes de llamarla basura.
4. Compara la tabla de símbolos con los exports y los inicios de función. Los nombres que necesita el cargador sobreviven a `strip`. Los que solo necesita un depurador, no. Di a qué grupo pertenecía un nombre que falte.
5. En un build sin símbolos, ejecuta los buscadores que puedas y puntúalos contra el gemelo con símbolos mientras todavía lo tengas. Prefiere las tablas que escribió el enlazador, `LC_FUNCTION_STARTS`, `.pdata` o `.eh_frame`, a los patrones de bytes, y usa los objetivos de llamada para llenar huecos.
6. Construye firmas a partir de tus propios objetos y aplícalas. Registra cada choque y el byte que lo separó. Un nombre que reclamen dos firmas es un desconocido hasta que la cola o un nombre referenciado lo decida.

Guarda el texto capturado de la herramienta junto con los archivos. Cuando cambie la cadena de herramientas, vuelve a capturar, porque un listado cambiado es un fixture cambiado.

## Laboratorio interactivo

### Laboratorio A: la PLT a mano

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/code
python3 -q
```

Ejecuta:

```python
from main import *
elf = load_elf("tiny-dyn-x86_64")
[(e.tag_name, e.text) for e in elf.dynamic_entries()]
elf.plt0()
[(e.symbol, hex(e.address), hex(e.slot), hex(e.slot_initial)) for e in elf.plt_entries()]
[hex(w) for w in elf.got_plt_words()]
```

Antes de cada llamada, calcula la respuesta a partir de los bytes del texto anterior. Luego cambia `IMPORTS` en `build_tiny_dyn_elf.py` a tres nombres, recompila, y predice los nuevos tamaños de `.plt`, `.got.plt` y `.rela.plt` antes de leerlos.

### Laboratorio B: un chained fixup

```python
exe = load_macho("ledger_main")
stub = next(s for s in exe.stubs() if s.symbol == "_puts")
stub.lines()
raw = int.from_bytes(exe.read(stub.slot, 8), "little")
hex(raw), raw >> 63, (raw >> 51) & 0xfff, raw & 0xffffff
[(i.index, i.name, i.library) for i in exe.chained_fixups()["imports"]]
```

Decodifica la palabra de bind en papel primero: el bit de bind, el campo `next` en unidades de cuatro bytes, el ordinal. Luego lee la palabra ocho bytes más adelante y confirma que es el siguiente fixup. Luego lee la última palabra de la cadena en `0x100004058` y explica por qué su `next` es cero.

### Laboratorio C: strip y re-enlace

En el directorio de fixtures, enlaza un programa nuevo contra la dylib totalmente sin símbolos:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/code/fixtures
clang -target arm64-apple-macos -O1 main.c -L. -lledger.stripped -Wl,-rpath,@executable_path -o /tmp/relinked
nm /tmp/relinked | grep ' U '
dyld_info -exports libledger.stripped.dylib
```

El enlace tiene éxito con una biblioteca cuyo `LC_SYMTAB` está vacío, porque el enlazador lee el trie de exports. Luego ejecuta `python3 ../main.py macho libledger.stripped.dylib` y compara `symtab`, `exports` y `functionStarts`. Luego quita los símbolos del build estático con `-N` y mira qué imprime todavía `dyld_info -function_starts`.

### Laboratorio D: el choque

```python
from main import *
stripped = load_macho("static-arm64-O2.stripped")
sigs = signatures_from_object(load_macho("ledger-arm64-O2.o"))
[s.pat_line() for s in sigs]
starts = FunctionFinder(stripped).function_starts()
match_signatures(sigs, stripped, starts)
```

Lee los dos registros de choque. Luego construye las firmas a partir de `ledger-arm64-O0.o`, hazlas coincidir contra `static-arm64-O0.stripped`, y explica a partir de las líneas `.pat` por qué no ocurre ningún choque en `-O0`. Luego acorta `PATTERN_LENGTH` a 16 y cuenta cuántas funciones chocan.

## Laboratorio de práctica

Decodifica las tablas de enlazado legacy y añade el buscador de PE.

Requisitos:

- Decodifica los flujos de opcodes de rebase, bind y lazy bind `LC_DYLD_INFO_ONLY` de `ledger_main_nochain` en filas con segmento, sección, dirección, tipo y objetivo, e haz que sean iguales a las 21 filas del texto capturado `dyld_info -fixups`.
- Añade un program header `PT_GNU_RELRO` y un `DT_FLAGS` con `DF_BIND_NOW` a `build_tiny_dyn_elf.py`, mueve `.got.plt` dentro del rango cubierto, y haz que `llvm-objdump -p` muestre la nueva cabecera. Di en el README de fixtures qué parte del RELRO completo reproduce esto y qué parte solo puede hacer glibc.
- Escribe un lector `.pdata` para una imagen PE32+ y un buscador de funciones que use las direcciones begin de `RUNTIME_FUNCTION`. Construye un objeto con `clang -target x86_64-pc-windows-msvc -c` sin `-fno-asynchronous-unwind-tables`, lee sus reubicaciones `.pdata` y di cuáles de sus funciones son funciones hoja que la tabla omite.
- Escribe un test para cada lector que compare con texto de herramienta capturado.

Éxito significa que `python3 code/main.py macho ledger_main_nochain` imprima las mismas 21 filas de fixup que imprime `dyld_info`, que el ELF diminuto lleve un `PT_GNU_RELRO` que `llvm-objdump` liste, y que el buscador `.pdata` nombre las funciones que pueda y liste las funciones hoja que no pueda.

## Artefacto de la lección

Esta lección incluye `outputs/skill-linking-loading-and-stripped-binaries.md`. Úsalo para convertir un programa que compilaste en una lista de sus imports con sus proveedores, una llamada rastreada hasta el slot que llena el cargador, una indicación de qué eliminó `strip` y qué sobrevivió, y una recuperación puntuada de inicios y nombres de función en un build sin símbolos. Requiere el gemelo con símbolos como verdad de referencia, un listado de herramienta capturado para cada afirmación, y un registro de cada choque.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries
python3 code/main.py
npx tsx code/main.ts
python3 code/tests/test_main.py
```

La verificación debe demostrar:

- la sección dinámica de `tiny-dyn-x86_64` coincide con `llvm-objdump -p` etiqueta por etiqueta, y `DT_FLAGS_1` lleva `DF_1_PIE`
- los dos registros `R_X86_64_JUMP_SLOT` coinciden con `llvm-objdump -R` y nombran `puts` y `exit`
- PLT0 hace push de GOT+8 y salta a través de GOT+16, cada entrada lee su slot y hace push de su índice, y cada slot contiene la dirección de su propio `pushq`
- las secciones y los program headers del ELF diminuto coinciden con `llvm-objdump -h -p`
- los registros de reubicación de los dos objetos ELF coinciden con `llvm-objdump -r`
- el plan de enlace encuentra dos símbolos de PLT, cuatro llamadas directas, dos reubicaciones relativas y los tamaños de la imagen diminuta
- la tabla de secciones COFF, los 37 registros de símbolos con sus registros auxiliares y las reubicaciones coinciden con `llvm-objdump -h -t -r`, y `/16` se resuelve a `.llvm_addrsig`
- los tres registros COFF `REL32` de `ledger` están en los tres offsets ELF `PC32`
- las cabeceras PE, `DllCharacteristics` y los data directories coinciden con `llvm-objdump -p`
- el directorio de imports, las entradas hint/nombre y la IAT coinciden con `llvm-objdump` y `pefile`, y la IAT es igual a la lookup table antes del enlazado
- el directorio de exports y la reubicación base `DIR64` se decodifican, y el puntero reubicado nombra el string "linked by hand"
- `ff 15` en el RVA `0x100b` se resuelve al slot de la IAT de `puts`
- los flags de Mach-O, los 19 nombres de load commands y las dos bibliotecas coinciden con `otool`
- los siete stubs se decodifican a los ocho slots `__got` y la tabla indirecta de símbolos coincide con `otool -Iv`
- la cabecera de chained fixups coincide con `llvm-objdump --macho --chained-fixups`
- el recorrido de la cadena reproduce las doce palabras crudas de `dyld_info -fixup_chain_details`
- las filas de fixups y la tabla de imports coinciden con `dyld_info -fixups` y `-imports`
- el trie de exports coincide con `dyld_info -exports` para la dylib y para su copia sin símbolos
- `nm_lines()` es igual a `nm -m` para el ejecutable y su copia sin símbolos
- `strip` eliminó `_main`, `_fns` y `_names`, conservó nueve nombres y un stab `radr://5614542`, y el programa sin símbolos imprime la misma salida
- el layout legacy tiene `LC_DYLD_INFO_ONLY`, siete punteros perezosos y rebases hacia `__stub_helper`
- las reubicaciones del objeto arm64 coinciden con `llvm-objdump -r`
- `LC_FUNCTION_STARTS` recupera cinco de cinco en ambos niveles y es igual a `nm` y `dyld_info -function_starts`
- el barrido `sub sp` encuentra cinco de cinco en `-O0` y uno de cinco en `-O2`, y el barrido de frame `stp` no encuentra ninguno
- los objetivos `bl` más la entrada `LC_MAIN` recuperan cinco de cinco
- las firmas nombran las cinco funciones en ambos niveles y registran el choque `grade` separado por el byte 44
- el CRC16 de "123456789" es `0x6e90`, y los ocho bytes bajo el par de cargas a la GOT de `main` son variantes
- cada byte de objeto no variante es igual al byte enlazado
- la demo y los datos de la figura reportan las mismas direcciones, y el módulo del sitio incrusta los mismos datos en ES5

## Modos de fallo en producción

| Fallo | Qué reporta la herramienta débil | Qué debe demostrar el análisis |
|---|---|---|
| Un `bl` o `call` cae en un stub | "llama a una función sin nombre en 0x694" | los bytes del stub, el slot que carga y el import que enlaza ese slot |
| Una palabra de GOT leída del archivo | "puntero corrupto 0x8010000000000007" | el bit 63 es bind, `next` es 2, el ordinal 7 es `_puts` de la biblioteca 2 |
| `PLT32` en un objeto | "toda llamada pasa por la PLT" | los símbolos definidos se reducen a una distancia directa, solo los no definidos tienen entrada |
| RELRO parcial leído como completo | "la GOT es de solo lectura" | los slots `.got.plt` tras los tres reservados quedan fuera de `PT_GNU_RELRO` sin `-z now` |
| `REL32` COFF comparado con el `PC32` ELF | "el build de Windows tiene reubicaciones distintas" | mismos offsets, el `-4` vive en el addendo del ELF y en el campo del COFF |
| IAT leída antes de la carga | "los imports apuntan a strings" | la IAT es igual a la lookup table hasta que el cargador enlaza, y los strings son entradas hint/nombre |
| Una dylib sin símbolos | "sin símbolos, nada exportado" | el trie de exports y `LC_FUNCTION_STARTS` listan todas las funciones |
| `nm` en un ejecutable sin símbolos | "una función" | `LC_FUNCTION_STARTS` lista cinco inicios, nueve bytes de largo |
| Un barrido de prólogo en `-O2` | "una función" | cuatro funciones hoja no tienen frame, los objetivos de llamada y la tabla de inicios las encuentran |
| Dos funciones comparten 36 bytes | "grade_label es grade" | el byte de cola en 44 y las longitudes 60 y 72 separan el choque |
| Una herramienta ejecutada en el build de otra máquina | los números de este texto | vuelve a capturar cada listado desde tus propios fixtures |

## Regla operativa

Sigue cada llamada externa desde el sitio de llamada hasta el slot que llena el cargador, y decodifica la palabra de ese slot como lo define el formato antes de llamarla una dirección. Haz strip solo después de haber registrado lo que el cargador todavía necesita. Recupera los inicios de función a partir de las tablas que escribió el enlazador antes de barrer por bytes, puntúa cada buscador contra un gemelo con símbolos, y registra cada choque de firma con el byte que lo separó.

## Lectura adicional

- [System V gABI, capítulo 5: Program Loading and Dynamic Linking](https://www.sco.com/developers/gabi/latest/ch5.dynamic.html)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement: sección 5.2 y Tabla 4.9](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Drepper, "How To Write Shared Libraries", versión 4.1.2](https://akkadia.org/drepper/dsohowto.pdf)
- [Drepper, "ELF Symbol Versioning"](https://akkadia.org/drepper/symbol-versioning)
- [Jelinek, "Little hardening DSOs/executables against exploits", lista de binutils, 2004-01-06](https://www.sourceware.org/ml/binutils/2004-01/msg00070.html)
- [Taylor, "Linker relro", 2008](https://www.airs.com/blog/archives/189)
- [commit de binutils bd7ab16b: PLT32 para llamadas, 2018-02-13](https://gnu.googlesource.com/binutils-gdb/+/bd7ab16b4537788ad53521c45469a1bdae84ad4a) y [LLVM D43383](https://reviews.llvm.org/D43383)
- [GNU Binutils: strip](https://sourceware.org/binutils/docs/binutils/strip.html) y [llvm-objcopy](https://llvm.org/docs/CommandGuide/llvm-objcopy.html)
- [Microsoft, PE Format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- [Referencia de la instrucción CALL, FF /2](https://www.felixcloutier.com/x86/call)
- [Apple, mach-o/loader.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h) y [mach-o/nlist.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/nlist.h)
- [Apple dyld, mach-o/fixup-chains.h](https://github.com/apple-oss-distributions/dyld/blob/main/include/mach-o/fixup-chains.h)
- [Apple ld64, stub_arm64.hpp](https://github.com/apple-oss-distributions/ld64/blob/main/src/ld/passes/stubs/stub_arm64.hpp)
- [Notas de la versión de Xcode 13: chained fixups](https://developer.apple.com/documentation/xcode-release-notes/xcode-13-release-notes) y [sesión de WWDC22 110362, "Link fast: Improve build and launch times"](https://developer.apple.com/videos/play/wwdc2022/110362/)
- [strip(1)](https://keith.github.io/xcode-man-pages/strip.1.html), [ld(1)](https://keith.github.io/xcode-man-pages/ld.1.html) y [dyld(1)](https://keith.github.io/xcode-man-pages/dyld.1.html)
- [Hex-Rays, IDA F.L.I.R.T. Technology: In-Depth](https://docs.hex-rays.com/core/flirt/concepts/ida-f.l.i.r.t.-technology-in-depth) y [Lumina overview](https://docs.hex-rays.com/add-ons/lumina/overview)
- [Ayuda de Ghidra Function ID](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/FunctionID/src/main/help/help/topics/FunctionID/FunctionID.html) y [patrones de inicio de función AARCH64](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/AARCH64/data/patterns/AARCH64_LE_patterns.xml)
- [Vector 35, WARP](https://github.com/Vector35/warp) y [guía de Binary Ninja WARP](https://docs.binary.ninja/guide/warp.html)
- [Manual de BinDiff](https://www.zynamics.com/bindiff/manual/) y [código fuente de BinDiff](https://github.com/google/bindiff)
- [Diaphora](https://github.com/joxeankoret/diaphora)
- [rizin pat.c, el parser .pat](https://github.com/rizinorg/rizin/blob/dev/librz/sign/pat.c), [radare2 flirt.c](https://github.com/radareorg/radare2/blob/master/libr/anal/flirt.c) y [libro de radare2: Zignatures](https://book.rada.re/signatures/zignatures.html)
- [Andriesse et al., "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse) y [Andriesse, Slowinska, Bos, "Compiler-Agnostic Function Detection in Binaries" (EuroS&P 2017)](https://danielandriesse.com/papers/eurosp-2017.pdf)
- [Bao et al., ByteWeight (USENIX Security 2014)](https://www.usenix.org/conference/usenixsecurity14/technical-sessions/presentation/bao) y [Shin, Song, Moazzezi, "Recognizing Functions in Binaries with Neural Networks" (USENIX Security 2015)](https://www.usenix.org/conference/usenixsecurity15/technical-sessions/presentation/shin)
- [Registro de cambios de LIEF](https://lief.re/doc/latest/changelog.html), [pyelftools](https://github.com/eliben/pyelftools) y [pefile](https://github.com/erocarrera/pefile)