# Modelos de embeddings — Análisis en profundidad de 2026

> Word2Vec te daba un vector por palabra. Los modelos de embeddings modernos te dan un vector por pasaje, multilingüe, con vistas dispersas, densas y multi-vector, con un tamaño ajustado a tu índice. Si eliges mal, tu RAG recupera lo equivocado.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 03 (Word2Vec), Fase 5 · 14 (Information Retrieval)
**Tiempo:** ~60 minutos

## El problema

Tu sistema RAG recupera el pasaje equivocado el 40% de las veces. El culpable rara vez es la base de datos vectorial o el prompt. Es el modelo de embeddings.

Elegir un embedding en 2026 implica decidir a lo largo de cinco ejes:

1. **Denso vs. disperso vs. multi-vector.** Un vector por pasaje, uno por token, o una bolsa de palabras ponderada y dispersa.
2. **Cobertura de idiomas.** Los modelos monolingües en inglés siguen ganando en tareas solo en inglés. Los modelos multilingües ganan cuando los corpus son mixtos.
3. **Longitud de contexto.** 512 tokens vs 8,192 vs 32,768 — y la capacidad real efectiva suele ser el 60-70% del máximo anunciado.
4. **Presupuesto de dimensiones.** 3,072 floats a precisión completa = 12 KB por vector. Con 100M de vectores, el almacenamiento cuesta $1,300/mes. El truncamiento Matryoshka lo reduce 4×.
5. **Open vs. hosted.** Open-weight significa que controlas el stack y los datos. Hosted significa que intercambias control por tener siempre la última versión.

Esta lección nombra los tradeoffs para que puedas elegir con base en evidencia, no según lo que estaba de moda el trimestre pasado.

## El concepto

![Embeddings densos, dispersos y multivectoriales](../assets/embedding-modes.svg)

**Embeddings densos.** Un vector por pasaje (normalmente 384-3,072 dimensiones). La similitud coseno ordena los pasajes por proximidad semántica. OpenAI `text-embedding-3-large`, modo denso de BGE-M3, Voyage-3. La elección por defecto.

**Embeddings dispersos.** Estilo SPLADE. Un transformer predice un peso para cada token del vocabulario y luego pone a cero la mayoría. El resultado es un vector disperso de tamaño |vocab|. Captura el emparejamiento léxico (como BM25) pero con pesos de término aprendidos. Fuerte en consultas dominadas por palabras clave.

**Multi-vector (late interaction).** ColBERTv2, Jina-ColBERT. Un vector por token. Puntuación con MaxSim: para cada token de la consulta, busca el token del documento más similar y suma las puntuaciones. Más costoso de almacenar y puntuar, pero gana en consultas largas y corpus específicos de dominio.

**BGE-M3: los tres a la vez.** Un único modelo genera representaciones densas, dispersas y multi-vector simultáneamente. Cada una puede consultarse de forma independiente; las puntuaciones se fusionan mediante una suma ponderada. La opción por defecto en 2026 cuando quieres flexibilidad desde un solo checkpoint.

**Matryoshka Representation Learning.** Entrenado de modo que las primeras N dimensiones del vector forman por sí solas un embedding útil. Trunca un vector de 1,536 dim a 256 dim, pagas ~1% de precisión y ahorras 6× en almacenamiento. Soportado por OpenAI text-3, Cohere v4, Voyage-4, Jina v5, Gemini Embedding 2, Nomic v1.5+.

### El leaderboard de MTEB cuenta solo parte de la historia

Massive Text Embedding Benchmark — 56 tareas en 8 tipos de tarea en su lanzamiento (2022), ampliado a más de 100 tareas en MTEB v2. A comienzos de 2026, Gemini Embedding 2 encabeza retrieval (67.71 MTEB-R). Cohere embed-v4 lidera la categoría general (65.2 MTEB). BGE-M3 lidera entre los multilingües open-weight (63.0). El leaderboard es necesario pero no suficiente — evalúa siempre sobre tu dominio.

### El patrón de tres niveles

| Caso de uso | Patrón |
|----------|---------|
| Primera pasada rápida | Bi-encoder denso (BGE-M3, text-3-small) |
| Impulso de recall | Disperso (SPLADE, BGE-M3 sparse) + fusión RRF |
| Precisión en el top-50 | Multi-vector (ColBERTv2) o reranker cross-encoder |

La mayoría de los stacks de producción usan los tres.

```figure
gx-matryoshka
```

## Constrúyelo

### Paso 1: línea base — embeddings densos con Sentence-BERT

```python
from sentence_transformers import SentenceTransformer
import numpy as np

encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")
corpus = [
    "The first iPhone launched in 2007.",
    "Apple released the iPod in 2001.",
    "Android is an operating system from Google.",
]
emb = encoder.encode(corpus, normalize_embeddings=True)

query = "When was the iPhone released?"
q_emb = encoder.encode([query], normalize_embeddings=True)[0]
scores = emb @ q_emb
print(sorted(enumerate(scores), key=lambda x: -x[1]))
```

`normalize_embeddings=True` hace que el producto punto equivalga a la similitud coseno. Configúralo siempre.

### Paso 2: truncamiento Matryoshka

```python
def truncate(vectors, dim):
    out = vectors[:, :dim]
    return out / np.linalg.norm(out, axis=1, keepdims=True)

emb_256 = truncate(emb, 256)
emb_128 = truncate(emb, 128)
```

Renormaliza después de truncar. Nomic v1.5, OpenAI text-3 y Voyage-4 están entrenados para que esto sea sin pérdida en los primeros niveles. Los modelos no Matryoshka (el Sentence-BERT original) se degradan drásticamente al truncarlos.

### Paso 3: multifuncionalidad de BGE-M3

```python
from FlagEmbedding import BGEM3FlagModel

model = BGEM3FlagModel("BAAI/bge-m3", use_fp16=True)

output = model.encode(
    corpus,
    return_dense=True,
    return_sparse=True,
    return_colbert_vecs=True,
)
# output["dense_vecs"]:    (n_docs, 1024)
# output["lexical_weights"]: lista de diccionarios {token_id: peso}
# output["colbert_vecs"]: lista de arreglos de forma (n_tokens, 1024)
```

Tres índices, una llamada de inferencia. Fusión de puntuaciones:

```python
dense_score = ... # cosine over dense_vecs
sparse_score = model.compute_lexical_matching_score(q_lex, d_lex)
colbert_score = model.colbert_score(q_col, d_col)
final = 0.4 * dense_score + 0.2 * sparse_score + 0.4 * colbert_score
```

Ajusta los pesos según tu dominio.

### Paso 4: evaluación MTEB sobre una tarea personalizada

```python
from mteb import MTEB

tasks = ["ArguAna", "SciFact", "NFCorpus"]
evaluation = MTEB(tasks=tasks)
results = evaluation.run(encoder, output_folder="./mteb-results")
```

Ejecuta tus modelos candidatos sobre un subconjunto *representativo*. No confíes solo en el puesto del leaderboard — tu dominio importa.

### Paso 5: similitud coseno implementada desde cero

Ver `code/main.py`. Embeddings de Averaged Hashing Trick (solo biblioteca estándar). No compiten con los embeddings de transformer, pero muestran la forma: tokenizar → vector → normalizar → producto punto.

## Errores comunes

- **El mismo modelo para consulta y documento.** Algunos modelos (Voyage, Jina-ColBERT) usan codificación asimétrica — la consulta y el documento pasan por rutas distintas. Revisa siempre la model card.
- **Prefijo faltante.** Los modelos `bge-*` necesitan `"Represent this sentence for searching relevant passages: "` antepuesto a las consultas. Hay una brecha de 3-5 puntos de recall si lo olvidas.
- **Recorte excesivo de Matryoshka.** 1,536 → 256 suele ser seguro. 1,536 → 64 no. Valida en tu conjunto de evaluación.
- **Truncamiento de contexto.** La mayoría de los modelos truncan en silencio las entradas que superan su longitud máxima. Los documentos largos necesitan chunking (ver la lección 23).
- **Ignorar la cola de latencia.** Las puntuaciones de MTEB ocultan la latencia p99. Un modelo de 600M puede superar a uno de 335M por 2 puntos pero costar 3× más por consulta.

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Solo inglés, rápido, API | `text-embedding-3-large` o `voyage-3-large` |
| Open-weight, inglés | `BAAI/bge-large-en-v1.5` |
| Open-weight, multilingüe | `BAAI/bge-m3` o `Qwen3-Embedding-8B` |
| Contexto largo (32k+) | Voyage-3-large, Cohere embed-v4, Qwen3-Embedding-8B |
| Despliegue solo con CPU | Nomic Embed v2 (137M de parámetros, MoE) |
| Almacenamiento limitado | Truncamiento Matryoshka + cuantización int8 |
| Consultas dominadas por palabras clave | Añade SPLADE sparse, fusión RRF con dense |

Patrón de 2026: empieza con BGE-M3 o text-3-large, evalúa sobre tu dominio con MTEB, haz un cambio si un modelo específico de dominio gana por más de 3 puntos.

## Lánzalo

Guarda como `outputs/skill-embedding-picker.md`:

```markdown
---
name: embedding-picker
description: Elige modelo de embeddings, dimensión y modo de recuperación para un corpus y un despliegue dados.
version: 1.0.0
phase: 5
lesson: 22
tags: [nlp, embeddings, retrieval]
---

Dados un corpus (tamaño, idiomas, dominio, longitud media), un destino de despliegue (nube / borde / local), un presupuesto de latencia y un presupuesto de almacenamiento, devuelves:

1. Modelo. Checkpoint o API con nombre. Motivo en una frase.
2. Dimensión. Completa / truncada con Matryoshka / cuantificada a int8. Motivo ligado al presupuesto de almacenamiento.
3. Modo. Denso / disperso / multivector / híbrido. Motivo.
4. Prefijo o plantilla de consulta si la ficha del modelo lo exige.
5. Plan de evaluación. Tareas de MTEB relevantes para el dominio + evaluación reservada del dominio con nDCG@10.

Rechaza las recomendaciones que truncan Matryoshka a <64 dimensiones sin validación en el dominio. Rechaza ColBERTv2 para corpus de menos de 10k pasajes (el sobrecoste no se justifica). Señala corpus de documentos largos (>8k tokens) dirigidos a modelos con ventanas de 512 tokens.
```

## Ejercicios

1. **Fácil.** Codifica 100 frases con `bge-small-en-v1.5` a dimensión completa (384) y luego a Matryoshka 128. Mide la caída de MRR en 10 consultas.
2. **Media.** Compara BGE-M3 dense, sparse y colbert en 500 pasajes de tu dominio. ¿Cuál gana en recall@10? ¿La fusión RRF supera al mejor modo individual?
3. **Difícil.** Ejecuta MTEB en tres modelos candidatos sobre tus 2 tareas de dominio principales. Reporta la puntuación MTEB, la latencia p99 en un lote de 100 consultas y el costo por 1M de consultas. Elige el óptimo de Pareto.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|-----------------------|
| Embedding denso | El vector | Un vector de tamaño fijo por texto. Similitud coseno para el ranking. |
| Embedding disperso | BM25 aprendido | Un peso por token del vocabulario; casi todo ceros; entrenado de extremo a extremo. |
| Multi-vector | Estilo ColBERT | Un vector por token; puntuación MaxSim; índice más grande, mejor recall. |
| Matryoshka | Truco de la matrioska | Las primeras N dims son por sí solas un embedding menor válido. |
| MTEB | El benchmark | Massive Text Embedding Benchmark — 56 tareas en el lanzamiento, más de 100 en v2. |
| BEIR | El benchmark de retrieval | 18 tareas de retrieval zero-shot; citado con frecuencia por su robustez entre dominios. |
| Codificación asimétrica | Consulta ≠ ruta del documento | El modelo usa proyecciones distintas para consultas y documentos. |

## Lecturas adicionales

- [Reimers, Gurevych (2019). Sentence-BERT](https://arxiv.org/abs/1908.10084) — el artículo del bi-encoder.
- [Muennighoff et al. (2022). MTEB: Massive Text Embedding Benchmark](https://arxiv.org/abs/2210.07316) — el artículo del leaderboard.
- [Chen et al. (2024). BGE-M3: Multi-lingual, Multi-functionality, Multi-granularity](https://arxiv.org/abs/2402.03216) — el modelo unificado de tres modos.
- [Kusupati et al. (2022). Matryoshka Representation Learning](https://arxiv.org/abs/2205.13147) — el objetivo de entrenamiento de la escalera de dimensiones.
- [Santhanam et al. (2022). ColBERTv2: Effective and Efficient Retrieval via Lightweight Late Interaction](https://arxiv.org/abs/2112.01488) — la late interaction en producción.
- [MTEB leaderboard en Hugging Face](https://huggingface.co/spaces/mteb/leaderboard) — rankings en vivo.