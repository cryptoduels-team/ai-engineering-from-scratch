# Parámetros de create_agent

> `create_agent` en `langchain` 1.5.0 toma un modelo, herramientas y 13 parámetros keyword, y devuelve un grafo LangGraph compilado con un límite de recursión de 9999.

Las tablas dan cada parámetro, su tipo y su defecto en el pin, y lo que el código hace con él. Cada fila nombra la línea de `libs/langchain_v1/langchain/agents/factory.py` en `langchain==1.5.0` en su citation. [La sección 4.1](#s-create-agent-and-the-graph-it-builds) explica el grafo, y la última columna enlaza la sección que corre cada parámetro.

## La signature

Importa con `from langchain.agents import create_agent`. La función empieza en la línea 895, después de tres overloads tipados en las líneas 827, 849 y 873 {{code libs/langchain_v1/langchain/agents/factory.py:827-914}}. Los dos primeros parámetros son posicionales. Los otros son keyword only.

| Parámetro | Tipo | Defecto | Qué hace el código | Sección |
|---|---|---|---|---|
| `model` | `str` o `BaseChatModel` | obligatorio | Un string pasa por `init_chat_model` una vez, cuando se construye el agente {{code libs/langchain_v1/langchain/agents/factory.py:1050-1051}}. | [3.2](#s-init-chat-model-and-model-profiles) |
| `tools` | una secuencia de `BaseTool`, callables y dicts | `None` | Un dict es una herramienta del proveedor. Se liga al modelo y nunca corre en el nodo `tools` {{code libs/langchain_v1/langchain/agents/factory.py:1135-1139}}. | [3.4](#s-tools-toolruntime-and-tool-errors) |
| `system_prompt` | `str` o `SystemMessage` | `None` | Un string se vuelve un `SystemMessage` {{code libs/langchain_v1/langchain/agents/factory.py:1054-1059}}. Va primero en cada petición de modelo y no se guarda en el estado {{code libs/langchain_v1/langchain/agents/factory.py:1506-1507}}. | [3.5](#s-the-system-prompt) |
| `middleware` | una secuencia de `AgentMiddleware` | `()` | Dos instancias con un `name` lanzan `AssertionError` {{code libs/langchain_v1/langchain/agents/factory.py:1163-1165}}. Sus herramientas se unen a las tuyas {{code libs/langchain_v1/langchain/agents/factory.py:1092}}. | [4.5](#s-middleware-hooks-and-their-order) |
| `response_format` | `ToolStrategy`, `ProviderStrategy`, `AutoStrategy`, un tipo o un dict | `None` | Un schema plano se vuelve `AutoStrategy`, que elige una strategy en cada llamada a modelo {{code libs/langchain_v1/langchain/agents/factory.py:1412-1422}}. | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) |
| `state_schema` | una subclase de `AgentState` | `None` | Los schemas de middleware se mergearon primero y este schema mergea último, así que sus campos ganan {{code libs/langchain_v1/langchain/agents/factory.py:1229-1235}}. | [4.1](#s-create-agent-and-the-graph-it-builds) |
| `context_schema` | un tipo | `None` | Tipa el argumento `context` de una ejecución. Sin él, un dict `context` dio un warning de pydantic en nuestras ejecuciones. | [5.4](#s-stores-and-long-term-memory) |
| `checkpointer` | un `Checkpointer` | `None` | Se pasa a `compile`. Sin uno, una ejecución no conserva estado entre llamadas {{code libs/langchain_v1/langchain/agents/factory.py:1909-1916}}. | [5.2](#s-checkpointers-and-threads) |
| `store` | un `BaseStore` | `None` | Se pasa a `compile`, y se da a las herramientas como `runtime.store`. | [5.4](#s-stores-and-long-term-memory) |
| `interrupt_before` | una lista de nombres de nodo | `None` | Breakpoints estáticos antes de los nodos nombrados, pasados a `compile`. | [6.4](#s-interrupt-and-resume) |
| `interrupt_after` | una lista de nombres de nodo | `None` | Breakpoints estáticos después de los nodos nombrados, pasados a `compile`. | [6.4](#s-interrupt-and-resume) |
| `debug` | `bool` | `False` | Se pasa a `compile`. | [4.1](#s-create-agent-and-the-graph-it-builds) |
| `name` | `str` | `None` | Fija el nombre del grafo, el `name` de cada respuesta de modelo y `lc_agent_name` en la metadata de la ejecución {{code libs/langchain_v1/langchain/agents/factory.py:1510-1511}} {{code libs/langchain_v1/langchain/agents/factory.py:1904-1905}}. | [6.7](#s-subgraphs-and-multi-agent-patterns) |
| `cache` | un `BaseCache` de LangGraph | `None` | Un cache de nodo, pasado a `compile`. No es el cache de modelo de `set_llm_cache`. | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| `transformers` | una secuencia de factories de stream transformer | `None` | Se agregan después de `ToolCallTransformer`, `SubagentTransformer` y los transformers de cada middleware {{code libs/langchain_v1/langchain/agents/factory.py:1917-1924}}. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |

El docstring dice que `response_format` toma un `ToolStrategy`, un `ProviderStrategy` o una clase Pydantic. La signature también toma `AutoStrategy`, un dataclass, un `TypedDict` y un dict de JSON schema, y la captura `07-structured-output.txt` corre cada uno {{code libs/langchain_v1/langchain/agents/factory.py:901}}.

## El grafo que devuelve

El tipo de retorno es `CompiledStateGraph`. El código compila el grafo y luego le aplica un run config {{code libs/langchain_v1/langchain/agents/factory.py:1902-1925}}.

| Propiedad | Valor en el pin | De dónde viene |
|---|---|---|
| nodo de modelo | `model` | `graph.add_node("model", ...)` {{code libs/langchain_v1/langchain/agents/factory.py:1614}} |
| nodo de herramienta | `tools`, un `ToolNode`, presente solo con herramientas de cliente o un middleware `wrap_tool_call` | {{code libs/langchain_v1/langchain/agents/factory.py:1142-1151}} |
| nodos de middleware | `<name>.before_agent`, `<name>.before_model`, `<name>.after_model`, `<name>.after_agent` | la captura `09-middleware-order.txt` |
| `recursion_limit` | 9999 | {{code libs/langchain_v1/langchain/agents/factory.py:1902}} |
| metadata de la ejecución | `{"ls_integration": "langchain_create_agent"}` | {{code libs/langchain_v1/langchain/agents/factory.py:1903}} |
| `stream_mode` por defecto | `updates` | `StateGraph.compile` {{code libs/langgraph/langgraph/graph/state.py:1357}} |
| llamadas a herramienta paralelas | un `Send("tools", [tool_call])` por cada llamada pendiente, en un step | {{code libs/langchain_v1/langchain/agents/factory.py:2031-2032}} |
| salida del bucle | ninguna llamada a herramienta, o un nuevo `structured_response` | {{code libs/langchain_v1/langchain/agents/factory.py:2015-2036}} |

El nodo `tools` usa el error handler por defecto de `ToolNode`. Devuelve un mensaje para argumentos malos y lanza toda otra excepción {{code libs/prebuilt/langgraph/prebuilt/tool_node.py:391-399}}. [La sección 3.4](#s-tools-toolruntime-and-tool-errors) muestra ambos casos.

## El estado

`AgentState` es un `TypedDict` con tres claves {{code libs/langchain_v1/langchain/agents/middleware/types.py:351-372}}.

| Clave | Tipo | Notas |
|---|---|---|
| `messages` | una lista de mensajes con el reducer `add_messages` | obligatoria |
| `jump_to` | `"tools"`, `"model"` o `"end"` | privada y efímera. Un hook de nodo la fija para rutear la ejecución {{code libs/langchain_v1/langchain/agents/middleware/types.py:70}} |
| `structured_response` | tu schema | dejada fuera del input schema |

`InputAgentState` sostiene solo `messages`. `OutputAgentState` sostiene `messages` y `structured_response`.

## Argumentos de una ejecución

Los métodos de ejecución pertenecen al grafo compilado de `langgraph` 1.2.22. `invoke` y `stream` toman los mismos keywords, y `stream` también toma `subgraphs` {{code libs/langgraph/langgraph/pregel/main.py:2767-2783}} {{code libs/langgraph/langgraph/pregel/main.py:3948-3962}}.

| Argumento | Defecto | Notas | Sección |
|---|---|---|---|
| `input` | obligatorio | Un dict con `messages`, `None` para continuar desde un checkpoint, o un `Command` para reanudar. | [6.4](#s-interrupt-and-resume) |
| `config` | `None` | Sostiene `recursion_limit`, `max_concurrency`, `callbacks` y `configurable`, con `thread_id` dentro de `configurable`. | [5.2](#s-checkpointers-and-threads) |
| `context` | `None` | Datos estáticos para la ejecución, leídos como `runtime.context`. | [5.4](#s-stores-and-long-term-memory) |
| `stream_mode` | `values` para `invoke`, el defecto del grafo para `stream` | [La referencia de stream](#s-ref-stream-modes-and-event-types) lista cada mode. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| `durability` | `async` | `sync`, `async` o `exit` {{code libs/langgraph/langgraph/pregel/main.py:2715}}. | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| `interrupt_before`, `interrupt_after` | `None` | Breakpoints solo para esta ejecución. | [6.4](#s-interrupt-and-resume) |
| `subgraphs` | `False` | Solo `stream`. Cada chunk lleva entonces el namespace de su subgrafo. | [6.7](#s-subgraphs-and-multi-agent-patterns) |
| `version` | `v1` | `v2` da dicts `StreamPart`, y `invoke` devuelve un `GraphOutput`. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |

Sources: libs/langchain_v1/langchain/agents/factory.py, libs/langchain_v1/langchain/agents/middleware/types.py, and libs/langchain_v1/langchain/agents/structured_output.py at langchain==1.5.0; libs/langgraph/langgraph/pregel/main.py, libs/langgraph/langgraph/graph/state.py, and libs/prebuilt/langgraph/prebuilt/tool_node.py at langgraph 1.2.22; capture/out/05-agent-graph.txt, capture/out/06-agent-run.txt, capture/out/07-structured-output.txt, capture/out/09-middleware-order.txt.