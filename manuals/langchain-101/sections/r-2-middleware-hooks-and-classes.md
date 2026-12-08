# Hooks y clases de middleware

> `AgentMiddleware` tiene seis hooks con una forma sync y una async cada uno, y `langchain` 1.5.0 construye 19 clases de middleware sobre ellos.

Cada middleware es una subclase de `AgentMiddleware` en `langchain.agents.middleware`. El módulo exporta 50 nombres {{code libs/langchain_v1/langchain/agents/middleware/__init__.py}}. Un path en esta página es relativo a `libs/langchain_v1/langchain/agents/middleware/` en `langchain==1.5.0`, a menos que nombre otro paquete. [La sección 4.5](#s-middleware-hooks-and-their-order) da el orden de los hooks, y [la sección 4.6](#s-the-built-in-middleware) te dice cuándo usar cada clase.

## Los seis hooks

`AgentMiddleware` empieza en la línea 387 de `types.py` {{code libs/langchain_v1/langchain/agents/middleware/types.py:387}}.

| Hook | Forma async | Tipo | Argumentos | Devuelve | Línea |
|---|---|---|---|---|---|
| `before_agent` | `abefore_agent` | nodo | `state`, `runtime` | un state update o `None` | 433, 444 |
| `before_model` | `abefore_model` | nodo | `state`, `runtime` | un state update o `None` | 457, 468 |
| `wrap_model_call` | `awrap_model_call` | wrap | `request`, `handler` | un `ModelResponse`, un `AIMessage` o un `ExtendedModelResponse` | 505, 600 |
| `after_model` | `aafter_model` | nodo | `state`, `runtime` | un state update o `None` | 481, 492 |
| `wrap_tool_call` | `awrap_tool_call` | wrap | `request`, `handler` | un `ToolMessage` o un `Command` | 676, 758 |
| `after_agent` | `aafter_agent` | nodo | `state`, `runtime` | un state update o `None` | 652, 663 |

Un middleware con solo la forma sync de un wrap hook lanza `NotImplementedError` bajo `ainvoke`. El mensaje lista tres formas de arreglarlo, y el caso inverso también lanza {{code libs/langchain_v1/langchain/agents/middleware/types.py:588-598}} {{code libs/langchain_v1/langchain/agents/middleware/types.py:640-650}}.

## Orden y nombres

| Regla | Dónde en el código |
|---|---|
| Un hook de nodo se vuelve el nodo del grafo `<name>.<hook>`, como `HumanInTheLoopMiddleware.after_model`. | {{code libs/langchain_v1/langchain/agents/factory.py:1639-1716}} |
| El `name` por defecto es el nombre de la clase. Dos middlewares con un nombre lanzan `AssertionError`. | {{code libs/langchain_v1/langchain/agents/middleware/types.py:425-431}} {{code libs/langchain_v1/langchain/agents/factory.py:1163-1165}} |
| `before_agent` y `before_model` corren en el orden de la lista. | {{code libs/langchain_v1/langchain/agents/factory.py:1816-1857}} |
| `after_model` corre en el orden inverso de la lista, porque el nodo `model` lleva al último. | {{code libs/langchain_v1/langchain/agents/factory.py:1858-1873}} |
| `after_agent` también corre en el orden inverso de la lista, una vez al final del run. | {{code libs/langchain_v1/langchain/agents/factory.py:1875-1898}} |
| El primer middleware de la lista es la capa exterior de cada wrap hook. | {{code libs/langchain_v1/langchain/agents/middleware/types.py:515-517}} |
| Un hook de nodo puede devolver `jump_to` solo a targets que declare con `hook_config(can_jump_to=...)`. | {{code libs/langchain_v1/langchain/agents/middleware/types.py:881}} |

La captura `09-middleware-order.txt` registra el orden para un round trip de herramienta con tres middlewares.

## Decoradores

Cada decorador convierte una función en una clase de middleware con un hook {{code libs/langchain_v1/langchain/agents/middleware/types.py:881-2039}}.

| Decorador | Hook | Línea |
|---|---|---|
| `before_agent` | `before_agent` | 1320 |
| `before_model` | `before_model` | 954 |
| `after_model` | `after_model` | 1143 |
| `after_agent` | `after_agent` | 1532 |
| `wrap_model_call` | `wrap_model_call` | 1866 |
| `wrap_tool_call` | `wrap_tool_call` | 2039 |
| `dynamic_prompt` | `wrap_model_call`, y fija el system message | 1706 |
| `hook_config` | ninguno. Declara `can_jump_to` en un método de hook | 881 |

Los decoradores de hook de nodo toman los keywords `state_schema`, `tools`, `can_jump_to` y `name`. Los dos decoradores wrap no toman `can_jump_to`.

## Tipos de request y response

| Tipo | Campos | Línea |
|---|---|---|
| `ModelRequest` | `model`, `messages` sin el system message, `system_message`, `tool_choice`, `tools`, `response_format`, `state`, `runtime`, `model_settings`. Cámbialo con `override(**kw)` | `types.py:90` |
| `ModelResponse` | `result`, una lista de mensajes, y `structured_response` | `types.py:275` |
| `ExtendedModelResponse` | `model_response` y un `command` opcional | `types.py:293` |
| `ToolCallRequest` | `tool_call`, `tool`, `state`, `runtime`. Cámbialo con `override(**kw)` | `tool_node.py:141` de `langgraph.prebuilt` |

{{code libs/langchain_v1/langchain/agents/middleware/types.py:90-317}} {{code libs/prebuilt/langgraph/prebuilt/tool_node.py:141-175}}

## Las 19 clases

Cada fila da los hooks, los defaults del constructor que cambian el comportamiento, y el archivo y la línea de la clase y de su `__init__`. Un parámetro sin defecto es obligatorio.

| Clase | Hooks | Defaults del constructor | Archivo y línea |
|---|---|---|---|
| `SummarizationMiddleware` | `before_model` | `model` obligatorio, `trigger=None`, `keep=("messages", 20)`, `trim_tokens_to_summarize=4000` | `summarization.py:263`, `:282` |
| `ContextEditingMiddleware` | `wrap_model_call` | `edits=None`, `token_count_method="approximate"` | `context_editing.py:187`, `:201` |
| `HumanInTheLoopMiddleware` | `after_model`, `wrap_tool_call` | `interrupt_on` obligatorio, `description_prefix="Tool execution requires approval"`, `interrupt_mode="batched"` | `human_in_the_loop.py:398`, `:491` |
| `ModelCallLimitMiddleware` | `before_model`, `after_model` | `thread_limit=None`, `run_limit=None`, `exit_behavior="end"` | `model_call_limit.py:94`, `:126` |
| `ToolCallLimitMiddleware` | `after_model` | `tool_name=None`, `thread_limit=None`, `run_limit=None`, `exit_behavior="continue"` | `tool_call_limit.py:141`, `:202` |
| `ToolRetryMiddleware` | `wrap_tool_call` | `max_retries=2`, `tools=None`, `on_failure="continue"`, `backoff_factor=2.0`, `initial_delay=1.0`, `max_delay=60.0`, `jitter=True` | `tool_retry.py:32`, `:133` |
| `ModelRetryMiddleware` | `wrap_model_call` | `max_retries=2`, `on_failure="continue"`, `backoff_factor=2.0`, `initial_delay=1.0`, `max_delay=60.0`, `jitter=True` | `model_retry.py:33`, `:116` |
| `ModelFallbackMiddleware` | `wrap_model_call` | `first_model`, y luego cualquier número de otros modelos | `model_fallback.py:342`, `:368` |
| `ModelRefusalMiddleware` | `wrap_model_call` | sin parámetros | `model_refusal.py:39` |
| `ToolErrorMiddleware` | `wrap_tool_call` | `on_error=None`, `aon_error=None`, `tools=None`. Sin ningún handler lanza `ValueError` | `tool_error.py:37`, `:84` |
| `PIIMiddleware` | `before_model`, `after_model` | `pii_type` obligatorio, `strategy="redact"`, `apply_to_input=True`, `apply_to_output=False`, `apply_to_tool_results=False` | `pii.py:513`, `:577` |
| `ModelRouterMiddleware` | `before_agent`, `wrap_model_call` | `choices`, `instructions` y `classifier` obligatorios. Beta, marcado con `@beta`, nuevo en 1.5.0, por las release notes | `model_router.py:72`, `:121` |
| `AutoModeMiddleware` | `wrap_tool_call` | `tools` y `classifier` obligatorios, `criteria=None`. Beta solo en su docstring, sin marca `@beta` y sin warning, nuevo en 1.5.0, por las release notes | `auto_mode.py:64`, `:117` |
| `TodoListMiddleware` | `wrap_model_call`, `after_model` | un system prompt y una descripción de herramienta por defecto | `todo.py:174`, `:203` |
| `LLMToolSelectorMiddleware` | `wrap_model_call` | `model=None`, `max_tools=None`, `always_include=None`, `max_retries=1` | `tool_selection.py:121`, `:150` |
| `LLMToolEmulator` | `wrap_tool_call` | `tools=None`, `model=None` | `tool_emulator.py:27`, `:71` |
| `ProviderToolSearchMiddleware` | `wrap_model_call` | `searchable_tools=None` | `provider_tool_search.py:57`, `:93` |
| `ShellToolMiddleware` | `before_agent`, `after_agent` | `workspace_root=None`, `execution_policy=None`, que se vuelve `HostExecutionPolicy()`, `tool_name="shell"` | `shell_tool.py:518`, `:537` |
| `FilesystemFileSearchMiddleware` | ninguno. Solo agrega herramientas | `root_path` obligatorio, `use_ripgrep=True`, `max_file_size_mb=10` | `file_search.py:108`, `:133` |

{{code libs/langchain_v1/langchain/agents/middleware/model_retry.py:116-125}} {{code libs/langchain_v1/langchain/agents/middleware/tool_call_limit.py:202-208}} {{code libs/langchain_v1/langchain/agents/middleware/model_call_limit.py:126-131}} {{code libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py:491-498}} {{code libs/langchain_v1/langchain/agents/middleware/summarization.py:282-292}} {{code libs/langchain_v1/langchain/agents/middleware/pii.py:577-586}} {{code libs/langchain_v1/langchain/agents/middleware/file_search.py:133-138}} {{code libs/langchain_v1/langchain/agents/middleware/auto_mode.py:117-124}} {{code libs/langchain_v1/langchain/agents/middleware/model_router.py:121-127}}

Un `max_retries` de 2 significa 3 intentos en total. `retry_on` tiene por defecto `default_retry_on` en ambas clases de retry, como explica [la sección 4.7](#s-retries-backup-models-rate-limits-and-caching). Con el `trigger=None` por defecto, `SummarizationMiddleware` nunca resume {{code libs/langchain_v1/langchain/agents/middleware/summarization.py:698-701}}.

## Tipos de revisión humana

| Nombre | Valores o campos | Línea en `human_in_the_loop.py` |
|---|---|---|
| `DecisionType` | `approve`, `edit`, `reject`, `respond` | 87 |
| `InterruptMode` | `batched`, `per_call` | 170 |
| `HITLRequest` | `action_requests`, `review_configs` | 107 |
| `HITLResponse` | `decisions` | 289 |
| `InterruptOnConfig` | `allowed_decisions`, `description`, `args_schema`, `when` | 306 |

Un `True` en `interrupt_on` permite las cuatro decisiones {{code libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py:586}}. [La sección 6.5](#s-human-in-the-loop-batched-and-per-call) corre ambos modos.

Sources: libs/langchain_v1/langchain/agents/middleware/__init__.py, types.py, summarization.py, context_editing.py, human_in_the_loop.py, model_call_limit.py, tool_call_limit.py, tool_retry.py, model_retry.py, model_fallback.py, model_refusal.py, tool_error.py, pii.py, model_router.py, auto_mode.py, todo.py, tool_selection.py, tool_emulator.py, provider_tool_search.py, shell_tool.py, file_search.py, and libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0; libs/prebuilt/langgraph/prebuilt/tool_node.py at langgraph 1.2.22; capture/out/09-middleware-order.txt.