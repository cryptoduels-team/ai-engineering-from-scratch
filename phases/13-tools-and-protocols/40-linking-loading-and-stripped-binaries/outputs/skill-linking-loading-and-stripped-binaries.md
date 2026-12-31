---
name: linking-loading-and-stripped-binaries
description: Identifica las importaciones de un programa que compilaste y las bibliotecas que las proporcionan. Sigue una llamada hasta la entrada que rellena el cargador, documenta qué conserva y qué elimina strip y evalúa la recuperación de nombres e inicios de función en la versión sin símbolos.
version: 1.0.0
phase: 13
lesson: 40
tags: [reverse-engineering, linking, elf, pe, coff, mach-o, plt, got, iat, chained-fixups, strip, function-identification, flirt]
---

Dado un ejecutable enlazado o una biblioteca compartida que compilaste tú mismo, su gemelo sin despojar y los objetos con los que se enlazó, produce un informe que nombre el proveedor de cada llamada externa, muestre una llamada seguida desde el sitio de llamada hasta el slot escrito por el cargador con la aritmética, declare qué eliminó `strip` y qué sigue necesitando el cargador, y puntúe cada buscador de funciones y firma contra la tabla de símbolos del gemelo. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo enlazado, el comando de enlace exacto y las versiones de la cadena de herramientas.
- El gemelo sin despojar, o el archivo antes de `strip`, como verdad de referencia para inicios y nombres de función.
- Los objetos reubicables con los que se enlazó el archivo, con sus registros de reubicación, para las firmas y el plan de enlace.
- Texto de herramienta capturado de los mismos archivos: `llvm-objdump -h -p -T -R -d` o `-h -t -r` para ELF y COFF, `llvm-objdump -p` para PE, y `otool -h -l -Iv`, `dyld_info -fixups -fixup_chain_details -imports -exports -function_starts` y `nm -m` para Mach-O.
- Los lectores de la lección 40 (`code/main.py`) o equivalentes que rechacen formatos desconocidos en lugar de adivinar.

## Procedimiento

1. Lee los encabezados y nombra el formato y el tipo. Registra magia, tipo o filetype, máquina y los flags con sus nombres. Detente ante cualquier cosa que el lector no conozca.
2. Enumera las importaciones con sus proveedores. ELF: `DT_NEEDED` y las entradas indefinidas de `.dynsym`, con nombres de versión cuando exista `.gnu.version_r`. PE: cada descriptor de importación con su DLL, tabla de búsqueda, IAT y entradas hint/name. Mach-O: la tabla de importaciones encadenadas con ordinales de biblioteca mapeados al orden de `LC_LOAD_DYLIB`, o los ordinales de biblioteca de `nlist`.
3. Sigue una llamada hasta su slot. Registra los bytes y la dirección de la llamada, los bytes de la entrada de stub o PLT con la aritmética del desplazamiento, la dirección del slot, la palabra en el archivo y lo que escribe el cargador. Para una entrada PLT, registra el índice del `pushq` y el registro `DT_JMPREL`. Para una corrección encadenada, decodifica bind o rebase, `next`, ordinal o destino. Para un slot IAT, muestra que la tabla de búsqueda y la IAT son iguales antes del binding.
4. A partir de los objetos, planifica el enlace: para cada reubicación decide in place, directo, slot PLT y GOT, solo slot GOT o reubicación dinámica, con la fórmula de Table 4.9. Compara los tamaños planificados de PLT, GOT y `.rela.plt` con el archivo enlazado cuando exista uno.
5. Compara la tabla de símbolos antes y después de `strip`. Enumera los nombres eliminados, los nombres conservados con el motivo por el que el cargador necesita cada uno, y las tablas que sobrevivieron: exportaciones, inicios de función, tablas de unwind, encabezados de sección o de comando de carga. Ejecuta el programa sin símbolos y registra su salida junto a la del original.
6. En el archivo sin símbolos, ejecuta cada buscador que puedas: la tabla de inicios del editor de enlaces (`LC_FUNCTION_STARTS`, `.pdata`, `.eh_frame`), barridos de prólogo con el patrón de bytes o máscara exactos, y destinos de llamada más el punto de entrada. Puntúa cada uno contra el gemelo: aciertos, verdaderos positivos, falsos positivos, perdidos.
7. Construye firmas a partir de los objetos: los primeros 32 bytes con los bytes reubicados marcados como variante, el CRC16 de los bytes después de 32 hasta el primer byte variante, la longitud de la función y los nombres referenciados. Hazlas coincidir en los inicios recuperados. Registra cada colisión y el byte de cola o el nombre referenciado que la separó, o que nada la separó.
8. Escribe cada afirmación con la línea de herramienta capturada que la respalda, y cada discrepancia entre el lector y la herramienta como desconocido con la dirección.

## Informe requerido

- archivo, formato, tipo, flags, comando de enlace, versiones de la cadena de herramientas y los comandos de captura
- importaciones con proveedor, ordinal o versión, y el slot al que se enlaza cada una
- la llamada rastreada: sitio de llamada, stub o entrada, slot, palabra en el archivo, acción del cargador, con la aritmética mostrada
- el plan de enlace con conteos por decisión y los tamaños planificados, y los tamaños medidos cuando existe un archivo enlazado
- comparación de strip: registros antes y después, nombres eliminados, nombres conservados con motivos, tablas sobrevivientes, salida del programa antes y después
- puntajes de buscadores: por método, encontrados, verdaderos positivos, falsos positivos, perdidos, exhaustividad (recall)
- firmas: cada línea `.pat`, cada nombre asignado, cada colisión con su resolución
- desconocidos: cada dirección donde el lector y la herramienta discrepan o donde ningún método nombró una función

## Rechazos duros

- Leer una palabra de GOT, IAT o `__got` del archivo y llamarla dirección sin decodificarla como define el formato.
- Informar una entrada PLT para una llamada cuyo símbolo está definido en las entradas.
- Tratar la salida de `nm` sobre un archivo sin símbolos como el conteo de funciones cuando existe una tabla de inicios.
- Puntuar un buscador sin el gemelo sin despojar.
- Afirmar RELRO parcial o total sin leer `PT_GNU_RELRO` y `DF_BIND_NOW`.
- Comparar COFF `REL32` con ELF `PC32` sin contabilizar el addend en el registro ELF.
- Nombrar una función a partir de una firma que colisionó con otra y no se separó por un byte de cola o un nombre referenciado.
- Construir una firma con bytes bajo una reubicación sin marcarlos como variante.
- Citar un número de una ejecución de herramienta sobre otra compilación u otra máquina.
- Despojar una biblioteca compartida por debajo del nivel que necesita el cargador sin registrar qué sigue llevando la tabla de exportaciones.

## Produce

Devuelve estas secciones:

1. Identidad: formato, tipo, flags, máquina, cadena de herramientas, comandos.
2. Importaciones: proveedor por nombre, el slot al que se enlaza cada una y el momento de binding (perezoso, al cargar o ninguno).
3. Una llamada: la ruta rastreada con bytes y aritmética.
4. Plan de enlace: decisiones, conteos, tamaños planificados y medidos.
5. Strip: antes y después, eliminados, conservados con motivos, tablas sobrevivientes, salida del programa.
6. Buscadores: puntajes por método con los perdidos nombrados.
7. Firmas: líneas `.pat`, asignaciones, colisiones y su resolución.
8. Desconocidos: cada discrepancia y cada inicio sin nombre.

Termina con el primer desconocido. Si no hay ninguno, declara el número de fixups o reubicaciones que coincidieron con el texto de la herramienta y el número de funciones nombradas.
