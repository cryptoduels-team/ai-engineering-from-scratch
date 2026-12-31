---
id: faithfulness-vs-relevance
title: Faithfulness and answer relevance grade different things
card: rag
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-breadth]
tags: [faithfulness, answer-relevance, rag-eval, llm-judge]
minutes: 7
lessons: [phases/19-capstone-projects/68-rag-eval-precision-recall, phases/05-nlp-foundations-to-advanced/13-question-answering]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [rag/judge-grades-its-own-work, rag/recall-at-k-first]
updated: 2026-11-03
---

Dos métricas de calificación de respuesta se sientan en tu reporte de eval de RAG: faithfulness y answer relevance. Un compañero dice que miden lo mismo y quiere soltar una. Explica qué califica cada una, y da una respuesta que scoree alto en una y bajo en la otra.

## Respuesta corta

La fidelidad pregunta si cada afirmación de la respuesta está sostenida por el contexto recuperado. La relevancia de la respuesta pregunta si la respuesta aborda la pregunta. Un resumen anclado de los fragmentos recuperados que nunca llega a la pregunta puntúa alto en fidelidad y bajo en relevancia, y una respuesta corta directa desde la memoria del propio modelo puntúa alto en relevancia y bajo en fidelidad.

## Respuesta completa

### Cómo se calcula cada una

| Métrica | Entrada al juez | Salida |
|---|---|---|
| Fidelidad | una afirmación de la respuesta, más el contexto recuperado | sí o no, agregado a la fracción de afirmaciones que pasan |
| Relevancia de la respuesta | la pregunta, más la respuesta | si la respuesta aborda la pregunta |

La evaluación divide la respuesta en afirmaciones con forma de oración primero. La fidelidad también se llama anclaje, soporte o atribución. En su forma de producción, la lección de question answering la describe como implicación entre afirmación y contexto, y la relevancia como generar preguntas hipotéticas desde la respuesta y compararlas con la real.

### Por qué las dos se quedan

Cada una atrapa una falla que la otra no puede ver:

- La fidelidad atrapa un hecho inventado, porque el hecho no tiene soporte en el contexto.
- La relevancia atrapa una respuesta que se fue por las ramas, porque el juez nunca ve el contexto y solo pregunta si la pregunta fue respondida.

La tabla de diagnóstico en la lección de evaluación usa el par. MRR alto con fidelidad baja apunta al prompt de generación. Fidelidad alta con relevancia baja apunta al reescritor de consultas o al prompt.

### No se necesita respuesta de referencia

Ambas se juzgan contra el contexto y la pregunta, no contra una respuesta de referencia. Eso te deja puntuar tráfico en vivo sin etiquetas, al lado de la precisión y la exhaustividad de contexto para el lado de recuperación.

### El sustituto offline

La lección envía un juez determinista basado en solapamiento de tokens sobre un umbral, para que la evaluación corra sin llamada de red. No puede leer significado, así que producción lo cambia por un juez modelo de una familia distinta a la del generador.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuál de las dos atrapa una alucinación? Esperado: la fidelidad, porque un hecho inventado no tiene soporte en el contexto recuperado.
- **Nivel 2:** ¿A qué etapa apunta relevancia baja con fidelidad alta? Esperado: al reescritor de consultas o al prompt de generación; el contexto era sobre otra cosa, o la respuesta derivó de la pregunta.
- **Nivel 3:** ¿Por qué ninguna métrica necesita una respuesta de referencia? Esperado: ambas se juzgan contra el contexto y la pregunta, lo que las hace usables sobre tráfico en vivo.
- **Nivel 3:** ¿Cuál es el límite del juez offline de la lección? Esperado: cuenta solapamiento de tokens sobre un umbral, así que no puede leer significado; producción usa un juez modelo, de una familia distinta a la del generador.

## Respuestas incorrectas

- "Son lo mismo, una respuesta fiel es relevante." Una respuesta fiel puede resumir el contexto e ignorar la pregunta.
- "La relevancia basta cuando la recuperación es buena." La relevancia nunca ve el contexto, así que una respuesta desde la memoria del modelo puede ser relevante y no estar anclada.
- "La fidelidad necesita una respuesta de referencia." Se juzga contra el contexto recuperado, que es por lo que funciona sobre tráfico en vivo.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) define ambas métricas y el juez sustituto, y la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) da las formas de producción.
