# Síntoma, causa, fix

> Cada mensaje de error de este manual nombra su causa en cuanto sabes qué capa lo lanzó, y unos pocos fallos no lanzan nada: búscalos por su síntoma.

Una ejecución falla a las 2 a.m. con un mensaje que no has visto. El mensaje nombra una clase de uno de cinco paquetes, y la stack trace atraviesa código de LangGraph que no escribiste. Necesitas la causa y el fix, y la sección que lo explica.

Al terminar esta sección puedes buscar un mensaje de error desde cualquier parte del stack. Puedes encontrar su causa, su fix y su sección.

## Cómo leer las tablas

Cada mensaje de abajo está copiado de un archivo de captura o de una grabación del lab, tal como lo imprimió el stack. Las filas marcadas "fuera de una captura" vienen del código. Un mensaje largo está cortado después de su primera oración o cláusula. Busca en las tablas por el nombre de la clase o por las primeras palabras del mensaje. El texto entre corchetes angulares, como `<seconds>`, es una máscara del capture kit.

La última tabla lista fallos que no lanzan ningún error. Su síntoma es un resultado incorrecto, una salida lenta, o una herramienta que corrió cuando no debía.

## Modelos y herramientas

| Mensaje | Causa | Fix | Sección |
|---|---|---|---|
| `ValueError: Unable to infer model provider for model='qwen3:4b'. Please specify 'model_provider' directly.` | un string de modelo sin prefijo de proveedor que `init_chat_model` pueda inferir | escribe `ollama:qwen3:4b`, o pasa `model_provider` | [3.2](#s-init-chat-model-and-model-profiles) |
| `pydantic_core._pydantic_core.ValidationError: 1 validation error for lookup_order` | una herramienta con un parámetro `ToolRuntime` llamada fuera de un agente | llámala a través del agente, o prueba la función debajo de la herramienta | [3.4](#s-tools-toolruntime-and-tool-errors) |
| `Error: subtract is not a valid tool, try one of [add].` | el modelo pidió una herramienta que el agente no tiene | ninguno necesario. El agente envía este texto de vuelta al modelo como un `ToolMessage` | [3.4](#s-tools-toolruntime-and-tool-errors) |
| `ValueError: ToolErrorMiddleware requires`, y luego los nombres `on_error` y `aon_error` en marcas de código | `ToolErrorMiddleware` construido sin handler | pasa `on_error`, o `aon_error` para herramientas async | [3.4](#s-tools-toolruntime-and-tool-errors) |

## Agentes y middleware

| Mensaje | Causa | Fix | Sección |
|---|---|---|---|
| `AssertionError: Please remove duplicate middleware instances.` | dos instancias de una clase de middleware en la lista | conserva una, o dale a una clase su propio `name` | [4.5](#s-middleware-hooks-and-their-order) |
| `StructuredOutputValidationError: Failed to parse structured output for tool 'Answer': Failed to parse data to Answer: 1 validation error for Answer` | `ToolStrategy` con `handle_errors=False`, y una respuesta que falló el schema | deja `handle_errors` encendido, o maneja el error en tu código | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) |
| `StructuredOutputValidationError: Failed to parse structured output for tool 'Answer': Native structured output expected valid JSON for Answer, but parsing failed` | `ProviderStrategy` y una respuesta en texto plano. No reintenta. En Ollama con herramientas, la primera llamada falla así | en Ollama con herramientas, deja `response_format` apagado y haz una llamada `with_structured_output` después de la ejecución. En Claude, `ProviderStrategy` devolvió el valor en 39 de 39 tareas | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy), [4.3](#s-structured-output-which-strategy-on-which-provider) |
| `Error: Model incorrectly returned multiple structured responses (Answer, Refusal) when only one is expected.` | dos llamadas estructuradas en una respuesta de modelo, enviadas de vuelta al modelo | ninguno necesario. La siguiente llamada usualmente responde una vez | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) |
| `ValueError: Unsupported schema type: <class 'typing._UnionGenericAlias'>.` | `ProviderStrategy` con un schema `Union`, lanzado cuando se construye el agente | usa `ToolStrategy` para una union | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) |
| `ModelCallLimitExceededError: Model call limits exceeded: run limit (1/1)` | `ModelCallLimitMiddleware` con `exit_behavior="error"` | sube el límite, o termina la ejecución con `exit_behavior="end"` | [4.6](#s-the-built-in-middleware) |
| `ToolCallLimitExceededError: Tool call limit reached: run limit exceeded (2/1 calls).` | `ToolCallLimitMiddleware` con `exit_behavior="error"` | sube el límite, o usa `continue` o `end` | [4.6](#s-the-built-in-middleware) |
| `ValueError: ProviderToolSearchMiddleware requires a provider with server-side tool search, but got 'ollama'; supported providers: anthropic, openai` | un modelo de un proveedor sin búsqueda de herramientas del lado del servidor | usa un modelo Anthropic u OpenAI, o quita el middleware | [4.6](#s-the-built-in-middleware) |
| `ConnectionError: third is down`, fuera de una captura | `ModelFallbackMiddleware`, y cada modelo de la chain falló. La ejecución lanza el último error | agrega un modelo en otro proveedor, y lee los errores anteriores en el log | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| `ModelRefusalError: Model refused to produce the requested output: I can't help with that.`, fuera de una captura | un bloque de rechazo, con `ModelRefusalMiddleware` fijado a lanzar | cambia la petición, o deja que el middleware pase a un modelo de backup | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| `PIIDetectionError: Detected 1 instance(s) of email in text content` | `PIIMiddleware` con la strategy `block` | usa `redact`, `mask` o `hash` cuando la ejecución deba continuar | [4.8](#s-guardrails-pii-and-the-decision-middleware-beta) |

## Streaming y memoria

| Mensaje | Causa | Fix | Sección |
|---|---|---|---|
| `TypeError: stream_events(version='v3') / astream_events(version='v3') do not accept stream_mode;` | `stream_mode` pasado a v3, que construye sus propios modes | quita `stream_mode`, y lee las proyecciones del stream v3 | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| `NotImplementedError: stream_events(version='v2') is not supported.` | el `stream_events` sync con versión v2 | usa `astream_events` para v1 y v2, o v3 | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| `ValueError: No generations found in stream.`, fuera de una captura | un fake chat model estándar bajo `create_agent` con streaming | prueba con un modelo real, o con un fake que implemente `bind_tools` y haga stream de llamadas a herramienta {{code libs/core/langchain_core/language_models/fake_chat_models.py}} | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| `ValueError: Checkpointer requires one or more of the following 'configurable' keys: thread_id, checkpoint_ns, checkpoint_id` | una ejecución en un grafo con checkpointer y sin `thread_id` | pasa `{"configurable": {"thread_id": ...}}` | [5.2](#s-checkpointers-and-threads) |
| `AttributeError: 'SyncPregelLoop' object has no attribute '_put_checkpoint_fut'` | `durability="sync"` en un grafo sin checkpointer, issue #9267 | agrega un checkpointer, o deja `durability` en su defecto | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| `InvalidNamespaceError: Invalid namespace label 'bob.x' found in ('users', 'bob.x'). Namespace labels cannot contain periods ('.').` | una label de store con un punto | rechaza o reemplaza el punto antes de que el id se vuelva una label | [5.4](#s-stores-and-long-term-memory) |
| `TypeError: Type is not msgpack serializable: Plain` | una instancia de una clase plana en el estado | usa un dataclass, un modelo Pydantic o un dict | [5.6](#s-serialization-of-state-and-what-does-not-round-trip) |
| `Deserializing unregistered type __main__.Color from checkpoint. This will be blocked in a future version.` | tu propio enum o clase en un checkpoint, sin entrada en `allowed_msgpack_modules` | lista el módulo y la clase en `allowed_msgpack_modules` | [5.6](#s-serialization-of-state-and-what-does-not-round-trip) |

## Grafos, interrupts y límites

| Mensaje | Causa | Fix | Sección |
|---|---|---|---|
| `InvalidUpdateError: At key 'value': Can receive only one value per step. Use an Annotated key to handle multiple values.` | dos nodos escribieron una clave en el mismo step, y la clave no tiene reducer. Con checkpointer, ambas escrituras se guardan, así que `get_state`, `invoke(None)` y cada turno nuevo en el thread lanzan el mismo error, issue #9712 | Dale a la clave un reducer con `Annotated` y despliégalo, y luego reanuda con `invoke(None)`. El thread termina desde sus escrituras guardadas, sin ningún nodo corriendo de nuevo. `update_state` también hace el thread legible, y el grafo viejo lanza de nuevo en su siguiente ejecución | [6.1](#s-stategraph-state-and-reducers), [2.2](#s-channels-and-colliding-writes) |
| `UnknownInterruptError: Unknown or already-consumed interrupt: <id>` | reanudación estricta, fijada con la clave interna `__pregel_strict_resume`, y una segunda respuesta a un interrupt | lee los interrupts pendientes con `get_state`, y responde esos | [6.4](#s-interrupt-and-resume) |
| `RuntimeError: When there are multiple pending interrupts, you must specify the interrupt id when resuming.` | un valor de reanudación plano mientras esperan dos interrupts | reanuda con un mapa de cada interrupt id a su respuesta | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| `ValueError: Number of human decisions (1) does not match number of hanging tool calls (2).` | revisión batched, y menos decisiones que llamadas a herramienta | envía una decisión por cada llamada, en orden | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| `KeyError: 'checkpoint_ns'` | `update_state` con un config que solo tiene `thread_id` y `checkpoint_id` | pasa el config completo de un `StateSnapshot` del historial | [6.6](#s-time-travel-replay-update-state-and-forks) |
| `NodeTimeoutError: Node 'slow' exceeded its run timeout of 0.050s (elapsed: <seconds>).` | un nodo async que corrió más allá de su `timeout` | sube el timeout, o maneja el error con un `error_handler` | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |
| `GraphRecursionError: Recursion limit of 10007 reached without hitting a stop condition.` | un bucle sin salida, o una ejecución que necesita más steps que el límite | corrige la condición de salida, o pasa `recursion_limit` | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |

## Integraciones y el servidor

| Mensaje | Causa | Fix | Sección |
|---|---|---|---|
| `ValueError: MCP target 'server.py' is not a valid URL.` | un target string que no es una URL `http` o `https` | pasa `Path('server.py')` para un servidor stdio | [7.3](#s-mcp-with-langchain-mcp) |
| `MCPError: Connection closed` | el servidor stdio salió a mitad de una llamada. La ejecución lanzó | reintenta la ejecución solo cuando la herramienta es idempotente, y comprueba el resultado externo primero cuando no lo sea. La siguiente llamada arranca el servidor de nuevo | [7.3](#s-mcp-with-langchain-mcp) |
| `RemoteProtocolError: Server disconnected without sending a response.` | el servidor HTTP salió a mitad de una llamada | reinicia el servidor, y luego reintenta la ejecución solo cuando la herramienta es idempotente. Comprueba el resultado externo primero cuando no lo sea | [7.3](#s-mcp-with-langchain-mcp) |
| `MCPError: Request 'tools/call' timed out` | un timeout de `fastmcp.Client` más corto que la herramienta | sube el timeout del cliente. El adaptador no tiene timeout propio | [7.3](#s-mcp-with-langchain-mcp) |
| `Thread is already running a task. Wait for it to finish or choose a different multitask strategy.` | Agent Server, la estrategia `reject`, y una segunda ejecución en un thread ocupado. El status es HTTP 409 | reintenta más tarde, o crea la ejecución con `enqueue` | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| `ValueError: License verification failed. Please ensure proper configuration:` | `langgraph up` sin `LANGSMITH_API_KEY` ni `LANGGRAPH_CLOUD_LICENSE_KEY` | fija una de las dos, o usa `langgraph dev` | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |

## Fallos sin error

| Síntoma | Causa | Fix | Sección |
|---|---|---|---|
| una herramienta que el revisor no aprobó corrió, después de una edición o un jump | revisión batched, donde una edición puede cambiar de herramienta y un jump de middleware puede saltarse la revisión | fija `interrupt_mode="per_call"` | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| un efecto secundario corrió dos veces después de un crash y una reanudación | el crash vino después de que la herramienta corrió y antes de que sus escrituras o checkpoint se guardaron. `durability="sync"` no cubre una tarea que acaba de devolver | clavea el efecto en lo que significa, como el thread y el order id, y comprueba tus registros primero. `tool_call_id` y `checkpoint_ns` funcionan como keys solo en `sync` y `async` | [5.3](#s-durability-modes-and-a-crash-between-two-steps), [2.3](#s-the-checkpoint-write-path-and-durability) |
| una petición cobró dos veces sin crash, o dos veces más después de una reanudación con key | el modelo pidió la misma llamada a herramienta dos veces en una respuesta | comprueba la orden en tus registros antes del cobro, porque una key de `tool_call_id` deja pasar la segunda llamada | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| un warning de que `durability` no tiene efecto cuando no hay checkpointer | un durability mode en un grafo sin checkpointer | agrega un checkpointer, o quita el argumento | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| el warning `PydanticSerializationUnexpectedValue` para el campo `context` | un dict `context` en un agente sin `context_schema` | dale al agente un `context_schema` | [5.4](#s-stores-and-long-term-memory) |
| un conjunto de tuples o una zona horaria volvió cambiado desde un checkpoint | tipos que el serializador no reconstruye | guarda listas, dicts y tiempos UTC con un nombre de zona | [5.6](#s-serialization-of-state-and-what-does-not-round-trip) |
| `list_namespaces` devolvió los namespaces de cada usuario | un prefijo construido desde el user id `*` | rechaza `*` en un user id | [5.4](#s-stores-and-long-term-memory) |
| un deep agent nunca planifica con `write_todos` | Deep Agents 0.7 deja fuera `TodoListMiddleware` | pasa `TodoListMiddleware()` en `middleware` | [7.4](#s-deep-agents-0-7) |
| un script con tracing encendido espera en la salida, o nunca sale | el endpoint de LangSmith está caído o falla, y la salida espera por los traces | llama `wait_for_all_tracers()`, y pon un timeout en el job | [7.6](#s-langsmith-tracing) |
| runs de agente llegaron a LangSmith dentro de `tracing_context(enabled="local")` | el código de LangChain trata `"local"` como encendido | usa `tracing_context(enabled=False)` alrededor del código de LangChain | [7.6](#s-langsmith-tracing) |
| la misma aprobación estaba pendiente de nuevo después de que un worker crasheó, y la fila del reembolso existía | un mapa de reanudación se queda en el config de la ejecución, así que un crash dentro de la tarea `tools` pierde la decisión | clavea la herramienta en lo que el checkpoint guardó, para que el segundo approve sea un replay | [9.3](#s-approvals-and-the-idempotency-key) |
| el modelo le dijo al cliente que un orden no existía después de que el lookup hizo timeout | el modelo no siguió el texto de error de la herramienta | prueba la respuesta a cada fallo en tus evals, y elige un modelo que pase | [9.5](#s-timeouts-retries-backup-model-and-shutdown) |
| clientes de un servicio ocupado recibieron `ReadTimeout`, y sus ejecuciones continuaron | el stream no envió ningún byte mientras la ejecución esperaba al servidor de modelo | lee el estado del thread después de un stream cortado, y agrega capacidad de modelo | [9.7](#s-workers-the-advisory-lock-and-cost) |
| el agente leyó `.env` o borró un dotfile aunque una regla deny cubre `/**` | Deep Agents pasa los patrones de regla a `wcmatch` sin `DOTGLOB`, así que `*` y `**` se saltan nombres que empiezan con un punto | niega `/**/.*` y `/**/.*/**` primero, y permite `/workspace` además de `/workspace/**` | [8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) |
| a un usuario de un deep agent se le dijeron los archivos de otro usuario | una factory de namespace constante, como `("memories",)`, en `StoreBackend` | construye el namespace desde el user id en la ejecución context | [5.4](#s-stores-and-long-term-memory) |
| el modelo dijo que envió el correo, y ningún correo salió | un mensaje escrito sobre una aprobación pendiente, que Agent Chat UI cierra con un resultado de herramienta placeholder | haz que la herramienta sea segura por sí misma, y deshabilita la entrada mientras una aprobación está pendiente | [8.2](#s-agent-chat-ui-in-front-of-langgraph-dev) |
| 20 ejecuciones en background de un grafo de 2 s sin modelo tomaron 41.0 s | un job por worker, el defecto de `langgraph dev` | arráncalo con `--n-jobs-per-worker 10`, que tomó 5.1 s en la misma prueba | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |

```takeaways
- Busca en estas tablas por el nombre de la clase o las primeras palabras del mensaje.
- Lee qué paquete lanzó el error antes de cambiar el agente.
- Comprueba los fallos silenciosos cuando un resultado está mal y nada lanzó.
- Corre el escenario del capture kit de una sección para ver el mismo mensaje en tu máquina.
```

Sources: capture/out/01-init-chat-model.txt, capture/out/03-tools.txt, capture/out/04-tool-errors.txt, capture/out/08-structured-errors.txt, capture/out/09-middleware-order.txt, capture/out/11-mw-call-limits.txt, capture/out/13-mw-fallback-refusal.txt, capture/out/14-mw-pii.txt, capture/out/18-mw-selection-emulation.txt, capture/out/25-stream-events-v3.txt, libs/core/langchain_core/language_models/fake_chat_models.py at langchain==1.5.0, capture/out/28-checkpoint-memory.txt, capture/out/31-durability.txt, capture/out/33-store.txt, capture/out/34-stategraph-reducers-send-command.txt, capture/lab/internals/02-channels/trace.txt, capture/lab/internals/02-channels/repair.txt, capture/lab/T02-crash-resume-x86/10-summary.txt, capture/lab/failure-drill-x86/drill-run1.log, capture/out/37-error-handler-timeout.txt, capture/out/38-recursion-limit.txt, capture/out/40-mcp.txt; capture/lab/summary/structured-output-mac.json, capture/lab/T06-structured-output-mac/03-ollama-seq-n10.jsonl, capture/lab/T14-stores-mac/01-memory-sqlite.jsonl, capture/lab/T13-serde-mac/03-round-trip.jsonl, capture/lab/T13-serde-mac/04-round-trip-log.txt, capture/lab/summary/approvals-x86.json, capture/lab/T17-claims-mac/02-replay-and-fork.jsonl, capture/lab/summary/mcp-mac.json, capture/lab/T15-agent-server-x86/04-double-texting.jsonl, capture/lab/T15-agent-server-x86/10-up-license-excerpt.txt, capture/lab/summary/tracing-mac-real.json, capture/lab/summary/agent-server-x86.json; the sections linked in each row; capture/lab/chat-ui-mac/summary/extracts.json, capture/lab/summary/permissions-mac.json, capture/lab/summary/store-namespace-mac.json.