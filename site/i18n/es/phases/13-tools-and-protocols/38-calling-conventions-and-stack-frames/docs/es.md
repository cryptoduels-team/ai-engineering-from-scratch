# Convenciones de llamada y marcos de pila: System V, Windows x64 y AArch64

> Un desensamblado muestra qué registros lee una función. Solo el ABI dice qué significan esos registros, y el ABI lo elige la cabecera del objeto, así que esta lección lee primero la cabecera y luego comprueba cada registro contra la regla que lo puso ahí.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript, C, ensamblador x86-64 y AArch64
**Prerrequisitos:** Fase 13 · 32 (ELF desde cero), Fase 13 · 33 (desensamblado y flujo de control)
**Tiempo:** ~140 minutos

## Objetivos de aprendizaje

- Elige la convención de llamada a partir de la cabecera del objeto: ELF x86-64 es el psABI System V, COFF AMD64 es Microsoft x64, ELF AArch64 es AAPCS64, Mach-O arm64 es la variante de Apple.
- Decodifica el prólogo de una función byte a byte para cada ABI y sitúa cada registro guardado, la dirección de retorno y el puntero de marco en su desplazamiento respecto al puntero de pila de entrada.
- Infiere los registros de parámetros de una función a partir de los registros que lee antes de escribirlos, y las ranuras de argumentos en pila a partir de las cargas por encima del puntero de pila de entrada.
- Distingue las secuencias de registros independientes de System V de las ranuras posicionales de Microsoft x64, y ambas de los contadores NGRN y NSRN de AAPCS64.
- Comprueba cada inferencia contra la firma del código fuente, la regla de la especificación y los datos de desenrollado del propio compilador en `.pdata`, `.xdata` y `.eh_frame`.
- Compara cómo Ghidra, IDA, Binary Ninja, radare2, rizin y angr nombran y recuperan los mismos hechos, y registra dónde su salida discrepa del código fuente.

## El problema

Compilaste `convention.c` para Linux x86-64 en `-O2` y pediste a radare2 6.2.4 los argumentos de `eight_args`. Respondió con siete: `rdi`, `rsi`, `rdx`, `r8`, `r9`, `rsp+0x8` y `rsp+0x10`. El fuente C tiene ocho parámetros. Los bytes leen `%rcx` exactamente una vez, en `leaq (%rdx,%rcx), %rax`, y la recuperación de variables de la herramienta no contó un registro que solo aparece dentro de una dirección.

Luego abriste la compilación de Windows del mismo archivo en rizin 0.9.1. Reportó la convención como `amd64` y encontró `r8`, `rcx`, `rdx` y tres ranuras de pila. El objeto es COFF, así que la convención es Microsoft x64, el cuarto argumento en registro es `r9` y hay cuatro ranuras de pila. Las dos herramientas omiten registros distintos en el mismo fuente.

Un listado es una secuencia de instrucciones. Una convención de llamada es un contrato que vive fuera del listado: qué registros llevan argumentos, cuáles debe preservar el callee, dónde se sitúan la dirección de retorno y los argumentos en pila, y qué debe dejar el caller por encima del puntero de pila. Cuatro documentos definen los contratos que importan aquí. El psABI System V AMD64 (versión 1.0, compilación fechada el 12 de marzo de 2025), secciones 3.2.1 a 3.2.3. Las páginas de Microsoft x64 sobre la convención de llamada, el uso de pila y el prólogo y el epílogo (fechas de página de 2018-12-17 a 2025-03-19). La edición 2025Q4 de Arm AAPCS64 (23 de enero de 2026), secciones 6.1 a 6.9. Las notas de plataforma arm64 de Apple. Esta lección lee esas reglas, las aplica a un archivo C compilado de tres maneras y construye el analizador que convierte un listado en una lista comprobada de ubicaciones de parámetros, registros guardados y desplazamientos de marco.

```figure
re-38-three-frames
```

## Una cabecera elige el manual de reglas

`convention.c` tiene doce funciones: `leaf_add`, `eight_args`, `mixed`, `by_value`, `big_ret`, `sum_varargs`, `keeps` y cinco callers de funciones `extern` con las mismas formas. Las estructuras usan `long long`, porque `long` ocupa 4 bytes en el destino MSVC y 8 bytes en los demás, y una estructura que cambia de tamaño cambia la convención. Apple clang 17.0.0 lo compiló siete veces desde esta máquina: `-target x86_64-unknown-linux-gnu`, `x86_64-pc-windows-msvc` y `aarch64-unknown-linux-gnu` en `-O0` y `-O2`, y `arm64-apple-macos` en `-O2`. No hay cabeceras de Linux ni de Windows instaladas, así que el archivo declara lo que necesita e incluye solo el `stdarg.h` y el `stddef.h` del propio clang.

`describe_object()` en `code/main.py` lee el número mágico de 4 bytes y un campo de máquina y nombra el contrato:

| Cabecera | Campo | Valor | Manual de reglas |
|---|---|---|---|
| `7f 45 4c 46` ELF | `e_machine` en el desplazamiento 0x12 | 62 | System V AMD64 psABI |
| `64 86` COFF | `Machine` en el desplazamiento 0 | 0x8664 | Microsoft x64 |
| `7f 45 4c 46` ELF | `e_machine` | 183 | AAPCS64 |
| `cf fa ed fe` Mach-O 64 | `cputype` en el desplazamiento 4 | 0x0100000c | AAPCS64 con diferencias de Apple |

Los tres contratos discrepan en casi todas las filas de la tabla siguiente. Cada valor está citado del documento nombrado en la fila de cabecera, y cada uno está comprobado por un test contra los fixtures.

| Regla | System V psABI | Microsoft x64 | AAPCS64 |
|---|---|---|---|
| Argumentos enteros | `%rdi %rsi %rdx %rcx %r8 %r9`, el siguiente registro libre | `RCX RDX R8 R9`, por posición | `x0` a `x7`, por NGRN |
| Argumentos de coma flotante | `%xmm0` a `%xmm7`, el siguiente registro libre | `XMM0` a `XMM3`, por posición | `v0` a `v7`, por NSRN |
| Resultado entero | `%rax`, luego `%rdx` | `RAX` | `x0`, luego `x1` |
| Resultado de coma flotante | `%xmm0`, luego `%xmm1` | `XMM0` | `v0` |
| Resultado demasiado grande para los registros | dirección pasada en `%rdi` «como si fuera el primer argumento», devuelta en `%rax` | puntero en `RCX`, argumentos desplazados a la derecha, devuelto en `RAX` | dirección en `x8`, `x0` a `x7` intactos |
| Preservados por el callee | `%rbp %rbx %r12` a `%r15` | `RBX RBP RDI RSI RSP R12` a `R15`, `XMM6` a `XMM15` | `r19` a `r29`, `SP`, los 64 bits bajos de `v8` a `v15` |
| Primer argumento en pila a la entrada | `8(%rsp)` | `40(%rsp)`, por encima de un espacio de sombra de 32 bytes | `0(sp)` |
| Por debajo del puntero de pila | zona roja de 128 bytes | «se considera volátil» | sin zona roja (Apple: 128 bytes) |
| Alineación en la llamada | `(%rsp + 8)` múltiplo de 16 a la entrada | alineado a 16 bytes fuera del prólogo y el epílogo | `SP mod 16 = 0` |
| Marcador variádico | `%al` contiene una cota superior de los registros vectoriales usados | los floats se duplican en el registro entero | ninguno en registros; Apple usa ranuras de pila de 8 bytes |

## System V: dos secuencias de registros independientes y una zona roja

psABI 3.2.3 clasifica cada eightbyte de cada argumento como INTEGER, SSE o MEMORY y luego asigna registros de dos listas que no interactúan. «INTEGER» toma «el siguiente registro disponible de la secuencia %rdi, %rsi, %rdx, %rcx, %r8 y %r9». SSE toma `%xmm0` a `%xmm7`. «Si no hay registros disponibles para ningún eightbyte de un argumento, el argumento completo se pasa en la pila», y los argumentos en memoria «se empujan a la pila en orden inverso (de derecha a izquierda)».

`eight_args(a, b, c, d, e, f, g, h)` en `-O2` ocupa 27 bytes:

```text
      10: 48 01 fe                     	addq	%rdi, %rsi
      13: 48 8d 04 0a                  	leaq	(%rdx,%rcx), %rax
      17: 48 01 f0                     	addq	%rsi, %rax
      1a: 4c 01 c0                     	addq	%r8, %rax
      1d: 4c 01 c8                     	addq	%r9, %rax
      20: 48 03 44 24 08               	addq	0x8(%rsp), %rax
      25: 48 03 44 24 10               	addq	0x10(%rsp), %rax
      2a: c3                           	retq
```

Seis registros, luego dos cargas en `8(%rsp)` y `16(%rsp)`. La figura 3.3 del psABI sitúa el «eightbyte 0 del argumento en memoria» en `16(%rbp)` cuando `%rbp` es la base del marco, que a la entrada es `8(%rsp)` antes de cualquier push. `g` está en 8, `h` en 16.

`mixed(int i, double d, long long l, float f)` muestra las dos listas. Los int toman `%edi` y `%rsi`, el primer y segundo registro INTEGER. El double y el float toman `%xmm0` y `%xmm1`, el primer y segundo registro SSE. La primera instrucción es `cvtsi2sd %edi, %xmm2`, y `%xmm2` es un registro de trabajo (scratch) que la función escribe antes de leer. Un analizador que trata el destino de `cvtsi2sd` como una lectura inventa un tercer argumento de coma flotante. radare2 hizo exactamente eso y reportó `mixed` como `(double arg1, double arg2, double arg3)` en `xmm0`, `xmm1`, `xmm2`.

`by_value(struct pair p)` pasa una estructura de 16 bytes como dos eightbytes INTEGER en `%rdi` y `%rsi`, y la devuelve igual: `leaq 0x1(%rdi), %rax; leaq -0x1(%rsi), %rdx; retq`. `big_ret(long long seed)` devuelve 32 bytes, que es de clase MEMORY, y el psABI dice que «el caller provee el espacio para el valor de retorno y pasa la dirección de ese almacenamiento en %rdi como si fuera el primer argumento». `seed` mueve a `%rsi`, y la función empieza con `movq %rdi, %rax` porque «al retornar %rax contendrá la dirección que el caller pasó en %rdi».

La zona roja es la otra firma de System V. psABI 3.2.2: «el área de 128 bytes más allá de la ubicación apuntada por %rsp se considera reservada y no debe ser modificada por manejadores de señales ni de interrupciones». En `-O0`, `eight_args` es `pushq %rbp; movq %rsp, %rbp` y luego seis stores a `-0x8(%rbp)` hasta `-0x30(%rbp)` sin ningún `subq`. Los stores quedan 48 bytes por debajo del puntero de pila. La compilación `-O2` de `sum_varargs` reserva 88 bytes con `subq $0x58, %rsp` y luego escribe el área de guardado de registros desde `-0x58(%rsp)` hasta `-0x80(%rsp)`: 128 bytes por debajo del puntero de pila, toda la zona roja. Compila el mismo archivo con `-mno-red-zone` y `leaf_add` gana un `pushq %rax` y un `addq $0x8, %rsp` para contener sus 8 bytes de locales por encima del puntero de pila.

Las llamadas variádicas añaden un registro. «%al se usa como argumento oculto para especificar el número de registros vectoriales usados», una cota superior de 0 a 8. `call_varargs` lo establece con `xorl %eax, %eax` en `-O2` y `movb $0x0, %al` en `-O0`. `sum_varargs` lo lee primero: `testb %al, %al; je` se salta ocho guardados `movaps %xmmN` cuando no se usó ningún registro vectorial.

## Microsoft x64: posiciones, un espacio de sombra y sin zona roja

Las reglas de Microsoft son posicionales. «Los argumentos enteros se pasan en los registros RCX, RDX, R8 y R9. Los argumentos de coma flotante se pasan en XMM0L, XMM1L, XMM2L y XMM3L», y «los argumentos de coma flotante y de doble precisión entre los primeros cuatro parámetros se pasan en XMM0 - XMM3, según la posición». El mismo `mixed` llega como `%ecx`, `%xmm1`, `%r8`, `%xmm3`: la ranura 0 es un int, así que `RCX`; la ranura 1 es un double, así que `XMM1`; la ranura 3 es un float, así que `XMM3`. `XMM0` y `XMM2` quedan vacíos.

El caller también debe dejar espacio. «El caller siempre debe reservar espacio suficiente para almacenar cuatro parámetros de registro, aunque el callee no tome tantos parámetros». Las páginas lo llaman shadow store o direcciones home, y las cuatro ranuras están «efectivamente en propiedad de la función llamada». A la entrada, `0(%rsp)` es la dirección de retorno, `8(%rsp)` a `39(%rsp)` son las cuatro homes, y el primer argumento en pila está en `40(%rsp)`. `eight_args` en `-O2` lee `0x28(%rsp)`, `0x30(%rsp)`, `0x38(%rsp)`, `0x40(%rsp)`: 40, 48, 56, 64.

El lado del caller muestra la aritmética. `call8` en `-O2` es `subq $0x48, %rsp` y luego stores de 5, 6, 7, 8 en `0x20(%rsp)` a `0x38(%rsp)` antes de `movl $1, %ecx` y similares. 72 bytes son 32 para el espacio de sombra, 32 para cuatro argumentos en pila, y 8 para que la dirección de retorno quede en un límite de 16 bytes. `call_varargs` solo tiene argumentos en registro y aun así reserva `subq $0x28, %rsp`: 32 para el espacio de sombra y 8 para la alineación. `keeps` empuja tres registros no volátiles (24 bytes) y luego `subq $0x20, %rsp`, de modo que `ext` encuentre su espacio de sombra de 32 bytes por debajo de la dirección de retorno.

Las estructuras siguen su propia regla. «Cualquier argumento que no quepa en 8 bytes, o que no sea de 1, 2, 4 u 8 bytes, debe pasarse por referencia», y «los argumentos de 16 bytes se pasan por referencia». `by_value` por tanto recibe un puntero a una copia en `%rdx`, después de un puntero de resultado oculto en `%rcx`: «el caller debe asignar memoria para el valor de retorno y pasar un puntero a ella como primer argumento. Los argumentos restantes se desplazan entonces un argumento a la derecha». `call_pair` construye la copia en `0x20(%rsp)` con `movaps`, pasa `leaq 0x20(%rsp), %rdx`, pasa el búfer de resultado con `leaq 0x38(%rsp), %rcx` y lee `.b` de vuelta desde `0x40(%rsp)`.

No hay zona roja. «Toda la memoria más allá de la dirección actual de RSP se considera volátil: el SO, o un depurador, pueden sobrescribir esta memoria durante una sesión de depuración de usuario, o un manejador de interrupciones». El `-O0` `leaf_add` necesita 8 bytes de locales y los consigue con `pushq %rax` a la entrada y `popq %rcx` antes de `retq`, dos instrucciones de un byte en lugar de un `subq` y un `addq`. La página de uso de pila define la función leaf que puede hacer esto: «una función leaf es una que no requiere una entrada en la tabla de funciones. No puede modificar ningún registro no volátil, incluido RSP».

Los callees variádicos llevan sus registros a las homes. «Para funciones vararg o sin prototipo, cualquier valor de coma flotante debe duplicarse en el registro de propósito general correspondiente». `sum_varargs` en `-O2` hace store de `%rdx`, `%r8`, `%r9` a `0x18(%rsp)`, `0x20(%rsp)`, `0x28(%rsp)` después de un `pushq %rax`, que son los desplazamientos de entrada 16, 24, 32: las homes del segundo, tercer y cuarto parámetro de registro. Su `va_list` es `leaq 0x18(%rsp), %rax`, la home de `%rdx`, el primer argumento sin nombre.

## AAPCS64 y lo que cambia Apple

AAPCS64 6.8.2 recorre una lista de reglas con dos contadores. C.9: un argumento entero «se copia en los bits menos significativos de x[NGRN]» y NGRN se incrementa. C.1 hace lo mismo para los argumentos de coma flotante con NSRN. C.12: un compuesto de como máximo `8 - NGRN` palabras dobles «se copia en registros de propósito general consecutivos». C.13 establece «el NGRN se fija en 8» en cuanto un argumento va a la pila, así que nada vuelve a los registros después. `eight_args` usa `x0` a `x7` y nunca toca la pila. `mixed` es `w0`, `d0`, `x1`, `s1`. `by_value` es `x0` y `x1` de entrada y de salida.

6.9 dice que un resultado que se pasaría en registros «se devuelve en los mismos registros»; de lo contrario, «la dirección del bloque de memoria debe pasarse como argumento adicional a la función en x8». `big_ret` escribe `str x0, [x8]`, `stur q0, [x8, #0x8]`, `str x9, [x8, #0x18]` y nunca escribe `x0`. `call_big` fija `mov x8, sp`, y `seed` queda en `x0`, porque 6.9 añade que «no hay requisito de que el callee preserve el valor almacenado en x8» y `x8` no es uno de los registros de argumentos.

6.1.1: «una invocación de subrutina debe preservar el contenido de los registros r19-r29 y SP». 6.4.5.2: en una interfaz pública «SP mod 16 = 0». La pila es full-descending y «ningún hilo puede acceder (para leer o para escribir) a la región inactiva» por debajo de ella, así que el `-O0` `leaf_add` de Linux emite `sub sp, sp, #0x10` para 8 bytes de locales donde System V usaba la zona roja.

6.4.6 define el registro de marco (frame record): «un frame record de dos valores de 64 bits en la pila ... La palabra doble de dirección más baja debe apuntar al frame record anterior y la palabra doble de dirección más alta debe contener el valor pasado en LR al entrar en la función actual», y «la ubicación del frame record dentro de un marco de pila no está especificada». clang muestra ambas posiciones en este único archivo. `keeps` en `-O2` en Linux coloca el registro de marco abajo con `stp x29, x30, [sp, #-0x30]!; mov x29, sp`. La misma función en `-O0` lo coloca arriba con `sub sp, sp, #0x20; stp x29, x30, [sp, #0x10]; add x29, sp, #0x10`.

Las notas de arm64 de Apple conservan los registros y la alineación y cambian el marco, la zona roja y las llamadas variádicas. «El registro de puntero de marco (x29) debe siempre direccionar un frame record válido. Algunas funciones, como las funciones leaf o las tail calls, pueden optar por no crear una entrada en esta lista». La compilación de Apple de `keeps` guarda `x22, x21, x20, x19` primero y pone el registro de marco arriba: `stp x29, x30, [sp, #0x20]; add x29, sp, #0x20`. «Las plataformas reservan el registro x18. No use ese registro». «La zona roja de ARM64 consiste en los 128 bytes inmediatamente por debajo del puntero de pila», y clang aun así emitió `sub sp, sp, #0x10` para la función leaf `-O0`, así que el compilador no la usa por defecto. Los argumentos variádicos se asignan «al número apropiado de ranuras de pila de 8 bytes» y «el tipo va_list es un alias de char*». `call_varargs` en Apple hace store de 10, 20, 30 a `[sp]`, `[sp, #8]`, `[sp, #0x10]` y pasa solo `w0`; la compilación de Linux pasa `w1`, `w2`, `w3` y hace tail-call con `b extva`. El `sum_varargs` de Apple lee `add x8, sp, #0x10`, el puntero de pila del caller, como su `va_list`; el `sum_varargs` de Linux guarda `x1` a `x7` y `q0` a `q7` en un marco de 224 bytes e inicializa los campos de la estructura `__gr_offs` a -56 y `__vr_offs` a -128 con un solo `mov x8, #-0x38; movk x8, #0xff80, lsl #32`.

Los símbolos también difieren. Mach-O antepone `_` a cada símbolo C, así que el listado muestra `_keeps` y la primera función aparece bajo la etiqueta privada `ltmp0`. El analizador renombra las etiquetas mediante la tabla de símbolos.

## Decodifica un prólogo a mano, tres veces

`keeps(int n)` llama a `ext(i)` en un bucle y conserva `n`, `i` y `acc` a través de la llamada, así que cada ABI debe guardar registros. Lee los primeros bytes de la compilación `-O2` para cada destino.

System V, 4 bytes:

1. `55` es `push r64` con el registro en los tres bits bajos: `50 + 5`, `%rbp`. Profundidad 8, `%rbp` guardado en el desplazamiento de entrada -8.
2. `41 56`: `41` es REX con `B` activo, `56` es `50 + 6`. REX.B extiende 6 a 14: `pushq %r14` en -16.
3. `53` es `50 + 3`: `pushq %rbx` en -24.

Tres pushes son 24 bytes. La dirección de retorno añade 8, y 32 es múltiplo de 16, así que el `callq ext` dentro del bucle queda alineado sin un `subq`. No hay `movq %rsp, %rbp`, así que esta compilación no tiene puntero de marco. El cuerpo usa `%rbp` como el registro preservado por el callee que contiene `acc` (`xorl %ebp, %ebp`, `addl %eax, %ebp`). El epílogo es el espejo: `5b 41 5e 5d c3`.

Microsoft x64, 7 bytes:

1. `56` es `pushq %rsi` en -8. `57` es `pushq %rdi` en -16. `53` es `pushq %rbx` en -24. Los tres son no volátiles aquí, y `RDI` y `RSI` eran registros de argumentos bajo System V.
2. `48 83 ec 20`: REX.W, código de operación `83 /5` con un inmediato de 8 bits, el ModRM `ec` es `11 101 100`: `subq $0x20, %rsp`. Profundidad 56.

56 más la dirección de retorno es 64, alineado. Los 32 bytes son el espacio de sombra que se le adeuda a `ext`. La página del epílogo solo permite «un add RSP,constant o un lea RSP,constant[FPReg], seguidos de una serie de cero o más pops de registro de 8 bytes y un return o un jmp», y los bytes son `48 83 c4 20 5b 5f 5e c3`.

AArch64, 16 bytes en cuatro palabras, little-endian:

1. `a9bd7bfd` es `stp` con pre-índice. Los bits 31:30 `10` seleccionan registros de 64 bits, los bits 25:23 `011` seleccionan pre-índice, el bit 22 es 0 para store. imm7 en los bits 21:15 es `1111010`, que es -6, escalado por 8: -48. Rt2 en 14:10 es 30, Rn en 9:5 es 31 (`sp`), Rt en 4:0 es 29. `stp x29, x30, [sp, #-0x30]!`: el puntero de pila baja 48, `x29` va a -48 y `x30` a -40.
2. `f9000bf5` es `str` con un desplazamiento sin signo de 12 bits escalado por 8: imm12 en 21:10 es 2, Rn es `sp`, Rt es 21. `str x21, [sp, #0x10]`, desplazamiento de entrada -32.
3. `910003fd` es `add` inmediato: imm12 es 0, Rn es `sp`, Rd es 29. `mov x29, sp`: el puntero de marco apunta al registro de marco en -48.
4. `a9024ff4` es `stp` con un desplazamiento con signo: imm7 es 4, escalado a 32. Rt2 es 19, Rt es 20. `stp x20, x19, [sp, #0x20]`: `x20` en -16, `x19` en -8.

El marco es de 48 bytes: `x29` en 0, `x30` en 8, `x21` en 16, 8 bytes de relleno en 24, `x20` en 32, `x19` en 40. La palabra más baja del registro de marco apunta al registro de marco anterior y la palabra siguiente contiene LR, como exige 6.4.6. `cmp w0, #0x1` queda entre el primer y el segundo store; el planificador lo movió al prólogo, y el analizador tolera una instrucción de comparación o aritmética entre operaciones de pila.

## El compilador escribió los mismos hechos dos veces

Un análisis del prólogo es una derivación. El compilador emite una segunda para el unwinder, y ambas deben coincidir.

En Windows la segunda derivación es `.pdata` y `.xdata`. Compila el objeto `-O2` sin `-fno-asynchronous-unwind-tables` y `llvm-objdump -h` muestra `.xdata` de 0x34 bytes y `.pdata` de 0x48 bytes. 0x48 es 72, seis entradas `RUNTIME_FUNCTION` de 12 bytes con tres reubicaciones `IMAGE_REL_AMD64_ADDR32NB` cada una. Las seis son `sum_varargs`, `keeps`, `call8`, `call_varargs`, `call_pair` y `call_big`. Las otras seis funciones son leaves, y la página de manejo de excepciones dice que «si la búsqueda no encuentra una entrada en la tabla de funciones, se asume que el código forma parte de una función leaf, y RSP direcciona directamente el puntero de retorno».

Los bytes `.xdata` de `keeps` son `01 07 04 00 07 32 03 30 02 70 01 60`. `UNWIND_INFO` empieza con Version en 3 bits y Flags en 5 bits: versión 1, sin flags. SizeOfProlog es 7, CountOfCodes es 4, FrameRegister y FrameOffset son 0. Cada `UNWIND_CODE` es un desplazamiento en el prólogo y un byte de código de operación e info. `07 32`: en el desplazamiento 7, op 2 es `UWOP_ALLOC_SMALL`, info 3 significa `3 * 8 + 8 = 32` bytes. `03 30`: op 0 es `UWOP_PUSH_NONVOL`, registro 3 es `rbx`. `02 70`: `rdi`. `01 60`: `rsi`. Los códigos se almacenan en orden inverso de ejecución, y nombran los mismos tres pushes y la misma reserva de 32 bytes que los bytes `56 57 53 48 83 ec 20`. La entrada `sum_varargs` es `01 01 01 00 01 02 00 00`: un prólogo de 1 byte con un código, `UWOP_ALLOC_SMALL` de 8 bytes. Así ve el unwinder a `pushq %rax`: una reserva, porque `%rax` es volátil y no se está guardando nada.

En Linux la segunda derivación es `.eh_frame`, que el psABI 4.2.4 define y la sección 6.4 de DWARF 5 codifica. `llvm-dwarfdump --eh-frame` sobre el objeto reubicable imprime un FDE por función y resuelve las reubicaciones `R_X86_64_PC32`, así que los rangos son utilizables. Para `keeps`:

```text
  DW_CFA_def_cfa_offset: +16
  DW_CFA_def_cfa_offset: +24
  DW_CFA_def_cfa_offset: +32
  DW_CFA_offset: RBX -32
  DW_CFA_offset: R14 -24
  DW_CFA_offset: RBP -16
```

La CFA es el puntero de pila antes de la llamada, 8 por encima del puntero de pila de entrada, así que `RBP -16` es el desplazamiento de entrada -8, `R14 -24` es -16, `RBX -32` es -24, y el desplazamiento CFA más profundo de 32 es el marco de 24 bytes más la dirección de retorno. El FDE AArch64 de `keeps` dice `DW_CFA_def_cfa: W29 +48` con `W29 -48`, `W30 -40`, `W21 -32`, `W20 -16`, `W19 -8`. Allí la CFA es el propio puntero de pila de entrada, así que los desplazamientos son los desplazamientos de marco sin conversión, y la CFA se define a partir de `x29` mientras el registro de marco está vivo. `eh_frame_cross_check()` ejecuta esta comparación para los 12 FDE de ambos objetos. Una entrada requirió cuidado: `call8` bajo System V empuja dos argumentos salientes a mitad del cuerpo, así que su desplazamiento CFA más profundo es 32 mientras su marco del prólogo es 8, y la comprobación compara el puntero de pila más profundo que alcanza el cuerpo, 24, más 8.

## Cómo llaman las herramientas a esto

Cada herramienta de este campo tiene una estructura de datos para la convención de llamada y un pase que asigna una a una función. Los nombres difieren y las carencias difieren. Las herramientas cerradas se describen a partir de su documentación; las abiertas se ejecutaron sobre los fixtures y su salida se captura junto a los objetos.

**Ghidra 12.1.4 (Apache-2.0).** Las reglas viven en archivos de especificación de compilador, `.cspec`, junto al lenguaje SLEIGH. `x86-64-gcc.cspec` declara un `<default_proto>` llamado `__stdcall`, «derivado de System V Application Binary Interface AMD64 Architecture Processor Supplement de abril de 2016», con listas `<pentry>` para `XMM0_Qa` a `XMM7_Qa` y `RDI, RSI, RDX, RCX, R8, R9`, una entrada de pila en el desplazamiento 8, una regla `join_dual_class` para tipos de hasta 16 bytes, salidas `XMM0_Qa, XMM1_Qa, RAX, RDX`, y `hidden_return` para el resto. `x86-64-win.cspec` declara `__fastcall` con cuatro elementos `<group>` que emparejan `XMM0_Qa` con `RCX`, `XMM1_Qa` con `RDX`, y así sucesivamente, que es la regla posicional, una entrada de pila en el desplazamiento 40, `convert_to_ptr` para estructuras de 3, 5, 6 o 7 bytes con el comentario «solo las estructuras de tamaño 8,16,32,64 bits pueden empaquetarse en registro», `unaffected` que lista `RBX RBP RDI RSI RSP R12` a `R15` y `XMM6` a `XMM15`, y un `localrange` de pila 8 a 39, que es el espacio de sombra. `AARCH64.cspec` declara `__cdecl` cuya primera entrada es `x8` con `storage="hiddenret"`, luego `q0` a `q7` y `x0` a `x7`, `convert_to_ptr` para estructuras de 17 bytes o más, y `killedbycall` que incluye `x8` con el comentario «registro de ubicación del resultado indirecto, que no se refleja en la lista pentry». La etapa final del decompilador se llama «Establish Function's Prototype»; los analizadores son «Call Convention ID» y «Decompiler Parameter ID»; la opción de programa «Prototype Evaluation» elige el modelo por defecto.

**IDA Pro e IDA Free (Hex-Rays, comercial; versión actual 9.4, build 9.4.260714).** El tipo de función es una declaración C establecida mediante SetType, e «IDA usará la información de tipos para comentar el desensamblado con la información sobre los argumentos de la función». Las ubicaciones que ninguna convención estándar produce se escriben en la convención propia de IDA: `int __usercall func@<ebx>(int x, int y@<esi>)` pone el resultado en `EBX` y `y` en `ESI`, y `@<^12.4>` nombra una ubicación de pila por desplazamiento y tamaño. `__userpurge` es lo mismo con limpieza de pila del callee. La misma página lista `__spoils` para el conjunto clobbered, y `__hidden`, `__return_ptr` y `__struct_ptr` para los argumentos implícitos que esta lección recupera a mano. La acción «Decompile as call» del decompilador acepta un prototipo `__usercall` para una instrucción. IDA Free solo soporta x86 y x86-64.

**Binary Ninja 6.0 «Krypton» (Vector 35, comercial, con una edición Free que decompila x86, x86_64, ARMv7 y AArch64).** Un `Platform` «contiene toda la información relacionada con el entorno de ejecución del binario, principalmente las convenciones de llamada usadas, el sistema operativo y la arquitectura», y la lista incluye `linux-x86_64`, `windows-x86_64`, `linux-aarch64` y `mac-aarch64`, cada uno con un `default_calling_convention`. Un `CallingConvention` tiene `int_arg_regs`, `float_arg_regs`, `callee_saved_regs`, `caller_saved_regs`, `int_return_reg`, `high_int_return_reg`, `float_return_reg`, y dos flags que codifican directamente las diferencias de esta lección: `arg_regs_share_index`, «cuando es True, el N-ésimo argumento consume la N-ésima ranura de ambas listas de registros, enteros y float, sin importar su tipo», y `stack_reserved_for_arg_regs`, «el espacio de sombra/home usado por la convención de llamada de Windows x64». `eligible_for_heuristics`, `required_arg_regs` y `required_clobbered_regs` impulsan su detección heurística de convenciones. Los tipos de plataforma son cabeceras C bajo `types/platform/`, una por nombre de plataforma.

**radare2 6.2.4 (LGPL-3.0, ejecutado aquí).** `afcl` lista las convenciones que conoce el plugin de arquitectura: `amd64 amd64syscall dlang golang golang_abi0 ms p9 reg swift` para x86-64 y `arm64 dlang golang p9 reg swift` para AArch64. `afc` reporta la convención de la función actual, `afcr` imprime `cc.amd64.arg0: rdi` hasta `arg5: r9` y `ret0: rax`, y los perfiles son archivos SDB llamados `cc-ARCH-BITS.sdb`. radare2 eligió `amd64` para el objeto ELF y `ms` para el objeto COFF, que es el reparto correcto. `afv` lista argumentos y variables, y `afs` imprime una firma. En el objeto Linux `-O2`, `afv` encontró siete argumentos para `eight_args` y descartó `rcx`; en el objeto Windows encontró `rcx, rdx, r8` y cuatro ranuras de pila y descartó `r9`. Ambos registros ausentes aparecen solo dentro de un `lea`. En `mixed` reportó `double arg1 @ xmm0, arg2 @ xmm1, arg3 @ xmm2` en Linux y ningún argumento en Windows. En AArch64 encontró `x0` a `x7` para `eight_args`, y para `big_ret` listó `x0` y `double arg2 @ d1` donde la función lee `x8` y carga una constante en `q1`. Cada firma `afs` empieza con `void`, porque el tipo de retorno no se infiere. En `-O0`, donde cada argumento se hace store al marco, `afv` encontró los ocho argumentos de `eight_args` con `rbp+0x10` y `rbp+0x18` para el par en pila.

**rizin 0.9.1 (LGPL-3.0, ejecutado aquí) y Cutter 2.5.0.** `afcl` lista `amd64 amd64syscall ms reg swift`. `afc` devolvió `amd64` para el objeto COFF, así que el perfil de Microsoft existe y no fue seleccionado a partir del formato. `afi` listó siete argumentos para `eight_args` en Linux, de nuevo sin `rcx`, y en Windows `r8, rcx, rdx` con tres ranuras de pila, sin `r9` y sin la ranura en `0x40`. `afv` no existe; el comando de listado es `afvl`. Cutter es la interfaz gráfica sobre rizin.

**angr 10.0.3 (BSD-2, ejecutado aquí).** `CFGFast` seguido de `CompleteCallingConventions(recover_variables=True)` fija `function.calling_convention` en `SimCCSystemVAMD64`, `SimCCMicrosoftAMD64` o `SimCCAArch64`, según el formato del binario, y `function.prototype` en una firma. Recuperó los ocho argumentos de `eight_args` en los tres destinos, el puntero oculto de `big_ret` en x86-64 como `(BOT*, long long) -> BOT*`, la estructura por referencia del `by_value` de Windows como `(BOT*, BOT*) -> BOT*`, y el variádico System V `sum_varargs` como `(long long, ...)`. Sus carencias son distintas de las de radare2: `mixed` volvió como `(long long, long long, double, float)` en System V y AArch64, los registros correctos en el orden equivocado, porque la lista de enteros se imprime antes que la de floats; el `big_ret` de AArch64 volvió como `(long long) -> double`, así que se pasó por alto la convención `x8` y los stores vectoriales se leyeron como resultado; y el `sum_varargs` de AArch64 volvió con 16 parámetros, toda el área de guardado de registros.

**Otros.** Hopper 6.6.0 es un desensamblador y decompilador comercial para macOS y Linux; su manejo de convenciones no se ejecutó ni documentó para esta lección. lldb 1703 y gdb muestran el marco en vivo con `frame info` y `register read`, que es la vista dinámica de la lección 42 de los mismos desplazamientos. Compiler Explorer muestra los tres listados lado a lado a partir del fuente, que es la manera más rápida de confirmar una regla antes de buscarla en los bytes.

| Concepto | Ghidra | IDA | Binary Ninja | radare2 / rizin | angr | esta lección |
|---|---|---|---|---|---|---|
| El objeto convención | `prototype` en un `.cspec` | palabra clave de convención de llamada en el tipo de función | `CallingConvention` en un `Platform` | nombre `afc`, `cc-ARCH-BITS.sdb` | subclase `SimCC` | `expected_locations(abi, name)` |
| Predeterminado por destino | `<default_proto>` por cspec | configuración del compilador | `Platform.default_calling_convention` | `afc=`, `anal.cc` | por formato | `describe_object()` |
| Registros de argumentos | lista `<pentry>`, `<group>` para posicional | `@<reg>` en `__usercall` | `int_arg_regs`, `float_arg_regs`, `arg_regs_share_index` | `cc.NAME.argN` | `ARG_REGS`, `FP_ARG_REGS` | `INT_ARG_REGS`, `FLOAT_ARG_REGS` |
| Espacio de sombra | `localrange` pila 8 a 39 | implícito | `stack_reserved_for_arg_regs` | `cc.ms.argn=stack` | `STACKARG_SP_DIFF` | `STACK_ARG_BASE[WIN64] = 40` |
| Puntero de resultado oculto | `hidden_return`, `storage="hiddenret"` | `__return_ptr`, `__hidden` | tipo de retorno demasiado grande para `int_return_reg` | no modelado | primer argumento `BOT*` | `HIDDEN_RETURN_REG` |
| Preservados por el callee | `<unaffected>` | `__spoils` lista lo contrario | `callee_saved_regs` | perfil | `CALLEE_CLEANUP` y arch | `CALLEE_SAVED` |
| Asignar una a una función | analizador «Call Convention ID», «Establish Function's Prototype» | usuario o biblioteca de tipos | detección heurística con `required_arg_regs` | `afc`, `afva`, `aaft` | `CallingConventionAnalysis` | lectura antes de escritura más el manual de reglas |

## Constrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames
python3 code/main.py
npx tsx code/main.ts
```

La salida es un reporte JSON. Para cada uno de los siete objetos nombra el formato, la máquina y el ABI, y para cada una de las doce funciones da los bytes del prólogo, los registros guardados con sus desplazamientos de entrada, el tamaño del marco, el puntero de marco, los registros de parámetros, los desplazamientos de los argumentos en pila, los spills, el registro de retorno o puntero oculto, las profundidades de llamada y los registros y stores salientes de los callers. Cada función termina con sus comprobaciones: la regla, el valor esperado a partir de la firma, el valor observado a partir de los bytes, y si coinciden. El reporte termina con las dos comprobaciones cruzadas de desenrollado y las capturas de las herramientas. A lo largo de los 84 análisis de función se ejecutan 489 comprobaciones y las 489 coinciden.

Forma esperada:

```json
{
  "objects": {
    "convention-x86_64-windows-O2": {
      "format": "COFF", "machine": "AMD64", "abi": "Microsoft x64", "checks": "73/73 agree",
      "functions": {
        "keeps": {
          "prologue": ["56  pushq %rsi", "57  pushq %rdi", "53  pushq %rbx", "48 83 ec 20  subq $0x20, %rsp"],
          "frameBytes": 56,
          "savedRegisters": [{"register": "rsi", "entryOffset": -8}, {"register": "rdi", "entryOffset": -16}, {"register": "rbx", "entryOffset": -24}],
          "parameterRegisters": ["rcx"],
          "returnRegisters": ["rax"],
          "calls": [{"callee": "ext", "depth": 56}],
          "checks": [{"rule": "Microsoft x64: the caller must always allocate ...", "expected": "at least 32 bytes ...", "observed": [56], "agree": true}, "..."]
        }
      }
    }
  },
  "sehCrossCheck": ["..."],
  "ehFrameCrossCheck": {"...": "..."}
}
```

Lee `code/main.py` en este orden:

1. `describe_object()` lee la cabecera ELF, COFF o Mach-O y la tabla de símbolos y devuelve el ABI y la lista de funciones.
2. `parse_listing()` divide el texto `llvm-objdump -d -r` en funciones, conserva el destino de reubicación de cada call y salto, y elimina los comentarios con el marcador de la sintaxis correcta: `#` para AT&T, `//` y `;` para AArch64, donde `#` introduce un inmediato.
3. `effect_x86()` y `effect_arm()` convierten una instrucción en lecturas, lecturas de dirección, escrituras, cargas, stores y un delta del puntero de pila. El último operando de AT&T es el destino; el primer operando de AArch64 es el destino excepto en stores, comparaciones y saltos. `lea` lee una dirección y no carga nada. El destino de `mov`, `cvtsi2sd`, `setcc` y el modismo de cero `xor r, r` es solo una escritura. Un call escribe todo el conjunto volátil. Un store con pre-índice mueve `sp` antes del acceso y una carga con post-índice lo mueve después.
4. `analyze_function()` recorre el cuerpo una vez hasta el primer `ret` o salto de cola. Sigue la profundidad del puntero de pila por debajo de su valor de entrada, así que un operando de memoria `disp(%rsp)` está en el desplazamiento de entrada `disp - depth` y `disp(%rbp)` está en `frame_pointer + disp`. Registra los registros de clase argumento que se leen antes de escribirse, las cargas en o por encima del primer desplazamiento de argumento en pila del ABI, los stores de registros de argumentos al marco, los accesos por debajo del puntero de pila actual, y la profundidad en cada llamada.
5. `_return_registers()` conserva un registro de resultado cuando su último acceso antes de la salida es una escritura. Una lectura como operando de datos mata al candidato; una lectura como base de dirección no, que es lo que mantiene vivo a `rax` en `big_ret` bajo Microsoft x64, donde `movq %rcx, %rax` va seguido de stores a través de `(%rax)`.
6. `expected_locations()` aplica los tres manuales de reglas a una firma C: las dos listas de System V con clases de eightbyte, las ranuras posicionales de Microsoft con estructuras por referencia, y los contadores de AAPCS64 con `x8` para resultados de más de 16 bytes.
7. `run_checks()` compara ambos y añade las reglas de marco: los registros preservados por el callee que se escriben deben guardarse, `(rsp + 8) % 16 == 0` o `sp % 16 == 0` en cada llamada, 32 bytes de sombra en cada llamada de Microsoft, ningún acceso por debajo del puntero de pila bajo Microsoft y AAPCS64 y como mucho 128 bytes bajo System V, y un epílogo que sea espejo del prólogo con el puntero de pila de vuelta en su valor de entrada.
8. `seh_cross_check()` y `eh_frame_cross_check()` leen los datos de desenrollado de los objetos compilados sin `-fno-asynchronous-unwind-tables` y los comparan con el análisis del prólogo.

Hay tres comandos más. `python3 code/main.py analyze convention-x86_64-windows-O2 keeps` imprime una función. `python3 code/main.py object FILE` imprime el veredicto de la cabecera. `python3 code/main.py seh` imprime el `UNWIND_INFO` decodificado de cada función que tenga uno.

## Úsalo

Usa el analizador en este orden sobre un objeto nuevo que hayas compilado.

1. Ejecuta `python3 code/main.py object FILE.o` y anota el ABI que nombra. Si la cabecera y tu comando de compilación discrepan, detente; uno de los dos está mal.
2. Captura `llvm-objdump -d -r FILE.o` junto al objeto y ejecuta el análisis. Lee los bytes del prólogo y los registros guardados antes que nada, y compara el tamaño del marco con los pushes y el `sub`.
3. Lee los registros de parámetros y los desplazamientos de pila contra tu firma del fuente. Un registro que la firma no explica es un puntero oculto, un marcador variádico o un registro de trabajo que el analizador tomó por un argumento. El último caso es un bug en la tabla de efectos. Arréglalo con una regla general para esa instrucción.
4. Lee las comprobaciones que discrepan, si las hay. Cada una nombra la regla en la que se apoya, así que lo primero que hay que comprobar es la regla, luego los bytes, luego el analizador.
5. Cuando el objeto tenga datos de desenrollado, ejecuta la comprobación cruzada. Dos derivaciones que coinciden son la evidencia más fuerte que esta lección produce.
6. Cuando otra herramienta esté instalada, captura su salida con el comando exacto y compara. Donde coincide tienes tres derivaciones. Donde difiere tienes un registro concreto y una instrucción concreta que mirar, y eso es un hallazgo para la lección 35.

## Laboratorio interactivo

### Laboratorio A: una instrucción, tres efectos

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames/code
python3 -q
```

Ejecuta:

```python
from main import *
effect(Instruction(0, "48 8d 04 0a", "leaq", "(%rdx,%rcx), %rax"), SYSV)
effect(Instruction(0, "f2 0f 2a d7", "cvtsi2sd", "%edi, %xmm2"), SYSV)
effect(Instruction(0, "a9bd7bfd", "stp", "x29, x30, [sp, #-0x30]!"), AAPCS64)
```

Anota las lecturas, las lecturas de dirección, las escrituras y el delta de pila que esperas antes de cada call. Luego cambia `[sp, #-0x30]!` a `[sp], #0x30` con `ldp` y observa cómo el delta pasa de `sp_delta` a `post_sp_delta`.

### Laboratorio B: el marco de keeps

```python
info, listing = load_fixture("convention-aarch64-linux-O2")
keeps = analyze_function("keeps", listing["keeps"], info.abi)
keeps.saved
keeps.frame_pointer
[c.to_dict() for c in frame_cells(keeps)]
```

Compara los desplazamientos con la decodificación a mano de arriba. Luego carga `convention-arm64-macos-O2` y ejecuta las mismas tres líneas; el registro de marco se mueve a -16 y cuatro registros quedan por debajo. Luego carga `convention-x86_64-linux-O2-fp` y lee `saved` para `keeps`: el puntero de marco vuelve, y con él un `pushq %rax` cuyo único trabajo es hacer `(rsp + 8)` múltiplo de 16 en la llamada.

### Laboratorio C: lectura antes de escritura en mixed

```python
info, listing = load_fixture("convention-x86_64-linux-O2")
mixed = analyze_function("mixed", listing["mixed"], info.abi)
mixed.param_registers
mixed.return_registers
expected_locations(SYSV, "mixed")["parameters"]
expected_locations(WIN64, "mixed")["parameters"]
```

La lista de System V es `rdi, xmm0, rsi, xmm1` y la de Microsoft es `rcx, xmm1, r8, xmm3`. Ahora carga el objeto de Windows y ejecuta las tres primeras líneas otra vez. Luego abre la captura de radare2 del objeto de Linux y busca `[afv mixed]`: tres doubles. Encuentra la instrucción que explica el tercero.

### Laboratorio D: la segunda opinión del unwinder

```python
for row in seh_cross_check():
    print(row["function"], row["sizeOfProlog"], row["unwindPushes"], row["unwindAllocBytes"], row["agree"])
for row in eh_frame_cross_check("convention-x86_64-linux-O2-eh"):
    print(row["function"], row["cfiSaved"], row["cfiMaxOffset"], row["deepestStack"], row["agree"])
```

Encuentra el `pushq %rax` de `sum_varargs` en la tabla SEH y explica por qué el código de desenrollado lo registra como una reserva. Luego encuentra `call8` en la tabla `.eh_frame` y explica el 32.

## Laboratorio de práctica

Añade un cuarto destino y un cuarto manual de reglas.

Requisitos:

- Compila `convention.c` con `-target x86_64-apple-macos -O2` y captura su listado. Extiende `describe_object()` para leer el `cputype` de Mach-O 0x01000007 y mapearlo al psABI System V, que Apple sigue en x86-64, con el prefijo de símbolo `_`.
- Comprueba que cada función concuerda con las comprobaciones de System V. Registra la única diferencia que encuentres en los prólogos: Darwin conserva el puntero de marco en todos los niveles de optimización.
- Añade una compilación `-fstack-protector-strong` del objeto Linux x86-64. Extiende el escaneo del prólogo para que la carga del canary desde `%fs:0x28` y el store por debajo de los locales se registren como una celda `canary`, y la comparación antes de `ret` como la comprobación que custodia el epílogo.
- Añade un test que falle cuando un store de canary se cuente como un argumento en pila (spill).
- Escribe a mano el marco de un código del estilo de `with_canary` antes de ejecutar el analizador, y conserva el dibujo junto al test.

El éxito significa que `python3 code/main.py` reporte el objeto nuevo con todas las comprobaciones coincidiendo, y que las celdas de marco de la función protegida muestren el canary entre los locales y los registros guardados.

## Artefacto de la lección

Esta lección incluye `outputs/skill-calling-conventions-and-stack-frames.md`. Úsalo para convertir un objeto que hayas compilado, su listado y las firmas C en ubicaciones de parámetros, una disposición de marco, un registro de retorno y una comprobación de cada inferencia contra la regla en la que se apoya y contra los datos de desenrollado del compilador. Exige primero el veredicto de ABI de la cabecera, prohíbe leer los destinos de `cvtsi2sd` o `xor r, r` como lecturas, y termina con la primera discrepancia.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La verificación debería probar:

- las cabeceras ELF, COFF y Mach-O de los siete objetos nombran System V, Microsoft x64, AAPCS64 y Apple arm64
- la tabla de símbolos de cada objeto lista las mismas doce funciones, con el prefijo Mach-O `_` y la etiqueta `ltmp0` resuelta
- el parser del listado conserva `ext` como destino del call y mantiene intactos los inmediatos de AArch64 como `#-0x30`
- `leaq (%rdx,%rcx), %rax` lee dos registros de dirección y no carga nada; `xorl %eax, %eax` y `cvtsi2sd` son de solo escritura; un `stp` con pre-índice mueve `sp` antes del store y un `ldp` con post-índice después de la carga
- `keeps` en `-O2` es `55 41 56 53` en System V con un marco de 24 bytes y sin puntero de marco, `56 57 53 48 83 ec 20` en Microsoft x64 con un marco de 56 bytes, y `a9bd7bfd` primero en AArch64 con el registro de marco en -48
- la compilación de Apple coloca el registro de marco en -16 por encima de cuatro registros guardados
- cada función tiene puntero de marco en `-O0` en Linux y ninguno en `-O2`, y `-fno-omit-frame-pointer` lo recupera con un push de alineación
- la función leaf `-O0` usa 8 bytes de zona roja bajo System V, `pushq %rax` bajo Microsoft x64, y `sub sp, sp, #0x10` bajo AAPCS64; `-mno-red-zone` elimina el uso de la zona roja
- cada epílogo es espejo de su prólogo y el puntero de pila vuelve al valor de entrada
- `eight_args` lee seis registros y las ranuras 8 y 16, cuatro registros y las ranuras 40 a 64, o `x0` a `x7`, en ambos niveles de optimización
- `mixed` es `rdi, xmm0, rsi, xmm1` bajo System V y `rcx, xmm1, r8, xmm3` bajo Microsoft x64, con `xmm0` como resultado en ambos
- la estructura de 16 bytes viaja en dos registros bajo System V y AAPCS64 y por referencia detrás de un puntero oculto bajo Microsoft x64
- la estructura de 32 bytes se devuelve a través de `rdi`, `rcx` o `x8`
- el callee variádico lee `%al`, manda `rdx, r8, r9` a sus homes en 16, 24, 32, guarda `x1` en `x7` y `q0` en `q7`, o lee el puntero de pila del caller en Apple
- los callers establecen los registros esperados, hacen store de 7 y 8 en 0 y 8, o de 5 a 8 en 32 a 56, ponen `%al` a cero para la llamada variádica, y pasan la dirección del búfer de resultado en `rdi`, `rcx` o `x8`
- las 489 comprobaciones concuerdan con sus reglas
- las seis entradas `UNWIND_INFO` coinciden con el análisis del prólogo y las leaves no tienen ninguna
- los 24 FDE coinciden con los desplazamientos de registros guardados y el puntero de pila más profundo
- las capturas de herramientas registran el `amd64` y el `ms` de radare2, el `amd64` de rizin sobre el objeto COFF, el `rcx` ausente, los tres doubles y los prototipos de angr
- los datos de figura incrustados en el módulo del sitio coinciden con la salida del analizador

## Modos de fallo en producción

| Fallo | Lo que reporta la herramienta débil | Lo que el análisis debe probar |
|---|---|---|
| Objeto COFF leído como System V | `rdi` y `rsi` como argumentos que la función nunca lee | La cabecera dice 0x8664; la convención es Microsoft x64 |
| Registro leído solo dentro de un `lea` | Siete argumentos para una función de ocho argumentos | Los registros base e índice son lecturas |
| Destino de `cvtsi2sd` contado como lectura | Un tercer argumento double en `xmm2` | La primera escritura a `xmm2` es una escritura; `mixed` tiene dos argumentos SSE |
| Ranuras posicionales leídas como secuencias | `xmm0` nombrado como el argumento double en Windows | La ranura 1 es `XMM1`, la ranura 3 es `XMM3` |
| `push rbp` tomado como puntero de marco | Un puntero de marco en una función `-O2` que usa `rbp` como acumulador | Solo `mov %rsp, %rbp` tras el push crea uno |
| Zona roja medida desde el puntero de pila de entrada | 216 bytes «por debajo del puntero de pila» | 128 bytes por debajo del puntero de pila actual tras un `sub` de 88 bytes |
| Espacio de sombra tratado como locales | Argumentos en pila en 8 a 32 | Los argumentos en pila de Microsoft empiezan en 40 |
| `lea` tratado como carga | Un argumento en pila en `0x60(%rsp)` en un callee variádico | `lea` calcula `overflow_arg_area`; no carga nada |
| Puntero oculto leído como argumento normal | `big_ret(void *, long long)` | El puntero se usa store a través de él y se copia a `rax`, `rax`, o se queda en `x8` |
| CFA más profunda comparada con el marco del prólogo | Una discrepancia en un caller que empuja argumentos salientes | Compara con el puntero de pila más profundo que alcanza el cuerpo |
| Convención afirmada a partir de la ISA | `amd64` para un objeto COFF | El formato elige el manual de reglas, luego la ISA elige los registros |
| Prototipo aceptado de una sola herramienta | Tres doubles, o dieciséis parámetros variádicos | La firma del fuente o una segunda derivación deben coincidir |

## Regla operativa

Lee la cabecera antes de la primera instrucción, y nombra el manual de reglas. Sitúa cada registro guardado y cada argumento en un desplazamiento desde el puntero de pila de entrada, y compruébalo contra la regla que lo puso ahí y contra los datos de desenrollado que el compilador escribió para el mismo marco. Trata el prototipo de una herramienta como una afirmación hasta que los bytes o el fuente lo confirmen.

## Lecturas complementarias

- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, versión 1.0 (secciones 3.2.1 a 3.2.3, 4.2.4)](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Convención de llamada de Microsoft x64](https://learn.microsoft.com/en-us/cpp/build/x64-calling-convention)
- [Uso de pila de Microsoft x64](https://learn.microsoft.com/en-us/cpp/build/stack-usage)
- [Prólogo y epílogo de Microsoft x64](https://learn.microsoft.com/en-us/cpp/build/prolog-and-epilog)
- [Manejo de excepciones de Microsoft x64: RUNTIME_FUNCTION, UNWIND_INFO, UNWIND_CODE](https://learn.microsoft.com/en-us/cpp/build/exception-handling-x64)
- [Arm Procedure Call Standard para la arquitectura Arm de 64 bits (AAPCS64), edición 2025Q4](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [Apple: escribir código ARM64 para plataformas Apple](https://developer.apple.com/documentation/xcode/writing-arm64-code-for-apple-platforms)
- [DWARF Debugging Information Format versión 5, sección 6.4 Call Frame Information](https://dwarfstd.org/doc/DWARF5.pdf)
- [Valores por defecto del puntero de marco en el driver de Clang, `useFramePointerForTargetByDefault` en `CommonArgs.cpp`](https://github.com/llvm/llvm-project/blob/main/clang/lib/Driver/ToolChains/CommonArgs.cpp)
- [Referencia de la línea de comandos de Clang: `-fomit-frame-pointer`, `-momit-leaf-frame-pointer`](https://clang.llvm.org/docs/ClangCommandLineReference.html)
- [Cambio de Fedora 38: punteros de marco por defecto](https://fedoraproject.org/wiki/Changes/fno-omit-frame-pointer)
- [Ubuntu 24.04: ingeniería de rendimiento con punteros de marco por defecto](https://ubuntu.com/blog/ubuntu-performance-engineering-with-frame-pointers-by-default)
- [Especificación de compilador de Ghidra: `x86-64-gcc.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/x86/data/languages/x86-64-gcc.cspec)
- [Especificación de compilador de Ghidra: `x86-64-win.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/x86/data/languages/x86-64-win.cspec)
- [Especificación de compilador de Ghidra: `AARCH64.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/AARCH64/data/languages/AARCH64.cspec)
- [Hex-Rays: SetType y la convención `__usercall`](https://docs.hex-rays.com/ida-actions/settype)
- [Hex-Rays: Decompile as call](https://docs.hex-rays.com/ida-actions/hx_userdefinedcall)
- [API de Binary Ninja 6.0: módulo `callingconvention`](https://api.binary.ninja/binaryninja.callingconvention-module.html)
- [API de Binary Ninja 6.0: módulo `platform`](https://api.binary.ninja/binaryninja.platform-module.html)
- [Documentación de usuario de Binary Ninja: tipos de plataforma](https://docs.binary.ninja/guide/types/platformtypes.html)
- [The Official Radare2 Book: convenciones de llamada](https://book.rada.re/analysis/calling_conventions.html)
- [The Official Radare2 Book: análisis de código](https://book.rada.re/analysis/code_analysis.html)
- [Documentación de angr: pases de análisis del decompilador, incluida la recuperación de convenciones de llamada](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [Publicación de radare2 6.2.4](https://github.com/radareorg/radare2/releases/tag/6.2.4)
- [Publicación de rizin 0.9.1](https://github.com/rizinorg/rizin/releases/tag/v0.9.1)