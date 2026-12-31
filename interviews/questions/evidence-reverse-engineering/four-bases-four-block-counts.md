---
id: four-bases-four-block-counts
title: Three addresses for grade and four block counts
card: evidence-reverse-engineering
kind: debug
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, design-review]
tags: [reverse-engineering, tool-comparison, load-address, basic-blocks, jump-table]
minutes: 10
lessons: [phases/13-tools-and-protocols/37-the-reverse-engineering-landscape, phases/13-tools-and-protocols/33-disassembly-and-control-flow]
manuals: []
practice: []
cheatsheet: [re-from-scratch-tools, reverse-engineering]
related: [evidence-reverse-engineering/sweep-trap-addq-at-0x13]
updated: 2026-11-03
---

Un agent corre cuatro herramientas sobre un objeto relocatable y reporta que `grade` está en `0x08000050` en una, `0x400010` en otra y `0x100010` en una tercera, así que las herramientas discrepan sobre dónde está la función. En el objeto `-O0` luego reporta 3, 8, 8 y 9 bloques básicos para la misma función. Explica ambos reportes, y di qué mide un conteo de bloques.

## Respuesta corta

El objeto no tiene dirección de carga, así que cada herramienta elige una: `0x08000000` para el archivo en dos herramientas, lo que pone `.text` en `0x08000040`, `0x400000` en una tercera, `0x100000` en una cuarta, y el sweep imprime offsets sin base alguna. Resta la dirección de `.text` de cada herramienta y toda respuesta es `0x10`, que es lo que dice la tabla de símbolos. Los conteos de bloques son cuatro respuestas a qué tan lejos siguió cada herramienta un jump indirecto y dónde cortó: 3 bloques es una herramienta que se detuvo en `jmp rax` y dejó 36 bytes sin alcanzar, 8 con 11 edges es una herramienta que leyó las cinco relocations detrás de la tabla y encontró cuatro objetivos distintos, 8 con 7 edges es una herramienta cuyos bloques de case existen pero cuyo transfer en `0x62` va a un nodo no resoluble, y 9 con 12 edges es una herramienta cuyo análisis del switch colocó una etiqueta en el jump de `0x74` y cuyo modelo de bloques inicia un bloque nuevo en una etiqueta.

## Respuesta completa

### Reduce antes de comparar

El harness lee la base de cada captura y compara después de reducir. Una discrepancia en direcciones crudas es una discrepancia sobre loaders, y el test de que toda herramienta coloque `grade` en el offset `0x10` desde su propia base es lo primero que hay que fijar en su lugar. Los loaders también difieren en relocations: uno las procesa al importar, uno las aplica, y uno imprime una pista de que las relocations no fueron aplicadas a menos que un ajuste lo diga. Lo que hace un loader con las relocations decide qué puede ver cada etapa posterior.

### Compara en orden, lee las notas

Empieza por los instruction starts: en el caso de acuerdo las cuatro herramientas reportan los mismos starts en cada función, y los cuatro constructores de graph reportan 3, 3, 5 y 4 bloques con sets de edges idénticos. Luego bloques, luego edges, y la nota propia de cada herramienta antes de juzgar un conteo: un `switch_op` con cinco cases y cuatro objetivos distintos, un flow `COMPUTED_JUMP` con cuatro objetivos, o un nodo objetivo no resoluble explica la mayoría de las diferencias. Las cuatro herramientas decodificaron las mismas 33 instrucciones en cuanto las alcanzaron. El graph de la lección 33 tenía 8 bloques y 11 edges, y una herramienta le coincide exactamente; la herramienta con 9 y 12 encontró los mismos cuatro objetivos y partió un bloque en una etiqueta.

### Dónde las herramientas inventan y pierden

Un framework termina un bloque en un `call`, porque su bloque IR es de entrada única y múltiples salidas, así que una función que llama a otra reporta 2 bloques donde las otras tres reportan 1 para las mismas instrucciones. El mismo framework inventa funciones en huecos de padding sin símbolo, 9 a través de los cuatro objetos, y una más en la tabla de trap. El sweep decodifica bytes de padding que ningún constructor de graph trata como código. El harness nombra un rango perdido en una herramienta, los 36 bytes de case de `grade`, y ninguna función perdida en ninguna herramienta.

### Qué se corrió y qué se leyó

Dos herramientas comerciales se describieron solo desde documentación y están marcadas como no corridas en la figura y la tabla. Una descripción es evidencia útil de un tipo distinto al de una captura, y el reporte dice cuál es cuál. Cada captura se guarda con su comando, versión y fecha; una discrepancia que no puedes releer no es un hallazgo.

## Seguimientos

- **Nivel 3:** Una herramienta reporta 9 bloques y 12 edges, otra 8 y 11, para el mismo control flow. ¿Quién está equivocada? Esperado: ninguna; una etiqueta en el jump indirecto inició un bloque nuevo, y ambas encontraron los mismos cuatro objetivos computados.
- **Nivel 3:** En quien hace la llamada de `grade`, una herramienta reporta dos bloques y el resto uno. Explica. Esperado: el bloque IR de esa herramienta termina en un call; el set de instrucciones es el mismo.
- **Nivel 4:** Un listing muestra los cuatro bloques de case como código muerto. ¿Cómo clasificas esos bytes? Esperado: perdidos por un recorrido detenido, ya que tres herramientas los alcanzan a través de la tabla; la contabilidad de bytes nombra el rango y la herramienta.
- **Nivel 4:** No pudiste correr dos herramientas comerciales. ¿Cómo aparecen en el reporte? Esperado: desde su documentación, marcadas como no corridas, sin ningún número medido atribuido a ellas.

## Respuestas incorrectas

- "La herramienta con más bloques encontró más código." El bloque extra es un split por etiqueta; las cuatro decodificaron las mismas instrucciones donde las alcanzaron.
- "Compara las direcciones crudas; las herramientas discrepan." El objeto es relocatable, y cada herramienta eligió una base; el offset coincide.
- "La herramienta de sweep está rota porque imprime `0x10`." Imprime offsets de sección sin base, que es la respuesta correcta con la base removida.

## Enseñado en

La [lección del landscape](../../../phases/13-tools-and-protocols/37-the-reverse-engineering-landscape/) reduce las cuatro bases y explica cada conteo de bloques desde la nota propia de la herramienta, y la [lección de desensamblado](../../../phases/13-tools-and-protocols/33-disassembly-and-control-flow/) construye el graph contra el que se comparan los conteos.