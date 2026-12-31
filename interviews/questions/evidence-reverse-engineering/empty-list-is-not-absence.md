---
id: empty-list-is-not-absence
title: callers is empty and coverage says complete
card: evidence-reverse-engineering
kind: concept
level: 1
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, debugging]
tags: [reverse-engineering, evidence, coverage, unknowns, call-graph]
minutes: 6
lessons: [phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: [reverse-engineering-101#s-residual-unknowns-and-coverage, reverse-engineering-101#s-an-agent-investigation]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/observed-derived-inferred]
updated: 2026-11-03
---

En el registro, el dossier de la función `_grade` lista `callers: []` y `callees: []`, y su `relationship_coverage.status` lee `complete`. El agent escribe "nada llama a grade". ¿Qué respalda el registro, y qué haría verdadera la frase del agent?

## Respuesta corta

`complete` significa que el motor devolvió toda referencia de call resuelta sin un límite de lectura conocido; el diagnóstico junto a ella dice que las calls computadas o indirectas no resueltas permanecen desconocidas. La única referencia entrante es una referencia `DATA` desde la tabla de function starts, no una instrucción call, así que el registro respalda "ninguna instrucción call resuelta apunta a esta función en este build". La regla de diseño es que la cobertura faltante es desconocida, no ausencia, y la frase del agent necesita o una ejecución o un argumento que cubra las calls indirectas, así que la jugada honesta es registrar un unknown residual con la sonda que lo cerraría.

## Respuesta completa

### Tres valores y un null

`relationship_coverage` declara qué tan completos son los sets de callers y callees: `complete`, `partial` con sus limitaciones y la dirección limitada, o `unknown` con una razón, y `null` para una operación que no reporta relaciones de call. Las salvedades del proveedor se quedan en `limitations` y no hacen la cobertura partial. Una parte de un dossier sí declara su cobertura en números: el value flow reporta si fue truncado y cuántas operaciones, inputs y edges omitió. Un cero ahí es un conteo que la herramienta respalda; un array vacío en otro lugar es un conteo sin tal afirmación.

### La misma lección en otras dos listas vacías

Una comparación de bundles entre dos builds lista diez registros que están solo en un bundle y clasifica cada uno como `unknown` con el tipo `unresolved_branch`, porque un bundle no tiene marcador que diga que es completo. Una vista resumen de una aplicación de seis archivos reporta `semantic_unknowns: 118` y marca su cobertura `unknown`. Cada uno prueba que nada fue observado, nunca que nada exista.

### El registro de lo que sigue abierto

Un unknown residual es un registro durable con un id `unk_`, una cadena de revisiones, un status y la evidencia que lo cerraría. El id es un hash del dominio, la pregunta con el whitespace colapsado, y el scope digest del objetivo, así que dos analistas que preguntan lo mismo sobre el mismo archivo obtienen el mismo id, y un segundo `record_unknown` responde `already-exists`. Cada cambio es una nueva revisión que nombra el digest de la anterior, cada mutación es en sí misma un registro de evidencia con autoridad `analyst-inference`, y solo un registro observado de la autoridad requerida puede marcar una resolución `verified`. El unknown de este dossier pregunta si algo llama a `_grade` en runtime, y su sonda es una ejecución o una lectura de los objetivos computados.

## Seguimientos

- **Nivel 1:** El dossier sí lista una única referencia entrante. ¿Qué es? Esperado: una referencia `DATA` desde la entrada de function starts, que usan el unwinder y el crash reporter, no una instrucción de branch.
- **Nivel 2:** ¿Por qué un cero en los conteos del value flow pesa más que un array callers vacío? Esperado: el conteo es una afirmación declarada sobre truncamiento que la herramienta respalda, mientras que el array no tiene afirmación de completitud más allá de las referencias resueltas.
- **Nivel 2:** ¿Cómo escribes la pregunta abierta para que sobreviva la sesión? Esperado: `record_unknown` con la pregunta, la autoridad y confianza requeridas, y una sonda recomendada; el id se deriva de la pregunta.
- **Nivel 3:** Dos analistas actualizan el mismo unknown. ¿Qué evita que el segundo sobreescriba al primero? Esperado: `update_unknown` toma `expected_revision` y responde `revision-conflict` cuando está desactualizado, así que el segundo relee la head y decide de nuevo.

## Respuestas incorrectas

- "`complete` significa toda call que puede pasar." Significa que toda referencia resuelta fue devuelta; las calls indirectas y computadas siguen desconocidas.
- "Una lista vacía significa ninguna." Significa ninguna observada; la regla de diseño dice que la cobertura faltante es desconocida.
- "Cierra el unknown con una frase en el reporte." Una resolución necesita evidence ids de la confianza y autoridad requeridas, nunca prosa.

## Enseñado en

La [sección de cobertura](../../../manuals/reverse-engineering-101/sections/5-2-residual-unknowns-and-coverage.md) define el campo y el registro de unknown, la [sección de investigación con agent](../../../manuals/reverse-engineering-101/sections/8-2-an-agent-investigation.md) muestra la trampa de la referencia `DATA`, y la [lección de evidencia](../../../phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/) construye la cadena de revisiones.