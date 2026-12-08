# Streaming: v1, v2, stream_events v3 y el modo tools

> Un run de agente puede transmitir como chunks v1 cuya forma sigue tus opciones, como dicts StreamPart v2 con una forma única, o como eventos v3, que están en beta.

Transmites un agente a una ventana de chat con `stream_mode="messages"`, y los tokens llegan. Luego agregas `"updates"` para mostrar el progreso de las herramientas, y tu bucle se rompe, porque cada chunk ahora es una tupla. El run no cambió. La API de stream cambió la forma de lo que entrega.

Al terminar esta sección puedes elegir una API de stream y un stream mode, y predecir cada chunk de un run. También puedes leer los eventos de herramienta del modo `tools`, que el tipo de stream mode deja fuera.

## Los stream modes en v1

**Stream mode:** el nombre que pasas como `stream_mode`, que decide qué entrega `stream` en cada paso del grafo.

**Chunk:** un ítem que `stream` entrega. Su forma depende del stream mode, del número de modes y de la versión del stream.

El kit transmite el agente de [la sección 1.3](#s-one-create-agent-run) en cada modo. En el modo `updates`, cada chunk es un nodo y las claves de estado que escribió:

```listing
title: el primer chunk en modo updates
source: capture/out/21-stream-updates-values.txt
lang: json
note: La llamada a herramienta está cortada a su nombre y su id.
---
chunk 0:
{
  "model": {
    "messages": [
      {
        "type": "AIMessage",
        "content": "",
        "id": "lc_run--<uuid-1>-0",
        "tool_calls": [
          {
            "name": "add",
…
            "id": "<uuid-2>",
```

En el modo `values`, cada chunk es todo el estado. El primer chunk contiene solo la entrada, así que el mismo run da cuatro chunks en modo `values` y tres en modo `updates`.

En el modo `messages`, cada chunk es un par: un chunk de mensaje y su metadata. La metadata nombra el nodo y el paso. `ChatOllama` envió la llamada a herramienta entera en un chunk, luego un chunk vacío marcado `last`. El `ToolMessage` del nodo de herramientas también viene como chunk:

```listing
title: los primeros tres chunks en modo messages
source: capture/out/22-stream-messages.txt
lang: json
note: La llamada a herramienta, la metadata de la respuesta y los triggers están cortados.
---
chunk 0:
{
  "message": {
    "type": "AIMessageChunk",
    "content": "",
    "id": "lc_run--<uuid-1>",
…
  "metadata": {
    "langgraph_node": "model",
    "langgraph_step": 1,
…
chunk 1:
{
  "message": {
    "type": "AIMessageChunk",
    "content": "",
    "id": "lc_run--<uuid-1>",
    "chunk_position": "last"
  },
…
chunk 2:
{
  "message": {
    "type": "ToolMessage",
    "content": "5",
…
  "metadata": {
    "langgraph_node": "tools",
    "langgraph_step": 2,
```

La respuesta final `2 + 3 = 5.` luego vino como ocho chunks de texto, como `2`, ` +` y ` `. Dos chunks vacíos siguieron, y el segundo fue marcado `last`. Ollama eligió esos pedazos, así que otro modelo u otra versión parte el texto de otra manera.

[La figura](#fig-5-1) pone los chunks de cada modo sobre los tres runs de nodos de este run.

```figure
id: fig-5-1
kind: timeline
title: los chunks de un run de agente en cada stream mode
claim: El mismo run entrega 3 chunks en modo updates, 4 en modo values, 13 en modo messages, y 23 eventos de stream_events v3.
caption: Cada fila es un stream del mismo run de agente. Cada marca es un chunk, colocado en el run de nodo que lo hizo. El color muestra qué lleva un chunk: índigo un estado completo, plum la salida del modelo, verde la salida de herramienta, ámbar una tarea que empieza (contorneada) o termina. La fila de tools es el agente slow_sum, que emite dos deltas. De capture/out/21-stream-updates-values.txt, capture/out/22-stream-messages.txt, capture/out/23-stream-tasks-custom-debug.txt, capture/out/25-stream-events-v3.txt y capture/out/26-stream-tools-mode.txt.
```

| Modo | Un chunk es | Chunks para el run de add |
|---|---|---|
| `updates` | `{node: lo que escribió}` | 3 |
| `values` | todo el estado después de un paso | 4 |
| `messages` | un chunk de mensaje y su metadata | 13 |
| `tasks` | el inicio o el resultado de un run de nodo | 6 |
| `debug` | una tarea o un resultado de tarea, con el paso y una hora | 6 |
| `custom` | un valor que un nodo o herramienta escribe con su stream writer | 0, porque `add` no escribe nada |
| `tools` | un evento de herramienta: started, un delta de salida, o finished | 4, del agente `slow_sum` |

La página de streaming de LangGraph dice que el modo `tasks` necesita un checkpointer {{docs oss/python/langgraph/streaming}}. El kit corrió `tasks` y `debug` sin checkpointer y obtuvo seis chunks de cada uno. Sin checkpointer, los cuatro chunks `debug` que imprime el kit fueron chunks `task` y `task_result`. El kit no imprime los dos últimos. Este manual registra la discrepancia como conflicto D124. El modo `checkpoints` no está en el kit, y viene en la próxima edición, como dice [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

## Varios modes a la vez

Pasa una lista de modes, y cada chunk v1 se vuelve una tupla del modo y los datos. El código escrito para un modo se rompe cuando se agrega un segundo modo:

```listing
title: dos modes en v1
source: capture/out/22-stream-messages.txt
lang: json
note: El kit imprimió el modo, el texto y el nodo de cada tupla. Los chunks 3 a 14 están cortados.
---
chunk 0:
{
  "mode": "messages",
  "chunk": "",
  "node": "model"
}

chunk 1:
{
  "mode": "messages",
  "chunk": "",
  "node": "model"
}

chunk 2:
{
  "mode": "updates",
  "nodes": [
    "model"
  ]
}
…
chunk 15:
{
  "mode": "updates",
  "nodes": [
    "model"
  ]
}
```

Los chunks `messages` de una llamada al modelo vienen antes del chunk `updates` del mismo nodo. El nodo debe terminar antes de que LangGraph sepa lo que escribió.

## StreamPart en v2

**StreamPart:** el dict que entrega `stream(..., version="v2")`, con tres claves: `type`, `ns` y `data`. `type` nombra el modo, y `ns` nombra el subgrafo.

LangGraph 1.1 agregó `version="v2"` {{docs oss/python/langgraph/streaming}}. Cada chunk tiene entonces las mismas tres claves, con un modo o con varios:

```listing
title: un StreamPart en v2
source: capture/out/24-stream-v2.txt
lang: json
note: La update de estado está cortada. El kit agregó la lista de claves.
---
part 2:
{
  "type": "updates",
  "ns": [],
  "data": {
    "model": {
…
  "keys": [
    "data",
    "ns",
    "type"
  ]
}
```

`invoke(..., version="v2")` devuelve un `GraphOutput` con `value` e `interrupts`. El acceso antiguo por dict aún funciona, y avisa:

```listing
title: acceso por dict en GraphOutput
source: capture/out/24-stream-v2.txt
lang: text
---
result['messages'] has 4 messages

warning LangGraphDeprecatedSinceV11: Accessing GraphOutput via `result[key]` is deprecated. Use `result.value` to access the output value directly, or `result.interrupts` for interrupts. Deprecated in LangGraph V1.1 to be removed in V3.0.
```

Usa v2 en código nuevo. Un bucle que hace switch con `part["type"]` sigue funcionando cuando agregas un modo o un subgrafo. [La figura](#fig-5-1b) pone las tres formas lado a lado.

```figure
id: fig-5-1b
kind: comparison
title: el mismo resultado de herramienta en v1, v2 y v3
claim: v1 cambia su forma con el número de modes, v2 siempre entrega type, ns y data, y v3 agrega un método y un número de secuencia.
caption: Cada columna es una API de stream. Lee la forma exterior arriba, luego el resultado de herramienta que lleva. De capture/out/22-stream-messages.txt, capture/out/24-stream-v2.txt y capture/out/25-stream-events-v3.events.json.
```

## stream_events v3

**GraphRunStream:** el objeto que devuelve `stream_events(..., version="v3")`. Lo iteras para eventos crudos, o lees sus vistas tipadas como `messages`, `values` y `output`.

La página de streaming de LangChain recomienda el streaming de eventos para aplicaciones nuevas {{docs oss/python/langchain/streaming}}. En el pin está en beta, y la llamada avisa:

```listing
title: stream_events v3 y sus miembros
source: capture/out/25-stream-events-v3.txt
lang: text
note: La lista de miembros está cortada a cinco.
---
warning LangChainBetaWarning: The v3 streaming protocol on Pregel is experimental.

public members of GraphRunStream:
[
  "abort",
…
  "messages",
  "output",
…
  "tool_calls",
  "values"
]

23 events
```

Cada evento tiene un `method`, un objeto `params` con un namespace y una hora, y un número de secuencia `seq`. La llamada a herramienta del run es dos eventos del método `tools`:

```listing
title: un evento v3
source: capture/out/25-stream-events-v3.events.json
lang: json
---
  {
    "type": "event",
    "method": "tools",
    "params": {
      "namespace": [],
      "timestamp": "<epoch-ms>",
      "data": {
        "event": "tool-started",
        "tool_call_id": "<uuid-2>",
        "tool_name": "add",
        "input": {
          "a": 2,
          "b": 3
        }
      }
    },
    "seq": 8
  },
```

Una llamada al modelo es un grupo de eventos `messages`: `message-start`, `content-block-start`, los deltas, `content-block-finish` y `message-finish`. La primera llamada tuvo un `content-block-delta` de tipo `tool-call-delta`, que llevaba la llamada entera. La segunda tuvo ocho de tipo `text-delta`, uno por cada pedazo de texto. Un evento `values` sigue a cada paso. Eso son 23 eventos para el run, contra 13 chunks en modo `messages`.

Tres diferencias con v1 y v2 rompen el código que portes:

- `stream_events(version="v3")` rechaza `stream_mode` con un `TypeError`, porque v3 construye su propio conjunto de modes.
- El `stream_events(version="v2")` sync lanza `NotImplementedError`. Usa `astream_events` para eventos v1 y v2.
- Los mensajes AI en `run.output` tienen su contenido como una lista de bloques estándar, con `output_version` `v1` en `response_metadata`. En v1 y v2 los mismos mensajes tenían contenido string.

```listing
title: el último mensaje de run.output
source: capture/out/25-stream-events-v3.txt
lang: json
---
  {
    "type": "AIMessage",
    "content": [
      {
        "type": "text",
        "text": "2 + 3 = 5.",
        "index": 0
      }
    ],
    "id": "lc_run--<uuid-5>",
    "response_metadata": {
…
      "model_provider": "ollama",
      "output_version": "v1"
    },
```

Lee el texto de un mensaje así con `message.text`, que funciona para las dos formas, como muestra [la sección 3.3](#s-messages-and-content-blocks).

## El modo tools

**Evento de herramienta:** un chunk del stream mode `tools`. Es `tool-started`, `tool-output-delta` o `tool-finished`, y lleva el `tool_call_id`.

El tipo `StreamMode` lista siete modes, y el docstring de `stream` lista los mismos siete {{code libs/langgraph/langgraph/types.py}}. El bucle también acepta `tools` {{code libs/langgraph/langgraph/pregel/main.py}}. La página de streaming de LangGraph tampoco la lista {{docs oss/python/langgraph/streaming}}. Este manual registra el faltante como conflicto D4. Una herramienta envía un delta con `runtime.emit_output_delta`:

```listing
title: una herramienta que reporta progreso
source: capture/s_stream.py
lang: python
---
@tool
def slow_sum(a: int, b: int, runtime: ToolRuntime) -> int:
    """Add two integers and report progress."""
    runtime.emit_output_delta({"partial": a})
    runtime.emit_output_delta({"partial": a + b})
    return a + b
```

```listing
title: el modo tools
source: capture/out/26-stream-tools-mode.txt
lang: json
note: El evento finished está cortado a sus primeras líneas.
---
chunk 0:
{
  "event": "tool-started",
  "tool_call_id": "<uuid-1>",
  "tool_name": "slow_sum",
  "input": {
    "a": 2,
    "b": 3
  }
}

chunk 1:
{
  "event": "tool-output-delta",
  "tool_call_id": "<uuid-1>",
  "delta": {
    "partial": 2
  }
}
…
chunk 3:
{
  "event": "tool-finished",
  "tool_call_id": "<uuid-1>",
```

En un stream sin el modo `tools`, `emit_output_delta` no hace nada. El kit transmitió el mismo agente en modo `updates` y obtuvo solo los tres chunks de nodo. En v2, un evento de herramienta es un StreamPart con `type` `tools`.

## El retardo de entrega de cada API de stream

**Retardo de entrega:** el tiempo desde el momento en que el servidor del modelo envía un token hasta el momento en que tu bucle lo ve, en un solo reloj.

**Medimos** el retardo de entrega en el Mac, un Apple M1 Max con 10 núcleos y 64 GiB, para nueve maneras de transmitir un agente. Qwen3 4B en Ollama transmitió cada respuesta a través de un proxy en 127.0.0.1 que selló cada línea al pasarla. Cada API corrió 24 veces para una respuesta de texto de 80 tokens, a unos 32 ms de distancia. También corrió 24 veces para una llamada a herramienta seguida de una respuesta de una oración. Otro trabajo corrió en la máquina, con un load average de 1.4 a 6.2.

Ocho de las nueve APIs entregaron los tokens de a uno, en los huecos que usó el servidor. El retardo mediano al primer token de una respuesta de texto fue de 1.28 a 3.46 ms, y el peor p95 fue 7.63 ms. El request llegó al proxy 3.8 a 10.5 ms después de la llamada. Una afirmación en la web dice que el streaming de LangGraph agrega 100 a 300 ms al primer token. No se sostiene aquí, y este manual lo registra como conflicto D211.

Las capas cuestan tiempo de CPU, y no agregan ningún retardo visible. Los tiempos de CPU de abajo son indicativos, no costos absolutos, porque otro trabajo corrió en la máquina. Un run de 80 tokens usó 63.4 ms de CPU en un bucle `openai` plano y 80.3 ms en `ChatOpenAI.stream`. A través del agente usó 102.3 a 140.4 ms. Un run con una llamada a herramienta y una respuesta corta usó 20.1 ms en el bucle plano y 41.0 a 49.0 ms a través del agente.

Una llamada a herramienta atrasó el texto final solo por el round trip de la herramienta. Ollama envió cada llamada a herramienta en un chunk, y el chunk llegó al bucle 1.9 a 9.4 ms después del envío. En el segundo request, el primer token llegó al bucle 1.74 a 3.69 ms después del envío. La fila rosa de [la figura](#fig-5-1c) es la excepción.

```figure
id: fig-5-1c
kind: chart
title: retardo de entrega del primer token de cada run, por API de stream
claim: Ocho de las nueve APIs de stream entregan el primer token unos 2 ms después del envío, y el bucle que lee reasoning primero espera 2,663 ms.
caption: Cada fila es una API de stream, y cada punto es un run de 80 tokens de Qwen3 4B, 24 por API, en escala log. La marca es la mediana, también impresa a la derecha. De capture/lab/summary/streaming-mac-real.json.
```

## Proyecciones de un mensaje v3

**Proyección:** una vista tipada de un mensaje v3, como `message.text`, `message.reasoning` o `message.tool_calls`, que entrega sus propios deltas.

El issue langchain#38484 reporta que un consumidor v3 recibe la respuesta final en una ráfaga {{issue langchain#38484}}. Nuestros runs lo reproducen. El orden en que el bucle lee las proyecciones lo detona, y la causa está en el código de la proyección. La fila rosa de [la figura](#fig-5-1c) lee `message.reasoning`, luego `message.text`, como hace el issue:

```listing
title: un bucle que lee reasoning antes que texto
source: capture/lab/T04-streaming-mac-real/t04_run.py
lang: python
---
    async def consume_messages(ms, label):
        async for message in ms:
            async for d in message.reasoning:
                pass
            async for d in message.text:
                rec.on_text(d, label)
```

Qwen3 4B Instruct no envía reasoning, y el bucle de reasoning aun así termina solo cuando termina el mensaje. Entonces los 80 tokens de texto llegan de golpe, 2,663 ms tarde en la mediana.

## Por qué espera la segunda proyección

Un stream v3 no ejecuta ningún thread en background. El lector lo tira. Cuando una proyección como `message.text` no tiene delta nuevo en su lista, su iterador ejecuta el grafo hasta que llegue el siguiente evento {{code libs/core/langchain_core/language_models/chat_model_stream.py:247-269}} {{code libs/langgraph/langgraph/stream/run_stream.py:136-160}}. Cada evento tirado va a cada proyección de su mensaje. Un delta de texto entra en la lista de `message.text`, incluso mientras nadie lee esa lista.

Un iterador de proyección se detiene solo cuando su proyección está marcada como hecha. Las tres proyecciones de un mensaje se marcan como hechas en un solo lugar, cuando termina el mensaje entero {{code libs/core/langchain_core/language_models/chat_model_stream.py:1092-1094}}. El fin del bloque de reasoning cierra ese bloque, y no completa `message.reasoning` {{code libs/core/langchain_core/language_models/chat_model_stream.py:962-976}}.

Así que el bucle de reasoning no puede terminar antes de que llegue el último token de texto. Mientras espera, tira cada delta de texto a la lista de `message.text`. Cuando el mensaje termina, el bucle de texto los encuentra todos allí de golpe. [La sección 2.5](#s-where-each-stream-mode-comes-from) sigue este path por el código.

**Medimos** la causa en el guest del servidor x86 con Qwen3 8B, reasoning encendido, a través de `create_agent`. Tres bucles sync v3 corrieron 5 veces cada uno, entrelazados. Cada respuesta tuvo 211 deltas de reasoning, luego 60 deltas de texto. En 5 de 5 runs, el bucle que leía reasoning primero recibió los 60 deltas de texto dentro de 0.1 ms. El modelo había enviado la respuesta entera en 8.64 a 8.89 s. 

Esto es una máquina bajo carga, así que léelo como un orden. Las filas del Mac de abajo dan el retraso como 4.0 a 8.5 s.

El bucle solo sobre `message.text` recibió cada delta con un retraso mediano de 0.7 ms y un máximo de 4.9 ms. El bucle sobre los eventos crudos de cada mensaje tuvo una mediana de 0.7 ms y un máximo de 0.9 ms.

**Medimos** la misma ráfaga en el Mac con Qwen3 8B y reasoning encendido, cinco bucles async v3, 5 runs cada uno. Cada respuesta tuvo 763 deltas de reasoning y 62 deltas de texto. El bucle en el orden de la docs y el bucle `asyncio.gather` del issue recibieron los 62 deltas de texto dentro de 0.2 ms. Esa ráfaga vino 4.0 a 8.5 s después de que se enviara el primer delta de texto, en 10 de 10 runs. Un bucle solo sobre `message.text`, y un bucle sobre los eventos crudos, vio cada delta de texto como máximo 15.3 ms después de su envío. [La figura](#fig-5-1d) pone un run de Qwen3 4B en un eje de tiempo para dos de los bucles.

```figure
id: fig-5-1d
kind: timeline
title: cuándo se envió y se vio cada token, en dos bucles async v3
claim: Un bucle v3 que lee reasoning primero ve los 80 tokens de golpe a los 4,052 ms, y un bucle solo de texto ve cada uno como se envió.
caption: El par de arriba es un bucle solo sobre message.text, y el par de abajo lee message.reasoning primero. Las marcas oliva son envíos de Qwen3 4B en Ollama, y las otras marcas son los momentos en que el bucle vio un token. De capture/lab/summary/streaming-mac-real.json.
```

El orden importa para las otras proyecciones también. En la fase de herramienta, el bucle de la docs lee `message.text` y luego `message.tool_calls`. Ollama envía una llamada en un chunk, así que con Qwen3 4B el bucle de la docs vio la llamada 7.9 ms después del envío en la mediana. Su forma async la vio después de 9.4 ms, y el bucle plano después de 1.9 ms.

**Medimos** el orden con un modelo de reasoning real en el Mac: `ChatOllama` con Qwen3 4B y `reasoning=True`, 3 runs por orden. Con reasoning primero, 484 deltas de reasoning se transmitieron en vivo. Luego los 103 deltas de texto llegaron en un solo instante, 3,424 a 4,036 ms después del último delta de reasoning. Con texto primero, el texto se transmitió, y el reasoning llegó en una ráfaga al final. Qwen3 8B hizo lo mismo en 5 runs. Con texto primero, sus 763 deltas de reasoning llegaron dentro de 2 ms al final, 57 a 112 s tarde.

Los ejemplos de reasoning de las páginas de streaming de LangChain leen `message.reasoning` primero, y luego `message.text` {{docs oss/python/langchain/streaming}} {{docs oss/python/langchain/event-streaming}}. Con un modelo de reasoning, esos ejemplos muestran la respuesta solo después del mensaje entero. La página de LangGraph dice leer los eventos crudos cuando necesitas cada delta en orden de llegada {{docs oss/python/langgraph/event-streaming}}. El bucle crudo del lab hace eso, y transmitió cada token en [la figura](#fig-5-1c):

```listing
title: un bucle sobre los eventos crudos v3
source: capture/lab/T04-streaming-mac-real/t04_run.py
lang: python
---
def run_v3_raw(ctx, model, scenario, tag, rec):
    run = ctx["agent"].stream_events(inp(scenario, tag), version="v3")
    for ev in run:
        if ev.get("method") != "messages":
            continue
        data = ev["params"]["data"]
        e = data[0] if isinstance(data, (list, tuple)) else data
        if e.get("event") != "content-block-delta":
            continue
        d = e.get("delta", {})
        if d.get("type") == "tool-call-delta":
            rec.on_tool(1, "raw")
        elif d.get("type") == "text-delta":
            rec.on_text(d.get("text", ""), "raw")
```

Su primer delta de llamada a herramienta llegó 4.4 ms después del envío, y su texto 2.4 ms después del envío.

## El consumidor que debes escribir

Elige una de dos formas. Cuando muestres solo la respuesta, lee `message.text` solo. Cuando muestres el reasoning y la respuesta, itera los eventos crudos de cada mensaje y haz switch con el tipo de delta. Cada delta entonces llega a tu UI en el orden en que el modelo lo envió. Este es el bucle de los runs x86 de arriba:

```listing
title: un consumidor que muestra reasoning y texto según llegan
source: capture/lab/internals/05-streaming/run.py
lang: python
note: Las ramas de los otros dos bucles están cortadas.
---
    stream = agent.stream_events({"messages": [{"role": "user", "content": PROMPT_38484}]}, version="v3")
    for message in stream.messages:
…
            for ev in message:
                if ev.get("event") == "content-block-delta":
                    delta = ev.get("delta", {})
                    kind = "reasoning" if delta.get("type") == "reasoning-delta" else "text"
                    got.append((now(), kind, delta.get("reasoning") or delta.get("text")))
```

No leas dos proyecciones de un mensaje una tras otra. Una proyección que leas de segunda siempre espera el fin del mensaje. La regla se sostiene para `message.tool_calls` también, como mostró la fase de herramienta arriba. Una tarea por proyección también podría funcionar, y [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) la lista como no corrida.

Un pull request cerrado para el issue, #38533, pasó la run config a `model_.invoke` en `create_agent` {{code libs/langchain_v1/langchain/agents/factory.py:1509}}. Ese cambio no toca el código de la proyección. En el mismo agente, los bucles de solo texto y crudo ya recibían cada delta en vivo. Así que no esperes una corrección en `create_agent`.

## Cómo transmite un modelo real una llamada a herramienta

`ChatOllama` envía cada llamada a herramienta entera, con su id, en un chunk. Su entrada `tool_call_chunks` tiene los argumentos completos como un string y el `index` `null`. Un chunk vacío marcado `chunk_position="last"` termina la respuesta:

```listing
title: el chunk que lleva la llamada a herramienta
source: capture/out/27-stream-tool-call-chunks.txt
lang: json
note: El usage y la metadata están cortados.
---
13 chunks, 1 with tool_call_chunks
…
      "tool_call_chunks": [
        {
          "name": "add",
          "args": "{\"a\": 2, \"b\": 3}",
          "id": "<uuid-2>",
          "index": null,
          "type": "tool_call_chunk"
        }
      ],
```

El kit también le pidió al modelo escribir `Let me add.` antes de la llamada. Cuatro chunks de texto vinieron primero, luego el chunk con la llamada, luego el chunk `last` vacío. Así que la llamada nunca viaja sobre el chunk marcado `last`, y v3 obtuvo un `tool-call-delta` para ella. Un modelo o un fake que parta los argumentos y termine en un chunk marcado pierde el último pedazo bajo v3, como muestra [la sección 3.4](#s-tools-toolruntime-and-tool-errors).

```takeaways
- Usa version="v2" y haz switch con part["type"], para que un modo nuevo no cambie la forma.
- Espera que el modo messages entregue el ToolMessage además de los tokens del modelo.
- Pasa un checkpointer solo cuando necesites checkpoints, porque tasks y debug funcionan sin él.
- Agrega "tools" a stream_mode para obtener progreso de herramienta desde emit_output_delta.
- Trata stream_events v3 como beta, y lee message.text para el contenido en cualquiera de las dos formas.
- Prueba el streaming contra un modelo real, porque un fake decide cómo se parte una llamada a herramienta.
- Lee los eventos crudos v3, o una proyección por mensaje, cuando los tokens deban llegar en vivo.
- Nunca leas message.reasoning antes que message.text en un bucle, porque cada proyección termina con el mensaje.
- Espera unos 2 ms de retardo de entrega de ocho de las nueve APIs de stream en una máquina.
```

Sources: capture/s_stream.py, capture/out/21-stream-updates-values.txt, capture/out/22-stream-messages.txt, capture/out/23-stream-tasks-custom-debug.txt, capture/out/24-stream-v2.txt, capture/out/25-stream-events-v3.txt, capture/out/25-stream-events-v3.events.json, capture/out/26-stream-tools-mode.txt, capture/out/27-stream-tool-call-chunks.txt; libs/langgraph/langgraph/types.py, libs/langgraph/langgraph/pregel/main.py, and libs/langgraph/langgraph/pregel/_tools.py at langgraph 1.2.22; libs/partners/ollama/langchain_ollama/chat_models.py at langchain-ollama 1.1.0; capture/lab/summary/streaming-mac-real.json, capture/lab/T04-streaming-mac-real/real_text-per-run.jsonl, capture/lab/T04-streaming-mac-real/real_tool-per-run.jsonl, capture/lab/T04-streaming-mac-real/03-iso38484-qwen3-8b.jsonl, capture/lab/T04-streaming-mac-real/real_text-runs-excerpt.jsonl, capture/lab/T04-streaming-mac-real/real_text-server-excerpt.jsonl, capture/lab/T04-streaming-mac-real/t04_run.py, capture/lab/T04-streaming-mac-real/t04_stream_server.py, capture/lab/T04-streaming-mac-real/t04_iso_real.py; capture/lab/summary/streaming-mac.json, capture/lab/T04-streaming-mac/reasoning-ollama-runs.jsonl; capture/lab/internals/05-streaming/run.py, capture/lab/internals/05-streaming/trace.txt, capture/lab/internals/05-streaming/v3_38484.json; libs/core/langchain_core/messages/ai.py, libs/core/langchain_core/language_models/_compat_bridge.py, and libs/core/langchain_core/language_models/chat_model_stream.py at langchain-core 1.8.0; libs/langgraph/langgraph/stream/run_stream.py at langgraph 1.2.22; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0; issue langchain#38484 and pull request #38533; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/streaming, oss/python/langchain/streaming, oss/python/langchain/event-streaming, oss/python/langgraph/event-streaming).