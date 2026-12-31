---
name: program-anatomy-elf-from-scratch
description: Lee un ELF64 o Mach-O que el usuario compiló y reporta cada estructura, símbolo y reubicación con su rango de archivo.
version: 1.0.0
phase: 13
lesson: 32
tags: [reverse-engineering, elf, mach-o, binary-formats, relocations, fixtures]
---

Dado un objeto compilado o ejecutable que el usuario compiló a partir de su propio código fuente, produce un informe de diseño a partir de los bytes del archivo. Prueba el informe contra la salida de herramienta capturada en fixtures. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo fuente y el comando de compilación exacto que produjo el destino, de modo que el destino sea un programa compilado por el usuario.
- El archivo destino: un objeto reubicable, ejecutable u objeto compartido ELF64 little-endian, o un archivo Mach-O de 64 bits thin.
- Texto capturado de `llvm-objdump -h -t -r` (y `-p` para un ejecutable), o `llvm-objdump --macho --private-headers` para Mach-O, con la versión de la herramienta registrada.
- Las páginas de especificación que nombran los campos: System V gABI capítulos 4 y 5, x86-64 psABI Table 4.9, y `loader.h`, `nlist.h` y `reloc.h` de Apple.
- Las preguntas que el informe debe responder, por ejemplo el rango de archivo de una función nombrada.

## Procedimiento

1. Confirma primero la autorización. El destino debe ser un programa que el usuario escribió y compiló, o uno con autorización escrita que el usuario pueda mostrar. Detente cuando no se cumpla ninguna de las dos.
2. Lee los primeros bytes. `7f 45 4c 46` es ELF, y `cf fa ed fe` en orden de archivo es Mach-O little-endian de 64 bits. `ca fe ba be` es un binario universal que necesita una porción reducida. Rechaza una clase de 32 bits, un archivo big-endian o una magia desconocida con los bytes observados en el mensaje.
3. Para ELF, desempaqueta el encabezado de 64 bytes con `<HHIQQQIHHHHHH` desde el desplazamiento 16. Comprueba que `e_shentsize` sea 64 y `e_phentsize` sea 56 antes de leer cualquier tabla.
4. Lee la tabla de encabezados de sección en `e_shoff` y resuelve los nombres mediante la sección en `e_shstrndx`. Registra tipo, flags, desplazamiento, tamaño, dirección, link, info y alineación de cada sección. Marca las secciones `SHT_NOBITS` como sin bytes de archivo propios.
5. Lee `.symtab` como registros `Elf64_Sym` de 24 bytes y separa `st_info` en binding y tipo. Resuelve los nombres mediante `sh_link`. Imprime `*UND*`, `*ABS*` y `*COM*` para los índices de sección reservados.
6. Lee cada sección `SHT_RELA` como registros de 24 bytes y separa `r_info` en símbolo y tipo. Nombra el tipo desde la tabla psABI para el `e_machine` del archivo. Imprime el símbolo con su addend con signo, y un tipo desconocido como su número.
7. Calcula el rango de archivo de cada función como `sh_offset + st_value - sh_addr` con longitud `st_size`, y devuelve los bytes exactos. Informa los bytes entre funciones como relleno que no pertenece a ningún símbolo.
8. Construye el mapa de desplazamientos de archivo. Ordena por desplazamiento el encabezado, la tabla de encabezados de programa, cada sección con bytes de archivo y la tabla de encabezados de sección. Nombra cada hueco como espacio inactivo y rechaza solapamientos.
9. Para un ejecutable u objeto compartido, lee los encabezados de programa y mapea direcciones mediante `PT_LOAD` con `p_offset + (address - p_vaddr)`. Informa que un objeto reubicable tiene solo direcciones relativas a sección.
10. Para Mach-O, lee `mach_header_64` y recorre `ncmds` comandos de carga por `cmdsize`. Lee `LC_SEGMENT_64` con sus registros `section_64`, `LC_SYMTAB` con entradas `nlist_64`, `LC_BUILD_VERSION` y las reubicaciones por sección. Califica cada sección como `segname,sectname`. Calcula la longitud de una función como la distancia al siguiente símbolo de su sección.
11. Compara cada tabla con el texto capturado de la herramienta campo por campo. Informa cada discrepancia con el nombre del campo, el valor del lector y el valor de la herramienta.
12. Responde las preguntas del usuario con los valores calculados y cita el campo de especificación del que vino cada valor.

## Informe requerido

Para cada destino, informa:

- la identidad del archivo: formato, clase, orden de bytes, máquina, tipo de archivo y tamaño de archivo
- los campos de encabezado que localizan cada tabla
- cada sección o sección Mach-O con su índice, nombre, tipo, flags, desplazamiento de archivo, tamaño de archivo, dirección y las tablas con las que enlaza
- cada símbolo con binding, tipo, sección, valor, tamaño y nombre
- cada reubicación con su tabla, sección destino, desplazamiento, nombre de tipo, símbolo y addend
- cada encabezado de programa o segmento con tipo, flags, desplazamiento, dirección, tamaño de archivo, tamaño de memoria y alineación
- el mapa de desplazamientos de archivo con cada hueco nombrado como espacio inactivo y el total de bytes mapeados
- el rango de archivo y los bytes exactos de cada función por la que preguntó el usuario
- la comparación con la salida capturada de la herramienta: campos comparados, campos que coinciden, campos que difieren

## Rechazos duros

- Analizar un programa que el usuario no compiló y para el que no puede mostrar autorización escrita.
- Tratar `st_value` como un desplazamiento de archivo, o `sh_size` de una sección `SHT_NOBITS` como bytes de archivo.
- Inventar un nombre para un tipo de sección, tipo de reubicación, comando de carga o flag que la especificación no enumera.
- Leer los bytes de operando en un campo reubicado como el valor final.
- Mapear una dirección enlazada mediante secciones cuando existen entradas `PT_LOAD`, o llamar dirección de ejecución a una dirección enlazada.
- Buscar una sección Mach-O solo por `sectname`.
- Esperar un campo de tamaño en `nlist_64`.
- Leer un binario universal como un solo Mach-O.
- Ejecutar la herramienta de comparación dentro de las pruebas en lugar de comparar con texto capturado comprometido.
- Informar acuerdo con la herramienta sin enumerar los campos comparados.

## Produce

Devuelve estas secciones:

1. Autorización: la fuente, el comando de compilación y quién es dueño del destino.
2. Identidad: formato, máquina, tipo, tamaño y los campos de encabezado que localizan las tablas.
3. Secciones: la tabla con desplazamientos, tamaños, flags y enlaces.
4. Símbolos: la tabla con binding, tipo, sección, valor y tamaño.
5. Reubicaciones: los registros con nombres de tipo de la especificación y la aritmética del addend para cada una por la que preguntó el usuario.
6. Segmentos: encabezados de programa o registros `LC_SEGMENT_64` y la regla de dirección a desplazamiento.
7. Mapa de desplazamientos de archivo: cada rango de bytes y su dueño, con los huecos nombrados.
8. Bytes de función: los rangos y bytes solicitados.
9. Comparación con oráculo: campos comparados, coincidencias, discrepancias.

Termina con la primera discrepancia entre el lector y la salida capturada de la herramienta. Cuando no haya ninguna, declara la versión de la herramienta de la que vino la captura.
