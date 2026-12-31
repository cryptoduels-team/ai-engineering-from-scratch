# Pipelines de datos para el pre-entrenamiento

> El modelo es un espejo. Refleja los datos con los que lo alimentes. Si lo alimentas con basura, reflejará basura con perfecta fluidez.

**Tipo:** Construir
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 10, Lecciones 01-02 (Tokenizadores, Construcción de un tokenizador)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Construir un pipeline de datos en streaming que tokenice, divida en fragmentos, mezcle y forme lotes con terabytes de texto sin cargarlo todo en memoria
- Implementar filtros de calidad de datos (deduplicación, detección de idioma, filtrado de contenido) utilizados en pipelines reales de pre-entrenamiento
- Crear secuencias de entrenamiento de longitud fija con máscaras de atención adecuadas y un manejo correcto de los límites entre documentos
- Medir el rendimiento del pipeline para asegurar que el dataloader mantiene el ritmo de la velocidad de entrenamiento de la GPU

## El problema

Tienes un tokenizador. Ahora necesitas datos.

No un conjunto de datos. No un archivo CSV. Terabytes de texto -- limpiados, deduplicados, filtrados por calidad, tokenizados en secuencias de longitud fija y servidos en lotes aleatorizados lo bastante rápido como para que tu clúster de 8 GPUs nunca espere el siguiente lote.

La mayoría de la gente cree que entrenar un LLM es cosa de la arquitectura del modelo. No lo es. Llama 3 usó 15,6 billones de tokens. GPT-3 usó 300 mil millones. DeepSeek-V2 usó 8,1 billones. La arquitectura en los tres casos es aproximadamente la misma: bloques transformer apilados con capas de atención y feedforward. La diferencia en la calidad de la salida proviene abrumadoramente de los datos.

El paper de Chinchilla de DeepMind lo formuló con precisión. Para un presupuesto de cómputo dado, existe una proporción óptima entre parámetros del modelo y tokens de entrenamiento. Chinchilla demostró que la mayoría de los modelos de 2022 estaban dramáticamente subentrenados -- tenían demasiados parámetros para la cantidad de datos que veían. Un modelo de 70B de parámetros entrenado con 1,4 billones de tokens (óptimo según Chinchilla) superó a un modelo de 280B entrenado con 300 mil millones de tokens (Gopher).

Tu pipeline de datos determina si tu modelo aprende lenguaje o aprende ruido.

## El concepto

### De dónde provienen los datos

Todo modelo de lenguaje de gran escala se entrena con una mezcla de fuentes. La composición exacta es un secreto muy bien guardado en la mayoría de los laboratorios, pero sabemos lo suficiente para entender las categorías.

| Fuente | Tamaño | Calidad | Usado por |
|--------|--------|---------|-----------|
| Common Crawl | ~250 TB en bruto | Baja (necesita un filtrado intenso) | GPT-3, Llama, la mayoría de los modelos abiertos |
| Wikipedia | ~20 GB | Alta | Todos los LLM principales |
| Código de GitHub | ~1 TB+ | Media (muchos duplicados, código muerto) | StarCoder, CodeLlama, DeepSeek-Coder |
| Libros (BookCorpus, Pile) | ~100 GB | Alta | GPT-2, GPT-3, modelos tempranos |
| Papers académicos (arXiv, S2ORC) | ~100 GB | Alta para STEM | Llama, Galactica |
| StackOverflow, Reddit | ~100 GB | Media | Llama, Falcon |
| Web curada (C4, RefinedWeb) | ~5 TB | Media-Alta (pre-filtrada) | T5, Falcon |

Llama 3 dio a conocer su mezcla de datos: aproximadamente 50% de datos web, 25% de código, 13% de libros y papers académicos, 8% de datos de matemáticas y 4% de datos web multilingües. El total fue de 15,6 billones de tokens provenientes de fuentes que superaban los 5 TB de texto en bruto.

La proporción importa tanto como el tamaño total. Demasiados datos web y el modelo se convierte en un loro de Reddit. Poco código y no puede programar. Pocas matemáticas y falla al razonar. Acertar con esta mezcla es una de las partes más difíciles del entrenamiento de un LLM, y no existe una fórmula -- requiere experimentación y evaluación.

### Limpieza de datos

Los datos web en bruto son inmundos. Un volcado típico de Common Crawl contiene:

- Etiquetas HTML y JavaScript
- Cabeceras, pies y menús de navegación boilerplate
- Páginas duplicadas (exactas y casi duplicadas)
- Spam generado por máquina
- Información de identificación personal (PII)
- Texto de baja calidad (listas de palabras clave, spam de SEO)
- Contenido no textual codificado como texto

Limpiar esto no es opcional. Es la diferencia entre un modelo que genera párrafos coherentes y uno que emite etiquetas HTML mezcladas con listados de productos.

```mermaid
graph TD
    A[Texto sin procesar] --> B[Eliminar etiquetas HTML]
    B --> C[Detectar el idioma]
    C --> D[Filtrar por calidad]
    D --> E[Eliminar duplicados]
    E --> F[Eliminar datos personales]
    F --> G[Texto limpio]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style G fill:#1a1a2e,stroke:#e94560,color:#fff
```

Cada paso elimina una categoría de ruido:

**Eliminación de HTML:** Elimina todo el marcado. Conserva solo el contenido de texto visible. Bibliotecas como `trafilatura` o `readability` extraen el contenido del artículo descartando la navegación, los anuncios y el boilerplate.

**Detección de idioma:** Usa el modelo de identificación de idioma de fastText (lid.176.bin) para clasificar cada documento. Filtra por tus idiomas objetivo. Un documento clasificado como inglés con menos de 0,8 de confianza probablemente no es inglés limpio.

**Filtrado de calidad:** Aquí es donde se pone interesante. RefinedWeb (el conjunto de datos detrás de Falcon) usa un filtro basado en la perplejidad: entrena un modelo de lenguaje pequeño con Wikipedia y luego puntúa cada documento. Una perplejidad alta significa que el documento no se parece a Wikipedia -- probablemente spam, listas de palabras clave o contenido generado por máquina. Los documentos con perplejidad por encima de un umbral se eliminan.

**Deduplicación:** El paso de limpieza más impactante de todos. Common Crawl contiene una enorme cantidad de páginas duplicadas -- avisos legales, avisos de cookies, términos de servicio. Entrenar sobre duplicados desperdicia cómputo y puede provocar que el modelo memorice y regurgite pasajes concretos de manera literal.

**Eliminación de PII:** Nombres, direcciones de correo, números de teléfono, números de la seguridad social. Detección basada en regex para PII estructurada, modelos NER para nombres en contexto.

### Deduplicación con MinHash

La deduplicación exacta es fácil: calcula el hash de cada documento y elimina los duplicados. Pero los casi duplicados son el verdadero problema. Dos copias del mismo artículo de prensa con anuncios ligeramente distintos a su alrededor son casi duplicadas. El contenido es idéntico en un 95%, pero byte a byte difieren.

MinHash + Locality-Sensitive Hashing (LSH) resuelve esto de manera eficiente.

```mermaid
graph LR
    A[Documento] --> B[Crear fragmentos solapados]
    B --> C[Firma MinHash]
    C --> D[Grupos de LSH]
    D --> E[Pares candidatos]
    E --> F[Similitud de Jaccard]
    F --> G[Conjunto sin duplicados]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style G fill:#1a1a2e,stroke:#e94560,color:#fff
```

La idea:

1. **Shingling:** Convierte cada documento en un conjunto de n-gramas (por ejemplo, 5-gramas de palabras o de caracteres). "the quick brown fox" con shingles de 3 palabras se convierte en {"the quick brown", "quick brown fox"}.

2. **MinHash:** Para el conjunto de shingles de cada documento, calcula k valores de hash. Cada valor de hash es el hash mínimo entre todos los shingles bajo una función de hash distinta. Esto crea una "firma" de tamaño fijo que aproxima la similitud de Jaccard entre dos documentos cualesquiera.

3. **LSH:** Agrupa los documentos en cubetas según las bandas de su firma MinHash. Los documentos en la misma cubeta son candidatos a casi duplicados. Esto evita comparar todos los pares -- solo comparas los candidatos.

4. **Verificación:** Para cada par candidato, calcula la similitud exacta de Jaccard. Elimina una copia si la similitud supera un umbral (normalmente 0,8).

El equipo de Llama reportó haber eliminado aproximadamente el 38% de sus datos web mediante deduplicación. No es una cifra baja. Más de un tercio de Common Crawl es contenido duplicado o casi duplicado.

### Empaquetado de secuencias

Tu modelo espera secuencias de entrada de longitud fija. Tus documentos son de longitud variable. Algunos tienen 50 tokens. Otros, 50.000 tokens.

Enfoque ingenuo: rellenar cada documento hasta la longitud máxima de secuencia. Esto desperdicia una enorme cantidad de cómputo en tokens de relleno que no aportan nada al aprendizaje.

Mejor enfoque: empaquetar varios documentos en una sola secuencia, separados por tokens de fin de secuencia. Una secuencia de 2048 tokens puede contener tres documentos cortos concatenados con tokens [EOS] entre ellos.

```mermaid
graph TD
    subgraph "Empaquetado básico"
        A1["Doc A (200 tokens)"] --> P1["[PAD] x 1848"]
        A2["Doc B (500 tokens)"] --> P2["[PAD] x 1548"]
        A3["Doc C (100 tokens)"] --> P3["[PAD] x 1948"]
    end

    subgraph "Empaquetado eficiente"
        B1["Doc A (200) | Doc B (500) | Doc C (100) | Doc D (400) | Doc E (848)"]
    end

    style A1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style A2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style A3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style P1 fill:#333,stroke:#666,color:#999
    style P2 fill:#333,stroke:#666,color:#999
    style P3 fill:#333,stroke:#666,color:#999
    style B1 fill:#1a1a2e,stroke:#16c784,color:#fff
```

La máscara de atención debe configurarse correctamente. Los tokens del Documento A no deben atender a los tokens del Documento B dentro de la misma secuencia empaquetada. Esto requiere una máscara de atención diagonal por bloques.

Los documentos largos se truncan o se dividen en fragmentos en los límites de secuencia. El punto de corte importa: dividir a mitad de frase obliga al modelo a ver ideas incompletas. Algunos pipelines alinean los cortes con los límites de párrafo o de frase cuando es posible.

### La ley de escalamiento de Chinchilla

Para un presupuesto de cómputo fijo $C$ (medido en FLOPs), el tamaño óptimo del modelo $N$ y el tamaño del conjunto de datos $D$ siguen:

```math
\begin{aligned}
N_{\text{opt}} &\sim C^{0.5} \\
D_{\text{opt}} &\sim C^{0.5}
\end{aligned}
```

En la práctica, esto significa que deberías escalar el tamaño del modelo y el del conjunto de datos aproximadamente por igual. Un modelo con 10 veces más parámetros necesita aproximadamente 10 veces más tokens de entrenamiento para alcanzar la misma pérdida.

| Modelo | Parámetros | Tokens de entrenamiento | ¿Óptimo según Chinchilla? |
|--------|-----------|-------------------------|---------------------------|
| GPT-3 | 175B | 300B | No (subentrenado 3-4x) |
| Chinchilla | 70B | 1.4T | Sí (por diseño) |
| Llama 2 | 70B | 2T | Sobreentrenado (a propósito) |
| Llama 3 | 70B | 15T | Fuertemente sobreentrenado |

Llama 3 viola deliberadamente la ley de Chinchilla. Meta descubrió que sobreentrenar con más datos -- muy por encima de la proporción óptima de cómputo -- produce mejores modelos para inferencia. El costo extra de entrenamiento se paga una sola vez, pero el modelo más pequeño es más barato de servir para siempre. Esto a veces se denomina el enfoque de escalamiento "óptimo para inferencia", y se ha convertido en el estándar de la industria desde 2024.

```figure
l5-data-pipeline
```

## Constrúyelo

### Paso 1: Limpieza de texto

Elimina el HTML, normaliza los espacios en blanco, elimina el contenido no textual. Usaremos un texto de dominio público (Project Gutenberg) como nuestro pequeño corpus.

```python
import re

def clean_text(text):
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"http\S+", "", text)
    text = re.sub(r"[^\x20-\x7E\n]", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r" {2,}", " ", text)
    return text.strip()

def quality_filter(text, min_words=50, max_ratio_caps=0.3, max_ratio_special=0.1):
    words = text.split()
    if len(words) < min_words:
        return False
    caps_ratio = sum(1 for w in words if w.isupper()) / len(words)
    if caps_ratio > max_ratio_caps:
        return False
    special_chars = sum(1 for c in text if not c.isalnum() and not c.isspace())
    if special_chars / max(len(text), 1) > max_ratio_special:
        return False
    return True
```

El filtro de calidad captura el spam de SEO (TODO MAYÚSCULAS), el ruido generado por máquina (proporción alta de caracteres especiales) y las páginas stub (demasiado cortas). Solo estas tres comprobaciones eliminan una cantidad sorprendente de basura de los rastreos web.

### Paso 2: Deduplicación con MinHash

Implementa MinHash desde cero. No se requieren bibliotecas externas -- solo `hashlib`.

```python
import hashlib
from collections import defaultdict

def get_shingles(text, k=5):
    words = text.lower().split()
    if len(words) < k:
        return set()
    return {" ".join(words[i:i+k]) for i in range(len(words) - k + 1)}

def minhash_signature(shingles, num_hashes=128):
    signature = []
    for i in range(num_hashes):
        min_hash = float("inf")
        for shingle in shingles:
            h = int(hashlib.sha256(f"{i}:{shingle}".encode()).hexdigest(), 16)
            min_hash = min(min_hash, h)
        signature.append(min_hash)
    return signature

def lsh_buckets(signature, bands=16):
    rows_per_band = len(signature) // bands
    buckets = []
    for b in range(bands):
        start = b * rows_per_band
        band_data = tuple(signature[start:start + rows_per_band])
        bucket_hash = hashlib.md5(str(band_data).encode()).hexdigest()
        buckets.append((b, bucket_hash))
    return buckets

def deduplicate(documents, threshold=0.8, num_hashes=128, bands=16):
    signatures = []
    shingle_sets = []
    for doc in documents:
        shingles = get_shingles(doc)
        shingle_sets.append(shingles)
        signatures.append(minhash_signature(shingles, num_hashes))

    bucket_map = defaultdict(list)
    for doc_idx, sig in enumerate(signatures):
        for band_id, bucket_hash in lsh_buckets(sig, bands):
            bucket_map[(band_id, bucket_hash)].append(doc_idx)

    duplicate_pairs = set()
    for bucket_docs in bucket_map.values():
        if len(bucket_docs) < 2:
            continue
        for i in range(len(bucket_docs)):
            for j in range(i + 1, len(bucket_docs)):
                duplicate_pairs.add((bucket_docs[i], bucket_docs[j]))

    removed = set()
    for i, j in duplicate_pairs:
        if i in removed or j in removed:
            continue
        s1, s2 = shingle_sets[i], shingle_sets[j]
        if not s1 or not s2:
            continue
        jaccard = len(s1 & s2) / len(s1 | s2)
        if jaccard >= threshold:
            removed.add(j)

    return [doc for idx, doc in enumerate(documents) if idx not in removed], len(removed)
```

Los parámetros `num_hashes=128` y `bands=16` controlan el equilibrio entre precisión y recall. Más hashes dan estimaciones de similitud más precisas. Más bandas aumentan el recall (capturan más duplicados) al precio de más falsos positivos. Estos valores funcionan bien para texto web típico.

### Paso 3: Tokenizar y empaquetar secuencias

Toma el texto limpio y deduplicado, tokenízalo y empaquétalo en secuencias de longitud fija para el entrenamiento.

```python
def tokenize_corpus(documents, tokenizer):
    all_tokens = []
    for doc in documents:
        tokens = tokenizer.encode(doc)
        all_tokens.extend(tokens)
        all_tokens.append(tokenizer.eos_id)
    return all_tokens

def pack_sequences(token_ids, seq_length, pad_id=0):
    sequences = []
    attention_masks = []
    for i in range(0, len(token_ids), seq_length):
        seq = token_ids[i:i + seq_length]
        mask = [1] * len(seq)
        if len(seq) < seq_length:
            pad_count = seq_length - len(seq)
            seq = seq + [pad_id] * pad_count
            mask = mask + [0] * pad_count
        sequences.append(seq)
        attention_masks.append(mask)
    return sequences, attention_masks
```

### Paso 4: DataLoader para el entrenamiento

Genera lotes aleatorizados de secuencias empaquetadas. Esto es lo que consume el bucle de entrenamiento.

```python
import random

class PreTrainingDataLoader:
    def __init__(self, sequences, attention_masks, batch_size, shuffle=True):
        self.sequences = sequences
        self.attention_masks = attention_masks
        self.batch_size = batch_size
        self.shuffle = shuffle

    def __len__(self):
        return (len(self.sequences) + self.batch_size - 1) // self.batch_size

    def __iter__(self):
        indices = list(range(len(self.sequences)))
        if self.shuffle:
            random.shuffle(indices)
        for start in range(0, len(indices), self.batch_size):
            batch_idx = indices[start:start + self.batch_size]
            batch_seqs = [self.sequences[i] for i in batch_idx]
            batch_masks = [self.attention_masks[i] for i in batch_idx]
            yield batch_seqs, batch_masks
```

### Paso 5: Estadísticas del conjunto de datos

Calcula los números que importan: tokens totales, tokens únicos, razón de compresión y distribución de longitud de los documentos.

```python
from collections import Counter

def compute_statistics(documents, token_ids, sequences, tokenizer_vocab_size):
    total_chars = sum(len(d) for d in documents)
    total_tokens = len(token_ids)
    unique_tokens = len(set(token_ids))
    compression_ratio = total_chars / total_tokens

    doc_lengths = [len(d.split()) for d in documents]
    avg_doc_length = sum(doc_lengths) / max(len(doc_lengths), 1)
    max_doc_length = max(doc_lengths) if doc_lengths else 0
    min_doc_length = min(doc_lengths) if doc_lengths else 0

    token_counts = Counter(token_ids)
    top_tokens = token_counts.most_common(10)

    non_pad_tokens = sum(sum(1 for t in seq if t != 0) for seq in sequences)
    total_positions = sum(len(seq) for seq in sequences)
    utilization = non_pad_tokens / max(total_positions, 1)

    stats = {
        "total_documents": len(documents),
        "total_characters": total_chars,
        "total_tokens": total_tokens,
        "unique_tokens": unique_tokens,
        "vocab_utilization": unique_tokens / tokenizer_vocab_size,
        "compression_ratio": compression_ratio,
        "avg_doc_length_words": avg_doc_length,
        "max_doc_length_words": max_doc_length,
        "min_doc_length_words": min_doc_length,
        "num_sequences": len(sequences),
        "sequence_utilization": utilization,
        "top_10_tokens": top_tokens,
    }
    return stats
```

La razón de compresión te dice qué tan eficiente es el tokenizador en este corpus. El texto en inglés típicamente se comprime a unos 3-4 caracteres por token. Si ves 1,5 caracteres por token, tu tokenizador está dividiendo de forma demasiado agresiva. Si ves 8 o más, ha aprendido fusiones muy específicas del dominio.

La utilización de secuencias te dice qué proporción de tus secuencias empaquetadas son datos reales frente a relleno. Menos del 90% significa que tu empaquetado es ineficiente -- estás desperdiciando cómputo en tokens de relleno.

## Utilízalo

### Compara con HuggingFace Datasets

Carga el mismo corpus a través de la biblioteca datasets de HuggingFace y compara la velocidad del pipeline.

```python
from datasets import load_dataset
from transformers import AutoTokenizer

ds = load_dataset("wikitext", "wikitext-2-raw-v1", split="train")
tokenizer = AutoTokenizer.from_pretrained("meta-llama/Meta-Llama-3-8B")

import time

start = time.time()
tokenized = ds.map(
    lambda x: tokenizer(x["text"], truncation=True, max_length=2048),
    batched=True,
    num_proc=4,
)
hf_time = time.time() - start
total_tokens = sum(len(t) for t in tokenized["input_ids"])
print(f"HuggingFace: {total_tokens:,} tokens in {hf_time:.2f}s ({total_tokens/hf_time:,.0f} tokens/sec)")
```

El pipeline de HuggingFace usa tokenizadores de Rust internamente y procesamiento en paralelo en 4 núcleos. Tu pipeline en Python puro será 10-50 veces más lento. Ese hueco explica por qué los equipos de producción usan tokenizadores compilados. El algoritmo es el mismo. El lenguaje de implementación es la diferencia.

## Lánzalo

Esta lección produce un prompt para validar y depurar la calidad de los datos en pipelines de entrenamiento de LLM. Consulta `outputs/prompt-data-quality-checker.md`.

## Ejercicios

1. **Fácil:** Añade detección de idioma al pipeline de limpieza usando una heurística simple (análisis del conjunto de caracteres). Filtra para conservar solo documentos en inglés y mide cuántos documentos se eliminan.
2. **Medio:** Implementa la deduplicación exacta mediante hashes SHA-256 junto con la deduplicación de casi duplicados de MinHash. Compara el número de duplicados que detecta cada método sobre un corpus extraído de la web.
3. **Difícil:** Construye un filtro de calidad basado en perplejidad. Entrena un modelo de lenguaje de bigramas pequeño con texto de Wikipedia, puntúa cada documento por su perplejidad y elimina el 20% inferior. Compara la calidad de la salida del modelo al entrenar con datos filtrados frente a datos sin filtrar.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Common Crawl | "Internet" | Una organización sin fines de lucro que rastrea la web mensualmente -- ~250TB en bruto, el punto de partida para la mayoría de los datos de entrenamiento de LLM |
| MinHash | "Algún truco de hashing" | Una técnica para estimar la similitud de Jaccard entre conjuntos usando firmas de tamaño fijo -- permite detectar casi duplicados a escala |
| LSH | "Locality-Sensitive Hashing" | Un método para agrupar elementos similares en la misma cubeta -- reduce las comparaciones por pares de $O(n^2)$ a casi lineal |
| Empaquetado de secuencias | "Concatenar documentos" | Introducir múltiples documentos en secuencias de longitud fija con máscaras de atención adecuadas -- elimina el desperdicio por relleno |
| Escalamiento de Chinchilla | "Entrenar con más datos" | Para un presupuesto de cómputo fijo, el rendimiento óptimo exige escalar el tamaño del modelo y los tokens de entrenamiento aproximadamente por igual |
| Fertilidad | "Tokens por palabra" | Número promedio de tokens por palabra -- 1,3 para inglés en GPT-4, más alto para escrituras no latinas |
| Mezcla de datos | "Elegir los datos de entrenamiento" | La proporción de código vs texto vs matemáticas vs datos multilingües -- no hay fórmula, requiere experimentación |
| Filtro de perplejidad | "Puntuación de calidad" | Usar un modelo de lenguaje pequeño para puntuar documentos -- una perplejidad alta significa que el texto no se parece a datos de referencia limpios |
| Deduplicación | "Eliminar copias" | Eliminación de documentos exactos y casi duplicados -- típicamente elimina el 30-40% de los datos web en bruto |
| Máscara de atención | "Qué tokens mirar" | Una máscara binaria que impide la atención a través de los límites entre documentos en las secuencias empaquetadas |

## Lecturas adicionales

- [Hoffmann et al., 2022 -- Training Compute-Optimal Large Language Models (Chinchilla)](https://arxiv.org/abs/2203.15556) -- el paper que cambió nuestra forma de pensar sobre la escala de los datos
- [Penedo et al., 2023 -- The RefinedWeb Dataset for Falcon LLM](https://arxiv.org/abs/2306.01116) -- cómo filtrar Common Crawl hasta obtener alta calidad
- [Touvron et al., 2023 -- Llama 2: Open Foundation and Fine-Tuned Chat Models](https://arxiv.org/abs/2307.09288) -- detalles del pipeline de datos de Llama 2
- [Lee et al., 2022 -- Deduplicating Training Data Makes Language Models Better](https://arxiv.org/abs/2107.06499) -- por qué la deduplicación importa más de lo que crees
- [Broder, 1997 -- On the Resemblance and Containment of Documents](https://ieeexplore.ieee.org/document/666900) -- el paper original de MinHash
- [Meta, 2024 -- Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- 15,6 billones de tokens, proporciones de mezcla de datos, pipeline de filtrado