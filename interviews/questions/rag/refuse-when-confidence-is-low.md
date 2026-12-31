---
id: refuse-when-confidence-is-low
title: Let the assistant say it does not know
card: rag
kind: design
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [refusal, hallucination, citations, threshold]
minutes: 10
lessons: [phases/19-capstone-projects/69-end-to-end-rag-system, phases/05-nlp-foundations-to-advanced/13-question-answering, phases/19-capstone-projects/08-production-rag-chatbot, phases/19-capstone-projects/66-reranker-cross-encoder]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/design-rag-over-company-docs, rag/faithfulness-vs-relevance]
updated: 2026-11-03
---

Tu asistente de documentos responde cada pregunta, incluidas las que el corpus no cubre, y las respuestas inventadas son las que los usuarios recuerdan. Diseña el path que le deja al sistema decir que no sabe, y di cómo mides que el path funciona.

## Respuesta corta

Registra la puntuación rank-1 del reordenador para cada consulta y rechaza cuando cae por debajo de un umbral específico del corpus, en vez de entregarle fragmentos débiles al generador. Dile al generador que responda solo desde los fragmentos, que cite cada afirmación y que diga que no sabe cuando los fragmentos no responden. Mide la calibración del rechazo: en preguntas cuya respuesta no está en el almacén, cuenta con qué frecuencia el sistema rechaza, y sigue la tasa de falsa confianza.

## Respuesta completa

### Puerta 1: antes de la generación

La lección de reordenador registra la puntuación cross-encoder rank-1. Una consulta cuya puntuación más alta se sitúa por debajo de un umbral específico del corpus es un acierto fuera de dominio, y la lección end-to-end la rechaza: el generador devuelve el texto de rechazo sin citación. El capstone de producción lo llama modo de duda y mide la caída en la falsa confianza. La lección de question answering arranca más simple, con un umbral sobre la similitud superior de recuperación, y lo ajusta sobre un conjunto apartado.

### Puerta 2: dentro de la generación

El prompt le dice al modelo que use solo los fragmentos, que cite cada afirmación con su anclaje, y que diga que no sabe cuando los fragmentos no responden. La lección de question answering midió que la instrucción explícita de anclaje y rechazo corta la alucinación en 40 a 60 por ciento contra un prompt ingenuo.

### Puerta 3: después de la generación

Analiza la respuesta y revisa cada afirmación contra el pasaje que cita su anclaje. Una afirmación sin anclaje, o con un anclaje cuyo pasaje no enuncia la afirmación, se descarta o se devuelve para volver a preguntar. Una respuesta que se coló pasada la puerta de puntuación entonces no puede enviar una afirmación que su pasaje citado no sostenga.

### Cómo medirlo

- **Calibración del rechazo.** Sobre un conjunto de preguntas sin respuesta en el almacén, la porción que el sistema rechaza.
- **Tasa de falsa confianza.** La porción de esas preguntas que igualmente recibió una respuesta.
- **Tasa de rechazo incorrecto.** Sobre preguntas dentro del corpus, la porción rechazada. Un umbral demasiado alto falla aquí.

Mueve el umbral sobre el conjunto apartado, nunca sobre anécdotas de producción, y vuelve a ajustarlo cuando cambie el modelo de embeddings, el reordenador o el corpus.

## Preguntas de seguimiento

- **Nivel 3:** ¿De dónde viene el umbral? Esperado: de la distribución de puntuaciones rank-1 sobre un conjunto apartado con preguntas dentro y fuera del corpus conocidas; es específico del corpus.
- **Nivel 3:** ¿Qué necesita el prompt del generador además de "usa solo el contexto"? Esperado: citar cada afirmación con su anclaje y decir que no sabe cuando los fragmentos no responden; la instrucción explícita cortó la alucinación en 40 a 60 por ciento en la lección de question answering.
- **Nivel 4:** Demasiados rechazos también son una falla. ¿Cómo lo balanceas? Esperado: sigue la tasa de falsa confianza en preguntas fuera del corpus al lado de la tasa de rechazo incorrecto en preguntas dentro del corpus, y mueve el umbral sobre el conjunto apartado.
- **Nivel 4:** ¿Cómo funciona el filtro posterior de citaciones con la puerta de rechazo? Esperado: cada afirmación se revisa contra el pasaje que cita su anclaje, y una afirmación sin anclaje o con un pasaje que no la enuncia se descarta o se vuelve a preguntar, para que una respuesta débil que pasó la puerta de puntuación no pueda enviar una afirmación sin soporte.

## Respuestas incorrectas

- "Dile al modelo que tenga cuidado." Una instrucción no puede ver las puntuaciones de recuperación; la primera puerta pertenece antes de la generación.
- "Rechaza cuando la recuperación devuelve menos de k fragmentos." Un conteo no es confianza; los fragmentos débiles aún llenan k lugares.
- "Fija el umbral una vez desde el fixture." Es específico del corpus y se mueve cuando cambian el modelo de embeddings, el reordenador o el corpus.

## Enseñado en

La lección de [RAG end-to-end](../../../phases/19-capstone-projects/69-end-to-end-rag-system/) construye el camino de rechazo y el generador citado, la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) define la calibración del rechazo, el capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) añade el modo de duda, y la lección de [cross-encoder](../../../phases/19-capstone-projects/66-reranker-cross-encoder/) registra la puntuación rank-1.
