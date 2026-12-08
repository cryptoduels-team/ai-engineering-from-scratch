# Canales y escrituras que colisionan

> Dale a cada clave que dos nodos escriben en un superstep un reducer antes de desplegar: un conflicto rompe toda lectura posterior del thread, y solo un reducer lo repara.

Agregas una segunda rama a un grafo que funciona. Ambas ramas le piden un valor a un modelo y fijan `x`. El primer run falla con `InvalidUpdateError`. Abres el thread en tu página de administración para verlo. Esa lectura falla con el mismo error, y un reintento del run también, y un turno nuevo también.

Al terminar esta sección puedes decir qué hace cada tipo de canal con cero, una o dos escrituras en un superstep. También puedes reparar un thread que un conflicto rompió, y decir cuándo un id de mensaje puede cambiar a través de una reanudación.

## Siete canales, tres casos

**Canal:** el objeto que contiene una clave del estado del grafo, o un valor interno del bucle. `apply_writes` llama a su `update` una vez por superstep con todas las escrituras para él.

La captura maneja cada clase de canal directamente con la misma lista de escrituras que `apply_writes` pasaría. Esta parte no llama a ningún modelo, porque prueba las clases de canal solas. La tabla es el resultado en `langgraph` 1.2.22:

| Canal | Se usa para | Sin escritura | Una escritura | Dos escrituras en un superstep |
|---|---|---|---|---|
| `LastValue` | una clave de estado sin reducer | conserva el valor | lo reemplaza | lanza `InvalidUpdateError` |
| `BinaryOperatorAggregate` | una clave con reducer, como `add_messages` | conserva el valor | la pliega | pliega ambas, en orden de task-path |
| `Topic(accumulate=False)` | `__pregel_tasks`, la cola de `Send` | limpia la cola | la conserva | conserva ambas |
| `EphemeralValue(guard=True)` | `__start__`, la entrada | la limpia, versión nueva | la conserva | lanza |
| `EphemeralValue(guard=False)` | `branch:to:<node>`, `jump_to` | la limpia, versión nueva | la conserva | conserva la última |
| `NamedBarrierValue` | `join:a+b:c`, una arista que espera varios nodos | conserva los nombres vistos | agrega el nombre | agrega ambas |
| `DeltaChannel` (beta) | una lista de mensajes que guarda escrituras en vez de valores | conserva el valor | una llamada al reducer | una llamada al reducer por ambas |

Las filas vienen del código de los canales: `LastValue` lanza con más de un valor {{code libs/langgraph/langgraph/channels/last_value.py:56-64}}. `BinaryOperatorAggregate` pliega cada valor y rehúsa dos valores `Overwrite` {{code libs/langgraph/langgraph/channels/binop.py:127-148}}. Los dos canales ephemeral se limpian en un update vacío {{code libs/langgraph/langgraph/channels/ephemeral_value.py:55-68}}. Un `Topic` sin `accumulate` se vacía a sí mismo primero en cada update {{code libs/langgraph/langgraph/channels/topic.py:77-85}}. El barrier agrega cada nombre que conoce {{code libs/langgraph/langgraph/channels/named_barrier_value.py:56-67}}. `DeltaChannel` pasa la lista completa de escrituras a su reducer en una llamada {{code libs/langgraph/langgraph/channels/delta.py:159-183}}.

```listing
title: un canal, tres updates
source: capture/lab/internals/02-channels/trace.txt
lang: text
---
## LastValue
  update([1]) -> returns True; available=True get=1 checkpoint()=1
  update([]) -> returns False; available=True get=1 checkpoint()=1
  update([2, 3]) -> RAISES InvalidUpdateError: At key 'x': Can receive only one value per step. Use an Annotated key to handle multiple values.; available=True get=1 checkpoint()=1
```

## El conflicto que rompe un thread

El error en sí está documentado en [la sección 6.1](#s-stategraph-state-and-reducers). Lo que le pasa al thread después no lo está.

La captura ejecuta `START -> a` y `START -> b` en `InMemorySaver`, con Qwen3 4B en el guest del servidor x86. `a` le pide al modelo el dígito 1 y lo devuelve como `x`, y `b` hace lo mismo con 2. `x` no tiene reducer. El raise viene de la fase de update, después de que ambos cuerpos de nodo y ambas llamadas al modelo corrieron {{code libs/langgraph/langgraph/pregel/_loop.py:732}} {{code libs/langgraph/langgraph/pregel/_algo.py:319}}:

```listing
title: el raise, y las escrituras guardadas antes de él
source: capture/lab/internals/02-channels/trace.txt
lang: text
note: La lista de frames y el dump por checkpoint están cortados.
---
raised InvalidUpdateError: At key 'x': Can receive only one value per step. Use an Annotated key to handle multiple values.
…
node bodies that ran before the raise: ['a', 'b']
loop.put_writes calls before the raise (writes already persisted as pending): [('__start__', [('x', 0), ('branch:to:a', None), ('branch:to:b', None)]), ('b', [('x', 2)]), ('a', [('x', 1)])]
get_state after the raise ALSO raises InvalidUpdateError via ['main.py:1496', 'main.py:1331', '_algo.py:319', 'last_value.py:64']
get_state_history: 2 snapshots
raw saver.get_tuple works: checkpoint step=0 pending_writes=[('26351ed0', 'x', 1), ('8f6a50fe', 'x', 2)]
…
invoke(None) resume raises again: InvalidUpdateError; node bodies re-run on resume: [] (empty means the saved writes were reapplied, not re-executed)
```

Ambas escrituras se guardaron como escrituras pendientes del checkpoint en el paso 0. `get_state` aplica las escrituras pendientes para construir el estado que devuelve {{code libs/langgraph/langgraph/pregel/main.py:1326-1333}}. Así que llama al mismo `LastValue.update` con los mismos dos valores, y lanza el mismo error. `invoke(None)` reaplica las mismas escrituras y lanza sin ejecutar ningún nodo ni el modelo. Solo el saver crudo lee el thread.

## Reparando un thread roto

**Medimos** cuatro salidas en el guest del servidor x86 con Qwen3 4B, un run cada una, con el mismo grafo y `InMemorySaver`. El archivo hizo 14 llamadas al modelo en total:

```listing
title: cuatro reparaciones de un thread con un conflicto de LastValue
source: capture/lab/internals/02-channels/repair.txt
lang: text
note: El id del checkpoint en el resultado de update_state está cortado, y también las partes 3 y 4.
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

`update_state` escribió un checkpoint nuevo, y el siguiente `invoke(None)` ejecutó ambos nodos y ambas llamadas al modelo de nuevo, y luego lanzó de nuevo. Un turno nuevo también lanzó, porque el grafo sigue estando mal. Un fork desde el checkpoint de entrada ejecutó ambos nodos y lanzó. Solo un schema arreglado ayudó. El mismo saver con `x: Annotated[int, operator.add]` leyó el thread de inmediato y terminó el run. Ningún nodo corrió de nuevo, así que ninguna llamada al modelo se pagó dos veces.

[La figura](#fig-2-2) dibuja el run roto y la reparación.

```figure
id: fig-2-2
kind: sequence
title: un conflicto de LastValue, las lecturas que fallan después de él, y la reparación
claim: Ambas escrituras se guardan antes de que el update lance, así que cada lectura repite el conflicto hasta que un schema con reducer reaplica las mismas escrituras guardadas.
caption: Lee de arriba abajo. Las flechas teal son escrituras pendientes guardadas en InMemorySaver, las flechas rosa son raises, y el bloque de abajo es el mismo thread bajo el grafo arreglado. De capture/lab/internals/02-channels/trace.txt y capture/lab/internals/02-channels/repair.txt.
```

Así que un conflicto no necesita reparación de datos. Despliega el reducer, y cada thread roto termina desde sus escrituras guardadas. El reducer que elijas decide el valor: `operator.add` dio 3 aquí, que es la entrada 0 más 1 más 2. Elige el reducer por lo que la clave significa, y espera que vea las escrituras en orden de task-path.

## La carrera de ids de add_messages

**add_messages:** el reducer de una lista de mensajes. Reemplaza un mensaje con el mismo id, elimina el mensaje que un `RemoveMessage` nombra, y agrega el resto.

Un mensaje sin id recibe un `uuid4` nuevo dentro de `add_messages`. El reducer lo pone en el objeto de mensaje mismo {{code libs/langgraph/langgraph/graph/message.py:199-205}}. Eso pasa en la fase de update. Para entonces, el bucle ya pasó el mismo objeto al `put_writes` en background del checkpointer. Así que la escritura pendiente guardada tiene el id solo si la serialización corrió después del reducer.

Una respuesta de un chat model ya trae un id, que LangChain fija desde el run, así que la carrera no puede tocarla. El nodo de prueba devuelve la respuesta del modelo y un segundo mensaje que construye a partir del texto de la respuesta, sin id:

```listing
title: el nodo de la prueba de carrera
source: capture/lab/internals/02-channels/race.py
lang: python
---
    def node(s):
        r = MODEL.invoke("Say OK.")
…
        return {"messages": [r, AIMessage(content="copied: " + r.text)]}
```

**Medimos** esto en el guest del servidor x86 con Qwen3 4B, dos runs de 200, en `InMemorySaver` con `durability="async"`. Las 400 respuestas del modelo traían un id cuando el nodo devolvió. El mensaje construido se guardó con su id en 200 de 200 runs, ambas veces. Un control sin modelo, donde el nodo devuelve el mensaje construido de inmediato, dio 200 de 200 dos veces. El mismo control con un sleep de 0.6 s en el nodo guardó 4 de 200 escrituras sin id:

```listing
title: el run de control que perdió el id
source: capture/lab/internals/02-channels/race_control_sleep06.txt
lang: text
---
  {"with id": 196, "without id": 4}
```

Así que la carrera es rara, y solo un mensaje que construye tu propio código está expuesto. Cuando la escritura guardada no tiene id, una reanudación la reaplica y `add_messages` le da al mensaje un segundo id, distinto. Un cliente que transmitió el primer id y luego edita o elimina el mensaje por id lo pierde. El bucle da ids estables solo a los mensajes en un `DeltaChannel` {{code libs/langgraph/langgraph/pregel/_messages.py:516-547}}. Pon `id=str(uuid4())` en cada mensaje que construyas, para que el reducer nunca tenga que hacerlo.

```takeaways
- Dale a cada clave que dos nodos puedan escribir en un superstep un reducer.
- Después de un conflicto de LastValue, despliega el reducer y reanuda con invoke(None), porque las escrituras guardadas se reaplican.
- Usa update_state solo para hacer el thread legible, porque solo un reducer evita que el siguiente run lance.
- Pon un id en cada mensaje que construya tu código, porque las respuestas del modelo traen uno y los mensajes construidos no.
```

Sources: capture/lab/internals/02-channels/trace.txt, capture/lab/internals/02-channels/run.py, capture/lab/internals/02-channels/repair.txt, capture/lab/internals/02-channels/repair.py, capture/lab/internals/02-channels/race.py, capture/lab/internals/02-channels/race_run1.txt, capture/lab/internals/02-channels/race_run2.txt, capture/lab/internals/02-channels/race_control.py, capture/lab/internals/02-channels/race_control_nodelay_run1.txt, capture/lab/internals/02-channels/race_control_nodelay_run2.txt, capture/lab/internals/02-channels/race_control_sleep06.txt, capture/lab/internals/common/instrument.py, capture/lab/internals/common/real.py; libs/langgraph/langgraph/channels/last_value.py, libs/langgraph/langgraph/channels/binop.py, libs/langgraph/langgraph/channels/ephemeral_value.py, libs/langgraph/langgraph/channels/topic.py, libs/langgraph/langgraph/channels/named_barrier_value.py, libs/langgraph/langgraph/channels/delta.py, libs/langgraph/langgraph/graph/message.py, libs/langgraph/langgraph/pregel/_messages.py, libs/langgraph/langgraph/pregel/_loop.py, libs/langgraph/langgraph/pregel/_algo.py, and libs/langgraph/langgraph/pregel/main.py at langgraph 1.2.22.