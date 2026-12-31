# Agente de recuperación sobre un corpus local

Un agente `create_agent` que responde preguntas a partir de seis archivos de lección de este repositorio, y cita el archivo de cada afirmación.

## El corpus

Seis archivos de lección `docs/en.md` de `phases/`, sobre embeddings, RAG, LangGraph, marcos de agentes y ejecución durable. Forman parte de este repositorio, que tiene licencia MIT, así que el corpus no necesita copia. `run.sh` registra el SHA-256 de cada archivo en `capture/lab/retrieval-agent/corpus.txt`.

## El pipeline

- `RecursiveCharacterTextSplitter` con `chunk_size=1000`, `chunk_overlap=150` y `add_start_index=True`.
- `OllamaEmbeddings` con `nomic-embed-text`, envuelto para añadir los prefijos `search_document:` y `search_query:` que el modelo espera.
- `InMemoryVectorStore`, reconstruido en cada ejecución.
- `create_retriever_tool` con `k=4`, un prompt de documento que pone la ruta de origen delante de cada pasaje, y `response_format="content_and_artifact"`.

Antes de cada ejecución del agente, el script también busca directamente en el almacén e imprime los cuatro pasajes principales. Esa línea muestra qué devuelve el retriever, haga lo que haga después el modelo.

## Archivos

- `retrieval_agent.py`: el pipeline, el agente y cinco preguntas. Una pregunta está fuera del corpus.
- `run.sh`: ejecuta el agente una vez con cada modelo.

## Ejecutar

```bash
./run.sh
```

`run.sh` usa `capture/.venv` y Ollama en `127.0.0.1:11434` con `nomic-embed-text`, `qwen3:4b-instruct-2507-q4_K_M` y `qwen3:8b`. La ejecución grabada está en `capture/lab/retrieval-agent/`.
