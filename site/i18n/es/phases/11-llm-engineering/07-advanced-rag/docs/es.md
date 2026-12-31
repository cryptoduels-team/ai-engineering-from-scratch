# RAG avanzado: fragmentación, reordenación y búsqueda híbrida

> El RAG básico recupera los chunks más similares (top-k). Eso funciona para preguntas simples. Falla con el razonamiento multi-hop, las consultas ambiguas y los corpus grandes. El RAG avanzado es la diferencia entre una demo que funciona con 10 documentos y un sistema que funciona con 10 millones.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 11, Lección 06 (RAG)
**Tiempo:** ~90 minutos
**Relacionado:** Fase 5 · 23 (Estrategias de chunking para RAG) cubre los seis algoritmos de chunking — recursivo, semántico, por oración, padre-documento, late chunking, contextual retrieval — con benchmarks de Vectara/Anthropic. Esta lección se construye sobre eso: búsqueda híbrida, reranking, transformación de consultas.

## Objetivos de aprendizaje

- Implementar estrategias de chunking avanzadas (semántica, recursiva, padre-hijo) que preservan la estructura y el contexto del documento
- Construir un pipeline de búsqueda híbrida que combine la coincidencia por palabras clave de BM25 con la búsqueda vectorial semántica y un reranker de cross-encoder
- Aplicar técnicas de transformación de consultas (HyDE, multi-query, step-back) para mejorar la recuperación en preguntas ambiguas o complejas
- Diagnosticar y corregir fallos comunes de RAG: chunk incorrecto recuperado, respuesta no presente en el contexto, fallo del razonamiento multi-hop

## El problema

Construiste un pipeline de RAG básico en la Lección 06. Funciona para preguntas directas sobre un corpus pequeño. Ahora prueba con estas:

**Consulta ambigua**: "¿Cuánto fue el ingreso el último trimestre?" La búsqueda semántica devuelve chunks sobre estrategia de ingresos, proyecciones de ingresos y las reflexiones del CFO sobre el crecimiento de los ingresos. Todos semánticamente similares a la palabra "ingresos". Ninguno contiene el número real. El chunk correcto dice "$47.2M in Q3 2025" but uses the word "earnings" instead of "revenue." The embedding model thinks "revenue strategy" is closer to the query than "Q3 earnings were $47.2M".

**Pregunta multi-hop**: "¿Qué equipo tuvo la mayor mejora en su puntuación de satisfacción del cliente?" Esto requiere encontrar las puntuaciones de satisfacción de cada equipo, compararlas e identificar el máximo. Ningún chunk contiene por sí solo la respuesta. La información está dispersa entre los informes de los equipos.

**Problema de corpus grande**: Tienes 2 millones de chunks. La respuesta correcta está en el chunk #1,847,293. Tu recuperación top-5 devuelve los chunks #14, #89,201, #1,200,000, #44 y #901,333. Cercanos en el espacio de embeddings, pero ninguno contiene la respuesta. A esta escala, la búsqueda aproximada de vecinos más cercanos introduce suficiente error para que los resultados relevantes queden fuera del top-k.

El RAG básico falla porque la similitud vectorial no es lo mismo que la relevancia. Un chunk puede ser semánticamente similar a una consulta sin ser útil para responderla. El RAG avanzado lo aborda con cuatro técnicas: búsqueda híbrida (añadir coincidencia por palabras clave), reranking (puntuar los candidatos con más cuidado), transformación de consultas (corregir la consulta antes de buscar) y mejor chunking (recuperar con la granularidad adecuada).

## El concepto

### Búsqueda híbrida: semántica + palabras clave

La búsqueda semántica (similitud vectorial) es buena entendiendo el significado. "¿Cómo cancelo mi suscripción?" coincide con "Pasos para terminar tu plan" aunque no compartan ninguna palabra. Pero falla en las coincidencias exactas. "Código de error E-4021" podría no coincidir con un chunk que contenga "E-4021" si el modelo de embeddings lo trata como ruido.

La búsqueda por palabras clave (BM25) es lo contrario. Destaca en las coincidencias exactas. "E-4021" coincide perfectamente. Pero "cancelar mi suscripción" devuelve cero resultados si el documento dice "terminar tu plan".

La búsqueda híbrida ejecuta ambas y luego fusiona los resultados.

**BM25** (Best Matching 25) es el algoritmo estándar de búsqueda por palabras clave. Ha sido la columna vertebral de los motores de búsqueda desde los años 90. La fórmula:

```
BM25(q, d) = sum over terms t in q:
    IDF(t) * (tf(t,d) * (k1 + 1)) / (tf(t,d) + k1 * (1 - b + b * |d| / avgdl))
```

Donde tf(t,d) es la frecuencia del término t en el documento d, IDF(t) es la frecuencia inversa de documento, |d| es la longitud del documento, avgdl es la longitud media de los documentos, k1 controla la saturación de la frecuencia del término (por defecto 1.2) y b controla la normalización por longitud (por defecto 0.75).

En términos sencillos: BM25 puntúa más alto los documentos que contienen los términos de la consulta (especialmente los raros), pero con rendimientos decrecientes para los términos repetidos. Un documento con la palabra "ingresos" 50 veces no es 50 veces más relevante que uno que la tiene una vez.

### Reciprocal Rank Fusion (RRF)

Tienes dos listas ordenadas: una de la búsqueda vectorial y otra de BM25. ¿Cómo las combinas? Reciprocal Rank Fusion es el enfoque estándar.

```
RRF_score(d) = sum over rankings R:
    1 / (k + rank_R(d))
```

Donde k es una constante (típicamente 60) que evita que el resultado mejor posicionado domine.

Un documento en la posición #1 en búsqueda vectorial y #5 en BM25 obtiene: 1/(60+1) + 1/(60+5) = 0.0164 + 0.0154 = 0.0318

Un documento en la posición #3 en búsqueda vectorial y #2 en BM25 obtiene: 1/(60+3) + 1/(60+2) = 0.0159 + 0.0161 = 0.0320

RRF equilibra de forma natural las dos señales. Un documento bien posicionado en ambas listas obtiene la mejor puntuación. Un documento que ocupa el #1 en una lista pero no aparece en la otra obtiene una puntuación moderada. Esto es robusto porque usa posiciones, no puntuaciones brutas, así que las diferencias entre las distribuciones de puntuaciones de los dos sistemas no importan.

### Reranking

La recuperación (ya sea vectorial, por palabras clave o híbrida) es rápida pero imprecisa. Usa bi-encoders: la consulta y cada documento se embeben de forma independiente y luego se comparan. Los embeddings se calculan una vez y se guardan en caché. Esto escala a millones de documentos.

El reranking usa cross-encoders: la consulta y un documento candidato se pasan juntos por un modelo que produce una puntuación de relevancia. El modelo ve ambos textos simultáneamente y puede capturar interacciones de grano fino entre ellos. Un cross-encoder puede entender que "¿Cuáles fueron las ganancias del Q3?" es muy relevante para un chunk que contiene "$47.2M en Q3" aunque un bi-encoder no capturara la conexión.

El compromiso: los cross-encoders son 100-1000x más lentos que los bi-encoders porque procesan el par consulta-documento de forma conjunta. No puedes precalcular puntuaciones de cross-encoder para un millón de documentos. La solución: recuperar un conjunto de candidatos más grande (top-50 de la búsqueda híbrida) y luego hacer reranking con un cross-encoder para obtener el top-5 final.

```mermaid
graph LR
    Q["Consulta"] --> H["Búsqueda híbrida"]
    H --> C50["Top 50 candidatos"]
    C50 --> RR["Reordenador con codificador cruzado"]
    RR --> C5["Top 5 resultados finales"]
    C5 --> P["Construir el prompt"]
    P --> LLM["Generar la respuesta"]
```

Modelos de reranking habituales (gama de 2026):
- Cohere Rerank 3.5: API gestionada, multilingüe, la mayor ganancia de recall en corpus mixtos
- Voyage rerank-2.5: API gestionada, la latencia más baja entre las opciones alojadas
- Jina-Reranker-v2 Multilingual: pesos abiertos, más de 100 idiomas
- bge-reranker-v2-m3: pesos abiertos, baseline sólido
- cross-encoder/ms-marco-MiniLM-L-6-v2: pesos abiertos, corre en CPU para prototipar
- ColBERTv2 / Jina-ColBERT-v2: rerankers multi-vector de late interaction — $O(\text{tokens})$ no $O(\text{docs})$ al puntuar

### Transformación de consultas

A veces el problema no es la recuperación, sino la consulta en sí. "¿Qué era aquello sobre el nuevo cambio de política?" es una consulta de búsqueda pésima. No contiene términos específicos. El embedding es vago. Ningún sistema de recuperación puede encontrar los documentos correctos a partir de esto.

**Reescritura de consultas**: reformular la consulta del usuario en una mejor consulta de búsqueda. Un LLM puede hacer esto:

```
Usuario: "¿Qué era aquello sobre el nuevo cambio de política?"
Reescrito: "Cambios y actualizaciones recientes de la política"
```

**HyDE (Hypothetical Document Embeddings)**: en lugar de buscar con la consulta, genera una respuesta hipotética, calcula su embedding y busca documentos reales similares.

```
Consulta: "¿Cuál es la política de reembolsos para empresas?"
Respuesta hipotética: "Los clientes empresariales pueden pedir un reembolso completo
dentro de los 60 días posteriores a la compra. Los reembolsos se prorratean según el
período de suscripción restante y se procesan en 5-7 días hábiles."
```

Calcula el embedding de la respuesta hipotética y busca documentos reales similares a ella. La intuición: la respuesta hipotética está, en el espacio de embeddings, más cerca de la respuesta real de lo que está la pregunta original. Las preguntas y las respuestas tienen estructuras lingüísticas distintas. Al generar una respuesta hipotética, cierras la brecha entre el "espacio de preguntas" y el "espacio de respuestas" en el embedding.

HyDE añade una llamada al LLM antes de la recuperación. Esto aumenta la latencia en 500-2000 ms. Vale la pena cuando la calidad de recuperación es baja con las consultas en bruto.

### Chunking padre-hijo

El chunking estándar fuerza un compromiso: chunks pequeños para una recuperación precisa, chunks grandes para un contexto suficiente. El chunking padre-hijo elimina ese compromiso.

Indexa chunks pequeños (128 tokens) para la recuperación. Cuando se recupera un chunk pequeño, devuelve su chunk padre (512 tokens) para el prompt. El chunk pequeño coincide con precisión con la consulta. El chunk padre aporta contexto suficiente para que el LLM genere una buena respuesta.

```mermaid
graph TD
    P["Fragmento padre (512 tokens)<br/>Sección completa sobre la política de reembolsos"]
    C1["Fragmento hijo (128 tokens)<br/>Plan estándar: reembolso de 30 días"]
    C2["Fragmento hijo (128 tokens)<br/>Empresarial: proporcional de 60 días"]
    C3["Fragmento hijo (128 tokens)<br/>Tiempo de procesamiento: 5-7 días"]
    C4["Fragmento hijo (128 tokens)<br/>Cómo enviar una solicitud"]

    P --> C1
    P --> C2
    P --> C3
    P --> C4

    Q["Consulta: ¿reembolso empresarial?"] -.->|"coincide con el hijo"| C2
    C2 -.->|"devolver el padre"| P
```

La consulta "reembolso empresarial?" coincide de forma precisa con el chunk hijo C2. Pero el prompt recibe el chunk padre P completo, que incluye el contexto circundante sobre el tiempo de procesamiento y el proceso de envío.

### Filtrado por metadatos

Antes de ejecutar la búsqueda vectorial, filtra el corpus por metadatos: fecha, fuente, categoría, autor, idioma. Esto reduce el espacio de búsqueda y evita resultados irrelevantes.

"¿Qué cambió en la política de seguridad el mes pasado?" debería buscar solo documentos de los últimos 30 días en la categoría de seguridad. Sin filtrado por metadatos, buscas en todo el corpus y podrías recuperar un documento de seguridad de hace 2 años que por casualidad resulte ser semánticamente similar.

Los sistemas de RAG en producción almacenan metadatos junto a cada chunk: documento fuente, fecha de creación, categoría, autor, versión. Las bases de datos vectoriales soportan el prefiltrado por metadatos antes de la búsqueda por similitud, algo crítico para el rendimiento a escala.

### Evaluación

Construiste un sistema de RAG. ¿Cómo sabes si funciona? Tres métricas:

**Relevancia de la recuperación (Recall@k)**: para un conjunto de preguntas de prueba con documentos relevantes conocidos, ¿qué porcentaje de los documentos relevantes aparece en los resultados top-k? Si la respuesta a una pregunta está en el chunk #47, ¿aparece el chunk #47 en el top-5?

**Fidelidad (faithfulness)**: ¿la respuesta generada se apoya en los documentos recuperados? Si los chunks recuperados dicen "ventana de reembolso de 60 días" y el modelo dice "ventana de reembolso de 90 días", eso es un fallo de fidelidad. El modelo alucinó a pesar de tener el contexto correcto.

**Corrección de la respuesta**: ¿la respuesta generada coincide con la respuesta esperada? Esta es la métrica de extremo a extremo. Combina la calidad de recuperación y la calidad de generación.

Una comprobación simple de fidelidad: toma cada afirmación de la respuesta generada y verifica que aparece (en esencia) en los chunks recuperados. Si la respuesta contiene un hecho que no está en ningún chunk recuperado, lo más probable es que sea alucinado.

```mermaid
graph TD
    subgraph "Marco de evaluación"
        Q["Preguntas de prueba<br/>+ respuestas esperadas<br/>+ IDs de docs relevantes"]
        Q --> Ret["Evaluación de la recuperación<br/>Exhaustividad en k: ¿se recuperan<br/>los documentos pertinentes?"]
        Q --> Faith["Evaluación de fidelidad<br/>¿La respuesta se fundamenta<br/>en los docs recuperados?"]
        Q --> Correct["Evaluación de corrección<br/>¿La respuesta coincide<br/>con la esperada?"]
    end
```

```figure
agentic-rag-loop
```

## Constrúyelo

### Paso 1: Implementación de BM25

```python
import math
from collections import Counter

class BM25:
    def __init__(self, k1=1.2, b=0.75):
        self.k1 = k1
        self.b = b
        self.docs = []
        self.doc_lengths = []
        self.avg_dl = 0
        self.doc_freqs = {}
        self.n_docs = 0

    def index(self, documents):
        self.docs = documents
        self.n_docs = len(documents)
        self.doc_lengths = []
        self.doc_freqs = {}

        for doc in documents:
            words = doc.lower().split()
            self.doc_lengths.append(len(words))
            unique_words = set(words)
            for word in unique_words:
                self.doc_freqs[word] = self.doc_freqs.get(word, 0) + 1

        self.avg_dl = sum(self.doc_lengths) / self.n_docs if self.n_docs else 1

    def score(self, query, doc_idx):
        query_words = query.lower().split()
        doc_words = self.docs[doc_idx].lower().split()
        doc_len = self.doc_lengths[doc_idx]
        word_counts = Counter(doc_words)
        score = 0.0

        for term in query_words:
            if term not in word_counts:
                continue
            tf = word_counts[term]
            df = self.doc_freqs.get(term, 0)
            idf = math.log((self.n_docs - df + 0.5) / (df + 0.5) + 1)
            numerator = tf * (self.k1 + 1)
            denominator = tf + self.k1 * (1 - self.b + self.b * doc_len / self.avg_dl)
            score += idf * numerator / denominator

        return score

    def search(self, query, top_k=10):
        scores = [(i, self.score(query, i)) for i in range(self.n_docs)]
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores[:top_k]
```

### Paso 2: Reciprocal Rank Fusion

```python
def reciprocal_rank_fusion(ranked_lists, k=60):
    scores = {}
    for ranked_list in ranked_lists:
        for rank, (doc_id, _) in enumerate(ranked_list):
            if doc_id not in scores:
                scores[doc_id] = 0.0
            scores[doc_id] += 1.0 / (k + rank + 1)
    fused = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return fused
```

### Paso 3: Pipeline de búsqueda híbrida

```python
def hybrid_search(query, chunks, vector_embeddings, vocab, idf, bm25_index, top_k=5, fusion_k=60):
    query_emb = tfidf_embed(query, vocab, idf)
    vector_results = search(query_emb, vector_embeddings, top_k=top_k * 3)
    bm25_results = bm25_index.search(query, top_k=top_k * 3)
    fused = reciprocal_rank_fusion([vector_results, bm25_results], k=fusion_k)
    return fused[:top_k]
```

### Paso 4: Reranker simple

En producción usarías un modelo cross-encoder. Aquí construimos un reranker que puntúa la relevancia consulta-documento usando el solapamiento de palabras, la importancia de los términos y la coincidencia de frases.

```python
def rerank(query, candidates, chunks):
    query_words = set(query.lower().split())
    stop_words = {"the", "a", "an", "is", "are", "was", "were", "what", "how",
                  "why", "when", "where", "do", "does", "for", "of", "in", "to",
                  "and", "or", "on", "at", "by", "it", "its", "this", "that",
                  "with", "from", "be", "has", "have", "had", "not", "but"}
    query_terms = query_words - stop_words

    scored = []
    for doc_id, initial_score in candidates:
        chunk = chunks[doc_id].lower()
        chunk_words = set(chunk.split())

        term_overlap = len(query_terms & chunk_words)

        query_bigrams = set()
        q_list = [w for w in query.lower().split() if w not in stop_words]
        for i in range(len(q_list) - 1):
            query_bigrams.add(q_list[i] + " " + q_list[i + 1])
        bigram_matches = sum(1 for bg in query_bigrams if bg in chunk)

        position_boost = 0
        for term in query_terms:
            pos = chunk.find(term)
            if pos != -1 and pos < len(chunk) // 3:
                position_boost += 0.5

        rerank_score = (
            term_overlap * 1.0
            + bigram_matches * 2.0
            + position_boost
            + initial_score * 5.0
        )
        scored.append((doc_id, rerank_score))

    scored.sort(key=lambda x: x[1], reverse=True)
    return scored
```

### Paso 5: HyDE (Hypothetical Document Embeddings)

```python
def hyde_generate_hypothesis(query):
    templates = {
        "what": "The answer to '{query}' is as follows: Based on our documentation, {topic} involves specific policies and procedures that define how the process works.",
        "how": "To address '{query}': The process involves several steps. First, you need to initiate the request. Then, the system processes it according to the defined rules.",
        "default": "Regarding '{query}': Our records indicate specific details and policies related to this topic that provide a comprehensive answer."
    }
    query_lower = query.lower()
    if query_lower.startswith("what"):
        template = templates["what"]
    elif query_lower.startswith("how"):
        template = templates["how"]
    else:
        template = templates["default"]

    topic_words = [w for w in query.lower().split()
                   if w not in {"what", "is", "the", "how", "do", "does", "a", "an",
                                "for", "of", "to", "in", "on", "at", "by", "and", "or"}]
    topic = " ".join(topic_words) if topic_words else "this topic"

    return template.format(query=query, topic=topic)


def hyde_search(query, chunks, vector_embeddings, vocab, idf, top_k=5):
    hypothesis = hyde_generate_hypothesis(query)
    hypothesis_emb = tfidf_embed(hypothesis, vocab, idf)
    results = search(hypothesis_emb, vector_embeddings, top_k)
    return results, hypothesis
```

### Paso 6: Chunking padre-hijo

```python
def create_parent_child_chunks(text, parent_size=200, child_size=50):
    words = text.split()
    parents = []
    children = []
    child_to_parent = {}

    parent_idx = 0
    start = 0
    while start < len(words):
        parent_end = min(start + parent_size, len(words))
        parent_text = " ".join(words[start:parent_end])
        parents.append(parent_text)

        child_start = start
        while child_start < parent_end:
            child_end = min(child_start + child_size, parent_end)
            child_text = " ".join(words[child_start:child_end])
            child_idx = len(children)
            children.append(child_text)
            child_to_parent[child_idx] = parent_idx
            child_start += child_size

        parent_idx += 1
        start += parent_size

    return parents, children, child_to_parent
```

### Paso 7: Evaluación de fidelidad

```python
def evaluate_faithfulness(answer, retrieved_chunks):
    answer_sentences = [s.strip() for s in answer.split(".") if len(s.strip()) > 10]
    if not answer_sentences:
        return 1.0, []

    grounded = 0
    ungrounded = []
    context = " ".join(retrieved_chunks).lower()

    for sentence in answer_sentences:
        words = set(sentence.lower().split())
        stop_words = {"the", "a", "an", "is", "are", "was", "were", "and", "or",
                      "to", "of", "in", "for", "on", "at", "by", "it", "this", "that"}
        content_words = words - stop_words
        if not content_words:
            grounded += 1
            continue

        matched = sum(1 for w in content_words if w in context)
        ratio = matched / len(content_words) if content_words else 0

        if ratio >= 0.5:
            grounded += 1
        else:
            ungrounded.append(sentence)

    score = grounded / len(answer_sentences) if answer_sentences else 1.0
    return score, ungrounded


def evaluate_retrieval_recall(queries_with_relevant, retrieval_fn, k=5):
    total_recall = 0.0
    results = []

    for query, relevant_indices in queries_with_relevant:
        retrieved = retrieval_fn(query, k)
        retrieved_indices = set(idx for idx, _ in retrieved)
        relevant_set = set(relevant_indices)
        hits = len(retrieved_indices & relevant_set)
        recall = hits / len(relevant_set) if relevant_set else 1.0
        total_recall += recall
        results.append({
            "query": query,
            "recall": recall,
            "hits": hits,
            "total_relevant": len(relevant_set)
        })

    avg_recall = total_recall / len(queries_with_relevant) if queries_with_relevant else 0
    return avg_recall, results
```

## Úsalo

Con un cross-encoder real para el reranking:

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")

def rerank_with_cross_encoder(query, candidates, chunks, top_k=5):
    pairs = [(query, chunks[doc_id]) for doc_id, _ in candidates]
    scores = reranker.predict(pairs)
    scored = list(zip([doc_id for doc_id, _ in candidates], scores))
    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:top_k]
```

Con el reranker gestionado de Cohere:

```python
import cohere

co = cohere.Client()

def rerank_with_cohere(query, candidates, chunks, top_k=5):
    docs = [chunks[doc_id] for doc_id, _ in candidates]
    response = co.rerank(
        model="rerank-english-v3.0",
        query=query,
        documents=docs,
        top_n=top_k
    )
    return [(candidates[r.index][0], r.relevance_score) for r in response.results]
```

Para HyDE con un LLM real:

```python
import anthropic

client = anthropic.Anthropic()

def hyde_with_llm(query):
    response = client.messages.create(
        model="claude-sonnet-5",
        max_tokens=256,
        messages=[{
            "role": "user",
            "content": f"Write a short paragraph that would be a good answer to this question. Do not say you don't know. Just write what the answer would look like.\n\nQuestion: {query}"
        }]
    )
    return response.content[0].text
```

Para búsqueda híbrida en producción con Weaviate:

```python
import weaviate

client = weaviate.connect_to_local()

collection = client.collections.get("Documents")
response = collection.query.hybrid(
    query="enterprise refund policy",
    alpha=0.5,
    limit=10
)
```

El parámetro alpha controla el equilibrio: 0.0 = solo palabras clave (BM25), 1.0 = solo vectorial, 0.5 = mismo peso. La mayoría de los sistemas en producción usan un alpha entre 0.3 y 0.7.

## Lánzalo

Esta lección produce:
- `outputs/prompt-advanced-rag-debugger.md` -- un prompt para diagnosticar y corregir problemas de calidad de RAG
- `outputs/skill-advanced-rag.md` -- una skill para construir RAG de nivel de producción con búsqueda híbrida y reranking

## Ejercicios

1. Compara BM25 vs búsqueda vectorial vs búsqueda híbrida sobre los documentos de ejemplo. Para cada una de las 5 consultas de prueba, anota qué enfoque devuelve el chunk más relevante en la posición #1. La búsqueda híbrida debería ganar en al menos 3 de 5.

2. Implementa un filtro por metadatos. Añade un campo "category" a cada documento (security, billing, api, product). Antes de ejecutar la búsqueda vectorial, filtra los chunks dejando solo la categoría relevante. Prueba con "What encryption is used?" y verifica que solo busca chunks de la categoría security.

3. Construye un pipeline de HyDE completo usando la función generate simple de la Lección 06. Compara la calidad de recuperación (relevancia top-3) entre la búsqueda directa con la consulta y la búsqueda con HyDE en las 5 consultas de prueba. HyDE debería mejorar los resultados en las consultas vagas.

4. Implementa la estrategia de chunking padre-hijo sobre los documentos de ejemplo. Usa child_size=30 y parent_size=100. Busca con los chunks hijos pero devuelve los chunks padres en el prompt. Compara las respuestas generadas con las del chunking estándar usando chunk_size=50.

5. Crea un dataset de evaluación: 10 preguntas con chunks de respuesta conocidos. Mide Recall@3, Recall@5 y Recall@10 para (a) solo búsqueda vectorial, (b) solo BM25, (c) búsqueda híbrida, (d) híbrida + reranking. Grafica los resultados e identifica dónde ayuda más el reranking.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| BM25 | "Búsqueda por palabras clave" | Un algoritmo de ranking probabilístico que puntúa los documentos según la frecuencia de término, la frecuencia inversa de documento y la normalización por longitud del documento |
| Búsqueda híbrida | "Lo mejor de ambos mundos" | Ejecutar en paralelo la búsqueda semántica (vectorial) y la búsqueda por palabras clave (BM25), y luego fusionar los resultados con rank fusion |
| Reciprocal Rank Fusion | "Fusionar listas ordenadas" | Combinar varias listas ordenadas sumando 1/(k + rank) por cada documento a lo largo de todas las listas |
| Reranking | "Puntuación en segunda pasada" | Usar un modelo cross-encoder más costoso para repuntuar el conjunto de candidatos obtenido en la recuperación inicial |
| Cross-encoder | "Modelo conjunto consulta-documento" | Un modelo que recibe una consulta y un documento como una única entrada y produce una puntuación de relevancia; más preciso que los bi-encoders, pero demasiado lento para buscar en todo el corpus |
| Bi-encoder | "Modelo de embedding independiente" | Un modelo que calcula los embeddings de consultas y documentos de forma independiente; rápido porque los embeddings están precalculados, pero menos preciso que los cross-encoders |
| HyDE | "Buscar con una respuesta falsa" | Generar una respuesta hipotética a la consulta, calcular su embedding y buscar documentos reales similares a ella |
| Chunking padre-hijo | "Búsqueda pequeña, contexto grande" | Indexar chunks pequeños para una recuperación precisa, pero devolver el chunk padre más grande para aportar contexto suficiente |
| Filtrado por metadatos | "Acotar antes de buscar" | Filtrar los documentos por atributos (fecha, fuente, categoría) antes de ejecutar la búsqueda vectorial, para reducir el espacio de búsqueda |
| Fidelidad | "Si se mantuvo fundamentado" | Si la respuesta generada está respaldada por los documentos recuperados, en lugar de ser alucinada a partir de los datos de entrenamiento del modelo |

## Lecturas adicionales

- Robertson & Zaragoza, "The Probabilistic Relevance Framework: BM25 and Beyond" (2009) -- la referencia definitiva sobre BM25, que explica los fundamentos probabilísticos detrás de la fórmula
- Cormack et al., "Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods" (2009) -- el paper original de RRF, que muestra que supera métodos de fusión más complejos
- Gao et al., "Precise Zero-Shot Dense Retrieval without Relevance Labels" (2022) -- el paper de HyDE, que demuestra que los embeddings de documentos hipotéticos mejoran la recuperación sin ningún dato de entrenamiento
- Nogueira & Cho, "Passage Re-ranking with BERT" (2019) -- mostró que el reranking con cross-encoder sobre BM25 mejora significativamente la calidad de la recuperación
- [Khattab et al., "DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines" (2023)](https://arxiv.org/abs/2310.03714) -- trata la construcción de prompts y la selección de pesos como un problema de optimización sobre pipelines de recuperación; lee esto para "programar LLMs" en lugar de "escribir prompts a LLMs".
- [Edge et al., "From Local to Global: A Graph RAG Approach to Query-Focused Summarization" (Microsoft Research 2024)](https://arxiv.org/abs/2404.16130) -- paper de GraphRAG: extracción de entidades y relaciones + detección de comunidades Leiden para resumen enfocado en consultas; la distinción entre recuperación global y local.
- [Asai et al., "Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection" (ICLR 2024)](https://arxiv.org/abs/2310.11511) -- RAG autoevaluativo con reflection tokens; la frontera agéntica más allá del patrón estático retrieve-then-generate.
- [Blog de LangChain sobre construcción de consultas](https://blog.langchain.dev/query-construction/) -- cómo traducir consultas en lenguaje natural a consultas estructuradas de base de datos (Text-to-SQL, Cypher) como paso previo a la recuperación.