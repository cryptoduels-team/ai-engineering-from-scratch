# Kit de captura de LangChain 101

Cada listado de LangChain 101 se corta de un archivo en `out/`. El kit maneja LangChain, LangGraph, Deep Agents, `langchain.mcp` y el SDK de LangSmith en un solo proceso Python. Donde un escenario necesita un modelo, el modelo es real: `ChatOllama` con `qwen3:4b-instruct-2507-q4_K_M`, y `OllamaEmbeddings` con `nomic-embed-text` para los embeddings. Ningún escenario usa un modelo de chat falso o guionizado, ni un embedding falso.

Los escenarios vienen en dos tipos.

- **Capturas sin modelo**: no llaman a ningún modelo: versiones, mensajes, esquemas de herramientas, estructura del grafo, durabilidad, interrupciones en un grafo simple, reductores, la API funcional, subgrafos, manejadores de errores y el límite de recursión. Son deterministas, y `--check` las ejecuta de nuevo y compara byte a byte.
- **Capturas grabadas**: llaman a un modelo: el de chat, el de embeddings o ambos. Cada archivo tiene una línea `Recorded on ...` bajo su título con la fecha, la máquina, la versión de Ollama, los modelos que respondieron y los ajustes de `ChatOllama` cuando respondió un modelo de chat. Un archivo donde respondió el modelo de embeddings dice `OllamaEmbeddings settings: none beyond the model name.`. Un modelo puede responder de otra forma en una ejecución nueva, así que `--check` no las ejecuta de nuevo. En su lugar comprueba la estructura que debe mantenerse en cada archivo guardado, e imprime una línea `skipped:`.

```bash
python3 capture/run.py                # writes every file in capture/out/; needs Ollama
python3 capture/run.py --model-free   # writes only the model-free files; needs no network
python3 capture/run.py --check        # model-free: byte for byte; recorded: structure only, then one skipped: line
python3 capture/run.py --check --live # also records the model scenarios again into a temporary folder and checks their structure
```

Ejecútalos desde el directorio del manual. `--check` imprime `ok: N model-free files match`, `ok: M recorded files have their model line and expected structure`, y `skipped: running the M recorded scenarios again needs Ollama with qwen3:4b-instruct-2507-q4_K_M and nomic-embed-text; run.py --check --live does it`. Ante deriva imprime un diff o la estructura que falta, luego `drift: ...`, y sale con estado 1.

La comprobación de estructura de un archivo grabado necesita la línea `Recorded on ...`, que no aparezca `SCENARIO FAILED` ni `network attempts blocked`, y cada cadena que `expect.py` enumera para ese escenario. Esas cadenas son los hechos en los que se apoya el manual: tipos de mensaje, nombres de herramientas, clases de error y recuentos que hizo el modelo. No son la redacción del modelo.

## Instalación

El kit necesita Python 3.13 y las versiones exactas de `requirements.txt`.

```bash
python3.13 -m venv capture/.venv
capture/.venv/bin/pip install -r capture/requirements.txt
```

Cuando el intérprete que ejecuta `run.py` no tiene los paquetes fijados, `run.py` se ejecuta de nuevo con `capture/.venv/bin/python`, o con el intérprete de `LANGCHAIN101_PYTHON`. Cuando no encuentra ninguno, `--check` imprime `skipped:` con el motivo y sale con 0, y una ejecución normal sale con 1. `capture/.venv/` está ignorado por git.

También puedes ejecutar el kit de un escenario a la vez: `python3 capture/run.py mw-hitl stream-v2` escribe solo los archivos cuyos nombres empiezan con esas palabras, y deja el resto de `out/` como está. Una ejecución normal nunca borra un archivo de `out/`.

## El modelo

Las capturas grabadas necesitan Ollama con `qwen3:4b-instruct-2507-q4_K_M` y `nomic-embed-text` descargados. `LC101_OLLAMA_URL` fija el servidor, y el valor por defecto es `http://127.0.0.1:11434`. `LC101_MACHINE` fija el nombre de máquina que va en la línea `Recorded on ...`.

`common.llm()` construye cada modelo de chat del kit:

| Ajuste | Valor | Por qué |
|---|---|---|
| `model` | `qwen3:4b-instruct-2507-q4_K_M` | un modelo instruct pequeño que llama a herramientas y no tiene salida de razonamiento |
| `temperature` | `0` | el mismo prompt da la misma respuesta en una máquina, casi siempre |
| `seed` | `42` | fija el muestreador donde temperature 0 todavía deja una elección |
| `num_ctx` | `16384` | el prompt de sistema de Deep Agents y sus herramientas necesitan más que el valor por defecto |
| `num_predict` | `512` | un tope por respuesta, para que un modelo que se repite se detenga |

`20-mw-decisions.txt` también construye `qwen3:8b` como la ruta `deep` de `ModelRouterMiddleware`. Es una opción que el router puede elegir, y en la grabación el router eligió `fast`, así que `qwen3:8b` no recibió ninguna llamada. Ningún escenario necesita salida de razonamiento, así que ningún otro escenario construye `qwen3:8b`.

El modelo es real, así que los prompts del kit piden el comportamiento que muestra un escenario, como dos llamadas a herramientas en una respuesta o un valor dado como palabra. El modelo no siempre hace lo que pide el prompt, y el archivo registra lo que hizo. Cada sección del manual describe la ejecución grabada, no la petición.

Los fallos también son reales:

- Una herramienta que falla es una función Python que lanza una excepción, como `flaky_disk` y `flaky_fetch`.
- Un modelo que falla es `ChatOllama` apuntado a `http://127.0.0.1:9`, donde nada escucha, así que la conexión se rechaza.
- Un modelo que falla y luego funciona es `ChatOllama` apuntado a `FlakyEndpoint` en `common.py`. Es un relé TCP en `127.0.0.1` que cierra las primeras conexiones que acepta y reenvía el resto a Ollama.
- Un modelo de decisión para `ModelRouterMiddleware` y `AutoModeMiddleware` es `OllamaDecisionModel` en `common.py`. LangChain trae modelos de decisión solo para OpenAI y Google. El modelo del kit envía cada pregunta y el estado a `ChatOllama` en modo JSON y convierte la respuesta JSON en la respuesta tipada.

Cada escenario que llama al modelo de chat registra lo que recibió el modelo mediante un manejador de callback, `common.Recorder`. Enumera los mensajes de cada llamada, recortados a 80 caracteres, y las herramientas vinculadas a la llamada.

`common.embeddings()` construye el modelo de embeddings del kit: `OllamaEmbeddings(model="nomic-embed-text")` de `langchain-ollama`, en el mismo servidor de Ollama, sin otra opción fijada. El tag en la invitada de servidor x86 es `nomic-embed-text:latest`, id `0a109f422b47`, el mismo que en la Mac. Un vector tiene 768 números. `33-store.txt` lo usa como índice de `InMemoryStore`, `39-retrieval.txt` como embedding de `InMemoryVectorStore`, y `47-retrieval-agent.txt` detrás del retriever que llama Qwen3 4B. Estos tres archivos son archivos grabados, porque un modelo de embeddings es un modelo: las puntuaciones y el orden de los resultados vienen de él.

## El pin

| Paquete | Versión |
|---|---|
| langchain | 1.5.0 |
| langchain-core | 1.8.0 |
| langgraph | 1.2.22 |
| langgraph-checkpoint | 4.3.2 |
| langgraph-prebuilt | 1.1.2 |
| langgraph-checkpoint-sqlite | 3.1.3 |
| deepagents | 0.7.38 |
| langsmith | 0.14.17 |
| fastmcp | 4.2.0 (resuelto por `langchain[mcp]`, que pide `fastmcp>=4.0.11`) |
| mcp | 2.3.0 |
| langchain-text-splitters | 1.1.3 |
| langchain-ollama | 1.1.0 (`ChatOllama`, el modelo de cada captura grabada) |
| langchain-openai, langchain-anthropic | 1.8.0, 1.7.10 (solo para construir modelos sin conexión en `01`) |
| pydantic | 2.14.3 |
| numpy | 2.5.4 (necesario para `InMemoryVectorStore`, que puntúa con similitud de coseno en NumPy) |

`requirements.txt` también fija los paquetes transitivos cuyo código aparece en la salida: `langchain-protocol` (las formas de evento v3), `langgraph-sdk`, `fastmcp-slim`, `mcp-types`, `openai`, `anthropic`, `ollama`, `aiosqlite` y `uuid-utils`. `00-versions.txt` registra lo que se instaló.

## Cómo se mantiene estable la salida

- Los escenarios corren de uno en uno, en un orden fijo, en un solo proceso. `run.py` se ejecuta de nuevo con `PYTHONHASHSEED=0` y `TZ=UTC`.
- `run.py` quita cada variable `LANGSMITH_*`, `LANGCHAIN_*`, `LANGGRAPH_*`, `OPENAI_*`, `ANTHROPIC_*` y `LC_*`, y luego fija `LANGSMITH_TRACING=false`. El trazado encendido enviaría las ejecuciones fuera, y LangGraph lee `LANGGRAPH_DEFAULT_RECURSION_LIMIT`.
- `run.py` reemplaza `socket.getaddrinfo`, así que cada host salvo `localhost` y `127.0.0.1` falla al resolverse. Ollama está en `127.0.0.1`. Una captura que intentara alcanzar otro host terminaría con `network attempts blocked: <host>`. Ningún archivo tiene esa línea, y la comprobación falla si aparece.
- El middleware de reintentos corre con `initial_delay=0.0` y `jitter=False`. `RetryPolicy` corre con `initial_interval=0.0` y `jitter=False`.
- `16` ordena sus interrupciones por el primer argumento de cada llamada antes de escribirlas.
- Cada archivo se enmascara al escribirse. Las máscaras están abajo.

### Máscaras

Cada máscara reemplaza un valor que cambia en cada ejecución. Una máscara numerada cuenta hacia arriba en el orden de primera aparición en un archivo, así el mismo id conserva el mismo token dentro del archivo. `25-stream-events-v3.txt` y su `.events.json` comparten un recuento.

| Patrón | Se reemplaza con | Qué es |
|---|---|---|
| UUID (`8-4-4-4-12` hex) | `<uuid-N>` | ids de mensaje (`lc_run--<uuid-N>-0` del modelo, un UUID desnudo de `add_messages`), ids de llamada a herramienta de `ChatOllama`, ids de bloque de contenido MCP (`lc_<uuid-N>`), ids de checkpoint, ids de ejecución, ids de traza, ids de tarea dentro de namespaces de checkpoint como `model:<uuid-N>` |
| 32 caracteres hex con al menos una letra | `<hex-N>` | ids de interrupción |
| `<32 digits>.0.<digits>` | `<32 digits>.<random>` | versiones de canal en un checkpoint. `InMemorySaver` añade un float aleatorio a cada versión |
| hora ISO 8601 | `<time>` | `created_at` de una respuesta de Ollama, `created_at` y `updated_at` de los elementos de almacén, horas de archivo de Deep Agents. Un solo token para cada hora, porque dos sellos pueden caer en el mismo microsegundo o no |
| un entero bajo una clave que termina en `_duration` | `<ns>` | los tiempos que Ollama pone en `response_metadata`, en nanosegundos |
| `YYYYMMDDTHHMMSS...Z` | `<dotted-time>` | la parte de tiempo de un `dotted_order` de LangSmith |
| un número mayor que 1e9 bajo la clave `timestamp`, `created_at`, `updated_at`, `start_time`, `end_time`, `ts` o `time` | `<epoch-ms>` | horas de evento de stream v3 |
| el directorio temporal | `<tmp>`, y `<tmp>/m101` para una carpeta que hizo el kit | el archivo SQLite, el espacio de trabajo del shell y de búsqueda de archivos |
| `.../site-packages/` | `<site-packages>/` | rutas en un marco de pila |
| `0x` y 6 o más dígitos hex | `0x<addr>` | direcciones de objeto en un `repr` |
| `elapsed: 0.052s` | `elapsed: <seconds>` | el tiempo medido en un mensaje `NodeTimeoutError` |
| `/home/<name>` o `/Users/<name>` | `<home>` | la carpeta home de la máquina que grabó |
| `127.0.0.1:<port>` distinto de `11434` y `9` | `127.0.0.1:<port>` | el puerto aleatorio de `FlakyEndpoint` |

El kit no registra `ResourceWarning`. `ShellToolMiddleware` deja dos tuberías abiertas tras la ejecución, y el aviso aparece cuando corre el recolector de basura, que no ocurre en un punto fijo.

## Procesos y servidores

| Qué | Dónde | Qué muestra |
|---|---|---|
| el proceso de captura | en proceso | todo lo de abajo |
| Ollama | `127.0.0.1:11434`, en la máquina que graba | cada llamada al modelo |
| `FlakyEndpoint` | en proceso, un relé TCP en un puerto aleatorio de `127.0.0.1` | una llamada al modelo que falla dos veces y luego funciona, en `12` |
| servidor FastMCP `calc` | en proceso, pasado a `MCPAdapter` como objeto `FastMCP`, sin puerto | herramientas MCP, un error de herramienta, un recurso |
| SQLite | un archivo en una carpeta temporal | `SqliteSaver` a través de un reinicio |
| `/bin/sh` | un proceso hijo iniciado por `ShellToolMiddleware`, en una carpeta temporal | la herramienta de shell |
| un cliente de LangSmith | en proceso, con una sesión HTTP que responde 200 y registra cada petición | lo que envía `tracing_context(enabled="local")` |

El kit se ata a un solo puerto, el de `FlakyEndpoint`, y solo mientras corre `12`.

## Los archivos de salida

| Archivo | Muestra |
|---|---|
| `00-versions.txt` | versión menor de Python y versión instalada de cada paquete fijado |
| `01-init-chat-model.txt` | `init_chat_model` para OpenAI, Anthropic y Ollama, los perfiles de modelo, la inferencia de proveedor, el error por un nombre desconocido, un modelo configurable, los ajustes del `ChatOllama` del kit |
| `02-messages.txt` | tipos de mensaje, coerción de dict y tupla, `content_blocks`, bloques multimodales, razonamiento al estilo Anthropic analizado en bloques estándar, suma de fragmentos, unión de fragmentos de llamada a herramienta, `trim_messages` |
| `03-tools.txt` | el esquema de `@tool`, un parámetro `ToolRuntime` oculto al modelo, una herramienta `ToolRuntime` invocada fuera de un agente |
| `04-tool-errors.txt` | una herramienta que lanza una excepción (la ejecución la propaga), una petición con argumentos malos que el modelo corrigió solo, un valor fuera del esquema que el modelo rechazó, `ToolErrorMiddleware`, un prompt que nombra una herramienta ausente, y una herramienta quitada entre dos despliegues (un `ToolMessage` de error) |
| `05-agent-graph.txt` | nodos, aristas y Mermaid de `create_agent`, `recursion_limit` 9999, el modo de stream por defecto `updates` |
| `06-agent-run.txt` | una ejecución completa y lo que recibió el modelo en cada llamada, con el prompt de sistema |
| `07-structured-output.txt` | `AutoStrategy` eligiendo `ToolStrategy` o `ProviderStrategy` por perfil, `ProviderStrategy` como formato de esquema JSON de Ollama, `ToolStrategy` con un TypedDict y una dataclass (Ollama rechazó la tercera petición con un 400), un esquema JSON crudo, una unión, `ToolStrategy` y `ProviderStrategy` con la herramienta `add` vinculada |
| `08-structured-errors.txt` | prompts que piden un valor inválido (el modelo envió valores válidos), dos llamadas estructuradas en un mensaje y el reintento, un mensaje de reintento propio, `handle_errors=False`, `ProviderStrategy` con prompts para una palabra, un decimal y texto simple, una herramienta normal antes de la llamada estructurada |
| `09-middleware-order.txt` | tres middlewares con cada hook: nodos del grafo, aristas y el orden de los hooks para un ida y vuelta de herramienta |
| `10-mw-summarization.txt` | `SummarizationMiddleware` con un disparador por mensaje, y sin disparador |
| `11-mw-call-limits.txt` | límites de ejecución y de hilo de `ModelCallLimitMiddleware`, `ToolCallLimitMiddleware` con `continue`, `end` y `error` |
| `12-mw-retries.txt` | `ToolRetryMiddleware` y `ModelRetryMiddleware`: éxito tras fallos (a través de `FlakyEndpoint` para el modelo), reintentos agotados, `on_failure="error"`, un filtro `retry_on` |
| `13-mw-fallback-refusal.txt` | `ModelFallbackMiddleware` con un primario en un puerto muerto, una cadena en la que todos los modelos fallan, una negativa en texto con y sin `ModelRefusalMiddleware`, y con un respaldo delante |
| `14-mw-pii.txt` | `PIIMiddleware` con `redact`, `mask`, `hash`, `block`, sobre la salida, y con un detector de regex propio |
| `15-mw-hitl-batched.txt` | `HumanInTheLoopMiddleware` en modo agrupado: la interrupción, editar y rechazar, un número equivocado de decisiones, responder |
| `16-mw-hitl-per-call.txt` | modo por llamada: una interrupción por llamada con su `response_schema`, un mapa de reanudación por id de interrupción, una respuesta que el esquema rechaza |
| `17-mw-todo-context-editing.txt` | `TodoListMiddleware` y `state["todos"]`, `ContextEditingMiddleware` con `ClearToolUsesEdit` |
| `18-mw-selection-emulation.txt` | `LLMToolSelectorMiddleware`, `LLMToolEmulator`, `ProviderToolSearchMiddleware` (error en `ChatOllama`, paso directo sin nada diferido), `dynamic_prompt` |
| `19-mw-shell-files.txt` | `FilesystemFileSearchMiddleware` sin ripgrep, `ShellToolMiddleware` con `HostExecutionPolicy` en dos ejecuciones; el modelo envió cada comando de shell y cada `include` como objeto, así que esas llamadas fallaron la validación |
| `20-mw-decisions.txt` | `ModelRouterMiddleware` (beta) y `AutoModeMiddleware` con `OllamaDecisionModel`, la respuesta del modelo de decisión para cada llamada |
| `21-stream-updates-values.txt` | `stream_mode` `updates`, `values` y el predeterminado |
| `22-stream-messages.txt` | fragmentos de token de `stream_mode="messages"` con metadatos, y tuplas `["updates", "messages"]` |
| `23-stream-tasks-custom-debug.txt` | `tasks`, `custom` y `debug` (los cuatro primeros fragmentos de cada uno) |
| `24-stream-v2.txt` | dicts `StreamPart` de `version="v2"`, `invoke(version="v2")` y `GraphOutput`, la deprecación de `result[key]` |
| `25-stream-events-v3.txt` | `stream_events(version="v3")`: el aviso de beta, los miembros de `GraphRunStream`, la secuencia de eventos, el `stream_mode` rechazado, `stream_events` v2 síncrono sin implementar |
| `25-stream-events-v3.events.json` | cada trama de evento v3 de esa ejecución |
| `26-stream-tools-mode.txt` | el modo de stream `tools`, `emit_output_delta`, `tools` con `updates` en v2 |
| `27-stream-tool-call-chunks.txt` | cómo transmite `ChatOllama` una llamada a herramienta en modo `messages`, sola y después de texto |
| `28-checkpoint-memory.txt` | `InMemorySaver` en dos turnos, `get_state`, una tupla de checkpoint cruda, aislamiento de hilos, `delete_thread`, el error de `thread_id` ausente |
| `29-checkpoint-sqlite.txt` | `SqliteSaver` en dos turnos y una reapertura del archivo, las tablas y las filas |
| `30-state-history-forks.txt` | `get_state_history`, reproducción desde un checkpoint (la herramienta corre de nuevo), un fork de `update_state`, `update_state(as_node="tools")` |
| `31-durability.txt` | `sync`, `async`, `exit` con un checkpointer y los checkpoints que guarda cada uno; cada modo sin checkpointer, y la caída de `sync` del issue #9267; `checkpoint_during` obsoleto |
| `32-interrupt-resume.txt` | `interrupt()` y `Command(resume=...)`, el nodo corriendo de nuevo desde arriba, dos interrupciones en un nodo, `response_schema`, una interrupción sin checkpointer, una reanudación de un hilo terminado |
| `33-store.txt` | put y get de `InMemoryStore`, `list_namespaces`, búsqueda por prefijo, un filtro, delete, un índice con `nomic-embed-text` y dos consultas |
| `34-stategraph-reducers-send-command.txt` | reductores `operator.add`, abanico de `Send`, `Command(goto=...)`, una escritura concurrente sin reductor, `add_messages`, `MessagesState` |
| `35-functional-api.txt` | `@entrypoint` y `@task` con una interrupción dentro de una tarea, reanudación, `entrypoint.final` con `previous` |
| `36-subgraphs.txt` | un subgrafo compilado como nodo, Mermaid con `xray`, namespaces con `subgraphs=True`, una interrupción dentro del subgrafo |
| `37-error-handler-timeout.txt` | `RetryPolicy` y luego un `error_handler` de nodo, `set_node_defaults(error_handler=...)`, un `timeout` de nodo, un timeout capturado por un manejador |
| `38-recursion-limit.txt` | `recursion_limit=5`, el límite por defecto (10007), `RemainingSteps` |
| `39-retrieval.txt` | `RecursiveCharacterTextSplitter`, `OllamaEmbeddings` con `nomic-embed-text`, búsqueda en `InMemoryVectorStore` para tres consultas, filtro, delete, MMR |
| `40-mcp.txt` | aviso de beta de `langchain.mcp`, `MCPAdapter.list_tools()` en un servidor FastMCP en proceso, resultados y artefactos de herramienta, un error de herramienta MCP, una lectura de recurso por `adapter.client`, el error de objetivo de cadena desnuda |
| `41-deep-agent.txt` | nodos de `create_deep_agent`, una ejecución con `add`, `write_file`, `ls` y un subagente `task`, `files` en el estado, las herramientas vinculadas en cada llamada, ambos prompts de sistema |
| `42-langsmith.txt` | `traceable` con el trazado apagado, árboles de ejecución de `tracing_context(enabled="local")` por `on_end`, una ejecución con error, las peticiones que envía una traza local cuando envuelve una ejecución de `create_agent`, `collect_runs` con `enabled=False`, y `evaluate(upload_results=False)` sobre una función, un agente y un agente con el trazado apagado |
| `43-tool-runtime-agent.txt` | `context` y el stream propio de una herramienta `ToolRuntime` dentro de un agente |
| `44-store-agent.txt` | una herramienta que lee el almacén por `ToolRuntime`, para dos usuarios |
| `45-subgraph-agent.txt` | un agente como nodo de subgrafo, con sus namespaces |
| `46-recursion-agent.txt` | un modelo al que se le pide llamar a una herramienta sin fin, con `recursion_limit=6` |
| `47-retrieval-agent.txt` | un retriever sobre `nomic-embed-text` envuelto como herramienta, llamado por el modelo |
| `48-draw-agent.txt` | `get_graph()` del grafo de `create_agent` con los datos de sus nodos y sus metadatos, `draw_mermaid()`, `draw_ascii()` (ImportError: no hay `grandalf` en el pin), y los valores por defecto de `draw_mermaid_png()`, que no se llama |
| `49-draw-middleware.txt` | nodos, aristas, Mermaid y `draw_ascii()` del agente con `middleware=[A, B, C]` |
| `50-draw-fanout.txt` | lo mismo para el grafo de chiste de `Send` y `Command` |
| `51-draw-functional.txt` | lo mismo para un `@entrypoint` |
| `52-draw-subgraph.txt` | lo mismo para el grafo padre de `36`, con `get_graph()` y `get_graph(xray=True)` |
| `53-draw-deep-agent.txt` | lo mismo para `create_deep_agent`, y sus nodos con `xray=True` |
| `54-draw-service-agent.txt` | lo mismo para `build_agent` del servicio de producción en `lab/prodapp-mac/code`, con un sustituto para su módulo de OpenTelemetry |

Los archivos `00` a `03`, `05`, `31`, `32`, `34` a `38` y `48` a `54` no usan modelo. Los otros son grabados. `33` y `39` llaman solo al modelo de embeddings. `43` a `47` guardan la parte con modelo de un escenario cuya otra parte quedó sin modelo, así que vienen después de la lista principal. `48` a `54` construyen cada grafo del manual y escriben su texto Mermaid, y vienen al final. Construyen modelos pero no llaman a ninguno, y nunca llaman a `draw_mermaid_png()`, que alcanza la red.

## Las grabaciones de laboratorio

`capture/lab/` guarda grabaciones crudas de ejecuciones con un modelo real o una base de datos real, en la Mac y en una invitada de servidor x86. `labsum.py` calcula un resumen de cada conjunto de datos en `capture/lab/summary/`, y los gráficos y los números medidos del manual leen esos resúmenes. Un `run.py` normal los escribe, y `run.py --check` los calcula de nuevo y compara, y luego imprime una línea `skipped:`, porque grabar las ejecuciones de nuevo necesita Ollama y Postgres. `capture/lab/README.md` enumera cada carpeta. Las carpetas `chat-ui-mac/`, `T22-sec-fs-permissions-mac/` y `T23-sec-store-namespace-mac/` guardan las ejecuciones de Agent Chat UI y de las reglas de archivos y los namespaces de almacén de Deep Agents.

## Qué no captura el kit

- Otro proveedor distinto de Ollama: bytes de petición y fragmentos en flujo de OpenAI o Anthropic. Las grabaciones de laboratorio cubren algunos de ellos.
- `ProviderToolSearchMiddleware` con un aplazamiento real. Necesita un modelo de Anthropic o OpenAI, así que en `ChatOllama` lanza `ValueError`.
- `ModelRefusalMiddleware` lanzando una excepción. Actúa sobre un bloque de contenido `refusal`, y Ollama nunca envía uno. Qwen3 4B rechazó en texto simple, que pasa de largo.
- Un error de validación de un modelo real. Preguntado por un decimal en un campo entero, una palabra para un número o un valor fuera de rango, Qwen3 4B envió argumentos válidos o rechazó en texto. Los argumentos malos del kit vienen de la herramienta de shell en `19`.
- Trazado de LangSmith a un servidor, conjuntos de datos, experimentos que suben, y el hub de prompts. El kit envía trazas a un cliente con una sesión HTTP de grabación, ejecuta `evaluate` con `upload_results=False` y registra lo que un cliente habría enviado.
- `langchain.mcp` sobre transportes stdio y HTTP, elicitación y OAuth. El kit usa solo el transporte en proceso.
- `PostgresSaver` y `PostgresStore`. Necesitan un Postgres en ejecución.
- Agent Server (`langgraph dev`, `up`, `deploy`).
- Tiempos de ningún tipo. El kit enmascara los tiempos de cada respuesta, y nada en `out/` es una medida.

## En qué se diferencia el kit del comportamiento de referencia

- El modelo es un modelo de 4B en CPU. Un modelo más grande, o uno alojado, hace otras elecciones: puede llamar a una herramienta que Qwen3 4B se saltó, o saltarse una que llamó.
- Dos grabaciones de un escenario pueden diferir, incluso a temperature 0 con seed. En una grabación de `20`, el modelo de decisión también bloqueó `add`. El archivo en `out/` es una ejecución, y la comprobación de estructura vale para cada ejecución.
- `ChatOllama.bind_tools` descarta `tool_choice`, así que el `tool_choice="any"` de `ToolStrategy` no tiene efecto en Ollama.
- El cliente de LangSmith en `42` usa una sesión HTTP de grabación. Un cliente real envía las mismas peticiones a `api.smith.langchain.com`.
- La herramienta de shell corre con `PATH=/usr/bin:/bin` y `LC_ALL=C`.
- `ChatOllama` pone cada llamada a herramienta entera, con su id, en un fragmento, y luego envía un fragmento vacío con `chunk_position="last"`. Así la ejecución v3 en `25` tiene un `tool-call-delta` para la llamada. El puente v3 descarta una pieza de una llamada a herramienta que viaja en un fragmento marcado como último (laboratorio T08, sección 3.4). Ninguna ejecución grabada perdió una: la herramienta de `25` corrió con `{"a": 2, "b": 3}`.
