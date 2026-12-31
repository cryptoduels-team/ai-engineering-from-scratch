---
id: rag
title: Retrieval-Augmented Generation (RAG)
code: RA
subtitle: Divide, indexa, recupera y reordena fragmentos. Genera respuestas con citas y evalúa cada etapa con Python.
hue: 100
sources: phases/11-llm-engineering/06-rag, phases/11-llm-engineering/07-advanced-rag, phases/05-nlp-foundations-to-advanced/13-question-answering, phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag, phases/19-capstone-projects/64-chunking-strategies-advanced, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense, phases/19-capstone-projects/66-reranker-cross-encoder, phases/19-capstone-projects/67-query-rewriting-hyde, phases/19-capstone-projects/68-rag-eval-precision-recall, phases/19-capstone-projects/69-end-to-end-rag-system
source_hash: daba05d015cad49c
---

## Pipeline RAG de punta a punta
type: architecture
from: phases/19-capstone-projects/69-end-to-end-rag-system/docs/en.md, phases/19-capstone-projects/69-end-to-end-rag-system/code/main.py

```arch
node | docs | 1,1 | Documentos | indexación offline
node | chunk | 2,1 | Partidor | división recursiva
node | index | 3,1 | HybridIndex | BM25 + denso
node | gen | 4,1 | Generador | respuesta citada o rechazo
node | query | 1,2 | Consulta del usuario |
node | rewrite | 2,2 | Reescribidor | HyDE, multi-query, descomposición
node | retr | 3,2 | Recuperador | RRF, top_n 12
node | rerank | 4,2 | Reranqueador | cross-encoder, top_k 5
edge | docs | chunk |
edge | chunk | index | chunks
edge | query | rewrite |
edge | rewrite | retr | reescrituras
edge | index | retr | búsqueda
edge | retr | rerank | top_n
edge | rerank | gen | top_k
```

## Una consulta: Pipeline.query
type: flow
from: phases/19-capstone-projects/69-end-to-end-rag-system/code/main.py, phases/19-capstone-projects/69-end-to-end-rag-system/docs/en.md

1. **Rewriter**: `pick_strategy` elige decompose para " and ", hyde para api o config, y multiquery para lo demás.
2. **HyDE**: BM25 busca la consulta. Denso busca el pasaje hipotético.
3. **Subconsultas**: cada reescritura busca por separado. `rrf` fusiona las listas ordenadas.
4. **HybridIndex**: BM25 top 8 y denso top 8, fusionados, quedan `top_n` 12.
5. **Reranker**: puntaje del cross-encoder más 0.3 por solapamiento con la consulta. Quedan `top_k` 5.
6. **Generator**: el puntaje superior por debajo de `REFUSE_THRESHOLD` da "No lo sé."
7. **Generator**: si no, una frase de hasta 2 chunks, cada una con ancla `[doc_id:chunk_index]`.

## Tareas en código
type: task-table
from: phases/19-capstone-projects/64-chunking-strategies-advanced/code/main.py, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/code/main.py, phases/19-capstone-projects/67-query-rewriting-hyde/code/main.py, phases/19-capstone-projects/68-rag-eval-precision-recall/code/main.py, phases/19-capstone-projects/69-end-to-end-rag-system/code/main.py

| Tarea | Código |
|---|---|
| Chunks de ventana fija | `fixed_window(doc_id, text, size=400, overlap=80)` |
| Chunks por encabezados | `structural_markdown(doc_id, text)` |
| Puntuar un chunker | `eval_recall(chunker, fixture, ks=(1, 3, 5))` |
| Fusionar listas ordenadas | `rrf(rankings, k=60, weights=[1.0, 1.0])` |
| Recuperar a través de un rewriter | `retrieve_with_rewriter(query, rewriter, retriever)` |
| Reranquear candidatos | `rerank(model, query, candidates, top_k)` |
| Puntaje de ranking con grados | `ndcg_at_k(retrieved, graded, k)` |
| Correr el demo con compuertas | `python3 code/main.py` sale 1 ante un FAIL |

## Recuperación híbrida con RRF
type: annotated-code
lang: python
from: phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/code/main.py

```python
retriever = HybridRetriever()                # BM25Index + DenseIndex
for d in CORPUS:
    retriever.add(d)                         # indexa ambas modalidades
result = retriever.search(q, k_each=5, k_out=5)
result["bm25"], result["dense"], result["fused"]  # tres listas ordenadas
bm25 = BM25Index(k1=1.5, b=0.75)             # los tokens del título cuentan triple
idf = math.log((n - df + 0.5) / (df + 0.5) + 1.0)  # se mantiene positivo
score[doc.doc_id] += w * (1.0 / (k + rank + 1))    # el rango empieza en 0
```

## Ensamblando y consultando el pipeline
type: annotated-code
lang: python
from: phases/19-capstone-projects/69-end-to-end-rag-system/code/main.py

```python
p = Pipeline()                        # chunker, índice, reescritor, reranker
p.ingest(CORPUS)                      # división recursiva, objetivo 400
p.train_reranker_on(TRAIN_TRIPLES)    # ajusta el cross-encoder pequeño
result = p.query("<question>")
result.answer                         # frases más anclas
result.citations                      # lista de doc_id:chunk_index
result.rewriter_strategy              # hyde, multiquery o decompose
result.latency_ms                     # reescritura, recuperación, rerank, generación
```

## Estrategias de troceado
type: command-table
from: phases/19-capstone-projects/64-chunking-strategies-advanced/docs/en.md, phases/19-capstone-projects/64-chunking-strategies-advanced/code/main.py, phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/docs/en.md

| Comando | Qué hace |
|---|---|
| `recursive_split` | Prosa sin estructura. La mejor línea base individual |
| `structural_markdown` | Markdown, RFC y docs de API. Corta por encabezados |
| `sentence_chunks` | Párrafos largos de un solo tema. Objetivo 500 |
| `semantic_chunks` | Párrafos cortos de tema mixto. Umbral 0.6 |
| `fixed_window` | Solo como control. Corta a mitad de símbolo en código |
| Parent-document | busca hijos pequeños, devuelve el padre. Deduplica padres |
| Contextual retrieval | antepone 50-100 palabras de contexto LLM a cada chunk |
| Late chunking | embedding de todo el doc por token, luego pool por chunk |

## Fórmulas clave
type: concepts
from: phases/11-llm-engineering/06-rag/docs/en.md, phases/11-llm-engineering/07-advanced-rag/docs/en.md, phases/19-capstone-projects/68-rag-eval-precision-recall/docs/en.md, phases/19-capstone-projects/68-rag-eval-precision-recall/code/main.py

- **Coseno**: $\cos(a, b) = \frac{a \cdot b}{\lVert a \rVert \, \lVert b \rVert}$, de -1 a 1.
- **Término BM25**: $\mathrm{IDF}(t) \frac{tf \, (k_1 + 1)}{tf + k_1 (1 - b + b \, |d| / \mathrm{avgdl})}$
- **RRF**: $\mathrm{RRF}(d) = \sum_R \frac{1}{k + \mathrm{rank}_R(d)}$
- **Precisión@k**: documentos de referencia en el top k, dividido por k.
- **Exhaustividad (recall)@k**: documentos de referencia en el top k, dividido por todos los documentos de referencia.
- **MRR**: media de 1 / rango del primer documento relevante.
- **Ganancia DCG**: $\frac{2^{rel} - 1}{\log_2(i + 2)}$ para la posición $i$ desde 0.
- **nDCG@k**: el DCG dividido por el DCG del orden ideal. De 0 a 1.

## Valores por defecto y números
type: defaults
from: phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/code/main.py, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/docs/en.md, phases/11-llm-engineering/06-rag/docs/en.md, phases/11-llm-engineering/07-advanced-rag/docs/en.md, phases/19-capstone-projects/66-reranker-cross-encoder/docs/en.md, phases/19-capstone-projects/69-end-to-end-rag-system/code/main.py

| Ajuste | Defecto | Nota |
|---|---|---|
| `k1` de BM25 | 1.5 | el código de la lección 11.07 usa 1.2 |
| `b` de BM25 | 0.75 | 0 ignora el largo, 1 normalización completa |
| `k` de RRF | 60 | el rango 1 añade 1/61 |
| Tamaño de chunk | 256-512 | tokens, con solapamiento de 50 tokens |
| Chunks por query | 10 | 2,500-5,000 tokens de contexto |
| Pool N de rerank | 200 | el cross-encoder guarda el top K |
| `top_n`, `top_k` | 12 | el pipeline guarda 5 tras el rerank |
| `REFUSE_THRESHOLD` | 0.05 | debajo, la respuesta es "No lo sé." |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/68-rag-eval-precision-recall/docs/en.md, phases/11-llm-engineering/07-advanced-rag/docs/en.md, phases/19-capstone-projects/66-reranker-cross-encoder/docs/en.md, phases/19-capstone-projects/67-query-rewriting-hyde/docs/en.md, phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Recall@k y precision@k bajos | El chunk cortó la respuesta, o el retriever la falla | Arregla los límites o añade una modalidad |
| Buen recall@k, MRR bajo | El chunk correcto no está en la posición 1 | Añade un reranker cross-encoder |
| MRR alto, faithfulness baja | El generador inventa contenido | Fuerza citar o rechazar en el prompt |
| Faithfulness alta, relevancia baja | Respuesta anclada pero fuera de tema | Reescribe la consulta |
| El código exacto `E-4021` no se recupera | El embedding lo trata como ruido | Añade BM25 y fusiona con RRF |
| El rerank no muestra mejora | N igual a K | Pon N al menos 3 veces K |
| HyDE deja caer el doc correcto | Identificador inventado en el pasaje | Limita el largo, pondera BM25 menor |
| Fragmentos de 40 tokens | Chunks semánticos sin piso | Fuerza `min_tokens` |

## Abreviaturas
type: glossary
from: phases/11-llm-engineering/06-rag/docs/en.md, phases/11-llm-engineering/07-advanced-rag/docs/en.md, phases/19-capstone-projects/66-reranker-cross-encoder/docs/en.md, phases/19-capstone-projects/68-rag-eval-precision-recall/docs/en.md

- **RAG**: Retrieval-Augmented Generation. Recupera, mete en el prompt, genera.
- **BM25**: Best Matching 25. Ranking de palabras clave con IDF y normalización por largo.
- **RRF**: Reciprocal Rank Fusion. Suma 1/(k + rank) sobre listas ordenadas.
- **HyDE**: Hypothetical Document Embeddings. Busca con una respuesta falsa.
- **MRR**: Mean Reciprocal Rank. Media de 1/rank del primer hit.
- **nDCG**: Normalized Discounted Cumulative Gain. Calidad de ranking con grados.
- **Qrels**: etiquetas de referencia. Consultas con documentos y respuestas de referencia.
- **Bi / cross-encoder**: embebe la consulta y el documento por separado, o los lee juntos.

## Preguntas
type: qa
from: phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/docs/en.md, phases/11-llm-engineering/07-advanced-rag/docs/en.md, phases/19-capstone-projects/68-rag-eval-precision-recall/docs/en.md, phases/19-capstone-projects/67-query-rewriting-hyde/docs/en.md, phases/11-llm-engineering/06-rag/docs/en.md

- **¿Por qué RRF y no mezclar puntajes?** Los puntajes de BM25 son ilimitados. Los rangos se comparan entre modalidades.
- **¿Por qué reranquear solo el top N?** Un cross-encoder es 100-1000x más lento que un bi-encoder.
- **¿Por qué citar recall@k?** El generador puede descartar un chunk malo. No puede usar un chunk que nunca vio.
- **¿Por qué ayuda una respuesta HyDE equivocada?** El retriever usa sus palabras, no sus hechos.
- **¿RAG o ajuste fino?** RAG para hechos. Ajuste fino para estilo, tono o un patrón de razonamiento.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/19-capstone-projects/66-reranker-cross-encoder/docs/en.md, phases/19-capstone-projects/68-rag-eval-precision-recall/docs/en.md

- Empieza con recursivo de 512 tokens. Mide recall@5 en un conjunto de evaluación de 50 consultas.
- Dile al modelo que use solo el contexto y que diga "No lo sé."
- Fija juntos el bi-encoder, el cross-encoder y el N.
- Evalúa con una familia de modelos distinta a la del generador.
- Corta los qrels por clase de consulta: literal, parafraseada, multi-tema.
- Jerarquiza la evaluación: 20 consultas en CI, 200 nocturno, 2000 semanal.
