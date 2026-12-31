---
name: the-reverse-engineering-landscape
description: Ejecuta varios desensambladores y descompiladores sobre un objeto que compilaste, normaliza sus direcciones e informa dónde coinciden y dónde cada uno inventa o pierde código.
version: 1.0.0
phase: 13
lesson: 37
tags: [reverse-engineering, tool-comparison, disassembly, control-flow-graph, intermediate-representation, ghidra, radare2, rizin, angr]
---

Dado un objeto reubicable o enlazado que compilaste tú mismo, el comando de compilación que lo produjo y dos o más herramientas de análisis, produce una comparación que diga, para cada función, qué herramientas coinciden en inicios de instrucción, bloques y aristas, y qué bytes decodifica cada herramienta que las demás no. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo de objeto y el compilador y comando exactos que lo produjeron.
- La tabla de símbolos del objeto (nombres, desplazamientos y tamaños de función) leída del archivo mismo.
- Para cada herramienta: la cadena de versión, el comando headless exacto y la salida sin procesar capturada en un archivo junto al objeto.
- La dirección que cada herramienta dio a la sección `.text`, para que toda dirección se reduzca a un desplazamiento de sección.
- El harness de la lección 37 (`code/main.py`) o un equivalente que lea capturas y nunca confíe en una herramienta como oráculo.

## Procedimiento

1. Captura primero, compara después. Ejecuta cada herramienta una vez en modo headless (`llvm-objdump -d -r`, `r2 -qc`, `rizin -qc`, un script de angr, `analyzeHeadless -postScript`), almacena la salida y registra el comando y la versión en un manifiesto. Nunca compares salida en vivo que no puedas volver a leer.
2. Lee los símbolos de función de la tabla de símbolos ELF. Son la única verdad de referencia compartida. Calcula los huecos de relleno entre funciones.
3. Normaliza cada dirección a un desplazamiento de `.text` restando la base que cada herramienta reporta para la sección. Comprueba que una función conocida cae en el mismo desplazamiento en cada herramienta antes de comparar cualquier otra cosa.
4. Para cada extensión de función, recoge el conjunto de inicios de instrucción por herramienta. Toma el conjunto de mayoría entre los constructores de grafo e informa, por herramienta, los inicios que añade y los que le faltan.
5. Recoge inicios de bloque y aristas por herramienta como pares de desplazamiento. Informa los conteos y si los conjuntos coinciden. Cuando los conteos difieren, enumera las aristas que a cada herramienta le faltan respecto de la unión, y lee las notas propias de la herramienta (resolución de switch, salto calculado, destino no resoluble) antes de juzgar.
6. Contabiliza los bytes. Para cada herramienta, registra bytes de código dentro de símbolos, bytes de relleno reclamados y bytes de símbolo sin reclamar. Nombra como código inventado los bytes que una herramienta reclama y la mayoría no, y como código perdido los bytes que deja y la mayoría decodifica. Los bytes dentro de un símbolo que ningún constructor de grafo decodifica son datos.
7. Compara la salida del descompilador en una función pequeña con un idioma conocido (una división por constante, un switch). Anota qué herramienta pliega el idioma y qué herramienta deja la aritmética elevada.
8. Para las herramientas que no ejecutaste, dilo en el informe y descríbelas solo a partir de su documentación.

## Salida

Para el objeto, informa:

- compilador, comando, nombre del objeto y el manifiesto de versiones y comandos de herramientas
- la base que usó cada herramienta y la comprobación de desplazamiento en una función
- por función: acuerdo de inicios de instrucción, inicios extra y faltantes por herramienta, conteos de bloque, conteos de arista, conjuntos de aristas faltantes por herramienta
- por herramienta: bytes de código dentro de símbolos, bytes de relleno reclamados, bytes de símbolo sin reclamar, rangos inventados, rangos perdidos
- los rangos de datos dentro de símbolos que ningún constructor de grafo decodifica
- las funciones que una herramienta inventa sin símbolo, y las funciones que pierde
- salida del descompilador para una función por herramienta con el idioma nombrado
- la lista de herramientas descritas solo a partir de documentación

## Modos de fallo

- Comparar direcciones antes de restar la base de cada herramienta, lo que hace que toda herramienta parezca incorrecta.
- Tratar una herramienta como oráculo. Un barrido lineal está de acuerdo consigo mismo en bytes de datos.
- Leer un conteo de bloques como medida del código encontrado. Un corte de etiqueta o una heurística de relleno cambia el conteo sin cambiar el código.
- Omitir del informe las notas propias de una herramienta (resolución de switch, salto no resoluble), lo que oculta por qué difieren los conteos de aristas.
- Ejecutar las herramientas en vivo dentro de las pruebas. Las capturas con comandos y versiones registrados son lo que hace reproducible una discrepancia.
- Describir una herramienta que no ejecutaste como si la hubieras ejecutado.
- Comparar capturas hechas de objetos distintos o de versiones de compilador distintas.
