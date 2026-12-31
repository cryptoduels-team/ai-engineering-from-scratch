---
id: fail-closed-proof-record
title: A proof record that stays unknown without a compiler
card: evidence-reverse-engineering
kind: design
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [reverse-engineering, proof, verification, evidence, fail-closed]
minutes: 15
lessons: [phases/13-tools-and-protocols/36-rebuild-and-prove-equal, phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: [reverse-engineering-101#s-verify-reconstruction, reverse-engineering-101#s-a-proof-harness-outside-rea]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/byte-match-is-not-source, evidence-reverse-engineering/hazard-grid-estimate]
updated: 2026-11-03
---

Diseña el registro de prueba de una función reconstruida que un ledger de obligaciones vaya a aceptar. El verifier de la herramienta de análisis misma califica los claims declarados contra registros de comparación, y su limitation fija lee "Pass means every declared claim passed; it does not establish global implementation equivalence"; su regla de readiness dice que nada más débil que pass suma para dar pass. Tu host de CI no tiene compilador C. Di qué contiene tu registro, cómo se forma su id, qué claims puede y no puede traer de la herramienta, y qué status obtiene en ese host.

## Respuesta corta

Acuña un registro de evidencia propio tuyo, ya que ninguna herramienta pública lo emite, y dale `predicate_type: rea.reconstruction-proof`, `operation: verify_reconstruction_obligations`, `confidence: observed`, `authority: controlled-replay`, y un `normalized_result` con `passed`, `status` y una lista de claims, cada uno `behavioral` o `structural-function` con su status y los ids `ev_` de los dossiers de función en los que descansa, repetidos en `evidence_links`. El id es `ev_` más el SHA-256 del registro sin su id sobre JSON compacto con llaves ordenadas. La agregación es fail-closed: `fail` gana, luego `unknown`, y una lista de claims vacía es `unknown`. El verifier de la herramienta solo puede calificar un claim `structural-function` como mismo texto del proveedor en una dimensión, así que el comportamiento y los bytes vienen de tus propias dos patas; en un host sin compilador los claims behavioral son `unknown`, y el registro dice `unknown` aun cuando pasen los dos claims de bytes.

## Respuesta completa

### Por qué el pass de la herramienta no basta

Un claim `structural-function` nombra una de nueve dimensiones de un registro `compare_functions`, y el verifier calcula su status en un orden fijo: cualquier limitation lo hace `unknown`, un `changed` observado lo hace `fail`, un `unknown` observado o un unknown residual abierto lo hace `unknown`, si no `pass`. La ejecución grabada envió cuatro claims y obtuvo dos passes y dos fallos. Los claims `total` fallaron aunque ambos builds venían de una línea de fuente, porque `-O2` desplegó el bucle en 62 instrucciones donde `-O1` tenía 13; texto diferente no significa comportamiento diferente. La inversa también vale: un rebuild con una constante equivocada en una tabla de lookup imprime el mismo texto de assembly, así que un claim de texto puede pasar en una función equivocada. Nada en la herramienta corre una función ni compila una.

### Las dos patas que tú corres

La pata uno compila el original y el candidato en un solo programa bajo nombres diferentes, corre una grid con una clase por hazard, y registra cada celda, incluida una trap. La pata dos recompila el candidato con los flags originales, enmascara los campos de relocation, compara los registros de relocation por forma, y lee las constantes a las que apuntan. Cada pata produce un claim por función, y cada claim liga los registros del dossier de la función que cubre. El claim behavioral sin compilador es `unknown`, no saltado y no pasado.

### Autoridad e id

`authority` es `controlled-replay`, porque la prueba viene de un harness que tú corriste y no solo del objeto; `shipped-artifact` afirmaría que el archivo por sí solo respalda la igualdad, lo cual no es. El id no excluye nada más que a sí mismo: agregar un claim o una ejecución cambia el contenido y el id, así que una prueba producida después en un host con compilador es un registro nuevo, y ambos se conservan. Ninguna herramienta pública emite este registro; el ledger de obligaciones lo espera, y tú lo acañas.

### Cómo manejar el verifier en absoluto

El verifier de la herramienta es una de 65 herramientas MCP sin comando de CLI, así que un cliente stdio envía `initialize`, la notificación de initialized y `tools/call`. Tanto los dossiers como el registro de comparación deben estar en la misma conexión, porque el verifier lee el bundle de la conexión, y un close limpia los registros retenidos; exporta el bundle antes de cerrar.

### La regla de readiness, copiada

Un resultado de etapa de fail, unknown, unsupported, truncated o skipped nunca suma para dar pass. Esa frase es la función de agregación.

## Seguimientos

- **Nivel 3:** ¿Por qué la autoridad es `controlled-replay` y no `shipped-artifact`? Esperado: el hecho vino de una ejecución y una recompilación que tú controlaste; el archivo solo no puede mostrar que dos funciones son iguales.
- **Nivel 4:** El verifier pasó ambos claims de `percent_change` mientras el status global de la comparación era `unknown`. ¿Cómo? Esperado: cada claim lee su propia dimensión; la dimensión unknown fue `references`, y el unknown residual que abrió nombra solo `overall` y `references`.
- **Nivel 4:** Aparece un compilador en el host de CI la próxima semana. ¿Qué le pasa al registro? Esperado: los claims behavioral se re-ejecutan y pasan, el contenido cambia, así que se acuña un id nuevo, y el registro `unknown` anterior se conserva como historia.

## Respuestas incorrectas

- "Un pass del verifier prueba que el rebuild iguala al original." Su propia limitation dice lo contrario; comparó texto del decompilador en una dimensión.
- "Marca los claims behavioral como pasados en CI porque los bytes coincidían." Nada más débil que pass suma para dar pass; una ejecución faltante es `unknown`.
- "Mantén el mismo id después de agregar los resultados de la corrida." El id es un hash de contenido; un registro cambiado es un registro nuevo.

## Enseñado en

La [lección de rebuild](../../../phases/13-tools-and-protocols/36-rebuild-and-prove-equal/) acuña el registro y su agregado fail-closed, la [sección de verificación](../../../manuals/reverse-engineering-101/sections/7-1-verify-reconstruction.md) muestra los cuatro claims calificados y la regla de readiness, y la [sección del proof harness](../../../manuals/reverse-engineering-101/sections/7-2-a-proof-harness-outside-rea.md) corre las dos patas.