# create_agent y el grafo que construye

> `create_agent` compila un grafo de LangGraph con un nodo `model`, un nodo `tools` cuando hay herramientas, y un nodo por cada hook de middleware, con un límite de recursión de 9999.

Pasas un modelo, dos herramientas y un prompt a `create_agent`, y recibes de vuelta un objeto con `invoke` y `stream`. Parece un helper de chat. Es un grafo de LangGraph compilado, y cada error, chunk de stream y checkpoint del agente nombra uno de sus nodos.

Al terminar esta sección puedes decir qué nodo agrega cada argumento de `create_agent`, y cuándo se detiene el bucle entre ellos. También puedes leer los valores por defecto en el grafo compilado y decir cuánto cuesta la capa del agente.

## Qué toma create_agent

**create_agent:** la función en `langchain.agents` que convierte un modelo, herramientas, un prompt y middleware en un `CompiledStateGraph`.

La firma en el pin tiene dos parámetros posicionales y trece parámetros de palabra clave {{code libs/langchain_v1/langchain/agents/factory.py}}. Esta tabla lista lo que cada uno cambia en el grafo:

| Parámetro | Defecto | Lo que cambia |
|---|---|---|
| `model` | requerido | Un string pasa por `init_chat_model`. El modelo se llama desde el nodo `model`. |
| `tools` | `None` | Las funciones y los objetos `BaseTool` corren en el nodo `tools`. Un `dict` es una herramienta de proveedor, que se vincula al modelo y nunca la ejecuta el grafo. |
| `system_prompt` | `None` | Un string se convierte en un `SystemMessage`. Va delante de los mensajes en cada llamada al modelo y queda fuera del estado. |
| `middleware` | `()` | Cada hook de cada middleware se convierte en un nodo o un wrapper. El middleware también puede agregar herramientas y claves de estado. |
| `response_format` | `None` | Un schema agrega una herramienta de salida estructurada o un formato de proveedor. [La sección 4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) explica ambos. |
| `state_schema`, `context_schema` | `None` | El tipo de estado y el tipo de `context` para cada run. |
| `checkpointer`, `store` | `None` | Estado guardado por thread, y memoria de largo plazo. La Parte 5 cubre ambos. |
| `interrupt_before`, `interrupt_after` | `None` | Pausas estáticas antes o después de nodos nombrados. |
| `name`, `debug`, `cache`, `transformers` | `None`, `False`, `None`, `None` | Un nombre de grafo, salida de debug, una caché de nodos y transformers de stream. |

[La sección 3.2](#s-init-chat-model-and-model-profiles) muestra cómo resuelve un string de modelo. [La sección 3.5](#s-the-system-prompt) muestra por qué el prompt queda fuera del estado.

## Los nodos

El kit construye el agente de [la sección 1.3](#s-one-create-agent-run) con una herramienta y sin middleware. El grafo compilado tiene cuatro nodos:

```listing
title: los nodos de un agente con una herramienta
source: capture/out/05-agent-graph.txt
lang: json
---
[
  "__start__",
  "model",
  "tools",
  "__end__"
]
```

El nodo `tools` existe solo cuando el agente tiene una herramienta que ejecutar, o un middleware con un hook `wrap_tool_call` {{code libs/langchain_v1/langchain/agents/factory.py}}. Sin herramientas, la misma llamada construye tres nodos:

```listing
title: los nodos de un agente sin herramientas
source: capture/out/05-agent-graph.txt
lang: json
---
[
  "__start__",
  "model",
  "__end__"
]
```

El middleware agrega nodos. Cada hook `before_agent`, `before_model`, `after_model` y `after_agent` se convierte en un nodo nombrado con el nombre del middleware y el hook. El kit agrega tres middlewares nombrados `A`, `B` y `C`, cada uno con todos los hooks:

```listing
title: los nodos con tres middlewares
source: capture/out/09-middleware-order.txt
lang: json
note: Los nodos B y C están cortados. Siguen el mismo patrón.
---
[
  "__start__",
  "model",
  "tools",
  "A.before_agent",
  "A.before_model",
  "A.after_model",
  "A.after_agent",
…
  "__end__"
]
```

Los hooks `wrap_model_call` y `wrap_tool_call` no agregan ningún nodo. Corren dentro del nodo `model` y del nodo `tools`. [La sección 4.5](#s-middleware-hooks-and-their-order) da el orden de los seis hooks. [La figura](#fig-4-1) mapea cada argumento a la parte del grafo que construye.

```figure
id: fig-4-1
kind: structure
title: qué construye cada argumento de create_agent
claim: Las herramientas construyen el nodo tools, el middleware construye nodos de hook y wrappers, y el prompt y el formato de respuesta cambian cada llamada al modelo sin un nodo propio.
caption: Lee los tres grafos de arriba. Cada uno agrega un argumento a create_agent. Una arista sólida tiene un siguiente nodo, y una arista ámbar discontinua elige el siguiente nodo en tiempo de ejecución. De capture/out/05-agent-graph.txt y capture/out/09-middleware-order.txt.
```

## El estado

**AgentState:** el tipo de estado de todo agente, con las claves `messages`, `jump_to` y `structured_response`.

`messages` usa el reducer `add_messages`, así que cada nodo agrega o reemplaza mensajes por id. `jump_to` es privado y dura un paso. Un middleware lo fija para mover el run a `model`, `tools` o el final. `structured_response` está en la salida y nunca en la entrada {{code libs/langchain_v1/langchain/agents/middleware/types.py}}. El middleware puede agregar claves propias, y el `state_schema` que pases gana un conflicto.

## El bucle y cuándo se detiene

Las aristas después de `model` son condicionales:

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

La función de arista lee el estado después de cada llamada al modelo, en este orden {{code libs/langchain_v1/langchain/agents/factory.py:1991-2042}}:

1. Un valor `jump_to` fijado por un middleware gana.
2. Ningún mensaje AI en el estado termina el run.
3. Un mensaje AI sin llamadas a herramienta termina el run.
4. Las llamadas a herramienta que aún no tienen resultado van a `tools`, cada una como su propio `Send`, así que las llamadas paralelas corren como tareas paralelas.
5. Un `structured_response` nuevo termina el run.
6. Si no, el run vuelve a `model`.

Una llamada a herramienta de salida estructurada no se envía a `tools`. El nodo `model` la maneja, como muestra [la sección 4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy). Un agente sin herramientas con un `ToolStrategy` o `AutoStrategy` tiene una arista de `model` a `model` en lugar del nodo `tools`. Esa arista comprueba `jump_to`, luego un `structured_response` nuevo, y si no buclea {{code libs/langchain_v1/langchain/agents/factory.py:2045-2068}}. Sin herramientas y con un `ProviderStrategy`, el nodo `model` va directo al final {{code libs/langchain_v1/langchain/agents/factory.py:1790-1803}}.

## Dibuja tu grafo

Construiste un agente y quieres ver su grafo antes de ejecutarlo. El grafo compilado puede describirse a sí mismo, sin llamada al modelo y sin run.

**get_graph():** el método de un grafo compilado que devuelve un objeto `Graph` de `langchain_core`, con sus nodos y sus aristas {{code libs/langgraph/langgraph/pregel/main.py}}.

```listing
title: los nodos que devuelve get_graph()
source: capture/out/48-draw-agent.txt
lang: json
note: Cortado al nodo tools. Los otros nodos no tienen metadata.
---
graph.nodes:
{
…
  "tools": {
    "name": "tools",
    "data": "ToolNode",
    "metadata": {
      "__tools": [
        "add"
      ]
    }
  },
…
}
```

Cada nodo contiene el objeto que lo ejecuta, como el `ToolNode` de `tools`. Cada arista tiene una bandera `conditional`. El nodo `tools` guarda los nombres de sus herramientas como metadata.

**draw_mermaid():** el método de `Graph` que devuelve el grafo como texto de flowchart de Mermaid. No necesita ningún paquete extra ni red {{code libs/core/langchain_core/runnables/graph_mermaid.py}}.

```listing
title: draw_mermaid() del agente con una herramienta
source: capture/out/48-draw-agent.txt
lang: text
---
graph TD;
	__start__([<p>__start__</p>]):::first
	model(model)
	tools(tools<hr/><small><em>__tools = add</em></small>)
	__end__([<p>__end__</p>]):::last
	__start__ --> model;
	model -.-> __end__;
	model -.-> tools;
	tools -.-> model;
	classDef default fill:#f2f0ff,line-height:1.2
	classDef first fill-opacity:0
	classDef last fill:#bfb6fc
```

Una línea de nodo da un id y una etiqueta. `:::first` marca `__start__`, y `:::last` marca `__end__`. Una línea de arista con `-->` es una arista simple, y una con `-.->` es una arista condicional. [La figura](#fig-4-1b) empareja cada línea con el dibujo. Cada figura de grafo de este manual se dibuja a partir de un texto así, capturado del grafo compilado.

```figure
id: fig-4-1b
kind: structure
title: de las líneas de draw_mermaid a un dibujo
claim: Cada línea de nodo de draw_mermaid se convierte en un nodo, y cada línea de arista se convierte en una flecha, sólida para --> y discontinua para -.->.
caption: Empareja las líneas de nodos numeradas a la izquierda con los nodos numerados a la derecha. Cada línea de arista muestra el estilo de flecha al que se convierte. De capture/out/48-draw-agent.txt.
```

**xray:** el argumento de `get_graph` que abre cada nodo de subgrafo y dibuja sus nodos dentro de una caja. `True` abre todos los niveles, y un entero abre esos tantos niveles {{code libs/langgraph/langgraph/pregel/main.py}}.

Un grafo padre con un subgrafo muestra la diferencia. `get_graph()` da el subgrafo como un solo nodo, `inner`. `get_graph(xray=True)` da sus dos nodos en su lugar:

```listing
title: los nodos de un grafo padre con xray=True
source: capture/out/52-draw-subgraph.txt
lang: json
---
[
  "__start__",
  "prepare",
  "finish",
  "__end__",
  "inner:shout",
  "inner:ask_ok"
]
```

[La sección 6.7](#s-subgraphs-and-multi-agent-patterns) dibuja el grafo padre de las dos maneras. Un agente de `create_agent` no tiene nodo de subgrafo, así que `xray` no cambia nada en su grafo.

**draw_ascii():** el método de `Graph` que dibuja el grafo como texto. Necesita el paquete `grandalf`, y `langchain-core` no lo instala {{code libs/core/langchain_core/runnables/graph_ascii.py:205}}. El pin del kit lo deja fuera, así que la llamada lanza:

```listing
title: draw_ascii() en el pin
source: capture/out/48-draw-agent.txt
lang: text
---
draw_ascii():

raised builtins.ImportError: Install grandalf to draw graphs: `pip install grandalf`.
```

Instala `grandalf` en tu propio entorno cuando quieras un dibujo en el terminal.

**draw_mermaid_png():** el método de `Graph` que convierte el texto de Mermaid en una imagen PNG. Su método de dibujo por defecto es el método de API:

```listing
title: los defectos de draw_mermaid_png() en el pin
source: capture/out/48-draw-agent.txt
lang: json
---
keyword defaults:
{
  "draw_method": "api",
  "base_url": null,
  "max_retries": 1,
  "output_file_path": null
}
```

El método de API codifica todo el texto de Mermaid en base64. Pone el resultado en la URL de un request GET a un servicio público de renderizado {{code libs/core/langchain_core/runnables/graph_mermaid.py:463-501}}. Así que tus nombres de nodos, nombres de herramientas y metadata de los nodos salen de tu máquina en esa URL. No llames al defecto en un grafo cuyos nombres sean privados.

`base_url` envía el mismo request a un servidor Mermaid que tú ejecutas {{code libs/core/langchain_core/runnables/graph_mermaid.py:463}}. El método `PYPPETEER` renderiza en un navegador headless local, con el paquete `pyppeteer`. Esa página aún carga el script de Mermaid desde una red de entrega de contenido pública, así que también necesita la red {{code libs/core/langchain_core/runnables/graph_mermaid.py:389-393}}. El kit no llama ninguno de los dos métodos. Captura el texto de Mermaid, y las figuras de este manual dibujan ese texto offline.

## Llamadas a herramienta paralelas y max_concurrency

**max_concurrency:** la clave de la run config que limita cuántas tareas de un paso corren al mismo tiempo.

**Medimos** llamadas a herramienta paralelas en el guest del servidor x86, 32 vCPU. Se le pidió a Qwen3 4B de 1 a 16 llamadas paralelas e hizo 2, 2, 4, 8, 16. Las celdas de ToolNode ejecutaron su respuesta real, 5 veces cada una. `create_agent` llamó al modelo en cada run, pidió 8, 3 veces cada una. La herramienta ejecutó un `pg_sleep` de 200 ms en PostgreSQL.

| `ToolNode` y llamada | 16 llamadas, cap 1 | 16 llamadas, cap 8 | 16 llamadas, sin cap |
|---|---|---|---|
| `invoke`, herramienta sync | 3,331.0 ms, 1 a la vez | 460.0 ms, 8 a la vez | 264.2 ms, 16 a la vez |
| `ainvoke`, herramienta async | 233.7 ms, 16 a la vez | 233.1 ms, 16 a la vez | 233.7 ms, 16 a la vez |
| `ainvoke`, herramienta sync | 267.1 ms, 16 a la vez | 266.5 ms, 16 a la vez | 269.2 ms, 16 a la vez |

| `create_agent` y llamada | 8 llamadas, cap 1 | 8 llamadas, cap 4 | 8 llamadas, sin cap |
|---|---|---|---|
| `invoke`, herramienta sync | 1,674.0 ms, 1 a la vez | 437.2 ms, 4 a la vez | 229.2 ms, 8 a la vez |
| `ainvoke`, herramienta async | 1,668.7 ms, 1 a la vez | 421.9 ms, 4 a la vez | 210.5 ms, 8 a la vez |
| `ainvoke`, herramienta sync | 1,669.7 ms, 1 a la vez | 431.0 ms, 4 a la vez | 231.2 ms, 8 a la vez |

Cada celda de `ToolNode` da el wall time mediano y el número más grande de llamadas que corrieron a la vez. Cada celda de `create_agent` da el tiempo mediano desde el primer inicio de herramienta hasta el último fin de herramienta. Un run completo tomó 12 a 14 s con el modelo. Cada run exitoso ejecutó cada llamada una vez y escribió un `ToolMessage` por ella.

`create_agent` aplicó el cap en cada modo, porque cada llamada es su propia tarea `Send`. Sin cap, las herramientas sync corren en un thread pool. El pool por defecto de Python es min(32, cpu+4). Eso son 14 en el Mac de 10 núcleos y 32 en el guest, donde 16 llamadas sync corrieron a la vez en 264 ms.

La clave `max_concurrency` también fija el tamaño de ese pool, así que un valor por encima del defecto lo hace más grande {{code libs/core/langchain_core/runnables/config.py:659-675}}. Las herramientas async bajo `ainvoke` no tuvieron cap por defecto. Una herramienta con solo cuerpo async lanzó `NotImplementedError` bajo `invoke` en 125 de 125 filas de ToolNode y 9 de 9 runs de agente.

Un `ToolNode` plano bajo `ainvoke` ignoró el cap, para herramientas async y para herramientas sync. El issue langgraph#8517 reporta el caso async {{issue langgraph#8517}}. Nuestros runs lo reproducen y muestran que las herramientas sync en el path async también están afectadas. Bajo `invoke`, `ToolNode` aplicó el cap. Fija `max_concurrency` en el run cuando una herramienta llame a un servicio con límite de tasa, y usa `create_agent` cuando necesites el cap bajo `ainvoke`.

## Los valores por defecto en el grafo compilado

`create_agent` fija una config en el grafo antes de devolverlo:

```listing
title: la config y el stream mode de cada agente
source: capture/out/05-agent-graph.txt
lang: text
note: Cortado a la config, el stream mode y el tipo.
---
agent.config:
{
  "recursion_limit": 9999,
  "metadata": {
    "ls_integration": "langchain_create_agent"
  },
  "configurable": {}
}

agent.stream_mode = 'updates'
type langgraph.graph.state.CompiledStateGraph
```

El límite de 9999 pasos se aplica a cada run que no pase su propio `recursion_limit`. El stream mode por defecto es `updates`, así que un stream sin mode entrega un chunk por cada nodo que corrió. [La sección 1.3](#s-one-create-agent-run) ejecuta un agente contra el límite y muestra los chunks. Un `name` también agrega `lc_agent_name` al metadata.

## Cuánto cuesta la capa del agente

**Medimos** una tarea en el Mac: dos herramientas y tres llamadas al modelo, contra Qwen3 4B en Ollama, 40 runs mezclados cada uno. Un bucle `openai` plano y `create_agent` enviaron los mismos schemas de herramienta y recibieron la misma respuesta en cada run. Un proxy cronometró cada llamada al modelo, y el tiempo fuera del modelo es el resto del run.

| Variante | Tiempo fuera del modelo, mediana | Más que el bucle plano, mismo round |
|---|---|---|
| bucle `openai` plano | 25.1 ms | la línea base |
| bucle `ChatOpenAI.bind_tools` | 29.3 ms | 6.6 ms |
| `create_agent` | 37.6 ms | 15.6 ms |
| `create_agent` con `InMemorySaver` | 37.6 ms | 12.2 ms |
| `StateGraph` hecho a mano | 36.7 ms | 11.5 ms |

La capa del agente agregó unos 5 ms por cada llamada al modelo. Con `create_agent`, 2.3% de un run de 1.8 s estaba fuera del modelo. [La sección 8.3](#s-cost-the-framework-against-a-plain-sdk-loop) da la historia completa del costo, con tokens, bytes de request y tiempo de import.

```takeaways
- Espera un nodo de herramientas solo cuando el agente tenga una herramienta o un middleware wrap_tool_call.
- Lee nombres de nodos como A.before_model para encontrar el hook de middleware que corrió.
- Pasa recursion_limit en cada run, porque el defecto del agente es de 9999 pasos.
- Transmite sin mode para obtener updates, el defecto de cada agente.
- Presupuesta unos 5 ms de overhead del agente por cada llamada al modelo, muy por debajo del tiempo de modelo.
- Fija max_concurrency en el run para limitar las llamadas a herramienta paralelas de create_agent, y no de un ToolNode plano bajo ainvoke.
- Dale a cada herramienta un cuerpo sync cuando el agente corra bajo invoke.
- Dibuja un grafo desde draw_mermaid, porque draw_mermaid_png envía el texto del grafo a un servicio público.
```

Sources: capture/out/05-agent-graph.txt, capture/out/09-middleware-order.txt, capture/out/48-draw-agent.txt, capture/out/52-draw-subgraph.txt, capture/s_draw.py; capture/lab/summary/parallel-tools-x86.json, capture/lab/T08-parallel-tools-x86/01-counts.jsonl, capture/lab/T08-parallel-tools-x86/04-toolnode.jsonl, capture/lab/T08-parallel-tools-x86/05-agent.jsonl, capture/lab/T08-parallel-tools-x86/t08_real.py; issue langgraph#8517; capture/lab/summary/overhead-mac-real.json, capture/lab/T01-overhead-mac-real/01-runs.jsonl, capture/lab/T01-overhead-mac-real/t01_real.py; libs/langchain_v1/langchain/agents/factory.py and libs/langchain_v1/langchain/agents/middleware/types.py, libs/core/langchain_core/runnables/config.py at langchain==1.5.0; libs/langgraph/langgraph/graph/state.py and libs/langgraph/langgraph/pregel/main.py at langgraph 1.2.22; libs/core/langchain_core/runnables/graph.py, libs/core/langchain_core/runnables/graph_mermaid.py, and libs/core/langchain_core/runnables/graph_ascii.py at langchain-core 1.8.0.