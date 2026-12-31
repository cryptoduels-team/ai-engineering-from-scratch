# Eleva a IR y construye SSA

Etapa 4 de 8. Esta etapa aplica [Elevación a pseudocódigo](../../../../../phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md), secciones "Etapa 3: elevar a una IR pequeña" y "Etapa 5: SSA, un nombre por definición", y [Convenciones de llamada y marcos de pila](../../../../../phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames/docs/en.md) para el prólogo del puntero de marco.

## Qué vas a construir

Construyes dos cosas.

El elevador convierte cada instrucción decodificada en sentencias IR. La IR tiene asignaciones, almacenamientos, ramas, saltos, un switch a través de una tabla recuperada y retornos. Sus expresiones son constantes, variables con un ancho, operaciones binarias, conversiones, cargas, registros de banderas y direcciones de sección. Los registros pasan a ser variables nombradas por su familia de 64 bits (`eax` escribe `rax` con ancho 32). El registro de banderas es una variable normal llamada `flags`. La contabilidad de marco (`push`, `pop`, `mov %rsp, %rbp`, ajustes de pila) no produce sentencias, y una ranura a un desplazamiento constante de `%rbp` pasa a ser una variable local como `local_8`.

El constructor de SSA da a cada definición su propia versión. Coloca sentencias phi en la frontera de dominancia iterada de los sitios de definición de cada variable, renombra los usos por el árbol de dominadores e inserta una conversión donde un uso tiene distinto ancho que la definición que lee.

## Por qué importa

Las instrucciones x86-64 hacen varias cosas a la vez. `subl %edi, %esi` escribe `%esi` y seis banderas. Un `jle` posterior lee dos de esas banderas. Si el elevador escribe las banderas como variable, la etapa 5 puede ver que `jle` tras `testl %esi, %esi` significa `esi <= 0`, y la eliminación de código muerto puede borrar cada escritura de banderas que ninguna rama lee.

SSA hace local cada pregunta posterior. "¿Qué valor lee este uso?" tiene una sola respuesta, la única definición con esa versión. Un valor que llega por dos caminos es un phi, y el phi lista qué predecesor aporta qué versión.

## Resuelve un caso concreto

`fold` con `-O1` tiene cinco bloques. Antes de SSA, el bloque de bucle elevado 0x80 dice:

```text
block 0x80 -> 0x80, 0x92
  eax = eax << 5
  flags = cmp(eax, esi)
  eax = eax - esi
  flags = add(eax, load32(rdi + rdx * 4))
  eax = eax + load32(rdi + rdx * 4)
  flags = inc(rdx, 1)
  rdx = rdx + 1
  esi = eax
  flags = cmp(rcx, rdx)
  if jne(flags) goto 0x80 else goto 0x92
```

Las variables definidas dentro del bucle son `eax`, `rdx`, `esi` y `flags`. La cabecera del bucle 0x80 está en su propia frontera de dominancia, porque la arista de retroceso viene de 0x80 mismo. Así que `insert_phis` coloca cuatro phis en 0x80, uno por variable. `ecx` se define solo en 0x74, cuya frontera está vacía, así que no recibe phi.

El renombrado recorre el árbol de dominadores 0x70, 0x74, 0x80, luego 0x92 y 0x93:

```text
block 0x74 -> 0x80
  ecx_1 = esi_0
  edx_1 = 0
  esi_1 = 0
  eax_1 = esi_1
block 0x80 -> 0x80, 0x92
  esi_2 = phi(0x74: esi_1, 0x80: esi_3)
  rdx_2 = phi(0x74: edx_1, 0x80: rdx_3)
  eax_2 = phi(0x74: eax_1, 0x80: eax_5)
  flags_2 = phi(0x74: flags_1, 0x80: flags_6)
  ...
  flags_6 = cmp(zext64(ecx_1), rdx_3)
```

La versión 0 es el valor en la entrada de la función: `esi_0` es el segundo argumento y `rdi_0` el primero. Aquí aparecen dos hechos de ancho. `ecx_1` es una definición de 32 bits y `cmp(rcx, rdx)` lee 64 bits, así que el uso pasa a `zext64(ecx_1)`; escribir un registro de 32 bits limpia la mitad superior. El phi de `rdx` tiene una fuente de 32 bits (`edx_1 = 0`) y una de 64 bits (`rdx_3`), así que el phi se ensancha a 64 bits.

Con `-O0` el mismo bucle guarda sus valores en ranuras de pila. `movl %edi, -0x8(%rbp)` se eleva a `local_8 = rdi`, y la cabecera del bucle 0xd9 recibe phis para `local_10` y `local_14`.

```figure
pj-mini-decompiler-4
```

Mueve las definiciones de `x` entre bloques en el laboratorio. Una definición en una sola rama coloca un phi en la unión. Con la arista de retroceso a la entrada, la entrada recibe un phi cuya primera fuente es el valor de entrada `x_0`.

## Implementa el contrato

Implementa estas piezas. El esqueleto suministra las dataclasses de IR, `LiftContext`, `children`, `rebuild`, `rewrite`, `iter_nodes`, `variables`, `stmt_exprs`, `map_stmt`, `IrPrinter` y `to_ssa`.

| función | contrato |
|---|---|
| `lift_instruction(insn, ctx) -> list` | Una instrucción a sentencias IR. `sub` y `cmp` escriben `Flags("cmp", destination, source)`; `test` escribe `Flags("test", ...)`; `xor r, r` y `sub r, r` escriben la constante 0. `cltd` escribe `rdx = signfill(rax)`; `idivl` escribe `dividend = rdx:rax`, luego el cociente y el resto. Un operando relativo a RIP con reubicación es un `Symbolic(section, offset)`. Una llamada pasa a `rax = call name(args)` usando las firmas conocidas. Una instrucción sin regla lanza `LiftError` con su dirección. La evidencia de signo va a `ctx.signedness`. |
| `lift_function(elf, graph, signatures=None) -> Function` | Eleva cada bloque alcanzable en orden de dirección. Los bloques inalcanzables y los saltos sin resolver van a `notes`. Copia los dominadores del grafo a `fn.idom`. |
| `insert_phis(fn) -> int` | Phis en la frontera de dominancia iterada de los sitios de definición de cada variable. Un phi en el bloque de entrada también toma `Var(name, 0, 0)` con clave `EXIT`. Devuelve la cantidad colocada. |
| `rename(fn)` | Una pila de versiones por variable sobre el árbol de dominadores; la versión 0 es el valor de entrada. Registra cada ancho de definición en `fn.def_width`, ensancha cada phi a su fuente más ancha y envuelve cada uso cuyo ancho difiere de su definición en `zext` o `trunc`. |
| `check_single_assignment(fn) -> list[str]` | Las claves `name_version` definidas más de una vez. Una lista vacía significa que la función está en forma SSA. |

Las sentencias IR son mutables y se comparan por identidad. Las expresiones son inmutables y se comparan por valor.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py mini-decompiler --stage 4 --path learning-artifacts/mini-decompiler --strict
cd learning-artifacts/mini-decompiler
python3 -m minidec decompile samples/samples-x86_64-O1.o --function fold --ir
```

La salida `--ir` imprime la IR antes de SSA y la forma SSA. El C descompilado al final de la salida necesita las etapas 5 a 7.

## Casos de fallo

- `cmovg` (`0f 4f c1`) se decodifica, pero el elevador no tiene regla para ella y lanza `LiftError` nombrando 0x40.
- Un uso de un registro antes de cualquier escritura es la versión 0, y la etapa 6 decide si es un argumento.
- Un phi que recibe una versión de 32 bits y otra de 64 bits se ensancha; dejarlo en 32 bits truncaría el índice del bucle en el C emitido.
- Un bucle cuya cabecera es la entrada necesita el valor de entrada como fuente del phi. Sin él, la primera iteración lee una versión indefinida.

## Posibles ampliaciones

- Eleva `setcc` y `cmovcc` a expresiones condicionales y pruébalas con un ejemplo que use el operador ternario.
- Divide la variable de banderas en las seis banderas individuales y muestra qué ramas leen solo ZF.
- Sustituye la colocación mínima de phis por SSA podada: omite un phi cuando la variable no está viva en la unión.
