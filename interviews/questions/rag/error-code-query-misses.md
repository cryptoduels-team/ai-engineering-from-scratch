---
id: error-code-query-misses
title: Vector search misses the article with the exact error code
card: rag
kind: debug
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer]
rounds: [debugging, ml-depth]
tags: [hybrid-search, bm25, rrf, lexical]
minutes: 8
lessons: [phases/11-llm-engineering/07-advanced-rag, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense]
manuals: []
practice: [bm25, reciprocal-rank-fusion]
cheatsheet: [rag-production]
related: [rag/rrf-beats-score-sum, rag/read-the-rrf-function]
updated: 2026-11-03
---

Los agentes de soporte buscan el knowledge base con el código de error exacto de un ticket, como E-4021. La búsqueda vectorial devuelve artículos sobre el manejo de errores en general y pierde el único artículo que contiene ese código. ¿Qué está pasando, y qué añades?

## Respuesta corta

El modelo de embeddings trata un código raro como ruido, así que el vector de la query aterriza cerca de los artículos sobre errores en general y no cerca del match exacto. Añade un índice léxico con BM25 al lado del índice vectorial, corre ambos para cada query, y une las dos listas rankeadas con reciprocal rank fusion. El token exacto gana en BM25, y la lista fusionada pone ese artículo primero.

## Respuesta completa

### Dos retrievers, dos fortalezas

La búsqueda semántica entiende el significado. "How do I cancel my subscription" matchea "steps to terminate your plan" sin una palabra compartida. Pierde los matches exactos, porque un código como E-4021 no porta ningún significado que el modelo pueda embeddar.

La búsqueda léxica hace lo contrario. BM25 scorea un documento sumando, sobre los términos de la query, un factor de inverse document frequency por un factor de term frequency saturante con una corrección de longitud. Un término que aparece en pocos documentos pesa más, así que un código raro es exactamente lo que BM25 maneja mejor. Falla cuando la query y el documento no comparten palabras.

### Búsqueda híbrida

Corre ambos retrievers en paralelo y fusiona por rank: cada documento recibe la suma de uno sobre k más su rank en cada lista, con k en 60. La demo del capstone muestra los tres casos. La query de símbolo literal se sienta en rank 1 de BM25 y rank 4 de dense, y fusiona a rank 1. La query parafraseada se sienta en rank 6 de BM25 y rank 1 de dense, y fusiona a rank 1. La fusión gana en ambas clases de query, así que el arreglo para el código de error no cuesta las queries parafraseadas.

### Dos detalles que importan

- **Field weighting.** Si esos códigos aparecen solo en el título o el símbolo indexado, repite dichos tokens al indexar para que un match de título cuente más que un match de body. La matemática se queda igual.
- **Códigos fuera del vocabulario.** Un código presente en el ticket y ausente de cada artículo recibe cero de BM25, porque su document frequency es cero, mientras el lado dense aún devuelve vecinos de aspecto plausible. Deduplica por documento para que el lado léxico vacío no añada contribuciones de rank sueltas. La rank fusion aún scorea los documentos que solo el lado dense devuelve, así que se quedan en la lista fusionada y pueden rankear primero. Revisa que un artículo recuperado contenga el código, y cuando ninguno lo contenga, di que ningún artículo recuperado lo contiene en vez de responder desde los vecinos.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué BM25 da tanto peso a un código raro? Esperado: el factor de inverse document frequency; un término en pocos documentos scorea alto y un término en la mayoría scorea bajo.
- **Nivel 2:** El código está en el ticket pero en ningún artículo en absoluto. ¿Qué devuelve cada retriever? Esperado: BM25 no contribuye nada para ese término, y el retriever dense aún devuelve vecinos que parecen plausibles y están equivocados, y la fusión los conserva; revisa que un artículo recuperado contenga el código, y cuando ninguno lo contenga, di que ningún artículo recuperado lo contiene.
- **Nivel 3:** ¿Cómo salen las queries parafraseadas después de añadir el índice léxico? Esperado: aún ganan, porque la fusión es rank based; en la demo la query parafraseada se sentó en rank 6 de BM25 y rank 1 de dense y fusionó a rank 1.
- **Nivel 3:** Los códigos viven en un campo de título corto y el body es prosa larga. ¿Qué tuneas? Esperado: field weighting, que repite los tokens del título en tiempo de indexación para que un match de título cuente más.

## Respuestas incorrectas

- "Cámbiate a un mejor modelo de embeddings." Un código raro no tiene significado que aprender; el arreglo es una señal léxica al lado de la semántica.
- "Baja el umbral de similitud para que vuelvan más artículos." Más vecinos del tema equivocado no incluyen el único match exacto.
- "Reemplaza la búsqueda vectorial con BM25." Entonces las queries que no comparten palabras con el artículo fallan; corre ambos y fusiona.

## Enseñado en

La lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) contrasta los dos retrievers, y la lección de [recuperación híbrida](../../../phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/) muestra las tres clases de query, el field weighting y el caso de fuera del vocabulario.