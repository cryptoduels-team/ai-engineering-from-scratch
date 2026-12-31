# Una ejecución de create_agent, de invoke al último checkpoint

> Un `invoke` de un agente `create_agent` ejecuta cuatro pasos del grafo, hace dos llamadas al modelo y una llamada a herramienta, y con un checkpointer guarda cinco checkpoints.

Llamas a `agent.invoke` con una pregunta y recibes cuatro mensajes de vuelta. La respuesta parece un solo intercambio con un modelo. Detrás, un grafo ejecutó cuatro pasos, el modelo corrió dos veces y una herramienta corrió una vez. Cuando una ejecución falla más tarde, el error nombra uno de esos pasos, así que necesitas conocer su orden.

Al terminar esta sección puedes nombrar cada paso de una ejecución de agente y el estado después de él. También puedes decir qué guarda un checkpointer en cada paso, y qué registra una traza.

## La ejecución

El agente del [primera ejecución](#s-front) tiene una herramienta, `add`, y el system prompt `You add numbers.`. Su modelo es Qwen3 4B en Ollama. Llamó a `add` con 2 y 3, y luego respondió. Este es el estado al final de la ejecución:

```listing
title: el estado final de un run
source: capture/out/06-agent-run.txt
lang: json
note: La lista de claves y los metadata de cada respuesta están cortados. Se muestran los cuatro mensajes.
---
  {
    "type": "HumanMessage",
    "content": "What is 2 + 3?",
    "id": "<uuid-1>"
  },
  {
    "type": "AIMessage",
    "content": "",
    "id": "lc_run--<uuid-2>-0",
    "tool_calls": [
      {
        "name": "add",
        "args": {
          "a": 2,
          "b": 3
        },
        "id": "<uuid-3>",
        "type": "tool_call"
      }
    ],
…
  {
    "type": "ToolMessage",
    "content": "5",
    "name": "add",
    "id": "<uuid-4>",
    "tool_call_id": "<uuid-3>",
    "status": "success"
  },
  {
    "type": "AIMessage",
    "content": "2 + 3 = 5.",
    "id": "lc_run--<uuid-5>-0",
```

El estado solo contiene la clave `messages`. No incluye el prompt del sistema. Los identificadores de ambas respuestas empiezan por `lc_run--`: LangChain asigna a cada salida el identificador de su ejecución. Al añadir mensajes del usuario y de herramientas, el grafo les asigna un UUID. La llamada a la herramienta también tiene un UUID porque `ChatOllama` genera uno por llamada. Cada respuesta incluye los campos `response_metadata` y `usage_metadata` de Ollama con los recuentos de tokens.

## Lo que recibió el modelo

El kit registra cada llamada con un callback handler. El modelo corrió dos veces, y ambas llamadas recibieron primero el system prompt y la misma herramienta vinculada:

```listing
title: las dos llamadas al modelo
source: capture/out/06-agent-run.txt
lang: json
note: Cortado a los mensajes y las herramientas vinculadas. La etiqueta del modelo está cortada.
---
    "call": 1,
    "messages": [
      "system: You add numbers.",
      "human: What is 2 + 3?"
    ],
    "tools": [
      "add"
    ]
…
    "call": 2,
    "messages": [
      "system: You add numbers.",
      "human: What is 2 + 3?",
      "ai: calls add",
      "tool: 5"
    ],
```

Así que el agente envía toda la conversación en cada llamada, y agrega el system prompt al frente de cada request. [La sección 3.5](#s-the-system-prompt) explica por qué el prompt queda fuera del estado.

## Paso a paso

[La figura](#fig-1-3) dibuja la ejecución. Los números de esta lista coinciden con las filas de la figura.

```figure
id: fig-1-3
kind: sequence
title: un run de create_agent, paso a paso
claim: El nodo model corre dos veces y el nodo tools una vez, y el checkpointer guarda el estado tras la entrada y tras cada paso, cuatro en total.
caption: Lee las filas de arriba hacia abajo. Cada flecha teal es un checkpoint, con su número de paso. La nota ámbar debajo de cada checkpoint es el nodo que corre después. Los chips a la derecha son los mensajes en cada checkpoint, y un chip en negrita es nuevo en ese paso. De capture/out/06-agent-run.txt, capture/out/05-agent-graph.txt y capture/out/30-state-history-forks.txt.
```

1. `invoke` pone la entrada en el grafo. Con un checkpointer, LangGraph guarda el checkpoint de entrada, paso `-1`.
2. El nodo `__start__` escribe el mensaje human en `messages`. El checkpoint del paso `0` dice que el siguiente nodo es `model`.
3. El nodo `model` agrega el system prompt, vincula las herramientas y llama al modelo. El modelo responde con una llamada a herramienta. El checkpoint del paso `1` dice que el siguiente nodo es `tools`.
4. El nodo `tools` ejecuta `add(a=2, b=3)` y agrega un `ToolMessage` cuyo `tool_call_id` es el id de la llamada. El checkpoint del paso `2` dice que el siguiente nodo es `model`.
5. El nodo `model` llama al modelo de nuevo con los tres mensajes. El modelo responde con texto y sin llamada a herramienta.
6. La arista después de `model` no ve ninguna llamada a herramienta y va a `__end__`. El checkpoint del paso `3` no tiene siguiente nodo, y `invoke` devuelve el estado.

Las aristas del grafo compilado dicen lo mismo. Dos aristas salen de `model` y son condicionales, y las llamadas a herramienta eligen entre ellas:

```listing
title: las aristas del grafo del agente
source: capture/out/05-agent-graph.txt
lang: json
---
[
  "__start__ -> model",
  "model -> __end__ (conditional)",
  "model -> tools (conditional)",
  "tools -> model (conditional)"
]
```

Un grafo sin herramientas no tiene nodo `tools`. Es `__start__`, `model` y `__end__`, y ejecuta una llamada al modelo.

[La figura](#fig-1-3c) dibuja el grafo de este agente a partir del texto de Mermaid que devuelve el grafo compilado. [La sección 4.1](#s-create-agent-and-the-graph-it-builds) muestra cómo dibujar el tuyo.

```figure
id: fig-1-3c
kind: structure
title: el grafo del agente de este run
claim: Una arista simple entra a model, y tres aristas condicionales salen de model y tools, así que el run elige su camino en tiempo de ejecución.
caption: Lee desde __start__ arriba. Las flechas sólidas son aristas simples, y las flechas ámbar discontinuas son aristas condicionales. El nodo tools lista su única herramienta. De capture/out/48-draw-agent.txt.
```

## Los checkpoints

**Checkpoint:** el estado guardado de un thread tras un paso, con el número de paso, los siguientes nodos y el id del checkpoint anterior.

La ejecución de arriba no tenía checkpointer. El kit ejecuta la misma forma de agente con `InMemorySaver` en otros dos escenarios. Uno pregunta `What is 2 + 3?` y luego una segunda pregunta en el mismo thread. Después de ambos turnos el thread tenía 8 checkpoints, y el último era el paso 6:

```listing
title: el thread después de dos turnos
source: capture/out/28-checkpoint-memory.txt
lang: text
note: Cortado al paso del último checkpoint y al conteo.
---
  "step": 6,
  "source": "loop",
…
8 checkpoints
```

El primer turno guardó los pasos `-1` a `3`, que son cinco checkpoints. El segundo turno guardó los pasos `4` a `6`. Hizo una llamada al modelo, porque el modelo respondió sin herramienta.

El otro escenario pide a una herramienta `charge` cobrar 10 y lee el historial de vuelta, del más nuevo al más viejo. Sus pasos coinciden con la lista de arriba, uno por uno:

```listing
title: el historial de un turno, del más nuevo al más viejo
source: capture/out/30-state-history-forks.txt
lang: json
note: Cortado al paso, la fuente y los siguientes nodos de cada checkpoint. Los ids y los mensajes están cortados.
---
  "step": 3,
  "source": "loop",
  "next": [],
…
  "step": 2,
  "source": "loop",
  "next": [
    "model"
  ],
…
  "step": 1,
  "source": "loop",
  "next": [
    "tools"
  ],
…
  "step": 0,
  "source": "loop",
  "next": [
    "model"
  ],
…
  "step": -1,
  "source": "input",
  "next": [
    "__start__"
  ],
```

Un checkpoint cuyo `next` nombra un nodo es un lugar donde la ejecución puede detenerse y reanudarse. La Parte 5 dice cuándo se escribe cada checkpoint, y qué repite un crash entre dos de ellos.

## El stream de la misma ejecución

Cada `StateGraph` compilado tiene el stream mode por defecto `updates`, y un agente es uno {{code libs/langgraph/langgraph/graph/state.py}}. Así que `agent.stream(input)` sin mode entrega un chunk por cada paso, con la clave del nodo que corrió:

```listing
title: los chunks de un stream sin mode
source: capture/out/21-stream-updates-values.txt
lang: json
note: La última sección del archivo. Cada chunk está cortado a sus claves.
---
chunk 0 keys:
[
  "model"
]

chunk 1 keys:
[
  "tools"
]

chunk 2 keys:
[
  "model"
]
```

Tres chunks por tres ejecuciones de nodos. El paso `__start__` no entrega chunk. La Parte 5 muestra los otros stream modes.

## La traza

Con el tracing encendido, LangChain envía una ejecución a LangSmith por cada pieza de trabajo. El kit envuelve el mismo agente en una traza local y registra lo que el cliente enviaría:

```listing
title: los runs de un turno de agente con traza
source: capture/out/42-langsmith.txt
lang: text
note: Cortado a los conteos de requests y al árbol de runs, que están en las líneas 82 a 99 del archivo.
---
  "PATCH /runs/<run-id>": 7,
  "POST /runs": 7
}

chain agent_turn
  chain LangGraph
    chain model
      llm ChatOllama
    chain tools
      tool add
    chain model
      llm ChatOllama
```

El árbol tiene ocho runs. El `agent_turn` exterior es la función `traceable` del kit, y se quedó en memoria. Las siete ejecuciones de LangChain debajo de él recibieron uno por uno un `POST` cuando empezaron y un `PATCH` cuando terminaron. [La figura](#fig-1-3b) dibuja el árbol. Cada nodo del grafo es una ejecución `chain`, y las llamadas al modelo y la llamada a herramienta son hojas.

```figure
id: fig-1-3b
kind: tree
title: los runs de un turno de agente con traza
claim: Un turno con traza es un árbol de runs, con un chain run por cada nodo del grafo y una hoja por cada llamada a modelo o herramienta.
caption: Lee desde la raíz arriba. Cada caja es un run, con su nombre sobre su tipo de run. La raíz violeta se quedó en memoria, y el cliente recibió los siete runs debajo de ella. Las hojas plum son llamadas al modelo y la hoja verde es la llamada a herramienta. De capture/out/42-langsmith.txt.
```

## El límite de recursión

Cada paso cuenta contra el límite de recursión de la ejecución. `create_agent` pone ese límite en 9999 en el grafo compilado, justo debajo del defecto de LangGraph de 10007 para otros grafos:

```listing
title: la config en el agente compilado
source: capture/out/05-agent-graph.txt
lang: json
note: La config del grafo compilado, del mismo archivo.
---
{
  "recursion_limit": 9999,
  "metadata": {
    "ls_integration": "langchain_create_agent"
  },
  "configurable": {}
}
```

Un modelo que nunca deja de pedir una herramienta corre hasta el límite. El kit le dijo a Qwen3 4B que contara hacia arriba con `add` y que nunca parara. Con `recursion_limit=6` en la config, la ejecución se detuvo después de tres llamadas al modelo y dos llamadas a herramienta, con `GraphRecursionError: Recursion limit of 6 reached without hitting a stop condition.`

**Medimos** un agente en bucle en el guest del servidor x86. Con Qwen3 4B, hizo 121 llamadas al modelo antes de que el script lo detuviera en 1200 s, y no mostró señal de detenerse. `recursion_limit=25` lo detuvo después de 13 llamadas al modelo, en 3 de 3 ejecuciones. Fija un límite que quepa a tu tarea, porque un bucle cuesta cada llamada al modelo que hace.

```takeaways
- Espera que el modelo reciba el system prompt y toda la conversación en cada llamada.
- Lee next en un checkpoint para saber qué nodo corre en una reanudación.
- Pasa un checkpointer y un thread_id cuando necesites los pasos guardados.
- Transmite sin mode para obtener un chunk por cada run de nodo.
- Fija recursion_limit para cada run, porque el defecto de 9999 pasos permite unas 5000 llamadas al modelo. Esto es aritmética, no un run.
```

Sources: capture/out/06-agent-run.txt, capture/out/05-agent-graph.txt, capture/out/48-draw-agent.txt, capture/out/28-checkpoint-memory.txt, capture/out/30-state-history-forks.txt, capture/out/21-stream-updates-values.txt, capture/out/46-recursion-agent.txt, capture/out/42-langsmith.txt; capture/lab/summary/recursion-x86.json, capture/lab/T17-claims-x86/01-claims.jsonl, capture/lab/T17-claims-x86/02-nolimit.jsonl, capture/lab/summary/recursion-mac.json, capture/lab/T17-claims-mac/01-recursion-limit.jsonl; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0, libs/langgraph/langgraph/graph/state.py and libs/langgraph/langgraph/_internal/_config.py at langgraph 1.2.22.