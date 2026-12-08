---
id: reranker-magic-in-eval
title: The reranker is perfect offline and worse in production
card: rag
kind: debug
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [reranking, cross-encoder, eval-leak, rag-eval]
minutes: 8
lessons: [phases/19-capstone-projects/66-reranker-cross-encoder, phases/19-capstone-projects/69-end-to-end-rag-system]
manuals: []
practice: []
cheatsheet: [rag-production, llm-evaluation]
related: [rag/rerank-pool-size, rag/bi-encoder-vs-cross-encoder]
updated: 2026-11-03
---

Un nuevo reranker cross-encoder eleva el MRR en el fixture offline a un valor casi perfecto. En producción el mismo reranker empeora el resultado top comparado con el retriever solo. Lista las causas que revisas, en orden, y di cómo se muestra cada una.

## Respuesta corta

Revisa primero los datos de entrenamiento: si los pares de entrenamiento etiquetados a mano incluyen las queries del eval, el eval es un test de memoria y el lift es fake. Luego revisa el orden del par en producción, porque un cross-encoder no es simétrico y una query y un documento swapeados colapsan el recall. Luego revisa el pool de candidatos, porque los candidatos de producción vienen del bi-encoder real, y su recall at N topa lo que el reranker puede ver.

## Respuesta completa

### Causa 1: el eval se filtró al entrenamiento

La lección de reranker advierte que si los pares de entrenamiento etiquetados a mano incluyen las queries del eval, el rerank parece mágico. La lección end-to-end hace el punto concreto: sus 14 triples de entrenamiento se parecen a las queries del eval, así que la demo mantiene las queries del eval disjuntas a propósito. Una fuga se muestra como un fixture casi perfecto y un resultado de producción que parece un modelo distinto.

### Causa 2: el par está swapeado

La nota para la query seguida del documento no es la nota para el documento seguido de la query. Alimenta siempre la query primero. Un swap se muestra como un colapso, no como una deriva, porque cada nota se computa en la dirección equivocada.

### Causa 3: el pool no es el pool de producción

Un fixture offline puede entregarle al reranker un pool inventado que siempre contiene el chunk gold. En producción el pool viene del bi-encoder, y el reranker no puede elevar el recall por encima del recall at N del bi-encoder. El arreglo de la lección es pinne el bi-encoder, el cross-encoder y N juntos; un cambio en cualquiera de ellos invalida el eval.

### Qué loggear para que el próximo sea más barato

Loggea la nota cross-encoder rank-1 por query. Una nota top por debajo de un umbral del corpus marca una query fuera de dominio, y un shift en la distribución de notas después de un release marca una regresión antes de que los usuarios lo hagan.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cómo haces la fuga imposible? Esperado: mantén las queries del eval estrictamente fuera de los triples de entrenamiento, incluso sobre un fixture, como hace la lección end-to-end.
- **Nivel 2:** ¿Cómo se ve un par swapeado en los números? Esperado: un colapso en vez de una deriva, porque cada nota se computa para la dirección equivocada.
- **Nivel 3:** ¿Por qué un pool de candidatos sintético infla el resultado offline? Esperado: puede contener el chunk gold cada vez, mientras el recall at N del bi-encoder real topa lo que el reranker ve en producción.
- **Nivel 3:** ¿Qué número loggeas por query para atrapar la próxima regresión? Esperado: la nota cross-encoder rank-1; una nota top por debajo de un umbral del corpus marca una query fuera de dominio.

## Respuestas incorrectas

- "El modelo de producción es un build distinto." Revisa los datos y los inputs antes que los pesos; una fuga y un par swapeado ambos reproducen con los mismos pesos.
- "El fixture es demasiado pequeño para significar algo." El tamaño no crea una fuga; el overlap entre las queries de entrenamiento y de eval sí.
- "Baja N en producción para matchear el fixture." Un N más bajo baja el cap de recall y empeora el pipeline.

## Enseñado en

La lección de [cross-encoder](../../../phases/19-capstone-projects/66-reranker-cross-encoder/) nombra la fuga, la asimetría y el cap del pool, y la lección de [RAG end-to-end](../../../phases/19-capstone-projects/69-end-to-end-rag-system/) mantiene sus triples de entrenamiento disjuntos de sus queries de eval.