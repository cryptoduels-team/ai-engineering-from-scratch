---
id: listing-before-pseudocode
title: Four tests pass and the rebuild is 26 bytes long
card: evidence-reverse-engineering
kind: debug
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, coding]
tags: [reverse-engineering, decompiler, pseudocode, rebuild, integer-width]
minutes: 8
lessons: [phases/13-tools-and-protocols/34-lifting-to-pseudocode, phases/13-tools-and-protocols/36-rebuild-and-prove-equal]
manuals: [reverse-engineering-101#s-a-proof-harness-outside-rea]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/observed-derived-inferred]
updated: 2026-11-03
---

Desde el pseudocódigo del decompilador, un agent reconstruye `percent_change`. El pseudocódigo lee `undefined1 [16] percent_change(int param_1, int param_2, ulong param_3)` con `lVar1 = (long)((param_2 - param_1) * 100)`. El rebuild es `(int)(((long)after - before) * 100 / before)`, y cuatro tests escritos a mano pasan. El listing del mismo registro lee `IMUL EAX, ESI, 0x64`, `CDQ`, `IDIV EDI`. ¿Qué salió mal, y cuál es la regla?

## Respuesta corta

El retorno de 16 bytes y el tercer parámetro son inferencia del decompilador, no del programa: `idiv` escribe el par `EDX:EAX`, el camino de cero deja `EDX` intacto, así que el decompilador modeló un resultado de 16 bytes y leyó `%rdx` como entrada. El listing dice que toda operación es de 32 bits de ancho, así que el rebuild honesto es `100 * (after - before) / before` en `int`; la versión con `long` divide el producto sin envolver y falla 26 de las celdas de overflow mientras compila a 26 bytes donde el original tiene 16. La regla es leer el listing antes que el pseudocódigo, escribir el rebuild desde los anchos de las operaciones, y citar el id del registro del que vino.

## Respuesta completa

### Instrucción o suposición, línea por línea

| Diferencia | Veredicto |
|---|---|
| tipo de retorno `undefined1 [16]` contra `int` | suposición; `idivl` escribe dos registros y ningún caller fija el ancho |
| `param_3` | suposición que sigue de la primera; `%rdx` se lee en el camino de cero solo porque se adivinó el ancho del retorno |
| `lVar1 / (long)param_1 & 0xffffffff` contra `/ param_1` | instrucción; `cltd` más `idivl` es una división de 32 bits con extensión de signo, y ambos textos la describen |
| `if (param_1 != 0)` primero | orden de instrucción; el branch salta al retorno de cero, y cualquiera de los dos brazos puede imprimirse primero |

Una diferencia con una instrucción detrás es una elección de presentación. Una diferencia sin instrucción detrás es una suposición, y la suposición puede estar de cualquier lado.

### Por qué pasaron cuatro tests

Los casos ingenuos evitan toda clase difícil. Los productos envuelto y sin envolver coinciden siempre que `(after - before) * 100` quepa en 32 bits, así que un test que nunca cruza esa línea ve dos funciones iguales. En una grid con celdas de overflow, el rebuild con `long` falla 26 celdas, todas con `|before| > 1`; para `before` igual a 1 o -1 el cociente de 64 bits se trunca de vuelta al valor envuelto y los dos coinciden por accidente.

### El tamaño te lo dijo primero

Compilado con los flags originales, el rebuild con `long` tiene 26 bytes: `movslq`, `imulq`, `cqto` e `idivq` reemplazaron las formas de 32 bits. El tamaño es un diagnóstico y nunca una aceptación, y el listing ya había mostrado los anchos antes de cualquier compilación.

### Qué dice la investigación sobre este patrón

Un estudio de 2026 sobre sistemas de decompilación encontró candidatos que pasaron todos los tests de un benchmark y aun así divergieron en inputs fuzzados. El modelo de refinamiento más fuerte subió la tasa de build de 75 a 90 por ciento mientras la tasa de match behavioral cayó de 74 a 62 por ciento, y la causa fueron campos, tipos, callees y guards inventados que reemplazaron los unknowns visibles que un decompilador deja en su texto. El rebuild con `long` es un tipo inventado.

## Seguimientos

- **Nivel 2:** ¿Por qué los cuatro tests no lo detectaron? Esperado: ninguno hacía que el producto excediera los 32 bits, y las dos versiones coinciden en todas partes donde el producto cabe.
- **Nivel 3:** ¿Qué inputs exponen la diferencia, y cuáles la ocultan por accidente? Esperado: las celdas de overflow con `|before| > 1` fallan; `before` de 1 o -1 coinciden porque el cociente ancho se trunca al valor envuelto.
- **Nivel 3:** ¿Qué te dijo el tamaño de 26 bytes antes de cualquier corrida? Esperado: formas de instrucción más anchas reemplazaron las de 32 bits, así que el candidato calcula en un ancho distinto al del listing.
- **Nivel 4:** ¿Cómo cambia el hallazgo del modelo de refinamiento cómo lees un pseudocódigo limpio? Esperado: una firma limpia es correcta por la razón equivocada cuando llena un unknown; conserva la forma fea honesta y registra lo que ninguna instrucción respalda.

## Respuestas incorrectas

- "El decompilador está roto; ignora su salida." Sus instrucciones eran correctas; solo se adivinaron las partes que las instrucciones dejan abiertas, y el listing en el mismo registro es la corrección.
- "El `& 0xffffffff` es un bug del decompilador." Describe correctamente la truncación de una división con extensión de signo.
- "Pasaron diez tests, envíalo." Una grid con celdas de overflow, negativas, redondeo y trap es el test; los diez casos evitaron todos los hazards.

## Enseñado en

La [lección de lifting](../../../phases/13-tools-and-protocols/34-lifting-to-pseudocode/) llena la tabla de diferencias, la [lección de rebuild](../../../phases/13-tools-and-protocols/36-rebuild-and-prove-equal/) corre la grid, y la [sección del proof harness](../../../manuals/reverse-engineering-101/sections/7-2-a-proof-harness-outside-rea.md) registra las 26 celdas fallidas y el candidato de 26 bytes.