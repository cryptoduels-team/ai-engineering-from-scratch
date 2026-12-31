# Más allá del código nativo: Python, JVM, .NET y bytecode de WebAssembly

> Un archivo de bytecode es un programa más las notas que el compilador toma sobre él, y esta lección construye los lectores que muestran cuáles de esas notas conserva cada contenedor.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript, Java, C#, texto de WebAssembly
**Prerrequisitos:** Fase 13 · 32 (ELF desde cero), 33 (desensamblado y flujo de control)
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Leer la cabecera de 16 bytes `.pyc` de PEP 552 y deserializar el objeto de código sin el módulo `marshal`, para archivos escritos por cuatro versiones del intérprete.
- Analizar un archivo de clase JVM según el capítulo 4 de la JVMS: constant pool, campos, métodos, el atributo `Code` y las tablas que `javac -g` añade.
- Desensamblar los opcodes de la JVM en `Ledger.class` y contrastar el listado con `javap -c` en cuatro compilaciones del mismo fuente.
- Leer un módulo de WebAssembly sección por sección, decodificar cada cuerpo de función y contrastar el resultado con `wasm-objdump -d`.
- Recorrer los metadatos ECMA-335 de un ensamblado .NET desde el data directory de PE hasta las filas `MethodDef` y el CIL de cada método, verificado contra la biblioteca lectora que usa ILSpy.
- Medir, para una función en cinco contenedores, qué nombres, tipos y estructura de control conserva cada formato y qué pierde.

## El problema

Compilaste `ledger.py` y encontraste `ledger.cpython-314.pyc` en `__pycache__`. Le preguntaste a un agente qué contiene el archivo. El agente ejecutó un descompilador. La herramienta imprimió `Unsupported opcode` y una línea que decía `# WARNING: Decompyle incomplete`. El agente concluyó que el archivo estaba ofuscado.

El archivo no estaba ofuscado. Sus dos primeros bytes son `2b 0e`, la palabra little-endian 3627. Ese es el número que escribe CPython 3.14, y las tablas de opcodes del descompilador se detienen en 3.13. La herramienta estaba desactualizada. El agente no leyó la cabecera, así que no pudo distinguir la diferencia.

La lección 33 mostró lo que pierde el código nativo: los nombres de los parámetros, los tipos y el `switch` que terminó siendo una jump table. Los contenedores de bytecode pierden menos, y cada uno pierde algo distinto. Un pyc conserva todos los nombres de las variables y ningún tipo. Un archivo de clase conserva los tipos y conserva los nombres locales solo cuando se lo pides. Un módulo Wasm conserva la estructura de control y descarta los nombres salvo que una sección custom los lleve. Un ensamblado .NET conserva los nombres de los parámetros en una tabla y deja los nombres locales a un archivo aparte. No puedes juzgar la salida de un descompilador en ninguno de ellos hasta que sepas qué notas tenía el contenedor desde el principio.

Esta lección construye cuatro lectores en la biblioteca estándar de Python. Cada uno lee el contenedor desde su primer byte, lista una función y se verifica contra la herramienta del propio formato sobre fixtures que construiste. La última sección pone `grade` de `ledger` lado a lado en los cinco contenedores.

```figure
re-43-five-containers
```

## La cabecera del pyc son cuatro palabras

PEP 552 define la cabecera como cuatro palabras de 32 bits. La primera es el magic number. La segunda es un campo de bits. El bit 0 activo significa que el archivo se basa en hash. El bit 1 activo significa `check_source`: el intérprete calcula el hash del fuente en el import y lo compara. Con el bit 0 a cero, las palabras tres y cuatro son el mtime del fuente y el tamaño del fuente. Con el bit 0 activo, guardan un SipHash de 64 bits del fuente.

El magic number vive en `Include/internal/pycore_magic_number.h`. Su regla desde 3.11 es que Python 3.n empieza en 2900 + 50n, y cada cambio de bytecode dentro de un ciclo de release suma uno. El token almacenado es el número de 16 bits seguido de `\r\n`, así que un pyc abierto en modo texto recibe un magic incorrecto. Los valores finales son 3495 para 3.11, 3531 para 3.12, 3571 para 3.13, 3627 para 3.14 y 3666 para 3.15. Python 3.15.0 se lanzó el 2026-10-09 y no está instalado en la máquina que construyó estos fixtures, así que su número sale del archivo de cabeceras y no de un archivo aquí.

Los fixtures guardan dos archivos pyc por intérprete. `compile_pyc.py` los escribió con `py_compile.compile(..., dfile="ledger.py")` para que el nombre de archivo almacenado sea `ledger.py` y no la ruta de la máquina de compilación. Los primeros 16 bytes de los archivos de 3.14:

```text
checked-hash   2b 0e 0d 0a  03 00 00 00  c7 16 c7 fc c5 1d 81 01
timestamp      2b 0e 0d 0a  00 00 00 00  8d 60 cf 6a  f1 01 00 00
```

Lee la cabecera del timestamp palabra por palabra. `03 00 00 00` o `00 00 00 00` es la palabra de flags. `8d 60 cf 6a` es 0x6acf608d = 1791975565, el mtime de `ledger.py` cuando se construyó el archivo. `f1 01 00 00` es 497, el tamaño del fuente. El archivo con hash verificado lleva en cambio flags 3 y ocho bytes de hash. Los cuatro intérpretes coinciden en todo lo de la cabecera excepto en la palabra mágica:

| Intérprete | Bytes mágicos | Palabra | Bytes del archivo | `grade.co_code` bytes | `grade` instrucciones |
|---|---|---|---|---|---|
| 3.11.14 | `a7 0d 0d 0a` | 3495 | 1054 | 80 | 31 |
| 3.12.12 | `cb 0d 0d 0a` | 3531 | 937 | 62 | 26 |
| 3.13.12 | `f3 0d 0d 0a` | 3571 | 943 | 70 | 26 |
| 3.14.6 | `2b 0e 0d 0a` | 3627 | 965 | 96 | 35 |

`read_pyc_header()` en `code/main.py` devuelve estos campos y nombra la versión a partir de la palabra. `importlib.util.MAGIC_NUMBER` da los mismos cuatro bytes para el intérprete en ejecución. `python3 code/main.py compare` compila el fuente con cada `python3.11` hasta `python3.15` que encuentre en `PATH`. Para cada uno imprime la cabecera que ve nuestro lector junto a los hechos que ese intérprete reporta sobre sí mismo.

## Marshal escribe el objeto de código campo por campo

El byte 16 de cada fixture es `e3`. Eso es `0x80 | ord('c')`: el tipo de marshal para un objeto de código con `FLAG_REF` activo, que le dice al lector que recuerde el objeto para referencias `r` posteriores. La documentación de marshal dice que el formato no está documentado a propósito y que los objetos de código no son compatibles entre versiones. Ambas afirmaciones son ciertas, y el formato sigue siendo lo bastante pequeño para leerse. `Python/marshal.c` lista los códigos de tipo: `N` None, `i` un int de 32 bits, `s` bytes, `z` y `Z` cadenas ASCII cortas, `(` y `)` tuplas, `c` un objeto de código, `r` una referencia inversa. Los contenedores reservan su ranura de referencia antes que sus hijos, así que el lector hace lo mismo.

`w_complex_object()` escribe un objeto de código en un orden fijo. De 3.11 a 3.15 es `argcount`, `posonlyargcount`, `kwonlyargcount`, `stacksize`, `flags` como ints de 32 bits, luego `code`, `consts`, `names`, `localsplusnames`, `localspluskinds`, `filename`, `name`, `qualname` como objetos, luego `firstlineno`, y luego `linetable` y `exceptiontable`. Decodifica a mano el objeto de código del módulo del archivo de 3.14 desde el byte 17:

```text
00 00 00 00   argcount 0
00 00 00 00   posonlyargcount 0
00 00 00 00   kwonlyargcount 0
01 00 00 00   stacksize 1
00 00 00 00   flags 0
f3 22 00 00 00   tipo 's' con FLAG_REF, siguen 34 bytes de co_code
80 00  52 06  74 00  52 01  17 00  74 01 ...
```

Los bytes de código son dos por instrucción: `80 00` es `RESUME 0`, `52 06` es `LOAD_CONST 6`, `74 00` es `STORE_NAME 0`, y `17 00` es `MAKE_FUNCTION`. El listado de 3.14 en los fixtures imprime las mismas cinco sentencias a nivel de módulo. Después de `code` vienen las constantes, que guardan los cuatro objetos de código anidados, y después de ellas `names`: `('LABELS', 'percent_change', 'grade', 'total', 'grade_label')`.

`Unmarshaller` en `code/main.py` lee este layout y el más antiguo que usaban 3.9 y 3.10, donde `nlocals`, `varnames`, `freevars` y `cellvars` eran campos separados. Construye un `CodeObject` con los mismos nombres de atributos que tiene el objeto real. `varnames` filtra `localsplusnames` por el bit `CO_FAST_LOCAL` de `localspluskinds`. Para `grade` en cada uno de los cuatro archivos devuelve `('score', 'bucket')`, `firstlineno` 10 y un `linetable` no vacío. La prueba `test_unmarshaller_agrees_with_the_running_interpreter` compara cada campo con `marshal.loads()` sobre el archivo que escribió el intérprete en ejecución. Los otros tres archivos son legibles por nuestro código e ilegibles por `marshal` bajo este intérprete.

## Cuatro intérpretes, cuatro bytecodes para grade

La documentación de dis lleva en cada versión una advertencia: el bytecode es un detalle de implementación de CPython y no se garantiza que se mantenga igual. Los fixtures muestran qué significa eso para once líneas de Python. `python3.1N -m dis ledger.py` se capturó para cada intérprete.

En 3.11 `grade` empieza así:

```text
 11           2 LOAD_FAST                0 (score)
              4 LOAD_CONST               1 (10)
              6 BINARY_OP                2 (//)
             10 STORE_FAST               1 (bucket)
 12          12 LOAD_FAST                1 (bucket)
             14 LOAD_CONST               2 (9)
             16 COMPARE_OP               5 (>=)
             22 POP_JUMP_FORWARD_IF_FALSE     2 (to 28)
```

`BINARY_OP` está en el offset 6 y la siguiente instrucción en 10. Los dos bytes que hay entre ellos son una entrada de inline cache de PEP 659, el intérprete adaptativo especializado. `COMPARE_OP` en 16 va seguido de 22, así que le pertenecen dos entradas de caché. Las cachés están ocultas salvo que pases `show_caches=True`. 3.12 sustituye `LOAD_CONST` más `RETURN_VALUE` por `RETURN_CONST`, renombra el salto a `POP_JUMP_IF_FALSE` y reduce `grade` de 80 a 62 bytes. 3.13 imprime etiquetas `L1` a `L4` en lugar de offsets y da la opción de CLI `-C` para las cachés y `-O` para los offsets. 3.14 vuelve a eliminar `RETURN_CONST`, añade `LOAD_SMALL_INT` y `LOAD_FAST_BORROW`, e inserta `NOT_TAKEN` tras cada salto condicional:

```text
 12         20       LOAD_FAST_BORROW         1 (bucket)
            22       LOAD_SMALL_INT           9
            24       COMPARE_OP             188 (bool(>=))
            26       CACHE                    0 (counter: 0)
            28       POP_JUMP_IF_FALSE        3 (to L1)
            30       CACHE                    0 (counter: 0)
            32       NOT_TAKEN
```

El listado `-C -O` muestra 13 entradas `CACHE` dentro de `grade`: cinco tras `BINARY_OP`, una tras cada `COMPARE_OP`, una tras cada `POP_JUMP_IF_FALSE`. El fixture adaptativo muestra para qué sirven las cachés. Tras 200 llamadas, `dis.dis(grade, adaptive=True)` imprime `RESUME_CHECK` y `COMPARE_OP_INT` donde el listado simple tenía `RESUME` y `COMPARE_OP`, y `total` muestra `FOR_ITER_LIST`, `BINARY_OP_ADD_INT` y `JUMP_BACKWARD_NO_JIT`. Las formas especializadas viven en los mismos bytes `co_code`. Un pyc nunca las contiene, porque la especialización ocurre en memoria.

Esta es la razón por la que los descompiladores tienen techos de versión. uncompyle6 3.9.3 declara que acepta bytecode desde Python 1.0 hasta 3.8. decompyle3 3.9.3 lee 3.7 y 3.8. xdis 6.3.0, el desensamblador multi-versión que está detrás de ambos, lee hasta 3.13. pycdc tiene tablas de opcodes hasta `python_3_13.cpp` en su archivo de build, y ante un opcode desconocido imprime `Unsupported opcode` y marca la salida como incompleta. PyLingual afirma cubrir toda versión publicada desde 3.6 y usa intérpretes de 3.8 a 3.15 para recompilar y verificar su propia salida. Para un archivo de 3.14, los tres primeros se niegan o fallan, y solo los dos últimos aplican. Lee la palabra mágica antes de elegir una herramienta.

## El archivo de clase guarda un diccionario de sí mismo

La JVMS de Java SE 25, sección 4.1, da el layout como una estructura: `magic`, `minor_version`, `major_version`, `constant_pool_count`, el constant pool, `access_flags`, `this_class`, `super_class`, interfaces, campos, métodos, atributos. La magia es `0xCAFEBABE`. Una máquina virtual de Java SE 25 acepta versiones mayores de 45 a 69, y una minor de 65535 marca un archivo de funcionalidad en preview. Los primeros diez bytes de `Ledger-g.class` son `ca fe ba be 00 00 00 41 00 5e`: la major 65 es Java 21, y `0x5e` = 94 es el conteo del constant pool. `Ledger-jdk25.class`, compilado con javac 25.0.2 desde el mismo fuente, empieza `ca fe ba be 00 00 00 45`: major 69.

El constant pool es donde el archivo de clase guarda su propio diccionario. La entrada `#13` en el build `-g` es un `Methodref` que apunta a la clase `#8` y a nombre-y-tipo `#14`. Seguir los índices da `Ledger.grade:(I)I`, que es exactamente lo que `javap -v` imprime tras `//`. El descriptor `(I)I` es un parámetro `int` y un resultado `int`. `([I)I` sobre `total` dice que el parámetro es un arreglo `int`. Cada método, campo y clase que el código toca tiene una entrada así, y el verifier de la sección 4.10 rechaza un archivo cuyas instrucciones no concuerden con ellas. La clase `ClassFile` en `code/main.py` lee los 17 tags de constantes de la tabla 4.4 y trata un `Long` o `Double` como dos ranuras. Lanza error ante un tag desconocido y ante bytes después del último atributo.

Los atributos cuelgan de la clase, de cada campo, de cada método y del atributo `Code` mismo. La JVMS dice que la máquina virtual debe ignorar los atributos que no conoce, y por eso las tablas de debug se pueden añadir o quitar sin cambiar el cuerpo de un método. El manual de javac dice que `-g` genera toda la información de depuración, incluidas las variables locales, que el modo por defecto genera solo números de línea y el archivo fuente, y que `-g:none` no genera nada. Las tres compilaciones lo miden:

| Build | Bytes | Conteo del constant pool | `LineNumberTable` | `LocalVariableTable` | `SourceFile` | `grade` bytes de código |
|---|---|---|---|---|---|---|
| `javac -g` | 1832 | 94 | 7 métodos | 6 métodos | sí | 50 |
| `javac` | 1581 | 82 | 7 métodos | ninguno | sí | 50 |
| `javac -g:none` | 1404 | 79 | ninguno | ninguno | no | 50 |

Los 50 bytes de código de `grade` son idénticos en los tres archivos, y la prueba lo verifica. Lo que `-g` añade para `grade` es una fila `LocalVariableTable`: start 0, length 50, slot 0, nombre `score`, descriptor `I`. Sin ella un descompilador ve el slot 0 de tipo `int` y tiene que inventarse un nombre. `StackMapTable` se queda en todos los builds porque el verifier lo necesita, y el atributo `BootstrapMethods` se queda porque `main` concatena cadenas a través de `invokedynamic`.

## Decodifica tableswitch a mano

El capítulo 6 de la JVMS define cada instrucción como un byte de opcode y los operandos que ese opcode nombra. Los offsets de salto son valores con signo de 16 bits relativos a la dirección del opcode de salto, lo que difiere de x86-64, donde el desplazamiento es relativo a la instrucción siguiente. `tableswitch` y `lookupswitch` empiezan con cero a tres bytes de padding para que sus operandos de 32 bits comiencen en una dirección múltiplo de cuatro.

Los bytes de `grade` desde el pc 4 en `Ledger-g.class`:

```text
aa                 tableswitch en pc 4
00 00 00           padding hasta pc 8
00 00 00 2c        default: 4 + 44 = 48
00 00 00 06        low 6
00 00 00 0a        high 10
00 00 00 2a        case 6:  4 + 42 = 46
00 00 00 28        case 7:  4 + 40 = 44
00 00 00 26        case 8:  4 + 38 = 42
00 00 00 24        case 9:  4 + 36 = 40
00 00 00 24        case 10: 4 + 36 = 40
```

Treinta y seis bytes, una instrucción, y todo el `switch (score / 10)` con su caso compartido para 9 y 10. El build nativo del mismo `switch` en la lección 33 necesitaba una verificación de límites, un `lea`, un `movslq`, un `add`, un salto indirecto y cinco reubicaciones en otra sección. Aquí los objetivos están dentro de la instrucción, y también el hecho de que pertenecen juntos.

`disassemble_jvm()` cubre los 202 opcodes definidos con el ancho de sus operandos, sigue la regla de padding y renderiza los operandos como lo hace `javap`. `compare_with_javap()` parsea el texto `javap -c -p` capturado, incluido el bloque `tableswitch` multilínea, y verifica offset, mnemónico y operando de cada instrucción. Las cuatro compilaciones coinciden en 108 de 108 instrucciones. La prueba `test_branch_offsets_are_relative_to_the_branch_instruction` comprueba que `ifne` en el pc 1 cae en 6, `if_icmpge` en 13 cae en 33 y `goto` en 30 vuelve a caer en 10.

radare2 6.2.4, compilado desde el código fuente para estas lecciones, lee el mismo archivo. `rabin2 -I` reporta `arch java`, `lang java 21`, `linenum true` y `lsyms true`, que es su lectura de la versión y de las dos tablas de debug. `pd 14 @ sym.Ledger.grade` imprime el `tableswitch` con flechas hacia sus cinco objetivos. También imprime `Unable to parse code attribute: 2` sobre este archivo, lo que es una limitación que la propia herramienta nombra y una razón para mantener `javap` como oracle. Los descompiladores para este formato son maduros en comparación con Python. CFR 0.152 tiene licencia MIT. Procyon 0.6.0 y Vineflower 1.12.0 son Apache-2.0, y Vineflower es un fork de Fernflower con soporte de Java 21. Fernflower en sí vive dentro del repositorio de IntelliJ Community. JADX 1.5.6 cubre el formato DEX de Android, y JD-GUI tuvo su última versión en 2019. Harrand, Soto-Valero, Monperrus y Baudry midieron ocho de ellos en 2020. El mejor produjo salida sintácticamente correcta en el 84 por ciento de las clases y semánticamente equivalente en el 78 por ciento. Su meta-descompilador recuperó el 37,6 por ciento de las clases que ninguna herramienta sola resolvía. Los tipos, los nombres y las pilas verificadas hacen que el formato sea descompilable. No hacen que ningún descompilador sea completo.

## Un módulo Wasm es una lista de secciones

La especificación core define un módulo como el preámbulo `00 61 73 6d 01 00 00 00`, la cadena `\0asm` y la versión 1, seguidas de secciones. Cada sección es un byte de id, un tamaño `u32` en LEB128 y su contenido. Los ids del 1 al 13 son las secciones conocidas, cada una a lo sumo una vez y en orden. El id 0 es una sección custom con nombre, permitida en cualquier lugar. Todos los enteros son LEB128, así que `e4 00` es 100 y `80 08` es 1024. `wasm-objdump -h` sobre `ledger.wasm` lista siete secciones, y `WasmModule` encuentra las mismas siete con los mismos offsets de payload:

| Sección | Payload | Cantidad | Qué guarda para ledger |
|---|---|---|---|
| Type | 10 a 26 | 3 | `(i32) -> nil`, `(i32, i32) -> i32`, `(i32) -> i32` |
| Import | 28 a 39 | 1 | `env.log` con tipo 0 |
| Function | 41 a 46 | 4 | índice de tipo para cada función definida |
| Memory | 48 a 51 | 1 | una página, sin máximo |
| Export | 53 a 110 | 5 | `memory` y los cuatro nombres de función |
| Code | 113 a 271 | 4 | cuerpos de 23, 63, 44 y 23 bytes |
| Data | 273 a 290 | 1 | `F\0D\0C\0B\0A\0` en el offset 1024 |

La separación entre las secciones Function y Code existe para que un navegador pueda empezar a compilar antes de que llegue el archivo completo. Cada entrada de código es un tamaño, un vector de declaraciones de locales y una expresión. Para `grade` el vector de locales es `01 7f`: un grupo de un `i32`. Eso es `bucket`, con su tipo y sin su nombre.

El flujo de control es estructurado por construcción. La especificación dice que los saltos solo pueden apuntar a construcciones `block`, `loop` o `if` que las envuelvan. Las etiquetas se indexan por profundidad de anidamiento. `br_table` realiza un salto indirecto a través de un operando que indexa una lista de etiquetas. Decodifica el switch de `grade` en el offset de archivo `0xa3`:

```text
0e                  br_table
0b                  siguen 11 etiquetas
04 04 04 04 04 04   buckets 0 a 5: etiqueta 4, el bloque más externo, devuelve 0
03 02 01 00         buckets 6, 7, 8, 9: etiquetas 3, 2, 1, 0
00                  bucket 10: etiqueta 0, compartida con 9
04                  etiqueta default 4
```

Cada etiqueta es una profundidad. La etiqueta 0 es el `block` más interno, y el código después de su `end` es `i32.const 4` seguido de `br 4` para salir del bloque de resultado. Las seis instrucciones `block` antes de la tabla, las once etiquetas y las cinco instrucciones `br` después de ella son todo el `switch`, y un validador rechaza cualquier salto que se salga de la estructura. `disassemble_wasm()` sigue la profundidad para que el listado indenté como `wasm-objdump`, cubre cada opcode de un byte desde `unreachable` hasta `i64.extend32_s`, y coincide con el `wasm-objdump -d` capturado en 77 de 77 instrucciones en ambos builds.

Los nombres son lo único que descarta un módulo simple. `wasm-objdump` sigue imprimiendo `<grade>` porque la sección Export mapea esa cadena al índice de función 2, y el lector hace lo mismo. Los nombres locales no existen en ningún lugar del archivo de 290 bytes. `wat2wasm --debug-names` añade una sección custom llamada `name` con subsecciones para el nombre del módulo, los nombres de función y los nombres locales. El archivo crece a 425 bytes. El lector encuentra `{0: 'score', 1: 'bucket'}` para la función 2 y `{0: 'values', 1: 'count', 2: 'sum', 3: 'i'}` para la función 3. `wasm-strip` vuelve a quitar la sección. El repositorio tool-conventions describe dos portadores más. DWARF puede incrustarse como secciones custom `.debug_*`. Una sección custom `sourceMappingURL` puede apuntar a un source map cuyos números de columna son offsets de bytes dentro del binario.

El tooling cambió durante 2026. wabt 1.0.42, lanzado el 2026-09-15, eliminó `wasm-decompile`, y el build de Homebrew en esta máquina tiene exactamente las once herramientas restantes. wasm-tools 1.261.0 provee `print`, `objdump` y `demangle`. Binaryen version_133 provee `wasm-dis`. radare2 6.2.4 también lee el módulo. Su `rabin2 -I` dice `arch wasm`. Su símbolo para `grade` empieza en `0x8e`, donde comienza el vector de locales, mientras que `wasm-objdump` etiqueta la función en `0x8b`, donde empieza su campo de tamaño. Su listado usa los mnemónicos más antiguos `get_local`, `set_local` y `brtable 11 4 4 ...` con el conteo de etiquetas impreso. Los bytes son los mismos en las tres herramientas y las grafías difieren, así que una comparación debe nombrar la herramienta con la que se capturó. La investigación para esta lección no encontró ningún módulo de procesador de WebAssembly en el directorio de procesadores de Ghidra, y ese listado no se leyó por completo. El plugin de terceros ghidra-wasm-plugin v2.4.0 apunta a Ghidra 12.0. La especificación misma es un documento vivo. La página del W3C para `wasm-core-2` es un Candidate Recommendation Draft del 13 de octubre de 2026 cuyo resumen describe la release 3.0, y el borrador de los editores lleva la misma fecha.

## Los metadatos ECMA-335 son la base de datos del propio programa

Un ensamblado .NET es un archivo PE. `LedgerNet.dll` empieza con `MZ`, tiene tres secciones llamadas `.text`, `.rsrc` y `.reloc`, y declara la máquina `0x14c` porque el compilador emitió código neutro en plataforma. El data directory 14 del encabezado opcional, el CLR Runtime Header, apunta al RVA `0x2008`. ECMA-335 II.25.3.3 define los 72 bytes que hay ahí:

```text
48 00 00 00   Cb 72
02 00 05 00   MajorRuntimeVersion 2, MinorRuntimeVersion 5
78 21 00 00   MetaData RVA 0x2178
84 07 00 00   MetaData size 1924
01 00 00 00   Flags: COMIMAGE_FLAGS_ILONLY
05 00 00 06   EntryPointToken 0x06000005, fila 5 de MethodDef, que es Main
```

La raíz de metadatos en el RVA `0x2178` empieza con la firma `42 53 4a 42`, que se lee `BSJB`, luego la versión 1.1 y la cadena `v4.0.30319`. Siguen cinco encabezados de stream: `#~` en el offset `0x6c`, y luego `#Strings`, `#US`, `#GUID` y `#Blob`. II.24.2 dice que cada tipo de stream aparece a lo sumo una vez. El stream `#~` empieza con un byte `HeapSizes`, cero aquí, así que todo índice de cadena, GUID y blob tiene dos bytes de ancho, y una máscara `Valid` de 64 bits que nombra las tablas presentes. Están activos catorce bits:

| Tabla | Id | Filas | Tamaño de fila | Qué dicen las filas |
|---|---|---|---|---|
| Module | 0x00 | 1 | 10 | el nombre del módulo y su GUID |
| TypeRef | 0x01 | 21 | 6 | `System.Object`, `System.Console`, 19 más |
| TypeDef | 0x02 | 4 | 14 | `<Module>`, `Ledger` y dos helpers del compilador |
| Field | 0x04 | 2 | 6 | `Labels` y un inicializador estático de arreglo |
| MethodDef | 0x06 | 6 | 14 | los cinco métodos y `.cctor` |
| Param | 0x08 | 5 | 6 | `before`, `after`, `score`, `values`, `score` |
| MemberRef | 0x0a | 16 | 6 | 12 constructores de atributos y los 4 métodos que `Main` llama |
| CustomAttribute | 0x0c | 12 | 6 | atributos que añaden el compilador y el SDK |
| StandAloneSig | 0x11 | 3 | 2 | las tres firmas de variables locales |
| Assembly, AssemblyRef, ClassLayout, FieldRva, NestedClass | | 1, 2, 1, 1, 1 | | identidad, referencias, layout |

El tamaño de una fila no se guarda en ningún lugar. II.22 le da a cada columna una clase, y II.24.2.6 da la regla de dimensionamiento. Un índice de heap tiene dos o cuatro bytes según `HeapSizes`. Un índice simple de tabla tiene dos bytes mientras esa tabla tenga menos de 65536 filas. Un índice codificado que puede apuntar a n tablas con b bits de tag tiene dos bytes mientras cada una de esas tablas tenga menos de 2^(16-b) filas. `CliAssembly` calcula los 14 tamaños de fila a partir de estas reglas y del conteo de filas. El volcado de System.Reflection.Metadata en los fixtures reporta los mismos tamaños y los mismos offsets de tabla, que es como la prueba demuestra la aritmética.

III.1.9 define el token: el byte alto es la tabla, los tres bytes bajos son la fila base 1. `0x06000002` es la fila 2 de `MethodDef`. Esa fila tiene RVA `0x2060`, nombre `Grade` y un blob de firma `00 01 08 08`: convención de llamada por defecto, un parámetro, retorno `int32`, parámetro `int32`. Su `ParamList` apunta a la fila 3 de `Param`, cuyo nombre es `score`. La tabla Param es la razón por la que ILSpy puede imprimir `Grade(int score)` desde un build de release stripped. En el RVA `0x2060` el cuerpo del método empieza con un encabezado fat:

```text
13 30         flags 0x13: fat, init locals; size 3 dwords
02 00         MaxStack 2
2d 00 00 00   CodeSize 45
01 00 00 11   LocalVarSigTok 0x11000001
```

La fila 1 de `StandAloneSig` guarda `07 01 08`: `LOCAL_SIG`, una local, `int32`. La local tiene un tipo y ningún nombre. ECMA-335 guarda los nombres locales en el formato de intercambio de debug de la Partition V, y el SDK de .NET los escribe en un PDB. Este fixture se construyó con `DebugType` none, así que ninguna tabla y ningún archivo llevan el nombre `bucket`. `PercentChange` tiene en cambio un encabezado diminuto: su primer byte `3a` es `0x0e << 2 | 2`, un cuerpo de 14 bytes sin locales y una pila por defecto de 8.

Los 45 bytes de código de `Grade` se decodifican con la tabla de opcodes de la Partition III. `switch` es el opcode `0x45` seguido de un conteo `u32` y tantos objetivos `int32` relativos a la instrucción posterior a la tabla:

```text
IL_0000: 02           ldarg.0
IL_0001: 1f 0a        ldc.i4.s 10
IL_0003: 5b           div
IL_0004: 0a           stloc.0
IL_0005: 06           ldloc.0
IL_0006: 1c           ldc.i4.6
IL_0007: 59           sub
IL_0008: 45 05 00 00 00 08 00 00 00 06 00 00 00 04 00 00 00 02 00 00 00 02 00 00 00
                      switch (IL_0029, IL_0027, IL_0025, IL_0023, IL_0023)
IL_0021: 2b 08        br.s IL_002b
IL_0023: 1a 2a        ldc.i4.4, ret
```

El compilador restó 6 antes del `switch`, así que el caso 6 es el primer objetivo. `disassemble_cil()` renderiza tokens a través de las tablas: `ldsfld Labels`, `call Grade`, `call System.Console::WriteLine` y `ldstr ' '` desde el heap `#US`. El oracle para todo esto es `MetaDump`, un programa corto en C# en los fixtures, construido sobre `System.Reflection.Metadata`, la biblioteca que está dentro de ILSpy. Imprime el conteo de filas, el tamaño y el offset de cada tabla, el RVA, la firma, los nombres de parámetros y los bytes de IL de cada método, y los 226 campos de `System.Reflection.Emit.OpCodes`. `compare_with_metadump()` coincide en las 246 verificaciones. La tabla del runtime tiene 218 opcodes más ocho marcadores `prefix`. La tabla de la lección tiene 219 entradas porque incluye `no.` de III.2.2, que la tabla de Emit nunca tuvo.

Herramientas para el formato: ILSpy 11.0 (MIT, lanzado el 2026-08-12) corre en macOS a través de su build de escritorio Avalonia. `ilspycmd` 11.1.0.9782 imprime IL con `-il` y selecciona un método por token con `-m 0x06000002`. dnSpyEx 6.6.0 continúa dnSpy solo en Windows. El desensamblador de IL `ildasm` se distribuye como paquetes NuGet en lugar de dentro del SDK. radare2 6.2.4 también lee los metadatos: `rabin2 -I` dice `arch cil` y `class PE32`, y `is` lista `Ledger.Grade(int:score):int` con el nombre del parámetro y ambos tipos tomados de las tablas Param y de firmas. No tiene desensamblador de CIL en este build. Este fixture se construyó con .NET SDK 8.0.205 porque ese es el SDK instalado en la máquina de compilación. .NET 10 es la versión vigente desde 2025-11-11 y escribe las mismas estructuras ECMA-335.

## Lo que conserva cada contenedor

Pon `grade` de los cinco contenedores en una sola tabla. Cada fila sale de `python3 code/main.py keeps`, que ejecuta los lectores sobre los fixtures:

| Contenedor | Bytes del cuerpo | Nombre de la función | Nombres de parámetros | Tipos de parámetros y de retorno | Nombres locales | Números de línea | Flujo de control |
|---|---|---|---|---|---|---|---|
| Objeto ELF, clang -O0 | 118 | `grade` en `.symtab` | ninguno | ninguno | ninguno | ninguno, sin secciones `.debug_*` | 5 saltos y 1 salto indirecto vía una tabla de reubicaciones |
| pyc de CPython 3.14 | 96 | `co_qualname` | `score` | ninguno | `bucket` | `co_linetable`, primera línea 10 | 4 pares de comparación y `POP_JUMP_IF_FALSE` |
| clase JVM, `javac -g` | 50 | constant pool | `score` en `LocalVariableTable` | `(I)I` | ninguno más allá del parámetro | `LineNumberTable`, 6 filas | 1 `tableswitch` |
| WebAssembly | 63 | sección Export | solo con una sección de nombres | `(i32) -> i32` | solo con una sección de nombres | ninguno | 6 bloques anidados, 1 `br_table`, 4 `br` |
| ensamblado .NET | 45 | `MethodDef` | `score` en `Param` | `static int32(int32)` | ninguno, tipos solo en `StandAloneSig` | ninguno sin un PDB | 1 `switch`, 1 `br.s` |

La tabla explica los resultados de descompilador que verás. La lección 34 comparó `int total(const int *, int)` con el `int total(long param_1, uint param_2)` que Ghidra infirió a partir del código nativo, porque el código nativo no conserva ninguna de estas columnas. Un pyc conserva todos los nombres y ningún tipo, y su flujo de control son saltos cuya forma cambia en cada release, así que los descompiladores de Python se rompen por versión y recuperan los nombres gratis. Un archivo de clase conserva tipos y pilas verificadas, conserva los nombres cuando `-g` está activo, y expresa el `switch` como una sola instrucción. Un módulo Wasm conserva la estructura por construcción, así que `wasm2wat` es un viaje de ida y vuelta sin pérdidas y la única pérdida son los nombres. Un ensamblado .NET conserva la descripción más completa, porque las tablas de metadatos son normativas, y aun así necesita un PDB para el nombre de una local.

La tabla te dice con qué contó el descompilador, y cuáles de sus resultados copian un hecho almacenado y cuáles lo infieren. Un nombre de parámetro en la salida de ILSpy es una copia. Un nombre local en la misma salida es una inferencia salvo que hubiera un PDB presente. La lección 35 registra esa diferencia como la autoridad de cada afirmación.

## Constrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats
python3 code/main.py
npx tsx code/main.ts
```

La salida es un único informe JSON. Para cada pyc da ambas cabeceras, los tamaños del archivo y de `grade`, el conteo de instrucciones y los nombres de opcodes del listado capturado, y si el intérprete en ejecución puede leerlo. Para cada build de clase da la versión, los tamaños, los conteos de tablas de debug y la coincidencia con `javap`. Para cada build de Wasm da las secciones, los tipos, las funciones, el contenido de la sección de nombres y la coincidencia con `wasm-objdump`. Para el ensamblado da el encabezado CLI, los streams, los conteos de filas de las tablas, los métodos y la coincidencia con System.Reflection.Metadata. Termina con la tabla de lo que se conserva y la lista de intérpretes encontrados en `PATH`.

Lee `code/main.py` en este orden:

1. `Reader` guarda el cursor y los anchos de entero. `uleb()` y `sleb()` son los lectores LEB128 que necesitan Wasm y el heap de blobs de .NET.
2. `read_pyc_header()`, `Unmarshaller` y `PycFile` leen un pyc. `parse_dis_text()` lee los listados `dis` capturados para que la comparación entre versiones no necesite cuatro intérpretes al momento de la prueba.
3. `ClassFile` lee el archivo de clase y `disassemble_jvm()` decodifica su código. `parse_javap_code()` y `compare_with_javap()` son la verificación contra el oracle.
4. `WasmModule` lee las secciones y `disassemble_wasm()` decodifica una expresión con su profundidad. `compare_with_wasm_objdump()` es la verificación contra el oracle.
5. `CliAssembly` recorre PE, encabezado CLI, raíz de metadatos, streams y tablas. `TABLE_SCHEMAS` y `CODED_INDEXES` son II.22 e II.24.2.6 como datos. `disassemble_cil()` decodifica un cuerpo y `compare_with_metadump()` lo verifica.
6. `NativeObject` lee suficiente ELF para listar símbolos de función y toma el listado de la lección 33 como su texto. `what_each_keeps()` y `figure_data()` arman la comparación.

Existen cinco comandos más. `python3 code/main.py pyc FILE`, `class FILE`, `wasm FILE` y `dll FILE` imprimen la estructura y un listado de cada función en un archivo que les des. `python3 code/main.py compare` compila `ledger.py` con cada intérprete de `PATH` e imprime lo que escribió cada uno.

## Úsalo

Usa los lectores en este orden sobre un contenedor que hayas construido.

1. Lee los primeros bytes y nombra el formato. Dos bytes y luego `0d 0a` es un pyc, `ca fe ba be` un archivo de clase, `00 61 73 6d` un módulo, `4d 5a` con el data directory 14 establecido un ensamblado.
2. Lee la cabecera y anota la versión del productor que nombra. En un pyc es la palabra mágica, en un archivo de clase la versión major, en un ensamblado las cadenas de versión del runtime y de los metadatos.
3. Verifica cada descompilador que pienses ejecutar contra esa versión antes de ejecutarlo. Anota el techo y dónde lo documenta la herramienta.
4. Ejecuta el lector y la herramienta del propio formato sobre el mismo archivo y compáralos fila por fila. Una discrepancia es un bug del lector o un cambio en la herramienta, y hay que entender cualquiera de los dos antes de que el listado sea evidencia.
5. Llena la tabla de lo que se conserva para la función que te interese. Marca cada hecho como conservado o perdido y nombra la tabla, el atributo o la sección de donde vino.
6. Solo entonces lee la salida del descompilador. Marca cada nombre y tipo de ella como copia de un hecho conservado o como inferencia.

Guarda los archivos de texto del oracle junto con los contenedores. Cuando cambie un intérprete, un JDK, un SDK o una versión de wabt, recompila con `build_fixtures.sh` y vuelve a capturar, porque un listado cambiado es un fixture cambiado.

## Laboratorio interactivo

### Lab A: lee la cabecera, luego el objeto de código

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats/code
python3 -q
```

Ejecuta:

```python
from main import *
pyc = load_pyc("ledger.cpython-311.pyc")
pyc.header.to_dict()
pyc.module.names
pyc.functions()["grade"].varnames
len(pyc.functions()["grade"].code)
```

Anota la palabra mágica antes de la primera llamada. Luego carga `ledger.cpython-314.pyc` y compara las dos longitudes de `code`. Luego prueba `import marshal; marshal.loads(pyc.data[16:])` sobre el archivo de 3.11 con tu intérprete y lee el error.

### Lab B: la cadena del constant pool

```python
cls = load_class("Ledger-g.class")
cls.constant(13)
cls.constant(14)
cls.describe_constant(13)
[row["text"] for row in jvm_listing(cls, "grade")]
```

Sigue `#13` hasta `#8` y `#14`, y luego hasta las entradas `Utf8`, a mano antes de llamar `describe_constant`. Luego carga `Ledger-gnone.class` y llama `cls.method("grade").attribute_names()` sobre ambos. El arreglo `Code` es el mismo, los atributos no.

### Lab C: profundidad y etiquetas

```python
module = load_wasm("ledger.wasm")
[(row["depth"], row["text"]) for row in wasm_listing(module, "grade")]
module.function_name(2)
load_wasm("ledger-names.wasm").names["locals"][2]
```

Encuentra la fila `br_table` y lee su profundidad. Cuenta las filas `end` después de ella y empareja cada una con un número de etiqueta en la tabla. Luego abre `ledger.wat` y encuentra el `block $six` que nombra la etiqueta 3.

### Lab D: del token a los bytes

```python
asm = load_assembly("LedgerNet.dll")
asm.method("Grade")
body = asm.method_body(asm.method("Grade")["RVA"])
body.fat, body.max_stack, body.code_size, hex(body.local_signature_token)
asm.token_text(0x11000001)
[row["text"] for row in cil_listing(asm, "GradeLabel")]
```

Calcula a mano el offset de archivo del RVA `0x2060` a partir del encabezado de sección `.text` y compáralo con `asm.rva_to_offset(0x2060)`. Luego busca `asm.row(0x08, 3)` y encuentra dónde vive el nombre `score`.

## Laboratorio de práctica

Añade un quinto lenguaje de origen a la comparación, o un sexto hecho a la tabla.

Requisitos:

- Escribe una función con un bucle y una variable local en un lenguaje cuyo compilador tengas, por ejemplo Kotlin a un archivo de clase o Rust a un módulo Wasm. Haz commit de la salida y del listado del oracle con el comando exacto de `build_fixtures.sh`.
- Haz que el lector correspondiente coincida con el oracle en cada instrucción. Añade opcodes solo cuando el fixture los necesite.
- Extiende `what_each_keeps()` con el nuevo contenedor, y con un hecho más para cada contenedor: si el cuerpo lleva una tabla de excepciones o una región `try`.
- Añade el nuevo contenedor a `figure_data()` y regenera `site/figures-re-43.js`.
- Escribe una prueba que falle cuando un lector reporte un hecho como conservado sin nombrar la tabla, el atributo o la sección que lo contiene.

Éxito significa que `python3 code/main.py keeps` muestre la nueva fila con evidencia para cada celda, y que toda comparación con el oracle siga coincidiendo.

## Artefacto de la lección

Esta lección incluye `outputs/skill-bytecode-and-managed-formats.md`. Úsalo para convertir un contenedor de bytecode en un informe de cabecera, un listado verificado de una función y una tabla de hechos que marque cada nombre, tipo y estructura como conservado o perdido. Requiere la herramienta del propio formato como oracle, una verificación de versión antes de cualquier descompilador, y una indicación de dónde habría vivido cada hecho perdido.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La verificación debe demostrar:

- las cuatro cabeceras de pyc llevan palabras mágicas 3495, 3531, 3571 y 3627, flags 3 y un hash de 8 bytes, y los archivos con timestamp llevan flags 0, mtime 1791975565 y tamaño 497
- cada palabra mágica de 3.11 en adelante cae en el rango que la regla de `2900 + 50n` le da a su release
- el deserializador devuelve los mismos nombres, constantes, bytes de código, nombres de variables y tabla de líneas que `marshal.loads()` sobre el archivo que escribió el intérprete en ejecución
- los cuatro archivos conservan los nombres de módulo, `('score', 'bucket')` para `grade`, primera línea 10, y `ledger.py` como nombre de archivo
- `grade.co_code` es de 80, 62, 70 y 96 bytes en las cuatro versiones y los listados capturados tienen 31, 26, 26 y 35 instrucciones
- el listado de 3.11 tiene `POP_JUMP_FORWARD_IF_FALSE`, 3.12 y 3.13 tienen `RETURN_CONST`, y 3.14 tiene `LOAD_SMALL_INT`, `LOAD_FAST_BORROW` y `NOT_TAKEN`
- el listado `-C -O` de 3.14 muestra 13 entradas de caché en `grade`, cinco de ellas tras `BINARY_OP`, y el listado adaptativo muestra `COMPARE_OP_INT`
- una cabecera sin `0d 0a`, una cabecera truncada y un cuerpo que no es un objeto de código lanzan `FormatError`
- existe un listado de instrucciones solo para el pyc escrito por el intérprete en ejecución y coincide con la salida `dis` capturada
- los archivos de clase tienen major 65 o 69, tamaños 1581, 1832, 1404 y 1581, y conteos de constant pool 82, 94, 79 y 82
- la constante `#13` resuelve a `Method Ledger.grade:(I)I` y `#47` a `String F`
- el desensamblador de JVM coincide con `javap -c -p` en 108 de 108 instrucciones en las cuatro compilaciones
- `tableswitch` en el pc 4 es de 36 bytes con low 6, high 10, default 48 y objetivos 46, 44, 42, 40, 40
- los tres niveles de debug cambian los conteos de atributos y dejan idénticos los 50 bytes de código de `grade`
- los objetivos de `ifne`, `if_icmpge` y `goto` son relativos al opcode de salto
- una magia incorrecta, bytes al final y un opcode indefinido lanzan `FormatError`
- las siete secciones de Wasm tienen los offsets de payload que imprime `wasm-objdump -h`, y el build con nombres añade una sección custom `name` de 293 a 425
- los tipos, el import `env.log`, los cinco exports y el segmento de datos en 1024 se decodifican como están escritos en `ledger.wat`
- el desensamblador de Wasm coincide con `wasm-objdump -d` en 77 de 77 instrucciones en ambos builds
- `grade` tiene 6 bloques anidados, un `br_table` con etiquetas `4 4 4 4 4 4 3 2 1 0 0` y default 4 en profundidad 6, y una `i32` local
- los nombres de función vienen de los exports sin una sección de nombres, y los nombres locales solo con ella
- el LEB128 `e4 00` es 100, `7f` es -1, `80 08` es 1024, y los tipos de bloque se renderizan como `wasm-objdump`
- un preámbulo incorrecto, la versión 2 y un opcode desconocido lanzan `FormatError`
- el ensamblado es PE32 con máquina `0x14c`, encabezado CLI en el RVA `0x2008`, runtime 2.5, `ILONLY` y punto de entrada `0x06000005`
- la versión de metadatos es `v4.0.30319`, existen cinco streams y las 14 tablas tienen los conteos de filas y los tamaños de fila que reporta el oracle
- el lector de .NET coincide con System.Reflection.Metadata en 246 de 246 verificaciones
- `Grade` tiene el parámetro `score`, la firma `static int32(int32)`, un encabezado fat con `MaxStack` 2 y 45 bytes de código, y una `int32` local sin nombre
- los objetivos CIL `switch`, `br.s`, `ldsfld`, `call` y los operandos `ldstr` se resuelven a través de las tablas y los heaps
- la tabla de opcodes de CIL cubre cada opcode del runtime y solo añade `no.`
- la tabla de lo conservado reporta el nombre del parámetro en cuatro contenedores y en ninguno para el código nativo, y los tipos en tres
- cada línea del oracle en la demo dice n de n
- la figura interactiva incrusta los mismos datos que produce `figure_data()`

## Modos de fallo en producción

| Fallo | Qué reporta la herramienta débil | Qué debe demostrar el análisis |
|---|---|---|
| Un descompilador más viejo que el intérprete | `Unsupported opcode`, salida marcada como incompleta, o una afirmación de ofuscación | La palabra mágica, el release que nombra y el techo documentado de la herramienta |
| Un pyc leído con el intérprete equivocado | `marshal.loads` lanza un error o devuelve basura | Nuestro deserializador lee nombres, constantes y tamaños de cualquier archivo de 3.9 a 3.15, y las instrucciones vienen del `dis` correspondiente |
| Opcodes especializados confundidos con el contenido del archivo | `COMPARE_OP_INT` en un listado | Un pyc guarda la forma no especializada; la especialización ocurre en memoria tras el warm-up |
| Nombres locales reportados en un build por defecto de javac | `var1`, `var2` presentados como nombres del fuente | `LocalVariableTable` solo está presente con `-g`; los 50 bytes de código son idénticos en cualquier caso |
| Objetivo de salto desplazado por la longitud de la instrucción | Un listado de JVM cuyos saltos caen a mitad de instrucción | Offsets relativos al opcode de salto, verificados contra `javap` |
| Se omite el padding del switch | Un `tableswitch` con un default equivocado y casos desplazados | De cero a tres bytes de padding hasta un pc alineado a 4, 36 bytes para cinco casos |
| Se asume que los nombres de Wasm están eliminados | "sin símbolos" | Los exports nombran cada función exportada, los locales necesitan la sección `name`, `wasm-strip` solo elimina esa sección |
| Tres herramientas, tres grafías | `get_local` frente a `local.get`, una función en `0x8b` frente a `0x8e` | Los mismos bytes, y el listado con el que se capturó la comparación |
| Tamaño de fila de tabla adivinado | Todas las filas después de la primera tabla mal leídas | Tamaños de fila según `HeapSizes`, conteos de filas y anchos de índices codificados, iguales a los del oracle |
| Se esperan nombres locales en un ensamblado de release | `V_0` presentado como el nombre del fuente | Las locales tienen tipos en `StandAloneSig` y nombres solo en un PDB, y `DebugType` none no escribió ninguno |
| El lector adivina un opcode o un tipo de dato desconocido | Un mnemónico plausible | `FormatError` con el offset, y la comparación con el oracle se detiene ahí |
| Oracle capturado desde otro build | Las pruebas pasan sobre texto desactualizado | `build_fixtures.sh` nombra cada versión de herramienta y escribe `versions.txt` y `sha256.txt` |

## Regla operativa

Lee primero la cabecera y nombra el productor al que apunta. Lee el contenedor con un lector que se niegue a leer lo que no conoce, y verifica su listado contra la herramienta del propio formato sobre el mismo archivo. Luego di, por cada nombre y tipo en la salida de un descompilador, si el contenedor lo almacenó o si la herramienta lo infirió.

## Lectura adicional

- [PEP 552: Deterministic pycs](https://peps.python.org/pep-0552/)
- [CPython `Include/internal/pycore_magic_number.h`](https://github.com/python/cpython/blob/main/Include/internal/pycore_magic_number.h)
- [Documentación del módulo Python `marshal`](https://docs.python.org/3/library/marshal.html)
- [CPython `Python/marshal.c`](https://github.com/python/cpython/blob/main/Python/marshal.c)
- [Documentación del módulo Python 3.14 `dis`](https://docs.python.org/3.14/library/dis.html)
- [PEP 659: Specializing Adaptive Interpreter](https://peps.python.org/pep-0659/)
- [PEP 626: Precise line numbers for debugging and other tools](https://peps.python.org/pep-0626/)
- [PEP 790: Python 3.15 Release Schedule](https://peps.python.org/pep-0790/)
- [uncompyle6 en PyPI](https://pypi.org/project/uncompyle6/), [decompyle3 en PyPI](https://pypi.org/project/decompyle3/), [xdis en PyPI](https://pypi.org/project/xdis/), [pycdc en GitHub](https://github.com/zrax/pycdc), [PyLingual en GitHub](https://github.com/syssec-utd/pylingual)
- [The Java Virtual Machine Specification, Java SE 25, Chapter 4: The class File Format](https://docs.oracle.com/javase/specs/jvms/se25/html/jvms-4.html)
- [The Java Virtual Machine Specification, Java SE 25, Chapter 6: The Java Virtual Machine Instruction Set](https://docs.oracle.com/javase/specs/jvms/se25/html/jvms-6.html)
- [Manual de javac, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javac.html) y [manual de javap](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javap.html)
- [CFR](https://www.benf.org/other/cfr/), [Procyon](https://github.com/mstrobel/procyon), [Vineflower](https://github.com/Vineflower/vineflower), [Fernflower en intellij-community](https://github.com/JetBrains/intellij-community/tree/master/plugins/java-decompiler/engine), [JADX](https://github.com/skylot/jadx)
- [Harrand, Soto-Valero, Monperrus, Baudry, "Java Decompiler Diversity and its Application to Meta-decompilation" (JSS 2020)](https://arxiv.org/abs/2005.11315)
- [ECMA-335, Common Language Infrastructure, 6th edition (June 2012)](https://ecma-international.org/publications-and-standards/standards/ecma-335/)
- [PE Format, Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- [System.Reflection.Metadata.Ecma335.TableIndex](https://learn.microsoft.com/en-us/dotnet/api/system.reflection.metadata.ecma335.tableindex)
- [ILSpy en GitHub](https://github.com/icsharpcode/ILSpy), [ilspycmd en NuGet](https://www.nuget.org/packages/ilspycmd), [dnSpyEx en GitHub](https://github.com/dnSpyEx/dnSpy)
- [WebAssembly Core Specification: Binary Format, Modules](https://webassembly.github.io/spec/core/binary/modules.html) y [Values](https://webassembly.github.io/spec/core/binary/values.html)
- [WebAssembly Core Specification: Custom Sections (name section)](https://webassembly.github.io/spec/core/appendix/custom.html)
- [WebAssembly tool-conventions: Debugging](https://github.com/WebAssembly/tool-conventions/blob/main/Debugging.md)
- [Notas de la versión de wabt 1.0.42](https://github.com/WebAssembly/wabt/releases/tag/1.0.42), [wasm-tools](https://github.com/bytecodealliance/wasm-tools), [Binaryen](https://github.com/WebAssembly/binaryen), [ghidra-wasm-plugin](https://github.com/nneonneo/ghidra-wasm-plugin)
- [radare2 en GitHub](https://github.com/radareorg/radare2), versión 6.2.4 compilada desde el código fuente para esta lección