---
name: binary-diffing-and-symbolic-execution
description: Compara dos versiones que compilaste. Asocia sus funciones mediante firmas de varios niveles e indica la confianza de cada correspondencia. Explica los cambios y las funciones sin pareja. Usa una búsqueda acotada y un solucionador de uso profesional para hallar las entradas que llevan a la ruta elegida.
version: 1.0.0
phase: 13
lesson: 44
tags: [reverse-engineering, binary-diffing, function-matching, relocations, symbolic-execution, constraint-solving, angr, z3, ghidra, radare2]
---

Dados dos objetos x86-64 reubicables o enlazados que compilaste tú mismo, sus listados de referencia y una función cuyas entradas quieres, produce un diff a nivel de función en el que cada coincidencia nombre la firma que la produjo, y un informe de rutas en el que cada hoja lleva una entrada resuelta. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- Dos objetos, el compilador y comando exactos para cada uno, y el SHA-256 de cada uno.
- Un listado de referencia de `llvm-objdump -d` para cada objeto, capturado de los mismos bytes.
- Las tablas de símbolos con tamaños de función y las secciones `.rela.*` cuando los objetos no están enlazados.
- El diferidor de la lección 44 (`code/main.py`) o un equivalente que lea bytes, reubicaciones, mnemónicos y bloques.
- Para la tarea de resolución: la IR de la función de la lección 34 o una elevación a mano con una dirección de instrucción por sentencia, los anchos de parámetro y las tablas concretas que lee la función.
- Opcional: radiff2, Ghidra con Version Tracking, angr y z3 para los contrastes.

## Procedimiento

1. Verifica cada listado contra su objeto byte por byte. Detente ante la primera discordancia. Un listado obsoleto es un fixture cambiado.
2. Construye un registro por función: bytes, bytes con los campos de reubicación puestos a cero, secuencia de mnemónicos, bloques básicos alcanzables con aristas tipadas, destinos de tabla de salto de `.rela.rodata`, y la tabla a la que apunta la reubicación del `lea` cuando existen una comprobación de límites y una carga indexada.
3. Ejecuta las etapas en orden y registra la etapa que produjo cada coincidencia: bytes exactos, bytes enmascarados, mnemónicos, forma del grafo de flujo, nombres. Una firma coincide solo cuando su valor es único en ambos lados. Registra la calidad de la etapa con la coincidencia.
4. Vuelve a ejecutar las etapas con los nombres en segundo lugar cuando existen símbolos. Compara los dos conjuntos de coincidencias. Una coincidencia estructural que la etapa de nombres contradice es una coincidencia falsa; infórmala con la forma que la causó.
5. Para cada coincidencia, compara las tablas referenciadas. Código igual con constantes distintas es una función modificada.
6. Repite el diff sobre imágenes cargadas: dispón las secciones asignadas, aplica `S + A - P` a cada campo relativo a PC y `S + A` a cada campo absoluto, y vuelve a diferenciar. Una función que coincidió en bytes exactos en los objetos y solo en bytes enmascarados en las imágenes se movió respecto de sus datos.
7. Calcula una similitud para cada par como `1 - levenshtein / max(len)` sobre los bytes sin procesar y declara qué bytes entraron en ella. Cuando compares con radiff2, declara si se aplicaron las reubicaciones, porque la huella cambia.
8. Para la función a resolver: enumera rutas sobre la IR, añade cada condición de rama a la ruta y descarta una bifurcación que el solucionador no pueda satisfacer. Acota cada contador de bucle simbólico o limita los bloques por ruta, e informa las rutas que el límite cortó.
9. Resuelve cada hoja para las entradas que quieras: un valor de retorno, un bloque alcanzado o una igualdad entre dos compilaciones. Informa el límite de la búsqueda y el conteo, mínimo, máximo y una muestra dentro de él.
10. Cuando un solucionador de producción esté disponible, ejecuta las mismas consultas mediante angr o z3 y compara cotas de clase, satisfacibilidad y los modelos. Evalúa cada modelo con el evaluador de IR antes de informarlo.

## Salida

Para el diff, informa:

- nombres de objeto, compilador, comandos, hashes y archivos de listado
- por función: tamaño, conteo de instrucciones, bloques, aristas, reubicaciones y las cinco firmas
- la lista de coincidencias con etapa, calidad, firmas coincidentes, similitud, acuerdo de nombre e igualdad de tablas
- funciones no emparejadas en cada lado con el candidato más cercano y su similitud
- los resultados de la vista de objeto y la vista de imagen lado a lado, con el diseño de secciones y el desplazamiento que cambió
- la tabla de comparación de herramientas: tu etapa, veredicto y ratio de radiff2, correlatores de Ghidra que coincidieron

Para la resolución, informa:

- la IR con una dirección de instrucción por sentencia y la comprobación de que cubre el listado una vez
- la lista de rutas con traza, condición, expresión de retorno y estado (devuelta o truncada)
- por hoja: conteo de entradas resueltas, mínimo, máximo, muestra y el límite usado
- la respuesta del solucionador de producción a la misma consulta y si las clases coinciden
- el límite de bucle o tope de pasos y cuántas rutas cortó

## Modos de fallo

- Confiar en un hash de bytes sobre una imagen cargada. Los desplazamientos reubicados difieren cuando las secciones se mueven; enmascara los campos o diferencia los objetos.
- Confiar en un hash enmascarado sobre un objeto reubicable. Los campos ya están a cero, así que enmascarar no cambia nada y los registros de reubicación y las constantes referenciadas llevan la diferencia.
- Aceptar una coincidencia de forma de grafo de flujo sin una segunda firma. Los Diamonds pequeños son la forma de muchas funciones.
- Ejecutar las etapas estructurales antes de los nombres en una compilación con símbolos y luego no comprobar el resultado contra los nombres.
- Comparar un ratio de similitud con el ratio de una herramienta sin los mismos bytes. radiff2 huella los bloques que su análisis encontró, y el conteo cambia cuando se aplican las reubicaciones.
- Informar un modelo del solucionador como la entrada. Es un modelo; otro solucionador devuelve otro.
- Ejecutar un bucle simbólico sin límite ni tope y esperar.
- Informar un resultado de búsqueda acotada como insatisfacible. Es insatisfacible dentro del límite solo.
- Afirmar acuerdo con una herramienta que no ejecutaste. Describe las herramientas cerradas a partir de su documentación y dilo.
