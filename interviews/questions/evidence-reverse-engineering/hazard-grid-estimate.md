---
id: hazard-grid-estimate
title: How many cells prove two small functions equal
card: evidence-reverse-engineering
kind: estimate
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, agentic-ai-engineer]
rounds: [ml-depth, coding]
tags: [reverse-engineering, differential-testing, input-grid, overflow, undefined-behavior]
minutes: 10
lessons: [phases/13-tools-and-protocols/36-rebuild-and-prove-equal]
manuals: [reverse-engineering-101#s-a-proof-harness-outside-rea]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/byte-match-is-not-source, evidence-reverse-engineering/listing-before-pseudocode]
updated: 2026-11-03
---

Diseña la grid de entradas que corre un original y un rebuild de `percent_change(int before, int after)` y `grade(int score)` lado a lado, de modo que cada hazard que muestra el listing tenga al menos una celda. Estima cuántas celdas necesitas y en cuáles clases, y cuántas celdas falla un rebuild que conservó el `long` del decompilador.

## Respuesta corta

Lee los hazards del listing: un guard de cero desde `TEST EDI, EDI`, truncamiento hacia cero para operandos negativos, orden multiplica-antes-de-dividir para el redondeo, un wrap de 32 bits desde `IMUL EAX`, una divide trap cuando el producto envuelto es `INT_MIN` y el divisor es -1, y para `grade` ambos lados de cada borde de banda más scores más allá del switch. Diez valores de `before` cruzados con siete valores de `after` dan 70 celdas, 22 scores agregan el resto, 92 en total: 32 de overflow, 17 negativos, 14 de frontera, 12 planos, 7 de guard de cero, 5 de truncamiento negativo, 2 más allá del switch, 2 de redondeo, 1 de trap. El rebuild con `long` falla las celdas de overflow con `|before| > 1`, 26 de ellas, y un rebuild de umbrales de `grade` falla las dos celdas más allá del switch, así que el par plausible falla 28 de 92 mientras los diez casos ingenuos pasan todos.

## Respuesta completa

### Una clase por hazard

El differential testing necesita dos sistemas comparables alimentados con casos generados mecánicamente, y la parte difícil es evaluar el resultado. Aquí el original es el oráculo, así que la única pregunta es dónde pueden discrepar los dos, y cada clase responde una de esas preguntas. Las celdas de guard de cero toman el early return. Las celdas negativas comprueban que `-9 / 10` es 0 y `-10 / 10` es -1. Las celdas de redondeo comprueban que `(105 - 100) * 100 / 100` es 5 y no 0. Las celdas de overflow hacen que `(after - before) * 100` exceda los 32 bits. La celda de trap hace que el producto envuelto sea igual a `INT_MIN` con `before` igual a -1: la diferencia es 536870912, que se envuelve a -2147483648, y el divisor es -1.

### Por qué el overflow está en scope

El overflow con signo es indefinido en C, y un generador de programas que evita el comportamiento indefinido lo hace porque una discrepancia de oráculo ahí es ruido. Este oráculo es un objeto compilado con un solo comportamiento fijo, así que las celdas de overflow están en scope; la lección es saber qué celdas descansan en el estándar y cuáles en los bytes compilados. El listing lo zanja: la multiplicación conserva los 32 bits bajos, y el rebuild debe hacerlo también.

### El host es parte del resultado

En x86-64 la celda de trap levanta la excepción divide error, porque el cociente no cabe en 32 bits, y el driver convierte `SIGFPE` en el valor `trap`. En AArch64 `sdiv` no tiene trap y regresa -2147483648. La ejecución grabada en un host arm64 muestra ese valor con `match: true`, y una ejecución de la misma grid en x86-64 registra el string `trap`. El reporte nombra la arquitectura junto a cada fila, y una prueba sin el nombre del host está incompleta.

### El modelo y la ejecución se mantienen aparte

Un modelo en Python del listing, con un wrap de 32 bits y una división estilo C, predice cada celda; la ejecución la observa. Cero discrepancias significa que el modelo y el binario coinciden en toda celda. El modelo es evidencia derivada y la ejecución es evidencia observada, y el reporte las mantiene en campos separados en vez de redondear una hacia la otra.

## Seguimientos

- **Nivel 3:** ¿Por qué incluir celdas cuyo comportamiento es indefinido en C? Esperado: el oráculo es un objeto compilado con un comportamiento, y el listing muestra el ancho, así que el rebuild se mide contra los bytes y no contra el estándar.
- **Nivel 3:** De las 32 celdas de overflow, ¿cuántas pasa el rebuild con `long`, y por qué? Esperado: seis, las que tienen `before` de 1 o -1, porque el cociente de 64 bits se trunca de vuelta al valor envuelto por accidente.
- **Nivel 4:** La grid pasa en un host arm64. ¿Qué queda sin probar para x86-64? Esperado: la celda de trap, cuyo resultado original difiere por arquitectura; re-córrela en x86-64 o márcala con el host.
- **Nivel 4:** Extiende la grid a `total(const int *values, int count)`. ¿Qué clases aparecen? Esperado: count 0, un count negativo, un elemento, y sumas que se envuelven en 32 bits, cada una con la instrucción del listing que la motiva.

## Respuestas incorrectas

- "Diez tests escritos a mano lo cubren." Pasaron en ambos rebuilds equivocados; ninguno cruzaba el ancho ni el límite del switch.
- "Hazle fuzz en vez de una grid." Los inputs aleatorios encuentran divergencia pero no nombran el hazard; una clase por instrucción te dice qué significa un fallo y qué cubre un pass.
- "Sáltate la celda de divide-by-minus-one; nadie hace eso." Es la única celda cuyo resultado depende de la arquitectura, y el reporte debe nombrar el host.

## Enseñado en

La [lección de rebuild](../../../phases/13-tools-and-protocols/36-rebuild-and-prove-equal/) construye la grid y el driver, y la [sección del proof harness](../../../manuals/reverse-engineering-101/sections/7-2-a-proof-harness-outside-rea.md) registra las 92 celdas, los 28 mismatches y la fila de trap en un host arm64.