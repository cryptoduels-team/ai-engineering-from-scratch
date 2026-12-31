# Generación aumentada por recuperación (RAG)

> Tu LLM lo sabe todo hasta la fecha de corte de su entrenamiento. No sabe nada sobre los documentos de tu empresa, tu base de código ni las notas de la reunión de la semana pasada. RAG resuelve esto recuperando documentos relevantes e insertándolos en el prompt. Es el patrón más desplegado en IA de producción. Si vas a construir una sola cosa de este curso, construye un pipeline RAG.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 10 (LLMs desde cero), Lecciones 01-05 de la Fase 11
**Tiempo:** ~90 minutos
**Related:** Fase 5 · 23 (Estrategias de chunking para RAG) para los seis algoritmos de chunking y cuándo gana cada uno. Fase 5 · 22 (Análisis en profundidad de modelos de embeddings) para elegir el modelo de embeddings. Fase 11 · 07 (RAG avanzado) para búsqueda híbrida, reranking y transformación de consultas.

## Objetivos de aprendizaje

- Construir un pipeline RAG completo: carga de documentos, chunking, embeddings, almacenamiento vectorial, recuperación y generación
- Implementar búsqueda semántica usando una base de datos vectorial (ChromaDB, FAISS o Pinecone) con una indexación adecuada
- Explicar por qué se prefiere RAG al ajuste fino para aplicaciones basadas en conocimiento (costo, frescura, atribución)
- Evaluar la calidad de RAG usando métricas de recuperación (precisión, recall) y métricas de generación (fidelidad, relevancia)

## El problema

Construyes un chatbot para tu empresa. Un cliente pregunta: «¿Cuál es la política de reembolsos para los planes enterprise?» El LLM responde con una respuesta genérica sobre las políticas de reembolso típicas de las empresas SaaS. La política real, enterrada en una wiki interna de 200 páginas, dice que los clientes enterprise tienen un plazo de 60 días con reembolsos prorrateados. El LLM nunca ha visto ese documento. No puede saber lo que no vio durante su entrenamiento.

El ajuste fino es una solución. Toma el LLM, entrénalo con tus documentos internos y despliega el modelo actualizado. Esto funciona, pero tiene problemas graves. El ajuste fino cuesta miles de dólares en cómputo. El modelo queda obsoleto en cuanto cambia un documento. No tienes forma de saber de qué fuente tomó la información el modelo. Y si la empresa adquiere otra línea de productos el mes que viene, tienes que hacer un ajuste fino de nuevo.

RAG es la otra solución. Deja el modelo intacto. Cuando llega una pregunta, busca los pasajes relevantes en tu almacén de documentos, pégalos en el prompt antes de la pregunta y deja que el modelo responda usando esos pasajes como contexto. El almacén de documentos puede actualizarse en minutos. Puedes ver exactamente qué documentos se recuperaron. El modelo en sí nunca cambia. Por eso RAG es el patrón dominante en producción: es más barato, más fresco, más auditable y funciona con cualquier LLM.

## El concepto

### El patrón RAG

Todo el patrón cabe en cuatro pasos:

```mermaid
graph LR
    Q["Consulta del usuario"] --> R["Recuperar"]
    R --> A["Aumentar el prompt"]
    A --> G["Generar"]
    G --> Ans["Respuesta"]

    subgraph "Recuperar"
        R --> Embed["Calcular el embedding de la consulta"]
        Embed --> Search["Buscar en el almacén vectorial"]
        Search --> TopK["Devolver los k mejores fragmentos"]
    end

    subgraph "Aumentar"
        TopK --> Format["Dar formato a los fragmentos en el prompt"]
        Format --> Combine["Combinar con la pregunta del usuario"]
    end

    subgraph "Generar"
        Combine --> LLM["El LLM genera la respuesta"]
        LLM --> Cite["Respuesta fundamentada en los documentos recuperados"]
    end
```

Consultar -> Recuperar -> Aumentar el prompt -> Generar. Todo sistema RAG sigue este patrón. Las diferencias entre los sistemas RAG de producción están en los detalles de cada paso: cómo haces el chunking, cómo calculas los embeddings, cómo buscas y cómo construyes el prompt.

### Por qué RAG le gana al ajuste fino

| Aspecto | Ajuste fino | RAG |
|---------|------------|-----|
| Costo | $1,000-$100,000+ por ejecución de entrenamiento | $0.01-$0.10 por consulta (embedding + LLM) |
| Frescura | Obsoleto hasta reentrenar | Actualizado en minutos al reindexar los documentos |
| Auditabilidad | No se puede rastrear la respuesta hasta su fuente | Puede mostrar los pasajes recuperados exactos |
| Alucinación | Sigue alucinando libremente | Fundamentado en los documentos recuperados |
| Privacidad de los datos | Los datos de entrenamiento quedan incrustados en los pesos | Los documentos permanecen en tu almacén vectorial |

El ajuste fino cambia los pesos del modelo de forma permanente. RAG cambia el contexto del modelo de forma temporal. Para la mayoría de las aplicaciones, el contexto temporal es lo que quieres.

El único caso en el que gana el ajuste fino: cuando necesitas que el modelo adopte un estilo, un tono o un patrón de razonamiento específico que no se puede conseguir solo con prompting. Para la recuperación de conocimiento factual, RAG gana siempre.

### Modelos de embeddings

Un modelo de embeddings convierte texto en un vector denso. Textos similares producen vectores cercanos entre sí en ese espacio de alta dimensión. «¿Cómo restablezco mi contraseña?» y «Necesito cambiar mi contraseña» producen vectores casi idénticos a pesar de compartir pocas palabras. «El gato se sentó sobre la alfombra» produce un vector muy diferente.

Modelos de embeddings comunes (oferta de 2026 — ver la Fase 5 · 22 para el análisis completo):

| Modelo | Dimensiones | Proveedor | Notas |
|-------|-----------|----------|-------|
| text-embedding-3-small | 1536 (Matryoshka) | OpenAI | Mejor relación precio/rendimiento para la mayoría de los casos |
| text-embedding-3-large | 3072 (Matryoshka) | OpenAI | Mayor precisión, truncable a 256/512/1024 |
| Gemini Embedding 2 | 3072 (Matryoshka) | Google | Líder en recuperación en MTEB; contexto de 8K |
| voyage-4 | 1024/2048 (Matryoshka) | Voyage AI | Variantes de dominio (código, finanzas, derecho) |
| Cohere embed-v4 | 1024 (Matryoshka) | Cohere | Potente multilingüe, contexto de 128K |
| BGE-M3 | 1024 (dense + sparse + ColBERT) | BAAI (pesos abiertos) | Tres vistas desde un solo modelo |
| Qwen3-Embedding | 4096 (Matryoshka) | Alibaba (pesos abiertos) | Mejor puntuación de recuperación entre los de pesos abiertos |
| all-MiniLM-L6-v2 | 384 | Pesos abiertos (Sentence Transformers) | Línea base para prototipado |

En esta lección construimos nuestro propio embedding simple con TF-IDF. No porque TF-IDF sea lo que usan los sistemas de producción, sino porque hace el concepto concreto: entra texto, sale un vector, textos similares producen vectores similares.

### Similitud vectorial

Dados dos vectores, ¿cómo mides la similitud? Tres opciones:

**Similitud coseno**: el coseno del ángulo entre dos vectores. Va de -1 (opuesto) a 1 (idéntico). Ignora la magnitud, solo le importa la dirección. Es la opción por defecto para RAG.

```math
\mathop{\mathrm{cosine\_sim}}(a, b) = \frac{\mathop{\mathrm{dot}}(a, b)}{\lVert a \rVert \cdot \lVert b \rVert}
```

**Producto punto**: el producto interior en bruto. Los vectores más grandes obtienen puntuaciones más altas. Útil cuando la magnitud aporta información (documentos más largos pueden ser más relevantes).

```math
\mathop{\mathrm{dot}}(a, b) = \sum_i a_i b_i
```

**Distancia L2 (euclidiana)**: distancia en línea recta en el espacio vectorial. Menor distancia = más similares. Sensible a las diferencias de magnitud.

```math
\mathop{\mathrm{L2}}(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
```

La similitud coseno es el estándar. Maneja con elegancia documentos de distintas longitudes porque normaliza por la magnitud. Cuando alguien dice «búsqueda vectorial», casi siempre se refiere a la similitud coseno.

### Estrategias de chunking

Los documentos son demasiado largos para convertirlos en un único vector. Un PDF de 50 páginas puede producir un embedding terrible porque contiene decenas de temas. En su lugar, divides los documentos en chunks y calculas un embedding para cada chunk por separado.

**Chunking de tamaño fijo**: dividir cada N tokens. Simple y predecible. Un chunk de 512 tokens con solapamiento de 50 tokens significa que el chunk 1 son los tokens 0-511, el chunk 2 los tokens 462-973, y así sucesivamente. El solapamiento garantiza que no dividas una frase en un límite desafortunado.

**Chunking semántico**: dividir en límites naturales. Párrafos, secciones o encabezados de markdown. Cada chunk es una unidad coherente de significado. Más complejo de implementar, pero produce mejor recuperación.

**Chunking recursivo**: intentar dividir primero en el límite más grande (encabezados de sección). Si una sección sigue siendo demasiado grande, dividir en límites de párrafo. Si un párrafo sigue siendo demasiado grande, dividir en límites de frase. Este es el enfoque del RecursiveCharacterTextSplitter de LangChain y funciona bien en la práctica.

El tamaño del chunk importa más de lo que parece:

- Demasiado pequeño (64-128 tokens): cada chunk carece de contexto. «Esto aumentó un 15% el último trimestre» no significa nada sin saber a qué se refiere «esto».
- Demasiado grande (2048+ tokens): cada chunk cubre múltiples temas, diluyendo la relevancia. Cuando buscas datos de ingresos, obtienes un chunk que es 10% sobre ingresos y 90% sobre plantilla.
- Punto óptimo (256-512 tokens): suficiente contexto para ser autocontenido, y suficientemente enfocado para ser relevante.

La mayoría de los sistemas RAG de producción usan chunks de 256-512 tokens con solapamiento de 50 tokens. Las directrices de RAG de Anthropic recomiendan este rango.

### Bases de datos vectoriales

Una vez que tienes embeddings, necesitas dónde almacenarlos y buscarlos. Opciones:

| Base de datos | Tipo | Ideal para |
|----------|------|----------|
| FAISS | Biblioteca (en proceso) | Prototipado, conjuntos de datos pequeños y medianos |
| Chroma | Base de datos ligera | Desarrollo local, despliegues pequeños |
| Pinecone | Servicio gestionado | Producción sin sobrecarga operativa |
| Weaviate | Base de datos de código abierto | Producción autoalojada |
| pgvector | Extensión de Postgres | Cuando ya usas Postgres |
| Qdrant | Base de datos de código abierto | Autoalojado de alto rendimiento |

En esta lección construimos un almacén vectorial simple en memoria. Guarda los vectores en una lista y hace búsqueda por fuerza bruta de similitud coseno. Equivale a FAISS con un índice plano. Escala hasta unos 100,000 vectores antes de volverse lento. Los sistemas de producción usan algoritmos de vecinos más cercanos aproximados (ANN) como HNSW para buscar millones de vectores en milisegundos.

### El pipeline completo

```mermaid
graph TD
    subgraph "Indexación (offline)"
        D["Documentos"] --> C["Chunking"]
        C --> E["Calcular un embedding por fragmento"]
        E --> S["Almacenar vectores + texto"]
    end

    subgraph "Consultas (online)"
        Q["Consulta del usuario"] --> QE["Calcular el embedding de la consulta"]
        QE --> VS["Búsqueda vectorial (top-k)"]
        VS --> P["Construir el prompt con los fragmentos"]
        P --> LLM["El LLM genera la respuesta"]
    end

    S -.->|"mismo espacio <br/>vectorial"| VS
```

La fase de indexación se ejecuta una vez por documento (o cuando los documentos se actualizan). La fase de consulta se ejecuta en cada solicitud del usuario. En producción, la indexación puede procesar millones de documentos a lo largo de horas. La consulta debe responder en menos de un segundo.

### Números reales

La mayoría de los sistemas RAG de producción usan estos parámetros:

- **k = 5 a 10** chunks recuperados por consulta
- **Tamaño de chunk = 256 a 512 tokens** con solapamiento de 50 tokens
- **Presupuesto de contexto**: 2,500-5,000 tokens de contenido recuperado por consulta
- **Prompt total**: ~8,000-16,000 tokens (prompt de sistema + chunks recuperados + historial de conversación + consulta del usuario)
- **Dimensión del embedding**: 384-3072 según el modelo
- **Rendimiento de indexación**: 100-1,000 documentos por segundo con embeddings vía API
- **Latencia de consulta**: 50-200ms para recuperación, 500-3000ms para generación

```figure
rag-chunking
```

## Constrúyelo

### Paso 1: Chunking de documentos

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
```

### Paso 2: Embeddings TF-IDF

Construimos una función de embedding simple. TF-IDF (Term Frequency-Inverse Document Frequency) no es un embedding neuronal, pero convierte texto en vectores de una forma que captura la importancia de las palabras. Las palabras frecuentes en un documento obtienen un TF más alto. Las palabras raras en el corpus obtienen un IDF más alto. El producto da un vector donde las palabras importantes y distintivas tienen valores altos.

```python
import math
from collections import Counter

def build_vocabulary(documents):
    vocab = set()
    for doc in documents:
        vocab.update(doc.lower().split())
    return sorted(vocab)

def compute_tf(text, vocab):
    words = text.lower().split()
    count = Counter(words)
    total = len(words)
    return [count.get(word, 0) / total for word in vocab]

def compute_idf(documents, vocab):
    n = len(documents)
    idf = []
    for word in vocab:
        doc_count = sum(1 for doc in documents if word in doc.lower().split())
        idf.append(math.log((n + 1) / (doc_count + 1)) + 1)
    return idf

def tfidf_embed(text, vocab, idf):
    tf = compute_tf(text, vocab)
    return [t * i for t, i in zip(tf, idf)]
```

### Paso 3: Búsqueda por similitud coseno

```python
def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)

def search(query_embedding, stored_embeddings, top_k=5):
    scores = []
    for i, emb in enumerate(stored_embeddings):
        sim = cosine_similarity(query_embedding, emb)
        scores.append((i, sim))
    scores.sort(key=lambda x: x[1], reverse=True)
    return scores[:top_k]
```

### Paso 4: Construcción del prompt

Aquí es donde sucede la parte de «aumentada» en RAG. Toma los chunks recuperados, dales formato dentro de un prompt y pide al LLM que responda basándose en el contexto proporcionado.

```python
def build_rag_prompt(query, retrieved_chunks):
    context = "\n\n---\n\n".join(
        f"[Source {i+1}]\n{chunk}"
        for i, chunk in enumerate(retrieved_chunks)
    )
    return f"""Answer the question based ONLY on the following context.
If the context doesn't contain enough information, say "I don't have enough information to answer that."

Context:
{context}

Question: {query}

Answer:"""
```

### Paso 5: El pipeline RAG completo

```python
class RAGPipeline:
    def __init__(self):
        self.chunks = []
        self.embeddings = []
        self.vocab = []
        self.idf = []

    def index(self, documents):
        all_chunks = []
        for doc in documents:
            all_chunks.extend(chunk_text(doc))
        self.chunks = all_chunks
        self.vocab = build_vocabulary(all_chunks)
        self.idf = compute_idf(all_chunks, self.vocab)
        self.embeddings = [
            tfidf_embed(chunk, self.vocab, self.idf)
            for chunk in all_chunks
        ]

    def query(self, question, top_k=5):
        query_emb = tfidf_embed(question, self.vocab, self.idf)
        results = search(query_emb, self.embeddings, top_k)
        retrieved = [(self.chunks[i], score) for i, score in results]
        prompt = build_rag_prompt(
            question, [chunk for chunk, _ in retrieved]
        )
        return prompt, retrieved
```

### Paso 6: Generación (simulada)

En producción, aquí es donde llamas a la API del LLM. Para esta lección simulamos la generación extrayendo la frase más relevante del contexto recuperado.

```python
def simple_generate(prompt, retrieved_chunks):
    query_words = set(prompt.lower().split("question:")[-1].split())
    best_sentence = ""
    best_score = 0
    for chunk in retrieved_chunks:
        for sentence in chunk.split("."):
            sentence = sentence.strip()
            if not sentence:
                continue
            words = set(sentence.lower().split())
            overlap = len(query_words & words)
            if overlap > best_score:
                best_score = overlap
                best_sentence = sentence
    return best_sentence if best_sentence else "I don't have enough information."
```

## Úsalo

Con un modelo de embeddings y un LLM reales, el código apenas cambia:

```python
from openai import OpenAI

client = OpenAI()

def embed(text):
    response = client.embeddings.create(
        model="text-embedding-3-small",
        input=text
    )
    return response.data[0].embedding

def generate(prompt):
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0
    )
    return response.choices[0].message.content
```

O con Anthropic:

```python
import anthropic

client = anthropic.Anthropic()

def generate(prompt):
    response = client.messages.create(
        model="claude-sonnet-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}]
    )
    return response.content[0].text
```

El pipeline es el mismo. Cambia la función de embedding. Cambia la función de generación. La lógica de recuperación, el chunking, la construcción del prompt -- todo idéntico sin importar qué modelos uses.

Para almacenamiento vectorial a escala, reemplaza la búsqueda por fuerza bruta por una base de datos vectorial propiamente dicha:

```python
import chromadb

client = chromadb.Client()
collection = client.create_collection("my_docs")

collection.add(
    documents=chunks,
    ids=[f"chunk_{i}" for i in range(len(chunks))]
)

results = collection.query(
    query_texts=["What is the refund policy?"],
    n_results=5
)
```

Chroma maneja el embedding internamente (usa all-MiniLM-L6-v2 por defecto) y almacena los vectores en una base de datos local. Mismo patrón, distinta fontanería.

## Lánzalo

Esta lección produce:
- `outputs/prompt-rag-architect.md` -- un prompt para diseñar sistemas RAG en casos de uso específicos
- `outputs/skill-rag-pipeline.md` -- una skill que enseña a los agentes cómo construir y depurar pipelines RAG

## Ejercicios

1. Reemplaza los embeddings TF-IDF por un enfoque simple de bolsa de palabras (binario: 1 si la palabra está presente, 0 si no). Compara la calidad de recuperación en los documentos de ejemplo. TF-IDF debería rendir mejor porque da un peso mayor a las palabras raras.

2. Experimenta con tamaños de chunk: prueba 50, 100, 200 y 500 palabras en el mismo conjunto de documentos. Para cada tamaño, ejecuta las mismas 5 consultas y cuenta cuántas devuelven un chunk relevante en el top-3. Encuentra el punto óptimo donde la calidad de recuperación alcanza su máximo.

3. Añade metadatos a cada chunk (nombre del documento fuente, posición del chunk). Modifica la plantilla del prompt para incluir la atribución de la fuente, de modo que el LLM cite sus fuentes.

4. Implementa una evaluación simple: dados 10 pares de pregunta-respuesta, pasa cada pregunta por el pipeline RAG y mide qué porcentaje de los chunks recuperados contienen la respuesta. Esto es el recall de recuperación en k.

5. Construye un pipeline RAG consciente de la conversación: mantén un historial de los últimos 3 intercambios e inclúyelos en el prompt junto con los chunks recuperados. Prueba con preguntas de seguimiento como «¿Y para los planes enterprise?» después de preguntar por los precios.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| RAG | «IA que lee tus documentos» | Recuperar documentos relevantes, pegarlos en el prompt y generar una respuesta fundamentada en esos documentos |
| Embedding | «Convertir texto en números» | Una representación vectorial densa del texto en la que significados similares producen vectores similares |
| Base de datos vectorial | «Motor de búsqueda para IA» | Un almacén de datos optimizado para guardar vectores y encontrar los vecinos más cercanos por similitud |
| Chunking | «Partir documentos en trozos» | Dividir documentos en segmentos más pequeños (típicamente de 256-512 tokens) para que cada uno se pueda convertir en embedding y recuperar de forma independiente |
| Similitud coseno | «Cuán similares son dos vectores» | El coseno del ángulo entre dos vectores; 1 = misma dirección, 0 = ortogonales, -1 = opuestos |
| Recuperación top-k | «Obtener las k mejores coincidencias» | Devolver los k chunks más similares a la consulta desde el almacén vectorial |
| Ventana de contexto | «Cuánto texto puede ver el LLM» | El número máximo de tokens que el LLM puede procesar en una sola solicitud; los chunks recuperados deben caber dentro de este límite |
| Generación aumentada | «Responder usando el contexto dado» | Generar una respuesta usando los documentos recuperados como contexto en lugar de confiar únicamente en el conocimiento aprendido |
| TF-IDF | «Puntuación de importancia de palabras» | Frecuencia de término por frecuencia inversa de documento; pondera las palabras según cuán distintivas son dentro de un corpus |
| Indexación | «Preparar documentos para búsqueda» | El proceso offline de chunking, embeddings y almacenamiento de documentos para que puedan buscarse al momento de consultar |

## Lecturas adicionales

- Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (2020) -- el artículo original de RAG de Facebook AI Research que formalizó el patrón de recuperar y luego generar
- Documentación de RAG de Anthropic (docs.anthropic.com) -- directrices prácticas sobre tamaños de chunk, construcción del prompt y evaluación
- Pinecone Learning Center, "What is RAG?" -- explicaciones visuales claras del pipeline RAG con consideraciones de producción
- Sentence-BERT: Reimers & Gurevych (2019) -- el artículo detrás de los modelos de embeddings all-MiniLM, que muestra cómo entrenar bi-encoders para similitud semántica
- [Karpukhin et al., "Dense Passage Retrieval for Open-Domain Question Answering" (EMNLP 2020)](https://arxiv.org/abs/2004.04906) -- el artículo de DPR que demostró que la recuperación densa con bi-encoder supera a BM25 en QA de dominio abierto y fijó el patrón de los recuperadores RAG modernos.
- [LlamaIndex High-Level Concepts](https://docs.llamaindex.ai/en/stable/getting_started/concepts.html) -- los conceptos principales que hay que conocer al construir pipelines RAG: cargadores de datos, parsers de nodos, índices, recuperadores, sintetizadores de respuestas.
- [LangChain RAG tutorial](https://python.langchain.com/docs/tutorials/rag/) -- el orquestador de sabor opuesto; vista de cadenas de runnables del mismo patrón de recuperar y luego generar.