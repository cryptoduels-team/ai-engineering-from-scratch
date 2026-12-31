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

Tu puntuación de faithfulness viene de un modelo que lee cada claim junto al contexto recuperado y responde sí o no. La puntuación se ha mantenido cerca del techo durante un mes, sin embargo los revisores siguen encontrando hechos inventados en respuestas sampleadas. El generador y el judge son el mismo modelo. ¿Qué está pasando, y qué cambias?

## Respuesta corta

Un juez de la misma familia que el generador califica su propia salida como más fiel de lo que es, así que el número se queda alto mientras las muestras muestran la verdad. Cambia el juez a una familia de modelo distinta o califica a mano una muestra, y añade una revisión a nivel de muestra, porque una comprobación por oración puede pasar mientras la respuesta entera engaña.

## Respuesta completa

### Cómo está construida la métrica

La evaluación divide la respuesta en afirmaciones con forma de oración, le pregunta al juez si cada afirmación está sostenida por el contexto recuperado, y reporta la fracción que pasa. La lección envía un juez sustituto determinista basado en solapamiento de tokens para que la evaluación corra offline, y cambia a una llamada de modelo en producción. La lección de question answering describe la forma de producción: implicación entre cada afirmación y el contexto, sin necesidad de respuesta de referencia.

### Dos puntos ciegos

1. **Sesgo del juez.** Un modelo califica la salida de su propia familia como más fiel de lo que es. La regla de la lección: usa una familia de modelo distinta para el juez que para el generador, o califica a mano una muestra.
2. **Las microcomprobaciones pierden las macroafirmaciones.** Cada oración puede estar sostenida mientras la respuesta entera dibuja una conclusión que el contexto no sostiene. Añade una revisión cualitativa a nivel de muestra encima de la métrica automatizada.

### Qué cambiar

- Cambia la familia del juez, luego mide el desacuerdo entre el juez viejo y el nuevo sobre el mismo fixture. El ejercicio de la lección hace lo mismo entre el juez simulado y un modelo real.
- Califica a mano una muestra fija cada semana y trátala como el conjunto de calibración para la puntuación automatizada.
- Considera una fidelidad graduada con tres valores, no sostenido, parcialmente sostenido y totalmente sostenido, en vez de un sí o no.
- Mantén la relevancia de la respuesta al lado de la fidelidad. Una respuesta anclada a la pregunta equivocada es fuerte en una métrica y débil en la otra.

## Preguntas de seguimiento

- **Nivel 3:** ¿Cómo dimensionas el problema del juez antes de cambiar nada? Esperado: califica a mano una muestra de afirmaciones y mide el desacuerdo entre el juez y las etiquetas humanas.
- **Nivel 3:** Cada oración pasa pero la respuesta entera engaña. ¿Qué comprobación atrapa eso? Esperado: una revisión cualitativa a nivel de muestra además de la métrica por afirmación.
- **Nivel 4:** ¿Por qué puede coexistir una puntuación de fidelidad alta con una respuesta inútil? Esperado: la fidelidad compara la respuesta con el contexto y no con la pregunta, así que una respuesta fuera de tema pero anclada puntúa alto en fidelidad y bajo en relevancia.
- **Nivel 4:** El equipo quiere el modelo más fuerte disponible como juez, y es también el generador. ¿Qué dices? Esperado: escoge el juez por independencia primero; un juez fuerte de su propia familia aún está sesgado, así que usa otra familia y mantén una muestra de calibración calificada por humanos.

## Respuestas incorrectas

- "La puntuación está alta, así que los revisores están mal." La puntuación es la opinión de un modelo sobre la salida de su propia familia; las respuestas muestreadas son la verdad de referencia.
- "Haz el juez más estricto y el problema se va." Un prompt o umbral más estricto no remueve un sesgo hacia la propia familia del juez; solo otra familia o una muestra humana lo hace.
- "Reemplaza la fidelidad por la relevancia de la respuesta." Miden cosas distintas; la relevancia pregunta si la respuesta aborda la pregunta y no dice nada sobre el anclaje.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) nombra el sesgo del juez y la brecha de la macroafirmación, y la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) describe la fidelidad basada en implicación en producción.
