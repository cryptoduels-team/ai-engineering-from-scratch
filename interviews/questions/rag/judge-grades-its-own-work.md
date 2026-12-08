---
id: judge-grades-its-own-work
title: Faithfulness stays high while reviewers find invented facts
card: rag
kind: debug
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [faithfulness, llm-judge, rag-eval, bias]
minutes: 10
lessons: [phases/19-capstone-projects/68-rag-eval-precision-recall, phases/05-nlp-foundations-to-advanced/13-question-answering]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [rag/diagnose-from-the-metric-table, rag/faithfulness-vs-relevance]
updated: 2026-11-03
---

Tu score de faithfulness viene de un modelo que lee cada claim junto al contexto recuperado y responde sí o no. El score se ha mantenido cerca del techo durante un mes, sin embargo los revisores siguen encontrando hechos inventados en respuestas sampleadas. El generador y el judge son el mismo modelo. ¿Qué está pasando, y qué cambias?

## Respuesta corta

Un judge de la misma familia que el generador califica su propio output como más fiel de lo que es, así que el número se queda alto mientras las muestras muestran la verdad. Cambia el judge a una familia de modelo distinta o califica a mano una muestra, y añade una revisión a nivel de muestra, porque un chequeo por oración puede pasar mientras la respuesta entera engaña.

## Respuesta completa

### Cómo está construida la métrica

El eval divide la respuesta en claims de shape de oración, le pregunta al judge si cada claim está soportado por el contexto recuperado, y reporta la fracción que pasa. La lección envía un judge sustituto determinista basado en overlap de tokens para que el eval corra offline, y cambia a una llamada de modelo en producción. La lección de question answering describe la forma de producción: entailment entre cada claim y el contexto, sin necesidad de gold answer.

### Dos puntos ciegos

1. **Bias del judge.** Un modelo califica el output de su propia familia como más fiel de lo que es. La regla de la lección: usa una familia de modelo distinta para el judge que para el generador, o califica a mano una muestra.
2. **Los micro-checks pierden los macro-claims.** Cada oración puede estar soportada mientras la respuesta entera dibuja una conclusión que el contexto no sostiene. Añade una revisión cualitativa a nivel de muestra encima de la métrica automatizada.

### Qué cambiar

- Cambia la familia del judge, luego mide la desacuerdo entre el judge viejo y el nuevo sobre el mismo fixture. El ejercicio de la lección hace lo mismo entre el judge mock y un modelo real.
- Califica a mano una muestra fija cada semana y trátala como el set de calibración para el score automatizado.
- Considera una faithfulness graduada con tres valores, no soportado, parcialmente soportado y totalmente soportado, en vez de un sí o no.
- Mantén la relevancia de respuesta al lado de la faithfulness. Una respuesta grounded a la pregunta equivocada es fuerte en una métrica y débil en la otra.

## Preguntas de seguimiento

- **Nivel 3:** ¿Cómo dimensionas el problema del judge antes de cambiar nada? Esperado: califica a mano una muestra de claims y mide el desacuerdo entre el judge y los labels humanos.
- **Nivel 3:** Cada oración pasa pero la respuesta entera engaña. ¿Qué chequeo atrapa eso? Esperado: una revisión cualitativa a nivel de muestra además de la métrica por claim.
- **Nivel 4:** ¿Por qué puede sentarse un score de faithfulness alto junto a una respuesta inútil? Esperado: la faithfulness compara la respuesta con el contexto y no con la pregunta, así que una respuesta fuera de tema pero grounded scorea alto en faithfulness y bajo en relevancia.
- **Nivel 4:** El equipo quiere el modelo más fuerte disponible como judge, y es también el generador. ¿Qué dices? Esperado: escoge el judge por independencia primero; un judge fuerte de su propia familia aún está biasado, así que usa otra familia y mantén una muestra de calibración calificada por humanos.

## Respuestas incorrectas

- "El score está alto, así que los revisores están mal." El score es la opinión de un modelo sobre el output de su propia familia; las respuestas sampleadas son la ground truth.
- "Haz el judge más estricto y el problema se va." Un prompt o umbral más estricto no remueve un bias hacia la propia familia del judge; solo otra familia o una muestra humana lo hace.
- "Reemplaza faithfulness con answer relevance." Miden cosas distintas; la relevancia pregunta si la respuesta aborda la pregunta y no dice nada sobre el grounding.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) nombra el bias del judge y la brecha del macro-claim, y la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) describe la faithfulness basada en entailment en producción.