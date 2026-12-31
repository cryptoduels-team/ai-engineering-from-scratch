# Reconstruye el flujo de control

Etapa 3 de 8. Esta etapa aplica [Desensamblado y flujo de control](../../../../../phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md), secciones "Descenso recursivo", "Bloques básicos", "Dominadores con el algoritmo iterativo" y "La tabla de saltos en grade con -O0", y [Idiomas del compilador y optimización](../../../../../phases/13-tools-and-protocols/39-compiler-idioms-and-optimization/docs/en.md) para el idioma de comprobación de límites.

## Qué vas a construir

Construyes el grafo de flujo de control de una función:

1. `recursive_descent` decodifica solo los bytes que el flujo de control alcanza desde la entrada.
2. Un resolutor de tabla de saltos convierte `jmpq *%rax` en una lista de destinos, con la tabla hallada por su reubicación y su longitud tomada de la comprobación de límites.
3. `ControlFlowGraph` parte las instrucciones en bloques básicos con aristas tipadas: `jump`, `taken`, `fallthrough` y `table`.
4. El grafo calcula posorden inverso, dominadores inmediatos, fronteras de dominancia, posdominadores, aristas de retroceso y bucles naturales.

## Por qué importa

Un barrido lineal decodifica el relleno de alineación como si fuera código. El descenso recursivo decodifica solo lo que puede ejecutarse, pero se detiene en un salto indirecto salvo que algo le diga a dónde va el salto. En los datos de ejemplo, eso es la reubicación del `lea` que carga la base de la tabla y las reubicaciones dentro de la tabla.

Los dominadores son la entrada de todo lo que viene después de esta etapa. SSA coloca phis en las fronteras de dominancia (etapa 4). Una arista de retroceso es una arista hacia un bloque que domina su origen, y cada bucle que emite la etapa 7 empieza en una. El posdominador inmediato de un salto es el punto donde sus dos ramas vuelven a unirse, y la etapa 7 lo usa para cerrar un `if`.

## Resuelve un caso concreto

`band` con `-O0` ocupa de 0x50 a 0xba, con 6 bytes de relleno hasta 0xc0.

Sin resolutor, el descenso recursivo desde 0x50 decodifica 16 instrucciones. Sigue el `ja` en 0x62 hasta el bloque por defecto en 0xae, cae a 0x64 y se detiene en `jmpq *%rax` en 0x76. Ese salto aparece en `unresolved` y nunca se alcanzan los seis bloques de caso.

El resolutor retrocede desde el salto:

| dirección | instrucción | papel |
|---|---|---|
| 0x5e | `subq $0x5, %rax` | comprobación de límites contra 5 |
| 0x62 | `ja 0xae` | fuera de rango va al caso por defecto |
| 0x68 | `leaq (%rip), %rcx` | base de la tabla; la reubicación `.rodata-0x4` resuelve a `.rodata+0x0` |
| 0x6f | `movslq (%rcx,%rax,4), %rax` | carga una entrada con signo de 4 bytes |
| 0x73 | `addq %rcx, %rax` | entrada más base |
| 0x76 | `jmpq *%rax` | el salto indirecto |

La comprobación de límites admite índices de 0 a 5, así que la tabla tiene 6 entradas. Cada entrada tiene una reubicación de `.rodata` contra `.text`. La entrada i está en `.rodata+4i`, así que su destino es `addend + (table base - entry offset)`: 0x78, 0x81, 0x8a, 0x93, 0x9c y 0xa5. Con el resolutor el descenso decodifica 28 instrucciones, y el barrido lineal del mismo rango decodifica 29 porque también decodifica el relleno `nopw`.

El grafo tiene 10 bloques y 15 aristas, seis de ellas aristas `table`. El dominador inmediato de cada bloque de caso es 0x64, el bloque que contiene el salto. El bloque por defecto 0xae y el bloque de retorno 0xb5 tienen dominador inmediato 0x50, porque tanto la ruta por defecto como las rutas de caso llegan a ellos. El posdominador inmediato de la entrada es 0xb5.

Con `-O1` el mismo `switch` no tiene salto indirecto. clang cargó el resultado de una tabla de valores con `movl (%rcx,%rax,4), %eax`. `find_value_tables` informa esa tabla, lee sus seis valores de 4 bytes desde los bytes (5, 8, 12, 20, 20, 35) y marca la evidencia como `bytes`, porque no hay reubicación dentro de una tabla de valores.

`fold` con `-O1` es un bucle rotado. Sus bloques empiezan en 0x70, 0x74, 0x80, 0x92 y 0x93. El bloque en 0x80 salta hacia sí mismo, así que (0x80, 0x80) es la única arista de retroceso, el bucle natural es `{0x80}` y la frontera de dominancia de 0x80 es `{0x80}`. Con `-O0` el bucle tiene su prueba de salida en la cabecera: la arista de retroceso es de 0xe1 a 0xd9, y el posdominador de la cabecera es el bloque de salida 0xfe.

```figure
pj-mini-decompiler-3
```

Añade la arista de retroceso a la entrada en el laboratorio. La entrada no tiene predecesor dentro de la función pero sí una arista implícita desde el llamador, así que la entrada entra en su propia frontera de dominancia. El contrato de `dominance_frontiers` de abajo exige ese caso.

## Implementa el contrato

Implementa estas piezas en el módulo `cfg`. El esqueleto suministra `JumpTable`, `Descent`, `Block`, `FunctionGraph`, `find_value_tables`, `build_cfg`, `dominates`, `ControlFlowGraph.dominators`, `summary` y los ayudantes de registros.

| función | contrato |
|---|---|
| `recursive_descent(code, entries, end=None, resolver=None) -> Descent` | Lista de trabajo desde `entries`. Un salto continúa en su destino, un salto condicional en ambos sucesores, una llamada después de sí misma, un retorno se detiene. Una dirección dentro de una instrucción decodificada es un conflicto `(address, instruction start)`. Un byte no decodificable detiene esa ruta y se lista. Un salto indirecto se detiene salvo que `resolver` devuelva una `JumpTable`. Una entrada fuera de `[0, end)` lanza `ValueError`. |
| `bounds_check(instructions, before) -> (limit, address)` | El último `cmp $N` o `sub $N` seguido de `ja` antes de `before`. Devuelve `(None, None)` cuando no hay ninguno. |
| `recover_table(elf, instructions, load, jump, section=".text") -> JumpTable or None` | Encuentra el `lea` relativo a RIP que escribió el registro base de `load`, resuelve su reubicación y toma `limit + 1` entradas de `scale` bytes, desde reubicaciones cuando las hay y desde bytes en otro caso. |
| `jump_table_resolver(elf, section=".text") -> Resolver` | Empareja `lea table(%rip), base; movslq (base, index, 4), reg; add base, reg; jmp *reg` hacia atrás desde el salto. |
| `ControlFlowGraph(entry, instructions, tables=None)` | `_leaders` y luego `_build`: bloques con aristas de sucesor tipadas. La entrada debe ser una dirección decodificada o se lanza `ValueError`. |
| `reverse_postorder()`, `back_edges()`, `natural_loops()`, `post_dominators()` | Como su nombre indica. Los posdominadores usan un nodo `EXIT` virtual al que llega cada bloque de retorno. |
| `immediate_dominators(entry, order, predecessors) -> dict` | El algoritmo iterativo de Cooper, Harvey y Kennedy sobre el posorden inverso. |
| `dominance_frontiers(idom, predecessors) -> dict[int, set[int]]` | Para una unión con dos o más predecesores, recorre cada predecesor por el árbol de dominadores hasta el dominador inmediato de la unión. Para la entrada, el recorrido del predecesor continúa hasta la entrada inclusive. |

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py mini-decompiler --stage 3 --path learning-artifacts/mini-decompiler --strict
cd learning-artifacts/mini-decompiler
python3 -m minidec cfg samples/samples-x86_64-O0.o band
```

El JSON muestra `unresolvedWithoutTables: ["0x76"]`, la tabla con `"evidence": "relocation"`, 10 bloques y el dominador inmediato de cada bloque.

## Casos de fallo

- Una entrada en 4 en un rango de 1 byte lanza `ValueError`.
- `74 03 b8 01 00 00 00 c3`: el `je` apunta a 5, que está dentro del `mov` en 2. El descenso registra el conflicto `(5, 2)` y conserva las instrucciones en 0, 2 y 7.
- `31 c0 0f 0a c3`: la ruta se detiene en el byte no decodificable en 2, que se lista como no resuelto.
- `48 8b 45 f0 ff e0 c3`: un salto indirecto a través de un valor cargado de la pila no coincide con ningún idioma. Queda sin resolver, y el resumen del grafo lista `0x4`.

## Posibles ampliaciones

- Resuelve la forma absoluta de tabla de saltos `jmpq *table(,%rax,8)` que usa el código no PIC, con reubicaciones `R_X86_64_32S`.
- Detecta una llamada de cola: un `jmp` a otro símbolo de función. Trátalo como una llamada seguida de un retorno.
- Calcula el bosque de anidamiento de bucles para grafos irreducibles e informa las entradas extra de cada bucle.
