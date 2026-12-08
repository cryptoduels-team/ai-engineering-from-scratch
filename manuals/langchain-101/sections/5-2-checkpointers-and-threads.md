# Checkpointers y threads: memoria de corto plazo

> Un checkpointer guarda el estado de un thread después de cada paso, así que el siguiente turno en el mismo `thread_id` empieza desde el último checkpoint, también después de un reinicio.

Construyes un chat sobre `create_agent`, y el usuario pregunta "¿Qué te pregunté?". El agente no tiene idea, porque cada `invoke` empezó desde un estado vacío. El modelo no es la causa. El agente no conserva nada entre runs a menos que algo guarde el estado.

Al terminar esta sección puedes darle a un agente memoria de corto plazo, leer un checkpoint y dimensionar un saver de Postgres para muchos threads.

## Un thread a través de dos turnos

**Checkpointer:** un objeto que guarda el estado del grafo después de cada paso y carga el último checkpoint cuando empieza el siguiente run. `InMemorySaver`, `SqliteSaver` y `PostgresSaver` son checkpointers.

**Thread:** la serie de checkpoints guardados bajo un `thread_id`. Un thread es la conversación, y cada `invoke` sobre él es un turno.

El kit corre dos turnos en el thread `memory-thread`:

```listing
title: dos turnos en un thread
source: capture/s_persist.py
lang: python
---
def two_turns(cap, checkpointer, name):
    m = llm(name)
    agent = create_agent(m, tools=[add], checkpointer=checkpointer)
    cfg = thread(name)
    agent.invoke(ask("What is 2 + 3?"), cfg)
    out = agent.invoke(ask("What did I ask you?"), cfg)
```

El segundo turno pasó un mensaje nuevo. El modelo recibió todo el primer turno antes que él:

```listing
title: lo que recibió el modelo en el turno 2
source: capture/out/28-checkpoint-memory.txt
lang: json
---
what the model received on turn 2:
[
  "human: What is 2 + 3?",
  "ai: calls add",
  "tool: 5",
  "ai: 2 + 3 = 5.",
  "human: What did I ask you?"
]
```

Qwen3 4B respondió `You asked what 2 + 3 is, and I calculated that it equals 5.`.

Así que la memoria de corto plazo es la lista de mensajes en el checkpoint. El reducer `add_messages` le agrega el mensaje human nuevo, y cada llamada al modelo recibe todo. El costo de un thread largo está en [la sección 5.5](#s-context-engineering-and-summarization).

Un run sobre un checkpointer necesita un `thread_id`. Sin uno, el agente lanza antes de correr:

```listing
title: un checkpointer sin thread_id
source: capture/out/28-checkpoint-memory.txt
lang: text
---
raised builtins.ValueError: Checkpointer requires one or more of the following 'configurable' keys: thread_id, checkpoint_ns, checkpoint_id
```

Un `thread_id` nuevo empieza vacío. En el kit, un segundo agente en el mismo saver con el thread `other-thread` vio solo su propia pregunta. Preguntado `What did I ask you?`, el modelo dijo que este era su primer intercambio. `delete_thread("memory-thread")` removió los 8 checkpoints del primer thread.

No creas un thread primero. El primer checkpoint lo crea. La página de checkpointers dice que un thread debe crearse antes de un run, y esa regla pertenece a la Agent Server API {{docs oss/python/langgraph/checkpointers}}. Este manual la registra como conflicto D118.

## Qué contiene un checkpoint

**Checkpoint tuple:** lo que un checkpointer devuelve para un checkpoint: su `config`, su `metadata`, el `checkpoint` mismo, la config de su padre y sus pending writes.

```listing
title: el último checkpoint del thread
source: capture/out/28-checkpoint-memory.txt
lang: json
note: Las versiones de los canales están cortadas.
---
{
  "config": {
    "configurable": {
      "thread_id": "memory-thread",
      "checkpoint_ns": "",
      "checkpoint_id": "<uuid-1>"
    }
  },
  "metadata": {
    "source": "loop",
    "step": 6,
    "parents": {},
    "ls_integration": "langchain_create_agent"
  },
  "checkpoint keys": [
    "channel_values",
    "channel_versions",
    "id",
    "ts",
    "updated_channels",
    "v",
    "versions_seen"
  ],
  "channel_values keys": [
    "__pregel_tasks",
    "messages"
  ],
…
  "v": 4
}
```

`channel_values` contiene el estado: aquí la lista `messages`. `channel_versions` y `versions_seen` le dicen al bucle qué nodos tienen entrada nueva, así que una reanudación ejecuta el nodo correcto después. `checkpoint_ns` está vacío para el grafo top y nombra el nodo padre dentro de un subgrafo.

## SqliteSaver a través de un reinicio

`InMemorySaver` mantiene sus checkpoints en el proceso. La página de persistence dice que se pierden cuando el proceso se reinicia {{docs oss/python/langgraph/persistence}}. Úsalo para pruebas. Un archivo o una base de datos conserva un thread a través de un reinicio. El kit corre dos turnos en `SqliteSaver`, cierra la conexión, luego abre el archivo de nuevo con un agente nuevo:

```listing
title: abre el archivo de nuevo y continúa el thread
source: capture/s_persist.py
lang: python
---
    with SqliteSaver.from_conn_string(path) as saver:
        agent = create_agent(llm("after-restart"), tools=[add], checkpointer=saver)
        out = agent.invoke(ask("Remind me what my first question was."), thread("sqlite-thread"))
```

El tercer turno recibió los seis mensajes anteriores, y el modelo respondió `Your first question was, "What is 2 + 3?"`. El archivo tiene dos tablas, `checkpoints` y `writes`:

```listing
title: las dos tablas después de tres turnos
source: capture/out/29-checkpoint-sqlite.txt
lang: text
---
checkpoints: 11 rows, columns ['thread_id', 'checkpoint_ns', 'checkpoint_id', 'parent_checkpoint_id', 'type', 'checkpoint', 'metadata']

writes: 13 rows, columns ['thread_id', 'checkpoint_ns', 'checkpoint_id', 'task_id', 'task_path', 'idx', 'channel', 'type', 'value']
```

**Pending write:** un valor que una tarea escribió durante un paso, guardado en la tabla `writes` bajo el checkpoint desde el que empezó el paso. En una reanudación, LangGraph aplica los pending writes del último checkpoint y no ejecuta esas tareas de nuevo.

El bucle guarda cada pending write en background, a medida que la tarea termina, y no espera esa llamada {{code libs/langgraph/langgraph/pregel/_loop.py:523-551}}. Así que un pending write puede llegar al saver después del checkpoint de su propio paso. Una traza en [la sección 2.3](#s-the-checkpoint-write-path-and-durability) muestra una escritura del modelo guardada después de ese checkpoint, en `SqliteSaver` con `durability="sync"`. Ese orden es inocuo, porque el checkpoint ya contiene el valor. La ventana que importa viene antes en un paso, y [la sección 5.3](#s-durability-modes-and-a-crash-between-two-steps) la mide.

Cada turno empieza con un checkpoint cuyo `source` es `input`, y el conteo de pasos sigue a través de los turnos. [La figura](#fig-5-2) dibuja las 11 filas.

```figure
id: fig-5-2
kind: timeline
title: tres turnos de un thread en el archivo SQLite
claim: Cada turno agrega un checkpoint de input y luego un checkpoint de loop por paso, y los números de paso siguen contando a través de los turnos y el reinicio.
caption: Lee de izquierda a derecha a lo largo del eje de pasos. Cada marca es una fila de la tabla checkpoints. Las marcas ámbar son checkpoints de input, las marcas teal son checkpoints de loop. De capture/out/29-checkpoint-sqlite.txt.
```

Cada fila tiene el `type` `msgpack`. Ese es el serializer del checkpoint, y [la sección 5.6](#s-serialization-of-state-and-what-does-not-round-trip) muestra qué conserva.

## Muchos threads en un saver de Postgres

Un servidor ejecuta muchos threads a la vez en un checkpointer. La pregunta es cuántas conexiones necesita.

**Medimos** esto en el guest del servidor x86, 32 vCPU y 48 GiB, con `AsyncPostgresSaver` en PostgreSQL 16.15 y Qwen3 4B en Ollama en CPU. Un proceso asyncio corrió 1, 4, 16 y 64 threads a la vez, dos runs por celda, con una conexión y con un pool de 20. Cada thread corrió dos runs de agente con dos llamadas al modelo y una llamada a herramienta. Los 680 runs respondieron correcto, con 0 errores. El modelo marcó el paso, a 0.42 a 0.44 llamadas al modelo por segundo en cada celda desde 4 threads hacia arriba. Así que 64 threads de dos runs tomaron 587 a 589 s, con una conexión y con el pool.

El saver se mantuvo rápido en la mediana. `aput` tomó 2.8 a 4.5 ms y `aput_writes` 3.7 a 5.8 ms en cada celda. Con 64 threads, el p99 de `aput` fue 318 y 450 ms con una conexión, y 254 y 273 ms con el pool. El cliente midió estos tiempos, así que incluyen la espera del event loop. Consérvalos como valores p99 de cliente, y no leas la brecha entre los dos setups como un efecto del pool. El pool abrió hasta 21 conexiones y tuvo como máximo 3 activas en una muestra.

```figure
id: fig-5-2b
kind: chart
title: runs por segundo y p99 de escritura de checkpoint en un AsyncPostgresSaver, por threads
claim: Una conexión y un pool de 20 dan ambos 0.22 runs por segundo con 64 threads y Qwen3 4B, y el p99 de aput no los separa.
caption: Cada punto es un run, dos runs por punto. Cada línea une los promedios de un setup de conexión. El gráfico de la izquierda da runs por segundo, y el de la derecha da el p99 de aput en ms en escala log. El eje x es el número de threads a la vez, en escala log. De capture/lab/summary/concurrency-x86-real.json.
```

Con un modelo en CPU, el modelo limita el throughput mucho antes que el saver. Dimensiona el pool a los threads que corren a la vez. Nuestros valores p99 no muestran que el pool baje la cola de las escrituras de checkpoint. Un segundo run sobre un thread que aún está corriendo es un problema distinto, el double texting, y [la sección 8.1](#s-agent-server-langgraph-dev-up-and-deploy) lo cubre en Agent Server.

```takeaways
- Pasa un checkpointer y el mismo thread_id en cada turno de una conversación.
- Usa InMemorySaver solo en pruebas, porque un reinicio pierde sus threads.
- Arranca un thread nuevo con un thread_id nuevo, y remueve uno con delete_thread.
- Lee channel_values para el estado y metadata step y source para la posición en el thread.
- Usa un pool de conexiones para AsyncPostgresSaver, y espera que el modelo, no el saver, limite el throughput.
```

Sources: capture/s_persist.py, capture/common.py, capture/out/28-checkpoint-memory.txt, capture/out/29-checkpoint-sqlite.txt; capture/lab/summary/concurrency-x86-real.json, capture/lab/T16-concurrency-x86-real/01-levels.jsonl, capture/lab/T16-concurrency-x86-real/t16r_conc.py, capture/lab/internals/03-checkpoint/trace.txt; libs/langgraph/langgraph/pregel/_loop.py at langgraph 1.2.22; libs/checkpoint/langgraph/checkpoint/base/__init__.py, libs/checkpoint/langgraph/checkpoint/memory/__init__.py, and libs/checkpoint-sqlite/langgraph/checkpoint/sqlite/__init__.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/persistence, oss/python/langgraph/checkpointers, oss/python/langchain/short-term-memory).