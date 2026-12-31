# Desensamblado y flujo de control: de bytes a un grafo que puedes verificar

> Un listado de desensamblado es una afirmación sobre qué bytes son instrucciones, y esta lección construye el decodificador y el grafo que verifican esa afirmación.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript, C, x86-64 assembly
**Prerrequisitos:** Fase 13 · 32 (ELF desde cero)
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Decodifica el subconjunto de instrucciones x86-64 en los fixtures del ledger a partir de las reglas del Intel SDM Volumen 2, Capítulo 2.
- Comprueba el decodificador contra `llvm-objdump -d` en cada instrucción de cada build de fixture.
- Ejecuta un barrido lineal y un descenso recursivo sobre los mismos bytes y explica en qué se equivoca cada uno.
- Corta instrucciones en bloques básicos y construye un grafo de flujo de control con aristas tipadas.
- Calcula dominadores inmediatos con el algoritmo iterativo de Cooper, Harvey y Kennedy, y encuentra bucles a partir de back edges.
- Recupera los destinos de un salto indirecto a partir de las entradas de reubicación que apuntan a su tabla.

## El problema

Compilaste `ledger.c` en `-O0` y le preguntaste a un agente qué hace `grade`. El agente llamó a un desensamblador, leyó el listado y respondió que la función termina en `jmpq *%rax` sin un destino conocido. Luego escribió pseudocódigo con un solo `return 0`.

Abres el mismo objeto en `llvm-objdump -d` y ves cuatro bloques después del salto que almacenan 4, 3, 2 y 1. El listado los tenía desde el principio. Nada en el listado dice cómo la ejecución los alcanza, así que la herramienta los trató como código muerto.

Un listado responde una sola pregunta: qué bytes forman qué instrucción. No dice qué instrucciones se ejecutan, en qué orden ni desde dónde. Para responder eso necesitas tres estructuras más: los bytes que el flujo de control puede alcanzar, los bloques básicos y las aristas entre ellos.

rea 6.5.0 no tiene desensamblador propio. Para análisis profundo, su README te pide traer Ghidra, Hopper o IDA. Para inspección offline, rea también puede llamar a un GNU objdump o a un Rizin que tú instales. Su grafo de llamadas se detiene en destinos sin resolver: "Callers/callees contain only resolved functions.... Targetless computed flow remains unknown.". Esta lección construye la parte que produce esos hechos, para que puedas juzgarlos cuando una herramienta los reporte.

```figure
re-33-sweep-vs-descent
```

## El formato de instrucción tiene una regla por campo

La Figura 2-1 del Intel SDM Volumen 2 da el orden de bytes de cada instrucción. Primero vienen prefijos opcionales, luego uno a tres bytes de opcode, luego un byte ModRM opcional y un byte SIB opcional. Después sigue un desplazamiento de 0, 1, 2 o 4 bytes, y luego un inmediato de 0, 1, 2 o 4 bytes. La instrucción entera ocupa como máximo 15 bytes (SDM 2.3.11). El AMD APM Volumen 3, Capítulo 1, Secciones 1.1 a 1.7 describen el mismo formato en menos páginas y son una buena verificación cruzada.

Cada campo decide qué significa el siguiente campo. Un decodificador es por tanto una cadena de pequeñas decisiones, y cada decisión tiene una frase del manual detrás.

### Los prefijos vienen en cuatro grupos

SDM 2.1.1 lista los prefijos heredados. El grupo 1 contiene el `F0` lock y los prefijos de repetición `F2` y `F3`. El grupo 2 contiene los seis segment overrides (`2E` es `%cs`) y las pistas de salto. El grupo 3 es `66`, el override de tamaño de operando. El grupo 4 es `67`, el override de tamaño de dirección.

El manual dice que puede usarse un prefijo de cada grupo. Los compiladores emiten más. El relleno de alineación en `ledger-x86_64-O0.o` en el offset `0xf2` se lee `66 66 66 66 66 2e 0f 1f 84 00 00 00 00 00`, cinco copias de `66` seguidas. `llvm-objdump` lo imprime como `nopw %cs:(%rax,%rax)`, y lo mismo hace el decodificador que construyas. El decodificador recopila cada byte de prefijo que ve y pregunta después cuáles importaron.

`66` tiene un segundo trabajo. Para instrucciones SSE es un prefijo obligatorio que selecciona el opcode, así que `66 0f ef c0` es `pxor %xmm0, %xmm0` y no cualquier cosa de 16 bits. `F3 0f 6f` es `movdqu`. El decodificador primero busca el par de prefijo obligatorio y segundo byte de opcode. Solo cuando ese par no tiene entrada, `66` significa un operando de 16 bits.

### REX añade cuatro bits y debe ir junto al opcode

SDM 2.2.1 define REX como un byte de `40` a `4F` con la forma `0100WRXB`. `W` selecciona un operando de 64 bits. `R` extiende el campo reg de ModRM. `X` extiende el campo index de SIB. `B` extiende el campo r/m de ModRM, el campo base de SIB o el registro en el byte de opcode (Tabla 2-4). REX debe venir justo antes del opcode o de los bytes de escape, y un REX seguido de un prefijo heredado se ignora.

En `48 89 e5` el byte `48` es REX con `W` activado. El opcode `89` es `MOV r/m, r`, y el ModRM `e5` selecciona `%rsp` en `%rbp`. Quita el REX y los mismos bytes son `movl %esp, %ebp`.

REX también cambia los nombres de los registros de byte. Con cualquier REX presente, los códigos 4 a 7 seleccionan `%spl`, `%bpl`, `%sil` y `%dil` en lugar de `%ah`, `%ch`, `%dh` y `%bh`. El decodificador guarda dos tablas por esa razón.

### Los opcodes viven en dos mapas

Un opcode de un byte es el caso común. `0F` escapa al mapa de dos bytes, y `0F 38` o `0F 3A` escapan a mapas de tres bytes que los fixtures nunca usan (SDM 2.1.2). Algunos opcodes usan el campo reg de ModRM como tres bits más de opcode, escrito `/digit` en el manual. `83 /7` es `cmp` con un inmediato de 8 bits, `83 /5` es `sub`, y `FF /4` es el `jmp` indirecto.

El decodificador en `code/main.py` cubre los opcodes de los cuatro objetos fixture más algunos vecinos. La lista son las ocho formas aritméticas, `mov`, `lea`, `movslq`, `movzbl`, `imul`, los shifts, `test` y `idiv`. Continúa con `push`, `pop`, `call`, `ret`, los dieciséis saltos condicionales, el `nop` multibyte y cinco opcodes SSE2. Cualquier otro opcode lanza `DecodeError` con la dirección y el motivo. Un decodificador que adivina es peor que uno que se detiene.

### ModRM y SIB seleccionan los operandos

SDM 2.1.3 divide ModRM en `mod` (bits 7:6), `reg` (5:3) y `r/m` (2:0). `mod = 11` significa que r/m es un registro. `mod = 00`, `01` y `10` significan memoria sin desplazamiento, un desplazamiento de 8 bits o uno de 32 bits. `r/m = 100` significa que sigue un byte SIB. SIB se divide en `scale` (7:6), `index` (5:3) y `base` (2:0), y un index de `100` significa que no hay registro index.

Dos filas especiales de la Tabla 2-2 importan en modo de 64 bits. `mod = 00` con `r/m = 101` no es `(%rbp)`. Es un desplazamiento de 32 bits relativo a la siguiente instrucción (SDM 2.2.1.6). `mod = 00` con un base de SIB de `101` es un desplazamiento de 32 bits sin registro base.

Toma `8d 44 08 fa` de `grade` en `-O0`. El opcode `8D` es `lea`. El ModRM `44` es `01 000 100`: un desplazamiento de 8 bits, reg `%eax`, y sigue un SIB. El SIB `08` es `00 001 000`: escala 1, index `%rcx`, base `%rax`. El byte de desplazamiento `fa` es -6. El texto AT&T es `leal -0x6(%rax,%rcx), %eax`, que calcula `score / 10 - 6`, el índice del switch.

### El desplazamiento es donde escribe el enlazador

`48 8d 0d 00 00 00 00` es `leaq (%rip), %rcx`. Los cuatro bytes cero son el campo de desplazamiento de un operando relativo a RIP. En un objeto reubicable son placeholders. La entrada en `.rela.text` en el offset `0x69` dice `R_X86_64_PC32.rodata-0x4`. La psABI (Tabla 4.9) define `R_X86_64_PC32` como `S + A - P`: la dirección del símbolo más el addend menos la dirección del campo.

El procesador suma el campo a la dirección de la siguiente instrucción, así que el destino final es `S + A + (end - P)`. Para este `lea` el campo son los últimos cuatro bytes, así que `end - P` es 4 y el destino es `.rodata + (-4) + 4 =.rodata + 0x0`. El addend de -4 compensa esos cuatro bytes por adelantado. Cada operando relativo a RIP en los fixtures lleva este -4 dentro de su addend, así que `.rodata+0x10` en el `-O1` `lea` significa `.rodata+0x14`.

El decodificador registra el offset del campo de desplazamiento dentro de cada instrucción. `resolve_reference()` busca ese offset en la tabla de reubicaciones y reporta hacia dónde apuntará el operando después de enlazar. Esa única función es lo que convierte `leaq (%rip), %rcx` en "la tabla en `.rodata+0x0`".

### Los inmediatos son de 32 bits como máximo, con una excepción

SDM 2.2.1.5 dice que los inmediatos se quedan en 32 bits como máximo en modo de 64 bits y se extienden con signo. La excepción es `MOV r64, imm64` (`B8+r` con `REX.W`), que la sintaxis AT&T llama `movabsq`. El decodificador lee los inmediatos de 8 bits con signo para aritmética (`83 c1 fa` es `addl $-0x6, %ecx`) y sin signo para conteos de shift y selectores de shuffle (`pshufd $0xee`). Esa división coincide con lo que imprime `llvm-objdump`.

Los saltos cercanos, `push`, y `pop` usan por defecto un operando de 64 bits e ignoran `66` (SDM 2.2.1.7). Por eso el decodificador los llama `pushq`, `popq`, `callq` y `retq` sin leer un prefijo de tamaño de operando.

## Decodifica una instrucción a mano

Antes de confiar en el código, decodifica `48 69 c0 67 66 66 66` de `grade` en papel.

1. `48` está en `40` a `4F`, así que es REX con `W = 1`. El tamaño de operando es de 64 bits.
2. `69` es `IMUL r, r/m, imm32`.
3. `c0` es el ModRM `11 000 000`: forma de registro, reg `%rax`, r/m `%rax`.
4. Los siguientes cuatro bytes son el inmediato, little-endian: `0x66666667`.
5. El orden AT&T es inmediato, origen, destino: `imulq $0x66666667, %rax, %rax`.

Son siete bytes, y `llvm-objdump` imprime el mismo texto. La constante es el recíproco que le permite a clang dividir por 10 con una multiplicación y el `sarq $0x22` que sigue, que desplaza por 34. Verás ese par de nuevo en la lección 34, donde el lifter lo convierte de vuelta en `score / 10`.

El decodificador hace estos cinco pasos en `Decoder.decode()`, `_State.modrm()` y `_State.finish()`. Léelos en ese orden y relaciona cada rama con la sección del SDM nombrada en su docstring.

## Barrido lineal

Schwarz, Debray y Andrews describen el barrido lineal en la Sección 3.1 de "Disassembly of Executable Code Revisited" (WCRE 2002). Empieza en el primer byte de la sección de código, decodifica una instrucción, continúa en el byte siguiente y termina al final. `objdump` funciona así, y `llvm-objdump` también.

```python
def linear_sweep(code: bytes, start: int = 0, end: int | None = None) -> SweepResult:
    position = start
    while position < end:
        try:
            instruction = decode(code[:end], position)
        except DecodeError:
            undecodable.append((position, code[position]))
            position += 1
            continue
        instructions.append(instruction)
        position = instruction.end
```

El método tiene un modo de fallo, y la Figura 1 del paper lo muestra. Bytes que son datos se decodifican como instrucciones, y el decodificador pierde entonces los límites reales de instrucción durante un rato. En x86 el decodificador normalmente se resincroniza en unos pocos bytes, lo que hace que el error sea difícil de ver. La detección ocurre solo con un opcode inválido, y la conclusión del paper es que estos algoritmos "fail silently".

El barrido también es el oráculo para esta lección. El decodificador debe coincidir con `llvm-objdump -d` en cada instrucción de cada fixture, y `llvm-objdump` es en sí mismo un barrido lineal. El texto capturado vive en `code/fixtures/*.objdump.txt`. El test parsea cada línea en dirección, bytes y texto, descarta los comentarios después de `#` y compara. Los cuatro objetos tienen 86, 56, 84 y 11 instrucciones, 237 en total, y el decodificador coincide con todas.

## Descenso recursivo

La Sección 3.2 del mismo paper llama al segundo método recorrido recursivo. Empieza en un punto de entrada conocido y decodifica hasta una transferencia de control. Para un salto directo, continúa en el destino. Para una rama condicional, continúa tanto en el destino como en la siguiente instrucción, y para una llamada, continúa después de ella, porque el callee regresa. Para un return, detente. Mantén un conjunto de direcciones visitadas para que el recorrido termine.

```python
if instruction.flow == "branch":
    worklist.append(instruction.target)
    address = instruction.end
elif instruction.flow == "indirect-jump":
    table = resolver(instruction, instructions) if resolver else None
    if table is None:
        unresolved.append(instruction)
        break
```

El modo de fallo es el opuesto. Un salto indirecto no tiene destino en sus bytes. El recorrido se detiene ahí, y todo bloque alcanzable solo a través del salto queda desconocido. La Figura 2 del paper muestra un segundo peligro: un conjunto de destinos derivado de reubicaciones que apunta al medio de una instrucción. El descenso en `main.py` registra ese caso como un conflicto y detiene ese camino, así que la superposición queda visible en lugar de decodificarse dos veces en silencio.

Andriesse y otros midieron nueve desensambladores en 981 binarios generados por compiladores (USENIX Security 2016). Los datos inline y el código superpuesto eran más raros en la salida real de los compiladores de lo que asumía la literatura, y la primitiva difícil fue recuperar los límites de función. Ten en cuenta ambos hallazgos. La trampa de la siguiente sección es rara en la salida del compilador. El salto indirecto en `grade` es común.

## Un fixture donde el barrido se equivoca y el descenso acierta

`code/fixtures/sweep-trap.s` son 24 bytes de ensamblador escrito a mano con una tabla de cuatro bytes dentro del cuerpo de la función. La función indexa la tabla con `movzbl (%rcx,%rax), %eax` y salta por encima.

```asm
lookup:
        movslq  %edi, %rax
        leaq    .Ltable(%rip), %rcx
        movzbl  (%rcx,%rax), %eax
        jmp     .Ldone
.Ltable:
        .byte   0x31, 0xc0, 0x90, 0x48
.Ldone:
        addl    $1, %eax
        retq
```

Constrúyelo con `clang -target x86_64-unknown-linux-gnu -c sweep-trap.s`. Los cuatro bytes de la tabla se eligieron para que se decodifiquen como instrucciones plausibles. `31 c0` es `xorl %eax, %eax`. `90` es `nop`. `48` es un prefijo REX, así que el barrido lo une con los tres bytes del verdadero `addl $1, %eax` e imprime `addq $0x1, %rax`. La salida capturada de `llvm-objdump` muestra exactamente eso:

```text
       e: eb 04                        	jmp	0x14 <lookup+0x14>
      10: 31 c0                        	xorl	%eax, %eax
      12: 90                           	nop
      13: 48 83 c0 01                  	addq	$0x1, %rax
      17: c3                           	retq
```

Nada en este listado parece roto. Todos los bytes decodificados, todos los mnemónicos son reales, y el `retq` está presente. El listado sigue equivocado de tres formas. El salto en `0xe` tiene destino en `0x14`, y ninguna instrucción del listado empieza en `0x14`. La instrucción que sí se ejecuta en `0x14` es un `addl` de 32 bits, y el listado muestra un `addq` de 64 bits un byte antes. Los cuatro bytes de la tabla aparecen como código.

El descenso recursivo desde el símbolo `lookup` decodifica seis instrucciones, sigue el salto a `0x14` y reporta `addl $0x1, %eax`. No reclama ninguno de los cuatro bytes de la tabla ni ninguno de los ocho bytes de relleno antes de `plus_one`. `trap_report()` en `main.py` imprime la comparación:

```json
"linearSweep": {
  "instructions": 9,
  "atJumpTarget": {"starts": "0x13", "text": "addq\t$0x1, %rax", "startsAtTarget": false},
  "claimedDataBytes": 4,
  "claimedPaddingBytes": 8
},
"recursiveDescent": {
  "instructions": 6,
  "atJumpTarget": "addl\t$0x1, %eax",
  "claimedDataBytes": 0,
  "claimedPaddingBytes": 0
}
```

El test `test_sweep_and_objdump_share_the_same_mistake` afirma que `llvm-objdump` imprimió `addq $0x1, %rax` en `0x13`. El oráculo es un barrido lineal e hereda su punto ciego. Coinidir con el oráculo comprueba el decodificador, y el descenso comprueba qué instrucciones se ejecutan.

## Bloques básicos

Allen definió el bloque básico en "Control Flow Analysis" (1970). Es una secuencia de instrucciones que se entra solo por su primera instrucción y se sale solo por su última. Yakdan y otros lo reformulan para descompilación en la Sección II.A.2 de "No More Gotos" (NDSS 2015), con el nodo header como entrada de la función.

La construcción es un escaneo en dos pasadas sobre las instrucciones decodificadas, ordenadas por dirección. La primera pasada recolecta líderes. Un líder es la entrada, un destino de rama o salto, un destino de tabla, o la instrucción después de cualquier transferencia de control. La segunda pasada inicia un bloque nuevo en cada líder y en cada hueco de la secuencia de direcciones.

```python
for instruction in self.instructions:
    if instruction.address in leaders or current is None or current.end != instruction.address:
        current = Block(instruction.address, [])
        self.blocks[instruction.address] = current
    current.instructions.append(instruction)
```

Las aristas se derivan de la última instrucción de cada bloque. Un return no tiene sucesor. Un salto tiene uno, etiquetado `jump`. Una rama condicional tiene dos, etiquetadas `taken` y `fallthrough`. Una instrucción simple al final de un bloque cae al siguiente bloque (fallthrough), lo que ocurre cuando la siguiente instrucción es un destino de rama. Un salto indirecto tiene los destinos de su tabla, etiquetados `table`, o ninguno, y el bloque se registra en `unresolved`.

Dos hechos más salen del mismo escaneo. Un bloque que la entrada no puede alcanzar es inalcanzable, y el barrido sobre `grade` en `-O0` produce cinco de ellos. Un bloque cuya dirección de inicio cae dentro de una instrucción del listado de otro método es el caso de superposición de la trampa.

## El grafo de flujo de control de total

`total` en `-O1` son 31 bytes y 13 instrucciones:

```text
      40: 85 f6                        	testl	%esi, %esi
      42: 7e 18                        	jle	0x5c <total+0x1c>
      44: 89 f1                        	movl	%esi, %ecx
      46: 31 d2                        	xorl	%edx, %edx
      48: 31 c0                        	xorl	%eax, %eax
      4a: 66 0f 1f 44 00 00            	nopw	(%rax,%rax)
      50: 03 04 97                     	addl	(%rdi,%rdx,4), %eax
      53: 48 ff c2                     	incq	%rdx
      56: 48 39 d1                     	cmpq	%rdx, %rcx
      59: 75 f5                        	jne	0x50 <total+0x10>
      5b: c3                           	retq
      5c: 31 c0                        	xorl	%eax, %eax
      5e: c3                           	retq
```

Los líderes son `0x40` (entrada), `0x44` (después del `jle`), `0x50` (destino del `jne`), `0x5b` (después del `jne`) y `0x5c` (destino del `jle`). Cinco bloques, cinco aristas:

| De | A | Tipo | Por qué |
|---|---|---|---|
| `0x40` | `0x44` | fallthrough | `jle` no tomado, el conteo es positivo |
| `0x40` | `0x5c` | taken | el conteo es cero o negativo, return 0 |
| `0x44` | `0x50` | fallthrough | el `nopw` es alineación dentro del bloque, la ejecución pasa por él |
| `0x50` | `0x50` | taken | `jne 0x50`, el bucle |
| `0x50` | `0x5b` | fallthrough | salida del bucle, return la suma |

El `nopw` de seis bytes en `0x4a` es relleno para que la cabeza del bucle en `0x50` quede en un límite de 16 bytes. Es alcanzable, así que pertenece al bloque `0x44`. El `nop` de un byte en `0x5f`, después del último `retq`, también es relleno, y nada lo alcanza. El barrido sobre la función hace un sexto bloque para él, y `unreachable()` lo lista.

En `-O2` la misma función ocupa 140 bytes con dos bucles. El cuerpo SSE2 en `0x80` suma ocho valores por pasada con `paddd`, y el resto escalar corre en `0xc0`. El CFG tiene dos back edges, `0x80 -> 0x80` y `0xc0 -> 0xc0`, y el test suite comprueba ambos.

## Dominadores con el algoritmo iterativo

Un bloque `d` domina a un bloque `b` cuando todo camino desde la entrada hasta `b` pasa por `d`. El dominador inmediato de `b` es el dominador de `b` más cercano a `b`. La noción se remonta a Prosser (1959) a través de Allen (1970), y es la estructura que la lección 34 necesita para colocar `if` y `while` correctamente.

Cooper, Harvey y Kennedy escribieron "A Simple, Fast Dominance Algorithm" (2001). Argumentan que la formulación de data-flow, ejecutada en postorden inverso con una representación compacta, vence a Lengauer-Tarjan (1979) en grafos de menos de unos mil nodos. Su paper dice que su propósito es "not to present a new algorithm". Muestra que los algoritmos simples pueden ganar en la práctica y son buenas herramientas didácticas. Un CFG de función casi nunca tiene mil nodos.

```python
def intersect(first: int, second: int) -> int:
    while first != second:
        while number[first] > number[second]:
            first = idom[first]
        while number[second] > number[first]:
            second = idom[second]
    return first

changed = True
while changed:
    changed = False
    for start in order[1:]:
        processed = [p for p in self.predecessors(start) if p in idom]
        candidate = processed[0]
        for other in processed[1:]:
            candidate = intersect(other, candidate)
        if idom.get(start) != candidate:
            idom[start] = candidate
            changed = True
```

`number` guarda la posición en postorden inverso de cada bloque, con la entrada en 0. `intersect` sube dos dedos por el árbol de dominadores actual hasta que se encuentran. El paper escribe la comparación con números de postorden y `<`. Este código usa números de postorden inverso, así que la comparación es `>`. Todo lo demás sigue el pseudocódigo del paper.

Para `total` en `-O1` el resultado es `idom(0x44) = 0x40`, `idom(0x50) = 0x44`, `idom(0x5b) = 0x50` y `idom(0x5c) = 0x40`. La arista `0x50 -> 0x50` es una back edge porque su destino domina su origen, y una back edge marca un bucle (Allen 1970). `back_edges()` la devuelve. El test `test_dominators_on_a_hand_built_diamond_with_a_loop` ejecuta el mismo código sobre una secuencia de 16 bytes con un punto de unión, así que `intersect` ve dos predecesores.

## La tabla de saltos en grade con -O0

En `-O0` clang compila el `switch` de `grade` al idiom de tabla de saltos independiente de la posición:

```text
      5d: 83 e8 04                     	subl	$0x4, %eax
      60: 77 38                        	ja	0x9a <grade+0x6a>
      62: 48 8b 45 f0                  	movq	-0x10(%rbp), %rax
      66: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		0000000000000069:  R_X86_64_PC32	.rodata-0x4
      6d: 48 63 04 81                  	movslq	(%rcx,%rax,4), %rax
      71: 48 01 c8                     	addq	%rcx, %rax
      74: ff e0                        	jmpq	*%rax
```

Léelo como cuatro hechos. El `subl $0x4` seguido de `ja` es una comprobación de límites: los índices mayores que 4 van al caso default en `0x9a`, así que la tabla tiene cinco entradas. El `leaq` con su reubicación pone la dirección de la tabla en `%rcx`, y la sección anterior mostró que esa dirección es `.rodata+0x0`. El `movslq` carga una entrada con signo de 32 bits escalada por 4. El `addq` suma la base de la tabla, así que cada entrada es la distancia desde la tabla hasta su bloque de caso.

En el archivo objeto todos los bytes de la tabla son cero. Los destinos existen solo como reubicaciones en `.rela.rodata`:

```text
RELOCATION RECORDS FOR [.rodata]:
OFFSET           TYPE                     VALUE
0000000000000000 R_X86_64_PC32            .text+0x91
0000000000000004 R_X86_64_PC32            .text+0x8c
0000000000000008 R_X86_64_PC32            .text+0x87
000000000000000c R_X86_64_PC32            .text+0x82
0000000000000010 R_X86_64_PC32            .text+0x86
```

Aplica `S + A - P` a la entrada `k` en el offset `4k`. El valor almacenado es `.text + A - (.rodata + 4k)`, y el código le suma `.rodata + 0`, así que el destino es `.text + A - 4k`. La entrada 0 es `0x91 - 0 = 0x91`, la entrada 1 es `0x8c - 4 = 0x88` y la entrada 2 es `0x87 - 8 = 0x7f`. Las entradas 3 y 4 son `0x82 - 12 = 0x76` y `0x86 - 16 = 0x76`. Los casos 6, 7, 8, 9 y 10 de `score / 10` van a los bloques que almacenan 1, 2, 3, 4 y 4. Eso coincide con el fuente de C línea por línea, incluido el caso compartido para 9 y 10.

`recover_table()` hace esta aritmética. `jump_table_resolver()` empareja el idiom hacia atrás desde el `jmpq`. Encuentra el `addq` que creó el registro, el `movslq` que lo cargó, el `leaq` que creó la base y el `ja` que acota. El descenso luego empuja los cuatro destinos distintos y continúa. Un ejecutable ya enlazado tiene los valores finales en la tabla y ninguna reubicación. La misma función entonces lee las entradas con signo de 32 bits y suma la dirección de la tabla, y `evidence` registra qué camino produjo los destinos.

Los números de `grade` en `-O0`, desde `python3 code/main.py cfg code/fixtures/ledger-x86_64-O0.o grade`:

| Método | Instrucciones | Bloques | Aristas | Bytes | Qué está mal |
|---|---|---|---|---|---|
| barrido lineal | 34 | 9 | 7 | 118 código + 10 relleno | 5 bloques inalcanzables, ninguna arista hacia los cuatro bloques de caso, relleno decodificado como `nopw` |
| descenso recursivo | 25 | 3 | 2 | 82 código | 36 bytes de código nunca alcanzados, `jmpq *%rax` en `0x74` sin resolver |
| descenso con la tabla | 33 | 8 | 11 | 118 código | nada |

Con la tabla el árbol de dominadores queda completo. El `idom` de cada bloque de caso es `0x62`, el bloque con el salto. El `idom` de `0xa1` es la entrada `0x30`, porque el camino default desde `0x9a` alcanza `0xa1` sin pasar por `0x62`.

## Lo que el optimizador hizo a grade con -O1

Verás `grade` descrito como un switch que compila a una tabla de saltos. Los bytes dicen algo más específico. En `-O1` y `-O2` no hay ningún salto indirecto en `grade`:

```text
      2c: 83 f9 04                     	cmpl	$0x4, %ecx
      2f: 77 0c                        	ja	0x3d <grade+0x2d>
      31: 89 c8                        	movl	%ecx, %eax
      33: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		0000000000000036:  R_X86_64_PC32	.rodata+0x10
      3a: 8b 04 81                     	movl	(%rcx,%rax,4), %eax
      3d: c3                           	retq
```

El addend de la reubicación `0x10` más el 4 habitual pone la tabla en `.rodata+0x14`. La carga es un `movl` simple, y los bytes ahí son `01 00 00 00 02 00 00 00 03 00 00 00 04 00 00 00 04 00 00 00`. El compilador reemplazó los cinco bloques de caso con una tabla de los cinco valores de retorno. Hay una reubicación, una tabla y una comprobación de límites. El flujo de control son tres bloques y tres aristas con una rama condicional. `find_value_tables()` lo reporta como un `value-table` con las entradas `[1, 2, 3, 4, 4]` y `evidence: "bytes"`.

`grade_label` en `-O2` va un paso más allá. El array `labels` de cinco punteros a string se convirtió en una tabla de cinco offsets de 32 bits en `.rodata+0x0`. Cada entrada lleva una reubicación `R_X86_64_PC32` contra la sección de strings, y la función suma la dirección de la tabla a la entrada que carga. `recover_table()` lee esas cinco reubicaciones y devuelve offsets `0, 2, 4, 6, 8` dentro de `.rodata.str1.1`, que contienen `F`, `D`, `C`, `B` y `A`. La misma aritmética que recupera una tabla de saltos recupera una tabla de datos relativa, porque ambas son `S + A - P` a un offset conocido.

La lección de los dos builds es nombrar lo que muestran los bytes. Una tabla de saltos cambia el grafo de flujo de control. Una tabla de valores cambia una carga. Llamar a ambas "el switch" oculta la diferencia que la lección 34 tiene que reconstruir.

## Lo que rea y Ghidra te dan aquí

rea 6.5.0 con el provider de Ghidra 12.1.4 devuelve el texto del Listing de una función de `procedure_assembly` como una cadena. `inspect_native_instruction` devuelve los bytes, la longitud, el texto del decodificador, los tokens de operando, las referencias tipadas y el flow de una instrucción, con el return clasificado desde p-code. `xrefs` devuelve las direcciones de origen únicas ordenadas desde el `ReferenceManager.getReferencesTo` de Ghidra. `analyze_function` trae el CFG y el `body` de la función. `procedure_info` da el cuerpo como rangos inclusivos y advierte que "Gaps and shared tails must not be treated as owned bytes".

Cada uno de esos hechos es el descenso recursivo de Ghidra más sus analizadores, serializado. El perfil de análisis de rea fija versiones de contrato para `instruction_flow_evidence`, `function_references` y `jump_table_evidence`. Un resultado por tanto nombra las reglas que lo produjeron. Lo que no puede hacer es mostrar su trabajo. Cuando Ghidra no encuentra la tabla, el flow es "unknown", y los bloques de caso faltan en callers, callees y el CFG.

Ahora tienes el trabajo. Ejecuta `python3 code/main.py cfg` sobre el mismo objeto y compara los inicios de bloque, los conteos de aristas y la tabla recuperada con lo que devuelve el provider. Donde coinciden tienes dos derivaciones independientes. Donde difieren tienes una dirección específica que mirar, que es lo que la lección 35 registra como un desconocido.

Una nota sobre el decodificador como programa. Capstone 6.0.0-Alpha10 (2026-07-21) corrigió lecturas y escrituras fuera de límites bajo CVE-2026-55893 y CVE-2026-55894, y 5.0.9 (2026-05-28) backporteó correcciones de CVE. Un decodificador lee bytes que no escribió. El límite de 15 bytes, la comprobación de truncamiento en `_Cursor.byte()` y la negativa a adivinar un opcode desconocido protegen `main.py` de entradas para las que no fue hecho.

## Contrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/main.py
npx tsx code/main.ts
```

La salida es un solo informe JSON. Para cada objeto fixture da la coincidencia con el oráculo. Para cada función da los conteos de instrucciones, bloques y aristas bajo los tres métodos. También lista bloques inalcanzables, saltos indirectos sin resolver, back edges, dominadores inmediatos y cualquier tabla. Termina con la comparación de la trampa.

Forma esperada:

```json
{
  "fixtures": {
    "ledger-x86_64-O0.o": {
      "oracle": "86/86 instructions agree with llvm-objdump",
      "functions": {
        "grade": {
          "range": "0x30-0xa6",
          "paddingBytes": 10,
          "linearSweep": {"instructions": 34, "blocks": 9, "edges": 7, "unreachableBlocks": ["0x76", "0x7f", "0x88", "0x91", "0xa6"], "...": "..."},
          "recursiveDescent": {"instructions": 25, "blocks": 3, "edges": 2, "unresolvedIndirectJumps": ["0x74"], "...": "..."},
          "recursiveDescentWithTables": {"instructions": 33, "blocks": 8, "edges": 11, "...": "..."},
          "tables": [{"kind": "jump-table", "table": ".rodata+0x0", "count": 5, "entries": ["0x91", "0x88", "0x7f", "0x76", "0x76"], "evidence": "relocation", "...": "..."}]
        }
      }
    }
  },
  "sweepTrap": {"...": "..."}
}
```

Lee `code/main.py` en este orden:

1. `ElfObject` lee los encabezados de sección, los símbolos y las entradas `.rela.*`, y `symbolize()` nombra una dirección de la forma en que lo hace `llvm-objdump`.
2. `Decoder.decode()` lee prefijos y REX, y luego hace dispatch sobre el mapa de opcode de uno o dos bytes.
3. `_State.modrm()` lee ModRM, SIB y el desplazamiento, y registra el offset del campo de desplazamiento.
4. `resolve_reference()` aplica `S + A - P` a la reubicación sobre un campo de desplazamiento o inmediato.
5. `linear_sweep()` y `recursive_descent()` son los dos métodos, cada uno con su fallo registrado.
6. `recover_table()` y `jump_table_resolver()` leen una tabla a través de sus reubicaciones o de sus bytes.
7. `ControlFlowGraph` construye líderes, bloques y aristas tipadas, y `dominators()` es el algoritmo iterativo.
8. `analyze_function()` ejecuta todos los métodos sobre una función y `compare_with_oracle()` comprueba el decodificador.

Existen dos comandos más. `python3 code/main.py disasm FILE.o` imprime un listado con el destino de la reubicación después de cada instrucción que tiene una. `python3 code/main.py cfg FILE.o FUNCTION` imprime el análisis de una función.

## Úsalo

Usa los tres métodos en este orden sobre un objeto nuevo.

1. Ejecuta primero la comparación con el oráculo. Un decodificador que discrepa de `llvm-objdump` en una instrucción simple tiene un bug, y cada estructura posterior lo hereda.
2. Ejecuta el descenso recursivo desde cada símbolo de función y lee `unresolved`. Cada entrada es un salto o llamada indirecta cuyos destinos no tienes.
3. Para cada salto sin resolver, busca el idiom de la tabla y la reubicación que apunta a ella. Si el idiom no coincide, lee los bytes antes del salto y anota lo que ves. Esa nota es el primer desconocido de la lección 35.
4. Compara el barrido y el descenso byte por byte. Los bytes que solo reclama el barrido son relleno o datos. Los bytes que ninguno reclama son inalcanzables o pertenecen a una función que no has encontrado.
5. Construye el CFG desde el descenso con las tablas recuperadas y lee las back edges. Cada una es un bucle que la lección 34 convertirá en `while` o `for`.

Guarda los archivos de texto del oráculo con los objetos. Cuando pases a una nueva versión del compilador, recaptúralos, porque un listado cambiado es un fixture cambiado.

## Laboratorio interactivo

### Lab A: decodifica en papel y luego comprueba

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow/code
python3 -q
```

Ejecuta:

```python
from main import *
decode(bytes.fromhex("48 8d 0d 00 00 00 00"), 0).text
decode(bytes.fromhex("8d 44 08 fa"), 0).text
decode(bytes.fromhex("66 66 66 66 66 2e 0f 1f 84 00 00 00 00 00"), 0).length
```

Escribe lo que esperas antes de cada llamada. Luego quita el `48` de la primera y mira cómo cambia el tamaño del operando. Después prueba `decode(bytes.fromhex("0f 0a"), 0)` y lee el `DecodeError`.

### Lab B: la reubicación en un lea

```python
elf = load_fixture("ledger-x86_64-O0.o")
code = elf.section(".text").data
lea = decode(code, 0x66)
lea.displacement_offset
resolve_reference(elf, lea)
```

La referencia dice `.rodata+0x0`. Cambia la dirección a `0x116` en `grade_label` y lee la referencia en `.data`. Luego decodifica el `callq` en `0x10e` y resuélvelo. El campo inmediato lleva `R_X86_64_PLT32 grade-0x4`, y el destino resuelto es `0x30`, que es `grade`.

### Lab C: mira cómo los dos métodos discrepan

```python
trap = load_fixture("sweep-trap.o")
text = trap.section(".text").data
[i.text for i in linear_sweep(text, 0, 0x20).instructions]
[i.text for i in recursive_descent(text, [0], 0x20).sorted_instructions()]
```

Cuenta las instrucciones en cada lista y encuentra la que empieza en `0x13`. Luego cambia el último byte de la tabla en `sweep-trap.s` de `0x48` a `0xe8`, recompila y ejecuta ambos de nuevo. El barrido ahora se traga el `addl` y el `retq` en un `callq` con un destino fuera de la sección. La función parece no tener return.

### Lab D: dominadores a mano

```python
analysis = analyze_function(load_fixture("ledger-x86_64-O1.o"), "total")
analysis.cfg.edges
analysis.cfg.reverse_postorder()
analysis.cfg.dominators()
analysis.cfg.back_edges()
```

Dibuja los cinco bloques en papel y calcula los dominadores antes de mirar el resultado. Luego ejecuta las mismas cuatro líneas en `grade` en `-O0` y explica por qué `idom(0xa1)` es `0x30` y no `0x62`.

## Laboratorio de práctica

Agrega un sitio de llamada indirecta a los fixtures y extiende el análisis.

Requisitos:

- Escribe una función en C que llame a través de un puntero a función elegido de un array pequeño. Compílala a `-O0` y `-O1` y commitea los objetos con su texto `llvm-objdump`.
- Haz que el decodificador coincida con el oráculo en ambos objetos. Agrega opcodes solo cuando una instrucción del fixture los necesite.
- Extiende `recursive_descent()` para que una llamada indirecta registre el sitio de llamada en `calls` con `None` como destino y continúe después de él.
- Escribe un resolver que lea el array de punteros a función a través de sus reubicaciones y reporte los callees posibles.
- Agrega el conjunto de callees al informe de función como `indirectCalls` con el tipo de evidencia para cada destino.
- Escribe un test que falle cuando el resolver devuelva un destino que no sea un símbolo de función.

Éxito significa que `python3 code/main.py cfg` nombre cada callee posible con la reubicación que lo prueba, y que la comparación con el oráculo siga pasando en todos los objetos.

## Laboratorio calificado

Cinco preguntas sobre los fixtures de esta lección. Encuentra cada respuesta con el código que construiste y luego escríbela en `code/lab_answers.json`. Escribe los números como números o como cadenas hexadecimales como `"0x40"`, y las listas como listas JSON.

1. `t1`: instrucciones que el descenso recursivo decodifica en grade con -O1.
2. `t2`: bloques básicos en total con -O1.
3. `t3`: dirección de la cabeza del bucle en total con -O1, en hex.
4. `t4`: en sweep-trap.o, la dirección donde empieza la instrucción del barrido lineal que cubre 0x14, en hex.
5. `t5`: entradas en la tabla de saltos de grade con -O0.

Comprueba tus respuestas:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/lab.py
npx tsx code/lab.ts
```

El checker calcula cada valor esperado desde `code/main.py` sobre los fixtures commiteados. Imprime `PASS`, `FAIL` o `TODO` por cada tarea y una puntuación, y sale con 0 solo cuando pasan las cinco. `python3 code/lab.py my-answers.json` comprueba otro archivo. `code/tests/test_lab.py` prueba que el checker acepta las respuestas correctas y rechaza una incorrecta.

### Míralo funcionar

La máquina [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler?program=trap&sweep=linear) ejecuta esta lección como su decode bed y su block board. Este link abre `sweep-trap.o` con barrido lineal: el decode bed muestra los cuatro bytes de datos decodificados como código, y un pin marca el destino del salto en `0x14` dentro del `addq` en `0x13`. Cambia el decodificador a descenso recursivo para ver cómo el salto se salta los datos.

## Artefacto de la lección

Esta lección incluye `outputs/skill-disassembly-and-control-flow.md`. Úsalo para convertir un objeto y un nombre de función en un listado verificado, bloques, aristas tipadas, dominadores y toda transferencia sin resolver. Requiere una comparación con el oráculo, ambos métodos de desensamblado, contabilidad de bytes, evidencia de reubicación para cada tabla recuperada y una declaración de lo que quedó desconocido.

## Verifícalo

Ejecuta la demo y el suite determinista:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/main.py
npx tsx code/main.ts
python3 code/tests/test_main.py
```

La verificación debería probar:

- el decodificador coincide con `llvm-objdump -d` en las 237 instrucciones de los cuatro objetos fixture
- REX.W selecciona operandos de 64 bits y REX.R y REX.B extienden los campos de registro
- ModRM y SIB generan el operando de memoria AT&T, incluyendo escala, index y desplazamiento con signo
- un desplazamiento relativo a RIP se registra con el offset de su campo dentro de la instrucción
- prefijos heredados repetidos y un segment override se decodifican igual que el oráculo
- un prefijo obligatorio `66` selecciona el opcode SSE y deja los registros en 32 bits
- los inmediatos de 8 bits se extienden con signo para aritmética y sin signo para conteos de shift
- una instrucción de más de 15 bytes, una instrucción truncada y un opcode desconocido lanzan `DecodeError`
- `R_X86_64_PC32` sobre un `lea` resuelve a la tabla y `R_X86_64_PLT32` sobre un `call` resuelve al callee
- el barrido decodifica la tabla de la trampa como código y no tiene instrucción en el destino del salto
- el descenso nunca reclama la tabla ni el relleno y lee `addl $0x1, %eax` en el destino
- `llvm-objdump` comete el mismo error que el barrido en la trampa
- una entrada dentro de una instrucción se registra como un conflicto
- un salto indirecto sin resolver detiene el descenso y queda listado
- `total` en `-O1` tiene cinco bloques, cinco aristas tipadas, una back edge y los dominadores inmediatos esperados
- un diamante hecho a mano con un bucle da los dominadores que define el algoritmo
- `total` en `-O2` tiene dos bucles
- `grade` en `-O0` produce una tabla de saltos de cinco entradas desde `.rela.rodata` con destinos `0x91, 0x88, 0x7f, 0x76, 0x76`
- sin la tabla, `grade` en `-O0` tiene tres bloques y un salto sin resolver
- `grade` en `-O1` y `-O2` es una tabla de valores `[1, 2, 3, 4, 4]` sin salto indirecto
- `grade_label` en `-O2` lee una tabla relativa de strings a través de cinco reubicaciones
- la figura interactiva inserta los mismos datos que produce el análisis

## Modos de fallo en producción

| Fallo | Qué reporta la herramienta débil | Qué debe probar el análisis |
|---|---|---|
| Datos dentro de `.text` | Un listado plausible con todos los bytes decodificados | El descenso no reclama ningún byte de datos y el destino del salto inicia una instrucción |
| Relleno después del último return | Una instrucción `nopw` al final de la función | Los bytes son inalcanzables desde la entrada |
| Salto indirecto a través de una tabla | "jmp rax" y cuatro bloques muertos | Dirección de la tabla desde la reubicación `lea`, conteo de entradas desde la comprobación de límites, destinos desde `.rela.rodata` |
| Switch convertido en una tabla de valores | "una tabla de saltos con una reubicación" | Una carga `movl` desde `.rodata+0x14`, tres bloques, ninguna transferencia indirecta |
| Llamada con desplazamiento cero | `callq 0x113`, la siguiente instrucción | `R_X86_64_PLT32 grade-0x4` resuelve a `0x30` |
| El decodificador adivina un opcode desconocido | Un mnemónico que parece correcto | `DecodeError` con la dirección, y el barrido registra el byte |
| Instrucción más larga de 15 bytes | Una "instrucción" muy larga | El cursor lanza antes de leer el byte 16 |
| Rama a mitad de una instrucción | Dos listados superpuestos | Un registro de conflicto con ambas direcciones |
| Bucle reportado como código lineal | Ningún `while` en el pseudocódigo | Una back edge cuyo destino domina su origen |
| Oráculo capturado de un compilador diferente | Los tests pasan sobre texto desactualizado | El README del fixture nombra el compilador y el comando exactos |

## Regla operativa

Decodifica contra un oráculo, recorre el flujo de control desde entradas conocidas y da cuenta de cada byte como reclamado, relleno, datos o inalcanzable. Recupera cada destino indirecto desde una reubicación o una tabla que puedas señalar. Registra el resto como desconocido, con la dirección.

## Lectura adicional

- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2, Chapter 2: Instruction Format](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [AMD64 Architecture Programmer's Manual Volume 3, Chapter 1: Instruction Encoding](https://docs.amd.com/v/u/en-US/24594_3.38_APM_Vol3_PUB)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, Table 4.9: Relocation Types](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Schwarz, Debray, Andrews, "Disassembly of Executable Code Revisited" (WCRE 2002)](https://www2.cs.arizona.edu/~debray/Publications/disasm.pdf)
- [Andriesse et al., "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse)
- [Allen, "Control Flow Analysis" (1970)](https://doi.org/10.1145/800028.808479)
- [Cooper, Harvey, Kennedy, "A Simple, Fast Dominance Algorithm" (2001)](https://www.cs.tufts.edu/~nr/cs257/archive/keith-cooper/dom14.pdf)
- [Lengauer, Tarjan, "A fast algorithm for finding dominators in a flowgraph" (1979)](https://doi.org/10.1145/357062.357071)
- [Capstone 6.0.0-Alpha10 release notes](https://github.com/capstone-engine/capstone/releases/tag/6.0.0-Alpha10)
- El código fuente de rea 6.5.0 en el tag `3b79af2` que describe esta lección: `README.md`, `docs/ghidra-provider.md`, `docs/ghidra-dos.md`, `docs/reverse-engineering-tools.md`, `bridge/ghidra/ReaGhidraBridge.java`, `src/contracts/officialToolContracts.ts`, `src/ghidra/GhidraAnalysisProfile.ts`.