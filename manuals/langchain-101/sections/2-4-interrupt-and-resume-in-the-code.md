# interrupt() y Command(resume): el índice de reanudación y los ids de interrupt

> Una reanudación vuelve a ejecutar el nodo desde su primera línea, llamadas al modelo incluidas, y empareja respuestas por posición, así que mantén las llamadas al modelo fuera de los nodos que interrumpen y reanuda por mapa de ids.

Tu grafo pregunta a dos personas a la vez: un viajero en una rama y un aprobador en otra. Cada nodo primero le pide al modelo que escriba su pregunta. Ambas preguntas llegan a tu UI. El aprobador responde primero, y tu servidor envía `Command(resume="OK")`. LangGraph lanza `RuntimeError`, y nada se reanuda. Cuando envías ambas respuestas como un mapa, funciona, y tu factura muestra que el modelo escribió las mismas preguntas de nuevo.

Al terminar esta sección puedes trazar una reanudación a través de `interrupt()` línea por línea y predecir qué respuesta recibe cada llamada. También puedes reanudar dos nodos en espera en una sola llamada, y contar las llamadas al modelo que repite una reanudación.

## Qué hace interrupt() en cada llamada

**Lista de resume:** la lista de respuestas que una tarea ha recibido hasta ahora, guardada como escritura en el canal `__resume__`.

`interrupt()` mantiene un contador en el scratchpad de su tarea. En cada llamada toma el siguiente índice e intenta tres fuentes en orden {{code libs/langgraph/langgraph/types.py:1029-1058}}:

1. Si la lista de resume de la tarea tiene una respuesta en este índice, devuelve esa respuesta. Esto es el replay de una pregunta anterior.
2. Si no, y el comando de resume traía una respuesta para todo el grafo, agrega esa respuesta a la lista, guarda la lista y la devuelve.
3. Si no, lanza `GraphInterrupt` con un `Interrupt` nuevo, y el nodo se detiene.

**Interrupt id:** el id de una pregunta. Es un hash `xxh3` del namespace de la tarea, con `|n` agregado para la pregunta n-ésima sin responder de esa tarea {{code libs/langgraph/langgraph/types.py:583-589}}.

Cuando una tarea lanza `GraphInterrupt`, el runner guarda la pregunta y la lista de resume como escrituras de esa tarea {{code libs/langgraph/langgraph/pregel/_runner.py:594-600}}. El id no necesita almacenamiento. El bucle lo recalcula a partir del namespace y del número de respuestas. El saver guarda la pregunta como escritura en `__interrupt__` con índice -3, y cada respuesta en `__resume__` con índice -4 {{code libs/checkpoint/langgraph/checkpoint/base/__init__.py:824}}.

## Tres llamadas en un thread, capturado

El grafo de captura ejecuta `ask`, `approve` y `other` en paralelo después de `START`, y luego `after`. Usa Qwen3 4B en el guest del servidor x86 con temperature 0. `ask` le pide una pregunta al modelo, llama a `interrupt()`, le pide al modelo una segunda pregunta y llama a `interrupt()` de nuevo. `approve` le pide una pregunta al modelo y llama a `interrupt()` una vez. `other` llama a la herramienta del clima y al modelo, y nunca interrumpe. Cada nodo registra su primera línea con su namespace y su lista de resume, y registra cada llamada al modelo.

El primer `invoke` devolvió dos interrupts. `other` corrió y terminó, y sus escrituras se guardaron:

```listing
title: run 1, dos interrupts y los ids recalculados
source: capture/lab/internals/04-interrupt/trace.txt
lang: text
---
  returned interrupt id=462dc352bc169ed50a32e43c579712fb value={'q': 'Which city would you like to visit?'}
  returned interrupt id=11314d20c136a4a3ec3a8a26c24243c9 value={'q': 'Could you please approve a travel budget of 900 EUR for the upcoming business trip to Berlin?'}
…
  recompute id for ask: xxh3_128(task_checkpoint_ns='ask:db8df5fb-7f77-0ac1-61de-e4a38b97c8a0') = 462dc352bc16... matches=True
  recompute id for approve: xxh3_128(task_checkpoint_ns='approve:56f9f439-6fe7-44ef-ec89-762fd2b36cf4') = 11314d20c136... matches=True
```

Una reanudación con un valor simple lanzó, y ningún nodo ni llamada al modelo corrió. El bucle cuenta los interrupts pendientes, y con más de uno exige un mapa de id a respuesta {{code libs/langgraph/langgraph/pregel/_loop.py:1066-1075}}:

```listing
title: run 2a, una respuesta para dos preguntas
source: capture/lab/internals/04-interrupt/trace.txt
lang: text
---
## run 2a: Command(resume='yes') without an id while 2 interrupts are pending
  raises RuntimeError: When there are multiple pending interrupts, you must specify the interrupt id when resuming. Docs: https://docs.langchain.com/oss/python/lan
```

La forma de mapa funcionó. Ambos nodos corrieron de nuevo desde su primera línea, y ambos llamaron al modelo de nuevo antes de llegar a `interrupt()`. `approve` recibió `OK` y terminó. `ask` recibió `A1` para su primera pregunta, le pidió al modelo la segunda, y se detuvo allí con un id nuevo. `other` no corrió de nuevo. El bucle reaplicó sus escrituras guardadas:

```listing
title: run 2b, un mapa de respuestas por id
source: capture/lab/internals/04-interrupt/trace.txt
lang: text
---
## run 2b: Command(resume={ask_id: 'A1', approve_id: 'OK'})
…
    {"node": "ask", "event": "enter (first line)", "ns": "ask:db8df5fb-7f77-0ac1-61de-e4a38b97c8a0", "scratchpad.resume": ["A1"], "null_resume": null}
    {"node": "ask", "event": "model call -> 'Which city would you like to visit?'", "model_s": 1.16}
    {"node": "ask", "event": "interrupt #0 returned 'A1'"}
…
  tick step=1 returns=True to_run=['approve', 'ask'] reapplied(no rerun)=['other']
  returned interrupt id=177b6fc6979f90e1a13103fec68d96fb value={'q': 'How many nights will the traveller stay at A1?'}
  second interrupt id expected = xxh3_128(ns + '|1') = 177b6fc6979f... matches=True
```

La tercera llamada, `Command(resume='A2')`, no necesitó id, porque quedaba una pregunta. `ask` corrió una tercera vez. Le pidió al modelo su primera pregunta de nuevo y replicó `A1` desde la lista. Luego pidió su segunda pregunta de nuevo y recibió `A2` del comando. [La figura](#fig-2-4) dibuja las tres llamadas.

```figure
id: fig-2-4
kind: timeline
title: tres llamadas que responden tres preguntas en dos nodos paralelos
claim: Cada llamada volvió a ejecutar los nodos en espera y sus llamadas al modelo desde la primera línea, replicó respuestas guardadas por índice, y nunca volvió a ejecutar el nodo terminado other.
caption: Las columnas son las llamadas en orden, y las filas son los cuatro nodos. Las celdas ámbar se detienen en un interrupt, con su id, las celdas teal terminan, y la celda discontinua reaplicó escrituras guardadas. La lista en cada celda es la lista de resume que el nodo vio en su primera línea. Las filas de abajo cuentan llamadas al modelo y nombran los checkpoints que cada llamada guardó. De capture/lab/internals/04-interrupt/trace.txt.
```

## Lo que cuesta el replay

El grafo tiene cinco prompts de modelo: dos en `ask`, uno cada uno en `approve`, `other` y `after`. Las tres llamadas hicieron 9 llamadas al modelo:

```listing
title: llamadas al modelo por llamada al grafo
source: capture/lab/internals/04-interrupt/trace.txt
lang: text
---
## model calls per invocation: {'run 1': 3, 'run 2a': 0, 'run 2b': 3, 'run 3': 3}
```

La primera pregunta de `ask` fue al modelo tres veces, y su segunda pregunta y la pregunta de `approve` dos veces cada una. Con temperature 0 las preguntas replicadas volvieron palabra por palabra iguales. Un modelo que muestrea puede escribir una pregunta distinta en el replay. La respuesta va de todas formas al mismo índice, así que tu usuario puede responder una pregunta y el nodo ver entonces otra.

## Ningún checkpoint nuevo dentro de un superstep

Tres llamadas al thread hicieron cuatro checkpoints, no seis:

```listing
title: el historial de checkpoints después de tres llamadas
source: capture/lab/internals/04-interrupt/trace.txt
lang: text
---
## checkpoint history (newest first)
  step=2 source=loop next=() id=..bc1c0b7b902f
  step=1 source=loop next=('after',) id=..9a14716dbcea
  step=0 source=loop next=('ask', 'approve', 'other') id=..1ca1bd022200
  step=-1 source=input next=('__start__',) id=..88027e62558c
```

El run 2b terminó con `ask` aún en espera, así que el superstep del paso 1 no estaba terminado. Las respuestas y la pregunta nueva se guardaron como escrituras en el checkpoint `1ca1bd022200`, junto a las escrituras de `other`. Un checkpoint aparece solo cuando cada tarea del superstep ha terminado. Así que una herramienta de time-travel que lista checkpoints no muestra ningún punto entre dos respuestas al mismo nodo.

## Qué hacer

Lee los interrupts pendientes desde `get_state(config).tasks`, y responde con `Command(resume={id: value})`. El bucle lee un dict como mapa cuando cada clave es un id hex `xxh3`, sea cual sea el número de interrupts pendientes {{code libs/langgraph/langgraph/pregel/_loop.py:1045-1064}}. No corrimos la forma de mapa con un interrupt. Úsala siempre, para que una segunda rama con una pregunta no rompa tu servidor.

Mueve cada llamada al modelo que escribe una pregunta a su propio nodo, antes del nodo que llama a `interrupt()`. Ese nodo termina, sus escrituras se guardan, y una reanudación no lo ejecuta de nuevo, como muestra `other`. La pregunta entonces queda igual en cada replay, y pagas por ella una sola vez.

Mantén las llamadas a `interrupt()` de un nodo en el mismo orden en cada run, y no te saltes ninguna por una condición que pueda cambiar. La respuesta va a un índice, no a una pregunta.

El interrupt id es un nombre estable para una pregunta. Depende solo del namespace de la tarea, y [la sección 2.3](#s-the-checkpoint-write-path-and-durability) midió ese namespace a través de un crash y un proceso nuevo. Usa el id como la key de la pregunta en tu UI y tu base de datos.

```takeaways
- Reanuda con Command(resume={interrupt_id: value}), incluso para una sola pregunta.
- Pon la llamada al modelo que escribe una pregunta en un nodo antes del nodo que interrumpe.
- Mantén las llamadas a interrupt() en un orden fijo, porque las respuestas se emparejan por índice.
- Guarda el interrupt id como la key de cada pregunta en tu propia base de datos.
```

Sources: capture/lab/internals/04-interrupt/trace.txt, capture/lab/internals/04-interrupt/run.py, capture/lab/internals/04-interrupt/run1.trace.jsonl, capture/lab/internals/04-interrupt/run2b.trace.jsonl, capture/lab/internals/common/real.py; libs/langgraph/langgraph/types.py, libs/langgraph/langgraph/pregel/_loop.py, libs/langgraph/langgraph/pregel/_algo.py, and libs/langgraph/langgraph/pregel/_runner.py at langgraph 1.2.22; libs/checkpoint/langgraph/checkpoint/base/__init__.py at langgraph-checkpoint 4.3.2.