# Elevación a pseudocódigo: IR, SSA y estructuración desde cero

> La salida de un descompilador es una afirmación con una derivación oculta. Cuando construyes la derivación tú mismo, cada línea de esa salida se convierte en algo que puedes comprobar.

**Tipo:** Construir
**Lenguajes:** Python, C
**Prerrequisitos:** Fase 13 · 32 (ELF desde cero), Fase 13 · 33 (desensamblado y flujo de control)
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Elevar instrucciones x86-64 decodificadas a un IR pequeño con flags explícitos, cargas, almacenamientos, bifurcaciones, llamadas y retornos.
- Convertir las ranuras del marco en variables locales y los registros de argumentos de System V en parámetros.
- Construir SSA mínima con funciones phi sobre fronteras de dominancia, y después sustituir, simplificar y eliminar código muerto.
- Recuperar `if`, `if` con `else`, `while` y `do while` a partir del grafo de flujo de control, con posdominadores y aristas de retorno.
- Explicar la multiplicación por `0x66666667` como una división por 10 y demostrar la identidad.
- Leer el pseudocódigo de Ghidra de las mismas funciones línea por línea y nombrar la instrucción, o la suposición, detrás de cada diferencia.

## El problema

Le pediste a rea el pseudocódigo de `percent_change` en `ledger-x86_64-O1.o`. Ghidra 12.1.4 respondió en unos diez segundos:

```c
undefined1  [16] percent_change(int param_1,int param_2,ulong param_3)

{
  long lVar1;
  undefined1 auVar2 [16];
  undefined1 auVar3 [16];
  
  if (param_1 != 0) {
    lVar1 = (long)((param_2 - param_1) * 100);
    auVar3._0_8_ = lVar1 / (long)param_1 & 0xffffffff;
    auVar3._8_8_ = lVar1 % (long)param_1 & 0xffffffff;
    return auVar3;
  }
  auVar2._8_8_ = 0;
  auVar2._0_8_ = param_3;
  return auVar2 << 0x40;
}
```

El código fuente tiene cuatro líneas. Toma dos valores `int` y devuelve un `int`. Ghidra informa de un valor de retorno de 16 bytes y de un tercer parámetro que el código fuente no tiene. Los dieciséis bytes de código máquina son correctos, y Ghidra decodificó correctamente cada uno de ellos. La firma es una suposición, y nada en el texto la marca como tal.

rea devuelve este texto como resultado `procedure_pseudo_code` y adjunta una limitación al registro. La limitación dice "El pseudocódigo es salida del descompilador de Ghidra, no el código fuente original y no texto equivalente a la salida de Hopper". La herramienta `compare_functions` compara pseudocódigo como líneas de texto. Su propio registro de dimensión dice "El ensamblado es texto opaco del proveedor" y que la normalización de reubicaciones no está disponible. rea no puede mirar dentro del texto, y tampoco un agente que solo lo lee.

El registro DX-Ball de rea muestra el coste. El primer resultado del descompilador fue `FUN_00406400(void)` llamando a `__ftol()`. La vista de instrucciones mostró una entrada de pila y una expresión x87. El agente siguió adelante solo porque las dos vistas no coincidían.

Esta lección construye la derivación que el descompilador oculta. Empiezas desde las 56 instrucciones que la lección 33 decodificó, las elevas a un IR, renombras a SSA, simplificas y estructuras. Después colocas tu pseudocódigo junto al de Ghidra para `percent_change`, `grade` y `total`, y explicas cada diferencia. Las pruebas compilan tu salida con clang y la ejecutan contra el código fuente sobre una rejilla de entradas.

```figure
lifting-stages-percent-change
```

## El fixture y el oráculo

`code/fixtures/ledger.c` es el fixture compartido de esta parte del curso:

```c
int percent_change(int before, int after) {
    if (before == 0) return 0;
    return (after - before) * 100 / before;
}

int grade(int score) {
    switch (score / 10) {
    case 10:
    case 9: return 4;
    case 8: return 3;
    case 7: return 2;
    case 6: return 1;
    default: return 0;
    }
}

int total(const int *values, int count) {
    int sum = 0;
    for (int i = 0; i < count; i++) sum += values[i];
    return sum;
}
```

`grade_label` también está en el archivo y en el objeto, y la demo lo eleva también. Las tres funciones anteriores son las que esta lección pone a prueba.

El objeto se construyó con `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c ledger.c`. El objeto `-O0` está a su lado para la sección de ranuras de pila. `code/fixtures/README.md` lista ambos comandos, el SHA-256 de cada objeto y el comando de rea que produjo los fixtures de Ghidra. La compilación es reproducible byte a byte en la cadena de herramientas fijada.

El oráculo para el decodificador es `llvm-objdump -d -r`. Su texto para ambos objetos está versionado como `ledger-x86_64-O1.objdump.txt` y `ledger-x86_64-O0.objdump.txt`. Una prueba analiza esos archivos y compara cada instrucción por dirección, por bytes y por texto AT&T. Eso cubre las 56 instrucciones en `-O1` y cada instrucción en `-O0`. Cuando `llvm-objdump` está instalado en la ruta fijada, una segunda prueba lo ejecuta en vivo y vuelve a comparar.

Aquí está `percent_change` tal como lo imprime el oráculo:

```text
0000000000000000 <percent_change>:
       0: 85 ff                        	testl	%edi, %edi
       2: 74 09                        	je	0xd <percent_change+0xd>
       4: 29 fe                        	subl	%edi, %esi
       6: 6b c6 64                     	imull	$0x64, %esi, %eax
       9: 99                           	cltd
       a: f7 ff                        	idivl	%edi
       c: c3                           	retq
       d: 31 c0                        	xorl	%eax, %eax
       f: c3                           	retq
```

## Etapa 1: de bytes a instrucciones

La lección 33 construyó el decodificador. Esta lección conserva una copia pequeña para que el código funcione por sí solo. La copia cubre exactamente los opcodes que clang emitió para `ledger.c` en `-O0` y `-O1`. Para cualquier otra cosa lanza `DecodeError` con la dirección y el byte de opcode.

El decodificador sigue el orden de bytes del Intel SDM, Volumen 2, sección 2.1. Los prefijos van primero, después el opcode, después ModR/M, después SIB, después el desplazamiento y después el inmediato. La sección 2.2.1 añade el prefijo REX, un byte desde `0x40` hasta `0x4F`, que debe ir directamente antes del opcode. REX.W selecciona un operando de 64 bits, REX.R extiende el campo `reg`, REX.X extiende el índice SIB y REX.B extiende `r/m` o la base SIB. La sección 2.1.3 define los tres campos de ModR/M `mod`, `reg` y `r/m`, y los tres campos de SIB `scale`, `index` y `base`. En modo de 64 bits, `mod = 00` con `r/m = 101` significa un desplazamiento de 32 bits relativo a la siguiente instrucción (sección 2.2.1.6).

| Bytes de opcode | Forma | Ejemplo del fixture |
|---|---|---|
| `01 29 31 39 85 89` | `op Ev, Gv` | `29 fe` `subl %edi, %esi` |
| `03 2b 3b 8b 8d` | `op Gv, Ev` | `03 04 97` `addl (%rdi,%rdx,4), %eax` |
| `63` con REX.W | `movsxd Gv, Ev` | `48 63 c7` `movslq %edi, %rax` |
| `69` y `6b` | `imul Gv, Ev, imm` | `48 69 c0 67 66 66 66` |
| `83 /0 /5 /7` | `add sub cmp Ev, imm8` | `83 c1 fa` `addl $-0x6, %ecx` |
| `c1 /5 /7` | `shr sar Ev, imm8` | `48 c1 f9 22` `sarq $0x22, %rcx` |
| `f7 /7` | `idiv Ev` | `f7 ff` `idivl %edi` |
| `ff /0 /4` | `inc Ev`, `jmp Ev` | `48 ff c2` `incq %rdx` |
| `70` a `7f`, `eb`, `e8` | `jcc rel8`, `jmp rel8`, `call rel32` | `74 09` `je 0xd` |
| `99`, `c3`, `90`, `0f 1f` | `cltd`, `retq`, `nop` | `66 0f 1f 44 00 00` `nopw (%rax,%rax)` |

El `leaq (%rip), %rcx` en `grade+0x23` es de siete bytes con un desplazamiento cero. El objeto lleva una reubicación `R_X86_64_PC32.rodata+0x10` en el offset `0x36`, el campo de desplazamiento. El elevador la resuelve en la etapa 3.

## Etapa 2: bloques y dominadores

Un bloque básico es una secuencia de sentencias con una entrada al principio y una salida al final. Esa es la definición de Allen (1970), y todos los artículos sobre descompiladores la reutilizan. `build_blocks()` recoge los líderes: la entrada de la función, cada destino de salto dentro de la función y cada dirección después de un salto o un retorno. Cada bloque obtiene sus sucesores a partir de su última instrucción. Un salto condicional tiene dos sucesores y un `jmp` tiene uno. Un `ret` no tiene ninguno, y un bloque que termina en una instrucción ordinaria cae por flujo directo al siguiente líder.

`total` en `-O1` tiene cinco bloques:

| Bloque | Instrucciones | Sucesores |
|---|---|---|
| `0x40` | `testl %esi, %esi` y luego `jle 0x5c` | `0x5c`, `0x44` |
| `0x44` | `movl %esi, %ecx`, `xorl %edx, %edx`, `xorl %eax, %eax`, `nopw` | `0x50` |
| `0x50` | `addl (%rdi,%rdx,4), %eax`, `incq %rdx`, `cmpq %rdx, %rcx`, `jne 0x50` | `0x50`, `0x5b` |
| `0x5b` | `retq` | salida |
| `0x5c` | `xorl %eax, %eax` y luego `retq` | salida |

`immediate_dominators()` es el algoritmo iterativo de Cooper, Harvey y Kennedy (2001). Recorre los bloques en postorden inverso e intersecta los dominadores de los predecesores ya procesados hasta que nada cambia. En grafos de este tamaño termina en dos pasadas. Para `total` dice que `0x44` domina a `0x50`. También dice que `0x50` se domina a sí mismo a través de la arista de retorno, que es como la etapa 8 encuentra el bucle.

La misma función corre dos veces más. `dominance_frontiers()` la usa para SSA en la etapa 5. `post_dominators()` la ejecuta sobre el grafo invertido con un nodo de salida virtual para encontrar las uniones en la etapa 8.

## Etapa 3: elevación a un IR pequeño

El IR tiene seis clases de sentencias: `Assign`, `Store`, `Branch`, `Jump`, `IndirectJump` y `Return`. Las expresiones son constantes, variables, operaciones binarias con una anchura, casts (`sext`, `zext`, `trunc`) y cargas. Cinco formas más existen solo para simplificarse y desaparecer después: `Flags`, `Cond`, `Concat`, `SignFill` y `Symbolic`.

Los registros son variables nombradas por su familia de 64 bits. Una escritura en `%eax` es un `Assign` sobre `rax` con anchura 32, y una lectura de `%eax` es una lectura de `rax` con anchura 32. En modo de 64 bits, una escritura de 32 bits se extiende con ceros al registro completo, así que una lectura posterior de 64 bits del mismo valor es un `zext`. El elevador no conoce la definición alcanzante, así que registra la anchura de la lectura y deja que SSA inserte el cast en la etapa 5.

| Instrucción | Sentencias de IR |
|---|---|
| `subl %edi, %esi` | `flags = cmp(esi, edi)` y luego `esi = esi - edi` |
| `testl %edi, %edi` | `flags = test(edi, edi)` |
| `je 0xd` | `if je(flags) goto 0xd else goto 0x4` |
| `xorl %eax, %eax` | `eax = 0` |
| `cltd` | `edx = signfill(eax)` |
| `idivl %edi` | `dividend = edx:eax`, `eax = dividend / edi`, `edx = dividend % edi` |
| `movslq %edi, %rax` | `rax = sext64(edi)` |
| `sarq $0x22, %rcx` | `rcx = rcx >>s 34` |
| `shrq $0x3f, %rax` | `rax = rax >>u 63` |
| `addl (%rdi,%rdx,4), %eax` | `flags = add(eax, load32(rdi + rdx * 4))` y luego `eax = eax + load32(rdi + rdx * 4)` |
| `leaq (%rip), %rcx` con su reubicación | `rcx = &.rodata+0x14` |
| `pushq %rbp`, `movq %rsp, %rbp`, `subq $0x10, %rsp`, `popq %rbp` | nada, mantenimiento del marco |
| `retq` | `return rax` |

### Los flags son una variable

Cada instrucción que establece los códigos de condición escribe una variable llamada `flags`, y cada salto condicional la lee. Un `cmp a, b` escribe `cmp(a, b)`, un `test a, b` escribe `test(a, b)` y `sub` escribe la misma forma `cmp` como efecto secundario. Un `jcc` se convierte en `Branch(Cond(cc, flags), target, fallthrough)`. El código de condición decide el operador de comparación cuando ambos se encuentran en la etapa 6:

| Código | Tras `cmp(a, b)` | Tras `test(a, a)` |
|---|---|---|
| `je` | `a == b` | `a == 0` |
| `jne` | `a != b` | `a != 0` |
| `jl`, `jge`, `jle`, `jg` | con signo `<`, `>=`, `<=`, `>` | comparación con signo con 0 |
| `jb`, `jae`, `jbe`, `ja` | sin signo `<`, `>=`, `<=`, `>` | comparación sin signo con 0 |

`xorl %eax, %eax` se eleva directamente a `eax = 0`. Los flags que establece se escriben como flags al estilo `add` que ningún salto del fixture lee. El idiom `xor` importa en `grade`, donde Ghidra lo perdió.

### cltd e idiv

`cltd` llena `%edx` con el bit de signo de `%eax`. `idivl %edi` divide el par de 64 bits `%edx:%eax` entre `%edi`, pone el cociente en `%eax` y el resto en `%edx`. El elevador escribe primero el par en un temporal llamado `dividend`. Así, la sentencia del resto lee el `%eax` antiguo y no el cociente recién calculado. En SSA, la mitad alta aparece como la `signfill` de la mitad baja. El simplificador reduce el par a la mitad baja, y la división se convierte en un `/` de 32 bits.

### Ranuras de pila en -O0

En `-O0` clang mantiene cada local en el marco. `percent_change` almacena `%edi` en `-0x8(%rbp)` y `%esi` en `-0xc(%rbp)`, y luego los vuelve a leer para cada uso. El elevador vigila `pushq %rbp` seguido de `movq %rsp, %rbp`. Después de ese prólogo, un operando de memoria con base `%rbp`, sin índice y con un desplazamiento se convierte en una variable llamada `local_<hex>`. `-0x8(%rbp)` es `local_8`, `-0xc(%rbp)` es `local_c`.

Las instrucciones del marco en sí no producen IR, y tampoco lo producen `subq` y `addq` sobre `%rsp`. Cualquier otro operando de memoria permanece como `Load` o `Store`.

### Reubicaciones

El `leaq (%rip), %rcx` en `grade` tiene desplazamiento cero en el archivo. La reubicación en el offset `0x36` dice `R_X86_64_PC32.rodata+0x10`. El enlazador escribirá `S + A - P` en el campo. `S` es la dirección de `.rodata`, `A` es el sumando `0x10` y `P` es la dirección del campo. La instrucción entonces calcula `next_ip + disp = (P + 4) + S + A - P = S + A + 4`.

El elevador aplica la misma aritmética sin enlazador. El offset del objetivo es el sumando más la distancia del campo al final de la instrucción, `0x10 + 4 = 0x14`. El IR dice `rcx = &.rodata+0x14`, y la tabla de ahí contiene los cinco valores `int` `1, 2, 3, 4, 4`.

## Etapa 4: parámetros a partir de la convención de llamada

El System V AMD64 psABI, sección 3.2.3, pasa los argumentos de clase INTEGER en `%rdi`, `%rsi`, `%rdx`, `%rcx`, `%r8`, `%r9`, en ese orden. El resultado se devuelve en `%rax` y después en `%rdx`. La sección 3.2.1 dice que `%rbp`, `%rbx` y de `%r12` a `%r15` pertenecen al caller y deben conservarse. Todo lo demás pertenece al callee.

`collect_params()` aplica una regla: un registro de argumentos que se lee antes de que se escriba ninguno en la función es un parámetro. El registro más alto de ese conjunto fija la cantidad, así que una función que lee `%rsi` y nunca `%rdi` sigue teniendo dos parámetros. `percent_change` lee `%edi` y `%esi`, así que tiene `param_1` y `param_2`. `grade` lee solo `%edi`. `total` lee `%rdi` como base de 64 bits y `%esi` como conteo de 32 bits.

Ahora el `param_3` de Ghidra tiene una explicación. `idivl` escribe `%rdx`, y el psABI permite un retorno INTEGER de 128 bits en `%rax:%rdx`. En un archivo objeto no hay caller que diga de qué anchura es el valor de retorno. Ghidra conservó ambos registros como valor de retorno.

En el camino del cero, `xorl %eax, %eax` escribe solo `%eax`. Ghidra leyó `%rdx` allí como una entrada de la función, y esa entrada se convirtió en `param_3`. Las instrucciones son correctas. La firma es una suposición sobre las partes que las instrucciones dejan abiertas.

## Etapa 5: SSA, un nombre por definición

Tras la elevación, `grade` escribe `rax` cuatro veces y `rcx` tres veces. Cytron, Ferrante, Rosen, Wegman y Zadeck (1991) definen la forma de asignación única estática (static single assignment). Cada variable se asigna exactamente una vez, y las funciones phi en los puntos de unión seleccionan entre las definiciones que las alcanzan. Su construcción tiene dos pasos. La sección 5.1 coloca las funciones phi usando fronteras de dominancia, y la sección 5.2 renombra cada definición y uso con un recorrido por el árbol de dominadores. `insert_phis()` y `rename()` siguen esas dos secciones.

El listado SSA de `total` muestra lo que produce la construcción:

```text
block 0x44 -> 0x50
  ecx_1 = esi_0
  edx_1 = 0
  eax_1 = 0
block 0x50 -> 0x50, 0x5b
  eax_2 = phi(0x44: eax_1, 0x50: eax_3)
  rdx_2 = phi(0x44: edx_1, 0x50: rdx_3)
  flags_2 = phi(0x44: flags_1, 0x50: flags_5)
  flags_3 = add(eax_2, load32(rdi_0 + rdx_2 * 4))
  eax_3 = eax_2 + load32(rdi_0 + rdx_2 * 4)
  flags_4 = inc(rdx_2, 1)
  rdx_3 = rdx_2 + 1
  flags_5 = cmp(zext64(ecx_1), rdx_3)
  if jne(flags_5) goto 0x50 else goto 0x5b
```

La versión 0 de un registro es su valor a la entrada. `esi_0` y `rdi_0` son los parámetros. La cabecera del bucle `0x50` tiene dos predecesores, el bloque de preparación y ella misma, así que toda variable con una definición en el bucle recibe un phi allí. El phi `flags_2` está muerto de entrada. La SSA mínima lo coloca porque `flags` tiene definiciones en ambos predecesores, y la etapa 6 lo elimina porque nada lo lee.

El paso de renombrado también corrige las anchuras. `edx_1 = 0` es una definición de 32 bits y `rdx_3 = rdx_2 + 1` es de 64 bits, así que el phi `rdx_2` toma la anchura mayor. La lectura de `%rcx` en `cmpq %rdx, %rcx` es de 64 bits, mientras que su definición `ecx_1 = esi_0` es de 32 bits, así que el uso se convierte en `zext64(ecx_1)`. Cada cast del pseudocódigo final sale de esta única regla.

La parte "lite" es la salida de la SSA. `coalesce_webs()` une cada phi con sus argumentos en una sola variable, llamada web, y le da a la web un único nombre. Esto funciona para las formas que un compilador emite para estas funciones. Puede fallar con copias paralelas, donde dos phis en una unión intercambian valores, y la lección no maneja ese caso. La sección 7 de Cytron describe la salida general mediante coloreo.

## Etapa 6: simplificar, sustituir, eliminar código muerto

`optimize()` repite tres pasadas hasta que nada cambia. El simplificador reescribe las expresiones de abajo hacia arriba con estas reglas:

| Antes | Después |
|---|---|
| `Cond(je, cmp(a, b))` | `a == b`, y lo mismo para los otros nueve códigos |
| `Cond(jle, test(a, a))` | `a <= 0` |
| `x + (-6)` | `x - 6` |
| `trunc32(zext64(x))` donde `x` es de 32 bits | `x` |
| `trunc32(a + b)` sobre operandos de 64 bits | `trunc32(a) + trunc32(b)` |
| `(signfill(x): x) / d` | `x / d` con anchura 32 |
| `load32(base + idx * 4)` | `base[idx]` |
| `trunc32(p >>s 34) + trunc32(p >>u 63)` con `p = sext64(x) * 0x66666667` | `x / 10` |

La sustitución hacia adelante mueve una definición a su único uso. La regla tiene tres condiciones. El uso está en el mismo bloque. El uso es una sentencia y no un phi. Cuando la definición contiene una carga, ningún almacenamiento ni llamada se sitúan entre la definición y el uso. Una constante o una dirección de sección se sustituye en cualquier parte excepto en un phi, porque un argumento de phi tiene que seguir siendo una variable para la web.

La eliminación de código muerto borra una asignación o un phi cuyo destino no tiene ningún uso y cuya expresión no tiene llamadas. El orden de las pasadas importa. En `percent_change` el resto `edx_2 = dividend_1 % edi_0` está muerto, así que va primero. Eso deja a `edx_1 = signfill(eax_1)` con un uso, así que se sustituye en `dividend_1 = edx_1:eax_1`.

La regla del par reduce después `signfill(eax_1):eax_1` a `eax_1`, y la división se convierte en `eax_1 / edi_0`. Ahora `eax_1 = esi_1 * 100` tiene un uso, y `esi_1 = esi_0 - edi_0` tiene un uso, y ambos se mueven a la sentencia de retorno. Las definiciones de `flags` ya se han sustituido en las condiciones de las bifurcaciones y desaparecen. Cuatro instrucciones se convierten en una línea:

```c
return (param_2 - param_1) * 100 / param_1;
```

### La multiplicación por 0x66666667

`grade` divide la puntuación entre 10, y clang no emite ningún `idiv`. Emite `imulq $0x66666667, %rax, %rax`, después `sarq $0x22, %rcx` sobre una copia, después `shrq $0x3f, %rax` y luego suma ambos. Granlund y Montgomery, "Division by Invariant Integers using Multiplication" (PLDI 1994), describen el método. El compilador escoge un multiplicador `m` y un desplazamiento `s`. Para cada `x` del rango, `(x * m) >> s` debe ser igual a `x / d`.

Aquí `m = 0x66666667 = 1717986919` y `s = 34`. La aritmética cuadra: `2^34 / 10 = 1717986918.4`, y el techo es `1717986919`. El error es `m * 10 - 2^34 = 6`. Para que la identidad se cumpla en todo `x` de 32 bits, el error por `2^31` debe mantenerse por debajo de `2^34`, así que el error debe ser como mucho 8. Seis es como mucho ocho, así que `(x * m) >> 34` es igual a `floor(x / 10)` para todo `int` no negativo.

Para `x` negativos, el suelo redondea lejos de cero mientras que C redondea hacia cero. `shrq $0x3f` extrae el bit de signo del producto, que vale 1 exactamente cuando `x` es negativo. Sumarlo corrige el redondeo.

`magic_divisor(m, s)` comprueba un par candidato. Calcula `d` como el cociente entero de `2^s` entre `m` y prueba `d` y `d + 1`. Acepta un `d` solo cuando `m` es igual al techo de `2^s / d` y se cumple la cota de error. El mismo multiplicador con `s = 33` da `d = 5`, que es correcto, porque `0x66666667` también es el techo de `2^33 / 5`. Una prueba verifica la identidad contra `c_div(x, 10)` sobre 2,406 valores, incluidos ambos extremos del rango `int`.

Con el reconocimiento activado, `grade` lee `ecx_1 = param_1 / 10 - 6;`. Con el reconocimiento desactivado, la demo imprime la forma cruda:

```c
rax_1 = (long)param_1 * 0x66666667;
ecx_1 = (int)(rax_1 >> 34) + (int)((unsigned long)rax_1 >> 63) - 6;
```

Ambas compilan y ambas calculan los mismos valores. Conserva el interruptor. Cuando lees código de un compilador que no has estudiado, la forma cruda es la honesta.

## Etapa 7: tipos a partir del uso

El código máquina tiene anchuras y no tipos. `infer_types()` convierte tres clases de evidencia en tipos C. Una web cuyas definiciones tienen 32 bits de anchura es `int`, y una web de 64 bits es `long`. Una web que es la base de un acceso a elemento `base[idx]` con elementos de 4 bytes es `int *`. El tipo puntero se propaga a lo largo de las copias y los phis, así que `local_8 = param_1` en `-O0` hace que ambos sean `int *`. El tipo de retorno es la anchura del valor en las sentencias `return`.

El resultado para `total` es `int total(int *param_1, int param_2)`. Ghidra escribió `int total(long param_1,uint param_2)`. Ambos son consistentes con las instrucciones. El elevador usó la carga escalada como evidencia de puntero. Ghidra conservó la anchura del registro y escribió el acceso como `*(int *)(param_1 + uVar2 * 4)`. Ninguno puede ver `const`, y ninguno puede distinguir `int *` de `unsigned *`.

Lee, Avgerinos y Brumley (TIE, NDSS 2011) plantean la recuperación de tipos como resolución de restricciones sobre un retículo. El resultado es una cota superior y una cota inferior en lugar de una suposición. Noonan, Loginov y Cok (Retypd, PLDI 2016) añaden polimorfismo y recursión. Reportan un 98 por ciento de recall sobre anotaciones de puntero `const` a partir de idioms que el compilador deja atrás. Esta lección usa las dos reglas más baratas de esa línea de trabajo y nombra lo que no pueden ver.

La aritmética sin signo se conserva en las expresiones y no en los tipos de las variables. `ja` después de `cmpl $0x4, %ecx` se imprime como `(unsigned int)ecx_1 > 4`, y `shrq` se imprime como `(unsigned long)rax_1 >> 63`. Las variables siguen con signo para que un lector vea el valor del registro y el único lugar donde la instrucción lo trata como sin signo.

## Etapa 8: estructuración a partir del grafo

Cifuentes (1994), capítulo 6, empareja regiones del grafo con las formas de un lenguaje de alto nivel. Primero los bucles (6.6.1), después los condicionales de dos vías (6.6.2), después los condicionales de n vías (6.6.3). Yakdan, Eschweiler, Gerhards-Padilla y Smith (NDSS 2015) toman el otro camino. Derivan la condición bajo la que se ejecuta cada nodo y construyen la estructura a partir de esas condiciones, sin formas fijas. Su motivación es una medición. Hex-Rays, sobre una muestra, produjo 1,571 sentencias `goto` en 49,514 líneas, una por cada 32 líneas, y su estructuración no produjo ninguna en 1,530 funciones de coreutils.

`structure()` es un miembro pequeño de la primera familia. Necesita dos datos de la etapa 2. El posdominador inmediato de un bloque que termina en un `Branch` es la unión del condicional. Una arista de retorno es una arista hacia un bloque que domina a su origen. El bucle natural es el conjunto de bloques que alcanzan el origen de la arista de retorno sin pasar por la cabecera.

Para un `Branch` con unión `j`:

- Si `j` es el destino del salto, emite `if (!cond) { fallthrough region }` y continúa en `j`.
- Si `j` es el flujo de caída, emite `if (cond) { target region }` y continúa en `j`.
- Si `j` es la salida de la función, ambas ramas retornan. Emite la rama menor como `if (cond) {... }` y la otra rama después, sin `else`. Este es el retorno anticipado en `percent_change` y `total`.
- En cualquier otro caso emite `if (cond) { target } else { fallthrough }` y continúa en `j`. Este es `percent_change` en `-O0`, donde ambas ramas almacenan `local_4` y se encuentran en el epílogo.

Para una cabecera de bucle:

- Si la cabecera termina en un `Branch` con un sucesor fuera del bucle, emite `while (cond) { body }`. `total` en `-O0` tiene esta forma: la cabecera compara `local_14` con `local_c` y sale por `jge`.
- Si la cabecera es también el bloque con la arista de retorno, o el latch sale en su lugar, emite ${SLI `do { body } while (cond);`. `total` en `-O1` tiene esta forma: el bloque `0x50` suma, incrementa, compara y salta a sí mismo.

Un `IndirectJump` termina un bloque sin sucesores. `grade` en `-O0` es una tabla de saltos real, `jmpq *%rax` a través de cinco offsets relativos en `.rodata+0x0`, y la lección 33 resuelve esos destinos. Aquí el elevador imprime en su lugar una nota. Cuatro bloques en `0x76`, `0x7f`, `0x88` y `0x91` se alcanzan solo a través del salto indirecto y no se elevaron. El laboratorio de práctica añade el `switch`.

### Lo que -O1 hizo con el switch

En `-O1` clang no mantuvo una tabla de saltos para `grade`. Calculó `score / 10 - 6` y comparó el resultado con 4 como número sin signo. Después cargó el valor de retorno desde una tabla de cinco entradas de `int` en `.rodata+0x14`. La comparación sin signo es una única instrucción que cubre tanto `score / 10 < 6` como `score / 10 > 10`. Una diferencia negativa es un valor grande sin signo, así que falla la misma comprobación.

La tabla contiene `1, 2, 3, 4, 4` para los cocientes de 6 a 10. El `switch` con cinco sentencias `return` se convirtió en un `if` y en una lectura de array. El elevador emite exactamente eso, y nombra la tabla `lookup_14` por su offset de sección.

La longitud de la tabla es una heurística. `table_values()` lee desde el inicio de la tabla hasta el siguiente offset `.rodata` que alguna reubicación `.text` referencia, o hasta el final de la sección. En este objeto, el siguiente offset referenciado es `0x28`, la tabla de `grade_label`, así que `lookup_14` tiene `(0x28 - 0x14) / 4 = 5` entradas. La comparación sin signo contra 4 coincide. Ghidra tampoco conoce la longitud. Escribió `*(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4)`, una dirección de byte más un offset, y dejó los cinco valores para que el lector los busque.

## Lado a lado con Ghidra

La demo imprime cada par. El texto de Ghidra proviene de `code/fixtures/ghidra/*.json`, los registros Evidence que rea devolvió el 2026-10-14. El comando fue `npx -y rea-agents@6.5.0 decompile ledger-x86_64-O1.o <function> --provider ghidra --format json`. Cada registro lleva `confidence: observed` y `authority: shipped-artifact`. El texto es observado. Las afirmaciones dentro del texto son derivadas, y los registros no dicen cuáles.

### percent_change

```text
lifter                                         | ghidra
-----------------------------------------------+-----------------------------------------------
int percent_change(int param_1, int param_2)   | undefined1  [16] percent_change(int param_1,int param_2,ulong param_3)
{                                              | {
  if (param_1 == 0) {                          |   long lVar1;
    return 0;                                  |   undefined1 auVar2 [16];
  }                                            |   undefined1 auVar3 [16];
  return (param_2 - param_1) * 100 / param_1;  |   if (param_1 != 0) {
}                                              |     lVar1 = (long)((param_2 - param_1) * 100);
                                               |     auVar3._0_8_ = lVar1 / (long)param_1 & 0xffffffff;
                                               |     auVar3._8_8_ = lVar1 % (long)param_1 & 0xffffffff;
                                               |     return auVar3;
                                               |   }
                                               |   auVar2._8_8_ = 0;
                                               |   auVar2._0_8_ = param_3;
                                               |   return auVar2 << 0x40;
                                               | }
```

| Diferencia | Instrucción o suposición |
|---|---|
| Tipo de retorno `undefined1 [16]` contra `int` | Suposición. `idivl` escribe `%rax` y `%rdx`, y ningún caller fija la anchura del retorno. Se conservaron ambos registros. |
| `param_3` | Suposición que se sigue de la primera. En el camino del cero solo se escribe `%eax`, así que `%rdx` se lee como una entrada. |
| `lVar1 / (long)param_1 & 0xffffffff` contra `/ param_1` | Instrucción. `cltd` más `idivl` es una división de 64 bits de un valor de 32 bits extendido con signo, truncado a 32 bits. Ambos textos lo describen. El nuestro redujo el par con la regla `signfill`. |
| `lVar1 % (long)param_1` conservado | Se sigue del tipo de retorno. El resto en `%rdx` está muerto en nuestro análisis y vivo en el de Ghidra. |
| `if (param_1 != 0)` con el caso del cero después | Orden de instrucciones. `je 0xd` salta al retorno de cero. Ghidra puso primero la rama calculada, nosotros pusimos primero la rama menor. Ambas son correctas. |
| `return auVar2 << 0x40` | Suposición. Un valor de 16 bytes con `param_3` en la mitad baja, desplazado hacia la mitad alta, es como el descompilador expresa `%rax = 0` con `%rdx` desconocido. |

La versión reparada en `code/fixtures/ghidra/ledger-x86_64-O1.ghidra-repaired.c` edita solo esta función, y la prueba la compara con el código fuente sobre 81 pares de entradas.

### grade

```text
lifter                                         | ghidra
-----------------------------------------------+-----------------------------------------------
static const int lookup_14[5] = {1, 2, 3, 4, 4}; | uint grade(int param_1)
int grade(int param_1)                         | {
{                                              |   uint uVar1;
  int eax_1;                                   |   uint uVar2;
  int ecx_1;                                   |   
                                               |   uVar2 = param_1 / 10 - 6;
  ecx_1 = param_1 / 10 - 6;                    |   uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);
  eax_1 = 0;                                   |   if (uVar2 < 5) {
  if ((unsigned int)ecx_1 <= 4) {              |     uVar1 = *(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4);
    eax_1 = lookup_14[(unsigned long)(unsigned int)ecx_1]; |   }
  }                                            |   return uVar1;
  return eax_1;                                | }
}                                              |
```

| Diferencia | Instrucción o suposición |
|---|---|
| `param_1 / 10 - 6` en ambos | Instrucción. Ambos reconocieron el idiom `0x66666667`. |
| `uVar1 = -(param_1 >> 0x1f) ^ (uint)(... >> 0x3f)` contra `eax_1 = 0` | Instrucción `xorl %eax, %eax` en `grade+0x1a`. El registro es cero. Ghidra expresó el `xor` como el XOR entre el signo de `param_1` y el bit de signo del producto, dos formas de escribir el mismo bit, y no las canceló. El valor es 0 para todo `int`, y la prueba lo demuestra sobre 141 puntuaciones. Un lector que confía en el texto cree que el valor por defecto depende de la puntuación. |
| `uVar2 < 5` contra `(unsigned int)ecx_1 <= 4` | Instrucción `cmpl $0x4, %ecx` y después `ja`. Misma condición. Ghidra tipó `uVar2` como `uint`, nosotros hacemos cast en el uso. |
| `*(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4)` contra `lookup_14[...]` | Instrucción más reubicación. Ghidra cargó el objeto con `.rodata` en `0x001000a0`, así que `0x001000b4` es `.rodata + 0x14`. Aplicó la reubicación y conservó una dirección de byte. Nosotros nombramos la tabla y leímos sus cinco valores. |
| Retorno `uint` contra `int` | Suposición en ambos lados. Las instrucciones solo dicen 32 bits. |

### total

```text
lifter                                         | ghidra
-----------------------------------------------+-----------------------------------------------
int total(int *param_1, int param_2)           | int total(long param_1,uint param_2)
{                                              | {
  int eax_1;                                   |   int iVar1;
  int ecx_1;                                   |   ulong uVar2;
  long rdx_1;                                  |   
                                               |   if (0 < (int)param_2) {
  if (param_2 <= 0) {                          |     uVar2 = 0;
    return 0;                                  |     iVar1 = 0;
  }                                            |     do {
  ecx_1 = param_2;                             |       iVar1 = iVar1 + *(int *)(param_1 + uVar2 * 4);
  rdx_1 = 0;                                   |       uVar2 = uVar2 + 1;
  eax_1 = 0;                                   |     } while (param_2 != uVar2);
  do {                                         |     return iVar1;
    eax_1 = eax_1 + param_1[rdx_1];            |   }
    rdx_1 = rdx_1 + 1;                         |   return 0;
  } while ((unsigned long)(unsigned int)ecx_1 != rdx_1); | }
  return eax_1;                                |
}                                              |
```

| Diferencia | Instrucción o suposición |
|---|---|
| `int *param_1` contra `long param_1` | Inferencia en nuestro lado a partir de `addl (%rdi,%rdx,4), %eax`. Ghidra conservó la anchura. |
| `uint param_2` y `(int)param_2` contra `int param_2` | Ghidra escogió sin signo porque `cmpq %rdx, %rcx` compara el conteo extendido con ceros. Nosotros conservamos `int` y hacemos cast en la comparación. |
| `do { } while` en ambos | Instrucción `jne 0x50` del bloque a sí mismo. El compilador rotó el bucle. El objeto `-O0` conserva el `while`. |
| `ecx_1 = param_2` conservado contra `param_2 != uVar2` | Nuestra regla de sustitución se queda dentro de un solo bloque. La copia `movl %esi, %ecx` está en el bloque de preparación y la comparación está en el bucle, así que la variable se queda. Ghidra la propagó. |
| `(unsigned long)(unsigned int)ecx_1` | Instrucción. `movl %esi, %ecx` extiende con ceros, y la comparación de 64 bits lee el registro completo. |

La prueba de comportamiento compila sin cambios el texto de Ghidra para `grade` y `total`. Añade dos líneas `typedef` y una definición de `DAT_001000b4` a partir de los veinte bytes en `.rodata+0x14`. Ambas funciones coinciden con el código fuente sobre la rejilla.

## Qué dice la investigación sobre leer pseudocódigo

LLM4Decompile (EMNLP 2024) midió a Ghidra solo en un 20.12 por ciento de re-ejecutabilidad en HumanEval-Decompile. Cerca de una de cada cinco funciones recompiló y pasó las aserciones que vienen con el benchmark. Refinar la salida de Ghidra con su modelo de 6.7B elevó esa cifra al 52.74 por ciento. DecompileBench (Findings of ACL 2025) ejecutó seis descompiladores industriales y seis enfoques con LLM sobre 23,400 funciones de 130 programas. Las salidas del LLM se leen mejor y tienen un 52.2 por ciento menos de corrección funcional.

Liu, Raff y Micinski (arXiv 2609.05370, septiembre de 2026) explican la brecha. Usaron 300 funciones de bibliotecas de GitHub y 287 funciones basadas en CVE. El modelo de refinamiento más fuerte elevó la tasa de compilación de Ghidra de 75 a 90 por ciento, mientras que la tasa de coincidencia de comportamiento cayó de 74 a 62 por ciento. Los candidatos que pasaron todas las pruebas del benchmark seguían divergiendo con entradas con fuzzing. Eso ocurrió en el 4.9 por ciento de los casos entre ocho sistemas, y hasta en el 13 por ciento para un sistema. Hasta una décima parte de las vulnerabilidades divulgadas desaparecieron del código refinado.

La causa que rastrean es sencilla. Los campos, tipos, callees y guardas inventados reemplazaron las incógnitas visibles que el descompilador había dejado en el texto.

Por esta razón el elevador imprime `(unsigned long)(unsigned int)ecx_1` en lugar de un nombre más bonito. Imprime una nota en lugar de un `switch` para el salto sin resolver, y `lookup_14` en lugar de una etiqueta que un modelo inventaría. Cada línea tiene una derivación que puedes leer en `code/main.py`. El `undefined1 [16]` de Ghidra es feo y honesto. El `int percent_change(int, int)` limpio de un modelo de refinamiento es correcto por la razón equivocada. El mismo modelo producirá una firma limpia y equivocada en la siguiente función.

## Constrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/34-lifting-to-pseudocode
python3 code/main.py
```

La demo decodifica las cuatro funciones del objeto `-O1` y compara cada instrucción con el texto versionado de `llvm-objdump`. Para `percent_change`, `grade` y `total` imprime el IR antes de SSA, el listado SSA con funciones phi y el pseudocódigo junto al texto de Ghidra. Después imprime `grade` con el reconocimiento de la división desactivado, las versiones `-O0` de `percent_change`, `total` y `grade_label`, y un resumen:

```json
{
  "functions": ["grade", "grade_label", "percent_change", "total"],
  "instructions": 56,
  "blocks": {"percent_change": 3, "grade": 3, "total": 5, "grade_label": 4},
  "phis": {"percent_change": 0, "grade": 1, "total": 2, "grade_label": 1},
  "objdumpDifferences": 0
}
```

Lee `code/main.py` en este orden:

1. `read_object()` lee cabeceras de sección, la tabla de símbolos y las secciones `.rela` de un objeto reubicable ELF64.
2. `decode_one()` y `render_att()` decodifican una instrucción y la imprimen de la forma en que lo hace `llvm-objdump`.
3. `build_blocks()`, `immediate_dominators()` y `dominance_frontiers()` construyen los hechos del grafo.
4. `lift_insn()` convierte una instrucción en sentencias de IR y resuelve las reubicaciones.
5. `insert_phis()` y `rename()` construyen la SSA e insertan los casts de anchura.
6. `make_simplifier()`, `substitute_once()` y `remove_dead_code()` corren dentro de `optimize()`.
7. `collect_params()`, `coalesce_webs()` y `infer_types()` nombran y tipan las webs.
8. `structure()` con `post_dominators()` y `natural_loops()` emite el cuerpo C.
9. `lift_function()` une las etapas y `lift_all()` eleva un objeto completo con las firmas de los callees.

## Úsalo

Para elevar una función de tu propio objeto, compílalo con `clang -target x86_64-unknown-linux-gnu -c` y llama a `lift_all(read_object(path))`. Cuando el decodificador lance `DecodeError`, lee el byte de opcode del mensaje y búscalo en el mapa de opcodes del SDM. Después añade una entrada a las tablas al principio del archivo. Cuando el elevador lance una excepción por un mnemónico, añade una regla a `lift_insn()`. Cuando el estructurador emita un `goto`, imprime el grafo con `IrPrinter` y decide qué regla de forma falta. Cada adición es pequeña y cada una se comprueba contra `llvm-objdump` o clang con las pruebas existentes.

Cuando Ghidra esté instalado, ejecuta rea sobre la misma función y coloca los dos textos lado a lado. Rellena la tabla de diferencias antes de creer cualquiera de los dos textos. Una diferencia con una instrucción detrás es una elección de presentación. Una diferencia sin instrucción detrás es una suposición, y la suposición puede estar en cualquiera de los dos lados.

## Laboratorio interactivo

### Laboratorio A: una función a través de cinco etapas

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/34-lifting-to-pseudocode/code
python3 -q
```

Ejecuta:

```python
from main import *
obj = read_object(FIXTURES / "ledger-x86_64-O1.o")
lifted = lift_function(obj, "percent_change")
for insn in lifted.decoded: print(f"0x{insn.address:x}: {insn.raw.hex(' ')}  {insn.att()}")
print(lifted.ir_text)
print(lifted.ssa_text)
print(lifted.pseudocode)
```

Sigue `%esi` desde `subl %edi, %esi` a `esi_1 = esi_0 - edi_0` y luego a `(param_2 - param_1)`. El byte `fe` es el ModR/M del `subl`, con `mod = 11`, `reg = edi` y `r/m = esi`.

### Laboratorio B: el idiom de división

```python
print(lift_function(obj, "grade", recognize_division=False).pseudocode)
print(magic_divisor(0x66666667, 34), magic_divisor(0x66666667, 33), magic_divisor(0x66666667, 31))
```

La primera línea imprime la multiplicación cruda y los desplazamientos. La segunda imprime `10 5 None`. Averigua por qué el mismo multiplicador divide entre 5 con un desplazamiento menos, y por qué el desplazamiento 31 no cumple la cota de error.

### Laboratorio C: un objeto nuevo detiene el decodificador

Construye el fixture en `-O2` y élévalo:

```bash
clang -target x86_64-unknown-linux-gnu -O2 -fno-asynchronous-unwind-tables -c fixtures/ledger.c -o "$TMPDIR/ledger-O2.o"
python3 -c 'from main import *; from pathlib import Path; import os; lift_all(read_object(Path(os.environ["TMPDIR"]) / "ledger-O2.o"))'
```

El decodificador se detiene en `0x56` con `opcode 81 is outside the fixture subset`. El opcode `81` es la forma de grupo 1 con un inmediato de 32 bits. La instrucción es `andl $0x7ffffff8, %edx`, y clang la usó en el bucle vectorizado de `total`. Añádelo junto a `0x83` en `decode_one()`, vuelve a ejecutar y anota qué opcode te detiene a continuación. El subconjunto crece una entrada a la vez, y cada entrada se comprueba contra `llvm-objdump`.

### Laboratorio D: el valor por defecto de Ghidra en grade

```python
print(ghidra_pseudocode("grade"))
for score in (-25, 0, 59, 60, 100, 115):
    sign = -(score >> 31)
    product_sign = ((score * 0x66666667) & ((1 << 64) - 1)) >> 63
    print(score, sign ^ product_sign)
```

Cada fila imprime 0. La expresión `uVar1` de Ghidra es correcta e ilegible, y la instrucción `xorl %eax, %eax` lo dice en dos bytes.

## Laboratorio de práctica

Añade recuperación de `switch` para `grade` en `-O0`.

Requisitos:

- Lee las cinco reubicaciones en `.rela.rodata` de `ledger-x86_64-O0.o`, cada `R_X86_64_PC32.text+offset`, y calcula los cinco destinos de caso a partir de la tabla en `.rodata+0x0`.
- Añade un terminador `Switch` al IR con la expresión de índice, la lista de destinos y el valor por defecto que viene del `ja` antes de la carga de la tabla.
- Dale al bloque del switch un sucesor por destino para que los dominadores, los posdominadores y la SSA sigan funcionando.
- Emite `switch (local_10) { case 0:... }` con un `case` por destino y el epílogo compartido después de la unión.
- Conserva la nota para cualquier salto indirecto cuya tabla no puedas acotar.
- Compila el resultado con clang y compáralo con el código fuente sobre la rejilla de puntuaciones de las pruebas.

El éxito significa que `grade` en `-O0` y `grade` en `-O1` producen la misma salida sobre la rejilla, con un `switch` y ningún `goto`.

## Laboratorio evaluado

Cinco preguntas sobre los fixtures de esta lección. Encuentra cada respuesta con el código que construiste, y luego escríbela en `code/lab_answers.json`. Escribe los números como números o como cadenas hexadecimales tales como `"0x40"`, y las listas como listas JSON.

1. `t1`: los parámetros que la convención de llamada le da a percent_change en -O1.
2. `t2`: las funciones phi en la forma SSA de total en -O1.
3. `t3`: el divisor que magic_divisor encuentra para 0x66666667 con desplazamiento 34.
4. `t4`: la última sentencia del pseudocódigo de percent_change en -O1, como una línea de texto.
5. `t5`: el tipo C recuperado de param_1 de total en -O1.

Comprueba tus respuestas:

```bash
cd phases/13-tools-and-protocols/34-lifting-to-pseudocode
python3 code/lab.py
```

El verificador calcula cada valor esperado a partir de `code/main.py` sobre los fixtures versionados. Imprime `PASS`, `FAIL` o `TODO` para cada tarea y una puntuación, y termina con código 0 solo cuando las cinco pasan. `python3 code/lab.py my-answers.json` comprueba otro archivo. `code/tests/test_lab.py` demuestra que el verificador acepta las respuestas correctas y rechaza una equivocada.

### Míralo en ejecución

La máquina [Dentro de un descompilador](https://aiengineeringfromscratch.com/inside-a-decompiler?opt=O0) ejecuta esta lección como su prensa de elevación, sus pernos de tipos, su utillaje de estructuración y su impresora, con el IR, la SSA y el pseudocódigo que imprime `code/main.py`. Este enlace abre el objeto `-O0`: tres ranuras de pila se convierten en locales y el utillaje cierra las dos mordazas para el if/else.

## Artefacto

Esta lección produce `outputs/skill-lifting-to-pseudocode.md`. Úsalo para elevar una función con una derivación para cada línea y para rellenar la tabla de diferencias contra el texto de un descompilador. El artefacto requiere el desensamblado de referencia, las reubicaciones, la convención de llamada, la comprobación de compilación, la comparación de comportamiento y un veredicto para cada línea que difiere.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/34-lifting-to-pseudocode
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

La suite tiene 25 pruebas. La verificación demuestra:

- el decodificador coincide con el texto versionado de `llvm-objdump` en cada instrucción de ambos objetos, y con un `llvm-objdump` en vivo cuando está instalado
- REX, ModR/M, SIB y el offset del campo de desplazamiento de `leaq (%rip), %rcx` se decodifican como describe el SDM
- un opcode fuera del subconjunto lanza `DecodeError` en lugar de adivinar
- el lector ELF lista las cuatro funciones y las tres reubicaciones `.text`
- `total` tiene cinco bloques, `0x44` domina a `0x50`, y `0x50` es una cabecera de bucle con ella misma como cuerpo
- `%rdi` y `%rsi` se convierten en `param_1` y `param_2`, y `param_1` en `total` es `int *`
- `test` y `cmp` con `je`, `jle`, `ja` y `jge` se convierten en `==`, `<=`, `>` sin signo y `<`
- la SSA coloca dos funciones phi vivas en la cabecera del bucle de `total` y ninguna en `percent_change`
- el pseudocódigo de `percent_change`, `grade` y `total` es igual al texto esperado
- `grade` lee `param_1 / 10 - 6` con el reconocimiento activado y la multiplicación cruda con el reconocimiento desactivado
- `0x66666667` con desplazamiento 34 divide entre 10, con desplazamiento 33 divide entre 5, y la identidad se cumple en la rejilla
- las ranuras de pila en `-O0` se convierten en `local_4`, `local_8`, `local_c`, y el puntero de marco nunca aparece
- la tabla en `.rodata+0x14` lee `1, 2, 3, 4, 4` a través de la reubicación
- el salto indirecto en `grade` en `-O0` se reporta con sus cuatro bloques no elevados
- los fixtures de Ghidra contienen el retorno de 16 bytes, el `param_3`, el `xor` sin simplificar y el `long param_1`
- las seis unidades emitidas compilan con `clang -std=c11 -Wall -Werror` para `x86_64-unknown-linux-gnu`
- las funciones elevadas, el texto de Ghidra reparado y el código fuente imprimen las mismas 232 líneas sobre la rejilla de entradas

## Modos de fallo en producción

| Fallo | Lo que la lectura débil reporta | Lo que la derivación debe mostrar |
|---|---|---|
| El descompilador ensancha el valor de retorno | "devuelve una estructura de 16 bytes" | `idivl` escribe `%rdx`, y ningún caller fija la anchura |
| El descompilador añade un parámetro | "toma tres argumentos" | El registro se lee en un solo camino porque se adivinó la anchura del retorno |
| El idiom pasa sin reconocerse | "multiplica por una constante mágica" | El multiplicador es el techo de `2^s / d` y se cumple la cota de error |
| El idiom se reconoce y un `xor` se pierde | "el valor por defecto depende de la entrada" | `xorl %eax, %eax` escribe cero, dos escrituras del mismo bit se cancelan |
| Puntero tipado como entero | "toma un long" | Una carga escalada de 4 bytes desde el registro es evidencia de puntero |
| Longitud de la tabla desconocida | "lee más allá de la tabla" | El siguiente offset referenciado o el final de la sección la acotan, y la comprobación de rango coincide |
| Forma del bucle mal leída | "bucle while" | La cabecera no tiene salida, el latch salta de vuelta, así que es `do while` |
| Salto indirecto adivinado | "switch con cinco casos" | Los destinos salen de `.rela.rodata`, o el salto se reporta como no resuelto |
| Sustitución a través de un almacenamiento | "una expresión" | Un valor cargado movido más allá de un almacenamiento o una llamada cambia de significado |
| El modelo de refinamiento edita el texto | "compila y parece correcto" | Tasa de compilación arriba, coincidencia de comportamiento abajo, guardas inventadas reemplazaron incógnitas visibles |
| El decodificador adivina un opcode desconocido | "el desensamblado se ve bien" | `DecodeError` con la dirección y el byte, y después una entrada de tabla comprobada contra `llvm-objdump` |

## Regla operativa

Trata el pseudocódigo como una derivación que no has visto. Reprodúcelo a partir de las instrucciones con un elevador que puedas leer. Coloca los dos textos lado a lado y escribe la instrucción o la suposición detrás de cada línea que difiera. Compila ambos y ejecuta ambos contra el código fuente cuando lo tengas. Una línea sin una instrucción detrás sigue siendo una suposición, sin importar lo limpia que se lea.

## Lecturas complementarias

- [Intel SDM Volume 2, chapter 2, Instruction Format](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [System V AMD64 psABI, section 3.2, Function Calling Sequence](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Cytron et al., Efficiently Computing Static Single Assignment Form and the Control Dependence Graph, TOPLAS 1991](https://doi.org/10.1145/115372.115320)
- [Cooper, Harvey, Kennedy, A Simple, Fast Dominance Algorithm, 2001](https://www.cs.tufts.edu/~nr/cs257/archive/keith-cooper/dom14.pdf)
- [Cifuentes, Reverse Compilation Techniques, PhD thesis, QUT 1994](https://eprints.qut.edu.au/36820/)
- [Yakdan et al., No More Gotos, NDSS 2015](https://www.ndss-symposium.org/ndss2015/ndss-2015-programme/no-more-gotos-decompilation-using-pattern-independent-control-flow-structuring-and-semantics/)
- [Granlund, Montgomery, Division by Invariant Integers using Multiplication, PLDI 1994](https://doi.org/10.1145/178243.178249)
- [Lee, Avgerinos, Brumley, TIE, NDSS 2011](https://www.ndss-symposium.org/ndss2011/tie-principled-reverse-engineering-of-types-in-binary-programs/)
- [Noonan, Loginov, Cok, Polymorphic Type Inference for Machine Code, PLDI 2016](https://arxiv.org/abs/1603.05495)
- [LLM4Decompile, EMNLP 2024](https://arxiv.org/abs/2403.05286)
- [DecompileBench, Findings of ACL 2025](https://aclanthology.org/2025.findings-acl.1194/)
- [Liu, Raff, Micinski, When LLM Decompilers Recompile More and Preserve Less, 2026](https://arxiv.org/abs/2609.05370)
- [Notas del proveedor Ghidra de rea 6.5.0](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/ghidra-provider.md)
- rea 6.5.0 código fuente en el tag `3b79af2` que esta lección describe: `src/domain/functionComparisonDimensions.ts`, `website/evidence/dx-ball-sound-pan.md`.