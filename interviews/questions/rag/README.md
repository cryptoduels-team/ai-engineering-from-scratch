# RAG

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

División en fragmentos, recuperación híbrida, reordenación de resultados y evaluación de un pipeline de recuperación.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [El modelo de recuperación y el de reordenación](bi-encoder-vs-cross-encoder.md) | Concepto | 1 Inicial | 6 |
| [Por qué la búsqueda vectorial ordena por coseno](cosine-is-the-default.md) | Concepto | 1 Inicial | 5 |
| [Recuperación o fine-tuning para la wiki de políticas](rag-or-fine-tune.md) | Concepto | 1 Inicial | 6 |
| [La primera métrica que hay que leer tras una respuesta incorrecta](recall-at-k-first.md) | Concepto | 1 Inicial | 6 |
| [Revisa una decisión de chunking antes de la primera construcción del índice](chunk-size-by-query-type.md) | Compromiso | 2 Intermedio | 10 |
| [Calcula el costo de reordenar todo el índice](cross-encoder-passes-per-query.md) | Estimación | 2 Intermedio | 8 |
| [La búsqueda vectorial no encuentra el artículo con el código de error exacto](error-code-query-misses.md) | Depuración | 2 Intermedio | 8 |
| [La fidelidad y la relevancia de la respuesta evalúan cosas distintas](faithfulness-vs-relevance.md) | Concepto | 2 Intermedio | 7 |
| [Filtra por metadatos antes de la búsqueda vectorial](filter-before-search.md) | Diseño | 2 Intermedio | 8 |
| [Resuelve una discusión sobre el solapamiento de chunks con una sola ablación](overlap-measure-first.md) | Compromiso | 2 Intermedio | 8 |
| [Lee la función de recuperación del documento padre](parent-child-dedupe.md) | Lectura de código | 2 Intermedio | 8 |
| [Qué reescritor de consultas encaja con una pregunta de dos temas](pick-the-query-rewriter.md) | Compromiso | 2 Intermedio | 9 |
| [Lee la función de fusión de rankings](read-the-rrf-function.md) | Lectura de código | 2 Intermedio | 8 |
| [Reordenación: perfecta en pruebas y peor en producción](reranker-magic-in-eval.md) | Depuración | 2 Intermedio | 8 |
| [¿Por qué la búsqueda híbrida fusiona rankings y no puntuaciones?](rrf-beats-score-sum.md) | Concepto | 2 Intermedio | 8 |
| [Lee las cuatro líneas que puntúan un término BM25](bm25-idf-plus-one.md) | Lectura de código | 3 Avanzado | 10 |
| [Diseña un servicio de preguntas y respuestas sobre documentos de la empresa](design-rag-over-company-docs.md) | Diseño | 3 Avanzado | 30 |
| [El recall se mantiene, el MRR cae, nadie tocó el retriever](diagnose-from-the-metric-table.md) | Depuración | 3 Avanzado | 10 |
| [El pasaje inventado empeoró la búsqueda de código](hyde-invents-a-symbol.md) | Depuración | 3 Avanzado | 10 |
| [La fidelidad se mantiene alta mientras los revisores encuentran hechos inventados](judge-grades-its-own-work.md) | Depuración | 3 Avanzado | 10 |
| [Deja que el asistente diga que no lo sabe](refuse-when-confidence-is-low.md) | Diseño | 3 Avanzado | 10 |
| [Decide cuántos candidatos evaluar para reordenar la lista](rerank-pool-size.md) | Compromiso | 3 Avanzado | 10 |
| [Construye la evaluación que elige una configuración de recuperación](take-home-stratified-eval.md) | Tarea para casa | 3 Avanzado | 60 |
| [Diseña una búsqueda de código en diez repositorios que se mantenga actualizada](design-cross-repo-code-search.md) | Diseño | 4 Principal | 30 |
| [Todas las métricas son altas y una unidad sigue dando respuestas incorrectas](eval-passes-users-complain.md) | Diseño | 4 Principal | 15 |
| [La cláusula de la otra jurisdicción llevó a la respuesta](jurisdiction-leak-in-shared-index.md) | Diseño | 4 Principal | 15 |

[Todas las fichas](../../README.md)
