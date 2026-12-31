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

El recall at k en la etapa de recuperación. Si el fragmento de referencia no está en el top k, ningún reordenador puede traerlo de vuelta y el generador usualmente carece de la evidencia para la respuesta correcta, a menos que otro fragmento llegue a sostenerla, así que las métricas posteriores son difíciles de leer. El recall viene primero en el orden, pero no es una puerta: cuando el recall se sostiene, o cuando otro fragmento recuperado sostiene la evidencia, avanza a la posición y luego al texto generado, porque una falla allí se queda oculta de otro modo.

## Respuesta completa

### Las dos métricas de recuperación

La precisión at k pregunta qué porción del top k es de referencia. Si el conjunto de referencia tiene tres documentos y el top 3 devuelve dos de ellos más uno equivocado, la precisión at 3 es 2 / 3. El recall at k pregunta qué porción del conjunto de referencia está en el top k. Si el top 5 sostiene los tres documentos de referencia, el recall at 5 es 1.0.

Los equipos de producción citan el recall. El generador puede ignorar un fragmento extra con facilidad. No puede inventar una respuesta desde un fragmento que nunca vio.

### El orden de las comprobaciones

| Síntoma | Causa probable | Qué arreglar |
|---|---|---|
| Recall bajo y precisión baja | el troceador cortó la respuesta o el recuperador no puede encontrarla | fronteras de fragmento o la modalidad de recuperación |
| Recall decente, MRR bajo | el fragmento correcto está en el top k pero no en la posición 1 | el reordenador |
| MRR alta, fidelidad baja | el generador inventa contenido a pesar del contexto correcto | el prompt de generación, obligar a citar o rechazar |
| Fidelidad alta, relevancia baja | la respuesta está anclada pero fuera de tema | el reescritor de consultas o el prompt |
| Las cuatro altas, los usuarios aún se quejan | el conjunto de evaluación no representa las consultas reales | añade consultas reales de usuarios a los qrels |

### Mantén la evaluación barata

Reparte los qrels en niveles: un conjunto de humo de 20 consultas que corre en CI, un conjunto de regresión de 200 que corre de noche, y un conjunto profundo de 2000 que corre semanalmente. Trata una regresión de recall como una prueba que falla.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué añade la precisión at k una vez que el recall está bien? Esperado: muestra cuánto de la lista devuelta es ruido, lo que importa cuando un fragmento equivocado envenena la respuesta o desperdicia tokens.
- **Nivel 2:** El recall at 5 está bien pero el fragmento de referencia queda en la posición 4 o 5. ¿Qué métrica muestra eso, y qué etapa arreglas? Esperado: MRR, y el reordenador.
- **Nivel 3:** El recall promedia 90 por ciento y un equipo aún se queja todos los días. ¿Qué está oculto? Esperado: una clase de consulta que siempre falla; divide los qrels por clase, como literal, parafraseada y multi-tema, y reporta cada corte.
- **Nivel 3:** ¿Cómo mantienes la evaluación lo bastante rápida para correrla en cada cambio? Esperado: niveles, con un conjunto de humo de 20 consultas en CI, 200 de noche y 2000 semanalmente.

## Respuestas incorrectas

- "Lee la respuesta y juzga." La respuesta sola no puede decir cuál de las cuatro etapas falló.
- "La precisión at k, porque el ruido causó la respuesta equivocada." La precisión importa una vez que el fragmento correcto está presente; un fragmento faltante es lo primero que se descarta.
- "La fidelidad, porque el modelo alucinó." Una respuesta fiel a los fragmentos equivocados sigue estando mal; la fidelidad solo califica al generador contra lo que vio.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) define las métricas y la tabla de diagnóstico, y la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) dice que midas el recuperador antes que el lector.
