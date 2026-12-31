---
id: pass-at-k-reading
title: Pass at one of 0.6 and pass at five of 0.95
card: evaluation
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [ml-depth, design-review]
tags: [pass-at-k, agent-eval, verifier, variance]
minutes: 8
lessons: [phases/19-capstone-projects/27-eval-harness-fixture-tasks]
manuals: []
practice: []
cheatsheet: [eval-driven-agents, agent-benchmarks]
related: [evaluation/two-pass-at-k-formulas]
updated: 2026-11-03
---

Tu coding agent puntúa un pass at one de 0.6 y un pass at five de 0.95 en la suite de fixtures. Un manager lee esto como un agent que falla; otro lo lee como un agent que pasa. ¿Qué te dice cada número, y qué pones en el reporte?

## Respuesta corta

Pass at one dice que la primera muestra arregla la tarea en unas seis tareas de cada diez. Pass at five dice que al menos una de cinco muestras pasa en casi toda tarea, así que la respuesta correcta usualmente está al alcance y la brecha es la selección. Reporta ambos, con los conteos crudos de pases por tarea, porque pass at k solo esconde a un agent que tiene éxito una vez en veinte intentos.

## Respuesta completa

### Qué computa el harness

El harness corre cada tarea fixture k veces. Cada muestra pasa por un verifier determinista: un archivo iguala un archivo esperado, un regex hace match, o un comando shell sale con cero. La tasa de pase por tarea p es pases sobre muestras. Pass at k es la probabilidad de que k muestras contengan al menos un pase. El harness también almacena los conteos crudos, para que un revisor pueda ver la varianza detrás de la tasa.

### Leyendo la brecha

Un pass at one bajo con un pass at five alto dice que el agent es estocástico, no incapaz. La corrección es muestreo más ranking: genera varios candidatos y deja que un verifier elija. No siempre es más entrenamiento. Sin un selector en producción, el usuario recibe la primera muestra, así que pass at one es el número que sienten.

### Por qué se quedan los dos números

Pass at k encubre una falla real. Un agent que pasa una vez en veinte intentos tiene un pass at twenty respetable y es inútil. El harness imprime ambos para que ningún manager pueda leer el resultado solo.

### El resto del reporte

El harness existe para detener tres fallas: un pase sin verificar, donde el agent reclama éxito y nadie revisa; una regresión no detectada, donde un cambio de prompt hace la tarea ruidosa 4 por ciento mejor y la tarea silenciosa 14 por ciento peor; y deriva por tarea, donde el lunes corrieron 100 tareas y el viernes 95 porque cinco fueron renombradas. Así que el reporte lleva pass at one, pass at k, conteos por tarea, latencia media y de percentil 95, y costo medio, sobre la misma lista fija de tareas cada ejecución.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué necesitas en producción para convertir un pass at five alto en un pass at one alto? Esperado: un verifier que seleccione la muestra aprobada, como tests que corran; sin él el usuario recibe la primera muestra.
- **Nivel 2:** ¿Por qué el harness imprime los conteos crudos de pases junto a la tasa? Esperado: para mostrar la varianza por tarea y exponer una tarea que pasa una vez en muchos intentos.
- **Nivel 3:** La tasa de pase subió del lunes al viernes mientras cinco fixtures fueron renombradas. ¿Es real? Esperado: no; el set de tareas cambió, así que las ejecuciones no son comparables, y el harness debe correr cada fixture cada vez en un orden fijo.
- **Nivel 3:** ¿Cuáles tres modos de falla existe el harness para prevenir? Esperado: pase sin verificar, regresión no detectada entre tareas, y deriva en el set de tareas.

## Respuestas equivocadas

- "Pass at five es el score real." Mide el techo con selección; los usuarios reciben una muestra a menos que construyas el selector.
- "Un pass at one de 0.6 significa que el agent está roto." Significa que la primera muestra falla en cuatro tareas de cada diez; el pass at five alto dice que la capacidad está ahí y la selección es la brecha.
- "Confía en el reporte de éxito propio del agent." El éxito autorreportado es el primer modo de falla que el harness existe para remover; un verifier determinista decide.

## Enseñado en

El [capstone del eval harness con tareas fixture](../../../phases/19-capstone-projects/27-eval-harness-fixture-tasks/) define pass at one y pass at k y explica por qué se reportan ambos.