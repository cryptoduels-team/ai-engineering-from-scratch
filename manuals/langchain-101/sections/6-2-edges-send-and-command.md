# Aristas, Send y Command

> Una arista simple siempre corre, una arista condicional elige a partir del estado, `Send` arranca una tarea por ítem, y `Command` actualiza y enruta en un solo retorno.

Tienes una lista de subjects cuya longitud conoces solo en tiempo de ejecución, y quieres una llamada al modelo por cada subject. Después de ellas, un nodo debe elegir entre dos finales y registrar por qué. Necesitas tres tipos de routing en un grafo.

Al terminar esta sección puedes conectar nodos con aristas simples y condicionales. También puedes arrancar un número variable de tareas con `Send`, y enrutar desde un nodo con `Command`.

## El grafo

El grafo del kit de [la sección 6.1](#s-stategraph-state-and-reducers) tiene cinco nodos. Este es el código que los conecta:

```listing
title: los nodos y las aristas del grafo de chistes
source: capture/s_graph.py
lang: python
---
    graph = StateGraph(Fanout)
    graph.add_node("plan", plan)
    graph.add_node("write_joke", write_joke)
    graph.add_node("pick", pick)
    graph.add_node("publish", publish)
    graph.add_node("retry", retry)
    graph.add_edge(START, "plan")
    graph.add_conditional_edges("plan", fan_out, ["write_joke"])
    graph.add_edge("write_joke", "pick")
    graph.add_edge("publish", END)
    graph.add_edge("retry", END)
    app = graph.compile()
```

`compile` comprueba el grafo y devuelve el objeto que ejecutas. La página de graph API dice que debes compilar un grafo antes de invocarlo o transmitirlo {{docs oss/python/langgraph/graph-api}}. El texto Mermaid del grafo compilado muestra cada arista. Una flecha sólida `-->` es una arista simple, y una flecha punteada `-.->` es una condicional:

```listing
title: las aristas del grafo compilado
source: capture/out/34-stategraph-reducers-send-command.txt
lang: text
note: Las líneas de arista del texto Mermaid. Las líneas de nodos y los estilos están cortados.
---
	__start__ --> plan;
	pick -.-> publish;
	pick -.-> retry;
	plan -.-> write_joke;
	write_joke --> pick;
	publish --> __end__;
	retry --> __end__;
```

Ninguna llamada a `add_edge` deja `pick`, pero el grafo tiene dos aristas hacia afuera de él. Vienen del tipo de retorno de `pick`, como muestra la siguiente parte.

[La figura](#fig-6-2b) dibuja el texto Mermaid completo de arriba hacia abajo.

```figure
id: fig-6-2b
kind: structure
title: el grafo de chistes como lo dibuja LangGraph
claim: El texto Mermaid tiene tres aristas condicionales, desde plan y desde pick, y ninguna llamada a add_edge las hizo.
caption: Lee desde __start__ arriba. Las flechas sólidas son llamadas a add_edge. Las flechas ámbar discontinuas vienen de Send y del tipo de retorno de Command. De capture/out/50-draw-fanout.txt.
```

[La figura](#fig-6-2) dibuja el grafo y un run a través de él.

```figure
id: fig-6-2
kind: flow
title: el grafo de chistes y un run
claim: Send arranca tres tareas write_joke en un paso, y el Command desde pick actualiza best y va a publish, así que retry nunca corre.
caption: Lee desde __start__ a la izquierda hasta __end__ a la derecha. Las flechas sólidas son aristas simples, y las flechas ámbar discontinuas son rutas elegidas en tiempo de ejecución. El nodo gris retry no corrió. La tabla de abajo muestra qué escribió cada paso en el estado. De capture/out/34-stategraph-reducers-send-command.txt.
```

## Aristas simples y condicionales

**Arista simple:** una arista de un nodo a otro que LangGraph sigue cada vez que termina el primer nodo.

**Arista condicional:** una arista con una función de routing. Después de que corre el nodo fuente, la función lee el estado y devuelve el siguiente nodo, una lista de nodos o `END`.

El tercer argumento de `add_conditional_edges` lista los nodos que la función puede devolver. LangGraph usa esa lista para dibujar el grafo. [La sección 1.3](#s-one-create-agent-run) mostró las aristas condicionales de un agente: después de `model`, las llamadas a herramienta en el último mensaje eligen `tools` o `__end__`.

## Send: una tarea por ítem

**Send:** un valor que nombra un nodo y la entrada de un run de él. Una función de routing que devuelve una lista de ellos arranca una tarea por ítem, en el mismo paso.

`fan_out` es la función de routing después de `plan`. Lee `subjects` y devuelve un `Send` por cada subject. Cada tarea `write_joke` recibe su propio dict pequeño como entrada, y no ve el estado completo:

```listing
title: la función de routing y el nodo que arranca
source: capture/s_graph.py
lang: python
---
    def fan_out(state):
        return [Send("write_joke", {"subject": s}) for s in state["subjects"]]

    def write_joke(arg):
        return {"jokes": [f"a joke about {arg['subject']}"], "log": [f"write_joke({arg['subject']})"]}
```

El stream `updates` entrega un chunk por cada tarea. Los tres chunks `write_joke` vienen entre el chunk de `plan` y el chunk de `pick`:

```listing
title: los tres chunks write_joke
source: capture/out/34-stategraph-reducers-send-command.txt
lang: json
note: Tres de los seis chunks del stream updates, cortados a la clave jokes.
---
  "write_joke": {
    "jokes": [
      "a joke about cats"
    ],
…
  "write_joke": {
    "jokes": [
      "a joke about dogs"
    ],
…
  "write_joke": {
    "jokes": [
      "a joke about owls"
    ],
```

Las tres tareas escriben `jokes` en el mismo paso, así que la clave necesita el reducer de la sección 6.1. La página de docs para `Send` y `Command` llama a este patrón map-reduce {{docs oss/python/langgraph/graph-api-send-command}}.

Importa `Send` desde `langgraph.types`. Un import desde `langgraph.constants` aún funciona en el pin, y avisa que el path está deprecado {{code libs/langgraph/langgraph/constants.py}}.

## Command: actualiza y enruta en un solo retorno

**Command:** un valor que un nodo devuelve para actualizar el estado y nombrar el siguiente nodo en un paso. Sus campos son `update`, `goto`, `graph` y `resume`.

`pick` elige el primer chiste en orden de sort. Devuelve un `Command` que fija `best`, agrega una línea a `log`, y va a `publish` o `retry`:

```listing
title: un nodo que devuelve un Command
source: capture/s_graph.py
lang: python
---
    def pick(state) -> Command[Literal["publish", "retry"]]:
        best = sorted(state["jokes"])[0]
        target = "publish" if "cats" in best else "retry"
        return Command(update={"best": best, "log": [f"pick -> {target}"]}, goto=target)
```

El `Literal` en el tipo de retorno nombra los dos destinos posibles. LangGraph lo lee para dibujar las dos aristas punteadas hacia afuera de `pick`, y la docs dice que la anotación es requerida para eso {{docs oss/python/langgraph/graph-api-send-command}}. El run fue a `publish`, y `retry` no corrió. Los dos últimos chunks del stream lo muestran:

```listing
title: los dos últimos chunks del run
source: capture/out/34-stategraph-reducers-send-command.txt
lang: json
---
{
  "pick": {
    "best": "a joke about cats",
    "log": [
      "pick -> publish"
    ]
  }
}

{
  "publish": {
    "log": [
      "publish"
    ]
  }
}
```

Usa una arista condicional cuando la ruta dependa solo del estado. Usa `Command` cuando el nodo que calcula la update también conozca la ruta, como hace `pick`.

`Command` tiene dos usos más. Con `resume`, es la entrada que responde un interrupt, y [la sección 6.4](#s-interrupt-and-resume) lo muestra. Con `graph=Command.PARENT`, un nodo dentro de un subgrafo enruta a un nodo del grafo padre {{docs oss/python/langgraph/graph-api-send-command}}. El kit aún no corre `Command.PARENT`. Una captura de él viene en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

```takeaways
- Lista los destinos posibles de una arista condicional en su tercer argumento.
- Devuelve una lista de valores Send para ejecutar un nodo una vez por ítem.
- Dale a cada clave que escriben tareas paralelas un reducer.
- Anota un nodo que devuelve Command con Command[Literal[...]] por cada destino.
- Importa Send y Command desde langgraph.types.
```

Sources: capture/s_graph.py, capture/out/34-stategraph-reducers-send-command.txt, capture/out/50-draw-fanout.txt; libs/langgraph/langgraph/types.py, libs/langgraph/langgraph/constants.py, and libs/langgraph/langgraph/graph/state.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/graph-api, oss/python/langgraph/graph-api-send-command).