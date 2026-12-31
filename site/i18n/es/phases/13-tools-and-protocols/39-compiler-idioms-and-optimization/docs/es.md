# Idioms del compilador: qué le hace la optimización a tu código y cómo leerlo de vuelta

> Un compilador optimizador reemplaza los constructos del código fuente con formas de instrucciones más baratas. Cada forma tiene una derivación, y esta lección construye el reconocedor que ejecuta la derivación hacia atrás y la comprueba contra el código fuente.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript, C, ensamblador x86-64, ensamblador AArch64
**Prerrequisitos:** Fase 13 · 33 (desensamblado y flujo de control), Fase 13 · 34 (elevación a pseudocódigo), Fase 13 · 38 (convenciones de llamada)
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Derivar el número mágico y el desplazamiento para la división por cualquier constante con la cota de Granlund-Montgomery, y recuperar el divisor a partir de las constantes que clang emitió.
- Nombrar las cinco formas en que LLVM genera (lower) un `switch` y leer el número de entradas, la ubicación de la tabla y las entradas desde el objeto.
- Leer un bucle vectorizado como carriles, acumuladores, elementos por iteración, máscara del trip count (número de iteraciones), reducción y bucle de residuo.
- Reconocer llamadas en cola (tail calls), callees inlineados, selects sin ramificaciones y bucles que se convirtieron en `memset` o `memcpy`.
- Informar cada idiom con sus instrucciones de evidencia y su forma fuente decodificada, en x86-64 y en AArch64, desde `-O0` hasta `-O3`.
- Comparar el resultado con lo que Ghidra, angr, radare2, rizin y lldb muestran para los mismos bytes.

## El problema

Compilaste `idioms.c` con `-O2` y le preguntaste a un agente qué hace `div7u`. El agente leyó `imulq $0x24924925, %rax, %rax` y respondió que la función multiplica por 613566757, desplaza y suma. Cada palabra es cierta. La función calcula `x / 7`.

El mismo objeto contiene un `switch` con siete casos que no tiene ningún salto, un `switch` con cinco casos que es una tabla de saltos, un `switch` con dos casos que es un `sete` y un `cmovne`, y un bucle sobre enteros `n` que procesa ocho enteros por iteración en dos registros `xmm` y luego termina el resto en un segundo bucle. En `-O0` el mismo código fuente produjo `divl`, tablas de saltos de siete entradas y un bucle escalar. En `-O1` el switch de siete casos se convirtió en una tabla de valores y el bucle vectorizado aún no existía.

Estas formas son idioms. Un compilador emite cada uno a partir de una regla que puedes leer en su código fuente, y cada uno puede decodificarse de vuelta al constructo del que proviene. La decodificación es aritmética, y la aritmética se puede comprobar. La lección 34 demostró uno de ellos, la multiplicación por `0x66666667`. Esta lección construye el reconocedor para todos ellos, lo ejecuta sobre 18 compilaciones de nuestro propio código y verifica los 373 informes contra el código fuente en C.

```figure
re-39-idioms-by-level
```

## Un idiom es una forma con una derivación

Un idiom es una secuencia de instrucciones que el compilador emite para un constructo fuente. Tres cosas lo hacen reconocible: tiene una forma fija, los operandos llevan constantes que la derivación predice y la forma difiere de la que un programador escribiría a mano.

El reconocedor en `code/main.py` trabaja sobre el texto de `llvm-objdump -d -r`, que la lección 33 estableció como el oráculo para los límites de instrucción. Analiza cada función en instrucciones con dirección, bytes, mnemónico, operandos y la línea de reubicación que sigue a cada una. Lee el archivo objeto solo para dos cosas: los bytes de `.rodata`, donde viven las tablas de valores, y las entradas `.rela.rodata`, donde viven los destinos de las tablas de saltos antes del enlazado.

Cada detección es un registro `Idiom` con un `kind`, una forma `source` decodificada, una lista de direcciones `evidence`, un diccionario `detail` y una bandera `verified`. La bandera proviene del código fuente en C. `parse_source()` lee `idioms.c`, encuentra cada función y extrae los divisores tras `/` y `%`, los multiplicadores tras `*`, los casos `switch` y sus valores, los operadores `? :`, los bucles `for` y los callees. Un idiom de división se verifica cuando su divisor está en la lista de divisiones de la función. Una tabla de consulta se verifica cuando sus entradas coinciden con los valores de los casos, hasta un factor constante. Una llamada en cola se verifica cuando el callee se invoca en el código fuente. El informe de la demo termina con una lista `unverified`, y la suite de pruebas comprueba que la lista está vacía en las 18 compilaciones.

La decodificación necesita nombres. El reconocedor ejecuta un pequeño evaluador simbólico sobre los bloques básicos de cada función, en orden del listado, con los nombres de los parámetros del código fuente en los registros de argumentos de las convenciones System V y AAPCS64 de la lección 38. Los huecos de pila se rastrean por su texto de operando, de modo que el código `-O0` lee a través de sus spills. En la entrada de cada bloque se fusionan los estados de los predecesores, y donde difieren, un nombre que un idiom anterior asignó gana sobre una constante. Así es como `cmovll %edx, %eax` en `digest` se lee de vuelta como `sum % 10 < 5 ? sum % 10 : 5`: el idiom del bucle nombró al acumulador `sum`, el idiom de división nombró su cociente `sum / 10`, y el idiom de módulo nombró su resultado `sum % 10`. El código fuente escribe `rem > 5 ? 5 : rem`. Ambas expresiones dan el menor entre `rem` y 5, y coinciden en `rem == 5`.

## División por una constante

Granlund y Montgomery, "Division by Invariant Integers using Multiplication" (PLDI 1994), reemplazan `n / d` por una multiplicación y un desplazamiento. Elige un desplazamiento `s` y un multiplicador `m = ceil(2^s / d)`. Entonces `floor(n * m / 2^s)` es igual a `floor(n / d)` para todo `n` en rango cuando el error `e = m * d - 2^s` es lo bastante pequeño. Para `n` sin signo de 32 bits, la cota es `e <= 2^(s - 32)`. Para `n` con signo con `|n| < 2^31`, la cota es `e <= 2^(s - 31)`, y un ajuste de signo suma 1 cuando `n` es negativo, porque el redondeo floor redondea mal para cocientes negativos.

`magic_numbers(d, bits, signed)` en `main.py` busca `s` hacia arriba desde 32 y devuelve el primer par que satisface la cota. Esa búsqueda reproduce cada constante que clang emitió en los fixtures.

### 10 sin signo, a mano

`2^35 / 10 = 3435973836.8`. El techo es `3435973837 = 0xCCCCCCCD`. El error es `0xCCCCCCCD * 10 - 2^35 = 2`, y la cota en `s = 35` es `2^3 = 8`. En `s = 34` el error sería 6 contra una cota de 4, así que 35 es el desplazamiento más pequeño. Comprueba con `n = 123`: `123 * 3435973837 = 422624781951`, y `422624781951 >> 35 = 12`.

clang emite exactamente esto para `div10u` en `-O2` en x86-64:

```text
       0: 89 f9                        	movl	%edi, %ecx
       2: b8 cd cc cc cc               	movl	$0xcccccccd, %eax
       7: 48 0f af c1                  	imulq	%rcx, %rax
       b: 48 c1 e8 23                  	shrq	$0x23, %rax
```

`0x23` es 35. El `movl %edi, %ecx` extiende con ceros el argumento de 32 bits a un registro de 64 bits, que es la forma sin signo. El reconocedor lee el multiplicador del `movl $imm` que alimenta el `imulq` de dos operandos, lee el desplazamiento y llama a `divisor_from_magic(0xCCCCCCCD, 35)`. Esa función prueba `2^35 // m = 10` y 11, y acepta 10 porque `magic_numbers(10)` devuelve el mismo multiplicador y desplazamiento.

En AArch64 la misma función es `mov w8, #0xcccd; movk w8, #0xcccc, lsl #16; umull x8, w0, w8; lsr x0, x8, #35`. La constante llega en dos mitades de 16 bits, la multiplicación es `umull` y el desplazamiento se escribe en decimal. El reconocedor ensambla las mitades e informa el mismo divisor.

### 7 sin signo, a mano, con el ajuste de suma

`2^35 / 7 = 4908534052.57`. El techo es `4908534053 = 0x124924925`, que necesita 33 bits. El error es 3 contra una cota de 8, así que el desplazamiento es 35 y ningún desplazamiento menor funciona. Una multiplicación de 32 bits no puede contener al multiplicador, así que el compilador multiplica por los 32 bits bajos `0x24924925` y suma el dividendo de vuelta en una secuencia fija:

```text
      32: 48 69 c0 25 49 92 24         	imulq	$0x24924925, %rax, %rax
      39: 48 c1 e8 20                  	shrq	$0x20, %rax
      3d: 29 c7                        	subl	%eax, %edi
      3f: d1 ef                        	shrl	%edi
      41: 01 f8                        	addl	%edi, %eax
      43: c1 e8 02                     	shrl	$0x2, %eax
```

Léelo como `t = (n * 0x24924925) >> 32` y luego `q = (((n - t) >> 1) + t) >> 2`. El desplazamiento total es `32 + 1 + 2 = 35`. Con `n = 100`: `t = 14`, `(100 - 14) >> 1 = 43`, `43 + 14 = 57`, `57 >> 2 = 14`. El reconocedor detecta la cola `sub`, `shr`, `add`, `shr` tras un desplazamiento de 32 bits, suma `2^32` de vuelta al multiplicador y recupera el 7. `evaluate_division()` ejecuta esta secuencia exacta y la prueba la comprueba contra `n // 7` en los valores de borde de 32 bits. La forma AArch64 es `sub w9, w0, w8; add w8, w8, w9, lsr #1; lsr w0, w8, #2`, una instrucción más corta porque la suma con desplazamiento es una sola instrucción.

### 3 con signo, a mano

`2^32 / 3 = 1431655765.33`, techo `1431655766 = 0x55555556`, error 2, y la cota con signo en `s = 32` es `2^1 = 2`. La cota se cumple sin margen, así que el desplazamiento es 32 y clang usa `shrq $0x20`. Con `n = -7`: el producto es `-10021590362`, el desplazamiento aritmético por 32 da `-3`, el bit de signo está activo, así que el ajuste suma 1 y el resultado es `-2`, que en C es `-7 / 3`. Los fixtures con signo `div10s` y `div3s` llevan ambos el ajuste como `shrq $0x3f` sobre una copia del producto, seguido de `addl`.

### Lo que las constantes no son

El multiplicador por sí solo no nombra ningún divisor. `0x66666667` con desplazamiento 34 es 10. El mismo multiplicador con desplazamiento 33 es 5, como mostró la lección 34. Por eso el reconocedor siempre empareja el multiplicador con el desplazamiento total, y el campo `clangMatchesAlgorithm` registra que el par es el que produce la búsqueda. Las potencias de dos nunca usan la multiplicación. `magic_numbers()` las rechaza, porque el compilador emite en su lugar un desplazamiento con sesgo de signo, y `mod8s` en la siguiente sección muestra esa forma.

### El idiom pertenece al selector de instrucciones

En `-O0`, `div10u` es `movl $0xa, %ecx; xorl %edx, %edx; divl %ecx`. `div10s` es `cltd; idivl %ecx`. En el mismo objeto, `digest` divide la suma de su bucle por 10 con `imulq $0x66666667`. Una bandera explica la diferencia. El fixture `idioms-x86_64-nofastisel-O0.o` se compiló con `-O0 -mllvm -fast-isel=false`, y en él toda división es la multiplicación, incluida `div10u` con `movl $0xcccccccd, %ecx; imulq %rcx, %rax; shrq $0x23`. La división por hardware es la elección del selector de instrucciones rápido en `-O0`. La multiplicación es el lowering de SelectionDAG, que es lo que producen `UnsignedDivisionByConstantInfo` y `SignedDivisionByConstantInfo` de LLVM. El bloque `digest` que contiene la división también contiene un `switch`, y ese bloque fue a SelectionDAG. El reconocedor informa ambas formas, `hardware idivl` y `magic multiply`, y la figura muestra la función mixta `-O0`.

## El módulo sigue al cociente

`x % d` es `x - (x / d) * d`. El compilador calcula el cociente con el idiom de arriba, lo multiplica de vuelta y resta. En x86-64 la multiplicación de vuelta por 10 es `addl %ecx, %ecx; leal (%rcx,%rcx,4), %ecx`, que es `2 * q * 5`. En AArch64 es una instrucción, `msub w0, w8, w9, w0`, que calcula `w0 - w8 * w9` con `w9 = 10`. El reconocedor sigue el registro del cociente a través de las copias, rastrea el factor acumulado a través de `add`, `lea`, `shl` y `imul`, y acepta un `sub` cuando el factor es igual al divisor.

Cuando el mismo cociente también alimenta otra expresión, ambos idioms permanecen en el informe. En `-O1` el compilador calcula `sum / 10` una vez en `digest` y lo usa para el índice `switch` y para el módulo. En x86-64 incluso combina el cociente dos veces, `leal (%rax,%rsi), %edi` para el módulo y `addl %esi, %eax` para el switch. El reconocedor informa una división y un módulo, y marca el cociente como compartido. Un informe que aquí perdiera la división dejaría ilegible el índice `switch`.

El módulo con signo por una potencia de dos tiene su propia forma, porque el cociente nunca se calcula:

```text
      92: 8d 48 07                     	leal	0x7(%rax), %ecx
      95: 85 ff                        	testl	%edi, %edi
      97: 0f 49 cf                     	cmovnsl	%edi, %ecx
      9a: 83 e1 f8                     	andl	$-0x8, %ecx
      9d: 29 c8                        	subl	%ecx, %eax
```

Para un `x` negativo, el código sesga en 7 antes de enmascarar, de modo que la truncación redondee hacia cero como exige C. El valor enmascarado es `x` redondeado a un múltiplo de 8, y la resta deja `x % 8`. AArch64 lo hace con `negs w8, w0; and w9, w0, #0x7; and w8, w8, #0x7; csneg w0, w9, w8, mi`: enmascara tanto `x` como `-x`, y luego elige y niega según el signo. Ghidra nombra su regla para esto `RuleSignMod2nOpt`, con la breve descripción "Convert INT_SREM forms: `(V + (sign >> (64-n)) & (2^n-1)) - (sign >> (64-n)) => V s% 2^n`".

En `-O0` AArch64 escribe el módulo como `sdiv w9, w8, w10; mul w9, w9, w10; subs w0, w8, w9`. El reconocedor también acepta esa forma e informa `hardware sdiv + mul + subs`.

## Cinco formas de generar un switch

LLVM decide la forma de un `switch` en dos lugares. `SimplifyCFG::simplifySwitchLookup` se ejecuta en `-O1` y superiores y convierte un switch cuyos casos producen todos constantes en una tabla de valores, cuando hay al menos tres casos y el destino puede construir tablas de consulta. Sus tipos de tabla son `SingleValueKind`, `LinearMapKind`, `BitMapKind` y `ArrayKind`. El pipeline `-O0` nunca ejecuta este pass. Los switch restantes llegan a `SwitchLowering::findJumpTables` en la selección de instrucciones, que construye una tabla de saltos cuando el clúster tiene al menos `min-jump-table-entries` entradas, 4 por defecto, y es lo bastante denso: `NumCases * 100 >= Range * MinDensity` con `jump-table-density` 10 para funciones normales y 40 bajo `-Os`. Lo que queda se convierte en una búsqueda binaria sobre las constantes de los casos, con `splitWorkItem` eligiendo el pivote. Los fixtures contienen una función por cada resultado.

| Función | Fuente | `-O0` x86-64 | `-O2` x86-64 | `-O2` AArch64 |
|---|---|---|---|---|
| `linear_switch` | casos 0 a 6 devuelven 10 a 70 | tabla de saltos, 7 entradas | mapa lineal `10*k + 10`, default -1 | `madd` y `csinv` |
| `table_switch` | casos 0 a 6 devuelven 10 a 60 y luego 71 | tabla de saltos, 7 entradas | tabla de consulta en `.rodata+0x28` | tabla de consulta en `.rodata+0x0` |
| `call_switch` | casos 0 a 4 llaman a uno de cinco punteros | tabla de saltos, 5 entradas | tabla de saltos, 5 entradas | árbol de comparación, pivote 1 |
| `sparse_switch` | casos 1, 100, 10000, 1000000, 100000000 | cadena de comparaciones | árbol de comparación, pivote 9999 | árbol de comparación, pivote 9999 |
| `two_cases` | casos 3 y 4 devuelven 7 y 9 | cadena de comparaciones | cadena de selects `k != 3 ? (k == 4)*9 : 7` | dos `csel` |

### La tabla de consulta, leída desde el objeto

`table_switch` en `-O2`:

```text
      d0: b8 ff ff ff ff               	movl	$0xffffffff, %eax
      d5: 83 ff 06                     	cmpl	$0x6, %edi
      d8: 77 0c                        	ja	0xe6 <table_switch+0x16>
      da: 89 f8                        	movl	%edi, %eax
      dc: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		00000000000000df:  R_X86_64_PC32	.rodata+0x24
      e3: 8b 04 81                     	movl	(%rcx,%rax,4), %eax
      e6: c3                           	retq
```

La comprobación de límites `cmpl $6; ja` significa 7 entradas válidas. El sumando de reubicación `0x24` más los 4 bytes del campo relativo a RIP colocan la tabla en `.rodata+0x28`, la regla que derivó la lección 33. Los bytes allí son `0a 00 00 00 14 00 00 00 ...`, así que las entradas son `[10, 20, 30, 40, 50, 60, 71]`, y son iguales a los valores de los casos del código fuente. El ensamblador nombró esta tabla `.Lswitch.table.table_switch` en el archivo `.s`, con un comentario `@switch.table.table_switch`. En el objeto solo quedan la reubicación y los bytes. No hay saltos, así que el grafo de flujo de control tiene tres bloques.

La forma AArch64 construye la dirección de la tabla con `adrp x8` y `add x8, x8, #0x0`, cada uno con su propia reubicación a `.rodata`, y carga con `ldr w0, [x8, w0, uxtw #2]`. El reconocedor lee el sumando de la reubicación `add`.

### El mapa lineal, sin tabla alguna

`linear_switch` devuelve `10 * (k + 1)` para `k` en 0 a 6. `simplifySwitchLookup` detecta la relación afín y emite aritmética:

```text
      b0: 83 ff 07                     	cmpl	$0x7, %edi
      b3: 8d 04 bf                     	leal	(%rdi,%rdi,4), %eax
      b6: 8d 4c 00 0a                  	leal	0xa(%rax,%rax), %ecx
      ba: b8 ff ff ff ff               	movl	$0xffffffff, %eax
      bf: 0f 42 c1                     	cmovbl	%ecx, %eax
```

El evaluador lee `leal (%rdi,%rdi,4)` como `5*k`, `leal 0xa(%rax,%rax)` como `10*k + 10`, y el `cmovb` tras `cmpl $7` como `k < 7 ? 10*k + 10 : -1`. El reconocedor comprueba entonces la fórmula contra cada caso del código fuente y marca el idiom como verificado. AArch64 llega a la misma expresión con `madd w8, w0, w8, w9` y `csinv w0, w8, wzr, lo`, donde `csinv` con `wzr` produce `-1` en el camino default.

### La tabla de saltos, leída desde las reubicaciones

`call_switch` en `-O2` es la forma que la lección 33 recuperó en `grade` en `-O0`: `cmpl $4; ja`, un `leaq` a `.rodata-0x4`, un `movslq` de una entrada de 4 bytes, `addq`, y `jmpq *%rax`. Las cinco entradas son reubicaciones en `.rela.rodata`, y `target = addend - 4k` da `0x10c, 0x107, 0x10e, 0x110, 0x109`, cinco bloques distintos que cada uno hace un salto en cola (tail jump) a través de un puntero a función. El fixture `dispatch` escala esto a 16 casos: 16 entradas de reubicación en x86-64 y, en AArch64, una tabla comprimida de 16 bytes individuales leídos con `ldrb w11, [x9, x8]`, escalados por 4 con `add x10, x10, x11, lsl #2` y basados en un `adr` del bloque del primer caso. El reconocedor decodifica `[0x24, 0x74, 0x54, ...]` desde la tabla de bytes e informa `compressed: true`.

### El mismo switch en cuatro niveles

`digest` contiene un switch sobre `sum / 10` con casos de 6 a 10 y valores 1, 2, 4, 8, 8, y luego multiplica el resultado por 16. En x86-64 es una tabla de saltos en `-O0`, una tabla de consulta en `-O1` con entradas `[16, 32, 64, 128, 128]`, y de nuevo una tabla de saltos en `-O2` y `-O3`, cuyos cuatro bloques de casos almacenan `0x10`, `0x20`, `0x40`, `0x80`. Desde `-O1` hacia arriba, la multiplicación por 16 se ha movido a los casos. En `-O0` los casos almacenan 1, 2, 4 y 8, y la multiplicación se queda tras el switch. Para la tabla de consulta `-O1` el reconocedor compara las entradas con los valores del código fuente, encuentra una razón constante e informa `foldedFactor: 16`. En AArch64 la forma `-O2` es un árbol de comparación con un pivote en 8, pruebas de igualdad para 6, 7 y 8, y una prueba de rango `sub w9, w9, #9; cmp w9, #2; b.hs` que cubre los casos 9 y 10 en dos instrucciones. El reconocedor informa `rangeTests: [[9, 10]]`.

Dos banderas mueven estos límites. `-fno-jump-tables` convierte `table_switch`, `call_switch` y el switch `digest` en árboles de comparación en x86-64, con pivotes 2 y 4 para la función de siete casos. En AArch64, `-mllvm -min-jump-table-entries=4` deja `call_switch` como árbol de comparación, así que en ese destino el número de entradas no fue la entrada decisiva para un switch de cinco casos de llamadas indirectas. El fixture `idioms-arm64-jt4-O2.o` registra esa ejecución.

GCC pone ambas decisiones en `tree-switch-conversion.cc`, con las clases `jump_table_cluster`, `bit_test_cluster`, `switch_decision_tree` y `switch_conversion`. Su `-ftree-switch-conversion` está activado en `-O2`, `-fjump-tables` y `-fbit-tests` en `-O1`, y el umbral de la tabla de saltos viene de `case-values-threshold`, cuyo valor por defecto es el de la máquina. No hay GCC instalado en esta máquina, así que esos nombres provienen del código fuente y del manual de GCC, y Compiler Explorer es donde los puedes comprobar.

## Bucles: vectorizados, desenrollados o reemplazados

El vectorizador de bucles de LLVM está activado en `-O2`, `-O3` y `-Os`, y desactivado en `-O0` y `-O1`, una regla que data de LLVM 3.4 en enero de 2014. `sum_n` en `-O2` muestra cada parte de la forma:

```text
     1f6: 83 fe 07                     	cmpl	$0x7, %esi
     1f9: 77 09                        	ja	0x204 <sum_n+0x14>
     206: 81 e2 f8 ff ff 7f            	andl	$0x7ffffff8, %edx
     230: f3 0f 6f 14 37               	movdqu	(%rdi,%rsi), %xmm2
     235: 66 0f fe c2                  	paddd	%xmm2, %xmm0
     239: f3 0f 6f 54 37 10            	movdqu	0x10(%rdi,%rsi), %xmm2
     23f: 66 0f fe ca                  	paddd	%xmm2, %xmm1
     243: 48 83 c6 20                  	addq	$0x20, %rsi
     24a: 75 e4                        	jne	0x230 <sum_n+0x40>
     24c: 66 0f fe c8                  	paddd	%xmm0, %xmm1
     250: 66 0f 70 c1 ee               	pshufd	$0xee, %xmm1, %xmm0
     262: 66 0f 7e c8                  	movd	%xmm1, %eax
     270: 03 04 97                     	addl	(%rdi,%rdx,4), %eax
     279: 75 f5                        	jne	0x270 <sum_n+0x80>
```

La guarda `cmpl $7; ja` envía al bucle escalar los trip counts menores que 8. La máscara `andl $0x7ffffff8` redondea el trip count hacia abajo a un múltiplo de 8. El cuerpo carga 32 bytes por iteración en dos acumuladores `xmm`, cuatro carriles de 32 bits cada uno, así que el factor de vectorización es 4 y el factor de intercalado es 2. Después del bucle, `paddd`, dos `pshufd`, dos `paddd` más, y `movd` reducen los ocho carriles a un entero. El bucle en `0x270` es el residuo escalar para los últimos 0 a 7 elementos. El reconocedor encuentra el bucle por su arista de retorno (back edge), ve los registros SIMD, lee el número de carriles de `paddd`, cuenta los acumuladores distintos, divide el paso `0x20` entre 4, e informa `4 lanes x 2 accumulators = 8 elements per iteration`, con la máscara, la guarda, la reducción y el bucle de residuo como campos. AArch64 hace lo mismo con `ldp q2, q3`, dos `add v.4s`, `addv s0, v0.4s` y `fmov w8, s0`.

Un trip count fijo elimina el bucle. `sum4` es un `movdqu`, la reducción, y `movd`, sin back edge. `poly8` no puede vectorizarse, porque cada iteración depende del acumulador anterior, así que el compilador lo desenrolla ocho veces: ocho cargas en desplazamientos de 0 a `0x1c` desde `%rdi`, cada una seguida de un desplazamiento por 5 y una resta que calculan `acc * 31`. El reconocedor cuenta las cargas en desplazamientos consecutivos desde una base e informa `loop unrolled by 8, no back edge`. En AArch64 las mismas cargas llegan como cuatro pares `ldp`.

Desactiva el vectorizador con `-fno-vectorize -fno-slp-vectorize` y `sum_n` se convierte en un bucle escalar desenrollado por 8, con ocho `addl k(%rdi,%rdx,4), %eax` y `addq $8`, más un bucle de residuo. `sum4` se convierte en cuatro adds. El reconocedor informa `unrolled loop` con `copies: 8` y `indexStep: 8` para el primero, y `copies: 4` para el segundo.

La lección 33 encontró dos back edges en `total` en `-O2` y los llamó dos bucles. Esta lección los nombra: un cuerpo vectorizado y un residuo escalar del mismo bucle fuente. Un back edge es un bucle solo cuando su destino puede alcanzarlo de nuevo. `is_loop()` lo comprueba, porque `digest` en AArch64 contiene ramificaciones hacia atrás a un bloque default compartido que no son bucles, y la primera versión del reconocedor las contaba como bucles vectorizados.

### Bucles que se convierten en llamadas a biblioteca

`LoopIdiomRecognize` convierte un bucle que almacena cero en cada byte en una llamada a `memset`, desde `-O1` hacia arriba. `fill` en `-O2` es `testl %esi, %esi; jle; movl %esi, %edx; xorl %esi, %esi; jmp memset@PLT`. La llamada es un salto en cola con la reubicación `R_X86_64_PLT32 memset-0x4`, y el `retq` de la función está solo en el camino vacío. El reconocedor informa `store loop recognized as memset(...)` y lo verifica contra el bucle fuente, porque el código fuente nunca nombra `memset`.

`copy16` llama a `memcpy` con la constante 16, y el backend x86 la expande inline como `movups (%rsi), %xmm0; movups %xmm0, (%rdi)`, dentro de su límite de 8 stores por `memcpy`. En `-O0` la misma llamada son dos pares `movq` de 8 bytes. Con `-fno-builtin` la llamada sigue siendo una llamada, `jmp memcpy@PLT` con `movl $0x10, %edx`, y `fill` mantiene su bucle, que el vectorizador luego convierte en un bucle de dos stores `movups` de 16 bytes por iteración. El reconocedor informa `vectorized store loop: 2 x 16-byte stores = 32 bytes per iteration` para esa compilación.

## Llamadas que desaparecen o se convierten en saltos

`tail_caller` devuelve `tail_target(x + 1)`. En `-O0` es `addl $0x1, %edi; callq tail_target@PLT; addq $0x10, %rsp; popq %rbp; retq`. En `-O2` es `incl %edi; jmp tail_target@PLT` y nada más. El marco del llamador desaparece y el callee regresa al llamador del llamador. En AArch64 el salto es `b tail_target` con `R_AARCH64_JUMP26`. El reconocedor trata un `jmp` o `b` que lleva una reubicación de llamada como una llamada en cola. El descenso recursivo de la lección 33 debe tratarlo como una salida de función, porque el destino está fuera de la función.

`twice_sum` llama a `leaf_add`. En `-O0` la llamada está ahí, `callq leaf_add@PLT`. Desde `-O1` el cuerpo de `leaf_add`, `leal (%rdi,%rsi), %eax`, aparece dentro de `twice_sum` y no queda ninguna llamada. En `-O0` clang marca cada función `optnone` y `noinline` y ejecuta solo el always-inliner. El reconocedor sabe del código fuente que `twice_sum` llama a `leaf_add`, no encuentra ninguna llamada o salto de cola hacia él, y entonces busca la forma del cuerpo del callee en el llamador: el mnemónico y los operandos fuente sin el destino, de modo que `add w8, w1, w0` en el llamador AArch64 coincide con `add w0, w1, w0` en el callee. Una coincidencia es la evidencia.

`dispatch` combina ambos: una tabla de saltos de 16 entradas cada uno de cuyos casos es `movl %esi, %edi; jmp fN@PLT`. El reconocedor informa un switch y 16 llamadas en cola, todas verificadas contra las 16 llamadas del código fuente.

## Ramificaciones que se convirtieron en movimientos de datos

`clamp_max` es `movl %esi, %eax; cmpl %esi, %edi; cmovgl %edi, %eax`. El evaluador nombra `%edi` como `a` y `%esi` como `b`, registra la comparación y lee el `cmovg` como `a > b ? a : b`, que es el texto del código fuente. `abs_int` es `movl %edi, %eax; negl %eax; cmovsl %edi, %eax` y se lee como `-x < 0 ? x : -x`; AArch64 lo escribe como `cmp w0, #0; cneg w0, w0, mi` y se lee como `x < 0 ? -x : x`. `is_pos` es `xorl %eax, %eax; testl %edi, %edi; setg %al`, que se lee como `(x > 0)`. Estos son `-fif-conversion` en las palabras de GCC y la selección `cmov` en las de LLVM. El pass `X86CmovConversion` de LLVM puede convertir un `cmov` de vuelta en ramificaciones cuando lo considera rentable, razón por la cual el mismo código fuente puede mostrar cualquiera de las dos formas en un bucle.

En `-O0` nada de esto existe. `clamp_max` es una comparación, un `jle`, dos stores al mismo hueco y una carga. El reconocedor no informa nada para él en `-O0` y `branchless select` desde `-O1`, que es uno de los hechos que la figura hace visible.

`mul9` es un `leal (%rdi,%rdi,8), %eax`, y el reconocedor informa `strength reduction` con `x * 9`, porque el código fuente multiplica por 9. Solo lo hace cuando el código fuente tiene el factor; un `lea` que escala un índice de tabla no es una multiplicación.

## Dos características de endurecimiento que parecen idioms

El stack protector es una característica del compilador, y deja una forma que un agente, de otro modo, leería como lógica del programa. `canary.c` compilado con `-fstack-protector-strong` para x86-64 Linux da:

```text
       7: 64 48 8b 04 25 28 00 00 00   	movq	%fs:0x28, %rax
      10: 48 89 44 24 40               	movq	%rax, 0x40(%rsp)
      26: 64 48 8b 0c 25 28 00 00 00   	movq	%fs:0x28, %rcx
      2f: 48 3b 4c 24 40               	cmpq	0x40(%rsp), %rcx
      34: 75 05                        	jne	0x3b <with_canary+0x3b>
      3b: e8 00 00 00 00               	callq	0x40 <plain_leaf>
		000000000000003c:  R_X86_64_PLT32	__stack_chk_fail-0x4
```

`%fs:0x28` es `stack_guard` en el `tcbhead_t` de glibc, en el desplazamiento de byte 40, y el `getIRStackGuard` de LLVM nombra ese hueco para glibc, bionic y Fuchsia. El prólogo copia la guarda encima del búfer, el epílogo compara, y el camino de fallo llama a `__stack_chk_fail`. En AArch64 Linux la guarda proviene de la global `__stack_chk_guard` a través de la GOT con `adrp` y `ldr`, y el fallo es `bl __stack_chk_fail`. El reconocedor informa la fuente de la guarda, el hueco, la comparación y la llamada de fallo. `plain_leaf`, que no tiene ningún array, no tiene canary bajo `strong`, que protege a las funciones con arrays, `alloca` o variables locales cuya dirección se toma. Las notas de investigación también registran la forma de MSVC bajo `/GS`, una cookie mezclada con `%rsp` y comprobada por `__security_check_cookie`; no existe un enlazador MSVC en esta máquina, así que esa forma se describe solo a partir de la salida de ensamblador del compilador.

`-fcf-protection=full` coloca `endbr64`, los bytes `f3 0f 1e fa`, como la primera instrucción de cada función. Es un landing pad para saltos indirectos en procesadores con enforcement del flujo de control, y en otros lugares se ejecuta como un `nop`. Los patrones de inicio de función x86-64 de Ghidra incluyen, por esta razón, las variantes de `push rbp; mov rbp, rsp` con el prefijo `endbr64`. El reconocedor lo informa como `cet landing pad`, de modo que una función que empieza con cuatro bytes inusuales no se confunde con datos.

## Lo que pliegan los descompiladores

Cada descompilador de la lección 37 ejecuta algunas de estas derivaciones como reglas de reescritura. El descompilador de Ghidra las nombra en `ruleaction.cc`. `RuleDivOpt` es "Convert INT_MULT and shift forms into INT_DIV or INT_SDIV", con las formas `sub( (zext(V)*c), d) >> e => V / (2^n/(c-1)) where n = d*8 + e` y la variante con signo con `sext` y `s>>`. `RuleModOpt` es "Simplify expressions that optimize INT_REM and INT_SREM". `RuleDivTermAdd` se encarga del ajuste de suma, `RuleSignDiv2` convierte `(V + -1*(V s>> 31)) s>> 1` en `V s/ 2`, y `RulePositiveDiv` convierte una división con signo de valores con los bits de signo a cero en la sin signo. La lección 37 capturó Ghidra 12.1.4 sobre el `grade` de la lección 33 en `-O1`, y la salida se lee `uVar2 = param_1 / 10 - 6;`. La división está plegada.

La entrada a esas reglas es visible sin Java. El pypcode 4.0.1 del venv eleva con la misma especificación SLEIGH que usa Ghidra, y `code/fixtures/idioms-x86_64-O2.lifts.json` contiene el P-code crudo de `div10s`: 112 entradas para siete instrucciones, de las cuales 7 son los marcadores `IMARK` que abren cada instrucción, entre ellos `RAX = RAX * unique[95a00:8]` tras `unique[95a00:8] = sext(0x66666667)`, `RCX = RCX >> unique[d1a00:4]` y `RAX = RAX s>> unique[c5c00:4]`. El `shrq` lleva 41 operaciones y el `sarq` lleva 40, y la mayoría calculan banderas. `RuleDivOpt` encuentra la multiplicación y los dos desplazamientos en este flujo, y la eliminación de código muerto quita las banderas que nada lee.

angr 10.0.3 se ejecutó sobre nuestro objeto `-O2`, y `idioms-x86_64-O2.angr.json` contiene su salida del descompilador para 20 funciones. Plega la forma sin signo: `div10u` es `return a0 / 10;`. No pliega la forma con signo: `div10s` es `v1 = a0 * 1717986919; return ((long long)(v1) >> 0x22) + (v1 >> 63);` y `mod10s` es `a0 - (...) * 2 * 5`. Para `div7u` imprime `(a0 / 7 + ((a0 * 6 / 7 & 0xffffffff) >> 1 & 0xffffffff) & 0xffffffff) >> 2`, donde los términos del ajuste sobreviven como aritmética. Plega `mul9` a `a0 * 9`, `linear_switch` a `(a0 < 7 ? a0 * 10 + 10 : 0xffffffff)`, `clamp_max` a `((int)a1 < (int)a0 ? a0 : a1)`, `is_pos` a `a0 > 0`, y `fill` a `return memset(a0, 0, a1);`. Imprime `table_switch` como una carga `*(int *)(4 * a0 + 4195400)` sin los valores, `sum_n` con los intrinsics `_mm_add_epi32` y `_mm_shuffle_epi32`, y `tail_caller` como `tail_target(); return;` con el argumento perdido. En `digest` la tabla de saltos se convierte en `goto *((void *)(...))` con la aritmética de la tabla escrita explícitamente.

radare2 6.2.4 y rizin 0.9.1, compilados desde el código fuente en la caché de investigación, se ejecutaron sobre el mismo objeto. El `pdc` de radare2 imprime `div10s` como `rax = rax * 0x66666667; rcx >>>= 0x3f; rax >>= 0x22; eax += ecx`, pseudo-C a nivel de registros sin plegado, y `table_switch` como `eax = dword [rcx + rax*4]` con un comentario `RELOC 32 .rodata` sobre el `lea`. rizin no tiene descompilador incorporado; su `aoi` imprime el RzIL del `imul` como un producto de 128 bits. lldb-1703.0.236.21 carga el objeto ELF y su `disassemble -n div10s` imprime las mismas siete instrucciones que `llvm-objdump`, porque ambos usan el desensamblador de LLVM. Capstone 5.0.7 decodifica los mismos bytes e informa grupos como `ret` y `mode64`; es un decodificador, y un idiom nunca aparece en la salida de un decodificador. IDA Pro y Binary Ninja no se ejecutaron aquí. Su documentación describe las etapas donde ocurre tal reescritura, la optimización de microcódigo y los passes de MLIL a HLIL, y esta lección no afirma nada sobre qué idioms pliegan.

Compiler Explorer es la herramienta para la dirección directa. Pega `idioms.c`, elige una entrada de compilador como "x86-64 clang 18.1.0" o "ARM64 GCC 14.2.0", y define las banderas. El servicio lista unas 1.050 entradas de compiladores de C y tiene una API: `GET /api/compilers/c` devuelve los identificadores y `POST /api/compiler/<id>/compile` devuelve el ensamblador como JSON. El artículo de 2019 de Matt Godbolt en ACM Queue recorre los idioms de división, conteo de población (population count), condicional encadenado y sumación con esta herramienta. Úsalo para la salida de GCC, que esta máquina no puede producir, y compara los umbrales de tablas de saltos de GCC y los valores por defecto de vectorización `-O2` de GCC 12 con la salida de clang en los fixtures.

## Constrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization
python3 code/main.py
npx tsx code/main.ts
```

La salida es un informe JSON. Para cada una de las 18 compilaciones lista cada función y sus idioms, con el tipo, la forma fuente, las direcciones de evidencia, la verificación y los campos de detalle. Termina con una matriz de tipos por compilación, la comparación `-O2` contra `-O3` para ambas arquitecturas, y la lista `unverified`.

Forma esperada:

```json
{
  "builds": {
    "idioms-x86_64-O2": {
      "arch": "x86_64", "level": "O2", "flags": "x86_64",
      "functions": {
        "div7u": [{"kind": "division", "source": "x / 7", "evidence": ["0x30", "0x32", "0x39", "0x3d", "0x3f", "0x41", "0x43"], "verified": true, "form": "magic multiply with add fix-up", "magic": "0x24924925", "effectiveMagic": "0x124924925", "shift": 35, "...": "..."}],
        "table_switch": [{"kind": "switch", "source": "switch (k) as lookup table", "table": ".rodata+0x28", "entries": 7, "values": [10, 20, 30, 40, 50, 60, 71], "...": "..."}],
        "sum_n": [{"kind": "vector loop", "lanes": 4, "accumulators": 2, "elementsPerIteration": 8, "...": "..."}]
      }
    }
  },
  "kindMatrix": {"idioms-x86_64-O2": {"division": 5, "modulo": 3, "switch": 6, "vector loop": 3, "...": "..."}},
  "sameCodeAtO2AndO3": {"x86_64": {"identical": true}, "arm64": {"identical": false, "differences": ["..."]}},
  "unverified": []
}
```

Lee `code/main.py` en este orden:

1. `parse_listing()` convierte el texto `llvm-objdump -d -r` en funciones, instrucciones y reubicaciones adjuntas para ambas arquitecturas.
2. `ElfFile` lee secciones, símbolos y entradas `.rela.*`, y `words()` lee las entradas de las tablas.
3. `magic_numbers()`, `divisor_from_magic()` y `evaluate_division()` son la derivación de Granlund-Montgomery hacia adelante, hacia atrás y como secuencia de instrucciones.
4. `parse_source()` extrae del archivo C los constructos que la verificación necesita.
5. `Evaluator` es el pass simbólico bloque por bloque que nombra registros y huecos de pila.
6. `find_divisions()` y `find_modulos()` reconocen las formas de multiplicación, desplazamiento, ajuste, multiplicación de vuelta y potencia de dos.
7. `find_switches()` clasifica tablas de saltos, tablas de consulta, mapas lineales, cadenas de selects, árboles de comparación y cadenas de comparaciones.
8. `find_vector_loops()`, `find_unrolled_loops()`, `find_tail_calls()`, `find_inlined_calls()`, `find_selects()`, `find_memory_builtins()`, `find_stack_protector()`, `find_cet()` y `find_strength_reduction()` cubren el resto.
9. `analyze_function()` los ejecuta en orden, alimentando el nombre del resultado de cada idiom en el siguiente pass del evaluador.

Existen tres comandos más. `python3 code/main.py scan FILE.objdump.txt [FUNCTION]` ejecuta el reconocedor sobre un solo listado, con el objeto y el archivo C correspondiente encontrados junto a este. `python3 code/main.py magic DIVISOR [signed]` imprime el multiplicador, el desplazamiento, el error y si la identidad se cumple en los valores de borde. `python3 code/main.py figure-data` imprime los datos que la figura incrusta.

## Úsalo

Usa el reconocedor en este orden sobre un nuevo objeto que hayas compilado.

1. Captura `llvm-objdump -d -r` del objeto y guarda el comando exacto del compilador a su lado. El reconocedor lee la arquitectura desde la cabecera del listado.
2. Ejecuta `scan` sobre el listado y lee primero las entradas `unverified`. Cada una es o bien un constructo que el parser del código fuente no vio, o bien una forma que el reconocedor leyó mal, y ambas merecen una mirada a las direcciones de evidencia.
3. Para cada división, lee el campo `algorithm`. Cuando `clangMatchesAlgorithm` es verdadero, el compilador eligió el desplazamiento válido más pequeño. Cuando es falso, el compilador tuvo una razón que aún no conoces; anota las constantes.
4. Para cada switch, compara el `lowering` a través de los niveles que compilaste. Una tabla que se convierte en árbol, o un árbol que se convierte en tabla, marca un umbral que puedes nombrar desde el código fuente de LLVM.
5. Para cada bucle, lee `elementsPerIteration` y `scalarRemainderLoop`, y luego confirma que los dos back edges que la lección 33 informa son un solo bucle fuente.
6. Ejecuta un descompilador sobre el mismo objeto, cita su texto junto a cada idiom y registra cuáles pliega. Ese registro es la línea base para la lección 45.

## Laboratorio interactivo

### Laboratorio A: deriva un número mágico y luego encuéntralo

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization/code
python3 -q
```

Ejecuta:

```python
from main import *
magic_numbers(10), magic_numbers(10, signed=True)
magic_numbers(7), magic_numbers(7, signed=True)
divisor_from_magic(0x66666667, 34, signed=True), divisor_from_magic(0x66666667, 33, signed=True)
```

Calcula `ceil(2^35 / 10)` en papel antes de la primera llamada. Luego añade una función `unsigned div13(unsigned x) { return x / 13; }` a una copia de `idioms.c`, compílala en `-O2` con el comando de `build_fixtures.sh`, y comprueba la constante del listado contra `magic_numbers(13)`.

### Laboratorio B: la tabla y el árbol

```python
listing = load_listing("idioms-x86_64-O2.objdump.txt")
elf = load_elf("idioms-x86_64-O2.o")
sources = load_source("idioms.c")
[i.to_dict() for i in analyze_function(listing, "table_switch", elf, sources)]
[i.to_dict() for i in analyze_function(listing, "sparse_switch", elf, sources)]
elf.words(".rodata", 0x28, 7)
```

Cambia `71` de vuelta a `70` en una copia de `table_switch`, recompila en `-O2`, y observa cómo la tabla de consulta se convierte en un mapa lineal. Luego cambia un valor de caso a 1000 y observa cómo se mantiene como tabla `ArrayKind`.

### Laboratorio C: el bucle en tres configuraciones

```python
for name in ("idioms-x86_64-O1", "idioms-x86_64-O2", "idioms-x86_64-novec-O2"):
    print(name, [i.source for i in analyze_function(load_listing(name + ".objdump.txt"), "sum_n", load_elf(name + ".o"), sources)])
```

Dibuja a mano el grafo de flujo de control de `sum_n` en `-O2`, marca la guarda, la máscara, el cuerpo vectorizado, la reducción y el bucle de residuo, y compáralo con los campos `detail`.

### Laboratorio D: el cociente compartido

```python
for name in ("idioms-x86_64-O1", "idioms-arm64-O1"):
    print([(i.kind, i.source, i.detail.get("sharedQuotient")) for i in analyze_function(load_listing(name + ".objdump.txt"), "digest", load_elf(name + ".o"), sources)])
```

Lee el listado `-O1` de `digest` y encuentra las dos instrucciones que combinan el cociente con su ajuste de signo en x86-64. Luego explica por qué la compilación AArch64 necesita solo una.

## Laboratorio de práctica

Añade trucos de bits a los fixtures y extiende el reconocedor.

Requisitos:

- Escribe las funciones `popcount`, `ctz` y `rotl` con los builtins de GCC y un shift o rotate, compílalas en `-O2` con y sin `-mpopcnt -mbmi`, y haz commit de los objetos con sus listados.
- Reconoce la secuencia de conteo de población (population count) `0x55555555`, `0x33333333`, `0x0f0f0f0f`, `0x01010101` que emite `TargetLowering::expandCTPOP`, e infórmala como `popcount` con las cuatro constantes como evidencia.
- Reconoce `rep bsfl` como la codificación `tzcnt`-o-`bsf` y `roll %cl` como el rotate, y decodifica ambos al builtin.
- Añade los nuevos tipos a la verificación de `parse_source()`, de modo que un idiom `popcount` se verifique solo cuando el código fuente llama a `__builtin_popcount`.
- Añade una prueba por idiom que lea las constantes del listado del fixture.

El éxito significa que `python3 code/main.py` informa los tres nuevos tipos con `verified: true` en ambas compilaciones, y que la suite sigue informando una lista `unverified` vacía.

## Artefacto de la lección

Esta lección incluye `outputs/skill-compiler-idioms-and-optimization.md`. Úsalo para convertir un listado, un objeto y su código fuente en un informe de idioms verificado con una comparación de descompiladores. Requiere direcciones de evidencia para cada afirmación, la derivación del número mágico para cada división, el tipo de lowering y la fuente de las entradas para cada switch, y una línea citada del descompilador para cada idiom.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La verificación debería demostrar:

- el parser del listado lee 25 funciones del objeto `-O2`, conserva los bytes y adjunta `R_X86_64_PC32 .rodata+0x24` al `leaq` en `table_switch`
- el lector ELF devuelve `[10, 20, 30, 40, 50, 60, 71]` desde `.rodata+0x28` y diez reubicaciones en `.rela.rodata`
- `magic_numbers` devuelve `0xcccccccd` con desplazamiento 35, `0x66666667` con 34, `0x124924925` con 35 y la forma de suma, `0x55555556` con 32, y `0xaaaaaaab` con 33
- la identidad se cumple en los valores de borde de 32 bits para cada divisor de 2 a 64 que no es potencia de dos, con signo y sin signo
- `divisor_from_magic` recupera 10, 5, 7 y 3 de sus pares y rechaza un par incorrecto
- la secuencia del ajuste de suma calcula `n // 7` exactamente
- las cuatro divisiones x86-64 informan el multiplicador, el desplazamiento, el divisor y la forma correctos, y las cuatro divisiones AArch64 decodifican `mov` y `movk`
- `-O0` usa `divl` y `idivl`, `-O0 -fast-isel=false` usa la multiplicación, y `digest` en `-O0` mezcla ambas
- el módulo se reconoce como multiplicación de vuelta, `msub`, potencia de dos, `sdiv` más `mul` más `subs`, y `idivl` de hardware
- un cociente compartido conserva tanto la división como el módulo en `-O1`
- los cinco lowerings se clasifican en `-O2` en ambas arquitecturas, con la fórmula, los valores, los destinos, los pivotes y la expresión select
- los switches `-O0` son tablas de saltos en x86-64 y cadenas de comparaciones en AArch64
- el switch `digest` es una tabla de saltos, luego una tabla de consulta con factor plegado 16, luego una tabla de saltos con cuatro destinos distintos en x86-64, y un árbol de comparación con la prueba de rango 9 a 10 en AArch64
- `-fno-jump-tables` produce árboles de comparación, y el `dispatch` de 16 casos lee sus destinos de las reubicaciones en x86-64 y de una tabla de bytes comprimida en AArch64
- el bucle vectorizado informa 4 carriles, 2 acumuladores, 8 elementos por iteración, la máscara, la guarda, la reducción y el bucle de residuo
- los bucles de trip count fijo están completamente vectorizados o completamente desenrollados, y `-fno-vectorize` desenrolla por 8
- `-O1` no tiene vectorización, `-O2` y `-O3` son idénticos en x86-64, y en AArch64 difieren solo en `call_switch`, donde `-O3` tiene 17 instrucciones y `-O2` tiene 18
- `-fno-builtin` convierte el bucle de stores en un bucle de stores vectorizado y mantiene `memcpy` como llamada
- las llamadas en cola, el reemplazo `memset`, la copia inline de 16 bytes y la copia de dos moves `-O0` se reconocen
- el callee inlineado se encuentra desde `-O1` por la forma de su cuerpo
- los selects se decodifican como `a > b ? a : b`, `-x < 0 ? x : -x`, `(x > 0)` y `sum % 10 < 5 ? sum % 10 : 5`
- el stack protector informa `%fs:0x28`, el hueco y `__stack_chk_fail`, y `endbr64` se informa en cada función de la compilación CET
- el parser del código fuente lee los parámetros puntero a función, los casos del switch, las llamadas y los nombres de los acumuladores
- cada idiom en cada compilación está verificado y las matrices de tipos coinciden
- la figura interactiva incrusta los mismos datos que produce el análisis

## Modos de fallo en producción

| Fallo | Lo que la herramienta débil informa | Lo que el análisis debe demostrar |
|---|---|---|
| Multiplicar por una constante impar grande | "multiplica por 1717986919" | La constante es `ceil(2^s / d)` para un `d`, el error satisface la cota, y el desplazamiento es el válido más pequeño |
| Ajuste de suma tras un desplazamiento de 32 bits | Cinco instrucciones aritméticas | El multiplicador tiene 33 bits de ancho y la cola es la forma de suma del mismo método |
| Mismo multiplicador, distinto desplazamiento | El mismo divisor | El desplazamiento selecciona el divisor: 34 es 10, 33 es 5 |
| Módulo con signo por potencia de dos | "suma 7, enmascara, resta" | El sesgo redondea hacia cero y el resultado es `x % 8` |
| Carga indexada desde `.rodata` | "una tabla de saltos" | Una tabla de consulta de valores, con entradas leídas de los bytes en el sumando más 4 |
| Aritmética afín y un `cmov` | "calcula 10k + 10" | Un switch generado como mapa lineal, verificado contra cada caso del código fuente |
| Cadena de comparaciones con particiones ordenadas | "una secuencia de ifs" | Una búsqueda binaria sobre las constantes de los casos con los pivotes nombrados |
| Ramificación hacia atrás a un bloque default | "un bucle" | El destino deja la región con un salto incondicional; es una cola compartida |
| Dos back edges en una función | "dos bucles" | Un solo bucle fuente: el cuerpo vectorizado y su residuo escalar |
| `jmp memset@PLT` sin `ret` | "la función no tiene retorno" | Una llamada en cola que regresa a través del callee, reemplazando un bucle de stores |
| Callee ausente del grafo de llamadas | "nunca llamado" | Inlineado: la forma del cuerpo del callee aparece en el llamador |
| Carga y comparación de `%fs:0x28` | "lee datos thread-local" | El canary del stack protector, con el camino de fallo hacia `__stack_chk_fail` |
| Cuatro bytes inusuales al inicio de la función | "datos antes de la función" | `endbr64`, el landing pad de CET |
| El descompilador muestra aritmética cruda | "la herramienta está equivocada" | La herramienta no aplicó un plegado; la derivación da la forma fuente y la salida citada registra la brecha |

## Regla operativa

Identifica la forma, ejecuta la derivación hacia atrás y escribe las constantes que la prueban. Informa cada idiom con sus direcciones de evidencia y su forma fuente decodificada, verifica cada uno contra el código fuente que compilaste, y cita lo que cada descompilador imprimió para los mismos bytes.

## Lecturas adicionales

- [Granlund, Montgomery, "Division by Invariant Integers using Multiplication" (PLDI 1994)](https://gmplib.org/~tege/divcnst-pldi94.pdf)
- [Warren, Hacker's Delight, 2.ª edición, capítulo 10: Integer Division By Constants](https://www.informit.com/store/hackers-delight-9780321842688)
- [Lemire, Kaser, Kurz, "Faster Remainder by Direct Computation" (2019)](https://arxiv.org/abs/1902.01961)
- [libdivide, división por constantes en tiempo de ejecución, solo cabeceras](https://github.com/ridiculousfish/libdivide)
- [LLVM `DivisionByConstantInfo.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Support/DivisionByConstantInfo.cpp)
- [LLVM `SwitchLoweringUtils.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/SwitchLoweringUtils.cpp) y [`TargetLoweringBase.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/TargetLoweringBase.cpp)
- [LLVM `SimplifyCFG.cpp`, `simplifySwitchLookup`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Transforms/Utils/SimplifyCFG.cpp)
- [Documentación de auto-vectorización de LLVM](https://llvm.org/docs/Vectorizers.html) y [notas de la versión LLVM 3.4](https://releases.llvm.org/3.4/docs/ReleaseNotes.html)
- [LLVM `LoopIdiomRecognize.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Transforms/Scalar/LoopIdiomRecognize.cpp)
- [LLVM `X86CmovConversion.cpp`](https://github.com/llvm/llvm-project/blob/release/20.x/llvm/lib/Target/X86/X86CmovConversion.cpp)
- [LLVM `StackProtector.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/StackProtector.cpp) y [`X86ISelLoweringCall.cpp`, `getIRStackGuard`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Target/X86/X86ISelLoweringCall.cpp)
- [glibc `sysdeps/x86_64/nptl/tls.h`, `tcbhead_t`](https://sourceware.org/git/?p=glibc.git;a=blob;f=sysdeps/x86_64/nptl/tls.h)
- [GCC `tree-switch-conversion.cc`](https://github.com/gcc-mirror/gcc/blob/master/gcc/tree-switch-conversion.cc), [opciones de optimización de GCC](https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html) y [notas de la versión GCC 12](https://gcc.gnu.org/gcc-12/changes.html)
- [Descompilador de Ghidra `ruleaction.cc`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/decompile/cpp/ruleaction.cc)
- [Documentación del descompilador de angr](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [Libro de radare2: descompiladores](https://book.rada.re/arch/decompile.html)
- [API de Compiler Explorer](https://github.com/compiler-explorer/compiler-explorer/blob/main/docs/API.md)
- [Godbolt, "Optimizations in C++ Compilers: A practical journey", ACM Queue 17(5), 2019](https://queue.acm.org/detail.cfm?id=3372264)
- [Microsoft, `/GS` (Buffer Security Check)](https://learn.microsoft.com/en-us/cpp/build/reference/gs-buffer-security-check)