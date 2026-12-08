---
id: recall-at-k-first
title: The first metric to read after a wrong answer
card: rag
kind: concept
level: 1
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [screen, ml-breadth]
tags: [rag-eval, recall, precision, qrels]
minutes: 6
lessons: [phases/19-capstone-projects/68-rag-eval-precision-recall, phases/05-nlp-foundations-to-advanced/13-question-answering]
manuals: []
practice: []
cheatsheet: [llm-evaluation, rag-production]
related: [rag/diagnose-from-the-metric-table, rag/rag-or-fine-tune]
updated: 2026-11-03
---

Un usuario reporta que el asistente de documentos dio una respuesta equivocada. El pipeline tiene un chunker, un retriever, un reranker y un generador. Recibes una métrica para mirar antes que nada. ¿Cuál, y por qué esa?

## Respuesta corta

El recall at k en la etapa de recuperación. Si el chunk gold no está en el top k, ningún reranker puede traerlo de vuelta y el generador usualmente carece de la evidencia para la respuesta correcta, a menos que otro chunk ocurra sostenerla, así que las métricas posteriores son difíciles de leer. El recall viene primero en el orden, pero no es una puerta: cuando el recall se sostiene, o cuando otro chunk recuperado sostiene la evidencia, avanza a la posición de rank y luego al texto generado, porque una falla allí se queda oculta de otro modo.

## Respuesta completa

### Las dos métricas de recuperación

Precision at k pregunta qué porción del top k es gold. Si el set gold tiene tres documentos y el top 3 devuelve dos de ellos más uno equivocado, la precision at 3 es 2 / 3. El recall at k pregunta qué porción del set gold está en el top k. Si el top 5 sostiene los tres documentos gold, el recall at 5 es 1.0.

Los equipos de producción citan el recall. El generador puede ignorar un chunk extra con facilidad. No puede inventar una respuesta desde un chunk que nunca vio.

### El orden de los chequeos

| Síntoma | Causa probable | Qué arreglar |
|---|---|---|
| Recall bajo y precision baja | el chunker cortó la respuesta o el retriever no puede encontrarla | fronteras de chunk o la modalidad de recuperación |
| Recall decente, MRR bajo | el chunk correcto está en el top k pero no en la posición 1 | el reranker |
| MRR alta, faithfulness baja | el generador inventa contenido a pesar del contexto correcto | el prompt de generación, cite o refuse |
| Faithfulness alta, relevancia baja | la respuesta está grounded pero fuera de tema | el query rewriter o el prompt |
| Las cuatro altas, los usuarios aún se quejan | el set de eval no representa las queries reales | añade queries reales de usuarios a los qrels |

### Mantén el eval barato

Tier-ea los qrels: un set de smoke de 20 queries que corre en CI, un set de regresión de 200 que corre nightly, y un set profundo de 2000 que corre semanalmente. Trata una regresión de recall como un test que falla.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué añade la precision at k una vez que el recall está bien? Esperado: muestra cuánto de la lista devuelta es ruido, lo que importa cuando un chunk equivocado envenena la respuesta o desperdicia tokens.
- **Nivel 2:** El recall at 5 está bien pero el chunk gold se sienta en rank 4 o 5. ¿Qué métrica muestra eso, y qué etapa arreglas? Esperado: MRR, y el reranker.
- **Nivel 3:** El recall promedia 90 por ciento y un equipo aún se queja todos los días. ¿Qué está oculto? Esperado: una clase de query que siempre falla; shortea los qrels por clase, como literal, parafraseada y multi-tema, y reporta cada slice.
- **Nivel 3:** ¿Cómo mantienes el eval lo bastante rápido para correrlo en cada cambio? Esperado: tiers, con un set de smoke de 20 queries en CI, 200 nightly y 2000 semanalmente.

## Respuestas incorrectas

- "Lee la respuesta y juzga." La respuesta sola no puede decir cuál de las cuatro etapas falló.
- "La precision at k, porque el ruido causó la respuesta equivocada." La precision importa una vez que el chunk correcto está presente; un chunk faltante es lo primero que se descarta.
- "Faithfulness, porque el modelo alucinó." Una respuesta fiel a los chunks equivocados sigue estando mal; la faithfulness solo califica al generador contra lo que vio.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) define las métricas y la tabla de diagnóstico, y la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) dice que midas el retriever antes que el reader.