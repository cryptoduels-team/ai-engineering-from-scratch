---
id: aggregate-hides-tradeoffs
title: The leaderboard winner is worst on code
card: evaluation
kind: tradeoff
level: 4
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [design-review, system-design]
tags: [aggregation, weights, per-category, leaderboard]
minutes: 10
lessons: [phases/19-capstone-projects/41-eval-pipeline, phases/19-capstone-projects/74-leaderboard-aggregation, phases/05-nlp-foundations-to-advanced/28-long-context-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/paired-difference-interval, evaluation/eval-pipeline-take-home]
updated: 2026-11-03
---

Un leaderboard ordena tus modelos candidatos por un solo score agregado, y el modelo top gana por un margen pequeño. Un colega del equipo de code dice que el modelo top es el peor de los tres en su trabajo. Ambos leen el mismo reporte. ¿Cómo es posible esto, qué esconde el agregado, y cómo publicas para que ambos lectores queden servidos?

## Respuesta corta

El agregado es una media ponderada, así que un modelo puede ganar en general y perder en una categoría, y un margen pequeño puede caber dentro del intervalo sobre la media. Publica las medias por categoría junto al agregado, con intervalos, e imprime los pesos. Si el leaderboard además mezcla escalas, una tarea con un rango más amplio domina la media sin que nadie lo note.

## Respuesta completa

### De dónde viene el agregado

El pipeline de eval normaliza cada eval al rango unitario y toma una media ponderada; la mezcla por defecto allí es 0.2 para perplexity, 0.3 para exact match, 0.3 para token F1 y 0.2 para el evaluador. El agregador de la lección del leaderboard toma la media simple sobre las tareas. En ambos casos el titular es una ponderación de varios números, y una ponderación distinta es un ganador distinto.

### Qué esconde

- **Debilidad por categoría.** La columna por categoría, como math, reasoning, code y safety, es el único lugar donde se muestra un modelo que es fuerte en general y débil en code.
- **Desequilibrio de tareas y outliers.** La media es sensible a ambas; el win rate es menos sensible y pierde magnitud.
- **Fuga de escala.** Una tarea que puntúa de 0 a 100 junto a tareas en el rango unitario domina la media, así que el agregador rechaza scores fuera del rango unitario.
- **El margen.** Una brecha pequeña entre las dos primeras medias no significa nada hasta que el bootstrap pareado de su diferencia por tarea excluye cero.

La lección de contexto largo enuncia la misma regla desde otro ángulo: reporta la precisión por categoría, porque los scores agregados esconden grandes diferencias a nivel de tarea.

### Cómo publicar

Tres capas en una página. El agregado arriba con sus pesos impresos. Debajo, cada número por eval o por categoría con intervalos y el win rate. Debajo de eso, los registros por ejemplo que un revisor necesita para perseguir una regresión. Agrega el intervalo de diferencia pareada para los dos primeros modelos, y si una categoría importa al producto, una regla de bloqueo sobre esa categoría.

## Preguntas de seguimiento

- **Nivel 3:** El equipo de code quiere que la categoría de code cuente doble. ¿Cambias el titular? Esperado: no; mantén la tabla sin ponderar y, si se acuerda, agrega una segunda vista ponderada con sus pesos impresos, como el capstone deja la ponderación como un hook explícito.
- **Nivel 3:** Las dos primeras medias difieren menos que sus intervalos. ¿Qué muestra el leaderboard? Esperado: el bootstrap pareado de la diferencia por tarea; si incluye cero los dos están empatados y el orden de ranking es un volado.
- **Nivel 4:** ¿Qué cambio único al reporte habría detenido esta discusión? Esperado: medias por categoría con intervalos debajo del titular, para que la debilidad en code fuera visible en la misma página.

## Respuestas equivocadas

- "El agregado es la respuesta objetiva." Es la respuesta a una ponderación; una ponderación distinta es un ganador distinto.
- "Quita el agregado y muestra solo categorías." El titular existe para que la gente pueda decidir; consérvalo, etiqueta sus pesos y pon las categorías debajo.
- "Ordena por win rate en vez de eso." El win rate esconde la magnitud; publica ambos y el intervalo pareado.

## Enseñado en

El [capstone del pipeline de eval](../../../phases/19-capstone-projects/41-eval-pipeline/) muestra las tres capas de un reporte y el agregado ponderado, el [capstone de agregación de leaderboards](../../../phases/19-capstone-projects/74-leaderboard-aggregation/) agrega categorías e intervalos, y la [lección de evaluación de contexto largo](../../../phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/) advierte que un agregado esconde lo que hace cada tipo de tarea.