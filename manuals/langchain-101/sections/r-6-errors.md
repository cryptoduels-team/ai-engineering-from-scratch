# Errores

> Cada error y warning de este manual tiene una clase, un paquete que lo lanza y una línea en el pin, y el texto de abajo está copiado de una captura.

Esta página es la búsqueda por clase. [Síntoma, causa, fix](#s-symptom-cause-fix) es la búsqueda por síntoma, con el fix para cada mensaje. Cada mensaje está copiado de un archivo de captura o de una grabación del lab. Una clase marcada "fuera de una captura" está copiada del código fuente. El texto entre corchetes angulares, como `<seconds>`, es una máscara del capture kit. Un mensaje largo está cortado después de su primera oración, y una línea cortada termina donde la captura continúa.

## langchain

| Clase | Mensaje | Dónde se lanza |
|---|---|---|
| `AssertionError` | `Please remove duplicate middleware instances.` | {{code libs/langchain_v1/langchain/agents/factory.py:1164}} |
| `ValueError` | `Unable to infer model provider for model='qwen3:4b'. Please specify 'model_provider' directly.` | {{code libs/langchain_v1/langchain/chat_models/base.py:641}} |
| `StructuredOutputValidationError`, fuera de una captura | `Failed to parse structured output for tool 'Answer': Failed to parse data to Answer: 1 validation error for Answer` | {{code libs/langchain_v1/langchain/agents/structured_output.py:62-104}} |
| `StructuredOutputValidationError` | `Failed to parse structured output for tool 'Answer': Native structured output expected valid JSON for Answer, but parsing failed` | {{code libs/langchain_v1/langchain/agents/structured_output.py:426}} |
| `MultipleStructuredOutputsError`, enviado al modelo como texto | `Error: Model incorrectly returned multiple structured responses (Answer, Refusal) when only one is expected.` | {{code libs/langchain_v1/langchain/agents/structured_output.py:43-57}} |
| `ValueError` | `Unsupported schema type: <class 'typing._UnionGenericAlias'>.` | {{code libs/langchain_v1/langchain/agents/structured_output.py:191}} |
| `ModelCallLimitExceededError` | `Model call limits exceeded: run limit (1/1)` | {{code libs/langchain_v1/langchain/agents/middleware/model_call_limit.py:60-63}} |
| `ToolCallLimitExceededError` | `Tool call limit reached: run limit exceeded (2/1 calls).` | {{code libs/langchain_v1/langchain/agents/middleware/tool_call_limit.py:97-105}} |
| `ValueError` | `ToolErrorMiddleware requires `, y luego los nombres de los dos handlers | {{code libs/langchain_v1/langchain/agents/middleware/tool_error.py:112}} |
| `ValueError` | `ProviderToolSearchMiddleware requires a provider with server-side tool search, but got 'ollama'; supported providers: anthropic, openai` | {{code libs/langchain_v1/langchain/agents/middleware/provider_tool_search.py:146-151}} |
| `PIIDetectionError` | `Detected 1 instance(s) of email in text content` | {{code libs/langchain_v1/langchain/agents/middleware/_redaction.py:29-42}} |
| `ValueError` | `Number of human decisions (1) does not match number of hanging tool calls (2).` | {{code libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py:822}} |
| `ValueError` | `MCP target 'server.py' is not a valid URL.` | {{code libs/langchain_v1/langchain/mcp/adapter.py:108}} |
| `NotImplementedError`, enviado al modelo como un `ToolMessage` de error después de `Error calling tool 'ask_legacy': ` | `This MCP server asked for input over the legacy server-initiated elicitation path, which interrupt-based elicitation cannot answer.` | {{code libs/langchain_v1/langchain/mcp/elicitation.py:236-242}} |

El texto de retry de `ToolStrategy` es la plantilla `Error: {error}\n Please fix your mistakes.` {{code libs/langchain_v1/langchain/agents/factory.py:128}}. El agente se lo envía al modelo como un `ToolMessage`, y el run continúa.

## langchain-core

| Clase | Mensaje | Dónde se lanza |
|---|---|---|
| `ModelRefusalError`, fuera de una captura | `Model refused to produce the requested output: I can't help with that.` | {{code libs/core/langchain_core/exceptions.py:137-154}} |
| `ValueError`, fuera de una captura | `No generations found in stream.` | {{code libs/core/langchain_core/language_models/chat_models.py:276}} |
| `NotImplementedError` | `stream_events(version='v2') is not supported.` | {{code libs/core/langchain_core/runnables/base.py:1818}} |
| `NotImplementedError`, texto vacío | lanzado por `bind_tools` en un fake chat model estándar | {{code libs/core/langchain_core/language_models/chat_models.py:2409-2426}} |

`ModelRefusalError` es una subclase de `ModelError` {{code libs/core/langchain_core/exceptions.py:73}}. `ModelRefusalMiddleware` lo lanza desde un bloque de rechazo {{code libs/langchain_v1/langchain/agents/middleware/model_refusal.py:27-30}}.

## langgraph

| Clase | Mensaje | Dónde se lanza |
|---|---|---|
| `GraphRecursionError` | `Recursion limit of 10007 reached without hitting a stop condition. You can increase the limit by setting the `, y luego `recursion_limit` y `config key.` | {{code libs/langgraph/langgraph/pregel/main.py:3119-3126}} |
| `InvalidUpdateError` | `At key 'value': Can receive only one value per step. Use an Annotated key to handle multiple values.` | {{code libs/langgraph/langgraph/channels/last_value.py:61}} |
| `ValueError` | `Checkpointer requires one or more of the following 'configurable' keys: thread_id, checkpoint_ns, checkpoint_id` | {{code libs/langgraph/langgraph/pregel/main.py:2701-2705}} |
| `AttributeError` | `'SyncPregelLoop' object has no attribute '_put_checkpoint_fut'` | {{code libs/langgraph/langgraph/pregel/main.py:3105}} |
| `NodeTimeoutError` | `Node 'slow' exceeded its run timeout of 0.050s (elapsed: <seconds>).` | {{code libs/langgraph/langgraph/errors.py:232-275}} |
| `TypeError` | `stream_events(version='v3') / astream_events(version='v3') do not accept stream_mode;` | {{code libs/langgraph/langgraph/pregel/main.py:395-400}} |
| `UnknownInterruptError` | `Unknown or already-consumed interrupt: <id>` | {{code libs/langgraph/langgraph/pregel/_loop.py:1059}} |
| `RuntimeError` | `When there are multiple pending interrupts, you must specify the interrupt id when resuming.` | {{code libs/langgraph/langgraph/pregel/_loop.py:1068}} |
| `RuntimeError`, fuera de una captura | `Cannot use Command(resume=...) without checkpointer` | {{code libs/langgraph/langgraph/pregel/_loop.py:1034}} |
| `KeyError` | `'checkpoint_ns'` | lab `T17-claims-mac` |
| `KeyError` | `'__pregel_scratchpad'`, desde `interrupt()` fuera de un grafo, como una herramienta MCP que pide entrada | {{code libs/langgraph/langgraph/types.py:1030}} |
| `TypeError` | `Tool lookup returned unexpected type: <class 'str'>`, para una herramienta nombrada `lookup` | {{code libs/prebuilt/langgraph/prebuilt/tool_node.py:1486}} |

Las otras clases de error de `langgraph.errors` son `GraphBubbleUp`, `GraphInterrupt`, `NodeInterrupt`, `ParentCommand`, `EmptyInputError`, `TaskNotFound`, `NodeCancelledError` y `GraphDrained` {{code libs/langgraph/langgraph/errors.py:52-210}}. `GraphBubbleUp` es la clase base de `GraphInterrupt`, `ParentCommand` y `GraphDrained`. Estas llevan control flow, y el bucle las maneja. Las ves solo cuando llamas un nodo fuera de un grafo.

## Los paquetes de checkpoint y store

| Clase | Mensaje | Dónde se lanza |
|---|---|---|
| `InvalidNamespaceError` | `Invalid namespace label 'bob.x' found in ('users', 'bob.x'). Namespace labels cannot contain periods ('.').` | {{code libs/checkpoint/langgraph/store/base/__init__.py:1333-1334}} |
| `TypeError` | `Type is not msgpack serializable: Plain` | el encoder `ormsgpack`, en el lab `T13-serde-mac` |
| `ValueError` | `LANGGRAPH_AES_KEY environment variable is not set.` | {{code libs/checkpoint/langgraph/checkpoint/serde/encrypted.py:54-56}} |

## Otros paquetes, desde el lab

| Clase | Mensaje | Lanzado por | Carpeta del lab |
|---|---|---|---|
| `MCPError` | `Connection closed` | `mcp`, cuando un servidor stdio sale durante una llamada | `T12-mcp-mac` |
| `MCPError` | `Request 'tools/call' timed out` | `mcp`, en el timeout de un `fastmcp.Client` | `T12-mcp-mac` |
| `RemoteProtocolError` | `Server disconnected without sending a response.` | `httpx`, cuando un servidor HTTP sale durante una llamada | `T12-mcp-mac` |
| `MCPError` | `Elicitation not supported` | `mcp`, para un cliente sin handler de elicitation en el protocolo `2026-07-28` | `T20-mcp-edges-mac` |
| `MCPError` | `Tool 'ask_name' returned an InputRequiredResult to request client input, but the multi-round-trip result type (SEP-2322) only exists at MCP 2026-07-28; this connection negotiated '2025-11-25'.` | el servidor FastMCP, en una conexión legacy | `T20-mcp-edges-mac` |
| `LangSmithConnectionError` | `Connection error caused failure to GET /datasets in LangSmith API. Please confirm your internet connection.` | `langsmith`, desde el plugin de pytest con tracking encendido y sin conexión | `T19-pytest-plugin-x86` |
| `ValueError` | `log_outputs should only be called within a pytest test decorated with @pytest.mark.langsmith, and with tracing enabled (by setting the LANGSMITH_TRACING environment variable to 'true').` | `langsmith`, para una prueba sin marcar con tracking encendido | `T19-pytest-plugin-x86` |
| `ValueError`, como un `INTERNALERROR` de pytest con código de salida 3 | `--langsmith-output not supported when env varLANGSMITH_TEST_TRACKING='false'. Please remove the'--langsmith-output' option or enable test tracking.` Los dos espacios que faltan están en el código | `langsmith`, en {{code src/langsmith/pytest_plugin.py:311-317}} | `T19-pytest-plugin-x86` |
| `ValueError` | `log_inputs should only be called within a pytest test decorated with @pytest.mark.langsmith, and with tracing enabled (by setting the LANGSMITH_TRACING environment variable to 'true').` | `langsmith`, para una prueba marcada con tracking encendido y `LANGSMITH_TRACING` sin fijar, en {{code src/langsmith/testing/_internal.py:1166-1168}} | `T21-langsmith-account-mac` |
| `LangSmithConflictError`, desde HTTP 409 | `Nothing to commit: prompt has not changed since latest commit` | la API hospedada, para `push_prompt` con un prompt sin cambio | `T21-langsmith-account-mac` |
| `LangSmithNotFoundError`, desde HTTP 404 | `Commit not found` | la API hospedada, para `pull_prompt` con un tag que no existe | `T21-langsmith-account-mac` |
| `LangSmithNotFoundError` | `Project healthy-coast-30 not found` | `langsmith`, para una lectura del `experiment_name` que devolvió `evaluate(upload_results=False)` | `T21-langsmith-account-mac` |
| error de CLI, código de salida 2 | `Error: Docker not installed or not running` | `langgraph-cli` 0.4.43, para `langgraph up` sin daemon de Docker, antes de cualquier comprobación de la key | `T21-langsmith-account-mac` |
| HTTP 409 | `Thread is already running a task. Wait for it to finish or choose a different multitask strategy.` | `langgraph-api` 0.18.0, strategy `reject` | `T15-agent-server-x86` |
| `ValueError` | `License verification failed. Please ensure proper configuration:` | `langgraph-api` 0.18.0 bajo `langgraph up` | `T15-agent-server-x86` |

## Warnings

| Categoría | Mensaje | Dónde se lanza |
|---|---|---|
| `LangChainBetaWarning` | el nombre de módulo `langchain.mcp`, y luego `is in beta. It is actively being worked on, so the API may change.` | {{code libs/langchain_v1/langchain/mcp/__init__.py:25-29}} |
| `LangChainBetaWarning` | `The middleware `, y luego `ModelRouterMiddleware` y `is in beta.` | {{code libs/core/langchain_core/_api/beta_decorator.py:252}} |
| `LangChainBetaWarning` | `The v3 streaming protocol on Pregel is experimental.` | {{code libs/langgraph/langgraph/pregel/main.py:3617}} |
| `LangGraphDeprecatedSinceV10` | el nombre `checkpoint_during`, y luego `is deprecated and will be removed. Please use`, el nombre `durability` y `instead.` | {{code libs/langgraph/langgraph/pregel/main.py:2837-2840}} |
| `LangGraphDeprecatedSinceV10` | `NodeInterrupt is deprecated. Please use `, y luego `langgraph.types.interrupt` y `instead.` | {{code libs/langgraph/langgraph/errors.py:113-121}} |
| `LangGraphDeprecatedSinceV10` | `Importing Send from langgraph.constants is deprecated.` | {{code libs/langgraph/langgraph/constants.py:37}} |
| `LangGraphDeprecatedSinceV11` | `Accessing GraphOutput via`, y luego `result[key]` y `is deprecated.` | la captura `24-stream-v2.txt` |
| `UserWarning`, desde `warnings.warn` | el nombre `durability`, y luego `has no effect when no checkpointer is present.` | {{code libs/langgraph/langgraph/pregel/main.py:2929-2932}} |
| un warning de log | `Deserializing unregistered type __main__.Color from checkpoint. This will be blocked in a future version.` | {{code libs/checkpoint/langgraph/checkpoint/serde/jsonplus.py:600}} |
| `LangSmithBetaWarning` | `'upload_results' parameter is in beta.` | {{code src/langsmith/evaluation/_runner.py:402}} |
| `LangSmithDeprecationWarning` | `list_runs() is deprecated and will be removed after Jan 31, 2027.`, y luego el nombre de la llamada nueva | {{code src/langsmith/client.py:4219}} |
| `UserWarning` | `Pydantic serializer warnings:`, y luego `PydanticSerializationUnexpectedValue` para el campo `context` | `pydantic`, para un dict `context` en un agente sin `context_schema` |

Sources: capture/out/01-init-chat-model.txt, capture/out/04-tool-errors.txt, capture/out/08-structured-errors.txt, capture/out/09-middleware-order.txt, capture/out/11-mw-call-limits.txt, capture/out/13-mw-fallback-refusal.txt, capture/out/14-mw-pii.txt, capture/out/15-mw-hitl-batched.txt, capture/out/18-mw-selection-emulation.txt, capture/out/20-mw-decisions.txt, capture/out/24-stream-v2.txt, capture/out/25-stream-events-v3.txt, libs/core/langchain_core/language_models/fake_chat_models.py at langchain==1.5.0, capture/out/28-checkpoint-memory.txt, capture/out/31-durability.txt, capture/out/33-store.txt, capture/out/34-stategraph-reducers-send-command.txt, capture/out/37-error-handler-timeout.txt, capture/out/38-recursion-limit.txt, capture/out/40-mcp.txt, capture/out/42-langsmith.txt; capture/lab/T06-structured-output-mac/03-ollama-seq-n10.jsonl, capture/lab/T07-approvals-x86/01-cases.jsonl, capture/lab/T08-parallel-tools-mac/02-idless-and-dupnames.jsonl, capture/lab/T12-mcp-mac/01-langchain-mcp.jsonl, capture/lab/T13-serde-mac/03-round-trip.jsonl, capture/lab/T13-serde-mac/04-round-trip-log.txt, capture/lab/T14-stores-mac/01-memory-sqlite.jsonl, capture/lab/T15-agent-server-x86/04-double-texting.jsonl, capture/lab/T15-agent-server-x86/10-up-license-excerpt.txt, capture/lab/T17-claims-mac/02-replay-and-fork.jsonl, capture/lab/T19-pytest-plugin-x86/02-off-noenv-output-rep1-stdout.txt, capture/lab/T19-pytest-plugin-x86/02-on-noenv-refuse-rep1-stdout.txt, capture/lab/T20-mcp-edges-mac/01-mcp-edges.jsonl, capture/lab/T21-langsmith-account-mac/04-e3-on-rep1-stdout.txt, capture/lab/T21-langsmith-account-mac/04-e3-inspect-stdout.txt, capture/lab/T21-langsmith-account-mac/05-e4-hub.json, capture/lab/T21-langsmith-account-mac/06-e2-false.json, capture/lab/T21-langsmith-account-mac/07-e5-up.txt; the code files named in each row, at langchain==1.5.0, langchain-core 1.8.0, langgraph 1.2.22, and langsmith 0.14.17.