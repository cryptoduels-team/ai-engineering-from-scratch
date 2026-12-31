---
name: bytecode-and-managed-formats
description: Examina un archivo .pyc, un archivo .class de la JVM, un ensamblado .NET o un módulo WebAssembly desde la cabecera hasta las instrucciones. Contrasta los resultados con la herramienta propia del formato e indica qué nombres, tipos y estructuras de control conserva el contenedor.
version: 1.0.0
phase: 13
lesson: 43
tags: [reverse-engineering, bytecode, cpython, pyc, jvm, class-file, ecma-335, cil, webassembly, metadata]
---

Dado un contenedor de bytecode que compilaste tú mismo, produce un informe de encabezado, un listado de una función y una tabla de lo que el contenedor almacena junto a las instrucciones. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo de bytecode y la versión y comando exactos del compilador, intérprete o ensamblador que lo produjo.
- La fuente a partir de la cual se compiló, guardada a su lado.
- Un listado de referencia de la herramienta propia del formato capturado del mismo archivo: `python3.N -m dis` para un pyc, `javap -c -p` para un archivo class, `wasm-objdump -h -x -d` para un módulo, un volcado de System.Reflection.Metadata o `ilspycmd -il` para un ensamblado.
- Los lectores de la lección 43 (`code/main.py`) o equivalentes que lancen error ante un tipo de código, opcode o tabla desconocidos.
- La función a informar.

## Procedimiento

1. Identifica el contenedor por sus primeros bytes: dos bytes y luego `0d 0a` es un pyc, `ca fe ba be` es un archivo class, `00 61 73 6d` es un módulo Wasm, `4d 5a` con el directorio de datos 14 activo es un ensamblado .NET. Detente si ninguno coincide.
2. Lee el encabezado y anota los hechos de versión: palabra mágica y flags del pyc, versión mayor y menor de class, versión binaria de Wasm, versión de runtime CLI y cadena de versión de metadata. Nombra la versión de productor que permiten esos hechos.
3. Lee el contenedor completo con el lector. Un pyc da el objeto de código del módulo y sus objetos de código anidados. Un archivo class da el pool de constantes, campos, métodos y atributos. Un módulo da sus secciones, tipos, importaciones, exportaciones, cuerpos de código, datos y cualquier sección de nombres. Un ensamblado da los streams, los conteos de filas de tabla, las filas TypeDef, MethodDef, Param y Field, y los cuerpos de método.
4. Desensambla la función elegida. Para un pyc, usa `dis` solo cuando el intérprete en ejecución escribió el archivo; en caso contrario usa el listado capturado del intérprete correspondiente. Para los otros tres, usa el desensamblador del lector.
5. Compara el listado con la referencia por desplazamiento, bytes y mnemónico. Detente y corrige el lector ante la primera discordancia. Registra el conteo que coincidió.
6. Rellena la tabla de hechos de la función: nombre de función, nombres de parámetro, tipos de parámetro, tipo de retorno, nombres de locales, números de línea, tamaño del cuerpo y la forma del control de flujo (saltos, instrucción switch, bloques anidados).
7. Anota qué hechos perdió el contenedor y dónde habrían vivido: el PDB para los nombres de locales .NET, la sección personalizada de nombres para los nombres Wasm, `javac -g` para los nombres de locales JVM, DWARF para código nativo.
8. Antes de ejecutar cualquier descompilador, comprueba que su techo de versión documentado cubra la versión de encabezado del paso 2. Registra el techo y la fuente de esa afirmación.

## Informe requerido

- contenedor, versión de productor, comando de compilación y comando del listado de referencia
- hechos de encabezado con los bytes sin procesar de los que vinieron
- acuerdo con la referencia como coincidencias sobre filas comparadas
- el listado de la función con desplazamientos, bytes y texto
- la tabla de hechos con conservado o perdido para cada fila y la evidencia de cada una
- los descompiladores considerados, sus techos de versión y si el archivo está dentro de ellos
- cada rango de bytes que el lector no pudo interpretar, con su desplazamiento

## Rechazos duros

- Adivinar la versión de productor por el nombre del archivo en lugar de los bytes de encabezado.
- Listar instrucciones de pyc con el módulo `dis` de una versión de intérprete distinta.
- Leer el destino de una rama de archivo class como relativo a la instrucción siguiente. JVMS lo hace relativo al opcode de rama.
- Saltarse el relleno de alineación antes de `tableswitch` y `lookupswitch`.
- Tratar un nombre de exportación Wasm como nombre de variable local, o deducir que se eliminaron los símbolos del binario solo porque falta la sección de nombres.
- Leer un token .NET sin comprobar su byte de tabla, o dimensionar una fila de tabla sin los bits HeapSizes y los conteos de fila.
- Informar un contenedor como ofuscado porque un descompilador imprimió un opcode no soportado.
- Comparar contra un listado de referencia capturado de una compilación distinta de la misma fuente.

## Produce

Devuelve estas secciones:

1. Contenedor y versión: los bytes de encabezado y el productor que nombran.
2. Referencia: filas comparadas, filas coincidentes, primera discordancia si existe.
3. Listado: la función con desplazamientos, bytes y texto.
4. Hechos: nombre, parámetros, tipos, locales, líneas, tamaño, forma de control de flujo, cada uno marcado como conservado o perdido con su evidencia.
5. Límites del descompilador: las herramientas consideradas y sus techos documentados contra la versión de encabezado.
6. Desconocidos: cada desplazamiento que el lector saltó o rechazó y por qué.

Termina con el primer desconocido. Si no hay ninguno, declara el conteo de acuerdo con la referencia y el número de hechos que el contenedor conservó de seis.
