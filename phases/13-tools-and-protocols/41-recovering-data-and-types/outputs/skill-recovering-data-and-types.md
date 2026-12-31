---
name: recovering-data-and-types
description: Convierte un listado de desensamblado y una compilación de depuración opcional en un diseño de struct con evidencia por campo, un stride con sus fuentes, una comparación contra DWARF y una lista de lo que quedó desconocido.
version: 1.0.0
phase: 13
lesson: 41
tags: [reverse-engineering, x86-64, types, structs, dwarf, system-v-abi, itanium-abi, vtables]
---

Dado un objeto x86-64 que compilaste tú mismo, su listado `llvm-objdump -d -r` y las funciones que reciben un puntero al tipo bajo estudio, produce el diseño de campos que las instrucciones prueban, el stride que los bucles prueban, la comparación con el diseño DWARF cuando existe una compilación `-g`, y los nombres y calificadores que ninguna instrucción puede suministrar. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo de objeto, el compilador y comando exactos que lo produjeron y el texto de `llvm-objdump -d -r` capturado del mismo objeto.
- Los nombres de las funciones cuyo primer parámetro apunta al tipo, o los sitios de llamada que le pasan un objeto.
- Cuando estén disponibles, una compilación `-g` de la misma fuente y su texto `llvm-dwarfdump --debug-info`.
- Para un objeto C++, la tabla de símbolos y los registros de reubicación de las secciones `.data.rel.ro.*` que contienen las vtables.
- La pasada y el lector de la lección 41 (`code/main.py`) o un equivalente que registre la instrucción detrás de cada campo.

## Procedimiento

1. Analiza el listado en funciones. Adjunta cada línea de reubicación a la instrucción de arriba, de modo que las llamadas lleven el nombre de su callee.
2. Ejecuta el rastreo hacia adelante sobre cada función con los registros de argumento de System V sembrados como punteros. Registra cada operando de memoria cuya base contiene un puntero como un acceso con raíz, desplazamiento, ancho, tipo, signo y flag de almacén. Registra los incrementos de 64 bits, las ramas hacia atrás como bucles y los valores de argumento en cada llamada.
3. Para cada bucle, agrupa accesos del mismo ancho a través de un registro base. Si los desplazamientos están a `d` de distancia y el paso del bucle es `k * d` con `k` desplazamientos distintos, pliégualos sobre un solo desplazamiento y registra `unrolled`. No confíes en ningún desplazamiento más allá del stride antes de este paso.
4. Recoge evidencia de stride de todo tipo: escalas de índice de desplazamientos y multiplicaciones, pasos de bucle, deltas de desplazamiento y desplazamientos de elemento en sitios de llamada. El stride es el máximo común divisor de todos ellos. Nombra el tipo de cada valor.
5. Construye los campos. Combina accesos en un mismo desplazamiento y ancho. Marca un campo como puntero solo cuando un valor cargado de él se usó después como base o se avanzó con `lea`. Registra los accesos solapados de anchos distintos como conflictos.
6. Si existe una compilación `-g`, lee su DWARF 5 mediante la tabla de abreviaturas y las tablas reubicadas `.debug_str_offsets` y `.debug_addr`. Comprueba el encabezado de unidad, los desplazamientos de miembro y el tamaño en bytes contra `llvm-dwarfdump`. Compara campo por campo y etiqueta cada fila `match`, `no-evidence`, `size-mismatch`, `pointer-unproven`, `kind-mismatch` o `unexpected`.
7. Comprueba el diseño recuperado contra las reglas de System V: cada campo en un múltiplo de su propio tamaño, tamaño múltiplo de la alineación más estricta, huecos donde las reglas exigen relleno. Una violación significa un struct empaquetado, un bit-field o un campo incorrecto.
8. Para un objeto C++, lee cada símbolo `_ZTV` desde sus reubicaciones: desplazamiento a top, typeinfo y luego los slots desde el punto de dirección 16 bytes más adentro. Lee cada `_ZTI` para su tipo, cadena de nombre y base. Resuelve cada `call *disp(%reg)` cuyo registro se cargó desde el desplazamiento 0 de un objeto a `disp / 8` y enumera las funciones candidatas por clase. Demanglea cada nombre `_Z` y comprueba contra `llvm-cxxfilt --no-strip-underscore`.
9. Escribe cada nombre, calificador, tipo apuntado y suposición de alias como desconocido o inferido. Las instrucciones no suministran ninguno de ellos.

## Informe requerido

Para el tipo, informa:

- nombre del objeto, compilador, comando de compilación y ruta del listado
- funciones testigo y la evidencia de que comparten un tipo (sitios de llamada o una aserción del analista)
- tabla de campos con desplazamiento, tamaño, tipo, signo, conteo de accesos y la dirección de cada acceso
- pruebas de puntero con la instrucción de desreferencia
- tabla de stride con cada valor y su tipo, los bucles plegados, y el stride y tamaño resultantes
- filas de comparación contra DWARF cuando existe una compilación `-g`, y los valores de encabezado de unidad que se comprobaron
- comprobación de alineación contra las reglas de System V
- para C++: vtables con slots y símbolos, tipo y base de typeinfo, llamadas virtuales con slot y candidatos, nombres demangleados
- cada desconocido: miembros sin evidencia, punteros no probados, nombres, calificadores, tipos apuntados

## Rechazos duros

- Informar un desplazamiento más allá del stride sin comprobar el bucle en busca de desenrollado.
- Tomar un solo incremento de bucle como tamaño de elemento.
- Llamar puntero a un campo de 8 bytes sin una desreferencia.
- Llamar char con signo o sin signo a una comparación de 1 byte.
- Combinar los accesos de varias funciones en un solo struct sin evidencia de sitio de llamada ni aserción registrada.
- Leer `.debug_str` por índice crudo, o `.debug_addr` sin sus reubicaciones, en un objeto reubicable.
- Analizar un encabezado DWARF 4 con el diseño DWARF 5.
- Leer los slots de vtable desde el inicio del símbolo en lugar del punto de dirección.
- Tratar una vtable ausente en un objeto como prueba de que la clase no tiene ninguna.
- Copiar el nombre de tipo de un descompilador al informe como evidencia.
- Inventar un nombre de miembro.

## Produce

Devuelve estas secciones:

1. Testigos: las funciones, las raíces y la evidencia de alias.
2. Accesos: la tabla completa de accesos con direcciones.
3. Diseño: campos, pruebas de puntero, conflictos, huecos y la comprobación de alineación.
4. Stride: cada valor con su tipo, los pliegues aplicados, el stride y el tamaño.
5. DWARF: la comprobación del encabezado de unidad y las filas de comparación, o la declaración de que no existe compilación de depuración.
6. C++: vtables, typeinfo, llamadas virtuales y nombres demangleados, o la declaración de que el objeto no tiene ninguno.
7. Desconocidos: cada miembro, tipo, nombre y calificador que la evidencia no alcanza.

Termina con el primer desconocido. Si no hay ninguno, declara el número de miembros que coincidieron con DWARF y el número de fuentes de stride que coincidieron.
