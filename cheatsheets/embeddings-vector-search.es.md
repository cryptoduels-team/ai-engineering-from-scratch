---
id: embeddings-vector-search
title: Embeddings and Vector Search
code: EV
subtitle: Encode text, pick a metric, size the vectors, choose an index and fix bad recall. Python, NumPy and FAISS.
hue: 170
sources: phases/11-llm-engineering/04-embeddings, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword, phases/05-nlp-foundations-to-advanced/14-information-retrieval-search, phases/01-math-foundations/14-norms-and-distances, phases/02-ml-fundamentals/06-knn-and-distances, phases/04-computer-vision/20-image-retrieval-metric, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense
source_hash: 16665e2c8ff93f4e
---

## Recupera y luego rerank
type: architecture
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md

```arch
node | docs | 1,1 | Documents | split into chunks
node | enc | 2,1 | Bi-encoder | text to vector
node | norm | 3,1 | L2 normalize | unit length
node | idx | 4,1 | Vector index | HNSW or flat
node | q | 1,2 | Query | same model, query prefix
node | out | 2,2 | Top 10 | to the reader
node | rerank | 3,2 | Cross-encoder | scores pairs
node | topk | 4,2 | Top 100 | ANN search
edge | docs | enc | chunks
edge | q | enc | embed
edge | enc | norm |
edge | norm | idx | add
edge | idx | topk | search
edge | topk | rerank |
edge | rerank | out | top 10
```

## Codifica, busca, trunca
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md

```python
encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")  # 384 dim
embeddings = encoder.encode(corpus, normalize_embeddings=True)  # unit vectors
q_emb = encoder.encode([query], normalize_embeddings=True)
sims = (embeddings @ q_emb.T).flatten()  # dot equals cosine
order = np.argsort(-sims)[:top_k]        # best first
def truncate(vectors, dim):              # Matryoshka cut
    out = vectors[:, :dim]
    return out / np.linalg.norm(out, axis=1, keepdims=True)  # renormalize
emb_256 = truncate(emb, 256)
index = faiss.IndexFlatL2(dimension)     # exact search
index.add(embeddings)
distances, indices = index.search(query_vectors, k=5)
```

## Tareas
type: task-table
from: phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/code/main.py, phases/11-llm-engineering/04-embeddings/code/embeddings.py, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Tarea | Código |
|---|---|
| Trunca un vector | `truncate_matryoshka(vec, 64)` |
| Binariza un vector | `binarize(vec)` |
| Busca por distancia Hamming | `engine.index.search(query_vec, top_k=5, metric="hamming")` |
| Fusiona rankings densos y dispersos | `rrf_fuse([dense_ranked[:5], sparse_scores[:5]])` |
| Carga BGE-M3 | `BGEM3FlagModel("BAAI/bge-m3", use_fp16=True)` |
| Corre una analogía | `analogy(vocab, W, "man", "king", "woman")` |
| Vector para una palabra no vista | `fasttext_vector(word, ngram_table)` |
| Evalúa en tareas MTEB | `evaluation.run(encoder, output_folder="./mteb-results")` |

## Matemática de similitud
type: concepts
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/11-llm-engineering/04-embeddings/code/embeddings.py, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/code/main.py

- **Coseno**: $\cos(a, b) = \frac{a \cdot b}{\lVert a \rVert \, \lVert b \rVert}$. Rango -1 a 1. Ignora la longitud.
- **Distancia coseno**: $1 - \cos(a, b)$. Rango 0 a 2.
- **Producto punto**: $\sum_i a_i b_i$. Equivale al coseno en vectores unitarios.
- **L2**: $\sqrt{\sum_i (a_i - b_i)^2}$. Menor es más cercano.
- **Vectores unitarios**: $\lVert a - b \rVert^2 = 2 - 2 \cos(a, b)$.
- **Hamming**: conteo de bits distintos tras binarizar.
- **MaxSim**: mejor token del doc por cada token de la query, luego suma.
- **RRF**: $\sum \frac{1}{k + \text{rank} + 1}$ sobre rankings, rank desde 0.

## Búsqueda HNSW
type: flow
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md

1. **Construye**: pon cada vector en un grafo multicapa, enlazado a vecinos aproximados.
2. **Capas superiores**: dispersas, con enlaces largos entre clusters distantes.
3. **Capa inferior**: densa, contiene todos los vectores con enlaces cortos.
4. **Entra**: la query empieza en la capa superior.
5. **Desciende**: movimientos codiciosos hacia nodos más cercanos, luego una capa abajo.
6. **Devuelve**: top-k aproximado en $O(\log n)$, no $O(n)$.
7. **Costo**: típicamente 95 a 99 percent de recall. Milisegundos con 10 millones de vectores.

## Elige un índice
type: command-table
from: phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md

| Comando | Qué hace |
|---|---|
| `IndexFlatIP` | Producto interno exacto. Coseno en vectores unitarios. Unos 100k vectores |
| `IndexFlatL2` | L2 exacto, sin entrenamiento. Hasta unos 1M de vectores |
| `IndexIVFFlat` | K celdas, busca las más cercanas. Necesita entrenamiento. Unos 10M |
| `IndexIVFPQ` | IVF más cuantización de producto. 100M y más |
| `IndexHNSW` | Índice de grafo. El más rápido para muchas queries. Índice grande |
| LSH | Proyecciones hash aleatorias. Detección de casi-duplicados |
| KD-trees, ball trees | Exactos. Solo dimensión baja y media |

## Tamaño y compresión
type: concepts
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md

- **float32, 1536 dim**: 6,144 bytes por vector. 61 GB para 10 millones.
- **3,072 dim**: 12 KB por vector a precisión completa.
- **Binario**: 192 bytes por vector, 32x más pequeño. 5 a 10 percent de pérdida de recall.
- **Rescore**: primera pasada binaria, luego precisión completa sobre el top 1000.
- **Matryoshka 256 de 1536**: 6x menos almacenamiento, unos 3 a 5 percent de pérdida.
- **Corte seguro**: de 1,536 a 256 suele ser seguro. De 1,536 a 64 no lo es.

## Valores por defecto en el código
type: defaults
from: phases/11-llm-engineering/04-embeddings/code/embeddings.py, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/code/main.py, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `chunk_size` | 200 | Palabras por chunk, `chunk_text` |
| `overlap` | 50 | Palabras compartidas por dos chunks |
| `top_k` | 5 | Resultados por búsqueda |
| `metric` | `"cosine"` | También dot, euclidean, hamming |
| RRF `k` | 60 | `rrf_fuse` |
| dim de `hash_embed` | 256 | Embedder demo con hash trick |
| `n_min` | 3 | N-gramas de FastText, `n_max` 6 |
| `x_max` | 100 | Ponderación GloVe, `alpha` 0.75 |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/code/main.py, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/11-llm-engineering/04-embeddings/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Recall de bge 3 a 5 puntos bajo | Sin prefijo de query | Antepón el prefijo de la model card |
| Los vectores truncados rankean mal | Sin renormalizar tras el corte | Divide por la norma otra vez |
| El recall cae tras truncar | Corte demasiado lejos, o sin entrenamiento Matryoshka | Valida en tu eval set |
| Los vecinos más cercanos cambian | Convenciones de coseno y L2 mezcladas | Empara con la métrica de entrenamiento |
| La query y el doc no coinciden | Modelo asimétrico | Revisa la model card |
| `cosine: dim mismatch` | Vectores de distinto tamaño | Un modelo y una dim para ambos |
| Los docs largos no matchean nada | Un vector promedia todos los temas | Chunkea en 256 a 512 tokens, 50 de overlap |
| Una palabra no vista no tiene vector | Word2Vec y GloVe no tienen fallback | Usa n-gramas de FastText |

## Abreviaturas
type: glossary
from: phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/11-llm-engineering/04-embeddings/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md

- **ANN**: Nearest Neighbor Aproximado. Pérdida pequeña de precisión, ganancia grande de velocidad.
- **HNSW**: Hierarchical Navigable Small World. Índice de grafo multicapa.
- **IVF**: Índice de inverted file. Busca solo unos pocos clusters.
- **PQ**: Cuantización de producto. Búsqueda en espacio comprimido.
- **LSH**: Hashing locality-sensitive. Proyecciones hash aleatorias.
- **MTEB**: Massive Text Embedding Benchmark. 56 tareas al lanzamiento, 100+ en v2.
- **BEIR**: 18 tareas de retrieval zero-shot.
- **OOV**: Fuera de vocabulario. Una palabra no vista en entrenamiento.

## Preguntas
type: qa
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/docs/en.md, phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md

- **¿Coseno o producto punto?** En vectores normalizados L2 la elección no importa.
- **¿Por qué ANN?** Fuerza bruta a 1M por 1536 son 1.5 mil millones de multiply-adds por query.
- **¿Por qué rerank?** Un cross-encoder lee query y doc juntos. Es más lento pero más preciso.
- **¿Por qué RRF y no una suma de scores?** BM25 no está acotado. El coseno está en -1 a 1. Los ranks sí se comparan.
- **¿Qué número para un retriever RAG?** Recall@k. Sin el pasaje correcto, no hay respuesta.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md, phases/11-llm-engineering/04-embeddings/docs/en.md

- Define siempre `normalize_embeddings=True`.
- Haz benchmark con tus propias queries. El rank del leaderboard no basta.
- Cambia de modelo solo si gana en tu dominio por más de 3 puntos.
- Reporta recall@1, @5 y @10 lado a lado.
- Mide la latencia p99. Los scores de MTEB la ocultan.
- Para una query fallida, compara los rankings disperso y denso.