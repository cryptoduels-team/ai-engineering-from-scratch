---
name: lifting-to-pseudocode
description: Eleva una función compilada a pseudocódigo con una derivación por cada línea, y luego lo reconcilia con el texto del descompilador.
version: 1.0.0
phase: 13
lesson: 34
tags: [reverse-engineering, decompilation, ir, ssa, structuring, ghidra, rea]
---

Dada una función en un archivo de objeto o ejecutable que compilaste o estás autorizado a analizar, produce dos cosas. Primero, pseudocódigo donde cada línea se remonta a instrucciones. Segundo, una tabla de diferencias contra la salida del descompilador. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo destino, su SHA-256, el compilador y los flags que lo produjeron, y la autorización escrita para analizarlo.
- El nombre de la función o la dirección de entrada y la sección que la contiene.
- Un desensamblado de referencia de `llvm-objdump -d -r` o la vista de instrucciones del descompilador.
- Los registros de reubicación que aplican al cuerpo de la función.
- La convención de llamada del destino (System V AMD64 psABI sección 3.2.3 para objetos x86-64 Linux).
- El texto del descompilador para la misma función, con el nombre y la versión del proveedor, por ejemplo Ghidra 12.1.4 a través de rea 6.5.0.
- El código fuente de la función cuando el destino es tu propio fixture, para la comparación de comportamiento.

## Procedimiento

1. Decodifica la función desde su primer byte hasta el siguiente inicio de función. Compara cada instrucción con el desensamblado de referencia por dirección, bytes y texto. Detente ante la primera discordancia.
2. Divide las instrucciones en bloques básicos en los destinos de salto y después de cada salto o retorno. Registra sucesores y predecesores. Calcula los dominadores inmediatos en postorden inverso.
3. Eleva cada instrucción a sentencias IR. Modela las instrucciones que fijan flags como escrituras a una variable `flags` y cada salto condicional como una lectura de ella. Mantén el puntero de pila y el puntero de marco fuera del IR y convierte los slots de marco en locales nombrados.
4. Resuelve cada operando relativo a RIP mediante su reubicación: target = símbolo + addend + la distancia desde el campo de desplazamiento hasta el fin de la instrucción. Nombra el destino por sección y desplazamiento.
5. Toma los parámetros de la convención de llamada. Un registro en la secuencia de argumentos que se lee antes de cualquier escritura es un parámetro. El registro más alto de ese tipo fija la cuenta. Nunca tomes un registro callee-saved como parámetro.
6. Construye SSA: coloca funciones phi en la frontera de dominancia iterada de las definiciones de cada variable y luego renombra con un recorrido del árbol de dominadores. Registra el ancho de cada definición.
7. Simplifica: pliega códigos de condición contra `cmp` y `test`, pliega casts, convierte cargas escaladas en accesos a elementos y reconoce el idioma de división por multiplicación y desplazamiento solo cuando el multiplicador iguala el techo de una potencia de dos sobre el divisor y se cumple la cota de error.
8. Sustituye un valor en su único uso cuando el uso esté en el mismo bloque y no haya un store o una llamada entre ellos. Sustituye constantes en cualquier lugar excepto en una phi. Elimina definiciones sin usos y sin efecto secundario. Repite hasta que nada cambie.
9. Coalesce cada phi con sus argumentos en una variable. Da a las variables nombres que muestren el registro o slot del que vinieron. Infiere `int` o `long` a partir del ancho y un tipo puntero a partir del uso como base de carga escalada, y comparte el tipo a lo largo de las copias.
10. Estructura: usa el post-dominador inmediato como unión de un condicional. Emite `if`, `if` con `else` o un retorno temprano. Detecta bucles por aristas de retorno. Emite `while` cuando sale el encabezado y `do while` cuando sale el latch. Informa un salto indirecto como no resuelto en lugar de adivinar destinos.
11. Compila el pseudocódigo con el triple del destino y `-Wall -Werror`. Cuando la fuente está disponible, compila la fuente y el pseudocódigo en programas separados con un mismo driver y compara sus salidas sobre una rejilla de entradas.
12. Coloca el texto del descompilador junto al pseudocódigo. Para cada línea que difiera, escribe la instrucción que explica la diferencia, o escribe que la diferencia es una conjetura del descompilador sin instrucción detrás.

## Matriz requerida

Para cada función, informa:

- nombre de función, rango de direcciones, número de instrucciones, número de bloques y número de phi
- acuerdo del decodificador con el desensamblado de referencia: cada instrucción o la primera dirección que difiere
- cada parámetro con su registro, ancho y tipo inferido
- cada lectura de tabla con su reubicación, desplazamiento de sección, ancho de elemento y la cota que fijó su longitud
- cada idioma reconocido, con la aritmética que lo justifica
- cada estructura emitida (if, if-else, retorno temprano, while, do while, salto indirecto no resuelto)
- resultado de compilación y resultado de comparación de comportamiento con la rejilla de entradas usada
- la tabla de diferencias contra el descompilador: línea, nuestro texto, su texto, instrucción o conjetura

## Rechazos duros

- Confiar en la firma, el tipo de retorno o la cuenta de parámetros de un descompilador sin comprobar las lecturas y escrituras de registro detrás.
- Tomar un registro callee-saved o un registro escrito primero dentro de la función como parámetro.
- Plegar una multiplicación y desplazamiento en una división sin comprobar el multiplicador y la cota de error.
- Adivinar los destinos de un salto indirecto a partir del código cercano.
- Leer una tabla más allá de la siguiente dirección referenciada o del fin de la sección.
- Sustituir un valor cargado a través de un store o una llamada.
- Emitir `goto` para una forma que cubre un `if`, `while` o `do while`.
- Declarar correcto el pseudocódigo porque compila. Compilar prueba la sintaxis, la comparación de comportamiento prueba la semántica.
- Aceptar la edición de un modelo de refinamiento que reemplace un desconocido visible por un campo, tipo, callee o guarda inventados.
- Analizar software que no te pertenece o que no estás autorizado a analizar.

## Produce

Devuelve estas secciones:

1. Destino: archivo, SHA-256, compilador, flags, autorización.
2. Acuerdo del decodificador: número de instrucciones y resultado de la comparación de referencia.
3. Grafo: bloques, sucesores, dominadores inmediatos, bucles.
4. IR y SSA: los listados de sentencias con versiones y funciones phi.
5. Pseudocódigo: el texto estructurado con sus definiciones de datos.
6. Tipos: cada parámetro, local y tipo de retorno con la evidencia de cada uno.
7. Comparación con el descompilador: la tabla de diferencias con la instrucción o conjetura de cada línea.
8. Prueba: resultado de compilación y comparación de comportamiento sobre la rejilla de entradas.
9. Desconocidos: saltos no resueltos, reubicaciones no aplicadas, tipos que el código de máquina no puede fijar.

Termina con la primera línea del texto del descompilador que ninguna instrucción respalda. Si todas las líneas están respaldadas, declara la rejilla de entradas que probó el comportamiento igual.
