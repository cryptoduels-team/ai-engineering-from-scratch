---
id: plausible-is-not-equal
title: A rebuilt function that was plausible, not equal
card: scenarios
kind: incident
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth, design-review]
tags: [reverse-engineering, verification, decompiler, evidence, agents]
minutes: 30
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: []
related: [scenarios/an-empty-list-is-not-none, scenarios/exit-zero-was-not-a-pass]
updated: 2026-11-03
system:
  version: rea 6.7.0 at 27dc42d with the Ghidra provider
  model: no model; the fixtures are the ledger binaries built at -O1 and -O2
  hardware: un Mac aarch64
source:
  - manuals/reverse-engineering-101/capture/out/10-mcp-22-verify-reconstruction.json
  - manuals/reverse-engineering-101/capture/out/17-harness.txt
  - manuals/reverse-engineering-101/capture/out/17-harness-execute-plausible.json
  - manuals/reverse-engineering-101/capture/out/17-harness-execute-equal.json
  - manuals/reverse-engineering-101/capture/out/17-harness-bytes.json
  - manuals/reverse-engineering-101/sections/7-1-verify-reconstruction.md
  - manuals/reverse-engineering-101/sections/7-2-a-proof-harness-outside-rea.md
---

## Situación

Se le pide a un agent que reconstruya dos funciones del fixture `ledger` desde el pseudocódigo de Ghidra, `percent_change` y `grade`, para que un equipo pueda tirar el object file original. Escribe `percent_change` con el `long` que el decompiler ofreció y `grade` como cuatro comparaciones de umbral. Corre los diez tests escritos a mano del lesson harness, y los diez pasan. Luego llama `verify_reconstruction` sobre dos records de `compare_functions` que cubren los builds `-O1` y `-O2`, ve dos claims pasar y dos fallar, y reporta: "percent_change está verificado como igual; total ha cambiado entre builds, así que el compilador lo rompió".

El team lead lee el reporte y hace dos preguntas. ¿Qué prueba un claim pasado en esa herramienta sobre una función, y qué prueba uno fallido? Y ¿qué test decide si las funciones reconstruidas son iguales a las originales? Tienes el registro de verificación, las notas del harness, y las salidas del harness para dos pares candidatos.

## Evidencia

- [el status de la verificación, el summary, y el primer claim](evidence/verify-status-and-first-claim.txt)
- [el claim de total-assembly](evidence/total-assembly-claim.txt)
- [qué es el harness y qué corrió](evidence/the-harness.txt)
- [el par del agent sobre la grilla, cabecera y primer mismatch](evidence/plausible-pair.txt)
- [las dos celdas de grade que la reconstrucción de threshold gotó mal](evidence/plausible-grade-misses.txt)
- [el par igual sobre la misma grilla](evidence/equal-pair.txt)
- [una reconstrucción con una entrada de tabla errónea en la comparación de bytes](evidence/wrong-constant-passes-bytes.txt)

## Preguntas

1. Un claim pasó con `observed_status: "unchanged"`. ¿Qué se comparó, y qué significa unchanged aquí?
2. Los claims de `total` fallaron aunque ambos builds vienen de una línea de source. ¿Dice un claim fallido que la función cambió su comportamiento?
3. Los diez tests naive pasaron para el par del agent. ¿Cuántas de las 92 celdas de la grilla gotó mal, y a qué clases de hazard pertenecen los fallos?
4. ¿Qué par concuerda en cada celda, y qué más debe pasar ese par antes de llamarlo igual?
5. Un candidato con una entrada de tabla errónea tiene bytes masked iguales y relocations que coinciden. ¿Qué chequeo lo atrapa?
6. Escribe la regla de aceptación para una función reconstruida, en orden.

## Recorrido

1. **Lee lo que compara el verifier.** El registro de verificación tiene `status: "fail"` con dos claims estructurales pasados y dos fallidos. El primer claim, `percent-change-assembly`, lee `pass` con un status observado de `unchanged`. Un claim estructural toma su status de una dimensión de un record de `compare_functions`, y esa dimensión es un diff de líneas del texto que Ghidra imprimió. Así que un pass dice que los dos textos de assembly coincidieron línea por línea, y nada más. La limitación propia del registro dice que un pass no es prueba de que la implementación entera sea equivalente.
2. **Lee el claim fallido.** `total-assembly` lee `fail` con un status observado de `changed`. El build `-O2` de `total` tiene texto de Ghidra diferente del build `-O1`, porque el optimizer desplegó el bucle. El manual cuenta 62 instrucciones donde `-O1` tenía 13. Una línea de source, dos textos. Un claim de texto fallido no dice que el comportamiento cambió, y la sentencia del agent sobre un `total` roto no tiene soporte.
3. **Lee lo que hace el harness.** Las notas del harness describen dos piernas. La pierna uno compila el source original y cada candidato en un programa y corre ambos sobre 92 celdas. La pierna dos compila cada candidato para el target original y lo compara con el object original después de relocation masking. rea 6.7.0 no tiene ninguna de las dos piernas; esta es la parte que el agent tuvo que correr y no corrió.
4. **Lee el par del agent en la grilla.** El par plausible es la reconstrucción `long` de `percent_change` con la reconstrucción de umbral de `grade`. `naive_passed` es true y la lista de mismatch empieza de inmediato: en `before` 3 y `after` 2147483647 el original devuelve -133 y el candidato devuelve -1431655899. El conteo del manual sobre el archivo es 28 de las 92 celdas, 26 de ellas celdas de overflow de `percent_change` donde el original hace wrap del producto a 32 bits antes de dividir y la reconstrucción `long` no.
5. **Lee las dos celdas de grade.** La reconstrucción de threshold devuelve 4 para una puntuación de 110 y para `INT_MAX`, donde el switch original no tiene case y devuelve 0. La clase de hazard es "beyond the switch". Diez tests naive nunca llegaron a ningún hazard, que es por qué todos pasaron.
6. **Lee el par igual.** El par que multiplica primero y mantiene el switch tiene una lista de mismatch vacía y una lista de desacuerdo con el oracle vacía sobre las mismas 92 celdas. Eso es la pierna uno pasada. Todavía no es una prueba de bytes iguales.
7. **Lee la pierna dos en la constante errónea.** El candidato `grade_case10_wrong` tiene 46 code bytes iguales al original después de masking, una relocation del mismo offset, tipo y sección, y el status `fail`. Su tabla lee 1, 2, 3, 4, 3 contra el 1, 2, 3, 4, 4 del original. Solo la lectura a través de la relocation lo atrapa. Una reconstrucción puede pasar un claim de texto, pasar la comparación de bytes masked, y aún computar un grade diferente.

## Resolución

El reporte se retira y se reescribe. Los claims de `percent_change` que pasaron dicen que Ghidra imprimió el mismo texto para ambos builds, y los claims de `total` que fallaron dicen que imprimió texto diferente; ninguno dice nada sobre el comportamiento, y nada en el build `-O2` está roto. Los dos candidatos del agent son plausibles: compilan, pasan los diez tests naive, y fallan 28 de las 92 celdas de la grilla. Los candidatos aceptados son el `percent_change` que multiplica primero y el `grade` switch. Concuerdan con el original en las 92 celdas, sus bytes masked igualan los del original, sus registros de relocation tienen la misma forma, y la tabla que referencian lee 1, 2, 3, 4, 4 en ambos lados.

La regla de aceptación que el equipo escribe abajo tiene cuatro pasos, y nada más débil que un pass en cualquier paso suma un pass: los claims estructurales pasan en rea, la pierna uno concuerda en cada celda de la grilla en un host nombrado, la pierna dos compara los bytes enmascarados y los registros de relocation, y los bytes a los que apunta cada relocation son leídos y comparados. El host y el compilador se registran con la prueba, porque la celda trampa devuelve un valor en este host arm64 y trappea en x86-64.

## Desvíos

- "verify_reconstruction pasó para percent_change, así que la reconstrucción está verificada." Los claims compararon dos textos de Ghidra de dos builds del original. Nunca vieron la reconstrucción, y un pass significa mismo texto.
- "Los claims de total fallaron, así que el compilador cambió lo que computa total." Texto diferente desde una línea de source. El fallo dice que los textos difieren y se para ahí.
- "Diez tests pasan, incluido un divisor cero y un score negativo, así que la reconstrucción está bien." Ninguno de los diez llega a una celda de overflow o a una puntuación más allá del último case. La grilla tiene 92 celdas por esa razón.
- "Los bytes masked son iguales y la relocation coincide, así que sáltate la lectura de la tabla." Ese es el único chequeo que falla al candidato de la constante errónea. Lee los bytes a los que apunta cada relocation.

## Generaliza

Un verifier solo puede graduar los claims para los que fue construido, y su pass lleva la limitación que imprime. Antes de aceptar un veredicto, pregunta qué se comparó y contra qué, y si el artifact que te importa fue alguna vez una entrada. Para una función reconstruida, la igualdad es una cadena de chequeos, cada uno atrapando un defecto que el anterior deja pasar: texto, comportamiento sobre una grilla que llega a cada hazard que muestra el listing, bytes masked, y los datos a los que apuntan esos bytes. Tests que pasan sin llegar a un hazard no miden nada sobre él.

## Enseñado en

[La página de verificación de Reverse Engineering 101](../../../manuals/reverse-engineering-101/sections/7-1-verify-reconstruction.md#lo-que-un-pass-no-prueba) lee los cuatro claims, [la página del harness](../../../manuals/reverse-engineering-101/sections/7-2-a-proof-harness-outside-rea.md#segunda-pierna-recompilar-y-comparar-bytes) corre las dos piernas sobre estos candidatos, [la lección 36](../../../phases/13-tools-and-protocols/36-rebuild-and-prove-equal/) construye el harness, y [la lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) nombra un claim de éxito que ningún chequeo de estado apoya.