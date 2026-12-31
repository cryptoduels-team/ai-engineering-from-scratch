# Glosario

> Cada término de abajo tiene un significado en este manual, y un término que dos secciones usan en dos sentidos lista ambos, cada uno con su propio contexto.

Los significados vienen del código en el pin, de los docs en el commit `04d4d4a` y de las definiciones en las secciones. Los términos en fuente de código son nombres literales que escribes o lees en el output.

| Término | Significado en este manual | Explicado en |
|---|---|---|
| Advisory lock | Un lock de Postgres sobre un número que elige tu código, sostenido por una session y liberado cuando la session termina. | [9.7](#s-workers-the-advisory-lock-and-cost) |
| `add_messages` | El reducer para una lista de mensajes. Agrega un mensaje con un id nuevo, reemplaza un mensaje con el mismo id, y borra el mensaje que nombra un `RemoveMessage`. | [6.1](#s-stategraph-state-and-reducers) |
| Agent Server | El servidor de LangSmith que corre un grafo compilado detrás de una API HTTP de assistants, threads y runs. Su paquete es `langgraph-api`. | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| `AgentState` | El tipo de estado de cada agente, con las claves `messages`, `jump_to` y `structured_response`. | [4.1](#s-create-agent-and-the-graph-it-builds) |
| `AutoModeMiddleware` | Un middleware que le pregunta a un modelo de decisión si una llamada a una herramienta listada es arriesgada, y bloquea la llamada con una probabilidad de 0.5 o más. | [4.8](#s-guardrails-pii-and-the-decision-middleware-beta) |
| Modo batched | El `interrupt_mode` por defecto. Un interrupt sostiene cada llamada pausada de un mensaje de modelo, y una reanudación responde todas en orden. | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| Middleware integrado | Una clase de middleware que `langchain` exporta desde `langchain.agents.middleware`. Hay 19 en el pin. | [4.6](#s-the-built-in-middleware) |
| Capture kit | El programa en `capture/` que maneja el stack en un proceso Python, offline, y escribe lo que ve en `capture/out/`. | [Cómo leer este manual](#s-front) |
| Versión de canal | Un número que el bucle guarda por cada canal en el checkpoint. Un canal que cambia en un superstep recibe una versión nueva. | [2.1](#s-the-superstep-loop-plan-execute-update) |
| Checker | La función del bench que decide una pasada desde lo que las herramientas cambiaron, como los lookups que corrieron, la base de datos, los archivos y el store de notas. | [El método del bench](#s-ref-the-bench-method) |
| Checkpoint | El estado guardado de un thread después de un step, con el número de step, los next nodes y el id del checkpoint anterior. | [1.3](#s-one-create-agent-run) |
| Checkpoint tuple | Lo que un checkpointer devuelve por un checkpoint: su `config`, su `metadata`, el checkpoint, el config de su padre y sus escrituras pendientes. | [5.2](#s-checkpointers-and-threads) |
| Checkpointer | Un objeto que guarda el estado del grafo después de cada step y carga el checkpoint más reciente cuando arranca la siguiente ejecución. | [5.2](#s-checkpointers-and-threads) |
| Chunk, de un mensaje | Una parte de un mensaje que un modelo hace stream, como un `AIMessageChunk`. Los chunks se suman con `+` en un mensaje. | [3.3](#s-messages-and-content-blocks) |
| Chunk, de un stream | Un ítem que `stream` devuelve. Su forma depende del stream mode, del número de modes y de la versión del stream. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| `Command` | Un valor que devuelve un nodo para actualizar el estado y nombrar el next node en un step, con los campos `update`, `goto`, `graph` y `resume`. | [6.2](#s-edges-send-and-command) |
| Arista condicional | Una arista con una función de routing, que lee el estado después del nodo fuente y devuelve el next node, una lista de nodos o `END`. | [6.2](#s-edges-send-and-command) |
| Content block | Una parte tipada de un mensaje, un dict con un `type` como `text`, `reasoning`, `image`, `file` o `tool_call`. | [3.3](#s-messages-and-content-blocks) |
| Context engineering | La elección de lo que el modelo recibe en cada llamada: qué mensajes, qué herramientas y qué instrucciones. | [5.5](#s-context-engineering-and-summarization) |
| Context window | La cantidad máxima de tokens que un modelo acepta en una llamada, input y output juntos. | [5.5](#s-context-engineering-and-summarization) |
| `create_agent` | La función en `langchain.agents` que convierte un modelo, herramientas, un prompt y middleware en un `CompiledStateGraph`. | [4.1](#s-create-agent-and-the-graph-it-builds) |
| Decisión | La respuesta a una llamada a herramienta pausada, con un `type` de `approve`, `edit`, `reject` o `respond`. | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| Modelo de decisión | Un `BaseDecisionModel` de `langchain_core.decisions`, nuevo en `langchain-core` 1.8.0, que responde preguntas tipadas. | [4.8](#s-guardrails-pii-and-the-decision-middleware-beta) |
| Deep agent | Un agente de `create_deep_agent` en `deepagents`. Es un grafo `create_agent` con un stack fijo de middleware alrededor del tuyo. | [7.4](#s-deep-agents-0-7) |
| Deep Agents | El proyecto de harness, en el paquete `deepagents`, que agrega herramientas de archivos, subagentes y summarization a un agente. | [1.1](#s-langchain-langgraph-langsmith-and-deep-agents) |
| `default_retry_on` | El `retry_on` por defecto de ambos middlewares de retry. Reintenta cada `Exception` excepto un `ModelError` cuyo `is_retryable` sea false. | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| Retraso de entrega | El tiempo desde el momento en que el servidor de modelo envía un token hasta el momento en que tu bucle lo ve, en un solo reloj. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| `DeltaChannel` | Un tipo de canal beta en `langgraph.channels.delta` que guarda solo las escrituras nuevas de cada step. Guarda un snapshot completo después de `snapshot_frequency` updates, 100 por defecto, o después de 5,000 steps. | [5.5](#s-context-engineering-and-summarization) |
| Herramienta distractora | Una herramienta que una tarea no necesita, con un nombre y una descripción plausibles. El bench tiene 95 de ellas. | [4.4](#s-many-tools-and-the-tool-selector) |
| Distribution | Un paquete como lo nombra `pip`, como `langchain-core`. Su nombre de import tiene `_` en lugar de `-`. | [3.1](#s-install-and-the-package-map) |
| Double texting | Una segunda ejecución en un thread mientras una primera ejecución de ese thread aún está corriendo. | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| Modo de durability | El argumento `durability` de `invoke` y `stream`: `sync`, `async` o `exit`. Decide cuándo se escriben los checkpoints de una ejecución. | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| Modelo de embeddings | Un objeto con `embed_query` y `embed_documents` que convierte texto en un vector de números. | [7.1](#s-embeddings-splitters-vector-stores-and-retrievers) |
| Entrypoint | Una función decorada con `@entrypoint`, que LangGraph corre como un grafo con un nodo. | [6.3](#s-the-functional-api-entrypoint-and-task) |
| `entrypoint.final` | Un valor de retorno de un entrypoint que separa lo que recibe el llamador de lo que guarda el thread. | [6.3](#s-the-functional-api-entrypoint-and-task) |
| Error handler | Una función que corre después del último intento fallido de un nodo. Recibe el estado y un `NodeError`, y devuelve un update o un `Command`. | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |
| Eval | Una conversación scriptada contra el servicio corriendo, seguida de assertions sobre las llamadas a herramienta, las filas y el estado del thread. | [9.6](#s-evals-that-check-state) |
| Evaluador | Una función que puntúa una fila de un experimento y devuelve un dict con un `key` y un `score`. | [7.7](#s-evaluation-with-langsmith) |
| Example | Una entrada con su output de referencia, como un `langsmith.schemas.Example`. | [7.7](#s-evaluation-with-langsmith) |
| Experimento | Una llamada de `evaluate` sobre un conjunto de ejemplos. | [7.7](#s-evaluation-with-langsmith) |
| Llamada de extracción | Una llamada de `with_structured_output` después de la ejecución del agente, que lee la pregunta y la respuesta final y devuelve el schema. | [4.3](#s-structured-output-which-strategy-on-which-provider) |
| Categoría de fallo | Primera causa aplicable cuando falla una tarea de evaluación, como `wrong_tool`, `wrong_args` o `wrong_final_state`. | [Método de evaluación](#s-ref-the-bench-method) |
| Failure drill | Un script que causa cada fallo conocido a propósito, en una máquina que puedes perder, e imprime lo que verías. | [8.7](#s-a-failure-drill) |
| `FilesystemBackend` | Un backend que mapea las herramientas de archivos de un deep agent a una carpeta en disco, en lugar del estado del agente. | [7.4](#s-deep-agents-0-7) |
| Fork | Un checkpoint nuevo cuyo padre es un checkpoint pasado. Las ejecuciones desde él forman una rama al lado de la vieja. | [6.6](#s-time-travel-replay-update-state-and-forks) |
| Tiempo de framework | El wall time de una tarea menos el tiempo dentro de las llamadas a modelo y las funciones de herramienta. | [1.2](#s-do-you-need-langchain), [2.6](#s-checkpoint-growth-and-the-cost-of-a-superstep) |
| `GraphRunStream` | El objeto que devuelve `stream_events(..., version="v3")`, con eventos raw y vistas tipadas como `messages`. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| Guardrail | Una comprobación dentro del agente que cambia, bloquea o detiene una petición, una respuesta o una llamada a herramienta. | [4.8](#s-guardrails-pii-and-the-decision-middleware-beta) |
| `handle_errors` | El parámetro de `ToolStrategy` que fija el retry después de un error de parseo. `True`, el defecto, reintenta en cada error de parseo. | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) |
| `HumanInTheLoopMiddleware` | El middleware que pausa un agente cuando el modelo pide una herramienta en su mapa `interrupt_on`, y espera una decisión. | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| Idempotency key | Un valor que nombra un efecto secundario, para que el efecto pueda comprobar si ya pasó y saltarse a sí mismo. | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| Herramienta idempotente | Una herramienta que da el mismo resultado y los mismos efectos secundarios cuando la llamas dos veces con los mismos argumentos. | [9.5](#s-timeouts-retries-backup-model-and-shutdown) |
| Interrupt | Una llamada de `interrupt(value)` dentro de un nodo. Detiene la ejecución, guarda un checkpoint y le da `value` al llamador. | [6.4](#s-interrupt-and-resume) |
| Ítem | Un valor en un store, con su namespace, su clave y las veces en que fue creado y actualizado. | [5.4](#s-stores-and-long-term-memory) |
| Jobs por worker | El número de ejecuciones que un queue worker de Agent Server ejecuta al mismo tiempo. | [8.1](#s-agent-server-langgraph-dev-up-and-deploy) |
| `jump_to` | Una clave que devuelve un hook de nodo para mover la ejecución a `model`, `tools` o `end`. | [4.5](#s-middleware-hooks-and-their-order) |
| Grabación del lab | Una ejecución contra un modelo real o una base de datos real en una de nuestras máquinas, conservado como archivos raw en `capture/lab/`. | [Cómo se hizo este manual](#s-ref-how-this-manual-was-made) |
| LangChain | El framework de agentes, en los paquetes `langchain` y `langchain-core`. | [1.1](#s-langchain-langgraph-langsmith-and-deep-agents) |
| LangGraph | El runtime que corre un agente como un grafo de nodos, en el paquete `langgraph`. | [1.1](#s-langchain-langgraph-langsmith-and-deep-agents) |
| LangSmith | La plataforma hospedada para traces, evaluaciones, prompts y deployments, y su paquete cliente `langsmith`. | [1.1](#s-langchain-langgraph-langsmith-and-deep-agents) |
| `max_concurrency` | La clave del config de la ejecución que topea cuántas tareas de un step corren al mismo tiempo. | [4.1](#s-create-agent-and-the-graph-it-builds) |
| Adaptador MCP | La clase `MCPAdapter` en `langchain.mcp`. Conecta a un servidor MCP a través de FastMCP y devuelve sus herramientas como herramientas de LangChain. | [7.3](#s-mcp-with-langchain-mcp) |
| Error de herramienta MCP | Un resultado de herramienta con `isError` en true. Un servidor FastMCP envía uno cuando la herramienta lanza. | [7.3](#s-mcp-with-langchain-mcp) |
| Mensaje | Una entrada en la conversación, con un tipo, un `content` y un `id` opcional. | [3.3](#s-messages-and-content-blocks) |
| Middleware | Un objeto de una subclase de `AgentMiddleware` que `create_agent` corre en puntos fijos del bucle del agente. | [4.5](#s-middleware-hooks-and-their-order) |
| Model profile | Un dict en `model.profile` con los límites y features de un modelo. | [3.2](#s-init-chat-model-and-model-profiles) |
| String de modelo | La forma de texto de un modelo, como `openai:gpt-4.1`, que aceptan `init_chat_model` y `create_agent`. | [3.2](#s-init-chat-model-and-model-profiles) |
| `ModelFallbackMiddleware` | El middleware que llama al siguiente modelo de su lista cuando una llamada a modelo lanza. | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| Namespace, de un store | Una tuple de strings, como `("users", "ada", "memories")`, que agrupa los ítems de un store. Cada string es una label. | [5.4](#s-stores-and-long-term-memory) |
| Namespace, de un subgrafo | El path de una ejecución de subgrafo dentro de su padre, como `inner:<task id>`. Los chunks de stream, los checkpoints y el estado lo llevan. | [6.7](#s-subgraphs-and-multi-agent-patterns) |
| Hook de nodo | Un hook de middleware que `create_agent` convierte en un nodo del grafo. Toma el estado y el runtime. | [4.5](#s-middleware-hooks-and-their-order) |
| Timeout de nodo | El `timeout` de `add_node`, en segundos, para cada intento de un nodo async. | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |
| Escritura pendiente | Un valor que una tarea escribió durante un step, guardado bajo el checkpoint desde el que empezó el step. Puede llegar al saver después del checkpoint de su propio step. Una reanudación lo aplica y no corre esa tarea de nuevo. | [5.2](#s-checkpointers-and-threads), [2.3](#s-the-checkpoint-write-path-and-durability) |
| Modo per-call | `interrupt_mode="per_call"`. Cada llamada pausada recibe su propio interrupt, y una reanudación responde cualquiera de ellos por interrupt id. | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| `PIIMiddleware` | Un middleware que encuentra un tipo de dato personal en mensajes y aplica una strategy a cada match. | [4.8](#s-guardrails-pii-and-the-decision-middleware-beta) |
| Arista plana | Una arista que LangGraph sigue cada vez que termina su nodo fuente. | [6.2](#s-edges-send-and-command) |
| Proyección | Una vista tipada de un mensaje v3, como `message.text`, que devuelve sus propios deltas. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| Piso de Python | La versión de Python más vieja que un paquete declara en `requires-python`. | [3.1](#s-install-and-the-package-map) |
| Límite de recursión | El número de steps después del cual una ejecución lanza `GraphRecursionError`. Cada step cuenta una vez, cualquiera que sea el número de nodos que corran en él. | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |
| Reducer | Una función del valor viejo y un update que devuelve el valor nuevo de una clave de estado. | [6.1](#s-stategraph-state-and-reducers) |
| `RemainingSteps` | Un valor administrado en el estado que sostiene el número de steps que quedan antes del límite. | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |
| Replay | Un `invoke(None, config)` donde `config` nombra un checkpoint pasado. Los nodos en su `next` corren de nuevo. | [6.6](#s-time-travel-replay-update-state-and-forks) |
| Reanudación | Una llamada `invoke` o `stream` con `Command(resume=value)` en el thread de la pausa. La llamada `interrupt` devuelve entonces `value`. | [6.4](#s-interrupt-and-resume) |
| Lista de reanudación | La lista de respuestas que una tarea ha recibido hasta ahora, guardada como una escritura en el canal `__resume__`. | [2.4](#s-interrupt-and-resume-in-the-code) |
| Retriever | Un objeto con `invoke(query)` que devuelve una lista de objetos `Document`, con la clase base `BaseRetriever`. | [7.1](#s-embeddings-splitters-vector-stores-and-retrievers) |
| Resume map | Un `Command(resume=...)` cuyo valor es un dict claveado por interrupt ids. En el pin entra solo en el config de la ejecución. | [9.3](#s-approvals-and-the-idempotency-key) |
| Capa de retry | Una pieza de código que vuelve a llamar al modelo o a la herramienta después de una falla, como el cliente de un paquete de proveedor o `ModelRetryMiddleware`. | [3.2](#s-init-chat-model-and-model-profiles), [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| `RetryPolicy` | Los settings para correr un nodo fallido de nuevo: `max_attempts`, la espera entre intentos y `retry_on`. | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |
| Round trip | Un valor escrito en un checkpoint y leído de vuelta. Hace round trip cuando vuelve con el mismo tipo y un valor igual. | [5.6](#s-serialization-of-state-and-what-does-not-round-trip) |
| Run | Una llamada de `invoke` o `stream`. | [Cómo leer este manual](#s-front) |
| Run task | La tarea `asyncio` que itera `agent.astream` para una ejecución y pone cada evento en una queue que lee la respuesta. | [9.1](#s-the-run-endpoint-and-its-stream) |
| Run tree | El objeto en memoria de una ejecución con traza, `RunTree` en `langsmith`. | [7.6](#s-langsmith-tracing) |
| `Send` | Un valor que nombra un nodo y la entrada de una ejecución de él. Una lista de ellos desde una función de routing arranca una tarea por cada uno. | [6.2](#s-edges-send-and-command) |
| Serializador | El objeto que convierte valores de estado en bytes para un checkpointer y de vuelta. El defecto es `JsonPlusSerializer`. | [5.6](#s-serialization-of-state-and-what-does-not-round-trip) |
| Efecto secundario | Un cambio que un nodo o herramienta hace fuera del estado del grafo, como un cobro o un correo. Un checkpoint no lo deshace. | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| Estado | Los datos compartidos de una ejecución de grafo, declarados como un schema cuyas claves leen y escriben los nodos. | [6.1](#s-stategraph-state-and-reducers) |
| Historial de estado | La lista de checkpoints de un thread, del más nuevo primero, de `get_state_history(config)`. | [6.6](#s-time-travel-replay-update-state-and-forks) |
| Step | Un superstep del bucle de LangGraph, en el que cada nodo que está listo corre una vez. | [Cómo leer este manual](#s-front) |
| Span | Una operación cronometrada de OpenTelemetry, con un nombre, attributes, un status y un padre. | [9.4](#s-opentelemetry-spans-with-langsmith-off) |
| Superstep | Un turno del bucle de LangGraph. Planifica las tareas que están listas, las corre, y luego aplica todas sus escrituras a la vez. | [2.1](#s-the-superstep-loop-plan-execute-update) |
| Store | Un objeto que guarda ítems JSON por namespace y clave, compartido por todos los threads de un grafo. | [5.4](#s-stores-and-long-term-memory) |
| Subconjunto estratificado | Las 30 tareas de bench numeradas 01, 04, 07, 10, 13 y 16 en cada familia, que corrieron los modelos que no corrieron la suite completa. | [El método del bench](#s-ref-the-bench-method) |
| Stream mode | El nombre que pasas como `stream_mode`, que decide qué devuelve `stream` en cada step. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| `StreamPart` | El dict que devuelve `stream(..., version="v2")`, con las claves `type`, `ns` y `data`. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| Pasada estricta | Una pasada de bench donde la respuesta también vino a través de la herramienta `submit_answer`. | [1.2](#s-do-you-need-langchain) |
| Strategy de salida estructurada | La forma en que `create_agent` obtiene un objeto de tu schema del modelo, hacia `structured_response`. | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) |
| Subagente | Un agente que otro agente llama como una herramienta. El llamador ve solo su último mensaje. | [6.7](#s-subgraphs-and-multi-agent-patterns) |
| Subgrafo | Un grafo compilado usado como un nodo de otro grafo. Las claves compartidas de los dos schemas pasan entre ellos. | [6.7](#s-subgraphs-and-multi-agent-patterns) |
| Summary evaluator | Una función que puntúa todas las filas de un experimento a la vez, como una accuracy. | [7.7](#s-evaluation-with-langsmith) |
| Mensaje de resumen | El mensaje humano que `SummarizationMiddleware` escribe en lugar de los mensajes viejos. | [5.5](#s-context-engineering-and-summarization) |
| System prompt | Las instrucciones que van primero en cada petición de modelo de un agente. | [3.5](#s-the-system-prompt) |
| Target, de una evaluación | La función que `evaluate` llama con las entradas de cada ejemplo. | [7.7](#s-evaluation-with-langsmith) |
| Target, de un adaptador MCP | El primer argumento de `MCPAdapter`: una URL `http` o `https`, un `Path`, un transport, un servidor o un config. | [7.3](#s-mcp-with-langchain-mcp) |
| Tarea | Una función decorada con `@task`. Una llamada devuelve un future, y LangGraph guarda su resultado cuando termina. | [6.3](#s-the-functional-api-entrypoint-and-task) |
| Suite de tareas | Las 99 tareas del capture kit, en cinco familias, cada una comprobada por lo que sus herramientas cambiaron. | [1.2](#s-do-you-need-langchain) |
| Splitter de texto | Un objeto que corta un documento en chunks de a lo más `chunk_size` caracteres, con `chunk_overlap` caracteres repetidos. | [7.1](#s-embeddings-splitters-vector-stores-and-retrievers) |
| Thread | La serie de checkpoints guardados bajo un `thread_id`. Un thread es la conversación. | [5.2](#s-checkpointers-and-threads) |
| Herramienta | Una función envuelta por `@tool`, con un nombre, una descripción y un JSON schema para sus argumentos. | [3.4](#s-tools-toolruntime-and-tool-errors) |
| Llamada a herramienta | Una entrada en `AIMessage.tool_calls` con un `name`, `args` parseados y un `id`. | [3.3](#s-messages-and-content-blocks) |
| Tool call id | El id que el modelo le da a cada llamada a herramienta, que el `ToolMessage` de esa llamada lleva de vuelta en `tool_call_id`. | [3.4](#s-tools-toolruntime-and-tool-errors) |
| Error de herramienta | Una falla mientras el agente corre una llamada a herramienta. Su clase decide si la ejecución lanza o continúa. | [3.4](#s-tools-toolruntime-and-tool-errors) |
| Evento de herramienta | Un chunk del stream mode `tools`: `tool-started`, `tool-output-delta`, `tool-finished` o `tool-error`. | [5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) |
| `ToolRuntime` | Un tipo de parámetro que le da a una herramienta el estado, el context, el store, el stream writer y el id de la llamada a herramienta actual. | [3.4](#s-tools-toolruntime-and-tool-errors) |
| Trace | Un árbol de ejecuciones para una llamada de primer nivel, cada uno con un nombre, un run type, inputs, outputs, un error y sus ejecuciones hijas. | [7.6](#s-langsmith-tracing) |
| `trim_messages` | Una función en `langchain_core.messages` que conserva los primeros o los últimos mensajes de una lista hasta un budget de tokens. | [5.5](#s-context-engineering-and-summarization) |
| Turno | Un mensaje humano y todo hasta la respuesta. | [Cómo leer este manual](#s-front) |
| Retriever de vector store | El retriever que devuelve `as_retriever()`. Corre una búsqueda en el store con los `search_kwargs` que le diste. | [7.1](#s-embeddings-splitters-vector-stores-and-retrievers) |
| Filesystem virtual | El canal `files` en el estado de un deep agent. Con el backend por defecto, las herramientas de archivos nunca tocan el disco. | [7.4](#s-deep-agents-0-7) |
| Hook wrap | Un hook de middleware que toma un request y un `handler`, y llama al handler para correr el modelo o la herramienta. | [4.5](#s-middleware-hooks-and-their-order) |

Sources: the definitions in front.md and in every file under sections/; libs/langchain_v1/langchain/agents/factory.py and libs/langchain_v1/langchain/agents/middleware/types.py at langchain==1.5.0; libs/langgraph/langgraph/types.py at langgraph 1.2.22.