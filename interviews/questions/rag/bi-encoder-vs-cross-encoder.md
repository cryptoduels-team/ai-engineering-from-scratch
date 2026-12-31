---
id: bi-encoder-vs-cross-encoder
title: The retriever model and the reranker model
card: rag
kind: concept
level: 1
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-depth]
tags: [reranking, cross-encoder, bi-encoder, latency]
minutes: 6
lessons: [phases/19-capstone-projects/66-reranker-cross-encoder, phases/11-llm-engineering/07-advanced-rag]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/rerank-pool-size, rag/cross-encoder-passes-per-query]
updated: 2026-11-03
---

Un pipeline de recuperación usa un modelo para encontrar chunks candidatos y un segundo modelo para ordenarlos. Explica qué ve cada modelo como entrada, y por qué el segundo modelo no corre sobre el corpus entero.

## Respuesta corta

Un bi-encoder convierte la consulta y cada documento en un vector por separado y luego compara los vectores, así que cada vector de documento se calcula una vez, en tiempo de indexación. Un cross-encoder lee la consulta y un documento juntos como una sola secuencia y devuelve una puntuación de relevancia, así que puede ver cómo interactúan los dos textos. Esa puntuación cuesta un forward pass por cada par, así que el cross-encoder corre solo sobre una lista corta de candidatos.

## Respuesta completa

### La forma de la entrada

El bi-encoder asigna un vector a cada texto. El vector de la consulta y los vectores de los documentos viven en el mismo espacio, y la puntuación es el coseno entre ellos. Las dos codificaciones nunca se ven entre sí, así que el modelo tiene que comprimir todo lo útil de un documento en un vector sin conocer la pregunta.

El cross-encoder toma `[CLS] query_tokens [SEP] document_tokens [SEP]` como una secuencia. La atención corre a través de la unión, así que cada token del documento puede atender a cada token de la consulta. La salida en la primera posición entra a una cabeza lineal que da un número.

### El costo

El bi-encoder calcula los vectores una vez y responde consultas para siempre. El cross-encoder corre una vez por par. Sobre un corpus de 10 millones de documentos eso son 10 millones de forward passes para una consulta, lo que ningún presupuesto de solicitud permite. La lección de RAG avanzado pone la brecha en 100 a 1000 veces más lento que un bi-encoder.

### El escalonamiento

Recupera el top N con el modelo barato y luego reordena N a K con el caro. N es pequeño, 50 a 200. La calidad es la del cross-encoder, limitada por la exhaustividad de la primera etapa en N. Un N bajo limita la calidad, no solo la latencia.

El punto de producción es un cross-encoder de unos 22M parámetros. Los reordenadores más grandes se guardan para trabajo offline o para un K muy pequeño.

## Preguntas de seguimiento

- **Nivel 1:** ¿Cuál de las dos salidas puedes calcular antes de que llegue cualquier consulta? Esperado: los vectores de documento del bi-encoder; una puntuación de cross-encoder depende de la consulta.
- **Nivel 2:** ¿Qué limita la calidad del pipeline de dos etapas? Esperado: la exhaustividad de la primera etapa en N, porque el reordenador solo puede reordenar lo que el recuperador devolvió.
- **Nivel 2:** ¿Importa el orden de los dos textos en el par? Esperado: sí, el cross-encoder no es simétrico; pasa la consulta primero, o la exhaustividad se desploma.
- **Nivel 3:** Un equipo promete un p95 bajo 100 ms con un reordenador de 22M parámetros. ¿Qué planeas primero? Esperado: memoria, porque los pesos ocupan 88 MB en float32, y procesamiento por lotes, porque puntuar los N candidatos uno por uno multiplica la latencia por N.

## Respuestas incorrectas

- "El cross-encoder es un mejor modelo de embeddings." No produce un embedding; produce una puntuación para una consulta y un documento.
- "Corre el cross-encoder sobre cada chunk para la mejor calidad." Sobre un corpus de 10 millones de documentos eso son 10 millones de forward passes por consulta.
- "Un reordenador más grande siempre gana." La clase de 22M parámetros es el punto de producción; los modelos más grandes pierden más latencia de la que ganan y se guardan para reordenar offline o un K muy pequeño.

## Enseñado en

La lección de [cross-encoder](../../../phases/19-capstone-projects/66-reranker-cross-encoder/) construye el pipeline de dos etapas, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) da la brecha de costo.
