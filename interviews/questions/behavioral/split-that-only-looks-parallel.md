---
id: split-that-only-looks-parallel
title: Decide whether to split work across parallel workers
card: behavioral
kind: tradeoff
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer, inference-engineer]
rounds: [behavioral]
tags: [delegation, isolation, merge-contract, parallelism]
minutes: 12
lessons: [phases/14-agent-engineering/45-delegate-with-isolation]
manuals: []
practice: []
cheatsheet: [delegation-feedback]
related: [behavioral/plan-you-would-reject, behavioral/agent-decides-alone]
updated: 2026-11-03
---

Tu manager quiere que una característica termine más rápido y sugiere correr dos coding agents, o dos engineers, en paralelo en ella. Cuéntame sobre una vez que tuviste que tomar esa decisión. ¿Cómo decidiste, y qué preparaste antes de que alguien empezara?

## Respuesta corta

Delego solo cuando el trabajo es realmente independiente: dos investigaciones que responden incógnitas distintas, dos implementaciones con archivos y contratos disjuntos, un revisor que solo lee, o una comprobación externa lenta que corre mientras el trabajo local continúa. Cuando las partes necesitan los mismos archivos, la misma decisión abierta o el mismo ambiente mutable, las mantengo en serie, porque un split paralelo entonces convierte una tarea clara en un problema de coordinación. Antes de que alguien empiece, cada unidad recibe un objetivo, un dueño, rutas de escritura exclusivas, dependencias, una prueba y un handoff.

## Respuesta completa

### La prueba de paralelismo

Tener más workers disponibles no es una razón. El split se justifica cuando se cumple al menos una de estas:

- dos investigaciones pueden responder incógnitas distintas por su cuenta;
- dos implementaciones son dueñas de archivos y contratos disjuntos;
- un revisor puede inspeccionar un artefacto terminado sin cambiarlo;
- una comprobación externa lenta puede correr mientras el trabajo local continúa.

### Una unidad de trabajo es un contrato

"Llévate el backend" no es una unidad. "Implementa la comprobación de duplicados en un archivo nombrado y pruébala con el test de cuenta enfocado" sí. Cada unidad registra el objetivo, un dueño responsable, rutas exclusivas, las unidades completas que espera, la evidencia exacta que devuelve, y un handoff con los archivos cambiados, las decisiones tomadas y el riesgo restante.

### Tres capas de aislamiento

1. Filesystem: worktrees o sandboxes separados detienen ediciones compartidas accidentales.
2. Ownership: el contrato evita que dos workers editen el mismo path a propósito.
3. State: logs y salidas separados evitan que un worker sobrescriba la evidencia de otro.

El aislamiento de filesystem no resuelve el ownership. Dos worktrees limpios pueden producir aun así dos diseños en conflicto. El contrato de merge tiene que arreglar las interfaces compartidas antes de que el trabajo comience.

### Qué hace el integrador

El integrador confirma que cada handoff coincide con su scope, lee la salida de la prueba en vez del resumen, combina los cambios en orden de dependencia, corre el gate completo entre unidades, rechaza crecimiento oculto de scope, y registra los conflictos como decisiones nuevas en vez de ediciones silenciosas. Si integrar significa reescribir la mayor parte del resultado de un worker, el split estuvo mal.

### La decisión que tomé

La vez que más importó, las dos mitades parecían independientes pero ambas necesitaban cambiar el mismo response type. Corrí una unidad corta para arreglar ese contrato primero, luego dejé que las dos implementaciones corrieran en paralelo contra él. El paso serial fue más corto que el conflicto de merge que previno.

## Preguntas de seguimiento

- **Nivel 3:** Una unidad de docs pide ser dueña del directorio completo de la aplicación. ¿Qué pasa? Esperado: el plan se bloquea, porque ese path padre se solapa con los paths de la unidad de implementación.
- **Nivel 3:** Una dependencia de un worker se vuelve invalida a mitad de camino. ¿Cuál es la regla? Esperado: una regla de cancelación escrita decidida antes del inicio, para que el worker pare y devuelva un handoff en vez de construir sobre un contrato muerto.
- **Nivel 4:** ¿Dónde permanece el humano en el bucle cuando los agents hacen el trabajo? Esperado: en las elecciones que cambian comportamiento público, riesgo, autoridad o costo irreversible; los agents son dueños de investigación acotada, implementación, verificación y revisión.
- **Nivel 4:** ¿Cómo sabes que la descomposición fue correcta a posteriori? Esperado: el integrador combinó los handoffs sin reescribirlos, y el conjunto final de archivos cambiados coincidió con la unión de los contratos de las unidades.

## Respuestas equivocadas

- "Dos agents siempre son más rápidos que uno." El trabajo paralelo ahorra wall time solo cuando las piezas son independientes; de lo contrario sube la tasa de falla.
- "Los worktrees separados resuelven los conflictos." Previenen ediciones compartidas accidentales, no dos diseños en conflicto de una interfaz.
- "El integrador arregla lo que no encaje." Si la mayor parte de un resultado debe reescribirse al integrar, el split original fue el error.

## Enseñado en

La [lección de delegación](../../../phases/14-agent-engineering/45-delegate-with-isolation/) da el test de paralelismo, el contrato de unidad y las capas de aislamiento.