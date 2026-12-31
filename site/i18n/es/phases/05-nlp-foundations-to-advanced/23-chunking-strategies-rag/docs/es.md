# Estrategias de fragmentación para RAG

> La configuración de chunking influye en la calidad de la recuperación tanto como la elección del modelo de embeddings (Vectara NAACL 2025). Si el chunking está mal, no hay reranking que te salve.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 5 · 14 (Recuperación de información), Fase 5 · 22 (Modelos de embeddings)
**Tiempo:** ~60 minutos

## El problema

Mete un contrato de 50 páginas en un sistema RAG. El usuario pregunta: «¿Cuál es la cláusula de terminación?». El retriever devuelve la portada. ¿Por qué? Porque el modelo fue entrenado con chunks de 512 tokens y la cláusula de terminación está 20 páginas hacia dentro, partida por un salto de página, sin palabras clave locales que la vinculen con la consulta.

La solución no es «comprar un modelo de embeddings mejor». La solución es el chunking. ¿De qué tamaño? ¿Qué overlap? ¿Dónde dividir? ¿Con el contexto circundante?

Los benchmarks de febrero de 2026 muestran resultados sorprendentes:

- El estudio de Vectara de 2026: el chunking recursivo de 512 tokens superó al chunking semántico, 69% → 54% de precisión.
- SPLADE + Mistral-8B en Natural Questions: el overlap no aportó beneficio medible alguno.
- Context cliff: la calidad de la respuesta cae bruscamente alrededor de los 2500 tokens de contexto.

La respuesta «obvia» (chunking semántico, 20% de overlap, 1000 tokens) suele ser errónea. Esta lección desarrolla la intuición sobre seis estrategias y te indica cuándo usar cada una.

## El concepto

![Seis estrategias de segmentación aplicadas al mismo pasaje](../assets/chunking.svg)

**Chunking fijo.** Divide cada N caracteres o tokens. El baseline más simple. Corta a mitad de frase. Buena compresión, mala coherencia.

**Recursivo.** El `RecursiveCharacterTextSplitter` de LangChain. Prueba a dividir primero por `\n\n`, luego por `\n`, después por `.` y por último por el espacio. Hace el fallback de forma limpia. El valor por defecto de 2026.

**Semántico.** Calcula el embedding de cada frase. Computa la similitud coseno entre frases adyacentes. Divide donde la similitud cae por debajo de un umbral. Preserva la coherencia temática. Más lento; a veces produce fragmentos minúsculos de 40 tokens que perjudican la recuperación.

**Por frases.** Divide en los límites de frase. Una frase por chunk o una ventana de N frases. Iguala al chunking semántico hasta ~5k tokens a una fracción del coste.

**Parent-document.** Almacena chunks hijos pequeños para la recuperación *y* el chunk padre más grande para el contexto. Recupera por el hijo; devuelve el padre. Degrada con elegancia: los chunks hijos malos siguen devolviendo padres razonables.

**Late chunking (2024).** Calcula primero el embedding del documento completo a nivel de tokens y luego agrupa (pool) los embeddings de tokens en embeddings de chunks. Preserva el contexto entre chunks. Funciona con embedders de contexto largo (BGE-M3, Jina v3). Mayor coste computacional.

**Contextual retrieval (Anthropic, 2024).** Antepone a cada chunk un resumen generado por un LLM de su posición en el documento («Este chunk es la sección 3.2 de las cláusulas de terminación...»). Mejora la recuperación entre un 35-50% en el propio benchmark de Anthropic. Costoso de indexar.

### La regla que supera cualquier valor por defecto

Ajusta el tamaño de chunk al tipo de consulta:

| Tipo de consulta | Tamaño de chunk |
|------------|-----------|
| Factoide («¿cuál es el nombre del CEO?») | 256-512 tokens |
| Analítica / multi-hop | 512-1024 tokens |
| Comprensión de secciones completas | 1024-2048 tokens |

Benchmark de NVIDIA de 2026. El chunk debe ser lo bastante grande para contener la respuesta más el contexto local, y lo bastante pequeño para que los resultados top-K del retriever se centren en la respuesta y no en el ruido de contexto.

```figure
n5-chunk-cuts
```

## Constrúyelo

### Paso 1: chunking fijo y recursivo

```python
def chunk_fixed(text, size=512, overlap=0):
    step = size - overlap
    return [text[i:i + size] for i in range(0, len(text), step)]


def chunk_recursive(text, size=512, seps=("\n\n", "\n", ". ", " ")):
    if len(text) <= size:
        return [text]
    for sep in seps:
        if sep not in text:
            continue
        parts = text.split(sep)
        chunks = []
        buf = ""
        for p in parts:
            if len(p) > size:
                if buf:
                    chunks.append(buf)
                    buf = ""
                chunks.extend(chunk_recursive(p, size=size, seps=seps[1:] or (" ",)))
                continue
            candidate = buf + sep + p if buf else p
            if len(candidate) <= size:
                buf = candidate
            else:
                if buf:
                    chunks.append(buf)
                buf = p
        if buf:
            chunks.append(buf)
        return [c for c in chunks if c.strip()]
    return chunk_fixed(text, size)
```

### Paso 2: chunking semántico

```python
def chunk_semantic(text, encoder, threshold=0.6, min_chars=200, max_chars=2048):
    sentences = split_sentences(text)
    if not sentences:
        return []
    embs = encoder.encode(sentences, normalize_embeddings=True)
    chunks = [[sentences[0]]]
    for i in range(1, len(sentences)):
        sim = float(embs[i] @ embs[i - 1])
        current_len = sum(len(s) for s in chunks[-1])
        if sim < threshold and current_len >= min_chars:
            chunks.append([sentences[i]])
        else:
            chunks[-1].append(sentences[i])

    result = []
    for group in chunks:
        text_group = " ".join(group)
        if len(text_group) > max_chars:
            result.extend(chunk_recursive(text_group, size=max_chars))
        else:
            result.append(text_group)
    return result
```

Ajusta `threshold` en tu dominio. Demasiado alto → fragmentos. Demasiado bajo → un solo chunk gigante.

### Paso 3: parent-document

```python
def chunk_parent_child(text, parent_size=2048, child_size=256):
    parents = chunk_recursive(text, size=parent_size)
    mapping = []
    for p_idx, parent in enumerate(parents):
        children = chunk_recursive(parent, size=child_size)
        for child in children:
            mapping.append({"child": child, "parent_idx": p_idx, "parent": parent})
    return mapping


def retrieve_parent(child_query, mapping, encoder, top_k=3):
    child_embs = encoder.encode([m["child"] for m in mapping], normalize_embeddings=True)
    q_emb = encoder.encode([child_query], normalize_embeddings=True)[0]
    scores = child_embs @ q_emb
    top = np.argsort(-scores)[:top_k]
    seen, parents = set(), []
    for i in top:
        if mapping[i]["parent_idx"] not in seen:
            parents.append(mapping[i]["parent"])
            seen.add(mapping[i]["parent_idx"])
    return parents
```

Idea clave: deduplica los padres. Varios hijos pueden mapear al mismo padre; devolverlos todos desperdiciaría contexto.

### Paso 4: contextual retrieval (patrón de Anthropic)

```python
def contextualize_chunks(document, chunks, llm):
    context_prompts = [
        f"""<document>{document}</document>
Here is the chunk to situate: <chunk>{c}</chunk>
Write 50-100 words placing this chunk in the document's context."""
        for c in chunks
    ]
    contexts = llm.batch(context_prompts)
    return [f"{ctx}\n\n{c}" for ctx, c in zip(contexts, chunks)]
```

Indexa los chunks contextualizados. En tiempo de consulta, la recuperación se beneficia de la señal circundante adicional.

### Paso 5: evalúa

```python
def recall_at_k(queries, corpus_chunks, encoder, k=5):
    chunk_embs = encoder.encode(corpus_chunks, normalize_embeddings=True)
    hits = 0
    for q_text, gold_idxs in queries:
        q_emb = encoder.encode([q_text], normalize_embeddings=True)[0]
        top = np.argsort(-(chunk_embs @ q_emb))[:k]
        if any(i in gold_idxs for i in top):
            hits += 1
    return hits / len(queries)
```

Haz siempre benchmark. La estrategia «mejor» para tu corpus puede no coincidir con ninguna entrada de blog.

## Errores frecuentes

- **Chunking evaluado solo con consultas factoide.** Las consultas multi-hop revelan ganadores muy distintos. Usa un conjunto de evaluación estratificado por tipo de consulta.
- **Chunking semántico sin tamaño mínimo.** Produce fragmentos de 40 tokens que perjudican la recuperación. Impón siempre `min_tokens`.
- **Overlap como cargo cult.** Los estudios de 2026 concluyen que el overlap a menudo no aporta beneficio alguno y duplica el coste del índice. Mide, no asumas.
- **Sin límites mínimos/máximos.** Los chunks de 5 tokens y los de 5000 tokens rompen la recuperación por igual. Acota.
- **Chunking cruzando documentos.** Nunca dejes que un chunk abarque dos documentos. Haz siempre el chunking por documento y después fusiona.

## Cuándo usarlo

El stack de 2026:

| Situación | Estrategia |
|-----------|----------|
| Primera construcción, corpus desconocido | Recursivo, 512 tokens, sin overlap |
| QA factoide | Recursivo, 256-512 tokens |
| Analítica / multi-hop | Recursivo, 512-1024 tokens + parent-document |
| Cruce de referencias intenso (contratos, papers) | Late chunking o contextual retrieval |
| Corpus conversacional / de diálogo | Chunks por turno + metadata del hablante |
| Enunciados cortos (tweets, reseñas) | Un documento = un chunk |

Empieza con el recursivo de 512. Mide recall@5 en un conjunto de evaluación de 50 consultas. Ajusta a partir de ahí.

## Envíalo a producción

Guarda como `outputs/skill-chunker.md`:

```markdown
---
name: chunker
description: Elige una estrategia de fragmentación, un tamaño y un solapamiento para un corpus y una distribución de consultas dados.
version: 1.0.0
phase: 5
lesson: 23
tags: [nlp, rag, chunking]
---

Dado un corpus (tipos de documento, longitud media, dominio) y una distribución de consultas (factoide / analítica / multi-salto), devuelves:

1. Estrategia. Recursiva / por frases / semántica / por documento padre / tardía / contextual. Motivo.
2. Tamaño de fragmento. Recuento de tokens. Motivo ligado al tipo de consulta.
3. Solapamiento. Por defecto 0; justifícalo si es >0.
4. Aplicación de mínimos y máximos. Guardas `min_tokens`, `max_tokens`.
5. Plan de evaluación. Recall@5 sobre un conjunto de evaluación estratificado de 50 consultas (factoide, analítica, multi-salto).

Rechaza cualquier estrategia de fragmentación sin aplicación de tamaños mínimo y máximo. Rechaza un solapamiento superior al 20% sin una ablación que demuestre que ayuda. Señala las recomendaciones de fragmentación semántica sin un mínimo de tokens.
```

## Ejercicios

1. **Fácil.** Haz chunking de un documento de 20 páginas con fixed(512, 0), recursive(512, 0) y recursive(512, 100). Compara el número de chunks y la calidad de los límites.
2. **Medio.** Construye un conjunto de evaluación de 30 consultas sobre 5 documentos. Mide recall@5 para recursivo, semántico y parent-document. ¿Cuál gana? ¿Coincide con lo que dicen los blogs?
3. **Difícil.** Implementa contextual retrieval. Mide la mejora de MRR respecto al baseline recursivo. Informa del coste de indexación (llamadas al LLM) frente a la ganancia de precisión.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Chunk | Un trozo de un documento | Unidad subdocumental a la que se genera un embedding, se indexa y se recupera. |
| Overlap | Margen de seguridad | N tokens compartidos entre chunks adyacentes; a menudo inútil en los benchmarks de 2026. |
| Semantic chunking | Chunking inteligente | Dividir donde cae la similitud de embeddings entre frases adyacentes. |
| Parent-document | Recuperación a dos niveles | Recuperar hijos pequeños, devolver padres más grandes. |
| Late chunking | Chunking después del embedding | Generar el embedding del documento completo a nivel de tokens y agruparlo en vectores por chunk. |
| Contextual retrieval | El truco de Anthropic | Resumen generado por un LLM antepuesto a cada chunk antes de indexar. |
| Context cliff | El muro de los 2500 tokens | Caída de calidad observada alrededor de los 2500 tokens de contexto en RAG (enero de 2026). |

## Lecturas adicionales

- [Yepes et al. / LangChain — documentación de Recursive Character Splitting](https://python.langchain.com/docs/how_to/recursive_text_splitter/) — el valor por defecto en producción.
- [Vectara (2024, NAACL 2025). Análisis de configuraciones de chunking](https://arxiv.org/abs/2410.13070) — el chunking importa tanto como la elección del modelo de embeddings.
- [Jina AI — Late Chunking in Long-Context Embedding Models (2024)](https://jina.ai/news/late-chunking-in-long-context-embedding-models/) — el paper del late chunking.
- [Anthropic — Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval) — mejora del 35-50% en la recuperación con prefijos de contexto generados por LLM.
- [Benchmark de NVIDIA 2026 sobre tamaño de chunk — resumen de Premai](https://blog.premai.io/rag-chunking-strategies-the-2026-benchmark-guide/) — tamaño de chunk según el tipo de consulta.