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

Revisa primero los datos de entrenamiento: si los pares de entrenamiento etiquetados a mano incluyen las consultas de la evaluación, la evaluación es una prueba de memoria y la ganancia es falsa. Luego revisa el orden del par en producción, porque un cross-encoder no es simétrico y una consulta y un documento intercambiados hunden la exhaustividad. Luego revisa el pool de candidatos, porque los candidatos de producción vienen del bi-encoder real, y su recall at N limita lo que el reordenador puede ver.

## Respuesta completa

### Causa 1: la evaluación se filtró al entrenamiento

La lección de reordenador advierte que si los pares de entrenamiento etiquetados a mano incluyen las consultas de la evaluación, el reordenamiento parece mágico. La lección end-to-end hace el punto concreto: sus 14 triples de entrenamiento se parecen a las consultas de la evaluación, así que la demo mantiene las consultas de la evaluación apartadas a propósito. Una fuga se muestra como un fixture casi perfecto y un resultado de producción que parece un modelo distinto.

### Causa 2: el par está intercambiado

La puntuación para la consulta seguida del documento no es la puntuación para el documento seguido de la consulta. Alimenta siempre la consulta primero. Un intercambio se muestra como un colapso, no como una deriva, porque cada puntuación se calcula en la dirección equivocada.

### Causa 3: el pool no es el pool de producción

Un fixture offline puede entregarle al reordenador un pool inventado que siempre contiene el fragmento de referencia. En producción el pool viene del bi-encoder, y el reordenador no puede elevar la exhaustividad por encima del recall at N del bi-encoder. El arreglo de la lección es fijar el bi-encoder, el cross-encoder y N juntos; un cambio en cualquiera de ellos invalida la evaluación.

### Qué registrar para que el próximo sea más barato

Registra la puntuación cross-encoder rank-1 por consulta. Una puntuación superior por debajo de un umbral del corpus marca una consulta fuera de dominio, y un desplazamiento en la distribución de puntuaciones después de un release marca una regresión antes de que los usuarios lo hagan.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cómo haces la fuga imposible? Esperado: mantén las consultas de la evaluación estrictamente fuera de los triples de entrenamiento, incluso sobre un fixture, como hace la lección end-to-end.
- **Nivel 2:** ¿Cómo se ve un par intercambiado en los números? Esperado: un colapso en vez de una deriva, porque cada puntuación se calcula para la dirección equivocada.
- **Nivel 3:** ¿Por qué un pool de candidatos sintético infla el resultado offline? Esperado: puede contener el fragmento de referencia cada vez, mientras el recall at N del bi-encoder real limita lo que el reordenador ve en producción.
- **Nivel 3:** ¿Qué número registras por consulta para atrapar la próxima regresión? Esperado: la puntuación cross-encoder rank-1; una puntuación superior por debajo de un umbral del corpus marca una consulta fuera de dominio.

## Respuestas incorrectas

- "El modelo de producción es un build distinto." Revisa los datos y las entradas antes que los pesos; una fuga y un par intercambiado se reproducen con los mismos pesos.
- "El fixture es demasiado pequeño para significar algo." El tamaño no crea una fuga; el solapamiento entre las consultas de entrenamiento y de evaluación sí.
- "Baja N en producción para igualar el fixture." Un N más bajo baja el tope de exhaustividad y empeora el pipeline.

## Enseñado en

La lección de [cross-encoder](../../../phases/19-capstone-projects/66-reranker-cross-encoder/) nombra la fuga, la asimetría y el tope del pool, y la lección de [RAG end-to-end](../../../phases/19-capstone-projects/69-end-to-end-rag-system/) mantiene sus triples de entrenamiento disjuntos de sus consultas de evaluación.
