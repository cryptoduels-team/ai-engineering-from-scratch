# Recuperación de información y búsqueda

> BM25 es preciso pero frágil. Los métodos densos abarcan mucho pero pierden palabras clave. El híbrido es lo predeterminado en 2026. Todo lo demás es ajuste fino.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 02 (BoW + TF-IDF), Fase 5 · 04 (GloVe, FastText, Subword)
**Tiempo:** ~75 minutos

## El problema

El usuario escribe "qué pasa si alguien miente para conseguir dinero" y espera encontrar el artículo de ley que realmente cubre ese caso: "Section 420 IPC". Una búsqueda por palabras clave no lo encuentra en absoluto (no hay vocabulario compartido). Una búsqueda semántica tampoco lo encuentra si los embeddings no se entrenaron con texto legal. La búsqueda real tiene que manejar ambos casos.

IR es el pipeline que hay debajo de cada sistema RAG, de cada barra de búsqueda, de cada búsqueda difusa en un sitio de documentación. La arquitectura de 2026 que funciona en producción no es un único método. Es una cadena de métodos complementarios donde cada uno captura los fallos del anterior.

Esta lección construye cada pieza y dice qué fallos captura cada una.

## El concepto

![Recuperación híbrida: BM25, búsqueda densa, fusión RRF y reordenación con un codificador cruzado](../assets/retrieval.svg)

Cuatro capas. Elige las que necesites.

1. **Recuperación dispersa (BM25).** Rápida, precisa en coincidencias exactas, pésima en semántica. Se ejecuta sobre un índice invertido. Menos de 10 ms por consulta sobre millones de documentos. Acierta con referencias a artículos de ley, códigos de producto, mensajes de error y entidades nombradas.
2. **Recuperación densa.** Codifica consulta y documentos en vectores. Búsqueda de vecinos más cercanos. Captura paráfrasis y similitud semántica. Pierde coincidencias exactas de palabras clave que difieren en un carácter. 50-200 ms por consulta con FAISS o una base de datos vectorial.
3. **Fusión.** Combina las listas ordenadas de los métodos disperso y denso. Reciprocal Rank Fusion (RRF) es el valor por defecto fácil porque ignora las puntuaciones crudas (que viven en escalas distintas) y solo usa posiciones de ranking. La fusión ponderada es una opción cuando sabes que una señal domina en tu dominio.
4. **Reordenamiento con cross-encoder.** Toma el top-30 de la fusión. Ejecuta un cross-encoder (consulta + documento juntos, puntuando cada par). Conserva el top-5. Los cross-encoders son más lentos por par que los bi-encoders, pero mucho más precisos. Lo amortizas ejecutándolos solo sobre el top-30.

La recuperación de tres vías (BM25 + denso + disperso aprendido como SPLADE) supera a la de dos vías en los benchmarks de 2026, pero requiere infraestructura para índices de disperso aprendido. Para la mayoría de los equipos, dos vías más reordenamiento con cross-encoder es el punto óptimo.

```figure
gx-hybrid-retrieval
```

## Constrúyelo

### Paso 1: BM25 desde cero

```python
import math
import re
from collections import Counter

TOKEN_RE = re.compile(r"[a-z0-9]+")


def tokenize(text):
    return TOKEN_RE.findall(text.lower())


class BM25:
    def __init__(self, corpus, k1=1.5, b=0.75):
        if not corpus:
            raise ValueError("corpus must not be empty")
        self.corpus = [tokenize(d) for d in corpus]
        self.k1 = k1
        self.b = b
        self.n_docs = len(self.corpus)
        self.avg_dl = sum(len(d) for d in self.corpus) / self.n_docs
        self.df = Counter()
        for doc in self.corpus:
            for term in set(doc):
                self.df[term] += 1

    def idf(self, term):
        n = self.df.get(term, 0)
        return math.log(1 + (self.n_docs - n + 0.5) / (n + 0.5))

    def score(self, query, doc_idx):
        q_tokens = tokenize(query)
        doc = self.corpus[doc_idx]
        dl = len(doc)
        freq = Counter(doc)
        score = 0.0
        for term in q_tokens:
            f = freq.get(term, 0)
            if f == 0:
                continue
            numerator = f * (self.k1 + 1)
            denominator = f + self.k1 * (1 - self.b + self.b * dl / self.avg_dl)
            score += self.idf(term) * numerator / denominator
        return score

    def rank(self, query, top_k=10):
        scored = [(self.score(query, i), i) for i in range(self.n_docs)]
        scored.sort(reverse=True)
        return scored[:top_k]
```

Dos parámetros que conviene conocer. `k1=1.5` controla la saturación de la frecuencia de término; un valor mayor da más peso a la repetición del término. `b=0.75` controla la normalización por longitud; 0 ignora la longitud del documento, 1 normaliza por completo. Los valores por defecto son las recomendaciones de Robertson del artículo original y rara vez necesitan ajuste.

### Paso 2: recuperación densa con un bi-encoder

```python
from sentence_transformers import SentenceTransformer
import numpy as np


def build_dense_index(corpus, model_id="sentence-transformers/all-MiniLM-L6-v2"):
    encoder = SentenceTransformer(model_id)
    embeddings = encoder.encode(corpus, normalize_embeddings=True)
    return encoder, embeddings


def dense_search(encoder, embeddings, query, top_k=10):
    q_emb = encoder.encode([query], normalize_embeddings=True)
    sims = (embeddings @ q_emb.T).flatten()
    order = np.argsort(-sims)[:top_k]
    return [(float(sims[i]), int(i)) for i in order]
```

Normaliza con L2 los embeddings para que el producto punto equivalga al coseno. `all-MiniLM-L6-v2` tiene 384 dimensiones, es rápido y lo bastante fuerte para la mayoría de la recuperación en inglés. Para trabajo multilingüe, usa `paraphrase-multilingual-MiniLM-L12-v2`. Para máxima precisión, `bge-large-en-v1.5` o `e5-large-v2`.

### Paso 3: Reciprocal Rank Fusion

```python
def reciprocal_rank_fusion(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, (_, doc_idx) in enumerate(ranking):
            scores[doc_idx] = scores.get(doc_idx, 0.0) + 1.0 / (k + rank + 1)
    fused = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return [(score, doc_idx) for doc_idx, score in fused]
```

La constante `k=60` proviene del artículo original de RRF. Un `k` mayor aplana la contribución de las diferencias de ranking; un `k` menor hace que dominen los rangos superiores. 60 es el valor por defecto publicado y rara vez necesita ajuste.

### Paso 4: búsqueda híbrida + reordenamiento

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")


def hybrid_search(query, bm25, encoder, dense_embeddings, corpus, top_k=5, pool_size=30, reranker=reranker):
    sparse_ranking = bm25.rank(query, top_k=pool_size)
    dense_ranking = dense_search(encoder, dense_embeddings, query, top_k=pool_size)
    fused = reciprocal_rank_fusion([sparse_ranking, dense_ranking])[:pool_size]

    pairs = [(query, corpus[doc_idx]) for _, doc_idx in fused]
    scores = reranker.predict(pairs)
    reranked = sorted(zip(scores, [doc_idx for _, doc_idx in fused]), reverse=True)
    return reranked[:top_k]
```

Tres etapas compuestas. BM25 encuentra coincidencias léxicas. El método denso encuentra coincidencias semánticas. RRF fusiona los dos rankings sin necesidad de calibrar puntuaciones. El cross-encoder vuelve a puntuar el top-30 usando pares consulta-documento juntos, lo que captura relevancia de grano fino que el bi-encoder pasó por alto. Conserva el top-5.

### Paso 5: evaluación

| Métrica | Significado |
|--------|---------|
| Recall@k | De las consultas donde el documento correcto existe, ¿con qué frecuencia aparece en el top-k? |
| MRR (Mean Reciprocal Rank) | Promedio de 1/rank del primer documento relevante. |
| nDCG@k | Tiene en cuenta gradaciones de relevancia, no solo un relevante/no relevante binario. |

Para RAG en concreto, el **Recall@k** del recuperador es el número más importante. Tu lector no puede responder si el pasaje correcto no está en el conjunto recuperado.

Consejo de depuración: para las consultas que fallan, compara las diferencias entre el ranking disperso y el denso. Si uno encuentra el documento correcto y el otro no, tienes un desajuste de vocabulario (arreglo: añade la mitad que falta) o una ambigüedad semántica (arreglo: mejores embeddings o un reranker).

## Úsalo

El stack de 2026:

| Escala | Stack |
|-------|-------|
| 1k-100k documentos | BM25 en memoria + embeddings `all-MiniLM-L6-v2` + RRF. Sin base de datos aparte. |
| 100k-10M documentos | FAISS o pgvector para lo denso + Elasticsearch / OpenSearch para BM25. Ejecutar en paralelo. |
| 10M+ documentos | Qdrant / Weaviate / Vespa / Milvus con soporte híbrido. Reordenamiento con cross-encoder sobre el top-30. |
| Frontera de máxima calidad | Tres vías (BM25 + denso + SPLADE) + reordenamiento de interacción tardía con ColBERT |

Elijas lo que elijas, reserva presupuesto para la evaluación. Mide el recall de la recuperación antes de medir la precisión de extremo a extremo del RAG. Un lector no puede arreglar lo que el recuperador pasó por alto.

### Las duras lecciones del RAG en producción de 2026

- **El 80 % de los fallos de RAG se remontan a la ingesta y al chunking, no al modelo.** Los equipos pasan semanas cambiando de LLM y ajustando prompts mientras la recuperación devuelve silenciosamente el contexto equivocado una de cada tres consultas. Arregla primero el chunking.
- **La estrategia de chunking importa más que el tamaño de los chunks.** Los cortes de tamaño fijo rompen tablas, código y encabezados anidados. El chunking sensible a frases es el valor por defecto; el chunking semántico o basado en LLM da beneficios en documentación técnica y manuales de producto.
- **Patrón de documento padre.** Recupera chunks "hijos" pequeños para ganar precisión. Cuando aparecen varios hijos de la misma sección padre, sustitúyelos por el bloque padre para preservar el contexto. Esto eleva de forma consistente la calidad de las respuestas sin reentrenar.
- **k_rerank=3 suele ser óptimo.** Cada chunk adicional a partir de ahí añade coste en tokens y latencia de generación sin mejorar la calidad de las respuestas. Si k=8 sigue siendo mejor que k=3 en tu caso, el reranker no está rindiendo.
- **HyDE / expansión de consultas.** Genera una respuesta hipotética a partir de la consulta, calcula su embedding y recupera con ella. Sirve de puente sobre la brecha de redacción entre preguntas cortas y documentos largos. Ganancia de precisión gratis y sin entrenamiento.
- **Presupuesto de contexto por debajo de 8K tokens.** Aciertos consistentes justo en ese límite significan que el umbral del reranker es demasiado laxo.
- **Versiona todo.** Prompts, reglas de chunking, modelo de embeddings, reranker. Cualquier desviación rompe silenciosamente la calidad de las respuestas. Los gates de CI sobre fidelidad, precisión de contexto y tasa de preguntas sin respuesta bloquean las regresiones antes de que los usuarios las vean.
- **La recuperación de tres vías (BM25 + denso + disperso aprendido como SPLADE) supera a la de dos vías** en los benchmarks de 2026, especialmente en consultas que mezclan nombres propios con semántica. Lánzala a producción cuando tu infraestructura soporte índices SPLADE.

Un diseño de recuperación adecuado reduce las alucinaciones en un 70-90 % según mediciones de la industria de 2026. La mayoría de las ganancias de rendimiento en RAG vienen de una mejor recuperación, no del ajuste fino del modelo.

## Envíalo a producción

Guarda como `outputs/skill-retrieval-picker.md`:

```markdown
---
name: retrieval-picker
description: Elige una pila de recuperación para un corpus y un patrón de consulta dados.
version: 1.0.0
phase: 5
lesson: 14
tags: [nlp, retrieval, rag, search]
---

Dados los requisitos (tamaño del corpus, patrón de consulta, presupuesto de latencia, listón de calidad, restricciones de infraestructura), devuelves:

1. Pila. Solo BM25, solo denso, híbrido (BM25 + denso + RRF), híbrido + reordenación con cross-encoder o triple (BM25 + denso + disperso aprendido).
2. Codificador denso. Nombra el modelo concreto. Adécialo a los idiomas, el dominio y la longitud de contexto.
3. Reordenador. Nombra el modelo cross-encoder concreto si se usa. Señala que la reordenación añade 30-100 ms de latencia sobre los 30 primeros.
4. Plan de evaluación. Recall@10 es la métrica principal del recuperador. MRR para respuestas múltiples. Primero la línea base, y las mejoras incrementales se miden contra ella.

Rechaza recomendar solo denso para corpus con entidades nombradas, códigos de error o SKU de productos, salvo que el usuario tenga evidencia de que el enfoque denso maneja las coincidencias exactas. Rechaza omitir la reordenación en recuperación de alto riesgo (legal, médica) donde los 5 primeros resultados deciden la respuesta al usuario.
```

## Ejercicios

1. **Fácil.** Implementa `hybrid_search` de arriba sobre un corpus de 500 documentos. Prueba 20 consultas. Compara el recall@5 entre solo BM25, solo denso y el híbrido.
2. **Medio.** Añade el cálculo del MRR. Para cada consulta de prueba con un documento correcto conocido, encuentra el rank del documento correcto en los rankings de BM25, denso e híbrido. Reporta el MRR de cada uno.
3. **Difícil.** Haz ajuste fino de un codificador denso en tu dominio usando MultipleNegativesRankingLoss (Sentence Transformers). Construye un conjunto de entrenamiento a partir de 500 pares consulta-documento. Compara el recall antes y después del ajuste fino.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|------|-----------------|-----------------------|
| BM25 | Búsqueda por palabras clave | Okapi BM25. Puntúa documentos por frecuencia de término, IDF y longitud. |
| Recuperación densa | Búsqueda vectorial | Codifica consulta + documento en vectores y busca los vecinos más cercanos. |
| Bi-encoder | Modelo de embeddings | Codifica consulta y documento de forma independiente. Rápido en tiempo de consulta. |
| Cross-encoder | Modelo reranker | Codifica consulta + documento juntos. Lento pero preciso. |
| RRF | Fusión de rankings | Combina dos rankings sumando `1/(k + rank)`. |
| Recall@k | Métrica de recuperación | Fracción de consultas donde un documento relevante está en el top-k. |

## Lecturas adicionales

- [Robertson and Zaragoza (2009). The Probabilistic Relevance Framework: BM25 and Beyond](https://www.staff.city.ac.uk/~sbrp622/papers/foundations_bm25_review.pdf) — el tratamiento definitivo de BM25.
- [Karpukhin et al. (2020). Dense Passage Retrieval for Open-Domain QA](https://arxiv.org/abs/2004.04906) — DPR, el bi-encoder canónico.
- [Formal et al. (2021). SPLADE: Sparse Lexical and Expansion Model](https://arxiv.org/abs/2107.05720) — el recuperador de disperso aprendido que cierra la brecha con lo denso.
- [Cormack, Clarke, Büttcher (2009). Reciprocal Rank Fusion outperforms Condorcet and individual Rank Learning Methods](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf) — el artículo de RRF.
- [Khattab and Zaharia (2020). ColBERT: Efficient and Effective Passage Search](https://arxiv.org/abs/2004.12832) — recuperación de interacción tardía.