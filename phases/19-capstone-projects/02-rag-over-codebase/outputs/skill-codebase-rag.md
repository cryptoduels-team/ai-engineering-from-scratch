---
name: codebase-rag
description: Construye un sistema de búsqueda semántica entre repositorios con fragmentación consciente del AST, recuperación híbrida, reindexado incremental y respuestas con citas.
version: 1.0.0
phase: 19
lesson: 02
tags: [capstone, rag, code-search, tree-sitter, qdrant, bm25, hybrid-retrieval]
---

Dados 10 o más repositorios que sumen al menos 2M de líneas de código, construye un pipeline de ingesta, un índice híbrido y un agente de consulta con citas obligatorias que responde preguntas entre repositorios con anclas verificables de tipo file:line.

Plan de construcción:

1. Analiza cada archivo con tree-sitter. Divide en fragmentos en los límites de nodos de función y clase. Almacena `{repo, path, start_line, end_line, symbol, body}`.
2. Resume cada fragmento con Claude Haiku 4.5 o Gemini 2.5 Flash usando prompts del sistema con caché de prompts. Guarda el resumen de una frase junto al fragmento.
3. Indexa en tres estructuras: Qdrant (denso, Voyage-code-3 o nomic-embed-code), Tantivy (BM25 con pesos por campo) y kuzu (aristas del grafo de símbolos para importaciones, llamadas y herencia).
4. Construye un agente de consulta en LangGraph con tres nodos: retrieve (denso en paralelo con BM25), rerank (Cohere rerank-3 o bge-reranker-v2-gemma-2b), synth (Claude Sonnet 4.7 con caché de prompts y requisito de cita file:line).
5. Postfiltro: rechaza cualquier afirmación sin un ancla verificable `(repo/path:start-end)`; vuelve a preguntar o descarta.
6. Conecta un webhook de git push que calcule un diff a nivel de símbolos y vuelva a generar embeddings solo de los fragmentos cambiados. Objetivo: un commit de 50 archivos indexado en menos de 60s sobre un conjunto de 2M de líneas.
7. Evalúa con un conjunto reservado de 100 preguntas. Informa MRR@10, nDCG@10, fidelidad de citas y percentiles de latencia.
8. Ejecuta un trabajo semanal de deriva que reejecute la evaluación y alerte si MRR@10 cae más de 5%.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Calidad de recuperación | MRR@10 y nDCG@10 en un conjunto reservado de 100 preguntas |
| 20 | Fidelidad de citas | Fracción de afirmaciones de la respuesta con anclas verificables file:line |
| 20 | Latencia y escala | Latencia p95 de consulta a 10k QPS sobre el tamaño del corpus indexado |
| 20 | Corrección del indexado incremental | Tiempo desde git push hasta indexado en un commit de 50 archivos |
| 15 | Experiencia y formato de respuesta | Citas clicables, vistas previas de fragmentos, opción de repreguntar |

Rechazos duros:

- Fragmentación de tamaño fijo por tokens en lugar de fragmentación consciente del AST. Envenenará corpus con mucho código generado.
- Recuperación solo por similitud de coseno, sin BM25 ni rerank. Se sabe que falla en consultas por nombre exacto de símbolo.
- Respuestas sin citas file:line obligatorias.
- Regenerar embeddings de todo el corpus en cada git push; debe ser incremental.

Reglas de rechazo:

- Niégate a indexar repositorios sin leer su licencia. Algunas prohíben incrustar contenido en almacenes vectoriales de terceros.
- Niégate a responder consultas que citen archivos que el índice nunca vio; verifica siempre el ancla antes de responder.
- Niégate a servir una respuesta con p95 por encima de 4s; devuelve un resultado parcial con un identificador para continuar.

Entrega: un repositorio con el pipeline de ingesta, el agente de consulta en LangGraph, el conjunto de evaluación etiquetado de 100 preguntas, un enlace al tablero de Langfuse y un informe que nombre los tres modos de fallo de recuperación que corregiste (envenenamiento por código generado, recuperación de símbolos de cola larga y resolución de símbolos entre repositorios) y el cambio exacto que corrigió cada uno.
