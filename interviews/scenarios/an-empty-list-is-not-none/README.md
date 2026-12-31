---
id: an-empty-list-is-not-none
title: An empty list that an agent read as none
card: scenarios
kind: incident
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [evidence, coverage, unknowns, reverse-engineering, agents]
minutes: 25
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: []
related: [scenarios/plausible-is-not-equal, scenarios/exit-zero-was-not-a-pass]
updated: 2026-11-03
system:
  version: rea 6.7.0 at 27dc42d with the Ghidra provider
  model: no model; the fixtures are the ledger binaries built at -O1 and -O2
  hardware: un Mac aarch64
source:
  - manuals/reverse-engineering-101/capture/out/10-mcp-09-analyze-function-percent-change-O1.json
  - manuals/reverse-engineering-101/capture/out/11-inspect-evidence-bundle-O1.json
  - manuals/reverse-engineering-101/sections/5-2-residual-unknowns-and-coverage.md
  - manuals/reverse-engineering-101/sections/4-6-analyze-function-and-pseudocode.md
---

## Situación

Un coding agent investiga el ejecutable arm64 `ledger-arm64-O1` a través del servidor MCP de rea, con el proveedor de Ghidra detrás. Su tarea es una revisión de seguridad de la división en `_percent_change`. El agent llama `analyze_function` una vez y escribe en su reporte: "La función es una hoja. No llama a nada, así que la división no puede alcanzar un callback ni un handler." Un reviewer pregunta de dónde sale esa frase. El agent señala una línea del dossier, el array `callees`, que está vacío.

El reviewer no acepta la línea como prueba y te pide que digas qué establece y qué no establece el dossier. Tienes el dossier, la fila del mismo registro en el bundle summary, y las páginas del manual que describen ambos. El reporte vence en una hora, y la frase sobre la hoja es la sobre la que descansa el resto de la revisión.

## Evidencia

- [el array callees del dossier](evidence/the-callees-line.txt)
- [el array unresolved_calls del mismo dossier](evidence/unresolved-calls.txt)
- [el bloque relationship_coverage del registro](evidence/the-coverage-block.txt)
- [las diez limitaciones del registro](evidence/the-limitations.txt)
- [los conteos de value_flow del mismo registro en el bundle summary](evidence/value-flow-counts.txt)
- [la cabecera del bundle summary](evidence/bundle-summary-head.txt)
- [la faceta de assembly del mismo dossier](evidence/the-assembly-facet.txt)

## Preguntas

1. El array callees está vacío. Nombra dos estados distintos del mundo que producen esa misma línea.
2. ¿Qué campo del registro dice qué tan completo es el set de callees, y qué cubre su valor?
3. La lista de limitaciones es larga. ¿Cuál califica al array callees, y cómo cambia la frase del reporte?
4. El bundle summary reporta conteos para el value flow. ¿Por qué rea respalda un cero ahí y no un array vacío en el dossier?
5. ¿Qué evidencia en el mismo registro zanja si la función hace una llamada? Escribe la frase que el reporte debería llevar en vez de esa.
6. Si ninguna faceta zanjara la pregunta, ¿qué registrarías, y qué la cerraría?

## Recorrido

1. **Separa el array de la afirmación.** Un array `callees` vacío dice que el proveedor no devolvió ninguna referencia de llamada resuelta. No dice que no exista ninguna llamada. Los dos estados que dan la misma línea son una función sin llamadas y una función cuyas llamadas Ghidra no pudo resolver a un destino. El agent eligió un estado sin mirar más.
2. **Lee la segunda lista vacía.** `unresolved_calls` también está vacío. Eso elimina un caso: Ghidra no vio ningún call site con destino desconocido. No elimina flujos computados o indirectos que nunca llegaron a ser una referencia en absoluto.
3. **Lee el bloque de coverage.** `relationship_coverage.status` es `complete`, y su diagnóstico dice que solo se devuelven referencias de llamada resueltas de Ghidra, y que las llamadas computadas o indirectas sin resolver quedan desconocidas. Complete significa que rea devolvió el set resuelto completo sin límite de lectura. Es una afirmación sobre la lectura del proveedor, no sobre el programa en tiempo de ejecución.
4. **Busca la limitación que aplica.** La séptima de las diez cadenas dice que los metadatos de referencia resueltos identifican los bordes que Ghidra encontró, y que los flujos sin destino sin resolver quedan desconocidos. El registro mismo te dice cómo leer sus arrays vacíos. La regla del manual es la misma: coverage faltante significa desconocido, no ausente.
5. **Compara con un conteo que lleva una afirmación.** El bundle summary muestra el objeto `value_flow` del mismo registro: `truncated` es false, y las operaciones, entradas y bordes omitidos son todos 0. Esos ceros vienen con una opción que dice que no se cortó nada. El array `callees` no lleva tal flag. Un cero con una afirmación de truncamiento es un conteo. Una lista vacía sin una es una observación de que no se vio nada.
6. **Lee los contadores de desconocidos.** La cabecera del summary dice que `unknown_revisions` es 0. Ese número significa que no se había registrado ningún desconocido cuando el bundle fue exportado. No significa que la investigación no tenga preguntas abiertas.
7. **Usa la faceta observada.** La faceta de assembly contiene seis instrucciones: una comparación y salto en cero, una resta, un movimiento de la constante, una multiplicación, una división con signo, y un return. Ninguna transfiere control a otra función. El assembly es el texto de Listing que Ghidra observó, y es la evidencia que la afirmación de hoja necesita. El array callees era la línea equivocada para citar una frase verdadera.

## Resolución

La afirmación en el reporte era correcta, y la evidencia debajo era equivocada. La frase corregida dice: "El assembly de `_percent_change` tiene seis instrucciones y ninguna instrucción de llamada; el dossier reporta ningún callee resuelto con coverage completo sobre referencias resueltas, y el registro afirma que los flujos sin destino sin resolver quedan desconocidos." El reporte cita la faceta de assembly, el bloque de coverage y la limitación, y cita el array `callees` solo como observación secundaria.

El equipo también cambia cómo escribe el agent. Una regla en sus instrucciones ahora dice que una lista vacía se reporta como "ninguna observada" con el estado de coverage al lado, nunca como "ninguna". Cuando ninguna faceta observada zanja una pregunta, el agent llama `record_unknown` con la pregunta, la autoridad que la cerraría, y una sonda recomendada. Para una pregunta de llamada sería la autoridad `shipped-artifact` y confianza `observed`, desde el assembly o un capture del proceso, como ya piden los desconocidos que abre `compare_functions`.

## Desvíos

- "El array callees está vacío y el coverage está completo, así que la función prueba que no llama a nada." Complete cubre las referencias resueltas que Ghidra devolvió. La limitación del registro mismo dice que los flujos sin destino sin resolver quedan desconocidos.
- "Registra un desconocido residual y publica el reporte con la pregunta abierta." El mismo registro contiene una faceta observada que responde la pregunta. Lee cada faceta antes de abrir un desconocido.
- "El bundle summary dice cero desconocidos, así que no hay nada abierto." Ese contador reporta los desconocidos que fueron registrados. No puede contar las preguntas que nadie anotó.
- "Confía en el pseudocódigo; tampoco muestra ninguna llamada a función." El pseudocódigo es una lectura del decompiler con tipos de baja confianza, como el mismo manual muestra para esta función. Cita las instrucciones, no la lectura de ellas.

## Generaliza

Una lista en un resultado de herramienta es una afirmación sobre lo que la herramienta vio, no sobre lo que existe. Antes de convertir una lista vacía en "ninguna", busca el campo que afirma el coverage de esa lista y la limitación que la califica, y prefiere un conteo que viene con una opción de truncamiento sobre un array que no viene con nada. Cuando una faceta es una interpretación, busca la faceta que es una observación de lo mismo, y cita esa. Cuando ninguna observación zanja la pregunta, escribe la pregunta junto con la evidencia que la cerraría.

## Enseñado en

La [página de coverage de Reverse Engineering 101](../../../manuals/reverse-engineering-101/sections/5-2-residual-unknowns-and-coverage.md#lo-que-prueba-una-lista-vacía) lee estas mismas líneas, la [página del dossier](../../../manuals/reverse-engineering-101/sections/4-6-analyze-function-and-pseudocode.md) lista las dieciséis facetas y muestra las seis instrucciones, la [lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) nombra una afirmación que va más allá de su evidencia como una alucinación de agent, y [la lección 35](../../../phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/) construye el ledger de desconocidos en Python.