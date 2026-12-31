---
id: byte-match-is-not-source
title: Same 46 bytes, same relocation, wrong table
card: evidence-reverse-engineering
kind: design
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [reverse-engineering, rebuild, relocation-masking, byte-comparison, proof]
minutes: 10
lessons: [phases/13-tools-and-protocols/36-rebuild-and-prove-equal]
manuals: [reverse-engineering-101#s-a-proof-harness-outside-rea, reverse-engineering-101#s-compare-and-compare-functions]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/listing-before-pseudocode, evidence-reverse-engineering/addend-0x10-table-0x14]
updated: 2026-11-03
---

Diseña la segunda pata de una prueba de rebuild: construye cada candidato con el compilador y los flags que produjeron el original, luego compáralo con la función original. Hay ocho candidatos sobre la mesa, entre ellos un par de rebuilds de `percent_change` cuyas líneas de fuente están escritas diferente, un candidato `grade` cuyos 46 bytes de código y forma de relocation coinciden con el original pero cuyo `case 10` regresa 3, y candidatos cuyo addend de relocation difiere del original. Di qué hace el compare en cada paso, qué candidato detiene cada paso, y qué significa un pass.

## Respuesta corta

Tres pasos en orden: enmascara todo campo de relocation poniendo sus bytes en cero a ambos lados y compara el código; compara los registros de relocation por offset, tipo y sección objetivo, no por addend, porque el original dice `.rodata+0x10` y cada candidato dice `.rodata-0x4` y esa es una posición de tabla diferente, no una función diferente; luego lee los bytes a los que apunta cada relocation, aquí cinco palabras de 4 bytes, y compáralos. El candidato de la constante equivocada pasa los dos primeros pasos y solo falla el tercero, `1, 2, 3, 4, 4` contra `1, 2, 3, 4, 3`. Un pass prueba que este compilador con estos flags produjo el mismo código y los mismos datos referenciados desde el candidato; no prueba que el candidato sea el texto fuente original, ya que los dos rebuilds de `percent_change` con texto diferente compilan a 16 bytes idénticos.

## Respuesta completa

### Dónde se detiene cada candidato

| Candidato | Tamaño | Bytes enmascarados | Registros | Tabla | Estado |
|---|---|---|---|---|---|
| `percent_change_mul_first` | 16 y 16 | iguales | ninguno | ninguna | pasa |
| `percent_change_split` | 16 y 16 | iguales | ninguno | ninguna | pasa |
| `percent_change_wide` | 16 y 26 | el tamaño difiere | ninguno | ninguna | falla |
| `percent_change_div_first` | 16 y 18 | el tamaño difiere | ninguno | ninguna | falla |
| `grade_switch` | 46 y 46 | iguales | misma forma | igual | pasa |
| `grade_table` | 46 y 46 | iguales | misma forma | igual | pasa |
| `grade_thresholds` | 46 y 39 | el tamaño difiere | 1 contra 0 | ninguna | falla |
| `grade_case10_wrong` | 46 y 46 | iguales | misma forma | difiere | falla |

El tamaño es un diagnóstico y nunca una aceptación: un proyecto de reconstrucción grabado reporta un candidato con la longitud correcta y cientos de bytes diferentes.

### Por qué enmascarar cuando el campo ya es cero

En un objeto RELA el addend vive en el registro y los cuatro bytes del campo son cero a ambos lados, así que un compare plano pasaría mientras las dos relocations nombran lugares distintos. Enmascarar de todos modos mantiene un solo método para objetos REL y para Mach-O, donde el campo lleva el addend. Los addends difieren porque el objeto original sostiene otra tabla en `.rodata` antes de la tabla del switch y el objeto candidato no.

### Por qué leer las constantes

Este paso existe por un bug documentado en otro proyecto de reconstrucción: una comparación reenvió la dirección objetivo al campo de relocation, comparó bytes de instrucción, y nunca revisó los datos en esa dirección, así que un literal de fuente de `0.0` pareció exacto contra un literal objetivo de `128.0` hasta que se auditaron 1,548 referencias de punto flotante. El candidato de la constante equivocada es la versión de este fixture de ese defecto, y la lectura de la tabla es la auditoría. El conteo de cinco viene del listing: un compare contra 4 con un jump unsigned admite índices de 0 a 4, y la carga lee 4 bytes por índice.

### Lo que el compare de la propia herramienta puede ver

La herramienta de comparación hace diff del texto del proveedor en ocho dimensiones, y su dimensión de assembly lleva dos limitaciones fijas: el texto exacto del proveedor se compara sin normalización de dirección ni de nombres generados, y el assembly es texto opaco del proveedor con normalización de relocation no disponible. Una dimensión de assembly `unchanged` significa texto igual de un mismo motor, una `changed` significa texto diferente, y ninguna es una afirmación sobre bytes. Dos copias del mismo código en direcciones diferentes se diffean como changed. La prueba a nivel de bytes es la parte que la herramienta te deja a ti.

## Seguimientos

- **Nivel 3:** ¿Por qué se deja fuera el addend cuando se emparejan los dos registros de relocation? Esperado: el addend codifica dónde está la tabla en el `.rodata` de ese objeto, lo cual depende de qué más guarda el objeto, no de lo que hace la función.
- **Nivel 3:** ¿Qué te dice una dimensión de assembly `changed` en la herramienta de comparación sobre los bytes de las dos funciones? Esperado: nada; es un diff de texto con direcciones adentro, y un objeto relocatable contra su imagen linkeada se diffea como changed.
- **Nivel 4:** Dos candidatos con texto fuente diferente pasan toda comprobación de bytes. ¿Qué has probado? Esperado: que este compilador plegó ambos al mismo código y datos, no que cualquiera sea el texto original; que el overflow con signo sea indefinido deja al compilador fusionar los dos multiplica.
- **Nivel 4:** Un candidato pasa bytes y constantes. ¿Queda zanjado el comportamiento? Esperado: en la misma arquitectura sí, ya que el código y los datos referenciados son iguales; la celda trampa aún depende del host que corre la grid, así que la prueba la nombra.

## Respuestas incorrectas

- "Tamaño igual significa función igual." El tamaño es un diagnóstico; un candidato con la longitud correcta puede diferir en cientos de bytes.
- "Un match de bytes recupera el fuente." Texto fuente diferente puede compilar a bytes idénticos; el match es una afirmación sobre un compilador y un set de flags.
- "La herramienta de comparación dijo unchanged, así que los bytes coinciden." Comparó texto del decompilador con direcciones adentro y lo dice en sus propias limitaciones.

## Enseñado en

La [lección de rebuild](../../../phases/13-tools-and-protocols/36-rebuild-and-prove-equal/) construye el masking, el compare de registros y la lectura de la tabla, la [sección del proof harness](../../../manuals/reverse-engineering-101/sections/7-2-a-proof-harness-outside-rea.md) registra los ocho candidatos, y la [sección de comparación](../../../manuals/reverse-engineering-101/sections/5-5-compare-and-compare-functions.md) enuncia la limitación del assembly.