---
id: judge-calibration-before-trust
title: Before a judge score can gate a release
card: evaluation
kind: concept
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, agentic-ai-engineer]
rounds: [ml-depth, design-review]
tags: [llm-as-judge, calibration, spearman, rubric]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks]
manuals: []
practice: []
cheatsheet: [llm-evaluation, generative-evaluation]
related: [evaluation/pick-the-eval-method]
updated: 2026-11-03
---

Escribiste una rúbrica, y un modelo judge ahora puntúa la fidelidad de tu sistema de recuperación. El dashboard muestra una media alta, y el equipo lo quiere usar como la puerta de release desde el lunes. ¿Qué tiene que pasar antes de que este número pueda bloquear o aprobar un release?

## Respuesta corta

Calibra el evaluador contra personas primero. Etiqueta a mano unos 100 casos, puntúalos con el evaluador, y computa la correlación de Spearman entre los dos rankings. Bajo 0.7 la rúbrica necesita trabajo y el número es ruido. Luego congela el modelo del evaluador y su versión, y lee los scores bajos tanto como la media.

## Respuesta completa

### Por qué un score crudo de judge miente

Un evaluador falla de tres maneras silenciosas. Carga sesgos: prefiere respuestas más largas, respuestas de su propia familia de modelos y respuestas que coinciden con el estilo del prompt. Puede retornar JSON malo, que se vuelve un score faltante que sale del agregado y sube la media. Deriva: una versión nueva de judge cambia toda métrica a la vez.

### La ejecución de calibración

1. Etiqueta al menos 50 casos a mano; la lección usa 100. Cubre el fondo de la distribución, no solo casos fáciles.
2. Puntúa los mismos casos con el evaluador.
3. Grafica el evaluador contra el humano y computa la correlación de rangos de Spearman.
4. Una correlación bajo 0.7 significa que la rúbrica necesita trabajo. Un evaluador en 0.3 es ruido.

Usa un evaluador de una familia de modelos distinta a la del generador. Un modelo que califica a su propia familia infla la puntuación en ~10 a 20 por ciento.

### Después de la ejecución

- Congela el modelo del evaluador y su versión. Cuando actualices, corre el evaluador viejo y el nuevo sobre el mismo baseline antes de comparar nada.
- Inspecciona el cuantil bajo. Una media de 0.85 puede esconder un 5 por ciento de fallas catastróficas.
- Versiona el eval set y etiquétalo con cada cambio, para que una puntuación de este mes signifique lo mismo que uno del mes pasado.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué Spearman y no la diferencia media entre puntuaciones de judge y humanos? Esperado: Spearman compara rankings, así que un evaluador que es duro pero ordena los casos de la misma manera aún pasa.
- **Nivel 2:** ¿Cuál es el set etiquetado a mano más pequeño que acepta la lección? Esperado: rechaza un evaluador probado con menos de 50 ejemplos etiquetados por humanos.
- **Nivel 3:** El evaluador es el mismo modelo que escribe las respuestas. ¿Qué mostrará probablemente la ejecución de calibración? Esperado: scores inflados en ~10 a 20 por ciento; cambia el evaluador a otra familia de modelos.
- **Nivel 3:** La correlación pasa, pero el decil bajo sostiene scores seguros equivocados. ¿Lanzas? Esperado: no; la correlación de la media puede esconder fallas catastróficas, así que inspecciona el 10 por ciento más bajo antes de que el número gatee algo.

## Respuestas equivocadas

- "La rúbrica es clara, así que el judge está bien." Los sesgos de longitud y familia sobreviven una rúbrica clara; solo una correlación contra etiquetas humanas muestra su tamaño.
- "Coincide con nuestra métrica vieja, así que está calibrado." La métrica vieja puede compartir el sesgo; calibra contra personas.
- "Calíbralo una vez y sigue actualizando el judge." Cada versión de judge cambia cada puntuación; congela la versión o re-corre la referencia en paralelo.

## Enseñado en

La [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) da la receta de calibración y las tres fallas silenciosas de un judge.