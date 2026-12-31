# Stream modes y tipos de eventos

> En `langgraph` 1.2.22, los ocho modos de transmisión, las dos versiones de fragmentos y el protocolo de eventos beta tienen formatos definidos.

Cada fila de esta página viene del código de `langgraph` 1.2.22 o de una captura de la misma ejecución de agente. Esa ejecución hace dos llamadas a modelo y una llamada a herramienta. [La sección 5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) explica cuándo usar cada mode.

## Los modes de stream

El tipo `StreamMode` lista siete modes {{code libs/langgraph/langgraph/types.py:132-134}}. El bucle también acepta `tools`, que el tipo deja fuera {{code libs/langgraph/langgraph/pregel/main.py:2949-2950}}. El registro de [la página de fuentes](#s-ref-sources-and-conflicts) registra ese gap como D4.

| Mode | Un chunk en v1 | Chunks en nuestra ejecución | Captura |
|---|---|---|---|
| `values` | el estado entero después de cada step | 4 | `21-stream-updates-values.txt` |
| `updates` | un dict del nombre de nodo al update que devolvió el nodo | 3 | `21-stream-updates-values.txt` |
| `messages` | una tuple de un chunk de mensaje y un dict de metadata | 13 | `22-stream-messages.txt` |
| `custom` | el valor que un nodo o herramienta pasó a `stream_writer` | 0, porque ninguna herramienta escribió uno | `23-stream-tasks-custom-debug.txt` |
| `tasks` | un inicio de tarea con `id`, `name`, `input` y `triggers`, o un resultado de tarea con `error` y `result` | 6 | `23-stream-tasks-custom-debug.txt` |
| `debug` | un dict con `step`, `timestamp`, un `type` de `checkpoint`, `task` o `task_result`, y un `payload` | 6, sin checkpointer | `23-stream-tasks-custom-debug.txt` |
| `checkpoints` | un checkpoint en la forma de `get_state` | fuera del kit | ninguna |
| `tools` | un evento de herramienta, como muestra la tabla de abajo | 4, en el agente `slow_sum` | `26-stream-tools-mode.txt` |

Un grafo `create_agent` hace stream de `updates` cuando no pasas ningún mode {{code libs/langgraph/langgraph/graph/state.py:1357}}. Un objeto `Pregel` plano hace stream de `values` {{code libs/langgraph/langgraph/pregel/main.py:715}}. Dentro de otro grafo, un grafo sin mode también hace stream de `values` {{code libs/langgraph/langgraph/pregel/main.py:2850-2857}}.

La metadata de un chunk `messages` sostiene `langgraph_node`, `langgraph_step`, `langgraph_triggers`, `ls_provider` y `ls_model_type`, entre otras claves. Lee `langgraph_node` para distinguir el modelo de un agente de un modelo dentro de una herramienta.

## La forma de un chunk en v1

| Llamada | Qué devuelve `stream` |
|---|---|
| un mode | el chunk |
| una lista de modes | una tuple `(mode, chunk)` |
| un mode con `subgraphs=True` | una tuple `(namespace, chunk)` |
| una lista de modes con `subgraphs=True` | una tuple `(namespace, mode, chunk)` |

## StreamPart en v2

Con `version="v2"`, cada chunk es un `TypedDict` con las claves `type`, `ns` y `data`, pidas los modes que pidan. El valor `v2` llegó en `langgraph` 1.1.0.

| Tipo | Valor de `type` | Línea en `types.py` |
|---|---|---|
| `ValuesStreamPart` | `values` | 274 |
| `UpdatesStreamPart` | `updates` | 286 |
| `MessagesStreamPart` | `messages` | 298 |
| `CustomStreamPart` | `custom` | 311 |
| `CheckpointStreamPart` | `checkpoints` | 322 |
| `TasksStreamPart` | `tasks` | 330 |
| `DebugStreamPart` | `debug` | 345 |

{{code libs/langgraph/langgraph/types.py:274-379}}

`invoke(..., version="v2")` devuelve un `GraphOutput` con `value` e `interrupts` {{code libs/langgraph/langgraph/types.py:381-421}}. Acceder a él como un dict aún funciona, y avisa `LangGraphDeprecatedSinceV11`, como muestra la captura `24-stream-v2.txt`.

## Eventos de herramienta

El mode `tools` devuelve un dict por cada evento de herramienta. Su clave `event` nombra la clase:

| `event` | Otras claves | En nuestra ejecución |
|---|---|---|
| `tool-started` | `tool_call_id`, `tool_name`, `input` | 1 |
| `tool-output-delta` | `tool_call_id`, `delta` | 2, desde `runtime.emit_output_delta` |
| `tool-finished` | `tool_call_id`, `output`, el `ToolMessage` | 1 |
| `tool-error` | definido por el protocolo | 0 |

{{code libs/prebuilt/langgraph/prebuilt/tool_node.py:1766}} {{code langchain_protocol/protocol.py:518-534}}

## stream_events v3

`stream_events` tiene por defecto `version="v2"`, y debes nombrar `v3` {{code libs/langgraph/langgraph/pregel/main.py:3751-3758}}. La versión v3 es beta, y avisa `LangChainBetaWarning: The v3 streaming protocol on Pregel is experimental.` {{code libs/langgraph/langgraph/pregel/main.py:3617}}. Devuelve un `GraphRunStream`, cuyos miembros públicos en la captura `25-stream-events-v3.txt` son `abort`, `extensions`, `interleave`, `interrupted`, `interrupts`, `lifecycle`, `messages`, `output`, `subagents`, `subgraphs`, `tool_calls` y `values`.

| Regla | Dónde |
|---|---|
| `stream_mode` y `subgraphs` lanzan `TypeError` bajo v3. | {{code libs/langgraph/langgraph/pregel/main.py:395-400}} |
| Un `stream_events` sync con v1 o v2 lanza `NotImplementedError`. Usa `astream_events` para esas versiones. | {{code libs/core/langchain_core/runnables/base.py:1818}} |
| El kit fija las formas de evento con `langchain-protocol` 0.0.21. | `capture/requirements.txt` |

Cada evento raw es un frame con `type` `event`, un `method`, `params` con `namespace`, `timestamp` y `data`, y un número `seq`. Nuestra ejecución dio 23 frames: 4 `values`, 17 `messages` y 2 `tools`.

| `method` | Qué sostiene `data` | Línea en `protocol.py` |
|---|---|---|
| `lifecycle` | el status de un grafo o un subagente: `started`, `running`, `completed`, `failed` o `interrupted` | 269, 462 |
| `messages` | un evento de mensaje y su metadata | 273 |
| `tools` | un evento de herramienta | 277 |
| `input.requested`, `input.answered` | un interrupt y su respuesta | 281, 285 |
| `values`, `updates`, `checkpoints`, `custom`, `tasks` | los datos del mode v1 del mismo nombre | 289 a 305 |

{{code langchain_protocol/protocol.py:269-306}}

Un frame `messages` lleva uno de estos eventos por un mensaje de modelo:

| Evento | Claves | En nuestra ejecución |
|---|---|---|
| `message-start` | `role`, `id` | 2 |
| `content-block-start` | `index`, `content` | 2 |
| `content-block-delta` | `index`, `delta`, como `{"type": "text-delta", "text": "The"}` | 9, de los cuales 8 son `text-delta` y 1 es `tool-call-delta` |
| `content-block-finish` | `index`, `content`, el bloque entero | 2 |
| `message-finish` | ninguna en nuestra ejecución | 2 |
| `error` | definido por el protocolo | 0 |

{{code langchain_protocol/protocol.py:470-495}}

Un proveedor que hace stream de los argumentos de una llamada a herramienta envía deltas `tool-call-delta` {{code langchain_protocol/protocol.py:177}}. `ChatOllama` envía cada llamada entera en un chunk antes del último. Así que la ejecución v3 del kit tiene un `tool-call-delta`, que lleva la llamada entera.

Sources: libs/langgraph/langgraph/types.py, libs/langgraph/langgraph/pregel/main.py, and libs/langgraph/langgraph/graph/state.py at langgraph 1.2.22; libs/prebuilt/langgraph/prebuilt/tool_node.py at langgraph-prebuilt 1.1.2; libs/core/langchain_core/runnables/base.py at langchain-core 1.8.0; langchain_protocol/protocol.py at langchain-protocol 0.0.21; capture/requirements.txt, capture/README.md, capture/out/21-stream-updates-values.txt, capture/out/22-stream-messages.txt, capture/out/23-stream-tasks-custom-debug.txt, capture/out/24-stream-v2.txt, capture/out/25-stream-events-v3.txt, capture/out/25-stream-events-v3.events.json, capture/out/26-stream-tools-mode.txt.