# Un agente de retrieval sobre un corpus local

> Un agente de retrieval tiene dos partes que fallan por separado: el retriever encuentra el pasaje correcto o no, y el modelo llama al retriever o no, así que prueba cada una.

Tu equipo quiere respuestas de sus propios documentos, con el archivo nombrado después de cada afirmación. Construyes un vector store y le das al agente una herramienta de búsqueda. Las primeras respuestas se ven bien. Luego alguien pregunta algo que un documento responde palabra por palabra, y el agente dice que los documentos no lo cubren.

Al terminar esta sección puedes construir un agente de retrieval sobre un modelo de embeddings local y registrar la source de cada respuesta. También puedes decir si una respuesta incorrecta vino del retriever o del modelo.

## Lo que construye la demo

El corpus son seis archivos de lecciones de este repositorio, sobre embeddings, RAG, LangGraph, frameworks de agentes y ejecución durable. Sostienen unos 89,600 caracteres. El repositorio tiene licencia MIT, así que la demo lee los archivos donde están, y registra su SHA-256.

La demo aplica estas secciones:

- [Embeddings, splitters, vector stores y retrievers](#s-embeddings-splitters-vector-stores-and-retrievers): el splitter, el store y `create_retriever_tool`.
- [Herramientas, ToolRuntime y errores de herramienta](#s-tools-toolruntime-and-tool-errors): el modelo solo ve el contenido de un `ToolMessage`, así que la path del archivo entra en ese texto.
- [El system prompt](#s-the-system-prompt): la regla de citar cada afirmación, y de decir cuándo las lecciones no cubren una pregunta.

## El pipeline

`nomic-embed-text` espera un prefijo de tarea en cada texto: `search_document:` para un pasaje y `search_query:` para una pregunta. `OllamaEmbeddings` envía cada texto tal como lo recibe {{code langchain_ollama/embeddings.py}}, así que la demo lo envuelve:

```listing
title: el wrapper de embeddings
source: capture/demos/retrieval-agent/retrieval_agent.py
lang: python
---
class NomicEmbeddings(Embeddings):
    def __init__(self, model="nomic-embed-text"):
        self.inner = OllamaEmbeddings(model=model)

    def embed_documents(self, texts):
        return self.inner.embed_documents([f"search_document: {t}" for t in texts])

    def embed_query(self, text):
        return self.inner.embed_query(f"search_query: {text}")
```

El splitter corta los archivos en chunks de a lo más 1,000 caracteres con 150 de overlap. `add_start_index=True` conserva el offset de cada chunk, así que un hit nombra un lugar dentro de un archivo. El store es `InMemoryVectorStore`, reconstruido en cada run.

La herramienta viene de `create_retriever_tool`. Su document prompt escribe la path entre corchetes delante de cada pasaje. Con `content_and_artifact`, los documentos también se quedan en el mensaje como su artifact, así que el script puede comprobar cada cita contra lo que devolvió la búsqueda:

```listing
title: el retriever como herramienta
source: capture/demos/retrieval-agent/retrieval_agent.py
lang: python
---
    retriever = store.as_retriever(search_kwargs={"k": 4})
    search = create_retriever_tool(
        retriever,
        "search_lessons",
        "Search the engineering lessons. Returns the four best passages, each with its source path.",
        document_prompt=PromptTemplate.from_template("[{source}]\n{page_content}"),
        response_format="content_and_artifact",
    )
    agent = create_agent(model(), tools=[search], system_prompt=SYSTEM_PROMPT)
```

Antes de cada run del agente, el script busca en el store él mismo e imprime los cuatro hits mejores. Esa línea muestra al retriever solo, independientemente de lo que haga luego el modelo.

## El run registrado

La demo hace cinco preguntas. Cuatro tienen una respuesta en un archivo de lección, y una, sobre qué GPU comprar, no tiene ninguna. Corre una vez con Qwen3 4B y una vez con Qwen3 8B.

El split dio 122 chunks, y embedearlos tomó 2.2 s. Para la pregunta sobre Matryoshka embeddings, el primer hit fue el archivo correcto. Qwen3 8B buscó, respondió y citó ese archivo:

```listing
title: una pregunta, Qwen3 8B
source: capture/lab/retrieval-agent/run-8b.log
lang: text
---
== matryoshka: How much storage does Matryoshka truncation from 1536 to 256 dimensions save, and what does it cost in accuracy?
  top-4      0.791  phases/11-llm-engineering/04-embeddings/docs/en.md @ 12305
  top-4      0.664  phases/11-llm-engineering/06-rag/docs/en.md @ 4675
  top-4      0.658  phases/11-llm-engineering/04-embeddings/docs/en.md @ 21476
  top-4      0.654  phases/11-llm-engineering/04-embeddings/docs/en.md @ 12982
  search     Matryoshka truncation from 1536 to 256 dimensions
  returned   11-llm-engineering/04-embeddings, 11-llm-engineering/06-rag, 11-llm-engineering/04-embeddings, 11-llm-engineering/04-embeddings
  answer     Requesting 256 dimensions instead of 1536 cuts storage by 6x with roughly 3-5% accuracy loss on MTEB benchmarks [phases/11-llm-engineering/04-embeddings/docs/en.md].
  cited      phases/11-llm-engineering/04-embeddings/docs/en.md
  check      cited an expected source: True; every citation was returned by a search: True
  model calls 2, prompt tokens 1802, 10.3 s
```

Qwen3 4B recibió los mismos cuatro hits mejores, porque el retriever no depende del modelo de chat. Nunca llamó la herramienta:

```listing
title: la misma pregunta, Qwen3 4B
source: capture/lab/retrieval-agent/run-4b.log
lang: text
note: Los cuatro hits mejores están cortados. Son los mismos que en el run de Qwen3 8B.
---
== matryoshka: How much storage does Matryoshka truncation from 1536 to 256 dimensions save, and what does it cost in accuracy?
…
  answer     The lessons do not cover the topic of Matryoshka truncation, storage savings, or accuracy costs. Therefore, the lessons do not cover it [none].
  cited      nothing
  check      cited an expected source: False; every citation was returned by a search: True
  model calls 1, prompt tokens 291, 0.9 s
```

## Lo que muestra el run

**Medimos** un run de cada modelo en el Mac, Apple M1 Max, 10 cores, 64 GiB, con Ollama 0.31.1 y cinco preguntas por modelo.

| Pregunta | El top hit es el archivo correcto | Qwen3 4B | Qwen3 8B |
|---|---|---|---|
| un campo con un reducer | sí | sin búsqueda, dijo que no está cubierto | sin búsqueda, dijo que no está cubierto |
| Matryoshka truncation | sí | sin búsqueda, dijo que no está cubierto | buscó, citó el archivo correcto |
| reliability decay | sí | sin búsqueda, dijo que no está cubierto | buscó, citó el archivo correcto |
| la clave de un checkpoint | sí | sin búsqueda, dijo que no está cubierto | buscó, citó el archivo correcto |
| qué GPU comprar | no está en el corpus | dijo que no está cubierto | dijo que no está cubierto |

El retriever puso el archivo correcto primero en las cuatro preguntas que el corpus responde. Los fallos son todos resultados del modelo. Qwen3 4B respondió cada pregunta desde su propia lectura del prompt y nunca llamó `search_lessons`. Qwen3 8B se saltó la búsqueda una vez, en la pregunta del reducer. Cada cita que escribió cualquiera de los dos modelos fue un archivo que una búsqueda había devuelto en ese run.

Así que cuando una respuesta dice que los documentos no cubren una pregunta, comprueba la traza en busca de una llamada a herramienta antes de afinar el retriever. Un run sin búsqueda es un problema del modelo. Un run con búsqueda y los pasajes incorrectos es un problema del retriever.

```takeaways
- Pon la path del archivo en el texto de cada pasaje, porque el modelo solo ve ese texto.
- Conserva los documentos como el artifact, y comprueba cada cita contra ellos.
- Registra los top hits del retriever al lado de cada respuesta, para poder probarlo solo.
- Busca una llamada a herramienta antes de afinar chunks o embeddings.
- Agrega los prefijos de tarea que espera tu modelo de embeddings.
```

Sources: capture/demos/retrieval-agent/retrieval_agent.py, capture/demos/retrieval-agent/run.sh, capture/demos/retrieval-agent/README.md; capture/lab/retrieval-agent/run-4b.log, capture/lab/retrieval-agent/run-8b.log, capture/lab/retrieval-agent/run-4b.jsonl, capture/lab/retrieval-agent/run-8b.jsonl, capture/lab/retrieval-agent/corpus.txt, capture/lab/summary/demos-mac.json; libs/core/langchain_core/tools/retriever.py at langchain-core 1.8.0; langchain_ollama/embeddings.py at langchain-ollama 1.1.0.