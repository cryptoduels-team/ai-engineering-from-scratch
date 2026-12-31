# Proyecto final 02 — RAG sobre base de código (búsqueda semántica entre repositorios)

> Toda organización de ingeniería seria en 2026 opera un buscador de código interno que entiende el significado, no solo cadenas de texto. Sourcegraph Amp, las respuestas sobre la base de código de Cursor, el grafo empresarial de Augment, el repomap de Aider, el MCP interno de Pinterest — misma forma. Ingesta de muchos repos, parseo con tree-sitter, embeddings de chunks a nivel de función y de clase, búsqueda híbrida, re-ranking, respuesta con citas. Este capstone te pide construir uno que maneje 2M de líneas de código en 10 repositorios y sobreviva a la reindexación incremental en cada git push.

**Tipo:** Proyecto final
**Lenguajes:** Python (ingesta), TypeScript (API + UI, esqueleto de recuperación)
**Prerrequisitos:** Fase 5 (fundamentos de NLP), Fase 7 (transformers), Fase 11 (ingeniería de LLMs), Fase 13 (herramientas), Fase 17 (infraestructura)
**Phases exercised:** P5 · P7 · P11 · P13 · P17
**Tiempo:** 30 horas

## Problema

Para 2026, todo agente de código de frontera trae una capa de recuperación sobre la base de código, porque las ventanas de contexto por sí solas no resuelven las preguntas entre repositorios. El contexto de 1M de tokens de Claude ayuda; no elimina la necesidad de ordenar los resultados por relevancia. Si aplicas la similitud coseno a los fragmentos sin procesar, el código generado, los duplicados de los monorrepositorios y los símbolos que casi nunca se importan distorsionan los resultados. La respuesta en producción es una búsqueda híbrida (denso + BM25) sobre chunks conscientes del AST con un re-ranker, respaldada por un grafo de referencias de símbolos.

Lo aprendes indexando una flota real — no un repo de tutorial — y midiendo MRR@10, fidelidad de citas y frescura incremental. Los modos de fallo son de infraestructura: un monorepo de 100k archivos, un push que retoca la mitad de los archivos, una consulta que necesita cruzar cuatro repositorios para responder correctamente.

## Concepto

Un pipeline de ingesta consciente del AST parsea cada archivo con tree-sitter, extrae los nodos de función y de clase, y divide en chunks en los límites de los nodos en lugar de en ventanas de tokens fijas. Cada chunk recibe tres representaciones: un embedding denso (Voyage-code-3 o nomic-embed-code), términos BM25 dispersos y un resumen breve en lenguaje natural. El resumen añade una tercera modalidad recuperable — los usuarios preguntan «cómo se autoriza X» y el resumen menciona «authz», aunque el código solo tenga `check_permission`.

La recuperación es híbrida. Cada consulta inicia en paralelo la búsqueda densa y la búsqueda BM25. El sistema combina los k mejores resultados de cada una y los pasa a un reordenador de codificación cruzada (Cohere rerank-3 o bge-reranker-v2-gemma-2b). La lista reordenada pasa a un modelo de contexto largo que sintetiza la respuesta (Claude Sonnet 4.7 con caché de prompts, o Llama 3.3 70B autohospedado) con instrucciones de citar cada afirmación por archivo y rango de líneas. Un filtro final rechaza las respuestas sin citas.

La frescura incremental es el problema de infraestructura. El git push dispara un diff: qué archivos cambiaron, qué símbolos cambiaron. Solo se regeneran los embeddings de los chunks afectados. Las aristas de símbolos entre archivos afectadas (imports, llamadas a métodos) se recalculan. El índice se mantiene consistente sin reprocesar 2M de líneas en cada commit.

## Arquitectura

```
git push --> webhook --> worker de ingesta (LlamaIndex Workflow)
                           |
                           v
             tree-sitter parse + AST chunk
                           |
            +--------------+----------------+
            v              v                v
          denso          índice BM25  resumen (LLM)
        (Voyage / bge)  (Tantivy)        (Haiku 4.5)
            |              |                |
            +------> Qdrant / pgvector <----+
                            |
                            v
                      grafo de símbolos (Neo4j / kuzu)
                            |
  consulta --> agente LangGraph (retrieve -> rerank -> synth)
                            |
                            v
                 Claude Sonnet 4.7 con contexto de 1M
                            |
                            v
                 respuesta + citas archivo:línea
```

## Stack

- Parsing: tree-sitter con gramáticas para 17 lenguajes (Python, TS, Rust, Go, Java, C++, etc.)
- Embeddings densos: Voyage-code-3 (hospedado) o nomic-embed-code-v1.5 (autohospedado), con bge-code-v1 como fallback
- Índice disperso: Tantivy (Rust) con BM25F, con ponderación por campo entre nombre del símbolo y cuerpo
- Base de datos vectorial: Qdrant 1.12 con búsqueda híbrida, o pgvector + pgvectorscale para equipos con menos de 50M de vectores
- Modelo de resumen de chunks: Claude Haiku 4.5 o Gemini 2.5 Flash, con caché de prompts
- Reordenador: Cohere rerank-3 o bge-reranker-v2-gemma-2b autohospedado
- Orquestación: LlamaIndex Workflows para la ingesta, LangGraph para el agente de consulta
- Sintetizador: Claude Sonnet 4.7 (1M de contexto) con caché de prompts
- Grafo de símbolos: Neo4j (gestionado) o kuzu (embebido) para las aristas de imports y llamadas
- Observabilidad: spans de Langfuse por cada paso de recuperación + síntesis

```figure
ce-hybrid-retrieval
```

## Constrúyelo

1. **Walker de ingesta.** Itera el historial de git en cada hook de push. Recolecta los archivos modificados. Para cada archivo, parsea con tree-sitter y extrae los nodos de función y de clase con su span completo de código fuente. Emite registros de chunk `{repo, path, start_line, end_line, symbol, body}`.

2. **Resumidor de chunks.** Agrupa los chunks en llamadas por lotes a Haiku 4.5 con caché de prompts sobre el preámbulo del system prompt. Prompt: «Resume esta función en una sola frase, nombrando su contrato público y sus efectos secundarios». Guarda el resumen junto al chunk.

3. **Pool de embeddings.** Dos colas en paralelo: denso (Voyage-code-3, batch de 128) y resumen (el mismo modelo, pero sobre la cadena del resumen). Escribe los vectores en Qdrant con payload `{repo, path, start_line, end_line, symbol, kind}`.

4. **Índice BM25.** Índice Tantivy con pesos por campo: peso 4 para el nombre del símbolo, peso 1 para el cuerpo del símbolo, peso 2 para el resumen. Permite consultas «encuentra la función llamada X» junto a «encuentra la función que hace X».

5. **Grafo de símbolos.** Para cada chunk, registra aristas: imports (este archivo usa el símbolo Y del repo Z), llamadas (esta función llama al método M de la clase C), herencia. Almacénalo en kuzu. Se usa en tiempo de consulta para expandir la recuperación más allá de los límites de cada repositorio.

6. **Agente de consulta.** LangGraph con tres nodos. `retrieve` ejecuta la búsqueda densa y BM25 en paralelo y elimina duplicados por (repo, ruta, símbolo). `rerank` aplica el codificador cruzado a los 50 mejores resultados y conserva los 10 primeros. `synth` llama a Claude Sonnet 4.7 con los fragmentos reordenados en el contexto, guarda en caché el prompt del sistema y exige citas en formato file:line.

7. **Aplicación de citas.** Parsea la salida del modelo; toda afirmación sin un ancla `(repo/path:start-end)` queda marcada para volver a preguntar o se descarta. Devuelve al usuario únicamente la respuesta con citas.

8. **Reindexación incremental.** En cada webhook, calcula el diff a nivel de símbolos. Solo regenera los embeddings de los chunks cuyo texto cambió. Recalcula las aristas de símbolos de los chunks cuyos imports cambiaron. Métrica: un push de 50 archivos reindexado en menos de 60 segundos para una flota de 2M de LOC.

9. **Eval.** Etiqueta 100 preguntas entre repositorios con respuestas gold de tipo file:line. Mide MRR@10, nDCG@10, fidelidad de citas (fracción de afirmaciones con anclas verificables) y latencia p50/p99.

## Úsalo

```
$ code-rag ask "how is S3 multipart abort wired into our retry budget?"
[retrieve]  12 chunks dense + 7 chunks bm25, 16 unique after dedup
[rerank]    top-5 kept (cohere rerank-3)
[synth]     claude-sonnet-4.7, cache hit rate 68%, 2.1s
answer:
  Multipart aborts are triggered by `AbortMultipartOnFail` in
  services/uploader/retry.go:122-148, which decrements the per-bucket
  retry budget defined in config/budgets.yaml:34-51 ...
  citations: [services/uploader/retry.go:122-148, config/budgets.yaml:34-51,
              libs/s3client/multipart.ts:44-61]
```

## Lánzalo

Skill entregable `outputs/skill-codebase-rag.md`. Dado un corpus de repos, levanta el pipeline de ingesta, el índice híbrido y el agente de consulta, y devuelve una respuesta citada para cualquier pregunta entre repositorios. Rúbrica:

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Calidad de la recuperación | MRR@10 y nDCG@10 en un conjunto held-out de 100 preguntas |
| 20 | Fidelidad de citas | Fracción de las afirmaciones de la respuesta con anclas file:line verificables |
| 20 | Latencia y escala | Latencia p95 de consulta a 10k QPS sobre el tamaño del corpus indexado |
| 20 | Corrección de la indexación incremental | Tiempo desde el git push hasta ser consultable, en un commit de 50 archivos |
| 15 | UX y formato de la respuesta | Citas cliqueables, vistas previas de snippets, afordancia de seguimiento |
| **100** | | |

## Ejercicios

1. Sustituye Voyage-code-3 por nomic-embed-code autohospedado. Mide el delta de MRR@10. Reporta si la brecha se cierra con el re-ranking activado.

2. Inyecta 20% de código generado (boilerplate producido por LLMs) en el corpus y reevalúa. Observa el envenenamiento de la recuperación. Añade un flag «generated» al payload y reduce el peso de esos hits.

3. Haz un benchmark de la búsqueda híbrida de Qdrant vs pgvector + pgvectorscale con el tamaño de tu corpus. Reporta el p99 con batch de tamaño 1.

4. Añade una comprobación de drift por muestreo: cada semana, vuelve a ejecutar la eval de 100 preguntas. Alerta ante caídas de MRR@10 > 5%.

5. Extiende a la resolución de símbolos entre lenguajes: una función de Python que llama a un servicio de Go por gRPC. Usa el grafo de símbolos para vincularlos.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|------------------------|
| Chunking consciente del AST | «Splits a nivel de función» | Cortar el código en los límites de los nodos de tree-sitter en lugar de ventanas de tokens fijas |
| Búsqueda híbrida | «Densos + dispersos» | Ejecutar BM25 y búsqueda vectorial en paralelo, combinar los k mejores resultados y reordenarlos |
| Re-rank con cross-encoder | «Ranking de segunda etapa» | Modelo que puntúa cada par (consulta, candidato) en conjunto, más preciso que la similitud coseno |
| Prompt caching | «System prompt cacheado» | Función de Claude / OpenAI de 2026 que descuenta hasta un 90 % los tokens de prefijo repetidos |
| Grafo de símbolos | «Grafo de código» | Aristas de imports, llamadas y herencia entre archivos y repos |
| Fidelidad de citas | «Tasa de respuestas fundamentadas» | Fracción de afirmaciones que un usuario puede verificar haciendo clic en el ancla y leyendo el span referenciado |
| Reindexación incremental | «Tiempo de push a búsqueda» | Tiempo de reloj desde el git push hasta que los símbolos modificados son consultables |

## Lecturas adicionales

- [Sourcegraph Amp](https://ampcode.com) — inteligencia de código entre repositorios en producción
- [Arquitectura RAG de Sourcegraph Cody](https://sourcegraph.com/blog/how-cody-understands-your-codebase) — el análisis en profundidad de referencia para este capstone
- [Repo-map de Aider](https://aider.chat/docs/repomap.html) — vista del repositorio ordenada por relevancia con tree-sitter
- [Grafo empresarial de Augment Code](https://www.augmentcode.com) — RAG comercial con grafo de símbolos
- [Documentación de búsqueda híbrida de Qdrant](https://qdrant.tech/documentation/concepts/hybrid-queries/) — implementación de referencia
- [Embeddings de código de Voyage AI](https://docs.voyageai.com/docs/embeddings) — detalles de Voyage-code-3
- [Cohere rerank-3](https://docs.cohere.com/reference/rerank) — referencia de cross-encoder
- [Búsqueda interna MCP de Pinterest](https://medium.com/pinterest-engineering) — referencia de plataforma interna