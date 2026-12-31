# Análisis dinámico de tu propio programa: depuradores, trazas y confirmación de afirmaciones estáticas

> Un breakpoint alcanzado es una observación sobre una sola ejecución de un solo build. Esta lección construye el harness que convierte esas observaciones en veredictos confirmados, refutados y no observados sobre las afirmaciones que hicieron las lecciones estáticas.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript, C, ensamblador arm64, lenguaje de comandos de lldb
**Prerrequisitos:** Fase 13 · 33 (desensamblado y flujo de control), Fase 13 · 35 (evidencia, confianza e incógnitas)
**Tiempo:** ~130 minutos

## Objetivos de aprendizaje

- Explicar qué necesita un depurador del sistema operativo en Linux (`ptrace`) y en macOS (Mach task ports y exception ports), y por qué un shell dentro de una sandbox no puede lanzar al programa depurado.
- Colocar breakpoints de software por nombre y por dirección del listado, colocar un watchpoint de hardware, y leer los límites que el procesador impone a ambos.
- Controlar lldb en modo batch desde Python con un stop hook que registre registros, memoria y variables de frame en cada parada, y volver a analizar la transcripción como una línea de tiempo.
- Verificar afirmaciones estáticas de las lecciones 32, 33, 34 y 41 contra esa línea de tiempo: registros de argumentos, offsets de campos de structs, qué arco tomó una rama condicional y qué llamadas ocurrieron.
- Ejecutar el mismo plan contra un build `-O2`, leer breakpoints que resuelven y nunca se alcanzan, y decir qué prueba eso y qué no.
- Guardar y cargar un archivo core, y nombrar qué deja fuera un core de estilo de pila.
- Mapear los conjuntos de comandos de gdb y lldb, y situar `strace`, `ltrace`, `bpftrace`, `dtrace` y `rr` en el sistema operativo correcto con sus versiones y licencias.
- Enunciar los hechos de code signing de macOS que permiten a lldb depurar un binario que compilaste tú mismo, y las dos condiciones en las que se niega.

## El problema

La lección 41 leyó `struct account` de DWARF y dijo que `balance` está en el offset 4. La lección 33 construyó el grafo de flujo de control de `classify` y dijo que la primera rama va al bloque `return -1` cuando el balance es negativo. La lección 32 dijo que los dos primeros argumentos llegan en `x0` y `x1`. Cada una de esas frases se derivó de bytes. Ninguna se observó.

Un agente luego lee el mismo programa y reporta "main llama a `bump`, `classify` y `sum_balances`". La tabla de símbolos lista las tres, así que la frase parece segura. Compilas el programa en `-O2`, colocas un breakpoint en cada función y lo ejecutas. El proceso imprime sus cuatro líneas y sale. Todos los breakpoints reportan `hit count = 0`.

El agente no se equivocó sobre el código fuente. Se equivocó sobre el build del que se le preguntó. El compilador hizo inlining de las tres llamadas y plegó `sum_balances(rows, 3)` en la constante 315. La única manera de saberlo para este binario en esta máquina es ejecutarlo bajo un depurador y mirar.

Esta lección construye un harness que hace esa mirada. Compila `account.c`, lee el listado, planea una sesión de lldb, la ejecuta y califica cada afirmación estática contra lo que muestran las paradas. La calificación tiene tres resultados. `confirmed` significa que una parada mostró que la afirmación es verdadera para esta ejecución. `refuted` significa que una parada mostró que es falsa. `not-observed` significa que ninguna parada pudo probarla, y el registro dice por qué. La lección 35 luego almacena cada veredicto como un registro `observed` con autoridad `controlled-replay`.

```figure
re-42-run-timeline
```

## Un depurador es tres servicios del sistema y una tabla

Un depurador hace cuatro cosas a un proceso cuyo código no le pertenece. Detiene el proceso, lee y escribe sus registros, lee y escribe su memoria, y recibe el aviso cuando el proceso se detiene de nuevo. El kernel provee cada una de estas como un servicio, y los servicios difieren por sistema operativo.

En Linux el servicio es `ptrace(2)`. La página del manual dice que "provee un medio por el cual un proceso (el tracer) puede observar y controlar la ejecución de otro proceso". `PTRACE_TRACEME` permite a un hijo anunciar que su padre lo trazará, `PTRACE_ATTACH` toma un proceso no relacionado, `PTRACE_PEEKDATA` lee "una palabra en la dirección addr en la memoria del tracee", `PTRACE_GETREGS` lee los registros, y `PTRACE_SINGLESTEP` ejecuta una instrucción. El módulo Yama limita el attach: `/proc/sys/kernel/yama/ptrace_scope` en su valor por defecto de 1 significa "el proceso objetivo debe ser descendiente del llamador", 2 significa que solo un administrador puede hacer attach, y 3 significa que nadie puede.

En macOS, `ptrace` es una interfaz más pequeña. El manual de Apple lista `PT_TRACE_ME`, `PT_ATTACHEXC`, `PT_STEP`, `PT_CONTINUE` y `PT_KILL`, y dice que con `PT_ATTACHEXC` "las señales del hijo van al padre como excepciones Mach". La memoria y los registros no pasan por `ptrace` en absoluto. El `debugserver` de lldb llama a `task_for_pid()` para obtener un Mach task port del proceso, y luego a `task_set_exception_ports()` para que los breakpoints lleguen como mensajes de excepción. El daemon del sistema `taskgated` decide quién puede llamar a `task_for_pid`.

Puedes ver el costo de ese diseño en una transcripción que guarda esta lección. El shell de la sesión corre bajo una sandbox Seatbelt. El mismo plan que produce once paradas fuera de la sandbox produce esto dentro:

```text
(lldb) run
error: process exited with status -1 (attach failed ((os/kern) invalid address))
```

El proceso se creó y luego no pudo ser adoptado. El error es sobre los derechos del depurador, y no dice nada sobre el programa. El harness lo registra como un fallo de lanzamiento, con cero paradas y sin veredictos.

La tabla es la tabla de breakpoints. El depurador recuerda qué byte de instrucción reemplazó en qué dirección, para poder devolver el original cuando continúas, y cuenta los aciertos por ubicación. `breakpoint list` imprime esa tabla, y el harness la lee al final de cada ejecución.

## Breakpoints: un byte o una palabra reemplazada

Un breakpoint de software es una instrucción en la que el procesador atrapa, escrita sobre los primeros bytes de la instrucción en la que quieres detenerte. En x86-64 es `INT3`, opcode `CC`, de un byte, que el manual de Intel describe como "intencionada para llamar al manejador de excepción de depuración". En arm64 es `BRK #imm16`, una instrucción de cuatro bytes cuya excepción "registra la excepción en ESR_ELx, usando el valor EC 0x3C". El manual de Arm añade que la dirección de retorno preferida es la instrucción `BRK` misma, y por eso una parada reporta la dirección de la instrucción reemplazada y no la que viene después.

lldb coloca breakpoints por nombre, por archivo y línea, o por dirección. Por nombre se salta el prólogo:

```text
(lldb) breakpoint set -n bump
Breakpoint 1: where = account-O0`bump + 12 at account.c:13:19, address = 0x00000001000004bc
```

`bump + 12` es la cuarta instrucción. Las tres anteriores son `sub sp, sp, #0x10`, `str x0, [sp, #0x8]` y `str w1, [sp, #0x4]`, la preparación del frame que la tabla de líneas de DWARF atribuye a la línea inicial de la función. En la parada, `x0` y `x1` todavía contienen los argumentos, porque el prólogo solo los copió.

Por dirección, lldb necesita saber a qué módulo pertenece la dirección. Un `breakpoint set -a 0x100000504` suelto antes de que exista el proceso es una dirección de carga sin ninguna sección detrás, y en una primera prueba se quedó `unresolved` durante toda la ejecución con `hit count = 0`. La forma que usa el harness nombra el módulo:

```text
(lldb) breakpoint set -a 0x100000504 -s account-O0
Breakpoint 4: address = 0x0000000100000504
```

Con `-s` el número es una dirección de archivo dentro de `account-O0`, lldb suma el desplazamiento de carga, y después de la ejecución la ubicación se lee `resolved, hit count = 2`. El listado de la lección 33 da direcciones de archivo, así que esta es la forma que conecta un listado estático con una parada dinámica.

### Descodifica la rama a mano

La primera rama condicional en `classify`, en `-O0`, es la palabra `36f800a8` en `0x1000004f0`, que `llvm-objdump` imprime como `tbz w8, #0x1f, 0x100000504`. Descodifícala desde la codificación Arm A64 de `TBZ`.

1. El bit 31 es `b5`, el bit alto del número de bit. Es 0.
2. Los bits 30 a 25 son `011011`, el grupo test-and-branch. El bit 24 es 0, lo que selecciona `TBZ` y no `TBNZ`.
3. Los bits 23 a 19 son `b40`, los cinco bits bajos del número de bit: `11111` = 31. Con `b5` = 0 el bit probado es 31, el bit de signo de un valor de 32 bits.
4. Los bits 18 a 5 son `imm14`: `00000000000101` = 5. El desplazamiento de la rama es `imm14 * 4` = 20 = `0x14`, así que el destino es `0x1000004f0 + 0x14 = 0x100000504`.
5. Los bits 4 a 0 son `Rt`: `01000` = 8, así que el registro es `w8`.

`w8` se cargó una instrucción antes con `ldr w8, [x8, #0x4]`, que es `a->balance` en el offset 4. `TBZ` ramifica cuando el bit es cero. La rama se toma cuando el bit de signo está a cero, lo que es `balance >= 0`. El fuente escribió `if (a->balance < 0) return -1;`, así que el compilador invirtió la condición: el arco tomado salta el bloque `return -1`, y la caída (fall-through) en `0x1000004f4` entra en él. La afirmación estática que lleva el harness es por tanto una afirmación sobre un arco con un predicado: se toma cuando `a->balance >= 0`, y en caso contrario cae. El lift de la segunda rama funciona igual. `subs w8, w8, #0xc8` calcula `balance - 200` y `b.le 0x100000524` se toma cuando eso es como máximo cero, lo que es `balance <= 200`.

## Los watchpoints son de hardware y son pocos

Un watchpoint detiene el proceso cuando se accede a la memoria en una dirección. No puede ser una instrucción reemplazada, porque cualquier instrucción en cualquier lugar podría hacer el acceso. Por eso los procesadores llevan un conjunto pequeño de comparadores de dirección. En x86-64 son los registros de depuración: `DR0` a `DR3` contienen "las direcciones de hasta 4 breakpoints", y `DR7` habilita cada uno y define su condición (ejecución, escritura o lectura-escritura) y su longitud (1, 2, 4 u 8 bytes). En arm64 los pares son `DBGWVR<n>_EL1`, que "contiene la dirección virtual de datos usada para la comparación del watchpoint", y `DBGWCR<n>_EL1` para los controles, y el manual de Arm dice "una implementación puede incluir entre 2 y 64 watchpoints".

lldb reporta el número que le dieron:

```text
(lldb) watchpoint set variable a->balance
Watchpoint created: Watchpoint 1: addr = 0x16fdfe00c size = 4 state = enabled type = m
(lldb) watchpoint list
Number of supported hardware watchpoints: 4
```

Cuatro en esta máquina. La dirección observada `0x16fdfe00c` es `x0 + 4`: el puntero al struct en la parada `bump` más el offset de DWARF de `balance`. `size = 4` es el `int`. `type = m` significa modificar. Cuando se agotan los slots, lldb rechaza el siguiente watchpoint, y como una región que no está alineada o que no es una potencia de dos puede ocupar dos slots, el número de watchpoints que puedes colocar puede ser menor que cuatro.

Los watchpoints de datos reportan después del acceso. El manual de Intel dice "una instrucción que escribe memoria sobrescribe los datos originales antes de que se genere la excepción de depuración provocada por un breakpoint de datos", y lldb guarda el valor viejo en su propia caché para imprimir ambos:

```text
Watchpoint 1 hit:
old value: 250
new value: 255
* thread #1, queue = 'com.apple.main-thread', stop reason = watchpoint 1
    frame #0: 0x00000001000004d0 account-O0`bump(a=0x000000016fdfe008, by=5) at account.c:14:12
```

La parada está en `0x1000004d0`, la instrucción después de `str w8, [x9, #0x4]` en `0x1000004cc`. Conviene conocer una rareza antes de analizar la salida. Justo después de `watchpoint set`, lldb imprime `Watchpoint 1 hit:` con un valor viejo vacío y `new value: 250`. Esa es la lectura inicial, y el harness ignora un acierto sin valor viejo.

## Step, stop hooks y modo batch

La gramática de comandos de lldb es `<noun> <verb> [-options] [arguments]`. Los verbos de step son `thread step-in` (`s`), `thread step-over` (`n`), `thread step-inst` (`si`), `thread step-inst-over` (`ni`) y `thread step-out` (`finish`). `thread until 12` ejecuta hasta una línea. `thread return <expr>` retorna antes con un valor. El harness no hace step. Se detiene en direcciones planeadas y deja que un stop hook haga la lectura:

```text
target stop-hook add -o "register read x0 x1 pc" -o "memory read -s4 -fx -c24 $x0" -o "frame variable -P 1"
```

`-o` puede repetirse, y los comandos se ejecutan en orden en cada parada. `register read` nombra los dos registros de argumentos y el contador de programa. `memory read -s4 -fx -c24 $x0` imprime 24 palabras de cuatro bytes en hexadecimal desde la dirección en `x0`, que son 96 bytes, tres filas de `struct account`. `frame variable -P 1` imprime los argumentos y las variables locales y expande los punteros un nivel, así que `a` muestra sus cinco campos.

El modo batch es `lldb -b`. El manual dice que `--batch` ejecuta los comandos de `-s`, `-S`, `-o` y `-O` y luego termina, y que si un comando se detuvo "debido a una señal o un crash, el depurador volverá al prompt interactivo". El harness escribe el plan en un archivo y lo pasa con `-s`. Un ajuste importa: `settings set interpreter.stop-command-source-on-error false`. Sin él, el primer `continue` después de que el proceso ha salido termina todo el archivo, y `breakpoint list` nunca se ejecuta. Con él, lldb imprime `error: Process must be launched.` y sigue.

Dos hechos sobre la forma de la salida deciden cómo funciona el parser. Primero, la salida del hook se imprime a medida que el hook corre, y el bloque `Process N stopped` con su línea `frame #0` se imprime después. El parser por tanto recolecta las líneas de registros, memoria y variables en un chunk pendiente y engancha el chunk a la siguiente línea `frame #0` que ve. Un chunk cuyo contador de programa está en `dyld` en `_dyld_start` es la parada de entrada antes de que el programa corra, y ningún `frame #0` la reclama. Segundo, un breakpoint con `--auto-continue` no reporta su parada en absoluto, y para él no corre ningún stop hook. Una primera versión de este harness usaba auto-continue y no registraba nada. El plan usa breakpoints simples y un presupuesto fijo de `continue` comandos en su lugar.

## El plan viene del listado

`Plan.commands()` construye el archivo de comandos a partir del texto `llvm-objdump -d` del binario que va a ejecutar. Para `account-O0`:

```text
breakpoint set -n bump
breakpoint set -n classify
breakpoint set -n sum_balances
breakpoint set -a 0x100000504 -s account-O0
breakpoint set -a 0x1000004f4 -s account-O0
breakpoint set -a 0x100000524 -s account-O0
breakpoint set -a 0x100000514 -s account-O0
target stop-hook add -o "register read x0 x1 pc" -o "memory read -s4 -fx -c24 $x0" -o "frame variable -P 1"
run
watchpoint set variable a->balance
watchpoint list
continue
...
breakpoint list
watchpoint list -v
```

Los tres breakpoints por nombre son las entradas de función. Los cuatro breakpoints por dirección son el destino y la caída de cada rama condicional que `Listing.conditional_branches()` encuentra en `classify`: `tbz` en `0x1000004f0` y `b.le` en `0x100000510`. El watchpoint se coloca en la primera parada, que el plan espera que sea `bump`. Luego siguen dieciséis comandos `continue`, más de los que necesita cualquier ejecución, y los sobrantes fallan sin consecuencias después de la salida. El presupuesto no es conocimiento sobre el programa. Es un techo.

Las afirmaciones se construyen con las mismas entradas mediante `claims_for()`:

| Id | Tipo | Afirmación | Fuente |
|---|---|---|---|
| `arg-registers` | argument-register | en cada entrada los primeros argumentos llegan en `x0` y `x1` | la lección 32 y AAPCS64 |
| `field-offsets` | field-offset | `struct account` ocupa 32 bytes con `kind` en 0, `balance` en 4, `code` en 8, `rate` en 16, `label` en 24 | la lección 41 y el volcado de DWARF |
| `branch-1` | branch-taken | `tbz` en `0x1000004f0` va a `0x100000504` cuando `a->balance >= 0`, y si no a `0x1000004f4` | los arcos de la lección 33 y el lift de la lección 34 |
| `branch-2` | branch-taken | `b.le` en `0x100000510` va a `0x100000524` cuando `a->balance <= 200`, y si no a `0x100000514` | los arcos de la lección 33 y el lift de la lección 34 |
| `calls` | call-edge | `main` llama a `bump` una vez, a `classify` tres veces y a `sum_balances` una vez | el texto fuente y `nm` |
| `store-once` | store | `bump` escribe `a->balance` una vez y el nuevo valor es el valor viejo más `by` | el pseudocódigo de la lección 34 |
| `stride` | struct-stride | `list[i].balance` está en `list + 32*i + 4` | la lección 41 y la regla de agregados de la psABI |
| `output` | behaviour | el programa imprime `class 0 1 -1` y `sum 315` | la aritmética del fuente |

Los offsets de los campos vienen de `struct_layout()`, que lee `DW_TAG_structure_type` con `DW_AT_byte_size (0x20)` y las cinco entradas `DW_TAG_member` con sus `DW_AT_data_member_location` del volcado del dSYM. El plan nunca escribe el número 4 a mano. Lo lee.

## La ejecución en -O0: once paradas

La primera parada es el breakpoint `bump`. El hook imprimió esto antes del bloque de parada:

```text
      x0 = 0x000000016fdfe008
      x1 = 0x0000000000000005
      pc = 0x00000001000004bc  account-O0`bump + 12 at account.c:13:19
0x16fdfe008: 0x00000073 0x000000fa 0x00000009 0x00000000
0x16fdfe018: 0x00000000 0x3ff40000 0x00000719 0x00000001
0x16fdfe028: 0x0000006c 0xffffffd8 0x00000003 0x00000000
0x16fdfe038: 0x00000000 0x40000000 0x00000721 0x00000001
(account *) a = 0x000000016fdfe008 {
  kind = 's'
  balance = 250
  code = 9
  rate = 1.25
  label = 0x0000000100000719 "savings"
}
(int) by = 5
```

Lee las ocho palabras de la primera fila contra los offsets de DWARF. La palabra 0 en el offset 0 es `0x73`, que es `'s'`, el byte `kind`, seguido de tres bytes de relleno. La palabra 1 en el offset 4 es `0xfa` = 250, `balance`. La palabra 2 en el offset 8 es `0x9`, `code`, un `short` en la mitad baja con dos bytes de relleno encima. La palabra 3 en el offset 12 es relleno antes del `double` alineado a 8 bytes. Las palabras 4 y 5 en el offset 16 son `0x3ff4000000000000`, que es la codificación IEEE-754 de 1.25. Las palabras 6 y 7 en el offset 24 son `0x100000719`, el puntero `label` a `__TEXT`. Las siguientes ocho palabras empiezan con `0x6c` = `'l'` y `0xffffffd8` = -40: la tercera fila, `loan`, 32 bytes más adelante. Todos los números concuerdan con `frame variable`, así que `_check_layout()` registra `field-offsets` como `confirmed` en esta parada, y lo hace de nuevo en cada una de las once paradas donde `x0` contiene un puntero al struct.

`x0` es igual a `a` y `x1` es igual a `by`, así que `arg-registers` queda confirmado en esta entrada. El harness compara solo los argumentos declarados. En las paradas `classify`, `x1` todavía lee `0x5`, un residuo de `bump`, y `classify` tiene un argumento, así que no se compara nada contra él. Un registro en el que no vive ningún argumento es ruido, y la afirmación de la lección 32 no dice nada sobre él.

La segunda parada es el watchpoint, valor viejo 250, valor nuevo 255, `by` = 5. Un acierto en toda la ejecución, así que `store-once` queda confirmado. Luego vienen tres activaciones de `classify`, cada una con su parada de entrada y una o dos paradas de arco:

| Parada | Dirección | Razón de la parada | Qué prueba |
|---|---|---|---|
| 2 | `0x1000004e8` | breakpoint 2.1 | entrada, `a->balance` = 100, `x0` = `a` |
| 3 | `0x100000504` | breakpoint 4.1 | `tbz` tomado, 100 >= 0, `branch-1` confirmado |
| 4 | `0x100000524` | breakpoint 6.1 | `b.le` tomado, 100 <= 200, `branch-2` confirmado |
| 5 | `0x1000004e8` | breakpoint 2.1 | entrada, `a->balance` = 255 |
| 6 | `0x100000504` | breakpoint 4.1 | `tbz` tomado, 255 >= 0 |
| 7 | `0x100000514` | breakpoint 7.1 | `b.le` cayó, 255 > 200 |
| 8 | `0x1000004e8` | breakpoint 2.1 | entrada, `a->balance` = -40 |
| 9 | `0x1000004f4` | breakpoint 5.1 | `tbz` cayó, -40 < 0 |
| 10 | `0x100000544` | breakpoint 3.1 | `sum_balances` entrada, `x1` = 3 |

`_check_branches()` agrupa las paradas en activaciones, lee el balance en la entrada y, para cada parada de arco, calcula el sucesor que predice el predicado levantado. Cinco paradas de arco, cinco coincidencias: `branch-1` confirmado tres veces y `branch-2` dos veces. La parada 5 muestra el balance como 255, que es el valor que el watchpoint vio escrito. La ejecución es de un solo programa y la evidencia conecta.

En la parada 10 el hook leyó 24 palabras desde `list`. `_check_stride()` toma la palabra 1, la palabra 9 y la palabra 17, que son los offsets 4, 36 y 68: 100, 255 y -40. Compara cada una con el balance que `classify` vio en la misma dirección, las suma hasta 315 y compara la suma con la línea `sum 315` que el programa imprimió. Luego el proceso sale con estado 0 y `breakpoint list` muestra conteos de aciertos de 1, 3, 1 para los nombres y 2, 1, 1, 1 para los cuatro arcos. Las ocho afirmaciones terminan `confirmed`, con 25 registros detrás, 23 atados a una parada y dos a la ejecución terminada.

## La ejecución en -O2: cero paradas

El mismo código fuente en `-O2` es un programa distinto. El `llvm-objdump -d` de `main` tiene cuatro instrucciones `bl`, todas a `printf`. En lugar de las llamadas tiene `mov w8, #-0x1`, `mov w8, #0x1`, un cero a través de `xzr` y `mov w8, #0x13b`, que es 315. El compilador calculó cada resultado en tiempo de compilación. `nm` todavía lista `_bump`, `_classify` y `_sum_balances`, porque son funciones externas y las copias fuera de línea deben existir para que otros objetos las llamen. El dSYM tiene entradas `DW_TAG_subprogram` para las cuatro funciones y cero entradas `DW_TAG_inlined_subroutine`, así que ni siquiera la información de depuración registra el inlining.

El plan para este build tiene tres breakpoints por nombre y ningún breakpoint de arco. `classify` en `-O2` son seis instrucciones, `ldr`, `cmp`, `cset`, `cmp`, `csinv`, `ret`, sin ninguna rama condicional dentro. Las afirmaciones sobre arcos del listado `-O0` no tienen dirección en este binario, y el harness no las traslada. Una afirmación sobre un arco pertenece al build cuyo listado tiene ese arco.

La ejecución:

```text
(lldb) breakpoint set -n bump
Breakpoint 1: where = account-O2`bump at account.c:13:16, address = 0x0000000100000460
(lldb) run
sizeof 32 align 8
offsets 0 4 8 16 24
class 0 1 -1
sum 315
Process 48444 exited with status = 0 (0x00000000)
(lldb) watchpoint set variable a->balance
error: Command requires a process which is currently stopped.
(lldb) breakpoint list
1: name = 'bump', locations = 1, resolved = 1, hit count = 0
```

Cada breakpoint resolvió. La dirección existe, el símbolo existe, y lldb escribió ahí un `BRK`. El conteo de aciertos es cero porque ninguna búsqueda de instrucción llegó nunca a la dirección. Los veredictos:

| Afirmación | Veredicto | Registro |
|---|---|---|
| `calls` | refutado | después de una ejecución completa con estado de salida 0, paradas de entrada bump 0, classify 0, sum_balances 0 |
| `output` | confirmado | las cuatro líneas y el estado de salida 0 |
| `arg-registers` | no observado | ninguna parada la probó, conteos de aciertos todos en 0 |
| `field-offsets` | no observado | ninguna parada la probó |
| `store-once` | no observado | ninguna parada en bump, así que el watchpoint nunca se colocó |
| `stride` | no observado | ninguna parada en sum_balances |

Sé exacto sobre lo que dice la refutación. La afirmación era que `main` llama a las tres funciones en este programa. Para este build y esta ejecución no lo hace, y el harness verificó que la ejecución se completó, porque un conteo de aciertos de cero antes de la salida solo significaría que la ejecución aún no había llegado a la llamada. La afirmación no decía que las funciones sean código muerto, y la ejecución tampoco lo dice: están exportadas y otro objeto podría llamarlas. Las otras cuatro afirmaciones no están ni confirmadas ni refutadas. El struct todavía tiene `balance` en el offset 4 en este build, y el DWARF `-O2` lo dice, pero ninguna parada en esta ejecución leyó memoria para mostrarlo. `not-observed` mantiene esa distinción, y la lección 35 deja la incógnita abierta hasta que una ejecución sí la observe.

## Volcados de core

Un archivo core es la memoria y los registros del proceso escritos al disco, así el depurador puede leer un programa detenido después de que el programa ya no esté. El `core(5)` de Apple dice "un número pequeño de señales que causan la terminación anormal de un proceso también causan que se escriba en disco un registro del estado in-core del proceso", en `/cores/core.pid`, "siempre que el proceso terminado tuviera permiso de escritura en el directorio, y el directorio existiera". En esta máquina `sysctl` reporta `kern.coredump: 1` y `kern.corefile: /cores/core.%P`, `/cores` existe con modo `drwxrwxr-t root admin`, y el `ulimit -c` del shell es 0. No se escribe ningún core del kernel hasta que subes el límite con `ulimit -c unlimited`, o a nivel de sistema con `launchctl limit core unlimited`.

lldb escribe un core a demanda, sin un crash. En el breakpoint `bump`:

```text
(lldb) process save-core --style stack account-O0-stack.core
Saving 49152 bytes of data for memory region at 0x16fdf4000

Modified-memory or stack-memory only corefile created.  This corefile may 
not show library/framework/app binaries on a different system, or when 
those binaries have been updated/modified. Copies are not included
in this corefile.  Use --style full to include all process memory.
```

El archivo tenía 53,248 bytes. Cargarlo necesita el binario al lado:

```text
(lldb) target create "./account-O0" --core "account-O0-stack.core"
(lldb) bt
* thread #1, stop reason = ESR_EC_BRK_AARCH64 (fault address: 0x0)
  * frame #0: 0x00000001000004bc account-O0`bump(a=0x000000016fdfe008, by=5) at account.c:13:19
    frame #1: 0x0000000100000640 account-O0`main at account.c:40:5
    frame #2: 0x000000019a949d54 dyld`start + 7184
(lldb) frame variable *a
(account) *a = (kind = 's', balance = 250, code = 9, rate = 1.25, label = "")
(lldb) frame variable a->label
(const char *) a->label = 0x0000000100000719 ""
```

El backtrace y los campos enteros están intactos, porque viven en la pila que el core guardó. `label` se imprime como una cadena vacía con su puntero intacto. El puntero `0x100000719` es correcto; los bytes a los que apunta son el literal `"savings"` en el segmento `__TEXT` del ejecutable, y un core de estilo de pila no incluye ese segmento. El puntero es una observación. La cadena no está disponible, y lldb no la inventa. `--style full` incluye toda la memoria del proceso, y un core completo de este programa de 34 KB en la máquina de investigación era de 2.1 GB, porque el proceso mapea la caché compartida. La razón de la parada se lee `ESR_EC_BRK_AARCH64`: el core registró la excepción `BRK` que levantó el breakpoint.

En Linux el kernel escribe el core según `/proc/sys/kernel/core_pattern`, una plantilla con `%p` para el PID, `%e` para el nombre del comando, `%s` para la señal y `%t` para la hora, y un `|` inicial envía el volcado a un programa por tubería. Las distribuciones con systemd usan esa tubería para `systemd-coredump`, y `coredumpctl list`, `info`, `dump` y `debug` recuperan lo que almacenó. `gdb prog core` y `lldb -c core prog` abren ambos el resultado.

## gdb y lldb lado a lado

Los dos depuradores hacen el mismo trabajo con palabras distintas. `COMMAND_MAP` en el harness contiene 35 filas, impresas por `python3 code/main.py commands`. Las que usa esta lección:

| Tarea | gdb | lldb | alias de lldb |
|---|---|---|---|
| cortar en una función | `break bump` | `breakpoint set -n bump` | `b bump` |
| cortar en una dirección de un módulo | `break *0x1000004f0` | `breakpoint set -a 0x1000004f0 -s account-O0` | |
| ejecutar comandos en cada parada | `define hook-stop` ... `end` | `target stop-hook add -o '...'` | |
| listar breakpoints con conteos de aciertos | `info breakpoints` | `breakpoint list` | `br l` |
| observar una variable por escrituras | `watch a->balance` | `watchpoint set variable a->balance` | `wa s v a->balance` |
| listar watchpoints | `info watchpoints` | `watchpoint list -v` | `wa l -v` |
| leer un registro | `p $x0` | `register read x0` | |
| leer memoria como palabras | `x/8xw 0x16fdfe008` | `memory read -s4 -fx -c8 0x16fdfe008` | `x -s4 -fx -c8 0x16fdfe008` |
| mostrar argumentos | `info args` | `frame variable --no-locals` | |
| avanzar una instrucción | `stepi` | `thread step-inst` | `si` |
| ejecutar hasta que la función retorne | `finish` | `thread step-out` | `finish` |
| escribir un archivo core | `gcore core` | `process save-core --style stack core` | |
| abrir un archivo core | `gdb account-O0 core` | `lldb -c core account-O0` | |

El `p` de lldb es un alias de `dwim-print`, que imprime una variable simple por la ruta `frame variable` y cae en `expression` para cualquier otra cosa. `v` es `frame variable`. Prefiere `frame variable` en un harness: lee localizaciones de DWARF y nunca ejecuta código en el programa depurado.

Versiones y licencias al 2026-10-14. lldb lleva el número de versión de LLVM, y la versión actual en llvm.org es LLVM 23.1.3 del 2026-10-06, bajo la Apache License 2.0 con las LLVM exceptions. Homebrew la distribuye como la formula separada `lldb`. Los Command Line Tools en esta máquina incluyen `lldb-1703.0.236.21`, con la numeración propia de Apple, y un Python 3.9.6 embebido, y el lldb de Apple ya está firmado para depurar. GDB 18.1 se lanzó el 2026-09-25 bajo GPL-3.0-or-later. Sus notas de lanzamiento listan cambios en Windows, `.gdb_index`, AArch64 `FPMR` y Python `gdb.Corefile`, y ninguna entrada para Darwin. GDB no tiene soporte nativo para procesos de Apple silicon hasta la 18.1: una serie de 15 parches "Initial AArch64-Darwin support" se envió en octubre de 2025, y en febrero de 2026 un mantenedor describió la ruta para integrarla mediante la cesión de derechos de autor y, primero, los parches de BFD. La formula `gdb` de Homebrew tiene bottles para arm64 y se compila con un `--target=x86_64-apple-darwin20` falsificado, y el pull request que las añadió dice "no es posible depurar binarios aarch64-darwin con GDB". Cualquier depurador que no sea de Apple en macOS también necesita un certificado auto-firmado y el entitlement `com.apple.security.cs.debugger`, o `task_for_pid` falla con "(os/kern) failure (0x5)". El lugar de gdb en este curso es Linux, donde Debian stable distribuye gdb 16.3 para arm64 y donde vive `rr`.

## Trazado: lo que el programa le pidió al kernel

Un depurador muestra el estado del programa en una parada. Un trazador muestra los efectos del programa en el sistema sin detenerlo por mucho tiempo. Las herramientas son por sistema operativo.

| Herramienta | SO | Versión | Licencia | Qué registra |
|---|---|---|---|---|
| `strace` | Linux | 7.2, 2026-08-18 | LGPL-2.1-or-later | llamadas al sistema con argumentos y valores de retorno |
| `ltrace` | Linux | 0.7.3 último tarball, snapshots de git en Debian | GPL-2.0 | llamadas a bibliotecas dinámicas |
| `bpftrace` | Linux | v0.27.0, 2026-09-10 | Apache-2.0 | probes de kernel y de usuario mediante eBPF |
| `dtrace` y `dtruss` | macOS | `Sun D 1.19` en macOS 26.2 | CDDL, del OpenSolaris de Sun | probes D; `dtruss` imprime llamadas al sistema |

`dtruss` dice en su manual que "dado que esto usa DTrace, solo los usuarios con privilegios de root pueden ejecutar este comando". El `dtrace(1)` de Apple añade que "con la configuración por defecto de System Integrity Protection, no se permite que los programas D accedan a valores de direcciones del kernel ni al contenido de la memoria del kernel", y que las acciones destructivas no están permitidas bajo SIP. `sudo dtruss ./account-O0` en esta máquina no se ejecutó en esta lección, porque el harness corre sin root, y la lección lo registra como no verificado. Una traza responde una pregunta distinta de la del harness: "¿esta ejecución emitió un `write` por cada línea `printf`" es una pregunta de traza; "¿`x1` valía 5 en `bump`" es una pregunta de depurador. Ambas son por ejecución.

## Registro y reproducción

`rr` registra una ejecución una vez y la reproduce de forma determinista bajo gdb, con ejecución reversa: coloca un watchpoint sobre el valor que te interesa y `reverse-cont` corre hacia atrás hasta la escritura. El proyecto se describe a sí mismo como "grabas un fallo una vez, y luego depuras la grabación, de forma determinista, tantas veces como quieras". La versión actual es la 5.9.0 del 2025-02-13, bajo licencia MIT con un bloque BSD-2-Clause. Es solo para Linux. Necesita contadores de rendimiento por hardware para contar ramas, así que corre en Intel Nehalem y posteriores, en ciertos núcleos AMD Zen, y en "ciertas microarquitecturas AArch64 (por ejemplo ARM Neoverse N1 o la serie M de Apple Silicon)" bajo Linux. Dentro de una máquina virtual los contadores deben estar virtualizados, y el wiki del proyecto dice "ninguna otra virtualización en Mac lo hace", así que Docker y Colima en esta máquina no pueden ejecutarlo. Pernosco es el servicio comercial construido sobre grabaciones de rr.

gdb tiene su propio registrador por software. `record full` registra "un registro de la ejecución del proceso" con un límite por defecto de 200,000 instrucciones, y `record btrace` usa el trazado de ramas de Intel y "no registra datos". Ninguno está disponible en lldb. En esta máquina macOS, la transcripción guardada del harness es el registro: el mismo plan sobre el mismo binario produce las mismas paradas en el mismo orden, y las pruebas de los fixtures fijan ese orden.

## Lo que prueba una ejecución

Una ejecución prueba una entrada en un build. El estándar C define comportamiento indefinido como "comportamiento, ante el uso de una construcción del programa no portable o errónea o de datos erróneos, para el cual este documento no impone requisitos", así que un programa que desborda un `int` con signo puede imprimir legítimamente resultados distintos en `-O0` y `-O2`. La lección 36 encontró esto con las celdas de desbordamiento `percent_change`. UBSan convierte la pregunta en una parada: `-fsanitize=signed-integer-overflow -fsanitize-trap=undefined` hace que el desbordamiento "ejecute una instrucción de trampa", que aterriza en lldb como una parada con una razón.

El código optimizado también mueve lo que quieres observar. El manual de GDB dice "el optimizador ha reordenado tu código; el depurador te muestra lo que realmente hay ahí", y que una variable optimizada fuera de la existencia es una que "GDB nunca ve". GDB imprime un valor así como `<optimized out>`, y su fuente separa eso de `<unavailable>`: optimized out "en realidad no existe en el programa", unavailable "existe en el programa (a nivel de máquina), pero GDB no tiene forma de llegar a él". lldb imprime `<variable not available>` cuando el contador de programa está fuera de todos los rangos de la lista de localizaciones DWARF de la variable. Un watchpoint sobre una local que vive en un registro nunca se dispara, porque un registro no es memoria. La ejecución `-O2` de arriba muestra el caso extremo: la función entera fue plegada, y el silencio de un watchpoint que nunca se colocó no prueba nada.

Por eso el harness escribe tres clases de registro y nunca una cuarta. Una parada que probó la afirmación y coincidió es `confirmed`. Una parada que la probó y no coincidió es `refuted`. Una afirmación que ninguna parada pudo probar es `not-observed`, con la razón, y los conteos de aciertos de los breakpoints son parte de esa razón. El libro mayor de la lección 35 acepta los dos primeros como registros `observed` con autoridad `controlled-replay`, y conserva el tercero como una incógnita abierta.

## Depurar solo tus propios builds en macOS

En Apple silicon el linker firma por ti. El `ld(1)` de Apple dice de `-adhoc_codesign`: "el valor por defecto para los binarios de Apple Silicon es estar firmados ad-hoc". `codesign -dvvv account-O0` en el fixture imprime:

```text
Format=Mach-O thin (arm64)
CodeDirectory v=20400 size=387 flags=0x20002(adhoc,linker-signed) hashes=9+0 location=embedded
Signature=adhoc
TeamIdentifier=not set
```

`0x20002` es `CS_ADHOC` (`0x2`) más `CS_LINKER_SIGNED` (`0x20000`), "firmado automáticamente por el linker" en la cabecera de code signing de Apple. `codesign -d --entitlements -` no imprime nada después del nombre del ejecutable: el binario no tiene entitlements. lldb lo lanzó, alcanzó todos los breakpoints, colocó un watchpoint de hardware y escribió un core, con `DevToolsSecurity -status` reportando "Developer mode is currently disabled" y System Integrity Protection activado.

Dos entitlements controlan quién puede depurar qué, y están en lados opuestos. `com.apple.security.cs.debugger` es para el depurador: "un valor booleano que indica si la app es un depurador y puede hacer attach a otros procesos u obtener task ports". El `debugserver` de Apple lleva su forma privada, y `codesign -d --entitlements -` en la copia de los Command Line Tools lista `com.apple.private.cs.debugger`, `com.apple.private.set-exception-port`, `com.apple.private.thread-set-state` y `com.apple.private.logging.diagnostic`. `com.apple.security.get-task-allow` es para el objetivo. Xcode lo inyecta en los builds de debug, lo elimina al exportar, y la notarización rechaza un binario que todavía lo tiene. Los ingenieros de Apple enuncian la regla de la negativa: el task port se niega cuando el objetivo tiene el hardened runtime activado y no tiene `get-task-allow`. Un build `clang` simple no está endurecido y no dispara ninguna de las dos condiciones. Si alguna vez firmas un fixture con `codesign --options runtime`, vuelve a firmarlo con `codesign -s - -f --entitlements get-task-allow.plist` antes de depurar.

Tres hechos más cierran la sección. Primero, puedes ver el diálogo "Developer Tools Access needs to take control of another process for debugging to continue" la primera vez en una sesión de login; `sudo DevToolsSecurity -enable` elimina la contraseña adicional para los miembros de los grupos `admin` o `_developer`. Segundo, no desactivas SIP para depurar tu propio código. Apple dice "no necesitas desactivar SIP para ejecutar y depurar apps desde Xcode", y el único componente de SIP que toca la depuración es el que `csrutil enable --without debug` relaja, para procesos de otras personas. Tercero, la sandbox Seatbelt en esta sesión bloquea `task_for_pid` por completo, y el fixture `sandbox-O0.lldb.txt` muestra el resultado. Una ejecución que no puede empezar es un hecho del entorno, y el harness lo reporta como tal.

Todo en esta lección se aplica a programas que compilaste. Los mismos comandos harían attach a otro proceso solo si su dueño lo aceptó, y nada de esto enseña a cambiar eso.

## Constrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program
python3 code/main.py
npx tsx code/main.ts
```

La salida es un único informe JSON sobre las transcripciones guardadas. Para cada build lista los breakpoints con su resolución y sus conteos de aciertos, el número de watchpoints de hardware, cada parada con sus registros y argumentos, el estado de salida, la salida del programa, los errores que imprimió lldb, y las afirmaciones con sus veredictos y los registros de evidencia detrás. Añade el ida y vuelta del core, los resultados de la API de Python, el fallo de la sandbox y qué herramientas externas faltan en esta máquina.

Forma esperada:

```json
{
  "program": "account.c",
  "variants": {
    "O0": {
      "binary": "account-O0",
      "breakpoints": {"1": {"spec": "name=bump", "address": "0x1000004bc", "resolved": true, "hits": 1}, "...": "..."},
      "hardwareWatchpoints": 4,
      "watchpoints": {"1": {"address": "0x16fdfe00c", "size": 4, "type": "m", "hits": [[250, 255]], "hitCount": 1}},
      "stops": [{"index": 0, "pc": "0x1000004bc", "function": "bump", "kind": "entry", "registers": {"x0": "0x16fdfe008", "x1": "0x5"}, "...": "..."}],
      "exitStatus": 0,
      "claims": [{"id": "arg-registers", "verdict": "confirmed", "confirmed": 5, "refuted": 0, "not-observed": 0, "...": "..."}],
      "evidence": [{"claim": "arg-registers", "verdict": "confirmed", "stop": 0, "observation": "bump: x0 = 0x16fdfe008 and a = 0x000000016fdfe008, x1 = 0x5 and by = 5"}]
    },
    "O2": {"stops": [], "claims": [{"id": "calls", "verdict": "refuted", "...": "..."}], "...": "..."}
  },
  "core": {"savedAt": {"function": "bump", "pc": "0x1000004bc"}, "labelString": "", "...": "..."},
  "types": {"python": "3.9.6", "size": 32, "...": "..."},
  "sandbox": {"stops": 0, "errors": ["process exited with status -1 (attach failed ((os/kern) invalid address))"]},
  "absentTools": ["bpftrace", "gdb", "llvm-objdump", "ltrace", "rr", "strace"]
}
```

Lee `code/main.py` en este orden:

1. `Listing` analiza el texto `llvm-objdump -d` en funciones e instrucciones, y `Function.conditional_branches()` encuentra las ramas con sus destinos y sus caídas.
2. `struct_layout()` lee las entradas de estructura y de miembros del texto `llvm-dwarfdump`.
3. `lift_condition()` convierte una rama condicional en un predicado, el paso de la lección 34 para las formas `tbz`, `cbz` y compare-and-branch.
4. `Plan.commands()` escribe el archivo de comandos de lldb a partir del listado, y `Plan.lldb_command()` es la invocación en batch.
5. `parse_transcript()` recorre la salida en orden y construye registros `Stop` con los registros de CPU, memoria, variables y valores de watchpoint, más la tabla de breakpoints y el estado de salida.
6. `claims_for()` enuncia las ocho afirmaciones, y `evaluate()` las califica parada por parada con las funciones `_check_*`.
7. `rollup()` reduce los registros a un veredicto por afirmación, con refutado tomando precedencia sobre confirmado.
8. `capture()` y `capture_extras()` produjeron los fixtures, y `live()` repite todo el ciclo sobre un build nuevo cuando `clang` y `lldb` pueden correr.

Existen cuatro comandos más. `python3 code/main.py plan O0` imprime el archivo de comandos de un build. `python3 code/main.py commands` imprime la tabla de gdb y lldb. `python3 code/main.py tools` reporta qué herramientas externas están en `PATH`. `python3 code/main.py live O0` compila `account.c` en un directorio temporal, planea desde su listado nuevo, ejecuta lldb y califica las afirmaciones contra esa ejecución. Dentro de una sandbox reporta que lldb no pudo lanzar el proceso, con el error, y sale con 1.

## Úsalo

Usa el harness en un programa propio en este orden.

1. Compílalo con `-g` y el nivel de optimización que vas a distribuir. Guarda juntos el binario, su dSYM o su DWARF, y el texto `llvm-objdump -d`.
2. Escribe las afirmaciones antes de ejecutar. Cada una nombra una función, un registro o una dirección o un offset, un valor o un arco esperado, y la lección o documento del que viene. Una afirmación que escribes después de ver la parada describe la parada y no prueba nada.
3. Genera el plan desde el listado y léelo. Cada dirección de él debería rastrearse hasta una línea del listado. Si un breakpoint no tiene esa línea, quítalo.
4. Ejecuta una vez en modo batch y conserva la transcripción con la línea de comandos y la versión del depurador en su cabecera. La transcripción es la evidencia. Los veredictos se derivan de ella, y cualquiera puede volver a derivarlos.
5. Califica. Lee cada registro `not-observed` y su razón antes de leer las confirmaciones. Las razones te dicen qué afirmaciones necesitan otra entrada, otro build u otro breakpoint.
6. Ejecuta el build optimizado con las mismas afirmaciones. Espera breakpoints resueltos con cero aciertos donde el compilador hizo inlining, y deja esas afirmaciones abiertas.
7. Alimenta los registros confirmados y refutados en el libro mayor de la lección 35 como `observed`, autoridad `controlled-replay`, un registro por parada. Deja los no observados como incógnitas con los conteos de aciertos de los breakpoints adjuntos.

## Laboratorio interactivo

### Lab A: lee una parada a mano

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program/code
python3 -q
```

Ejecuta:

```python
from main import *
t = load_transcript("session-O0.lldb.txt")
s = t.stops[0]
hex(s.pc), s.function, s.reason, s.registers
[hex(w) for w in s.memory[:8]]
s.struct_pointer().fields
```

Antes de la segunda línea, escribe cuál palabra esperas que contenga 250 y cuáles dos palabras contienen 1.25. Luego ejecuta `struct.unpack("<d", struct.pack("<II", s.memory[4], s.memory[5]))` y compara. Después mira `t.stops[1].watch_hit` y `t.stops[1].pc`, y encuentra esa dirección en `account-O0.objdump.txt`: es la instrucción después del store.

### Lab B: la rama y su sucesor

```python
plan = make_plan("O0")
plan.branches()
classify = plan.listing.function("classify")
[lift_condition(classify, b, "a->balance")[0] for b in plan.branches()]
[(hex(s.pc), s.struct_pointer().field_int("balance")) for s in t.stops_in("classify")]
```

Relaciona cada parada de arco con su parada de entrada y decide, antes de mirar la evidencia, qué sucesor predice el predicado. Luego ejecuta `[e.to_dict() for e in evaluate(plan, t, struct_layout(open("fixtures/account-O0.dwarfdump.txt").read(), "account")) if e.claim.startswith("branch")]` y compara.

### Lab C: la ejecución que nunca se detuvo

```python
o2 = load_transcript("session-O2.lldb.txt")
len(o2.stops), o2.exit_status, o2.hits()
o2.errors[:3]
make_plan("O2").branches()
rollup(evaluate(make_plan("O2"), o2, struct_layout(open("fixtures/account-O2.dwarfdump.txt").read(), "account")))
```

Explica cada `not-observed` con tus propias palabras, luego abre `account-O2.objdump.txt` y encuentra las cuatro constantes en `main` que reemplazaron las llamadas. Después cuenta `DW_TAG_inlined_subroutine` en `account-O2.dwarfdump.txt` con `count_tags()`.

### Lab D: rompe la evidencia

```python
text = open("fixtures/session-O0.lldb.txt").read().replace("x1 = 0x0000000000000005", "x1 = 0x0000000000000006", 1)
broken = parse_transcript(text)
[e.to_dict() for e in evaluate(plan, broken, struct_layout(open("fixtures/account-O0.dwarfdump.txt").read(), "account")) if e.claim == "arg-registers"][:2]
```

Editar un registro convierte el primer registro `arg-registers` en `refuted` y el consolidado con él, mientras las otras cuatro entradas siguen `confirmed`. Luego borra la línea `old value: 250` antes de la parada del watchpoint y observa cómo `store-once` cae a `not-observed`. Un calificador que no se puede hacer fallar no está calificando.

Si lldb puede lanzar un proceso en tu shell, termina con `python3 main.py live O0` y `python3 main.py live O2`. Las direcciones de la pila diferirán de las de los fixtures. Los veredictos no deberían.

## Laboratorio de práctica

Extiende el harness con una afirmación sobre el bucle en `sum_balances`.

Requisitos:

- Encuentra el arco de retorno del bucle de `sum_balances` en el listado `-O0` con `conditional_branches()` y añade un breakpoint en la cabecera del bucle.
- Añade una afirmación de que la cabecera se ejecuta `count + 1` veces para `count` = 3, que es el arco de retorno de la lección 33 más la prueba de salida.
- Extiende el stop hook o el plan para que el hook lea el slot de la pila del contador del bucle en cada parada de cabecera, y escribe un `_check_loop()` que registre la secuencia de valores del contador.
- Vuelve a capturar la transcripción con `python3 main.py capture O0` en una máquina donde lldb pueda lanzar, y re-ejecuta la suite. La prueba del plan fallará hasta que el archivo de comandos versionado coincida con el plan nuevo, y ese es el objetivo de esa prueba.
- Añade una prueba que edite un valor del contador en la transcripción y afirme que la afirmación pasa a `refuted`.

Éxito significa que el informe muestra las paradas de cabecera en orden con sus valores del contador, y que la ejecución `-O2` deja la nueva afirmación `not-observed` con la razón de que el bucle fue vectorizado o plegado.

## Artefacto de la lección

Esta lección incluye `outputs/skill-dynamic-analysis-of-your-own-program.md`. Úsalo para convertir un programa que compilaste, su listado y una lista de afirmaciones estáticas en una transcripción de depurador guardada y un veredicto por afirmación, con la parada que produjo cada veredicto y la razón de cada afirmación que quedó no observada. Aplica a Claude, Cursor, Codex, OpenClaw, Hermes, o a cualquier agente que lea SKILL.md.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La suite corre sin lldb. Lee las transcripciones capturadas una vez en `code/fixtures/`. La verificación debería probar:

- el parser de listados encuentra las cuatro funciones con sus rangos y las dos ramas condicionales de `classify` en `-O0` con su destino y su caída
- el lift de `tbz w8, #0x1f` es `a->balance >= 0` y el lift de `subs` más `b.le` es `a->balance <= 200`
- `main` en `-O0` llama a `bump`, a `classify` tres veces y a `sum_balances`, y `main` en `-O2` llama solo a `printf`
- los mnemónicos `j<cc>` de x86-64 son condicionales y `jmp` y `callq` no lo son
- el volcado de DWARF produce un struct de 32 bytes con miembros en 0, 4, 8, 16 y 24
- el DWARF `-O2` tiene cuatro subprogramas y cero entradas de subrutina inlineada, y `nm` todavía lista las tres funciones
- el plan coincide con el archivo de comandos versionado para ambos builds, y la cabecera de la transcripción registra el comando de lldb que lo ejecutó
- la transcripción `-O0` tiene once paradas en las funciones esperadas, estado de salida 0 y las cuatro líneas de salida
- la salida del hook se engancha a la parada que la sigue, con `x1` = 5, memoria que empieza en `x0` y la cadena de la etiqueta
- la tabla de breakpoints lleva resolución y conteos de aciertos 1, 3, 1, 2, 1, 1, 1
- el watchpoint es de 4 bytes de tipo modify en `x0 + 4`, con un acierto, valor viejo 250 y valor nuevo 255, y se reportan cuatro slots de hardware
- la transcripción `-O2` tiene cero paradas, tres breakpoints resueltos con cero aciertos, ningún watchpoint y un error por cada `continue` sin usar
- el lanzamiento dentro de la sandbox falla antes de cualquier parada con el error de attach
- el ida y vuelta del core conserva el backtrace y `balance` = 250 y pierde la cadena detrás de `label`
- la API de Python lee los cinco campos, el tamaño 32 y los rangos de las funciones sin un proceso
- una transcripción x86-64 escrita a mano se analiza con `rdi`, `rsi` y `rip`
- cada afirmación queda confirmada en `-O0` con 5, 11, 3, 2, 1, 1, 1, 1 registros
- la evidencia de la rama nombra el valor, la condición y el arco
- la evidencia de los offsets de campos descodifica las palabras con el layout de DWARF
- la evidencia del store y del stride llevan el valor viejo y el nuevo y los tres balances de fila
- la ejecución `-O2` refuta los arcos de llamada y deja las otras afirmaciones no observadas
- un valor de registro editado queda refutado, un acierto de watchpoint borrado queda no observado, y refutado gana el consolidado
- el mapa de comandos tiene formas de gdb y de lldb para cada fila, y la tabla de hardware nombra cuatro registros de depuración de x86
- la demo lista las herramientas ausentes en lugar de fallar, y el modo en vivo reporta la herramienta faltante por nombre
- los datos de las figuras vienen de ambas sesiones y el módulo del sitio incorpora los mismos datos

## Modos de fallo en producción

| Fallo | Qué dice el informe débil | Qué debe probar el harness |
|---|---|---|
| Breakpoint resuelto con cero aciertos | "la función corre" o "la función está muerta" | una ejecución completa con estado de salida, conteos de aciertos y el veredicto `refuted` solo para el arco de llamada |
| Lectura de un registro en la parada equivocada | "`x1` = 5 dentro de `classify`" | compara solo los argumentos declarados en la parada de entrada |
| Lectura de un struct sin offsets | una columna de palabras en hexadecimal | cada palabra mapeada a un `DW_AT_data_member_location` y comparada con `frame variable` |
| Rama calificada desde el mnemónico | "`tbz` significa tomado cuando es negativo" | el predicado levantado desde la codificación y la parada en el sucesor |
| Watchpoint sobre una local residente en un registro | "no hubo escritura" | el watchpoint se colocó sobre una dirección y hubo acierto, o el registro es `not-observed` |
| Breakpoints con auto-continue | una transcripción limpia sin paradas | breakpoints simples, un stop hook y un presupuesto de continue |
| Breakpoint por dirección sin un módulo | `unresolved, hit count = 0` | `-s MODULE` para que la dirección del listado resuelva a una dirección de carga |
| El error del primer comando termina el batch | sin `breakpoint list` al final | `interpreter.stop-command-source-on-error false` |
| Un core de estilo de pila leído como memoria completa | `label = ""` reportado como el valor del programa | el estilo del core, el puntero y el segmento al que apunta |
| Shell dentro de una sandbox | "lldb está roto" | `attach failed ((os/kern) invalid address)` registrado como un hecho del entorno |
| Objetivo endurecido sin `get-task-allow` | "macOS prohíbe depurar" | las dos condiciones de la regla de Apple, y volver a firmar tu propio binario |
| Transcripción descartada después de calificar | veredictos sin fuente | el archivo de transcripción, su línea de comandos y la versión del depurador |

## Regla operativa

Planea las paradas desde el listado, ejecuta una vez en modo batch, conserva la transcripción y califica cada afirmación estática en cada parada que pueda probarla. Escribe confirmado o refutado solo desde una parada, escribe no observado con los conteos de aciertos y la razón, y nunca dejes que un breakpoint resuelto haga de sustituto de una ejecución. Depura solo los builds que tú hiciste.

## Lectura adicional

- [Tutorial de LLDB: gramática de comandos, breakpoints, watchpoints, stop hooks](https://lldb.llvm.org/use/tutorial.html)
- [página del manual de lldb(1): --batch, --one-line, --source, --core](https://lldb.llvm.org/man/lldb.html)
- [Mapa de comandos de GDB a LLDB](https://lldb.llvm.org/use/map.html)
- [Referencia de Python de LLDB: SBTarget, SBFrame, SBValue y el intérprete embebido](https://lldb.llvm.org/use/python-reference.html)
- [Advertencias de LLDB: la compilación de Python contra la que lldb enlaza](https://lldb.llvm.org/resources/caveats.html)
- [Lanzamiento de LLVM 23.1.3](https://github.com/llvm/llvm-project/releases/tag/llvmorg-23.1.3)
- [Anuncio de la versión GDB 18.1, 2026-09-25](https://sourceware.org/pipermail/gdb-announce/2026/000150.html)
- [Manual de GDB: registro y reproducción de procesos](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Process-Record-and-Replay.html)
- [Manual de GDB: depuración de código optimizado](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Optimized-Code.html)
- [Wiki de GDB: permisos en Darwin, code signing de un depurador](https://sourceware.org/gdb/wiki/PermissionsDarwin)
- [gdb-patches: serie "Initial AArch64-Darwin support", octubre de 2025](https://sourceware.org/pipermail/gdb-patches/2025-October/222196.html)
- [Pull request de la formula gdb de Homebrew que añade bottles para arm64](https://github.com/Homebrew/homebrew-core/pull/209753)
- [ptrace(2), página del manual de Linux](https://man7.org/linux/man-pages/man2/ptrace.2.html)
- [MachTask.mm del debugserver de lldb: task_for_pid y task_set_exception_ports](https://github.com/llvm/llvm-project/blob/main/lldb/tools/debugserver/source/MacOSX/MachTask.mm)
- [Intel SDM Volume 2: INT n, INTO, INT3, INT1](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [Intel SDM Volume 3: registros de depuración DR0 a DR7 (Debug, Branch Profile, TSC y Resource Monitoring Features)](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [ISA Arm A64: BRK, instrucción de breakpoint](https://developer.arm.com/documentation/ddi0602/latest/Base-Instructions/BRK--Breakpoint-instruction-)
- [ISA Arm A64: TBZ, probar un bit y ramificar si es cero](https://developer.arm.com/documentation/ddi0602/latest/Base-Instructions/TBZ--Test-bit-and-branch-if-zero-)
- [Arm Architecture Reference Manual, D2.9 excepciones de watchpoint](https://developer.arm.com/documentation/ddi0487/latest/)
- [ld(1) de Apple: -adhoc_codesign](https://keith.github.io/xcode-man-pages/ld.1.html)
- [ld64 de Apple, LinkEdit.hpp: CS_LINKER_SIGNED](https://github.com/apple-oss-distributions/ld64/blob/59a99ab60399c5e6c49e6945a9e1049c42b71135/src/ld/LinkEdit.hpp)
- [Apple: Debugging Tool Entitlement, com.apple.security.cs.debugger](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.debugger)
- [Apple: Hardened Runtime](https://developer.apple.com/documentation/security/hardened-runtime)
- [Apple: resolución de problemas comunes de notarización, el entitlement get-task-allow](https://developer.apple.com/documentation/security/resolving-common-notarization-issues)
- [Apple: desactivar y activar System Integrity Protection](https://developer.apple.com/documentation/security/disabling-and-enabling-system-integrity-protection)
- [Apple Developer Forums: debugserver puede no obtener el taskport de un proceso endurecido](https://developer.apple.com/forums/thread/127544)
- [DevToolsSecurity(8) de Apple](https://keith.github.io/xcode-man-pages/DevToolsSecurity.8.html)
- [core(5) de Apple](https://keith.github.io/xcode-man-pages/core.5.html)
- [Nota técnica TN2124 de Apple: Mac OS X Debugging Magic, core dumps](https://developer.apple.com/library/archive/technotes/tn2124/_index.html)
- [texto de ayuda de `process save-core` de lldb](https://github.com/llvm/llvm-project/pull/143126)
- [core(5), página del manual de Linux](https://man7.org/linux/man-pages/man5/core.5.html)
- [coredumpctl(1)](https://man7.org/linux/man-pages/man1/coredumpctl.1.html)
- [dtrace(1) de Apple](https://keith.github.io/xcode-man-pages/dtrace.1.html)
- [dtruss(1m) de Apple](https://keith.github.io/xcode-man-pages/dtruss.1m.html)
- [versiones de strace](https://github.com/strace/strace/releases)
- [ltrace](https://ltrace.org/)
- [CHANGELOG de bpftrace](https://github.com/bpftrace/bpftrace/blob/master/CHANGELOG.md)
- [proyecto rr](https://rr-project.org/)
- [lanzamiento de rr 5.9.0](https://github.com/rr-debugger/rr/releases/tag/5.9.0)
- [wiki de rr: Building And Installing, requisitos de hardware y de VM](https://github.com/rr-debugger/rr/wiki/Building-And-Installing)
- [Clang UndefinedBehaviorSanitizer](https://clang.llvm.org/docs/UndefinedBehaviorSanitizer.html)
- [borrador de trabajo ISO/IEC 9899:2024 N3220, cláusula 3.5 comportamiento indefinido](https://www.open-std.org/jtc1/sc22/wg14/www/docs/n3220.pdf)
- [DWARF Debugging Information Format Version 5](https://dwarfstd.org/doc/DWARF5.pdf)
- [Procedure Call Standard for the Arm 64-bit Architecture (AAPCS64)](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement](https://gitlab.com/x86-psABIs/x86-64-ABI)