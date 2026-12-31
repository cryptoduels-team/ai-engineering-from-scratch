# StateGraph, estado y reducers

> Un nodo `StateGraph` devuelve una update parcial, y cada clave de estado fusiona esa update con su reducer, o reemplaza el valor viejo cuando la clave no tiene reducer.

Escribes un grafo en el que tres nodos corren en el mismo paso, y cada uno agrega un chiste a una lista. Una versión del grafo termina con tres chistes. Otra versión lanza un error antes de que termine el paso. Lo que decide es el reducer de la clave que escriben los nodos.

Al terminar esta sección puedes declarar un schema de estado y elegir un reducer para cada clave. También puedes predecir qué hacen dos escrituras a una clave en un paso.

## El schema de estado

**Estado:** los datos compartidos de una ejecución de grafo, declarados como un schema cuyas claves son los valores que los nodos leen y escriben.

**Reducer:** una función del valor viejo y una update que devuelve el nuevo valor de una clave de estado.

`create_agent` construyó su grafo por ti en la Parte 1. Un `StateGraph` es el mismo objeto, y tú lo construyes a mano. El kit declara su estado como un `TypedDict`. Dos claves llevan un reducer en `Annotated`, y tres claves no tienen ninguno:

```listing
title: un schema de estado con dos reducers
source: capture/s_graph.py
lang: python
---
class Fanout(TypedDict):
    topic: str
    subjects: list[str]
    jokes: Annotated[list[str], operator.add]
    log: Annotated[list[str], operator.add]
    best: str
```

Una clave sin reducer conserva el último valor escrito en ella. La página de graph API enuncia este defecto también, y agrega que un nodo devuelve solo las claves que cambia {{docs oss/python/langgraph/graph-api}}. LangGraph guarda una clave así en un canal `LastValue`, y una clave con reducer en un canal `BinaryOperatorAggregate` {{docs oss/python/langgraph/pregel}}. Un schema también puede ser un dataclass o un modelo Pydantic, pero `create_agent` necesita un `TypedDict` {{docs oss/python/langgraph/graph-api}}.

## Un nodo devuelve una update parcial

Un nodo es una función del estado. Devuelve un dict con solo las claves que cambia. El primer nodo del grafo del kit escribe dos de las cinco claves:

```listing
title: el nodo plan
source: capture/s_graph.py
lang: python
---
    def plan(state):
        return {"subjects": ["cats", "dogs", "owls"], "log": ["plan"]}
```

LangGraph aplica cada clave de la update con el reducer de esa clave. `subjects` no tiene reducer, así que la lista reemplaza la lista vacía de la entrada. `log` tiene `operator.add`, así que `["plan"]` se une al final de la lista vieja. Cada nodo posterior le agrega una entrada a `log` del mismo modo.

La ejecución termina con seis entradas en `log`, una por cada ejecución de nodo:

```listing
title: el estado final del run
source: capture/out/34-stategraph-reducers-send-command.txt
lang: json
note: El estado final. Las claves topic y subjects están cortadas.
---
  "jokes": [
    "a joke about cats",
    "a joke about dogs",
    "a joke about owls"
  ],
  "log": [
    "plan",
    "write_joke(cats)",
    "write_joke(dogs)",
    "write_joke(owls)",
    "pick -> publish",
    "publish"
  ],
  "best": "a joke about cats"
```

## Dos escrituras a una clave en un paso

Las tres ejecuciones de `write_joke` ocurren en un paso, y cada uno devuelve un chiste bajo `jokes`. El reducer une las tres updates, así que el estado contiene tres chistes. [La sección 6.2](#s-edges-send-and-command) muestra cómo el grafo arranca tres ejecuciones de un nodo.

Una clave sin reducer acepta una escritura en cada paso. El kit construye un grafo cuyos dos nodos empiezan ambos después de `__start__`, y ambos escriben `value`:

```listing
title: dos nodos escriben una clave sin reducer
source: capture/s_graph.py
lang: python
---
    class Plain(TypedDict):
        value: str

    g = StateGraph(Plain)
    g.add_node("a", lambda s: {"value": "a"})
    g.add_node("b", lambda s: {"value": "b"})
    g.add_edge(START, "a")
    g.add_edge(START, "b")
```

La ejecución lanza al final del paso, y el error nombra la clave:

```listing
title: el error por dos escrituras a una clave
source: capture/out/34-stategraph-reducers-send-command.txt
lang: text
---
raised langgraph.errors.InvalidUpdateError: At key 'value': Can receive only one value per step. Use an Annotated key to handle multiple values.
For troubleshooting, visit: https://docs.langchain.com/oss/python/langgraph/errors/INVALID_CONCURRENT_GRAPH_UPDATE
```

[La figura](#fig-6-1) pone las dos claves lado a lado.

```figure
id: fig-6-1
kind: comparison
title: dos escrituras a una clave en un paso
claim: Tres escrituras a una clave con operator.add se unen en una lista, y dos escrituras a una clave sin reducer lanzan InvalidUpdateError al final del paso.
caption: Lee cada columna desde las escrituras arriba hasta el estado abajo. La columna de izquierda es jokes en el grafo de chistes, y la columna de derecha es value en el grafo de dos nodos. De capture/out/34-stategraph-reducers-send-command.txt.
```

La lista unida conserva el orden de los tres subjects: cats, dogs, owls. El check del kit registra ese orden de nuevo en cada ejecución.

## Lo que el error deja en un thread guardado

En un grafo con checkpointer, el error hace más que fallar una ejecución. Ambos cuerpos de nodo corrieron antes de que la update lanzara, y ambas escrituras se guardaron como pending writes. Cada lectura posterior del thread aplica esas escrituras de nuevo, y vuelve a lanzar.

La parte de runtime corrió el grafo de dos nodos con un checkpointer, `InMemorySaver`. Cada nodo le pidió a Qwen3 4B un dígito y lo devolvió como `x`, en el guest del servidor x86:

```listing
title: el thread después del conflicto
source: capture/lab/internals/02-channels/trace.txt
lang: text
note: La lista de frames y el dump por checkpoint están cortados.
---
raised InvalidUpdateError: At key 'x': Can receive only one value per step. Use an Annotated key to handle multiple values.
…
node bodies that ran before the raise: ['a', 'b']
…
get_state after the raise ALSO raises InvalidUpdateError via ['main.py:1496', 'main.py:1331', '_algo.py:319', 'last_value.py:64']
…
raw saver.get_tuple works: checkpoint step=0 pending_writes=[('26351ed0', 'x', 1), ('8f6a50fe', 'x', 2)]
…
invoke(None) resume raises again: InvalidUpdateError; node bodies re-run on resume: [] (empty means the saved writes were reapplied, not re-executed)
```

Así que `get_state` lanza, y una página de administración que lea el thread también falla. `invoke(None)` lanza sin ejecutar un nodo. Un turno nuevo en el mismo thread también lanza. Solo `get_state_history` y el saver crudo aún leen el thread. Reportamos esto como el issue langgraph #9712 {{issue langgraph#9712}}. [La sección 2.2](#s-channels-and-colliding-writes) sigue el raise a través de la fase de update.

## Recuperando el thread

**Medimos** cuatro salidas en el guest del servidor x86 con Qwen3 4B, una ejecución cada una, en el mismo grafo:

```listing
title: los dos primeros de cuatro salidas de un conflicto LastValue
source: capture/lab/internals/02-channels/repair.txt
lang: text
note: El checkpoint id en el resultado de update_state está cortado, y también las partes 3 y 4.
---
## 1. same graph, after the raise
get_state: raises InvalidUpdateError: At key 'x': Can receive only one value per step. Use an Annotated key to handle multiple v
update_state(cfg, {'x': 9}): ok -> {'configurable': {'thread_id': 't1', 'checkpoint_ns': '', …
invoke(None): raises InvalidUpdateError: At key 'x': Can receive only one value per step. Use an Annotated key to handle multiple v
node bodies run by invoke(None): ['a', 'b']; model calls so far 4
invoke({'x': 5}) as a new turn: raises InvalidUpdateError: At key 'x': Can receive only one value per step. Use an Annotated key to handle multiple v

## 2. same saver, graph recompiled with x: Annotated[int, operator.add]
get_state: ok -> {'x': 3}
invoke(None): ok -> {'x': 3}
node bodies run by invoke(None): []; model calls so far 8
```

- Un reducer repara el thread a partir de sus escrituras guardadas. El mismo saver, bajo un grafo con `x: Annotated[int, operator.add]`, leyó el thread al instante y terminó la ejecución. Ningún nodo corrió de nuevo, así que ninguna llamada al modelo se pagó dos veces. El valor fue 3, la entrada 0 más 1 más 2.
- `update_state` también recupera el thread. Escribe un checkpoint nuevo con el valor que pasas, y el repro del issue #9712 lee el thread de nuevo después de él. El grafo sigue estando mal, empero. El siguiente `invoke(None)` corrió ambos nodos y ambas llamadas al modelo de nuevo, y volvió a lanzar.
- Un fork desde el checkpoint de entrada, bajo el mismo grafo, corrió ambos nodos y lanzó.
- `delete_thread` limpia el thread, y pierdes su historial.

Así que despliega el reducer primero. Cada thread roto termina entonces a partir de sus escrituras guardadas. Usa `update_state` cuando necesites fijar el valor a mano, y solo en un grafo que tenga el reducer. Elige el reducer por lo que la clave significa, porque decide el valor del thread reparado.

## add_messages y MessagesState

**add_messages:** el reducer para una lista de mensajes. Agrega un mensaje con un id nuevo, reemplaza un mensaje con el mismo id, y borra el mensaje que nombra un `RemoveMessage`.

El kit llama a `add_messages` con dos mensajes `m1` y `m2`. Una update con un texto nuevo para `m2` y un mensaje nuevo `m3` reemplazó uno y agregó el otro. Una update con `RemoveMessage(id="m1")` dejó solo `m2`:

```listing
title: add_messages reemplaza por id y remueve
source: capture/out/34-stategraph-reducers-send-command.txt
lang: json
note: El primer resultado está cortado a sus tres ids y textos.
---
replace m2, append m3:
…
    "content": "first",
    "id": "m1"
…
    "content": "second, edited",
    "id": "m2"
…
    "content": "third",
    "id": "m3"
…
remove m1:
[
  {
    "type": "HumanMessage",
    "content": "second",
    "id": "m2"
  }
]
```

Así que la clave `messages` de un agente puede cambiar en el lugar. La página de agents la llama append only {{docs oss/python/langchain/agents}}, y la página de memoria de corto plazo remueve mensajes con `RemoveMessage` {{docs oss/python/langchain/short-term-memory}}. El código de `add_messages` decide, y este manual registra la discrepancia como conflicto D104.

`MessagesState` es un schema con una clave `messages` y el reducer `add_messages`. Un nodo puede devolver un dict como `{"role": "assistant", "content": "..."}`, y el reducer lo convierte en un `AIMessage` con un UUID nuevo. Cada mensaje en el estado entonces tiene un id, así que una update posterior puede reemplazarlo o removerlo.

## Limpiando una clave que tiene un reducer

Un nodo que devuelve una lista vacía para `log` no la limpia, porque `operator.add` une la lista vacía a la vieja. La página de estado dice envolver el valor en `Overwrite` para saltarse el reducer {{docs oss/python/langgraph/graph-api-state}}. El kit aún no corre `Overwrite`. Una captura de él viene en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

```takeaways
- Devuelve solo las claves que cambia un nodo, y deja que cada reducer las fusione.
- Dale a una clave un reducer cuando dos nodos puedan escribirla en un paso.
- Lee InvalidUpdateError como dos escrituras a una clave sin reducer.
- Después de InvalidUpdateError en un thread guardado, despliega el reducer, luego reanuda con invoke(None).
- Dale a cada mensaje un id cuando una update posterior deba reemplazarlo o removerlo.
- Usa Overwrite para limpiar una clave que tiene un reducer de fusión.
```

Sources: capture/s_graph.py, capture/out/34-stategraph-reducers-send-command.txt; capture/lab/internals/02-channels/trace.txt, capture/lab/internals/02-channels/run.py, capture/lab/internals/02-channels/repair.txt, capture/lab/internals/02-channels/repair.py; libs/langgraph/langgraph/graph/state.py, libs/langgraph/langgraph/graph/message.py, libs/langgraph/langgraph/channels/last_value.py, libs/langgraph/langgraph/pregel/_algo.py, and libs/langgraph/langgraph/pregel/main.py at langgraph 1.2.22; GitHub issue langchain-ai/langgraph#9712; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/graph-api, oss/python/langgraph/graph-api-state, oss/python/langgraph/pregel, oss/python/langchain/agents, oss/python/langchain/short-term-memory).