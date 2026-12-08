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

Faithfulness pregunta si cada claim en la respuesta está soportado por el contexto recuperado. Answer relevance pregunta si la respuesta aborda la pregunta. Un resumen grounded de los chunks recuperados que nunca llega a la pregunta scorea alto en faithfulness y bajo en relevancia, y una respuesta corta directa desde la memoria del propio modelo scorea alto en relevancia y bajo en faithfulness.

## Respuesta completa

### Cómo se computa cada una

| Métrica | Input al judge | Salida |
|---|---|---|
| Faithfulness | un claim de la respuesta, más el contexto recuperado | sí o no, agregado a la fracción de claims que pasan |
| Answer relevance | la pregunta, más la respuesta | si la respuesta aborda la pregunta |

El eval divide la respuesta en claims de shape de oración primero. Faithfulness también se llama groundedness, support o attribution. En su forma de producción, la lección de question answering la describe como entailment entre claim y contexto, y la relevancia como generar preguntas hipotéticas desde la respuesta y compararlas con la real.

### Por qué las dos se quedan

Cada una atrapa una falla que la otra no puede ver:

- Faithfulness atrapa un hecho inventado, porque el hecho no tiene soporte en el contexto.
- Relevancia atrapa una respuesta que vagó, porque el judge nunca ve el contexto y solo pregunta si la pregunta fue respondida.

La tabla de diagnóstico en la lección de eval usa el par. MRR alto con faithfulness baja apunta al prompt de generación. Faithfulness alta con relevancia baja apunta al query rewriter o al prompt.

### No se necesita gold answer

Ambas se juzgan contra el contexto y la pregunta, no contra una respuesta de referencia. Eso te deja scorear tráfico en vivo sin labels, al lado de context precision y context recall para el lado de recuperación.

### El sustituto offline

La lección envía un judge determinista basado en overlap de tokens sobre un umbral, para que el eval corra sin llamada de red. No puede leer significado, así que producción lo cambia por un judge modelo de una familia distinta a la del generador.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuál de las dos atrapa una alucinación? Esperado: faithfulness, porque un hecho inventado no tiene soporte en el contexto recuperado.
- **Nivel 2:** ¿A qué etapa apunta relevancia baja con faithfulness alta? Esperado: al query rewriter o al prompt de generación; el contexto era sobre otra cosa, o la respuesta derivó de la pregunta.
- **Nivel 3:** ¿Por qué ninguna métrica necesita una respuesta de referencia? Esperado: ambas se juzgan contra el contexto y la pregunta, lo que las hace usables sobre tráfico en vivo.
- **Nivel 3:** ¿Cuál es el límite del judge offline de la lección? Esperado: cuenta overlap de tokens sobre un umbral, así que no puede leer significado; producción usa un judge modelo, de una familia distinta a la del generador.

## Respuestas incorrectas

- "Son lo mismo, una respuesta fiel es relevante." Una respuesta fiel puede resumir el contexto e ignorar la pregunta.
- "Relevancia basta cuando la recuperación es buena." Relevancia nunca ve el contexto, así que una respuesta desde la memoria del modelo puede ser relevante y no grounded.
- "Faithfulness necesita una gold answer." Se juzga contra el contexto recuperado, que es por lo que funciona sobre tráfico en vivo.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) define ambas métricas y el judge sustituto, y la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) da las formas de producción.