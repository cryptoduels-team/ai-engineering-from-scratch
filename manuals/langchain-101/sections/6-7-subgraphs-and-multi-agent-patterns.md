# Subgrafos y patrones multi-agente

> Un subgrafo comparte las claves de su padre y corre en su namespace, y toda su salida pasa por los reducers del padre, que pueden duplicar entradas viejas.

Construyes un grafo que revisa un borrador y lo agregas como nodo de un grafo más grande. La ejecución funciona, pero el log de steps del padre sostiene la primera entrada dos veces. Nada en el subgrafo la escribió dos veces. El reducer del padre agregó toda la salida del subgrafo a su propia lista.

Al terminar esta sección puedes agregar un grafo o un agente como nodo y leer el namespace de sus chunks. También puedes pausar dentro de él y elegir un patrón para varios agentes.

## Un grafo como nodo

**Subgrafo:** un grafo compilado usado como nodo de otro grafo. Cuando los dos schemas de estado comparten claves, el subgrafo lee y escribe las claves del padre.

El grafo interno del kit escribe un texto en versal y pregunta si el resultado está bien. El grafo externo agrega `!`, corre el grafo interno y termina. Los dos usan el schema `Inner`, cuya clave `steps` tiene el reducer `operator.add`:

```listing
title: el grafo interno y el grafo externo
source: capture/s_graph.py
lang: python
note: El schema y las funciones de nodo del grafo interno están cortados.
---
    inner = StateGraph(Inner)
    inner.add_node("shout", shout)
    inner.add_node("ask_ok", ask_ok)
    inner.add_edge(START, "shout")
    inner.add_edge("shout", "ask_ok")
    inner_app = inner.compile()

    outer = StateGraph(Inner)
    outer.add_node("prepare", lambda s: {"text": s["text"] + "!", "steps": ["outer.prepare"]})
    outer.add_node("inner", inner_app)
    outer.add_node("finish", lambda s: {"steps": ["outer.finish"]})
    outer.add_edge(START, "prepare")
    outer.add_edge("prepare", "inner")
    outer.add_edge("inner", "finish")
    app = outer.compile(checkpointer=InMemorySaver())
```

El grafo interno no tiene checkpointer propio. Solo el grafo externo recibe `InMemorySaver`. `get_graph(xray=True)` dibuja los nodos internos dentro de una caja nombrada `inner`, con ids como `inner:shout`.

[La figura](#fig-6-7b) dibuja el grafo padre de las dos formas, desde el texto Mermaid de cada llamada.

```figure
id: fig-6-7b
kind: comparison
title: un grafo padre, con y sin xray
claim: get_graph() muestra el subgrafo como un nodo nombrado inner, y get_graph(xray=True) lo abre en shout y ask_ok dentro de una caja.
caption: Lee cada columna de arriba hacia abajo. La caja punteada de la derecha es el subgrafo. Las aristas del padre llegan a su primer nodo y salen de su último nodo. De capture/out/52-draw-subgraph.txt.
```

## Namespaces

**Namespace:** el camino de una ejecución de subgrafo dentro de su padre, como `inner:<task id>`. Los chunks del stream, los checkpoints y el estado lo llevan.

`stream(..., subgraphs=True)` entrega pares de un namespace y un chunk. El grafo raíz tiene el namespace vacío. El interrupt de `ask_ok` vino dos veces, una del subgrafo y otra de la raíz:

```listing
title: chunks con sus namespaces
source: capture/out/36-subgraphs.txt
lang: json
note: Los cuatro chunks del primer run, cortados al namespace y la primera clave.
---
  "namespace": [],
  "chunk": {
    "prepare": {
…
  "namespace": [
    "inner:<uuid-1>"
  ],
  "chunk": {
    "shout": {
…
  "namespace": [
    "inner:<uuid-1>"
  ],
  "chunk": {
    "__interrupt__": [
…
  "namespace": [],
  "chunk": {
    "__interrupt__": [
```

Mientras la ejecución espera, `get_state(config, subgraphs=True)` muestra los dos niveles. El padre espera en el nodo `inner`, y el subgrafo espera en `ask_ok`. El estado de la tarea sostiene los valores dentro del subgrafo. Una reanudación con `"yes"` en el thread del padre llegó a `ask_ok` y terminó ambos grafos.

## La salida pasa por el reducer del padre

Este es el estado final después de la reanudación:

```listing
title: el estado final del grafo externo
source: capture/out/36-subgraphs.txt
lang: json
---
{
  "text": "HELLO!",
  "steps": [
    "outer.prepare",
    "outer.prepare",
    "inner.shout",
    "inner.ask_ok=yes",
    "outer.finish"
  ]
}
```

`outer.prepare` aparece dos veces, y ningún nodo lo escribió dos veces. El subgrafo arrancó con `steps` fijado en `["outer.prepare"]` y agregó sus dos entradas. Devolvió las tres como su salida. El padre aplicó esa salida como una actualización, y `operator.add` la unió a la lista que ya sostenía `outer.prepare`. [La figura](#fig-6-7) sigue la lista a través de la ejecución.

```figure
id: fig-6-7
kind: flow
title: la lista steps a través de un subgrafo
claim: El subgrafo devuelve toda la lista steps que le dieron, y operator.add en el padre la une de nuevo, así que outer.prepare aparece dos veces.
caption: Lee de izquierda a derecha. Cada caja muestra steps después de un nodo, y el marco punteado es el namespace del subgrafo. La entrada rosa es la copia que agregó el reducer del padre. De capture/out/36-subgraphs.txt.
```

Cualquier reducer que solo agrega suma la copia. `add_messages` reemplaza un mensaje que tiene el mismo id, como mostró [la sección 6.1](#s-stategraph-state-and-reducers), así que sus copias reemplazan los originales.

Dos cambios evitan la copia. Llama al subgrafo dentro de un nodo y devuelve solo sus entradas nuevas, o dale al subgrafo un schema sin la clave compartida. La página de subgrafos describe el primero como el camino para schemas que no comparten claves {{docs oss/python/langgraph/use-subgraphs}}. El kit aún no corre ninguno de los dos cambios, ni un subgrafo con `add_messages`. Las capturas de ellos vienen en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

## Persistencia de un subgrafo

El `compile` de un subgrafo toma `checkpointer=None`, `True` o `False`. `None`, el defecto, le da a cada llamada del subgrafo su propio estado nuevo, y usa el checkpointer del padre para los interrupts. `True` conserva el estado del subgrafo entre llamadas en el thread, y `False` apaga los checkpoints {{docs oss/python/langgraph/use-subgraphs}}. El kit usó `None`, y el interrupt dentro del subgrafo pausó y reanudó a través del padre. El kit aún no corre `True` ni `False`. Vienen en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

## Un agente como nodo

Un grafo de `create_agent` es un grafo compilado, así que puede ser un nodo. El kit agrega un agente nombrado `adder` a un grafo con `MessagesState`. El stream con `subgraphs=True` mostró las tres ejecuciones de nodo del agente en su namespace, y luego un chunk para `adder` en la raíz:

```listing
title: un agente en un grafo padre
source: capture/out/45-subgraph-agent.txt
lang: json
note: El primero y el último de cuatro chunks.
---
{
  "namespace": [
    "adder:<uuid-1>"
  ],
  "nodes": [
    "model"
  ]
}
…
{
  "namespace": [],
  "nodes": [
    "adder"
  ]
}
```

El lab de aprobaciones de [la sección 6.5](#s-human-in-the-loop-batched-and-per-call) también corrió un agente Qwen3 4B en modo per-call como subgrafo, 3 ejecuciones. Dos llamadas que necesitaban aprobación fueron respondidas una por una, y cada herramienta corrió una vez.

## Patrones para varios agentes

La página multi-agente de las docs nombra cinco patrones: subagentes, `handoffs`, skills, un router y un workflow a medida {{docs oss/python/langchain/multi-agent/index}}. También dice que un agente con las herramientas y el prompt correctos a menudo hace tanto como varios agentes. La página de subagentes dice que el paquete `langgraph-supervisor` ya no se mantiene {{docs oss/python/langchain/multi-agent/subagents}}.

**Subagente:** un agente que otro agente llama como una herramienta. Quien llama solo ve el último mensaje del subagente.

Deep Agents le da a cada agente una herramienta `task` que arranca un subagente. En la ejecución del kit, el agente principal llamó `task` con una descripción que él escribió, y el subagente respondió en una frase:

```listing
title: la llamada task y su respuesta
source: capture/out/41-deep-agent.txt
lang: json
note: La cuarta llamada a modelo del agente principal y el ToolMessage que la respondió.
---
        "name": "task",
        "args": {
          "description": "Verify that 2 + 3 equals 5 by performing a mathematical calculation and confirming the result.",
          "subagent_type": "general-purpose"
        },
        "id": "<uuid-11>",
        "type": "tool_call"
…
    "type": "ToolMessage",
    "content": "2 + 3 equals 5. This is a basic arithmetic fact and can be verified through direct calculation: 2 plus 3 is indeed 5.",
    "name": "task",
```

La llamada a modelo del subagente fue la quinta de seis llamadas. Recibió dos mensajes, su propio system prompt y la descripción, y sus herramientas no tenían `task`. El agente principal vio un solo `ToolMessage` con la respuesta del subagente. Así que un subagente mantiene su trabajo fuera del contexto de quien lo llama. La parte 7 cubre Deep Agents.

## Cinco patrones en una suite de tareas

**Medimos** los cinco patrones en el subconjunto de 30 tareas de [la sección 1.2](#s-do-you-need-langchain), con `langchain` 1.5.0 y `deepagents` 0.7.38. Cinco agentes de dominio reparten las herramientas de la suite: `shop`, `orders_db`, `docs`, `files` y `notes`. Los patrones fueron:

- **single:** un agente con todas las herramientas y las cinco guías de dominio en su prompt.
- **subagents:** un coordinador Deep Agents que llama a cada agente de dominio a través de `task`.
- **`handoffs`:** los agentes de dominio como nodos del grafo, con una herramienta `transfer_to_<agent>` que devuelve `Command(goto=..., graph=Command.PARENT)`.
- **skills:** un agente con una herramienta `load_skill` que agrega una guía de dominio a su prompt.
- **router:** un clasificador que envía peticiones paralelas a los agentes de dominio, y luego un agente sintetizador.

Claude Haiku 5.5 corrió por la API desde el Mac. Qwen3 14B corrió en Ollama 0.31.1 en el mismo Mac, con temperature 0 y seed 42. Cada celda es una ejecución por cada una de 30 tareas.

El Mac estaba compartido. El load average estuvo entre 2.7 y 9.1 en las seis muestras que registramos. El servidor Ollama estaba ocupado con otros jobs. Detuvimos una ejecución de gpt-oss 20B antes de su primera tarea, así que no tiene fila.

| Patrón | Haiku pasó | Llamadas Haiku | Prompt tokens Haiku | Dólares Haiku | 14B pasó | Llamadas 14B | Prompt tokens 14B |
|---|---|---|---|---|---|---|---|
| single | 30 | 160 | 521,013 | $0.0130 | 22 | 140 | 251,620 |
| subagents | 30 | 271 | 1,247,292 | $0.0380 | 17 | 164 | 425,288 |
| `handoffs` | 30 | 187 | 373,993 | $0.0134 | 19 | 151 | 163,200 |
| skills | 30 | 194 | 314,352 | $0.0129 | 15 | 159 | 151,631 |
| router | 25 | 226 | 317,648 | $0.0237 | 18 | 187 | 105,174 |

En Haiku, cuatro patrones pasaron 30 de 30, y el router pasó 25. El router perdió 3 tareas chain y 1 en cada una de sql y retrieval, todos con la categoría `wrong_final_state`. El costo difiere más que el puntaje. El patrón de subagentes usó 2.4 veces los prompt tokens del agente single y costó 2.9 veces los dólares. Los patrones `handoffs` y skills costaron lo mismo que el agente single. [La figura](#fig-6-7c) muestra una tarea chain en cada patrón.

```figure
id: fig-6-7c
kind: timeline
title: una tarea chain en cada uno de cinco patrones en Haiku
claim: En una tarea chain los cinco patrones usaron 5 a 7 llamadas a modelo, y el patrón de subagentes corrió dos agentes uno después del otro.
caption: Cada caja es una llamada a modelo, numerada en orden, en el carril del agente que la hizo. Los triángulos marcan llamadas a herramienta. De capture/lab/summary/multiagent-mac.json.
```

Una tarea con tres turnos de usuario muestra el costo de un patrón más claro. En `multi07` todos los patrones pasaron. El agente single hizo 9 llamadas a modelo y leyó 30.2k prompt tokens. El patrón de subagentes hizo 16 llamadas y leyó 72.6k, y el router hizo 18 llamadas. [La figura](#fig-6-7d) dibuja las cinco ejecuciones, con el inicio de cada turno de usuario.

```figure
id: fig-6-7d
kind: timeline
title: una tarea de tres turnos en cada uno de cinco patrones en Haiku
claim: En una tarea de tres turnos el agente single hizo 9 llamadas a modelo, y los otros patrones hicieron 12 a 18.
caption: Cada caja es una llamada a modelo, numerada en orden, en el carril del agente que la hizo. Las líneas punteadas marcan el inicio de un turno de usuario. De capture/lab/summary/multiagent-mac.json.
```

En Qwen3 14B la imagen es distinta. El agente single pasó 22 de 30, y ningún patrón hizo mejor. Subagents pasó 17 y skills pasó 15. Ambos pasaron 0 de 6 tareas de archivos y 0 de 6 tareas multiturn. Subagents falló 13 tareas y skills falló 15, la mayoría con `wrong_final_state`. Los intervalos de las cinco celdas se solapan, así que solo esos ceros son claros.

Cada celda del modelo de 14B corresponde a una ejecución por tarea en un Mac compartido con carga alta. Al repetir la prueba, algunos resultados pueden cambiar.

El wall time de 14B por tarea fue de 91 s a 315 s, y dice más de la carga que del patrón.



```takeaways
- Espera que un subgrafo con una clave compartida que agrega sume dos veces sus entradas de entrada.
- Devuelve solo las entradas nuevas de un subgrafo cuando la clave del padre tiene un reducer que agrega.
- Lee el namespace de cada chunk con stream(subgraphs=True).
- Reanuda un interrupt dentro de un subgrafo en el thread del padre.
- Empieza con un agente, y agrega un subagente cuando una tarea necesite su propio contexto.
- Mide el patrón en tu modelo, porque subagents y skills pasaron 0 de 6 tareas multiturn en Qwen3 14B.
```

Sources: capture/s_graph.py, capture/out/36-subgraphs.txt, capture/out/52-draw-subgraph.txt, capture/out/45-subgraph-agent.txt, capture/out/41-deep-agent.txt; capture/lab/summary/approvals-x86.json, capture/lab/summary/multiagent-mac.json, capture/lab/multiagent/runs/patterns-haiku.jsonl, capture/lab/multiagent/runs/patterns-qwen3-14b.jsonl, capture/lab/multiagent/kit/patterns.py, capture/lab/multiagent/logs/uptime.log; libs/langgraph/langgraph/pregel/main.py and libs/langgraph/langgraph/types.py at langgraph 1.2.22; libs/deepagents/deepagents/graph.py at deepagents==0.7.38; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/use-subgraphs, oss/python/langchain/multi-agent/index, oss/python/langchain/multi-agent/subagents).