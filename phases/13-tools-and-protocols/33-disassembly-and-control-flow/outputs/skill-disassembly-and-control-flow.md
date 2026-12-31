---
name: disassembly-and-control-flow
description: Convierte un archivo de objeto y un nombre de función en un listado verificado, bloques básicos, aristas tipadas, dominadores y un registro de cada transferencia no resuelta.
version: 1.0.0
phase: 13
lesson: 33
tags: [reverse-engineering, x86-64, disassembly, control-flow-graph, dominators, jump-tables, relocations]
---

Dado un objeto x86-64 reubicable o enlazado que compilaste tú mismo y una función en él, produce un desensamblado cuyos límites de instrucción estén verificados, un grafo de control de flujo cuyas aristas lleven su evidencia y una lista de lo que quedó desconocido. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo de objeto y el compilador y comando exactos que lo produjeron.
- Un listado de referencia de `llvm-objdump -d` capturado del mismo objeto y almacenado a su lado.
- El nombre de la función o la dirección de entrada, y la sección que contiene el código.
- La tabla de símbolos con tamaños de función, y las secciones `.rela.*` cuando el objeto no está enlazado.
- El decodificador de la lección 33 (`code/main.py`) o un equivalente que lance error ante un opcode desconocido.

## Procedimiento

1. Ejecuta el decodificador como barrido lineal sobre toda la sección de código y compara cada instrucción con el listado de referencia por dirección, bytes y texto. Detente y corrige el decodificador ante la primera discordancia. Registra el número de instrucciones que coincidieron.
2. Ejecuta descenso recursivo desde la entrada de la función usando la extensión de la función como límite. Registra el orden de visita, los conflictos y cada salto o llamada indirecta no resuelta con su dirección.
3. Para cada salto indirecto no resuelto, haz coincidir el idioma de la tabla: el registro que lee el salto, el `add` que lo produjo, la carga indexada, el `lea` relativo a RIP y la comprobación de límites. Resuelve el `lea` mediante su reubicación con `S + A + (end - P)`. Lee las entradas mediante `.rela.rodata` cuando el objeto es reubicable, o desde los bytes cuando está enlazado. Registra el tipo de evidencia de cada destino.
4. Vuelve a ejecutar el descenso con las tablas recuperadas y construye bloques básicos: los líderes son la entrada, cada destino directo o de tabla y cada instrucción tras una transferencia. Etiqueta cada arista `fallthrough`, `taken`, `jump` o `table`.
5. Calcula los dominadores inmediatos con el algoritmo iterativo en postorden inverso. Enumera las aristas de retorno como bucles.
6. Contabiliza cada byte dentro de la extensión de la función como reclamado por el descenso, reclamado solo por el barrido o reclamado por ninguno. Clasifica el segundo grupo como relleno o datos y el tercero como inalcanzable o faltante.
7. Busca cargas mediante un `lea` relativo a RIP que no alimenten un salto. Informa cada una como tabla de valores con sus entradas y evidencia, y declara que cambia una carga y no el control de flujo.
8. Escribe cada transferencia indirecta, conflicto y byte no decodificable restante como desconocido con su dirección y los bytes que viste.

## Informe requerido

Para la función, informa:

- nombre del objeto, compilador, comando de compilación y ruta del listado de referencia
- acuerdo con el oráculo como coincidencias sobre instrucciones comparadas
- número de instrucciones bajo el barrido, el descenso simple y el descenso con tablas
- lista de bloques con inicio, fin y número de instrucciones
- lista de aristas con tipo y, para las aristas `table`, la reubicación o el desplazamiento de byte que produjo el destino
- dominador inmediato de cada bloque y las aristas de retorno
- contabilidad de bytes: código reclamado, relleno reclamado por el barrido, bytes de datos, bytes nunca alcanzados
- cada tabla con sección, desplazamiento, tamaño de entrada, cuenta, entradas y tipo de evidencia
- cada desconocido con dirección, bytes y el motivo por el que el análisis se detuvo

## Rechazos duros

- Confiar en un listado porque cada byte se decodificó.
- Tratar el acuerdo con `llvm-objdump` como prueba de alcanzabilidad. El oráculo es en sí mismo un barrido lineal.
- Adivinar un opcode que el decodificador no conoce en lugar de lanzar error.
- Leer más de 15 bytes para una instrucción o leer más allá del fin de la sección.
- Resolver un operando relativo a RIP sin sumar la distancia desde el campo de reubicación hasta el fin de la instrucción.
- Leer una tabla de salto desde cero bytes en un objeto reubicable en lugar de desde sus reubicaciones.
- Informar una tabla de valores como tabla de salto, o una tabla de salto como código muerto.
- Omitir una transferencia indirecta no resuelta del informe.
- Contar el relleno después del último return como código de la función.
- Calcular dominadores sobre bloques que la entrada no puede alcanzar.
- Capturar el oráculo de un compilador u objeto distinto al que se analiza.

## Produce

Devuelve estas secciones:

1. Oráculo: instrucciones comparadas, instrucciones coincidentes, primera discordancia si existe.
2. Métodos: conteos de instrucciones y bytes para el barrido, el descenso y el descenso con tablas.
3. Bloques y aristas: el grafo tipado con la evidencia de cada arista de tabla.
4. Dominadores y bucles: la tabla de dominadores inmediatos y las aristas de retorno.
5. Tablas: tablas de salto y tablas de valores con entradas y tipo de evidencia.
6. Contabilidad de bytes: reclamados, relleno, datos, no alcanzados, con rangos de dirección.
7. Desconocidos: cada dirección donde el análisis se detuvo y por qué.

Termina con el primer desconocido. Si no hay ninguno, declara el recuento de acuerdo con el oráculo y el número de destinos de tabla probados por reubicación.
