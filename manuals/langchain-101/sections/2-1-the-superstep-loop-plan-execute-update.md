# El bucle de superstep: plan, ejecutar, actualizar

> Trata cada superstep como una transacción: las escrituras paralelas se vuelven visibles juntas, en orden de task-path, así que nunca dejes que tu estado dependa de qué nodo terminó primero.

Dos nodos paralelos cada uno le pide una respuesta a un modelo y la agrega a una lista. Tu log muestra que `b` regresa antes que `a` en la mayoría de los runs. El estado lista `a` primero cada vez. El orden que ves en el estado es un orden de clasificación, y el runtime lo fija antes de que los nodos corran.

Al terminar esta sección puedes leer una traza de superstep línea por línea y predecir qué nodo corre después a partir de las versiones de los canales. También puedes predecir el orden de fusión de escrituras paralelas, y fijar un límite de recursión que cuente lo correcto.

## Tres fases en un bucle

**Superstep:** un turno del bucle de LangGraph. Planea las tareas que están listas, las ejecuta, y luego aplica todas sus escrituras a la vez.

El bucle es corto. `loop.tick()` planea, `runner.tick()` ejecuta cada tarea planeada que aún no tiene escrituras guardadas, y `loop.after_tick()` aplica las escrituras y guarda un checkpoint {{code libs/langgraph/langgraph/pregel/main.py:3081-3105}}. Un nodo nunca ve una escritura de su propio superstep. Los valores que lee son los valores al final del superstep anterior.

**Plan.** `prepare_next_tasks` construye dos tipos de tarea {{code libs/langgraph/langgraph/pregel/_algo.py:392}}. Una tarea PULL es un nodo cuyo canal trigger tiene un valor y una versión más nueva que la que el nodo vio por última vez {{code libs/langgraph/langgraph/pregel/_algo.py:1260-1277}}. Una tarea PUSH es un `Send` esperando en el canal `__pregel_tasks` {{code libs/langgraph/langgraph/pregel/_algo.py:441-466}}.

**Execute.** El runner inicia las tareas en paralelo. A medida que cada tarea termina, el bucle registra sus escrituras y las pasa al checkpointer en background. [La sección 2.3](#s-the-checkpoint-write-path-and-durability) sigue esa escritura.

**Update.** Después de la última tarea, `apply_writes` ordena las tareas, agrupa sus escrituras por canal y llama a cada canal una vez con el grupo completo {{code libs/langgraph/langgraph/pregel/_loop.py:732-738}}. Luego `_put_checkpoint` guarda el resultado {{code libs/langgraph/langgraph/pregel/_loop.py:774}}.

## Un run de agente, capturado

Parchamos las funciones del bucle de `langgraph` 1.2.22 para registrar cada llamada. Luego corrimos `create_agent` con Qwen3 4B en Ollama, en el guest del servidor x86, con temperature 0. El prompt fue `Weather in Paris and Oslo?`. El modelo pidió dos llamadas a `get_weather` en su primera respuesta, que tomó 3.64 s, y respondió en la segunda, que tomó 1.59 s. Estos tiempos vienen de un run en un guest cargado, así que lee el orden y los conteos, y no los segundos. Este es el paso 1 y el paso 2 de la traza:

```listing
title: plan, ejecutar y actualizar para el paso del modelo y el paso de las herramientas
source: capture/lab/internals/01-superstep/trace.txt
lang: text
note: Pasos 1 y 2 del run. Las escrituras del modelo y las líneas del saver entre las fases están cortadas.
---
[ 12] PLAN step=1 stop=9999 updated_channels=['branch:to:model', 'messages']
        task __pregel_pull model  id=c716c241 path=('__pregel_pull', 'model') triggers=['branch:to:model']
        versions_seen(before)={'__input__': {}, '__start__': {'__start__': 1}}
[ 13] TICK step=1 returns=True status=pending run=['model']
        channel_versions={'__start__': 2, 'branch:to:model': 2, 'messages': 2}
…
[ 15] UPDATE order=["model@('__pregel_pull', 'model')"]
…
        versions_changed={'__pregel_tasks': [None, 3], 'branch:to:model': [2, 3], 'messages': [2, 3]}
        versions_seen_updated={'model': {'branch:to:model': 2}}
        updated_channels=['__pregel_tasks', 'messages']
…
[ 18] PLAN step=2 stop=9999 updated_channels=['__pregel_tasks', 'messages']
        task __pregel_push tools  id=7bd87c87 path=('__pregel_push', 0, False) triggers=['__pregel_push']
        task __pregel_push tools  id=81e79e5c path=('__pregel_push', 1, False) triggers=['__pregel_push']
…
[ 25] UPDATE order=["tools@('__pregel_push', 0, False)", "tools@('__pregel_push', 1, False)"]
```

`create_agent` convierte cada llamada a herramienta en su propio `Send`, así que dos llamadas a herramienta se vuelven dos tareas PUSH del nodo `tools` {{code libs/langchain_v1/langchain/agents/factory.py:2031-2032}}. Cada una recibe su propio task id y su propio índice en el path. [La figura](#fig-2-1) dibuja los seis supersteps del run con la versión de cada canal.

```figure
id: fig-2-1
kind: timeline
title: seis supersteps de un run de create_agent, con versiones de canales
claim: Cada escritura en un superstep recibe la misma versión nueva, y un nodo solo corre cuando su canal trigger es más nuevo que la versión que vio por última vez.
caption: Las columnas son supersteps, desde el paso de entrada hasta el paso que no encuentra tarea. Las etiquetas ámbar son las tareas planeadas. En las filas de canales, una celda rellena es una escritura con su versión nueva, y una celda discontinua fue leída y limpiada. Las flechas ámbar van de una versión a la tarea que dispara. De capture/lab/internals/01-superstep/trace.jsonl.
```

## Las versiones deciden qué corre después

**Versión de canal:** un número que el bucle guarda para cada canal en el checkpoint. Un canal que cambia en un superstep recibe una versión nueva.

La regla es simple, y es global. `apply_writes` toma la versión más alta de cualquier canal y le suma uno {{code libs/langgraph/langgraph/pregel/_algo.py:271-282}}. Cada canal que cambia en ese superstep recibe ese mismo número. En el paso 1 de arriba, `messages`, `__pregel_tasks` y `branch:to:model` se movieron todos a la versión 3.

**versions_seen:** un mapa en el checkpoint, de cada nodo a la versión de cada canal trigger cuando ese nodo corrió por última vez.

`apply_writes` actualiza `versions_seen` solo para los canales que dispararon la tarea {{code libs/langgraph/langgraph/pregel/_algo.py:262-269}}. Después del paso 1, `model` ha visto `branch:to:model` en la versión 2. En el paso 3 ese canal está en 4, así que `model` corre de nuevo. Una tarea PUSH tiene el trigger `__pregel_push`, que no es ningún canal, así que `versions_seen` para `tools` se queda `{}` en la traza.

Un detalle explica por qué el run termina. `branch:to:model` es un `EphemeralValue`. Cuando `model` lo lee, el bucle lo limpia y aun así le da una versión nueva {{code libs/langgraph/langgraph/pregel/_algo.py:284-292}}. En el paso 4 su versión es 5 y `model` vio 4, pero el canal está vacío. El plan pide tanto una versión más nueva como un valor, así que ninguna tarea corre y el bucle se detiene.

## Las escrituras se fusionan en orden de task-path

`apply_writes` ordena las tareas por su path antes de aplicar nada {{code libs/langgraph/langgraph/pregel/_algo.py:256}}. Un reducer luego recibe las escrituras en ese orden, sea cual sea el orden en que terminaron las tareas.

**Medimos** esto en el guest del servidor x86 con Qwen3 4B, 3 runs por caso. Dos nodos paralelos, `a` y `b`, cada uno le pide una respuesta al modelo y agrega a una lista con `operator.add`. Un nodo pide 60 palabras y el otro una palabra:

```listing
title: seis runs, dos órdenes de fin, un orden de fusión
source: capture/lab/internals/02-channels/trace.txt
lang: text
note: Cada par es el nodo y los segundos de su llamada al modelo, en el orden en que los nodos regresaron.
---
slow node=a: finish order (node, model seconds)=[('a', 5.58), ('b', 5.75)]  merged list=['a', 'b']
slow node=a: finish order (node, model seconds)=[('b', 0.6), ('a', 5.93)]  merged list=['a', 'b']
slow node=a: finish order (node, model seconds)=[('b', 0.6), ('a', 5.85)]  merged list=['a', 'b']
slow node=b: finish order (node, model seconds)=[('b', 5.48), ('a', 5.62)]  merged list=['a', 'b']
slow node=b: finish order (node, model seconds)=[('b', 5.7), ('a', 5.83)]  merged list=['a', 'b']
slow node=b: finish order (node, model seconds)=[('b', 5.67), ('a', 5.8)]  merged list=['a', 'b']
```

Las llamadas al modelo no tomaron el tiempo que pedimos. Un servidor Ollama en CPU atendió a ambos nodos, así que una respuesta corta podía esperar detrás de una larga. `b` regresó primero en 5 de 6 runs, y la lista fue `['a', 'b']` en 6 de 6.

Los paths PULL se ordenan antes que los paths PUSH. Las escrituras de un nodo que `Command(goto=...)` inició por nombre se aplican antes que las escrituras de las tareas `Send` en el mismo superstep. En la captura, el nodo `a` le pidió al modelo una ciudad y envió `c` a buscar su clima. El planificador listó `c` primero, y el update aplicó `b` primero:

```listing
title: una tarea PULL y una tarea PUSH en un superstep
source: capture/lab/internals/06-send-command/trace.txt
lang: text
---
  PLAN step=2: push c path=('__pregel_push', 0, False) triggers=['__pregel_push'] id=5f91e09b; pull b path=('__pregel_pull', 'b') triggers=['branch:to:b'] id=5bbd9a1a
  UPDATE order=["b@('__pregel_pull', 'b')", "c@('__pregel_push', 0, False)"] -> updated=['results'] versions={'__pregel_tasks': [3, 4], 'branch:to:b': [3, 4], 'results': [3, 4]}
```

[La figura](#fig-2-1b) pone los dos órdenes lado a lado. Así que el orden de una lista fusionada es estable entre runs, y puedes probarlo. También significa que un reducer que conserva el último valor conserva el valor de la tarea cuyo path ordena al final. La tarea más lenta no tiene voz.

```figure
id: fig-2-1b
kind: comparison
title: el orden en que terminan las tareas contra el orden en que se aplican sus escrituras
claim: Los nodos regresaron en dos órdenes distintos en seis runs, y sus escrituras se aplicaron como a, luego b, en los seis, porque apply_writes ordena por path.
caption: Cada fila es un run. A la izquierda, los nodos en el orden en que regresaron, con los segundos de su llamada al modelo. A la derecha, el orden que usó apply_writes. La última fila es un superstep con una tarea PULL y una tarea PUSH, y una caja discontinua es la tarea PUSH. De capture/lab/internals/02-channels/trace.txt y capture/lab/internals/06-send-command/trace.txt.
```

## Lo que cuenta el límite de recursión

El bucle pone `stop` en el paso actual más el límite más uno, y falla cuando el paso pasa `stop` {{code libs/langgraph/langgraph/pregel/_loop.py:1923}} {{code libs/langgraph/langgraph/pregel/_loop.py:666}}. Así que el límite cuenta supersteps, y el paso oculto `__start__` es uno de ellos.

**Medimos** el conteo en el guest del servidor x86 con Qwen3 4B, un run por límite. El prompt le dice al modelo que llame a una herramienta en cada turno:

| `recursion_limit` | supersteps ejecutados | llamadas al modelo antes del error |
|---|---|---|
| 1 | 2 | 1 |
| 4 | 5 | 2 |
| 5 | 6 | 3 |
| 10 | 11 | 5 |
| 25 | 26 | 13 |

Un límite de k ejecuta k más uno supersteps en una entrada nueva, y el modelo corre aproximadamente k dividido entre dos veces. Una reanudación de un thread interrumpido con un límite de 4 ejecutó 6 supersteps, pasos 2 a 7. `create_agent` pone el límite en 9,999 en su grafo {{code libs/langchain_v1/langchain/agents/factory.py:1902}}. Un `StateGraph` plano recibe 10,007 {{code libs/langgraph/langgraph/_internal/_config.py:42-44}}.

## Qué hacer con esto

Escribe reducers cuyo resultado no dependa del orden, como una suma o un conjunto, cuando el orden no signifique nada. Cuando signifique algo, depende del orden de path y pruébalo, porque es estable. Nunca uses un log de tiempos de fin como el orden del estado.

Dale a una clave que dos nodos paralelos escriben un reducer, incluso cuando esperes un solo escritor. [La sección 2.2](#s-channels-and-colliding-writes) muestra qué le hace a un thread una sola falta de reducer.

Cuenta llamadas al modelo, no pasos, cuando fijes un límite para un agente. Para un presupuesto de n llamadas al modelo, fija `recursion_limit` en dos veces n. Cada nodo hook `before_model` o `after_model` agrega un superstep por llamada al modelo, así que suma esos también.

```takeaways
- Lee una traza con versiones: un nodo corre cuando su trigger es más nuevo que su entrada en versions_seen.
- Espera que las escrituras paralelas se fusionen en orden de task-path, PULL antes que PUSH, sea cual sea el orden de fin.
- Dale a cada clave que escriban nodos paralelos un reducer.
- Fija recursion_limit en dos veces las llamadas al modelo que permitas, más un superstep por nodo hook por llamada.
```

Sources: capture/lab/internals/01-superstep/trace.txt, capture/lab/internals/01-superstep/trace.jsonl, capture/lab/internals/01-superstep/run.py, capture/lab/internals/02-channels/trace.txt, capture/lab/internals/06-send-command/trace.txt, capture/lab/internals/07-create-agent/trace.txt, capture/lab/internals/common/instrument.py, capture/lab/internals/common/real.py; libs/langgraph/langgraph/pregel/main.py, libs/langgraph/langgraph/pregel/_loop.py, libs/langgraph/langgraph/pregel/_algo.py, and libs/langgraph/langgraph/_internal/_config.py at langgraph 1.2.22; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0.