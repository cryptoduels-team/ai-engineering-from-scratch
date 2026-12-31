# Un agente profundo con un subagente y archivos

Un agente `create_deep_agent` sobre un modelo local. Planea con una lista de tareas, escribe un archivo en su sistema de archivos virtual, envía el archivo a un subagente `editor` para que lo revise, e informa el texto final. Un callback registra los tokens de cada llamada al modelo, para el agente principal y para el subagente.

Este código es nuestro. El repositorio del curso de Deep Agents no tiene licencia, así que aquí no se copia nada de él.

## Qué usa

- `deepagents` 0.7.38, con `ChatOllama` y `qwen3:8b`, temperature 0, seed 42, razonamiento desactivado, `num_ctx=16384`.
- Un subagente, `editor`, dado como un diccionario `SubAgent` con su propio prompt de sistema y el mismo modelo.
- `TodoListMiddleware`, que `create_deep_agent` omite en 0.7.
- El backend por defecto, así los archivos viven en el canal `files` del estado, e `InMemorySaver`.
- Un callback que lee `usage_metadata` y los metadatos `lc_agent_name` de cada llamada al modelo.

## Archivos

- `deep_agent.py`: el agente, la tarea y el callback de tokens.
- `run.sh`: una ejecución.

## Ejecutar

```bash
./run.sh
```

`run.sh` usa `capture/.venv` y Ollama en `127.0.0.1:11434` con `qwen3:8b`. La ejecución grabada está en `capture/lab/deep-agent/`: `run.log`, y `run.jsonl` con una fila para la ejecución y una fila por cada llamada al modelo.
