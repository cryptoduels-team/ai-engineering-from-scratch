# Embeddings y representaciones vectoriales

> El texto es discreto. Las matemáticas son continuas. Cada vez que le pides a un LLM que encuentre documentos «similares», compare significados o busque más allá de las palabras clave, estás apoyándote en un puente entre esos dos mundos. Ese puente es un embedding. Si no entiendes los embeddings, no entiendes la IA moderna. Simplemente la usas.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 11, Lección 01 (Ingeniería de prompts)
**Tiempo:** ~75 minutos
**Relacionado:** Fase 5 · 22 (Análisis profundo de modelos de embedding) cubre denso vs disperso vs multivector, truncamiento Matryoshka y selección de modelos por eje. Esta lección se centra en el pipeline de producción (bases de datos vectoriales, HNSW, matemáticas de similitud). Lee la Fase 5 · 22 antes de elegir un modelo.

## Objetivos de aprendizaje

- Generar embeddings de texto usando proveedores de API y modelos de código abierto, y calcular la similitud coseno entre ellos
- Explicar por qué los embeddings resuelven el problema de desajuste de vocabulario que la búsqueda por palabras clave no puede manejar
- Construir un índice de búsqueda semántica que recupere documentos por significado en lugar de por coincidencia exacta de palabras clave
- Evaluar la calidad de los embeddings usando benchmarks de recuperación (precision@k, recall) y elegir el modelo de embedding adecuado para tu tarea

## El problema

Tienes 10.000 tickets de soporte. Un cliente escribe «mi pago no se procesó». Necesitas encontrar tickets anteriores similares. La búsqueda por palabras clave encuentra tickets que contienen «pago» y «no se procesó». No encuentra «la transacción falló», «el cargo fue rechazado» ni «error de facturación». Estos tickets describen exactamente el mismo problema con palabras completamente diferentes.

Este es el problema de desajuste de vocabulario. El lenguaje humano tiene docenas de maneras de decir lo mismo. La búsqueda por palabras clave trata cada palabra como un símbolo independiente sin significado. No puede saber que «rechazado» y «no se procesó» se refieren al mismo concepto.

Necesitas una representación del texto donde el significado, y no la ortografía, determine la similitud. Necesitas una forma de colocar «mi pago no se procesó» y «la transacción fue rechazada» cerca una de otra en algún espacio matemático, mientras alejas «mi pago llegó a tiempo», a pesar de compartir la palabra «pago».

Esa representación es un embedding.

## El concepto

### ¿Qué es un embedding?

Un embedding es un vector denso de números de punto flotante que representa el significado de un texto. La palabra «denso» importa -- cada dimensión transporta información, a diferencia de las representaciones dispersas (bag-of-words, TF-IDF) en las que la mayoría de las dimensiones son cero.

«El gato se sentó en la alfombra» se convierte en algo como `[0.023, -0.041, 0.087, ..., 0.012]` -- una lista de 768 a 3072 números según el modelo. Estos números codifican significado. Nunca los inspeccionas directamente. Los comparas.

### El avance de Word2Vec

En 2013, Tomas Mikolov y sus colegas en Google publicaron Word2Vec. La idea central: entrenar una red neuronal para predecir una palabra a partir de sus vecinas (o las vecinas a partir de una palabra), y los pesos de la capa oculta se convierten en representaciones vectoriales con significado.

El famoso resultado:

```
king - man + woman = queen
```

La aritmética vectorial sobre embeddings de palabras captura relaciones semánticas. La dirección de «hombre» a «mujer» es aproximadamente la misma que la dirección de «rey» a «reina». Este fue el momento en que el campo se dio cuenta de que la geometría podía codificar significado.

Word2Vec producía vectores de 300 dimensiones. Cada palabra recibía un único vector independientemente del contexto. «Bank» en «river bank» y en «bank account» tenía el mismo embedding. Esta limitación impulsó la siguiente década de investigación.

### De palabras a oraciones

Los embeddings de palabras representan tokens individuales. Los sistemas de producción necesitan embeber oraciones, párrafos o documentos completos. Surgieron cuatro enfoques:

**Promediado**: tomar la media de todos los vectores de palabras de la oración. Barato, con pérdida, sorprendentemente decente para texto corto. Pierde por completo el orden de las palabras -- «el perro muerde al hombre» y «el hombre muerde al perro» reciben embeddings idénticos.

**Token CLS**: los modelos transformer (BERT, 2018) generan un embedding del token especial [CLS] que representa toda la entrada. Mejor que el promediado, pero el token [CLS] fue entrenado para la predicción de la oración siguiente, no para similitud.

**Aprendizaje contrastivo**: entrenar explícitamente al modelo para acercar los pares similares y alejar los pares disimilares. Sentence-BERT (Reimers & Gurevych, 2019) usó este enfoque y se convirtió en la base de los modelos de embedding modernos. Ante «¿Cómo restablezco mi contraseña?» y «Necesito cambiar mi contraseña», el modelo aprende que deben tener vectores casi idénticos.

**Embeddings ajustados por instrucciones**: el enfoque más reciente. Modelos como E5 y GTE aceptan un prefijo de tarea («search_query:», «search_document:») que le indica al modelo qué tipo de embedding producir. Esto permite que un único modelo sirva a varias tareas.

```mermaid
graph LR
    subgraph "2013: Word2Vec"
        W1["rey"] --> V1["[0.2, -0.1, ...]"]
        W2["reina"] --> V2["[0.3, -0.2, ...]"]
    end

    subgraph "2019: Sentence-BERT"
        S1["¿Cómo restablezco mi contraseña?"] --> E1["[0.04, 0.12, ...]"]
        S2["Necesito cambiar mi contraseña"] --> E2["[0.05, 0.11, ...]"]
    end

    subgraph "2024: Ajustados por instrucciones"
        I1["search_query: restablecimiento de contraseña"] --> T1["[0.08, 0.09, ...]"]
        I2["search_document: Para restablecer tu contraseña, haz clic..."] --> T2["[0.07, 0.10, ...]"]
    end
```

### Modelos de embedding modernos

El mercado se ha asentado en un puñado de opciones listas para producción (puntuaciones de MTEB a principios de 2026, MTEB v2):

| Modelo | Proveedor | Dimensiones | MTEB | Contexto | Costo / 1M tokens |
|-------|----------|-----------|------|---------|------------------|
| Gemini Embedding 2 | Google | 3072 (Matryoshka) | 67.7 (recuperación) | 8192 | $0.15 |
| embed-v4 | Cohere | 1024 (Matryoshka) | 65.2 | 128K | $0.12 |
| voyage-4 | Voyage AI | 1024/2048 (Matryoshka) | 66.8 | 32K | $0.12 |
| text-embedding-3-large | OpenAI | 3072 (Matryoshka) | 64.6 | 8192 | $0.13 |
| text-embedding-3-small | OpenAI | 1536 (Matryoshka) | 62.3 | 8192 | $0.02 |
| BGE-M3 | BAAI | 1024 (dense+sparse+ColBERT) | 63.0 multilingüe | 8192 | Pesos abiertos |
| Qwen3-Embedding | Alibaba | 4096 (Matryoshka) | 66.9 | 32K | Pesos abiertos |
| Nomic-embed-v2 | Nomic | 768 (Matryoshka) | 63.1 | 8192 | Pesos abiertos |

MTEB (Massive Text Embedding Benchmark) v2 cubre más de 100 tareas en recuperación, clasificación, clustering, reranking y resumen. A mayor puntuación, mejor. Para 2026, los modelos de pesos abiertos (Qwen3-Embedding, BGE-M3) igualan o superan a los modelos alojados cerrados en la mayoría de los ejes. Gemini Embedding 2 lidera la recuperación pura; Voyage/Cohere lideran dominios específicos (finanzas, derecho, código). Siempre evalúa con tus propias consultas antes de tomar una decisión.

### Métricas de similitud

Dados dos vectores de embedding, hay tres formas de medir qué tan similares son:

**Similitud coseno**: el coseno del ángulo entre dos vectores. Va de -1 (opuesto) a 1 (dirección idéntica). Ignora la magnitud -- una oración de 10 palabras y un documento de 500 palabras pueden puntuar 1.0 si apuntan en la misma dirección. Es el valor por defecto para el 90% de los casos de uso.

```math
\mathop{\mathrm{cosine\_sim}}(a, b) = \frac{\mathop{\mathrm{dot}}(a, b)}{\lVert a \rVert \cdot \lVert b \rVert}
```

**Producto punto**: el producto interno bruto de dos vectores. Idéntico a la similitud coseno cuando los vectores están normalizados (longitud unitaria). Más rápido de calcular. Los embeddings de OpenAI están normalizados, así que producto punto y coseno dan el mismo ranking.

```math
\mathop{\mathrm{dot}}(a, b) = \sum_i a_i b_i
```

**Distancia euclidiana (L2)**: distancia en línea recta en el espacio vectorial. Menor = más similar. Sensible a las diferencias de magnitud. Úsala cuando la posición absoluta en el espacio importa, no solo la dirección.

```math
\mathop{\mathrm{L2}}(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
```

Cuándo usar cada una:

| Métrica | Usar cuando | Evitar cuando |
|--------|----------|------------|
| Similitud coseno | Comparar textos de distintas longitudes; la mayoría de las tareas de recuperación | La magnitud aporta información |
| Producto punto | Los embeddings ya están normalizados; velocidad máxima | Los vectores tienen magnitudes variables |
| Distancia euclidiana | Clustering; problemas espaciales de vecinos más cercanos | Comparar documentos de longitudes muy distintas |

### Bases de datos vectoriales y HNSW

Una búsqueda de similitud por fuerza bruta compara la consulta contra cada vector almacenado. Con 1 millón de vectores de 1536 dimensiones, son 1500 millones de operaciones de multiplicación-suma por consulta. Demasiado lento.

Las bases de datos vectoriales resuelven esto con algoritmos de Vecino Más Cercano Aproximado (ANN). El algoritmo dominante es HNSW (Hierarchical Navigable Small World):

1. Construye un grafo multicapa de vectores
2. Las capas superiores son dispersas -- conexiones de largo alcance entre clusters distantes
3. Las capas inferiores son densas -- conexiones de grano fino entre vectores cercanos
4. La búsqueda empieza en la capa superior y desciende de manera codiciosa para refinar
5. Devuelve resultados aproximados de top-k en tiempo $O(\log n)$ en lugar de $O(n)$

HNSW intercambia una pequeña pérdida de precisión (típicamente 95-99% de recall) por ganancias masivas de velocidad. Con 10 millones de vectores, la fuerza bruta tarda segundos. HNSW tarda milisegundos.

```mermaid
graph TD
    subgraph "Capas HNSW"
        L2["Capa 2 (dispersa)"] -->|"saltos largos"| L1["Capa 1 (media)"]
        L1 -->|"saltos más cortos"| L0["Capa 0 (densa, todos los vectores)"]
    end

    Q["Vector de consulta"] -->|"entrar por arriba"| L2
    L0 -->|"vecinos más cercanos"| R["Resultados Top-k"]
```

Opciones de producción:

| Base de datos | Tipo | Mejor para | Escala máxima |
|----------|------|----------|-----------|
| Pinecone | SaaS gestionado | Producción sin operaciones | Miles de millones |
| Weaviate | Código abierto | Autoalojado, búsqueda híbrida | 100M+ |
| Qdrant | Código abierto | Alto rendimiento, filtrado | 100M+ |
| ChromaDB | Embebido | Prototipado, desarrollo local | 1M |
| pgvector | Extensión de Postgres | Si ya usas Postgres | 10M |
| FAISS | Biblioteca | En el mismo proceso, investigación | 1B+ |

### Estrategias de chunking

Los documentos son demasiado largos para embeberlos como vectores únicos. Un PDF de 50 páginas cubre decenas de temas -- su embedding se convierte en un promedio de todo, sin parecerse a nada en particular. Divides los documentos en chunks y embebes cada uno.

**Chunking de tamaño fijo**: dividir cada N tokens con un solapamiento de M tokens. Simple y predecible. Funciona bien cuando los documentos no tienen una estructura clara. Un chunk de 512 tokens con un solapamiento de 50 tokens: el chunk 1 son los tokens 0-511, el chunk 2 son los tokens 462-973.

**Chunking por oraciones**: dividir en los límites de las oraciones, agrupando oraciones hasta llegar al límite de tokens. Cada chunk contiene al menos una oración completa. Mejor que el de tamaño fijo porque nunca cortas un pensamiento a la mitad.

**Chunking recursivo**: intentar dividir primero en el límite más grande (encabezados de sección). Si sigue demasiado grande, probar con los límites de párrafo. Luego, límites de oración. Después, límites de caracteres. Este es el `RecursiveCharacterTextSplitter` de LangChain y funciona bien con corpora de formatos mixtos.

**Chunking semántico**: embeber cada oración y luego agrupar oraciones consecutivas cuyos embeddings sean similares. Cuando la similitud de los embeddings cae por debajo de un umbral, se inicia un nuevo chunk. Costoso (requiere embeber cada oración de manera individual) pero produce los chunks más coherentes.

| Estrategia | Complejidad | Calidad | Mejor para |
|----------|-----------|---------|----------|
| Tamaño fijo | Baja | Decente | Texto no estructurado, logs |
| Por oraciones | Baja | Buena | Artículos, correos |
| Recursivo | Media | Buena | Markdown, HTML, documentos mixtos |
| Semántico | Alta | La mejor | Calidad de recuperación crítica |

El punto ideal para la mayoría de los sistemas: chunks de 256-512 tokens con un solapamiento de 50 tokens.

### Bi-Encoders vs Cross-Encoders

Un bi-encoder embebe la consulta y los documentos de forma independiente y luego compara los vectores. Rápido -- embebes la consulta una vez y la comparas contra embeddings de documentos precalculados. Es lo que usas para la recuperación.

Un cross-encoder toma la consulta y un documento como una única entrada y produce una puntuación de relevancia. Lento -- procesa cada par consulta-documento a través del modelo completo. Pero mucho más preciso, porque puede atender de manera conjunta entre los tokens de la consulta y del documento simultáneamente.

El patrón de producción: el bi-encoder recupera los 100 mejores candidatos y el cross-encoder los reordena a un top-10. Este es el pipeline retrieve-then-rerank.

```mermaid
graph LR
    Q["Consulta"] --> BE["Codificador dual: embedding de la consulta"]
    BE --> VS["Búsqueda vectorial: top 100"]
    VS --> CE["Codificador cruzado: reordenación"]
    CE --> R["Top 10 resultados"]
```

Modelos de reranking: Cohere Rerank 3.5 ($2 por cada 1000 consultas), BGE-reranker-v2 (gratis, código abierto), Jina Reranker v2 (gratis, código abierto).

### Embeddings Matryoshka

Los embeddings tradicionales son todo-o-nada. Un vector de 1536 dimensiones usa 1536 floats. No puedes truncar a 256 dimensiones sin reentrenar.

Matryoshka Representation Learning (Kusupati et al., 2022) corrige esto. El modelo se entrena para que las primeras N dimensiones capturen la información más importante, como una matrioska. Truncar un embedding Matryoshka de 1536 dimensiones a 256 pierde algo de precisión pero sigue siendo funcional.

Los modelos text-embedding-3-small y text-embedding-3-large de OpenAI admiten el truncamiento Matryoshka mediante el parámetro `dimensions`. Solicitar 256 dimensiones en lugar de 1536 reduce el almacenamiento 6 veces, con una pérdida de precisión de aproximadamente 3-5% en los benchmarks de MTEB.

### Cuantización binaria

Un embedding de 1536 dimensiones almacenado como float32 usa 6144 bytes. Multiplicado por 10 millones de documentos: 61 GB solo en vectores.

La cuantización binaria convierte cada float en un solo bit: los valores positivos se convierten en 1 y los negativos en 0. El almacenamiento baja de 6144 bytes a 192 bytes -- una reducción de 32 veces. La similitud se calcula usando la distancia de Hamming (contar los bits que difieren), lo que las CPUs pueden hacer en una sola instrucción.

La pérdida de precisión ronda el 5-10% en el recall de recuperación. El patrón común: cuantización binaria para la búsqueda de la primera pasada sobre millones de vectores, y luego recalcular las puntuaciones del top-1000 con vectores de precisión completa. Esto te da el 95% o más de la precisión de los vectores de precisión completa usando 32 veces menos memoria.

```figure
cosine-similarity
```

## Constrúyelo

Construimos un motor de búsqueda semántica desde cero. Sin base de datos vectorial. Sin API externa de embeddings. Python puro con numpy para las matemáticas.

### Paso 1: Chunking de texto

```python
def chunk_text(text, chunk_size=200, overlap=50):
    words = text.split()
    chunks = []
    start = 0
    while start < len(words):
        end = start + chunk_size
        chunk = " ".join(words[start:end])
        chunks.append(chunk)
        start += chunk_size - overlap
    return chunks


def chunk_by_sentences(text, max_chunk_tokens=200):
    sentences = text.replace("\n", " ").split(".")
    sentences = [s.strip() + "." for s in sentences if s.strip()]
    chunks = []
    current_chunk = []
    current_length = 0
    for sentence in sentences:
        sentence_length = len(sentence.split())
        if current_length + sentence_length > max_chunk_tokens and current_chunk:
            chunks.append(" ".join(current_chunk))
            current_chunk = []
            current_length = 0
        current_chunk.append(sentence)
        current_length += sentence_length
    if current_chunk:
        chunks.append(" ".join(current_chunk))
    return chunks
```

### Paso 2: Construir embeddings desde cero

Implementamos un embedding denso sencillo usando TF-IDF con normalización L2. No es un embedding neuronal, pero cumple el mismo contrato: entra texto, sale un vector de tamaño fijo, textos similares producen vectores similares.

```python
import math
import numpy as np
from collections import Counter

class SimpleEmbedder:
    def __init__(self):
        self.vocab = []
        self.idf = []
        self.word_to_idx = {}

    def fit(self, documents):
        vocab_set = set()
        for doc in documents:
            vocab_set.update(doc.lower().split())
        self.vocab = sorted(vocab_set)
        self.word_to_idx = {w: i for i, w in enumerate(self.vocab)}
        n = len(documents)
        self.idf = np.zeros(len(self.vocab))
        for i, word in enumerate(self.vocab):
            doc_count = sum(1 for doc in documents if word in doc.lower().split())
            self.idf[i] = math.log((n + 1) / (doc_count + 1)) + 1

    def embed(self, text):
        words = text.lower().split()
        count = Counter(words)
        total = len(words) if words else 1
        vec = np.zeros(len(self.vocab))
        for word, freq in count.items():
            if word in self.word_to_idx:
                tf = freq / total
                vec[self.word_to_idx[word]] = tf * self.idf[self.word_to_idx[word]]
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec
```

### Paso 3: Funciones de similitud

```python
def cosine_similarity(a, b):
    dot = np.dot(a, b)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(dot / (norm_a * norm_b))


def dot_product(a, b):
    return float(np.dot(a, b))


def euclidean_distance(a, b):
    return float(np.linalg.norm(a - b))
```

### Paso 4: Índice vectorial con búsqueda por fuerza bruta

```python
class VectorIndex:
    def __init__(self):
        self.vectors = []
        self.texts = []
        self.metadata = []

    def add(self, vector, text, meta=None):
        self.vectors.append(vector)
        self.texts.append(text)
        self.metadata.append(meta or {})

    def search(self, query_vector, top_k=5, metric="cosine"):
        scores = []
        for i, vec in enumerate(self.vectors):
            if metric == "cosine":
                score = cosine_similarity(query_vector, vec)
            elif metric == "dot":
                score = dot_product(query_vector, vec)
            elif metric == "euclidean":
                score = -euclidean_distance(query_vector, vec)
            else:
                raise ValueError(f"Unknown metric: {metric}")
            scores.append((i, score))
        scores.sort(key=lambda x: x[1], reverse=True)
        results = []
        for idx, score in scores[:top_k]:
            results.append({
                "text": self.texts[idx],
                "score": score,
                "metadata": self.metadata[idx],
                "index": idx
            })
        return results

    def size(self):
        return len(self.vectors)
```

### Paso 5: El motor de búsqueda semántica

```python
class SemanticSearchEngine:
    def __init__(self, chunk_size=200, overlap=50):
        self.embedder = SimpleEmbedder()
        self.index = VectorIndex()
        self.chunk_size = chunk_size
        self.overlap = overlap

    def index_documents(self, documents, source_names=None):
        all_chunks = []
        all_sources = []
        for i, doc in enumerate(documents):
            chunks = chunk_text(doc, self.chunk_size, self.overlap)
            all_chunks.extend(chunks)
            name = source_names[i] if source_names else f"doc_{i}"
            all_sources.extend([name] * len(chunks))
        self.embedder.fit(all_chunks)
        for chunk, source in zip(all_chunks, all_sources):
            vec = self.embedder.embed(chunk)
            self.index.add(vec, chunk, {"source": source})
        return len(all_chunks)

    def search(self, query, top_k=5, metric="cosine"):
        query_vec = self.embedder.embed(query)
        return self.index.search(query_vec, top_k, metric)

    def search_with_scores(self, query, top_k=5):
        results = self.search(query, top_k)
        return [
            {
                "text": r["text"][:200],
                "source": r["metadata"].get("source", "unknown"),
                "score": round(r["score"], 4)
            }
            for r in results
        ]
```

### Paso 6: Comparación de métricas de similitud

```python
def compare_metrics(engine, query, top_k=3):
    results = {}
    for metric in ["cosine", "dot", "euclidean"]:
        hits = engine.search(query, top_k=top_k, metric=metric)
        results[metric] = [
            {"score": round(h["score"], 4), "preview": h["text"][:80]}
            for h in hits
        ]
    return results
```

## Úsalo

Con una API de embeddings de producción, la arquitectura se mantiene idéntica. Solo cambia el embedder:

```python
from openai import OpenAI

client = OpenAI()

def openai_embed(texts, model="text-embedding-3-small", dimensions=None):
    kwargs = {"model": model, "input": texts}
    if dimensions:
        kwargs["dimensions"] = dimensions
    response = client.embeddings.create(**kwargs)
    return [item.embedding for item in response.data]
```

Truncamiento Matryoshka con OpenAI -- el mismo modelo, menos dimensiones, menos almacenamiento:

```python
full = openai_embed(["semantic search query"], dimensions=1536)
compact = openai_embed(["semantic search query"], dimensions=256)
```

El vector de 256 dimensiones usa 6 veces menos almacenamiento. Para 10 millones de documentos, son 10 GB frente a 61 GB. La pérdida de precisión es de aproximadamente 3-5% en benchmarks estándar.

Para reranking con Cohere:

```python
import cohere

co = cohere.ClientV2()

results = co.rerank(
    model="rerank-v3.5",
    query="What is the refund policy?",
    documents=["Full refund within 30 days...", "No refunds after 90 days..."],
    top_n=3
)
```

Para embeddings locales sin dependencia de una API:

```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")
embeddings = model.encode(["semantic search query", "another document"])
```

La clase VectorIndex de nuestra construcción funciona con cualquiera de estos. Cambia la función de embedding y conserva la lógica de búsqueda.

## Lánzalo

Esta lección produce:
- `outputs/prompt-embedding-advisor.md` -- un prompt para elegir modelos y estrategias de embedding para casos de uso específicos
- `outputs/skill-embedding-patterns.md` -- una skill que enseña a los agentes cómo usar embeddings de forma efectiva en producción

## Ejercicios

1. **Comparación de métricas**: ejecuta las mismas 5 consultas contra los documentos de ejemplo usando similitud coseno, producto punto y distancia euclidiana. Registra los resultados del top-3 para cada una. ¿Para qué consultas discrepan las métricas? ¿Por qué?

2. **Experimento con tamaño de chunk**: indexa los documentos de ejemplo con tamaños de chunk de 50, 100, 200 y 500 palabras. Para cada uno, ejecuta 5 consultas y registra la puntuación de similitud del top-1. Grafica la relación entre el tamaño de chunk y la calidad de recuperación. Encuentra el punto donde los chunks más grandes empiezan a perjudicar.

3. **Simulación Matryoshka**: construye un SimpleEmbedder que produzca vectores de 500 dimensiones. Trunca a 50, 100, 200 y 500 dimensiones. Mide cómo se degrada el recall de recuperación en cada truncamiento. Esto simula el comportamiento Matryoshka sin necesidad del truco de entrenamiento real.

4. **Cuantización binaria**: toma los embeddings del motor de búsqueda, conviértelos a binario (1 si es positivo, 0 si es negativo) e implementa la búsqueda por distancia de Hamming. Compara los resultados del top-10 contra la similitud coseno de precisión completa. Mide el porcentaje de solapamiento.

5. **Chunking por oraciones**: reemplaza el chunking de tamaño fijo con `chunk_by_sentences`. Ejecuta las mismas consultas y compara las puntuaciones de recuperación. ¿Respetar los límites de oración mejora los resultados?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Embedding | «Del texto a los números» | Un vector denso donde la proximidad geométrica codifica la similitud semántica |
| Word2Vec | «El embedding original» | Modelo de 2013 que aprendió vectores de palabras prediciendo las palabras de contexto; demostró que la aritmética vectorial codifica significado |
| Similitud coseno | «Qué tan similares son dos vectores» | Coseno del ángulo entre los vectores; 1 = dirección idéntica, 0 = ortogonales, -1 = opuestos |
| HNSW | «Búsqueda vectorial rápida» | Grafo Hierarchical Navigable Small World -- estructura multicapa que permite la $O(\log n)$ búsqueda aproximada del vecino más cercano |
| Bi-encoder | «Embebe por separado, compara rápido» | Codifica la consulta y el documento de forma independiente en vectores; permite el precálculo y una recuperación rápida |
| Cross-encoder | «Reranker lento pero preciso» | Procesa el par consulta-documento de forma conjunta a través del modelo completo; mayor precisión, sin precálculo |
| Embeddings Matryoshka | «Vectores truncables» | Embeddings entrenados para que las primeras N dimensiones capturen la información más importante, lo que habilita el almacenamiento de tamaño variable |
| Cuantización binaria | «Embeddings de 1 bit» | Convertir vectores float a binario (solo el bit de signo) para una reducción de 32 veces en almacenamiento, con búsqueda por distancia de Hamming |
| Chunking | «Dividir documentos para embeber» | Partir los documentos en segmentos de 256-512 tokens para que cada uno se pueda embeber y recuperar de forma independiente |
| Base de datos vectorial | «Motor de búsqueda para embeddings» | Almacén de datos optimizado para guardar vectores y realizar búsquedas aproximadas del vecino más cercano a escala |
| Aprendizaje contrastivo | «Entrenar por comparación» | Enfoque de entrenamiento que acerca los embeddings de los pares similares y aleja los de los pares disimilares |
| MTEB | «El benchmark de embeddings» | Massive Text Embedding Benchmark -- 56 conjuntos de datos en 8 tareas; el estándar para comparar modelos de embedding |

## Lecturas adicionales

- Mikolov et al., «Efficient Estimation of Word Representations in Vector Space» (2013) -- el artículo de Word2Vec que inició la revolución de los embeddings con la analogía rey-reina
- Reimers & Gurevych, «Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks» (2019) -- cómo entrenar bi-encoders para similitud a nivel de oración, la base de los modelos de embedding modernos
- Kusupati et al., «Matryoshka Representation Learning» (2022) -- la técnica detrás de los embeddings de dimensión variable que OpenAI adoptó para text-embedding-3
- Malkov & Yashunin, «Efficient and Robust Approximate Nearest Neighbor using Hierarchical Navigable Small World Graphs» (2018) -- el artículo de HNSW, el algoritmo detrás de la mayoría de las búsquedas vectoriales de producción
- Guía de embeddings de OpenAI (platform.openai.com/docs/guides/embeddings) -- referencia práctica para los modelos text-embedding-3, incluida la reducción de dimensiones Matryoshka
- MTEB Leaderboard (huggingface.co/spaces/mteb/leaderboard) -- benchmark en vivo que compara todos los modelos de embedding entre tareas y lenguajes
- [Muennighoff et al., «MTEB: Massive Text Embedding Benchmark» (EACL 2023)](https://arxiv.org/abs/2210.07316) -- el benchmark que define las 8 categorías de tareas (classification, clustering, pair classification, reranking, retrieval, STS, summarization, bitext mining) que reporta el leaderboard; léelo antes de confiar en cualquier puntuación MTEB aislada.
- [Documentación de Sentence Transformers](https://www.sbert.net/) -- referencia canónica sobre bi-encoder vs cross-encoder, estrategias de pooling y el pipeline RAG de ingest-split-embed-store que esta lección implementa.