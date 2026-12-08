# Migración desde 0.x, y consejos desactualizados

> La mayoría del código 0.x se movió a `langchain-classic` o cambió de nombre, y el consejo viejo sobrevive en tutoriales, notebooks y algunas páginas de docs, así que comprueba cada import contra el pin.

Abres un proyecto de 2024. Importa `AgentExecutor` de `langchain.agents`, un loader de `langchain_community` y `MultiServerMCPClient` de `langchain_mcp_adapters`. En `langchain` 1.5.0 el primer import falla, el segundo viene de un paquete en sunset, y el tercero entra en conflicto con `langchain[mcp]`.

Al terminar esta sección puedes mover código 0.x a los nombres 1.x, y distinguir una página o un notebook desactualizado de uno actual.

## La ventana de soporte

LangChain 0.3 está en mantenimiento hasta diciembre de 2026, según la release policy {{docs oss/python/release-policy}}. La línea aún recibe releases: `langchain` 0.3.30 y `langchain-core` 0.3.86 llegaron el 2026-05-07, por las fechas de release en PyPI. `langchain` 0.3.30 lleva el hardening de `loads` y `dumps`. `langchain-core` 0.3.86 corrige un path traversal, CVE-2026-34070. Así que el código 0.3 corre hoy, y sus fixes de seguridad terminan después de 2026.

La misma policy dice que un upgrade menor dentro de 1.x no rompe nada. Dos releases menores cambiaron lo que debe hacer un upgrader. `langchain` 1.5.0 subió el piso de Python a 3.11, como muestra [la sección 3.1](#s-install-and-the-package-map). `langchain-core` 1.7.0 cambió los argumentos de llamadas a herramienta en stream de snapshots a slices, por las release notes de `langchain-core` 1.7.0. Fija las versiones en un lockfile, y lee el changelog de cada menor antes de subirla.

| Línea de paquete | Python mínimo |
|---|---|
| 0.3 | 3.9 |
| `langchain` 1.0 a 1.4, `langchain-core` 1.0 a 1.7, por los metadatos de PyPI {{site pypi.org/project/langchain}} | 3.10 |
| `langchain` 1.5.0, `langchain-core` 1.8.0, `langchain-openai` 1.8.0 y `deepagents` 0.7.38 | 3.11 |
| `langchain-anthropic` 1.7.10 y `langchain-ollama` 1.1.0 | 3.10 |
| `langgraph` 1.2.22, sus checkpointers y `langsmith` 0.14.17 | 3.10 |

## Imports que se movieron

| Import 0.x | En el pin | Sección |
|---|---|---|
| `from langchain.chains import LLMChain` | `langchain_classic.chains`, deprecado desde 0.1.17 con remoción en 2.0.0 {{code libs/langchain/langchain_classic/chains/llm.py}} | [3.1](#s-install-and-the-package-map) |
| `from langchain.agents import AgentExecutor, initialize_agent` | `langchain_classic.agents`, y `initialize_agent` está deprecado. Los agentes nuevos usan `langchain.agents.create_agent` | [4.1](#s-create-agent-and-the-graph-it-builds) |
| `from langchain import hub` | `langchain_classic.hub`, y su push y pull están deprecados a favor del SDK de LangSmith {{code libs/langchain/langchain_classic/hub.py}} | [3.5](#s-the-system-prompt) |
| `langchain.retrievers.MultiQueryRetriever`, `RetrievalQA` | `langchain-classic`. `BaseRetriever` se queda en `langchain_core.retrievers` | [7.1](#s-embeddings-splitters-vector-stores-and-retrievers) |
| `langchain_community.*` | en sunset en 0.4.2, con un repositorio archivado. Usa el paquete del proveedor donde exista | [3.1](#s-install-and-the-package-map) |
| `from langchain_mcp_adapters.client import MultiServerMCPClient` | `langchain.mcp.MCPAdapter`, en beta, instalado con `langchain[mcp]` | [7.3](#s-mcp-with-langchain-mcp) |
| `from langgraph.prebuilt import create_react_agent` | `langchain.agents.create_agent`. La función vieja aún importa y avisa | [4.1](#s-create-agent-and-the-graph-it-builds) |
| `from langgraph.checkpoint.memory import MemorySaver` | `InMemorySaver`. `MemorySaver` queda como alias {{code libs/checkpoint/langgraph/checkpoint/memory/__init__.py}} | [5.2](#s-checkpointers-and-threads) |
| `from langgraph.errors import NodeInterrupt` | `langgraph.types.interrupt`, y reanuda con `Command(resume=...)` | [6.4](#s-interrupt-and-resume) |
| `from langgraph.constants import Send` | `from langgraph.types import Send` | [6.2](#s-edges-send-and-command) |

El repositorio del SDK de LangSmith también se movió, a `langchain-ai/langsmith-python`. El nombre del paquete `langsmith` no cambió.

## De create_react_agent a create_agent

La guía de migración del release v1 lista cada argumento que cambió {{docs oss/python/migrate/langchain-v1}}. Comprobamos cada fila contra el código en el pin.

| `create_react_agent` | `create_agent` |
|---|---|
| `prompt=` | `system_prompt=`, un string o un `SystemMessage` |
| un `prompt` callable | el middleware `@dynamic_prompt` |
| `pre_model_hook`, `post_model_hook` | middleware `before_model` y `after_model` |
| un estado Pydantic o dataclass | un `TypedDict` que extiende `AgentState`, a través de `state_schema` |
| un modelo elegido por un callable | middleware `wrap_model_call` con `request.override(model=...)` |
| un modelo con `bind_tools` ya llamado | no está en la signature, que toma un string o un chat model, y no se comprueba. Pasa el modelo plano y las herramientas |
| `ToolNode(handle_tool_errors=...)` | `ToolErrorMiddleware(on_error)`, o middleware `wrap_tool_call` |
| `response_format` en un nodo final extra | salida estructurada en el bucle principal, con `ToolStrategy`, `ProviderStrategy` o `AutoStrategy` |
| el nombre de nodo `agent` en un stream | `model` |
| datos estáticos en `config["configurable"]` | `context=` en `invoke`, tipado por `context_schema` |
| el límite de recursión de LangGraph | 9999 steps, fijado por `create_agent` {{code libs/langchain_v1/langchain/agents/factory.py}} |

[La sección 4.1](#s-create-agent-and-the-graph-it-builds) muestra el grafo que construye `create_agent`, y [la sección 4.5](#s-middleware-hooks-and-their-order) muestra los hooks que reemplazan a los viejos.

## Nombres de LangGraph que cambiaron

Dos deprecations aparecen en el kit como warnings. La primera viene de un run de grafo con el argumento viejo `checkpoint_during`:

```listing
title: checkpoint_during en el pin
source: capture/out/31-durability.txt
lang: text
---
warning LangGraphDeprecatedSinceV10: `checkpoint_during` is deprecated and will be removed. Please use `durability` instead. Deprecated in LangGraph V1.0 to be removed in V2.0.
```

La segunda viene de leer el output de `invoke(version="v2")` como un dict:

```listing
title: una lectura de dict de GraphOutput
source: capture/out/24-stream-v2.txt
lang: text
---
warning LangGraphDeprecatedSinceV11: Accessing GraphOutput via `result[key]` is deprecated. Use `result.value` to access the output value directly, or `result.interrupts` for interrupts. Deprecated in LangGraph V1.1 to be removed in V3.0.
```

Tres cambios más no traen warning, y el código viejo los lee mal:

- **El límite de recursión.** Un consejo viejo nombra 25. En el pin, un `StateGraph` se detiene en 10007 steps y `create_agent` en 9999. [La sección 6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) da ambos.
- **`Interrupt`.** Los campos `ns`, `when` y `resumable` se fueron, y `interrupt_id` cedió su lugar a `id` en 0.6.0 {{code libs/langgraph/langgraph/types.py}}.
- **Deep Agents 0.7.0.** `create_deep_agent` ya no agrega `TodoListMiddleware`, así que `write_todos` no es una herramienta por defecto. [La sección 7.4](#s-deep-agents-0-7) muestra el conjunto de herramientas por defecto.

## Páginas desactualizadas en las docs

El sitio de las docs sirve su rama principal, así que la mayoría de las páginas describe el pin o un estado más nuevo. Buscamos en cada página de docs que guardamos nombres viejos, como `AgentExecutor`, `initialize_agent`, `create_react_agent`, `MultiServerMCPClient` y `LangGraph Platform`. Los dos primeros y los nombres viejos de la plataforma no tuvieron hit. Los otros aparecieron solo en páginas de migración y de release, que es donde pertenecen.

Estas páginas aún enseñan un estado más viejo en el commit de docs `04d4d4a`. Cada una tiene una entrada en el registro de conflictos de este manual.

| Página | Qué está desactualizado | Conflicto |
|---|---|---|
| `oss/python/langchain/install` y `oss/python/release-policy` | Python 3.10 como piso | D101 |
| `oss/python/releases/langchain-v1` | la lista de proveedores con content blocks, y la tabla de namespaces sin `langchain.mcp` | D117 |
| ambas páginas de release v1 | un link para `create_react_agent` que va a la función del mismo nombre en `langchain-classic` | D107 |
| `langsmith/faq` | una tabla que llama a los checkpointers código community y al streaming básico | D108 |
| `langsmith/manage-prompts-programmatically` | el hub a través de `langchain_classic` y un prompt piping a un modelo | D113 |
| `langsmith/trace-with-langchain` | una chain LCEL como primer ejemplo | D114 |
| `oss/python/deepagents/overview` | planificación nombrada como defecto en su primer párrafo | D109 |
| `oss/python/langgraph/local-server` | el nombre viejo LangGraph Studio | D116 |

## Notebooks y tutoriales viejos

Un notebook o un tutorial corre sobre las versiones que su autor fijó. Un piso como `langchain>=0.3.9` deja que pip instale 1.5.0, así que el código corre entonces sobre una línea que su autor nunca probó. Lee el lockfile primero, y luego corre el código con los warnings a la vista. La tabla de imports moved de arriba da el fix para cada nombre viejo.

Dos de esos nombres viejos aún importan en el pin y avisan. `NodeInterrupt` avisa que está deprecado y apunta a `interrupt` {{code libs/langgraph/langgraph/errors.py}}. Un import de `Send` desde `langgraph.constants` avisa y apunta a `langgraph.types` {{code libs/langgraph/langgraph/constants.py}}.

El `interrupt_before` estático en `compile` no está desactualizado, porque `compile` aún lo acepta {{code libs/langgraph/langgraph/graph/state.py}}. Enseña `interrupt()` primero, y conserva `interrupt_before` para debugging.

```takeaways
- Fija cada paquete en un lockfile antes de mover código 0.x.
- Importa chains legacy desde langchain_classic solo mientras las reemplazas con create_agent.
- Renombra prompt a system_prompt, y mueve los hooks a middleware.
- Corre con los warnings a la vista, y corrige cada warning LangGraphDeprecatedSinceV10 y V11.
- Comprueba la versión a la que un notebook fue fijado antes de copiar su código.
- Lee el changelog de cada release menor antes de subirla.
```

Sources: capture/out/31-durability.txt, capture/out/24-stream-v2.txt; libs/langchain/langchain_classic/chains/llm.py, libs/langchain/langchain_classic/hub.py, libs/langchain/langchain_classic/agents/initialize.py, and libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0; libs/langgraph/langgraph/types.py, libs/langgraph/langgraph/errors.py, libs/langgraph/langgraph/constants.py, libs/langgraph/langgraph/graph/state.py, libs/prebuilt/langgraph/prebuilt/chat_agent_executor.py, and libs/checkpoint/langgraph/checkpoint/memory/__init__.py at langgraph 1.2.22; the GitHub releases langchain==0.3.30, langchain-core==0.3.86, langchain-core==1.7.0, langchain==1.5.0, and deepagents==0.7.0; docs.langchain.com at docs commit 04d4d4a (oss/python/migrate/langchain-v1, oss/python/migrate/langgraph-v1, oss/python/release-policy, oss/python/releases/changelog, and the pages in the stale table).