---
id: embeddings-vector-search
title: Embeddings and Vector Search
code: EV
subtitle: Codifica texto, elige métrica, índice y dimensión y mejora la exhaustividad (recall) con Python, NumPy y FAISS.
hue: 170
sources: phases/11-llm-engineering/04-embeddings, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword, phases/05-nlp-foundations-to-advanced/14-information-retrieval-search, phases/01-math-foundations/14-norms-and-distances, phases/02-ml-fundamentals/06-knn-and-distances, phases/04-computer-vision/20-image-retrieval-metric, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense
source_hash: 16665e2c8ff93f4e
---

## Recupera y reordena
type: architecture
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md

```arch
node | docs | 1,1 | Documentos | en fragmentos
node | enc | 2,1 | Codificador dual | texto a vector
node | norm | 3,1 | Normalización L2 | norma unitaria
node | idx | 4,1 | Índice vectorial | HNSW o plano
node | q | 1,2 | Consulta | mismo modelo, con prefijo
node | out | 2,2 | 10 mejores | al lector
node | rerank | 3,2 | Codificador cruzado | puntúa pares
node | topk | 4,2 | 100 mejores | búsqueda ANN
edge | docs | enc | fragmentos
edge | q | enc | codifica
edge | enc | norm |
edge | norm | idx | añade
edge | idx | topk | busca
edge | topk | rerank |
edge | rerank | out | 10 mejores
```

## Codifica, busca, trunca
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md

```python
encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")  # 384 dim
embeddings = encoder.encode(corpus, normalize_embeddings=True)  # vectores unitarios
q_emb = encoder.encode([query], normalize_embeddings=True)
sims = (embeddings @ q_emb.T).flatten()  # producto escalar = coseno
order = np.argsort(-sims)[:top_k]        # mejores primero
def truncate(vectors, dim):              # recorte Matryoshka
    out = vectors[:, :dim]
    return out / np.linalg.norm(out, axis=1, keepdims=True)  # renormaliza
emb_256 = truncate(emb, 256)
index = faiss.IndexFlatL2(dimension)     # búsqueda exacta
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
| Combina resultados de búsqueda densa y dispersa | `rrf_fuse([dense_ranked[:5], sparse_scores[:5]])` |
| Carga BGE-M3 | `BGEM3FlagModel("BAAI/bge-m3", use_fp16=True)` |
| Resuelve una analogía | `analogy(vocab, W, "man", "king", "woman")` |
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
- **MaxSim**: suma la similitud máxima de cada token de la consulta con los del documento.
- **RRF**: $\sum \frac{1}{k + \text{rank} + 1}$ con posiciones desde 0.

## Búsqueda HNSW
type: flow
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md

1. **Construye**: pon cada vector en un grafo multicapa, enlazado a vecinos aproximados.
2. **Capas superiores**: dispersas, con enlaces largos entre grupos distantes.
3. **Capa inferior**: densa, contiene todos los vectores con enlaces cortos.
4. **Entra**: la consulta empieza en la capa superior.
5. **Desciende**: acércate al nodo más próximo y baja una capa.
6. **Devuelve**: top-k aproximado en $O(\log n)$, no $O(n)$.
7. **Costo**: exhaustividad (recall) habitual del 95 al 99 %. Milisegundos con 10 millones de vectores.

## Elige un índice
type: command-table
from: phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md

| Comando | Qué hace |
|---|---|
| `IndexFlatIP` | Producto interno exacto. Coseno en vectores unitarios. Unos 100k vectores |
| `IndexFlatL2` | L2 exacto, sin entrenamiento. Hasta unos 1M de vectores |
| `IndexIVFFlat` | K celdas, busca las más cercanas. Necesita entrenamiento. Unos 10M |
| `IndexIVFPQ` | IVF más cuantización de producto. 100M y más |
| `IndexHNSW` | Índice de grafo. Rápido para muchas consultas. Ocupa más memoria |
| LSH | Proyecciones hash aleatorias. Detección de casi duplicados |
| KD-trees, ball trees | Exactos. Solo dimensión baja y media |

## Tamaño y compresión
type: concepts
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md

- **float32, 1536 dim**: 6,144 bytes por vector. 61 GB para 10 millones.
- **3,072 dim**: 12 KB por vector a precisión completa.
- **Binario**: 192 bytes por vector, 32x más pequeño. la exhaustividad baja entre un 5 y un 10 %.
- **Reevaluación**: búsqueda binaria y luego precisión completa para los 1000 mejores.
- **Matryoshka 256 de 1536**: 6x menos almacenamiento, pérdida del 3 al 5 %.
- **Corte seguro**: de 1,536 a 256 suele ser seguro. De 1,536 a 64 no lo es.

## Valores por defecto en el código
type: defaults
from: phases/11-llm-engineering/04-embeddings/code/embeddings.py, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/code/main.py, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `chunk_size` | 200 | Palabras por fragmento, `chunk_text` |
| `overlap` | 50 | Palabras compartidas por dos fragmentos |
| `top_k` | 5 | Resultados por búsqueda |
| `metric` | `"cosine"` | También dot, euclidean, hamming |
| RRF `k` | 60 | `rrf_fuse` |
| dim de `hash_embed` | 256 | Ejemplo de embedding por hash |
| `n_min` | 3 | N-gramas de FastText, `n_max` 6 |
| `x_max` | 100 | Ponderación GloVe, `alpha` 0.75 |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/code/main.py, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/11-llm-engineering/04-embeddings/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| BGE pierde de 3 a 5 puntos de exhaustividad | Consulta sin prefijo | Usa el de la ficha del modelo |
| El orden empeora al truncar | Sin renormalizar tras el corte | Divide por la norma otra vez |
| Baja la exhaustividad al truncar | Corte excesivo o sin entrenamiento Matryoshka | Compruébalo con tus datos de evaluación |
| Los vecinos más cercanos cambian | Convenciones de coseno y L2 mezcladas | Usa la métrica de entrenamiento |
| La consulta y el documento no coinciden | Modelo asimétrico | Revisa la ficha del modelo |
| `cosine: dim mismatch` | Vectores de distinto tamaño | Usa el mismo modelo y dimensión |
| Sin resultados en textos largos | Un vector promedia todos los temas | Usa fragmentos de 256 a 512 tokens con 50 de solapamiento |
| Una palabra no vista no tiene vector | Word2Vec y GloVe no ofrecen alternativa | Usa n-gramas de FastText |

## Abreviaturas
type: glossary
from: phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/11-llm-engineering/04-embeddings/docs/en.md, phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md

- **ANN**: búsqueda aproximada de vecinos más cercanos. Gana velocidad a cambio de algo de precisión.
- **HNSW**: Hierarchical Navigable Small World. Índice de grafo multicapa.
- **IVF**: índice invertido. Busca en pocos grupos.
- **PQ**: Cuantización de producto. Búsqueda en espacio comprimido.
- **LSH**: hash sensible a la localidad. Proyecciones hash aleatorias.
- **MTEB**: Massive Text Embedding Benchmark. 56 tareas al lanzamiento, 100+ en v2.
- **BEIR**: 18 tareas de recuperación sin ejemplos.
- **OOV**: Fuera de vocabulario. Una palabra no vista en entrenamiento.

## Preguntas
type: qa
from: phases/11-llm-engineering/04-embeddings/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/docs/en.md, phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md

- **¿Coseno o producto punto?** En vectores normalizados L2 la elección no importa.
- **¿Por qué ANN?** Comparar 1M de vectores de 1536 dimensiones exige unos 1.5 mil millones de multiplicaciones y sumas por consulta.
- **¿Por qué reordenar?** Un codificador cruzado lee juntos la consulta y el documento. Es más lento pero más preciso.
- **¿Por qué RRF?** BM25 no tiene límite fijo y el coseno va de -1 a 1. Las posiciones sí son comparables.
- **¿Cómo evaluar la recuperación en RAG?** Recall@k. Sin el pasaje correcto, no hay respuesta.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md, phases/04-computer-vision/20-image-retrieval-metric/docs/en.md, phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md, phases/11-llm-engineering/04-embeddings/docs/en.md

- Define siempre `normalize_embeddings=True`.
- Prueba tus propias consultas. La clasificación general no basta.
- Cambia de modelo solo si gana en tu dominio por más de 3 puntos.
- Compara recall@1, @5 y @10.
- Mide la latencia p99. Las puntuaciones de MTEB la ocultan.
- Si una consulta falla, compara el orden de los resultados de la búsqueda densa con el de la dispersa.