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

Loggea la nota rank-1 del reranker para cada query y rechaza cuando cae por debajo de un umbral específico del corpus, en vez de entregarle chunks débiles al generador. Dile al generador que responda solo desde los snippets, que cite cada claim y que diga que no sabe cuando los snippets no responden. Mide la calibración del rechazo: en preguntas cuya respuesta no está en el store, cuenta con qué frecuencia el sistema rechaza, y trackea el false confidence rate.

## Respuesta completa

### Puerta 1: antes de la generación

La lección de reranker loggea la nota cross-encoder rank-1. Una query cuya nota más alta se sitúa por debajo de un umbral específico del corpus es un hit fuera de dominio, y la lección end-to-end la rechaza: el generador devuelve el texto de rechazo sin citación. El capstone de producción lo llama unsure mode y mide la caída en la falsa confianza. La lección de question answering arranca más simple, con un umbral sobre la similitud top de recuperación, y lo tunea sobre un set held-out.

### Puerta 2: dentro de la generación

El prompt le dice al modelo que use solo los snippets, que cite cada claim con su anchor, y que diga que no sabe cuando los snippets no responden. La lección de question answering midió que la instrucción explícita de grounding y rechazo corta la alucinación en 40 a 60 por ciento contra un prompt ingenuo.

### Puerta 3: después de la generación

Parsea la respuesta y revisa cada claim contra el pasaje que su anchor cita. Un claim sin anchor, o con un anchor cuyo pasaje no enuncia el claim, se suelta o se devuelve para un re-preguntar. Una respuesta que se coló pasado el gate de nota entonces no puede enviar un claim que su pasaje citado no soporte.

### Cómo medirlo

- **Calibración del rechazo.** Sobre un set de preguntas sin respuesta en el store, la porción que el sistema rechaza.
- **False confidence rate.** La porción de esas preguntas que igualmente recibió una respuesta.
- **Wrong refusal rate.** Sobre preguntas in-corpus, la porción rechazada. Un umbral demasiado alto falla aquí.

Mueve el umbral sobre el set held-out, nunca sobre anécdotas de producción, y re-túnelo cuando cambie el embedder, el reranker o el corpus.

## Preguntas de seguimiento

- **Nivel 3:** ¿De dónde viene el umbral? Esperado: de la distribución de notas rank-1 sobre un set held-out con preguntas in-corpus y out-of-corpus conocidas; es específico del corpus.
- **Nivel 3:** ¿Qué necesita el prompt del generador besides "usa solo el contexto"? Esperado: citar cada claim con su anchor y decir que no sabe cuando los snippets no responden; la instrucción explícita cortó la alucinación en 40 a 60 por ciento en la lección de question answering.
- **Nivel 4:** Demasiados rechazos también son una falla. ¿Cómo lo balanceas? Esperado: trackea el false confidence rate en preguntas out-of-corpus al lado del wrong refusal rate en preguntas in-corpus, y mueve el umbral sobre el set held-out.
- **Nivel 4:** ¿Cómo funciona el post-filter de citaciones con el gate de rechazo? Esperado: cada claim se revisa contra el pasaje que su anchor cita, y un claim sin anchor o con un pasaje que no lo enuncia se suelta o se re-pregunta, para que una respuesta débil que pasó el gate de nota no pueda enviar un claim sin soporte.

## Respuestas incorrectas

- "Dile al modelo que tenga cuidado." Una instrucción no puede ver las scores de recuperación; la primera puerta pertenece antes de la generación.
- "Rechaza cuando la recuperación devuelve menos de k chunks." Un conteo no es confianza; los chunks débiles aún llenan k slots.
- "Fija el umbral una vez desde el fixture." Es específico del corpus y se mueve cuando cambian el embedder, el reranker o el corpus.

## Enseñado en

La lección de [RAG end-to-end](../../../phases/19-capstone-projects/69-end-to-end-rag-system/) construye el path de rechazo y el generador citado, la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) define la calibración del rechazo, el capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) añade el unsure mode, y la lección de [cross-encoder](../../../phases/19-capstone-projects/66-reranker-cross-encoder/) loggea la nota rank-1.