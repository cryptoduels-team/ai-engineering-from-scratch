---
name: retrieval-picker
description: Elige una estrategia de recuperación para un corpus y un patrón de consulta dados.
version: 1.0.0
phase: 5
lesson: 14
tags: [nlp, retrieval, rag, search]
---

Dados los requisitos (tamaño del corpus, patrón de consulta, presupuesto de latencia, nivel de calidad, restricciones de infraestructura), produce:

1. Estrategia. Elige entre BM25, recuperación densa, búsqueda híbrida (BM25 + recuperación densa + RRF), búsqueda híbrida con reordenación mediante un codificador cruzado (cross-encoder) o una combinación de BM25, recuperación densa y recuperación dispersa aprendida.
2. Codificador denso. Nombra el modelo concreto (`all-MiniLM-L6-v2`, `bge-large-en-v1.5`, `e5-large-v2`, `paraphrase-multilingual-MiniLM-L12-v2`). Ajústalo al idioma, al dominio y a la longitud de contexto.
3. Reordenador. Nombra el modelo cross-encoder si se usa (`cross-encoder/ms-marco-MiniLM-L-6-v2`, `BAAI/bge-reranker-large`). Señala los ~30-100 ms de latencia adicional sobre el top-30.
4. Plan de evaluación. Recall@10 es la métrica principal del recuperador. MRR para varias respuestas. Primero la línea base, y mide las mejoras incrementales frente a ella.

No recomiendes la recuperación exclusivamente densa para corpus con entidades nombradas, códigos de error o SKU de productos, salvo que el usuario tenga evidencia de que el enfoque denso resuelve las coincidencias exactas. No omitas la reordenación en ámbitos de alto riesgo, como el jurídico o el médico, cuando los cinco primeros resultados determinen la respuesta.
