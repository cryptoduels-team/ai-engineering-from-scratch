# Embeddings, splitters, vector stores y retrievers

> Las interfaces de retrieval viven en `langchain-core`, los splitters en `langchain-text-splitters`, y cada store en un paquete partner, y un agente llega a un retriever a través de una herramienta.

Copias un ejemplo de retrieval de 2024. Importa `RetrievalQA` de `langchain.chains` y un vector store de `langchain_community.vectorstores`. El primer import falla en el pin, y el segundo viene de un paquete en sunset.

Al terminar esta sección puedes decir qué paquete tiene cada pieza de un pipeline de retrieval en el pin. También puedes construir el pipeline sin conexión y dárselo a un agente como una herramienta.

## Dónde vive cada pieza

**Retriever:** un objeto con `invoke(query)` que devuelve una lista de objetos `Document`. Su clase base es `BaseRetriever` en `langchain-core`.

El namespace 0.x tenía loaders, splitters, stores y chains en un solo paquete. En el pin están repartidos en cinco lugares:

| Pieza | Paquete en el pin | Qué hay ahí |
|---|---|---|
| `Embeddings`, `VectorStore`, `BaseRetriever`, `Document` | `langchain-core` 1.8.0 | las clases base, `InMemoryVectorStore`, `DeterministicFakeEmbedding`, `create_retriever_tool`, y la API de indexación |
| `init_embeddings` | `langchain` 1.5.0 | un string de modelo como `openai:text-embedding-3-small` a un objeto de embeddings |
| text splitters | `langchain-text-splitters` 1.1.3 | `RecursiveCharacterTextSplitter`, `CharacterTextSplitter`, y splitters para Markdown, HTML, código y JSON |
| un store o un modelo de embeddings real | un paquete partner | como `langchain-chroma`, `langchain-qdrant`, `langchain-openai` y `langchain-ollama` |
| `MultiQueryRetriever`, `RetrievalQA`, `CacheBackedEmbeddings` | `langchain-classic` 1.0.8 {{code libs/langchain/pyproject.toml}} | las chains y los retrievers viejos, conservados para la migración |

Las clases base están en core {{code libs/core/langchain_core/retrievers.py}}. `InMemoryVectorStore` guarda los vectores en un dict y los puntúa con similitud coseno en NumPy {{code libs/core/langchain_core/vectorstores/in_memory.py}}. `langchain.embeddings` exporta solo `Embeddings` e `init_embeddings`, y su docstring dice que los otros módulos de embeddings se movieron a `langchain-classic` {{code libs/langchain_v1/langchain/embeddings/__init__.py}}. Las release notes de v1 listan los retrievers viejos entre los moved {{docs oss/python/releases/langchain-v1}}.

PyPI lista `langchain-community` 0.4.2 como su último release, y su repositorio está archivado {{site pypi.org/project/langchain-community}}. La mayoría de los loaders y stores de los años 0.x venía de ahí. Los paquetes de Chroma y Qdrant viven en el repositorio principal, bajo `libs/partners`, y cada uno tiene su propia versión. Para cualquier otro store, busca un paquete partner antes de instalar el community.

La documentación no tiene una página de retrieval en la pestaña de LangChain. La entrada de Retrieval de la navegación abre una página de Deep Agents {{docs oss/python/deepagents/retrieval}}. Esa página nombra dos estilos: un paso fijo de retrieve-then-answer, y un agente que decide cuándo buscar. El tutorial de semantic search construye el pipeline de esta sección paso a paso {{docs oss/python/langchain/knowledge-base}}.

## El pipeline en el capture kit

[La figura](#fig-7-1) muestra el pipeline del kit. Corre en index time una vez, y el agente lo usa en query time en cada llamada a herramienta.

```figure
id: fig-7-1
kind: flow
title: index time y query time de la captura de retrieval
claim: Tres archivos se vuelven siete chunks y siete vectores una vez, y luego cada llamada a search_docs pide a un retriever que busca en el mismo store en memoria.
caption: Lee la fila de arriba de izquierda a derecha para el index time, y luego la fila de abajo para una llamada a herramienta. El paquete de cada pieza está debajo de su caja. De capture/out/39-retrieval.txt y capture/s_integrations.py.
```

### El splitter

**Text splitter:** un objeto que corta un documento en chunks de a lo más `chunk_size` caracteres, con `chunk_overlap` caracteres repetidos entre dos chunks.

`RecursiveCharacterTextSplitter` intenta cortar primero en saltos de párrafo, luego en saltos de línea, y luego en espacios. El kit corta tres archivos cortos con un tamaño de 80 y un overlap de 20:

```listing
title: los dos primeros chunks de checkpoints.md
source: capture/out/39-retrieval.txt
lang: json
note: Dos de los siete chunks. El overlap es las palabras keeps it in a.
---
  {
    "source": "checkpoints.md",
    "chars": 77,
    "text": "A checkpointer saves graph state after each step. InMemorySaver keeps it in a"
  },
  {
    "source": "checkpoints.md",
    "chars": 75,
    "text": "keeps it in a dict. SqliteSaver writes it to a file, so a thread survives a"
  },
```

El splitter corta en un espacio, así que un chunk termina a mitad de una frase. El primer chunk se detiene en `in a`, y el siguiente repite esas palabras. Cada chunk conserva la metadata `source` de su archivo, porque el kit se la pasó a `create_documents`.

### El modelo de embeddings

**Modelo de embeddings:** un objeto con `embed_query` y `embed_documents` que convierte texto en un vector de números.

El kit usa `OllamaEmbeddings(model="nomic-embed-text")` de `langchain-ollama`, en el servidor Ollama del guest del servidor x86. El modelo de embeddings es un modelo real, así que los archivos que lo usan son archivos registrados, con el modelo en la línea debajo del título.

```listing
title: un vector de nomic-embed-text
source: capture/out/39-retrieval.txt
lang: json
---
{
  "dims": 768,
  "first 4": [
    0.051004,
    -0.024986,
    -0.178736,
    0.040572
  ],
  "repeat equal": true,
  "other text equal": false
}
```

Cada vector tiene 768 números. El mismo texto dio el mismo vector dos veces en el run, y otro texto dio otro vector. `run.py --check` no compara estos números, porque un modelo los hizo. Comprueba que el archivo tenga su línea de modelo y los strings que lista `expect.py`.

### El vector store

`add_documents` con ids explícitos guarda los siete chunks como `doc-0` a `doc-6`. `similarity_search_with_score` devuelve pares de un documento y un score. Una query que es el texto exacto de un chunk puntúa 1.0:

```listing
title: una búsqueda con el texto exacto del primer chunk
source: capture/out/39-retrieval.txt
lang: json
note: La línea de la query, y luego el primer hit. El segundo hit está cortado.
---
query 'A checkpointer saves graph state after each step. InMemorySaver keeps it in a':
[
  {
    "id": "doc-0",
    "source": "checkpoints.md",
    "score": 1.0,
…
```

El siguiente hit, `doc-2`, puntuó 0.556317. Es el último chunk del mismo archivo. Una query con otras palabras, `Where does long-term memory live?`, devolvió `doc-3`, el primer chunk de `stores.md`, con 0.683653, y `doc-1` de `checkpoints.md` con 0.455558. La query `What does a checkpointer do?` devolvió `doc-0` con 0.68785, y `doc-2` con 0.507239.

`InMemoryVectorStore` toma una función de Python como su `filter`. El kit conservó solo los chunks de `stores.md` y got `doc-3` y `doc-4`. Un store partner toma su propia sintaxis de filter, así que un filter no se mueve de un store a otro. `delete(["doc-0"])` quitó el primer chunk, y `get_by_ids` devolvió entonces solo `doc-1`. `max_marginal_relevance_search` para `memory` devolvió `doc-3` y `doc-2`.

## Un retriever como herramienta

**Vector store retriever:** el retriever que devuelve `as_retriever()`. Corre una búsqueda en el store con los `search_kwargs` que le diste.

`create_agent` no tiene parámetro de retrieval. Le das al agente una herramienta, y la herramienta llama al retriever. El kit envuelve el retriever en un `@tool` plano:

```listing
title: el retriever y la herramienta
source: capture/s_integrations.py
lang: python
---
    retriever = store.as_retriever(search_kwargs={"k": 1})

    @tool
    def search_docs(query: str) -> str:
        """Search the local corpus."""
        return "\n".join(f"[{d.metadata['source']}] {d.page_content}" for d in retriever.invoke(query))
```

El kit le pidió a Qwen3 4B `What does a checkpointer do?`. El modelo llamó `search_docs` una vez con esa pregunta, y la herramienta devolvió un chunk con su source entre corchetes:

```listing
title: la llamada a herramienta y su resultado
source: capture/out/47-retrieval-agent.txt
lang: json
note: Solo el ToolMessage. La llamada a modelo antes y la respuesta después están cortadas.
---
    "type": "ToolMessage",
    "content": "[checkpoints.md] A checkpointer saves graph state after each step. InMemorySaver keeps it in a",
    "name": "search_docs",
    "id": "<uuid-3>",
    "tool_call_id": "<uuid-2>",
    "status": "success"
```

El retriever devolvió el chunk 0 de 7, el primer chunk de `checkpoints.md`, que responde la pregunta. El modelo respondió desde él: `A checkpointer saves the graph state after each step. For example, the InMemorySaver keeps the state in memory.`. Con `k=1` el modelo vio un chunk. El chunk se detiene en `keeps it in a`, y las palabras `dict` y `SqliteSaver` están en `doc-1`, que el modelo no recibió. Así que la respuesta es correcta, y solo es tan completa como el chunk único.

Pon la source en el texto del resultado. El modelo solo ve el contenido del `ToolMessage`, así que puede citar un archivo solo cuando la herramienta escribe el nombre en ese texto. Core también tiene `create_retriever_tool`, que construye el mismo tipo de herramienta desde un retriever, un nombre y una descripción {{code libs/core/langchain_core/tools/retriever.py}}. Con `response_format="content_and_artifact"`, también conserva los documentos como el artifact del mensaje.

El index time y el query time hacen trabajos distintos. El kit embeddeada cada chunk una vez, antes de que el agente corra. Cada llamada a herramienta embeddea solo la query. Un store que persiste, como un store partner con servidor, conserva el trabajo de index time entre reinicios. `InMemoryVectorStore` lo pierde cuando el proceso termina.

```takeaways
- Importa las clases base de retrieval desde langchain_core y los splitters desde langchain_text_splitters.
- Busca un paquete partner para tu store antes de instalar langchain-community.
- Dale a un agente un retriever a través de una herramienta, con la source escrita en el texto del resultado.
- Lee qué chunk devolvió el retriever antes de juzgar la respuesta del modelo.
- Embeddea el corpus una vez en index time, fuera del run del agente.
```

Sources: capture/s_integrations.py, capture/out/39-retrieval.txt, capture/out/47-retrieval-agent.txt; libs/core/langchain_core/retrievers.py, libs/core/langchain_core/vectorstores/in_memory.py, libs/core/langchain_core/vectorstores/base.py, libs/core/langchain_core/tools/retriever.py, libs/langchain_v1/langchain/embeddings/__init__.py, and libs/partners at langchain==1.5.0; libs/partners/ollama/langchain_ollama/embeddings.py at langchain-ollama 1.1.0; docs.langchain.com at docs commit 04d4d4a (oss/python/releases/langchain-v1, oss/python/deepagents/retrieval, oss/python/langchain/knowledge-base); the archived langchain-community repository, read 2026-11-14.