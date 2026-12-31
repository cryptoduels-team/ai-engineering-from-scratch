# Diffing binario y ejecución simbólica: emparejar funciones y resolver entradas

> Un emparejamiento entre dos funciones es una afirmación hecha por una firma con una calidad, y una entrada resuelta es un modelo de una condición de camino; esta lección construye ambos y los contrasta contra radiff2, Ghidra, angr y z3.

**Tipo:** Construir
**Lenguajes:** Python, C, ensamblador x86-64, Java (un script de Ghidra)
**Prerrequisitos:** Fase 13 · 33 (desensamblado y flujo de control), 34 (elevación a pseudocódigo), 36 (reconstruir y probar igualdad)
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Construir cinco firmas de función a partir de un objeto y su listado: bytes exactos, bytes con los campos de reubicación enmascarados, secuencia de mnemónicos, forma del grafo de flujo y nombre de símbolo.
- Ejecutar un emparejador voraz por etapas al estilo BinDiff, donde una firma solo empareja cuando es única en ambos lados, y registrar la etapa y la calidad detrás de cada emparejamiento.
- Reproducir el caso en que dos funciones idénticas byte a byte fallan un correlador de bytes sobre las imágenes cargadas y lo pasan tras el enmascaramiento, con la aritmética de reubicación que explica los cuatro bytes cambiados.
- Reproducir los índices de similitud de radiff2 a partir de la distancia de Levenshtein y explicar por qué un índice solo aparece cuando la comparación usa los 82 bytes que radare2 alcanzó.
- Enumerar los caminos de una función sobre un IR pequeño, llevar una condición por camino y resolver cada hoja para entradas con una búsqueda acotada.
- Medir la explosión de caminos en un bucle con un límite simbólico y comparar los conteos, las clases y los modelos con angr 10.0.3 y z3 5.1.0.

## El problema

Reconstruiste `ledger.c` en `-O2` y le preguntaste a un agente si algo había cambiado desde la compilación `-O1`. El agente ejecutó un differ y reportó que `grade` fue modificado, porque sus bytes difieren en los dos programas cargados. Luego gastó su presupuesto explicando un cambio que no existe. Los 46 bytes de `grade` son idénticos en los dos archivos objeto. El differ comparó las imágenes tras la reubicación, y `.rodata` queda 0x70 bytes más adelante en el programa `-O2`, así que un desplazamiento en `grade` creció 0x70.

Esa misma tarde preguntaste qué puntaje hace que `grade` devuelva 4. El agente leyó el pseudocódigo y respondió «90». Esa es una respuesta. La función devuelve 4 para todo puntaje de 90 a 109, y la pregunta no tenía límite, así que la respuesta del agente fue una muestra donde necesitabas un conjunto.

Ambos fallos provienen de la misma carencia. Un emparejamiento y una entrada resuelta son, cada uno, una afirmación con un método detrás. Esta lección construye ambos métodos en Python de biblioteca estándar y ejecuta las herramientas de producción junto a ellos. Donde las herramientas y el código coinciden tienes dos derivaciones. Donde discrepan tienes una dirección, un byte o un límite que examinar.

```figure
re-44-matches-and-paths
```

## Una firma de función es una afirmación con una calidad

Flake planteó el diffing binario en 2004 como la construcción de un isomorfismo entre los conjuntos de funciones de dos ejecutables similares. Dullien y Rolles lo extendieron en 2005 a bloques básicos e instrucciones. La página de conceptos de BinDiff describe la estrategia que surgió de ese trabajo. Calcular un atributo para cada función en ambos lados. Un valor que aparece exactamente una vez en cada lado es un emparejamiento. Un valor que aparece más de una vez es ambiguo y se profundiza con el siguiente atributo dentro de esa clase de equivalencia. Un valor sin contraparte queda sin emparejar. Tras cada pasada, los llamadores y los llamados de los nuevos emparejamientos forman conjuntos pequeños donde es probable que el siguiente atributo sea único, y el proceso se repite con el siguiente atributo.

Cada algoritmo de emparejamiento lleva una calidad. La página califica el emparejamiento por hash de los bytes crudos de la función y el emparejamiento por hash de nombres como muy bueno, el índice MD del grafo de flujo y la firma de primos (cada mnemónico un primo pequeño, producto sobre la función) como bueno, las referencias a cadenas como media, y el conteo de bucles o la secuencia de direcciones como pobre. La confianza de un emparejamiento es la calidad promedio de los algoritmos que lo produjeron, ponderada por una sigmoide. La similitud de una función es aproximadamente 25% aristas del grafo de flujo emparejadas, 15% bloques básicos emparejados, 10% instrucciones emparejadas y 50% la diferencia del índice MD del grafo de flujo, multiplicado por la confianza.

Esta lección conserva cinco de esos atributos y la única regla que importa: único en ambos lados o sin emparejamiento. Descarta el índice MD, porque la página de conceptos lo nombra sin una fórmula, y usa en su lugar una simple secuencia de grados. Las etiquetas de calidad se quedan, porque un emparejamiento es tan bueno como el hecho más débil que lo produjo.

## Cinco firmas a partir de un registro de función

El differ lee dos cosas por objeto. El ELF da los bytes, los tamaños de los símbolos y los registros `.rela.*`. El listado `llvm-objdump -d` da los límites de instrucción y los mnemónicos, y la lección 33 probó que un decodificador era igual a ese listado en cada instrucción de estos objetos. `function_record()` comprueba que los bytes de cada instrucción listada son iguales a los bytes del objeto en esa dirección y lanza un error en caso contrario. Un listado obsoleto es un fixture cambiado.

Toma `grade` en `ledger-x86_64-O1.o`. El símbolo dice desplazamiento 0x10 y tamaño 46, así que el registro cubre de 0x10 a 0x3e y excluye el `nop` de dos bytes que alinea la siguiente función.

La firma de bytes exactos es el SHA-256 de los 46 bytes. La firma de bytes enmascarados pone primero a cero cada campo de reubicación. Hay un campo: el registro `R_X86_64_PC32 .rodata+0x10` en el desplazamiento 0x36, de cuatro bytes de ancho, el desplazamiento del `leaq (%rip), %rcx` en 0x33. En un objeto RELA esos cuatro bytes ya contienen cero, así que las dos firmas coinciden en cada función de cada objeto aquí. La máscara existe para la siguiente sección.

La firma de mnemónicos hace el hash de la secuencia de 14 mnemónicos:

```text
movslq imulq movq sarq shrq addl addl xorl cmpl ja movl leaq movl retq
```

La firma de forma del grafo de flujo proviene de los bloques básicos y las aristas tipadas de la lección 33, restringida a los bloques que la entrada puede alcanzar. `grade` en `-O1` tiene tres bloques y tres aristas. El bloque 0x10 termina en `ja 0x3d` con una arista tomada y una arista de fallthrough, el bloque 0x31 cae hacia 0x3d, y 0x3d retorna. La secuencia de grados lista (in, out) por bloque en orden de clasificación, así que la firma se lee `3b 3e [0/2,1/1,2/0]`. Para `grade` en `-O0`, el registro resuelve el salto indirecto a través de las cinco entradas `.rela.rodata` exactamente como lo hizo la lección 33, lo que da ocho bloques y once aristas con cuatro aristas `table`.

La firma de nombre es el nombre del símbolo. Es el hecho más fuerte cuando existe y nada cuando la compilación está stripped.

Se lleva además un campo extra para el caso de parche posterior. Cuando una función tiene una reubicación `lea` hacia `.rodata`, una comprobación de límites y una carga indexada, `referenced_table()` lee la tabla como lo hizo la lección 36: el `cmpl $0x4` antes de `ja` da cinco entradas y la carga `movl (%rcx,%rax,4), %eax` da cuatro bytes cada una. Para `grade` en `-O1`, la tabla en `.rodata+0x14` lee `1, 2, 3, 4, 4`.

## El emparejador voraz

`match_functions()` ejecuta las etapas en orden. Para cada etapa agrupa las funciones aún sin emparejar en cada lado por la firma de esa etapa y acepta cada valor que tiene exactamente una función en cada lado. El emparejamiento registra la etapa, la calidad de la etapa, cada otra firma que también concuerda y un índice de similitud.

```python
for stage in order:
    for signature, candidates in left_groups.items():
        partners = right_groups.get(signature, [])
        if len(candidates) != 1 or len(partners) != 1:
            continue
        a, b = candidates[0], partners[0]
        agreeing = [s.id for s in STAGES if a.signatures()[s.id] == b.signatures()[s.id]]
        matches.append(Match(a, b, stage, agreeing, radare2_ratio(a.raw, b.raw), data_equal))
```

El orden de la lección ejecuta las cuatro etapas estructurales primero y los nombres al final, así que las etapas estructurales se ponen a prueba y los nombres las califican después. Para `-O1` contra `-O2`:

| Función | Etapa | Firmas coincidentes | Similitud |
|---|---|---|---|
| `percent_change` | bytes exactos | las cinco | 1.000 |
| `grade` | bytes exactos | las cinco | 1.000 |
| `total` | nombre | solo el nombre | 0.171 |
| `grade_label` | bytes exactos | las cinco | 1.000 |

`total` creció de 31 bytes y 13 instrucciones a 140 bytes y 41 instrucciones, porque clang vectorizó el bucle con SSE2 y mantuvo un bucle escalar para el resto. Su forma pasó de cinco bloques y cinco aristas a diez bloques y trece aristas. Nada estructural sobrevive, y solo el símbolo vincula ambas.

Para `-O0` contra `-O1`, el mismo orden produce un emparejamiento erróneo:

| Función en -O0 | Emparejada en -O1 | Etapa | Nombres coinciden |
|---|---|---|---|
| `percent_change` | `grade_label` | forma del grafo de flujo | no |
| `grade` | `grade` | nombre | sí |
| `total` | `total` | nombre | sí |
| `grade_label` | sin emparejar | | |

`percent_change` en `-O0` es un diamante de cuatro bloques: una entrada que bifurca según `before == 0`, dos brazos y un punto de unión que retorna. Su secuencia de grados es `0/2, 1/1, 1/1, 2/0`. `grade_label` en `-O1` tiene `grade` inlined y el mismo diamante alrededor de la comprobación de límites. La forma es única en ambos lados y la regla la acepta. La etiqueta de calidad media es la advertencia, y la etapa de nombres, ejecutada después, lo contradice. El emparejamiento falso también consume `grade_label` en el lado derecho, así que los pares reales `percent_change` y `grade_label` quedan sin emparejar.

El orden BinDiff ejecuta el emparejamiento por nombres como segunda etapa cuando existen nombres reales, y `BINDIFF_ORDER` en el código hace lo mismo. Con ese orden las cuatro funciones `-O0` emparejan sus versiones `-O1` por nombre, que es el resultado que Ghidra reporta abajo. La lección conserva ambos órdenes en la demo para que el fallo sea visible. Una forma de grafo de flujo de cuatro nodos es la forma de cada `if` y `else` que se une antes del retorno.

## Bytes idénticos, operando reubicado

Ghidra aplica las reubicaciones cuando importa un objeto. Su correlador de bytes compara por ello imágenes cargadas, y la lección 36 enmascaró los campos de reubicación por esta razón. `load_image()` reproduce la importación. Recorre las secciones asignadas en orden de cabecera, alinea cada una a su `sh_addralign` y las distribuye desde 0x100000. Luego aplica cada registro: `S + A - P` escrito como un valor con signo de 32 bits para `R_X86_64_PC32` y `R_X86_64_PLT32`, `S + A` como 64 bits para `R_X86_64_64`.

La distribución coincide con Ghidra 12.1.4 en el inicio de cada sección en ambos programas, lo que la suite de pruebas verifica contra la salida capturada de Version Tracking:

| Sección | programa `-O1` | programa `-O2` |
|---|---|---|
| `.text` | 0x100000, 159 bytes | 0x100000, 271 bytes |
| `.rodata` | 0x1000a0 | 0x100110 |
| `.rodata.str1.1` | 0x1000f0 | 0x100160 |

`.text` es 112 bytes más largo en `-O2`, el crecimiento de `total`, así que `.rodata` empieza 0x70 bytes más adelante. `grade` queda en 0x100010 en ambos programas. Su `leaq` en el desplazamiento 0x33 tiene su campo de desplazamiento en 0x36 y termina en 0x3a. El addend de la reubicación 0x10 más el usual 4 pone la tabla en `.rodata+0x14`.

En la imagen `-O1`: `0x1000a0 + 0x14 - 0x10003a = 0x7a = 122`. En la imagen `-O2`: `0x100110 + 0x14 - 0x10003a = 0xea = 234`. Los bytes del campo son `7a 00 00 00` en una imagen y `ea 00 00 00` en la otra. Un byte de 46 difiere, el índice de Levenshtein es 0.978, y la etapa de bytes exactos falla. La etapa de bytes enmascarados pone el campo a cero y pasa. `grade_label` se movió los mismos 0x70 que su tabla, así que sus desplazamientos se mantuvieron iguales y pasa en bytes exactos en ambas vistas.

Ghidra reporta la misma división. Sobre `-O1` contra `-O2`, Exact Function Bytes Match encontró `percent_change` y `grade_label`, Exact Function Instructions Match encontró esos dos más `grade`, y Exact Function Mnemonics Match encontró los mismos tres. El correlador de instrucciones enmascara los operandos, lo que cubre el desplazamiento. La vista de imágenes de la lección da emparejamientos de bytes exactos para exactamente las dos funciones que encontró el correlador de bytes de Ghidra, y concordancia de bytes enmascarados para exactamente las tres que encontró su correlador de instrucciones. La suite de pruebas afirma ambas igualdades.

El texto del proveedor de line-diffs `compare_functions` de rea 6.5.0. En la dimensión de ensamblador adjunta la limitación «la normalización de reubicaciones no está disponible». El cargador y la máscara de esta lección aportan esa normalización.

## Qué mide radiff2

radare2 6.2.4 incluye `radiff2`. Con `-AC` analiza ambos archivos e imprime una fila por función: el tamaño y la dirección a la izquierda, MATCH o UNMATCH, un índice, y el tamaño y la dirección a la derecha. Las filas capturadas para nuestros objetos:

| Par | `percent_change` | `grade` | `total` | `grade_label` |
|---|---|---|---|---|
| `-O0` vs `-O1` | UNMATCH 0.130435 | UNMATCH 0.426829 | UNMATCH 0.106061 | UNMATCH 0.269841 |
| `-O1` vs `-O2` | MATCH 1.000000 | MATCH 1.000000 | UNMATCH 0.171429 | MATCH 1.000000 |
| `-O1` vs `-O1` | MATCH 1.000000 | MATCH 1.000000 | MATCH 1.000000 | MATCH 1.000000 |

El índice en el código fuente de radare2 es `1 - distance / max(len_a, len_b)`, donde la distancia es la distancia de Levenshtein entre las dos huellas de la función y una huella es la concatenación de los bloques básicos de la función en orden de dirección. El umbral de emparejamiento es 0.7. `radare2_ratio()` en `code/main.py` implementa la misma fórmula sobre los bytes crudos de la función y reproduce 0.130435, 0.106061, 0.269841 y 0.171429 con seis decimales.

No reproduce 0.426829 para `grade` en `-O0`. Sobre los 118 bytes de la función el índice es 0.296610. radare2 imprime `118` en la columna de tamaño. Su huella es más corta. Sin reubicaciones aplicadas no puede resolver la tabla de saltos, así que su análisis alcanza el bloque de entrada, el bloque que termina en `jmpq *%rax`, el caso por defecto y el retorno: 82 bytes, los mismos 82 que identificó el descenso recursivo simple de la lección 33. La distancia de Levenshtein entre esos 82 bytes y los 46 bytes en `-O1` es 47, y `1 - 47/82 = 0.426829`. Con `-e bin.relocs.apply=true` radare2 encuentra los 118 bytes e imprime 0.288136, que coincide con el índice de la lección sobre las imágenes reubicadas, donde los cuatro bytes de desplazamiento difieren de los campos a cero del objeto. Dos herramientas solo coinciden cuando comparan los mismos bytes, y la columna de tamaño no dice qué bytes entraron.

`-O` restringe la huella a los bytes de opcode y pone los operandos a cero. Los índices `-O0` versus `-O1` suben a 0.239130, 0.512195, 0.303030 y 0.523810, y `total` en `-O1` versus `-O2` sube a 0.192857. También existen distancias de archivo completo: `-s` (Myers) reporta similitud 0.956 y distancia 162 entre los dos objetos, `-ss` (Levenshtein) 0.927 y 137. Esos números incluyen cabeceras, tablas de símbolos y secciones de reubicación y no dicen nada sobre las funciones.

## Correladores de Version Tracking de Ghidra

La herramienta Version Tracking de Ghidra empareja un programa de origen con un programa de destino mediante correladores. Los correladores de función son Exact Function Bytes Match, Exact Function Instructions Match (operandos enmascarados), Exact Function Mnemonics Match y Duplicate Function Instructions Match (1:N y N:M). Los correladores de datos son Exact, Duplicate y Similar Data Match. Los correladores de símbolo emparejan nombres exactamente, como duplicados o por similitud. Los correladores de referencia usan los emparejamientos aceptados para encontrar más. Las funciones deben estar definidas en el programa de destino, y la longitud mínima de función es 10 bytes por defecto. Auto Version Tracking ejecuta Exact Symbol Name, Exact Data, Exact Function Bytes, Exact Function Instructions, Exact Function Mnemonics, Duplicate Function Instructions, luego un correlador de referencias, y crea emparejamientos implícitos para los aceptados. Un correlador BSim se añadió en 11.2.

La lección capturó los correladores de forma headless. `capture_ghidra_vt.sh` importa los tres objetos en un proyecto y ejecuta `ListVersionTrackingMatches.java`, un script corto que extiende `AbstractGhidraVersionTrackingScript`, abre los programas de origen y de destino por ruta, ejecuta los seis correladores de no-referencia en el orden de Auto Version Tracking e imprime una línea por bloque, función, correlador y emparejamiento. Cada número de esta sección proviene de esos dos archivos de texto.

| Correlador | `-O0` a `-O1` | `-O1` a `-O2` |
|---|---|---|
| Exact Symbol Name Match | 4 funciones | 4 funciones, 5 elementos de datos (`labels.rel`, `.L.str.1` a `.L.str.4`) |
| Exact Data Match | 0 | 0 |
| Exact Function Bytes Match | 0 | 2 (`percent_change`, `grade_label`) |
| Exact Function Instructions Match | 0 | 3 (añade `grade`) |
| Exact Function Mnemonics Match | 0 | 3 |
| Duplicate Function Instructions Match | 0 | 0 |

Cada función cambió entre `-O0` y `-O1`, así que solo los nombres emparejaron, que es el resultado que el emparejador de la lección da en el orden BinDiff. Cada emparejamiento imprimió similitud 1.000 y confianza 10.000. La página de ayuda describe los correladores exactos como similitud 1.0 y confianza 1.0, así que la escala de la confianza impresa es una pregunta abierta que esta lección registra y no resuelve.

Program Differences, bajo Tools, es otra cosa. Compara dos programas con el mismo espacio de direcciones por bytes, etiquetas, unidades de código, referencias, comentarios y funciones en direcciones iguales. Es un diff alineado por dirección y no empareja nada que se haya movido.

## Diaphora y Binary Ninja, según su documentación

Diaphora es un plugin de IDA Pro, publicado por primera vez en 2015 y en la versión 3.4.2 a fecha del 2026-08-18. Es AGPL-3.0 desde la 2.0 y necesita IDAPython, así que corre en IDA Home o IDA Pro y no en IDA Free. Exporta cada base de datos a SQLite y ejecuta sus heurísticas como consultas SQL. Cada heurística tiene un nombre, una categoría Best, Partial o Unreliable, un tipo de índice y banderas opcionales como SAME_CPU o SLOW. Los nombres en el código fuente actual se leen como las etapas de esta lección, con algunas más: Bytes hash, Same address and mnemonics, Same cleaned assembly, Mnemonics small-primes-product, Same nodes, edges, loops and strongly connected components, Topological sort hash, y hashes difusos de pseudocódigo que necesitan el descompilador Hex-Rays. Sus notas de versión muestran la historia del ajuste: las heurísticas lentas solo corren por debajo de unas 2,000 funciones, y «Same graph» pasó a la categoría de no fiable. Ese movimiento es el diamante de cuatro bloques de esta lección, visto a escala.

Binary Ninja 6.0, publicado el 2026-09-03, añadió Binary Similarity como un framework con proveedores y resolvedores. Trae BinDiff como proveedor estructural y WARP para emparejamientos de función exactos que toleran operandos reubicables, y su guía dice usar WARP cuando las funciones coinciden salvo por instrucciones reubicables, y BinDiff cuando siguen relacionadas estructuralmente tras la recompilación. La función está solo en la edición Ultimate. Binary Ninja no tiene instalación por gestor de paquetes aquí y no se ejecutó, así que este párrafo proviene de su documentación y de nada más.

BinDiff en sí es de código abierto desde el 2023-09-25 bajo Apache-2.0, con v8 como la última versión. Necesita un desensamblador y el plugin BinExport, que soporta IDA Pro 9.4 o posterior, Binary Ninja y Ghidra. El camino gratuito para un aprendiz es Ghidra más BinExport más la línea de comandos de BinDiff. La lección no lo ejecutó, y su laboratorio de práctica te pide hacerlo.

## Mismo código, constante distinta

La lección 36 conservó una reconstrucción candidata de `grade` cuya tabla tiene 3 como última entrada, donde la original tiene 4. `grade_case10_wrong.o` tiene los mismos 46 bytes de código que `grade` en `-O1`. El emparejador los empareja por bytes exactos con todas las firmas de acuerdo. La comprobación de la tabla referenciada lee `1, 2, 3, 4, 4` a través de una reubicación y `1, 2, 3, 4, 3` a través de la otra, y reporta `dataEqual: false`. Las otras tres funciones `-O1` quedan sin emparejar a la izquierda, porque el objeto candidato contiene una función.

Esta es la forma del análisis de parches. Un differ de funciones que se detiene en los bytes dice que nada cambió. El Exact Data Match de Ghidra y el emparejamiento por referencias a cadenas de BinDiff existen por la misma razón. La versión de la lección es pequeña: para cada par emparejado, compara los bytes a los que apuntan las reubicaciones de cada función, con el conteo de la comprobación de límites y el ancho de la carga.

## Ejecución simbólica: caminos, condiciones, solvers

King describió la ejecución simbólica en 1976. Las entradas se convierten en símbolos. Cada sentencia actualiza un almacén simbólico. Cada rama añade una condición al camino, y un solver decide si el camino es factible y produce una entrada concreta que lo sigue. Una función con ramas se convierte en un árbol de caminos, y una hoja es un retorno con una condición adjunta.

Baldoni, Coppa, D'Elia, Demetrescu y Finocchi hicieron una revisión del campo en 2018. Su sección 5 nombra la explosión de caminos como el coste central: un ejecutor puede bifurcar en cada rama, así que el conteo de estados puede crecer exponencialmente en el número de ramas, y un bucle cuyo límite depende de una entrada simbólica da un conjunto de caminos no acotado. Las mitigaciones que enumeran son la poda de caminos irrealizables resolviendo en cada rama, los resúmenes para funciones y bucles, la fusión de estados y la subaproximación. La ejecución concolica ejecuta el programa de manera concreta y simbólica a la vez, registra las condiciones a lo largo de la ejecución concreta, niega una y le pide al solver la siguiente entrada. DART (2005), CUTE (2005) y SAGE (2008) son los sistemas nombrados.

KLEE (Cadar, Dunbar, Engler, OSDI 2008) es una máquina virtual simbólica sobre bitcode de LLVM, así que su entrada es la salida de `clang -emit-llvm` y no un binario. Incluye un modelo de entorno POSIX y una biblioteca de repetición (replay). Sobre los 89 programas de GNU coreutils alcanzó 84.5% de cobertura de líneas frente a 67.7% de las pruebas de los desarrolladores y encontró 56 errores graves. KLEE 3.2 se publicó el 2025-12-23 bajo la licencia NCSA, con LLVM 16 recomendado.

angr funciona sobre binarios. `angr.Project` contiene un cargador CLE que mapea el objeto y aplica reubicaciones, un lifter que convierte un bloque en IR VEX (`block.vex`) con pypcode como alternativa, y una fábrica de estados. Un `SimState` contiene registros, memoria y un solver. Un `SimulationManager` hace avanzar stashes de estados llamados `active`, `deadended`, `found`, `avoided` y `errored`, y `explore(find=..., avoid=...)` lo envuelve. En cada paso los motores se ejecutan en orden: failure, syscall, hook, unicorn para datos concretos y VEX como respaldo. claripy es el front end del solver sobre Z3, y en angr 10.0 es una implementación en Rust vendored importada como `from angr import claripy`. angr 10.0.3 se subió el 2026-10-10, es BSD-2-Clause y necesita Python 3.12 o posterior. Z3 5.1.0, publicado el 2026-08-16 bajo MIT, es el solver detrás de angr, Triton y el backend opcional de KLEE.

## Un ejecutor mínimo sobre el IR de la lección 34

El ejecutor en `code/main.py` usa un IR pequeño con las formas de sentencia de la lección 34: `Assign`, `Branch`, `Jump`, `Return`, más el terminador `Switch` que el laboratorio de práctica de la lección 34 pedía. Las expresiones son `Const`, `Var`, `Bin` con un ancho, `Cast`, `Load` de una tabla concreta nombrada, y `Not`. Las cuatro funciones del fixture se elevan a mano al nivel al que la lección 34 llega tras la simplificación, donde el multiply `0x66666667` se ha convertido en `score / 10`, y cada bloque del IR lista las direcciones de instrucción de las que proviene. `check_ir_against_listing()` afirma que las direcciones cubren el listado de la función exactamente una vez.

`grade` en `-O0` en ese IR:

```text
0x30: local_8 = score; local_10 = score / 10 - 6; if (local_10 >u 4) goto 0x9a else 0x62
0x62: switch local_10 -> 0x91, 0x88, 0x7f, 0x76, 0x76
0x76: local_4 = 4; goto 0xa1        0x7f: local_4 = 3; goto 0xa1
0x88: local_4 = 2; goto 0xa1        0x91: local_4 = 1; goto 0xa1
0x9a: local_4 = 0                    0xa1: return local_4
```

Los destinos del switch provienen de `jump_table_targets()`, la misma aritmética de reubicación que la lección 33, así que el IR lee el fixture.

`execute()` mantiene una lista de trabajo de estados de camino. Un estado tiene el bloque actual, la traza de bloques, la lista de condiciones y un entorno que mapea cada variable a una expresión sobre las entradas. `Assign` sustituye el entorno en la fuente y almacena el resultado. `Branch` sustituye en la condición y luego le pregunta al solver dos veces: una con la condición añadida y otra con su negación. El lado que el solver no puede satisfacer se descarta, que es la poda temprana que describe la revisión. `Switch` agrupa las entradas de la tabla por destino y bifurca una vez por destino distinto con la disyunción de las igualdades de las entradas, que es como angr también trata un destino de salto simbólico. `Return` sustituye en el valor y cierra la hoja. Una traza más larga que el límite de pasos marca el camino como truncado y lo detiene.

Sigue a mano el camino hasta `return 4`. La entrada asigna `local_10 = score / 10 - 6`. La condición de la rama `local_10 >u 4` es falsa en este camino, así que la lista de condiciones contiene `!(score / 10 - 6 >u 4)`. Las entradas 3 y 4 del switch apuntan ambas a 0x76, así que la bifurcación hacia 0x76 añade `score / 10 - 6 == 3 || score / 10 - 6 == 4`. El bloque 0x76 asigna `local_4 = 4`, salta a 0xa1, y el retorno se sustituye a `4`. La hoja es el par de esa condición y ese valor.

El solver es `BoundedSearch`. Mantiene un dominio finito por entrada, enumera el producto de los dominios y evalúa cada restricción con semántica de C: envolvimiento de 32 bits, división truncante, comparaciones con signo y sin signo, y desplazamientos aritméticos o lógicos. Una división por cero o un índice de tabla fuera de la tabla hace que esa asignación falle la restricción. Para `score` en -200 a 1200, los cinco caminos de `grade` cuestan 44,460 evaluaciones y unos pocos milisegundos. Resolver cada hoja para el conjunto de entradas da:

| Hoja | Devuelve | Condición | Puntajes en el límite |
|---|---|---|---|
| 0x76 | 4 | `!(q >u 4) && (q == 3 \|\| q == 4)` | 90 a 109, 20 entradas |
| 0x7f | 3 | `!(q >u 4) && q == 2` | 80 a 89, 10 entradas |
| 0x88 | 2 | `!(q >u 4) && q == 1` | 70 a 79, 10 entradas |
| 0x91 | 1 | `!(q >u 4) && q == 0` | 60 a 69, 10 entradas |
| 0x9a | 0 | `q >u 4` | 1,351 entradas, el resto del límite |

`q` representa a `score / 10 - 6`. Las mismas clases salen de `grade` en `-O1`, donde el IR tiene dos caminos, el camino de la tabla que devuelve `lookup_14[q]` y el camino por defecto que devuelve 0, y la pregunta se convierte en una restricción sobre el valor devuelto, porque no hay bloque de caso al que llegar. La tabla `lookup_14` se lee del `.rodata` del objeto en 0x14.

El límite es la frontera del método. Una búsqueda acotada es completa dentro de su dominio y silenciosa fuera de él. Dentro de -200 a 1200, ningún puntaje de 60 a 109 devuelve 0 y ningún puntaje de 110 o más devuelve un valor distinto de cero. z3 prueba ambas afirmaciones para los 2^32 puntajes, y la siguiente sección muestra dónde los dos métodos devuelven testigos distintos.

## Explosión de caminos medida

`total` en `-O1` es el bucle de la lección 33: una prueba sobre `count`, un cuerpo de bucle que suma `values[rdx]` e incrementa `rdx`, y un `jne` de vuelta al cuerpo mientras `rdx != rcx`. En el IR `rcx` es `zext64(count)` y `rdx` empieza en 0. Cada pasada por la arista de retroceso bifurca según `rdx != count` con `rdx` una constante, así que el camino para `count = c` ejecuta el cuerpo `c` veces y sale. Con `count` acotado a 0 a 2, el ejecutor encuentra 3 caminos. Con 0 a 4 encuentra 5, y con 0 a 8 encuentra 9. Cada camino devuelve la suma triangular de su conteo: (0, 0), (1, 1), (2, 3), hasta (8, 36). angr reporta 3, 5 y 9 estados deadended y los mismos nueve pares de conteo y suma en los tres niveles de optimización, incluido `-O2`, cuyo bucle vectorizado necesita un conteo de al menos 8 y por tanto nunca cambia el número de caminos en este rango.

Sin límite el ejecutor nunca termina, porque cada conteo de iteraciones es un camino factible más. El tope de la lección de 24 bloques por camino, ejecutado con `count` hasta 64, devuelve 22 caminos, trunca 2 y nunca inicia los otros 41 de los 65 que existen. El reporte da esos tres números. El coste de resolución también crece: 33 evaluaciones con límite 2, 115 con 4, 531 con 8 y 6,900 para la corrida con tope.

## angr y z3 ante las mismas preguntas

`capture_angr.py` ejecutó angr 10.0.3 sobre los tres objetos. CLE cargó cada objeto reubicable con el backend ELF en 0x400000, aplicó 13 reubicaciones para `-O0` y 8 para los demás, y resolvió los cuatro símbolos. Para `grade` con un argumento simbólico de 64 bits, `run()` terminó con 5 estados deadended en `-O0` y 2 en `-O1` y `-O2`, en 0.475, 0.408 y 0.318 segundos. Añadiendo `eax == v` a cada estado deadended y pidiéndole al solver el mínimo y el máximo con signo se obtuvo 60 a 69, 70 a 79, 80 a 89 y 90 a 109 para `v` de 1 a 4 en cada nivel, y -2147483648 a 2147483647 para 0. Ambas comprobaciones cruzadas fueron unsat.

La forma de alcanzar un bloque usó CFGFast sobre `grade` en `-O0`, que lista los ocho bloques que la lección 33 encontró, y luego `explore(find=0x400076)` para el bloque que almacena 4. Encontró un estado con tres aún activos en 0.47 segundos, con un mínimo de 90 y un máximo de 109 sobre el argumento y muestras 91, 93, 94, 97 y 101.

Para `percent_change`, dos estados deadended con las restricciones `before[31:0] != 0` y `before[31:0] == 0`. Al pedirle al estado distinto de cero `eax == 50` se obtuvo `before = 21055744, after = 332315210` en `-O0`, `40566804, 834296877` en `-O1` y `-24484867, 993934694` en `-O2`. La búsqueda acotada en -16 a 16 responde `before = -10, after = -15`. z3, con la misma pregunta sobre el listado de la lección 34, responde `before = -25092599, after = 305712160`. La suite de pruebas evalúa los cinco pares con el evaluador del IR y cada uno da 50. Un modelo prueba que existe una entrada. No es la entrada, y tres herramientas correctas dieron tres distintas.

`capture_z3.py` modela el listado `-O1` de `grade` en vectores de bits de 32 bits con el multiply, los dos shifts y la tabla, y hace cuatro preguntas más. El listado difiere del `switch` del código fuente para algún puntaje de 32 bits: unsat en 0.068 segundos, así que la función compilada es igual al código fuente en las 2^32 entradas. El listado difiere de la reconstrucción de umbrales de la lección 36: sat en el puntaje 706346536, donde `score / 10` es 70634653 y el switch cae al caso por defecto mientras los umbrales devuelven 4. La misma diferencia restringida a 0 a 109: unsat, razón por la que la cuadrícula de la lección 36 no pudo verla. Para `percent_change`, `before == 3` con resultado -133 es sat con `after = 1073741823`, la celda de desbordamiento de la lección 36, y la búsqueda acotada encuentra un segundo testigo dentro de su dominio, `after = -1`, donde `(-1 - 3) * 100 / 3` trunca a -133 sin ningún desbordamiento.

## Constrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution
python3 code/main.py
```

La salida es un único reporte JSON. `diffs` contiene los emparejamientos de archivo objeto e imagen cargada para `-O0` contra `-O1` y `-O1` contra `-O2`, más el par `-O0` en el orden BinDiff. `toolComparison` pone la etapa de la lección junto al veredicto y el índice de radiff2, y los correladores de Ghidra para cada función. `patch` es el caso `grade_case10_wrong.o`. `radare2Ratios` reproduce los números de radiff2, `gradeRelocationCase` muestra la distribución y los dos desplazamientos, y `symbolic` contiene los caminos, las clases y los conteos de explosión.

Lee `code/main.py` en este orden:

1. `ElfObject` lee secciones, símbolos y registros `.rela.*`. `parse_listing()` lee el texto `llvm-objdump`.
2. `jump_table_targets()` y `build_cfg()` dan los bloques alcanzables y las aristas tipadas. `FunctionRecord.signatures()` construye las cinco firmas.
3. `load_image()` distribuye las secciones asignadas y aplica `S + A - P` y `S + A`.
4. `match_functions()` es el emparejador por etapas. `levenshtein()` y `radare2_ratio()` dan la similitud.
5. `parse_radiff2()` y `parse_ghidra_vt()` leen las salidas de las herramientas capturadas para la comparación.
6. `evaluate()`, `substitute()` y `BoundedSearch` son la semántica de expresiones y el solver.
7. `execute()` enumera caminos. `solve_returns()` le pide a cada hoja un conjunto de entradas.
8. `grade_ir_o0()`, `grade_ir_o1()`, `percent_change_ir_o1()` y `total_ir_o1()` son las elevaciones manuales con sus direcciones de instrucción.

Existen tres comandos más. `python3 code/main.py diff A.o B.o` hace diff de dos objetos cuyos listados están junto a ellos, y `--image` hace diff de sus imágenes cargadas. `python3 code/main.py paths grade O0` imprime los caminos y clases de una función, `paths total 8` el bucle con un límite. `python3 code/main.py figure-data` imprime los datos que incrusta la figura interactiva.

## Úsalo

Usa el differ y el ejecutor en este orden sobre dos compilaciones de tu propio programa.

1. Captura un listado para cada objeto y deja que `function_record()` lo verifique contra los bytes. Arregla el listado antes que cualquier otra cosa.
2. Haz diff de los archivos objeto primero. Lee la etapa de cada emparejamiento y trata los emparejamientos por forma del grafo de flujo como sugerencias hasta que una segunda firma coincida.
3. Haz diff de las imágenes cargadas. Una función que baja de bytes exactos a bytes enmascarados se movió respecto a sus datos, y la aritmética de desplazamientos nombra la sección que se movió.
4. Para cada emparejamiento, compara las tablas referenciadas. Mismo código con constantes distintas es una función modificada.
5. Ejecuta la etapa de nombres y compara. Cuando la compilación tiene símbolos, ejecuta el orden BinDiff y usa el resultado estructural solo para calificar las etapas.
6. Cuando una herramienta reporta un índice, averigua qué bytes entraron en él antes de compararlo con el tuyo.
7. Para la función cuyas entradas quieres, escribe el IR con una dirección por sentencia, ejecuta `execute()` con un límite en cada contador de bucle simbólico y resuelve cada hoja. Reporta el límite junto con el resultado.
8. Ejecuta la misma consulta a través de angr o z3 cuando estén disponibles y compara los límites de las clases. Una muestra es un modelo.

## Laboratorio interactivo

### Laboratorio A: cinco firmas a mano

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution/code
python3 -q
```

Ejecuta:

```python
from main import *
grade = {r.name: r for r in fixture_records("ledger-x86_64-O1.o")}["grade"]
grade.raw.hex(" ")
grade.masked_bytes() == grade.raw
grade.mnemonics
grade.cfg_shape()
grade.signatures()
```

Anota los cuatro bytes en el desplazamiento 0x26 de la función antes de imprimir `grade.raw`. Luego ejecuta las mismas líneas sobre `grade` desde `ledger-x86_64-O0.o` y cuenta las aristas `table` en `grade.edges`.

### Laboratorio B: mira cómo la reubicación rompe el hash de bytes

```python
case = grade_relocation_case()
case["layout"]
case["displacements"], case["rodataShift"]
case["objectBytesEqual"], case["imageBytesEqual"], case["maskedImageBytesEqual"]
```

Calcula `0x100110 + 0x14 - 0x10003a` en papel antes de leer `displacements`. Luego cambia la base en `load_image()` a 0x400000 y confirma que los desplazamientos no cambian, porque ambos operandos se mueven juntos.

### Laboratorio C: el emparejamiento falso y el orden que lo evita

```python
report = diff_fixtures("ledger-x86_64-O1.o", "ledger-x86_64-O2.o")
[(m.left.name, m.right.name, m.stage) for m in report.matches]
report = diff_fixtures("ledger-x86_64-O0.o", "ledger-x86_64-O1.o")
[(m.left.name, m.right.name, m.stage, m.names_agree) for m in report.matches]
report = diff_fixtures("ledger-x86_64-O0.o", "ledger-x86_64-O1.o", stages=BINDIFF_ORDER)
[(m.left.name, m.right.name, m.stage) for m in report.matches]
```

Imprime `records(...)["percent_change"].cfg_shape()` para `-O0` y `grade_label` para `-O1` y lee las dos secuencias de grados. Luego escribe una sexta etapa que haga hash de los mnemónicos ordenados, de modo que el orden ya no importe, y ve si los separa.

### Laboratorio D: caminos y el límite

```python
report = grade_paths("O0")
[(p["trace"], p["condition"], p["returns"]) for p in report["paths"]]
report["returns"]["4"]
total_paths(2), total_paths(4), total_paths(8)
total_paths(64, step_limit=24)["truncated"]
```

Cambia `SCORE_DOMAIN` a `range(0, 110)` y vuelve a ejecutar `grade_paths("O0")`. La clase de 0 se reduce a 60 entradas y las dos comprobaciones cruzadas siguen cumpliéndose. Luego fija el dominio en `range(90, 100)` y mira qué hojas no tienen modelo alguno.

## Laboratorio de práctica

Ejecuta BinDiff sobre los fixtures y compáralo con los tres resultados que ya tienes.

Requisitos:

- Instala la extensión BinExport en Ghidra 12.1.4 y exporta los tres programas ledger. Registra la etiqueta de versión de BinExport y la versión de Ghidra.
- Instala la línea de comandos de BinDiff 8 y produce los resultados `-O0` versus `-O1` y `-O1` versus `-O2` con la opción de solo similitud.
- Captura la similitud y la confianza por función en `code/fixtures/` con los comandos exactos que están en `build_fixtures.sh`.
- Extiende `tool_comparison()` con una columna `bindiff` y añade una prueba que compare el conjunto emparejado de BinDiff en `-O1` versus `-O2` con el conjunto de bytes enmascarados de la lección.
- Escribe un párrafo que nombre el algoritmo que BinDiff usó para `grade` y si comparó imágenes cargadas.

El éxito significa que la demo imprime cuatro columnas de herramientas por función y que la nueva prueba enuncia una igualdad o una diferencia explicada.

## Artefacto de la lección

Esta lección incluye `outputs/skill-binary-diffing-and-symbolic-execution.md`. Úsalo para convertir dos compilaciones y una función en un diff por etapas con una calidad declarada por emparejamiento, una explicación de cada función sin emparejar o cambiada, y un reporte de caminos con un conjunto de entradas resuelto por hoja y el límite que lo produjo.

## Verifícalo

Ejecuta la demo y la suite:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

La verificación debe probar:

- las tablas de símbolos dan las cuatro funciones con tamaños 46, 118, 66, 39 en `-O0`, 16, 46, 31, 63 en `-O1` y 16, 46, 140, 63 en `-O2`
- los registros `.rela.text` del objeto `-O1` se describen tal como los imprime `llvm-objdump -r`
- cada instrucción listada cae dentro de la extensión de su símbolo y sus bytes coinciden con el objeto, y un byte cambiado lanza un error
- `total` en `-O1` tiene cinco bloques, cinco aristas y un bucle sobre el mismo nodo, y su cadena de forma es determinista
- `grade` en `-O0` recupera cinco destinos de tabla de saltos desde `.rela.rodata` y tiene ocho bloques y once aristas
- sin la tabla, `grade` en `-O0` alcanza 82 bytes en cuatro bloques
- `percent_change` en `-O0` y `grade_label` en `-O1` tienen la misma forma de cuatro bloques
- los hashes exactos y enmascarados coinciden en cada función de un objeto reubicable
- `-O1` y `-O2` comparten bytes para tres funciones, `-O0` y `-O1` no comparten ninguno
- la tabla referenciada de `grade` lee `1, 2, 3, 4, 4` y la del candidato lee `1, 2, 3, 4, 3`
- el cargador coloca `.text`, `.rodata` y `.rodata.str1.1` donde Ghidra los colocó en ambos programas
- `R_X86_64_PC32` se escribe como `S + A - P` y da un desplazamiento de 122, y las entradas `R_X86_64_64` en `.data` reciben direcciones de cadenas
- los bytes de `grade` coinciden en los objetos y difieren en las imágenes por un corrimiento de 0x70, y el enmascaramiento restaura el emparejamiento
- `-O1` versus `-O2` empareja tres funciones por bytes exactos y `total` por nombre; la vista de imágenes empareja `grade` por bytes enmascarados con similitud 1 - 1/46
- el orden de la lección produce un emparejamiento falso por forma del grafo de flujo en `-O0` versus `-O1`, y el orden BinDiff empareja los cuatro por nombre
- el candidato de parche empareja en bytes y falla en los datos referenciados
- el índice de Levenshtein reproduce 0.130435, 0.106061, 0.269841, 0.171429, 0.426829 sobre 82 bytes, y los índices de bytes reubicados que radiff2 imprime con las reubicaciones aplicadas
- el conjunto MATCH de radiff2 es igual a la etapa de bytes exactos, y los correladores de bytes e instrucciones de Ghidra son iguales a los conjuntos exacto y enmascarado de la vista de imágenes
- Ghidra encontró solo nombres en `-O0` versus `-O1`, con similitud 1.0 y confianza 10.0 en cada emparejamiento
- el IR elevado a mano cubre cada instrucción listada una vez, y el evaluador sigue la semántica de C
- `grade` tiene cinco caminos en `-O0` con las condiciones del switch y dos en `-O1` con las mismas clases
- las clases acotadas 60 a 69, 70 a 79, 80 a 89, 90 a 109 son iguales a las de angr en los tres niveles y a las de z3, con 5 y 2 estados deadended y el rango de alcanzar un bloque de 90 a 109
- las dos comprobaciones cruzadas no tienen modelo en el límite, ni en angr, ni en z3, y z3 prueba que el listado es igual al switch del código fuente
- cada modelo `percent_change` de la búsqueda acotada, de angr y de z3 se evalúa al valor solicitado
- `total` da 3, 5, 9 caminos con las sumas triangulares, igual que angr, y el tope de pasos devuelve 22 y trunca 2
- los datos de la figura llevan ambas vistas, los números de reubicación y cinco hojas con sus conjuntos de entradas, y el módulo del sitio incrusta los mismos datos

## Modos de fallo en producción

| Fallo | Lo que la herramienta débil reporta | Lo que el análisis debe probar |
|---|---|---|
| Hash de bytes sobre una imagen cargada | «grade modificado» entre dos compilaciones con código idéntico | El desplazamiento del campo, los dos desplazamientos y el corrimiento de sección; el hash enmascarado coincide |
| Hash enmascarado sobre un objeto reubicable | «el enmascaramiento no hizo ninguna diferencia» | Los campos ya estaban a cero; los registros de reubicación y las constantes referenciadas llevan el cambio |
| Solo la forma del grafo de flujo | Un par confiado de funciones sin relación | Una segunda firma coincide, o los nombres contradicen y el emparejamiento se descarta |
| Nombres antes de estructura en una compilación stripped | Nada empareja | Las etapas estructurales con sus calidades, y la lista de lo no emparejado |
| Un índice comparado entre herramientas | «radiff2 dice 0.43 y la lección dice 0.30» | Qué bytes usó cada lado como huella; 82 bytes sin reubicaciones, 118 con |
| Mismo código, constante distinta | «emparejamiento exacto» | La tabla leída a través de la reubicación y la comprobación de límites |
| Un modelo reportado como la entrada | «el puntaje es 90» | La clase 90 a 109 con su conteo, y el límite dentro del cual se encontró |
| Búsqueda acotada reportada como unsat | «ninguna entrada da -133» | Unsat solo dentro del límite; z3 encuentra 1073741823 fuera de él |
| Bucle simbólico sin límite | Un timeout | El límite o el tope, los caminos devueltos, los truncados y los nunca iniciados |
| Herramienta cerrada descrita como ejecutada | Números sin captura | Un archivo de captura con el comando y la versión, o una frase que diga «solo documentación» |

## Regla operativa

Empareja con una firma a la vez, acepta solo valores únicos en ambos lados, y conserva la etapa y su calidad junto con el emparejamiento. Haz diff de los objetos y de las imágenes cargadas y explica cada función que cambie de etapa entre ambos. Enumera caminos con un solver en cada rama, acota cada bucle simbólico y reporta un conjunto de entradas con su límite. Un solo modelo sin límite es una muestra.

## Lecturas complementarias

- [Conceptos de BinDiff: estrategia de emparejamiento, algoritmos y calificaciones de calidad](https://github.com/google/bindiff/blob/main/docs/concepts.md)
- [Repositorio de BinDiff y la versión de código abierto v8](https://github.com/google/bindiff/releases/tag/v8)
- [README de BinExport: exportadores para IDA Pro, Binary Ninja y Ghidra](https://github.com/google/binexport)
- [Flake, «Structural Comparison of Executable Objects» (DIMVA 2004) y Dullien, Rolles, «Graph-based comparison of Executable Objects» (SSTIC 2005), distribuidos en el repositorio de BinDiff](https://github.com/google/bindiff/tree/main/docs/papers)
- [README de Diaphora y código fuente de las heurísticas](https://github.com/joxeankoret/diaphora)
- [Página de ayuda de los correladores de Version Tracking de Ghidra](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/VersionTracking/src/main/help/help/topics/VersionTrackingPlugin/VT_Correlators.html)
- [Página de ayuda de Auto Version Tracking de Ghidra](https://www.ghidradocs.com/11.0_PUBLIC/help/VersionTracking/help/topics/VersionTrackingPlugin/VT_AutoVT.html)
- [Versión 12.1.4 de Ghidra](https://github.com/NationalSecurityAgency/ghidra/releases)
- [Notas de la versión Binary Ninja 6.0 «Krypton»](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html) y [Guía de usuario de Binary Similarity](https://docs.binary.ninja/guide/similarity.html)
- [Libro de radare2: radiff2](https://book.rada.re/tools/radiff2/intro.html) y [código fuente de radare2 6.2.4](https://github.com/radareorg/radare2/releases/tag/6.2.4)
- [King, «Symbolic execution and program testing» (CACM 1976)](https://dl.acm.org/doi/10.1145/360248.360252)
- [Baldoni et al., «A Survey of Symbolic Execution Techniques» (ACM Computing Surveys 2018)](https://dl.acm.org/doi/10.1145/3182657)
- [Cadar, Sen, «Symbolic execution for software testing: three decades later» (CACM 2013)](https://dl.acm.org/doi/10.1145/2408776.2408795)
- [Cadar, Dunbar, Engler, «KLEE: Unassisted and Automatic Generation of High-Coverage Tests for Complex Systems Programs» (OSDI 2008)](https://www.usenix.org/legacy/events/osdi08/tech/full_papers/cadar/cadar.pdf) y [versión KLEE 3.2](https://github.com/klee/klee/releases/tag/v3.2)
- [Shoshitaishvili et al., «SoK: (State of) The Art of War: Offensive Techniques in Binary Analysis» (IEEE S&P 2016)](https://oaklandsok.github.io/papers/shoshitaishvili2016.pdf)
- [Documentación de angr: carga, gestores de simulación y el pipeline de simulación](https://docs.angr.io/en/latest/core-concepts/toplevel.html) y [angr 10.0.3 en PyPI](https://pypi.org/project/angr/)
- [Versión 5.1.0 de Z3](https://github.com/Z3Prover/z3/releases/tag/z3-5.1.0)
- [Biblioteca de análisis dinámico de binarios Triton](https://github.com/JonathanSalwan/Triton)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, Tabla 4.9: Tipos de reubicación](https://gitlab.com/x86-psABIs/x86-64-ABI)