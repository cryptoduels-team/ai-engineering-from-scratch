# El camino de escritura del checkpoint: put, put_writes y durability

> Un crash justo después de que un nodo regresó lo volvió a ejecutar en 97 de 100 trials sync y 95 de 100 async, así que clave los efectos secundarios de los nodos por el namespace de la tarea.

Tres nodos corren en paralelo. Uno le hace una pregunta a un modelo, uno llama a una herramienta del clima, y uno sigue trabajando cuando el proceso muere. Ejecutas con `durability="sync"`, porque la docs lo llama el modo seguro. Reanudas el thread, y el nodo del modelo corre de nuevo. Su respuesta ya había vuelto, y su efecto secundario, de haber tenido uno, ahora ocurriría dos veces.

Al terminar esta sección puedes decir qué llamada del saver hace durable cada parte de un superstep, y qué repite un crash. También puedes construir una idempotency key a partir del namespace de la tarea.

## Dos escrituras por cada superstep

**put_writes:** la llamada del saver que guarda las escrituras de una tarea terminada, como filas de la tabla `writes`. Las filas cuelgan del checkpoint desde el cual empezó el superstep.

**put:** la llamada del saver que guarda un checkpoint, el estado después de un superstep, como una fila de la tabla `checkpoints`.

Cuando una tarea termina, el bucle registra sus escrituras en memoria y envía `put_writes` a un executor en background {{code libs/langgraph/langgraph/pregel/_loop.py:523-551}}. Por defecto nada espera ese future. Las escrituras de `DeltaChannel` son la excepción: `_checkpointer_put_after_previous` espera los futures de escritura pendientes y el put anterior {{code libs/langgraph/langgraph/pregel/_loop.py:1748-1760}}. Después de la fase de update, `_put_checkpoint` construye el checkpoint y envía `put` {{code libs/langgraph/langgraph/pregel/_loop.py:1275-1420}}. Con `durability="sync"`, el bucle luego espera ese único future antes de planear el siguiente superstep {{code libs/langgraph/langgraph/pregel/main.py:3103-3105}}. Eso es todo lo que `sync` espera.

Con `durability="exit"`, `put_writes` nunca se llama durante el run, y las llamadas intermedias `_put_checkpoint` se saltan el saver {{code libs/langgraph/langgraph/pregel/_loop.py:1325-1351}}. El único checkpoint se guarda cuando el run sale {{code libs/langgraph/langgraph/pregel/_loop.py:1543-1553}}.

## El orden de las llamadas, capturado

Registramos cada llamada del saver de un run de `create_agent` en `SqliteSaver`, con Qwen3 4B en el guest del servidor x86. El modelo pidió dos llamadas a herramienta y luego respondió. Este es el run `sync`, desde el paso de las herramientas hasta el final:

```listing
title: llamadas del saver del paso de herramientas y del último paso del modelo, durability sync
source: capture/lab/internals/03-checkpoint/trace.txt
lang: text
---
  [ 21] tick step=2 run=['tools', 'tools']
  [ 22]   task done  tools      -> loop.put_writes ['messages', 'branch:to:model']
  [ 23]   task done  tools      -> loop.put_writes ['messages', 'branch:to:model']
  [ 25]   loop._put_checkpoint source=loop exiting=False
  [ 27]     SAVER.put_writes ckpt=..3a2745cf3dd2 task=9360c94c channels=['messages', 'branch:to:model']
  [ 28]     SAVER.put_writes ckpt=..3a2745cf3dd2 task=b0bb9318 channels=['messages', 'branch:to:model']
  [ 29]     SAVER.put id=..0f5fddfed5a3 parent=..3a2745cf3dd2 step=2 source=loop
  [ 31] tick step=3 run=['model']
  [ 32]   task done  model      -> loop.put_writes ['messages']
  [ 34]   loop._put_checkpoint source=loop exiting=False
  [ 36]     SAVER.put id=..930ea1dbdfc0 parent=..0f5fddfed5a3 step=3 source=loop
  [ 39]     SAVER.put_writes ckpt=..0f5fddfed5a3 task=7f67758b channels=['messages']
```

Lee las líneas 34 a 39. El checkpoint del paso 3 se guardó en la línea 36, y el bucle siguió. Las escrituras de la tarea del modelo de ese paso, `7f67758b`, llegaron al saver en la línea 39, después del checkpoint que ya las contiene. Aquí el orden no hizo daño, porque el checkpoint cubre el paso. Muestra que el bucle no espera `put_writes`, también en `sync`.

El daño viene antes, dentro de un superstep. Una tarea que regresó mientras sus hermanas aún corren solo tiene su `put_writes` para conservar su salida. En un run en un guest cargado, cada una de las cinco tareas esperó de 3.0 a 4.4 ms a que esa llamada terminara. [La figura](#fig-2-3) acerca el final de cada superstep.

```figure
id: fig-2-3
kind: timeline
title: cuánto espera cada tarea terminada por su put_writes, en un run sync
claim: En un run cargado, una tarea terminada no fue durable por 3.0 a 4.4 ms, y sync esperó solo por el put del checkpoint.
caption: Cada panel es el final de un superstep, acercado a los milisegundos después de que su última tarea regresó. El carril de arriba es el bucle, el carril de abajo es el saver en background. Los bloques teal rellenos son puts, los bloques con contorno son llamadas put_writes, y las bandas rosa son los spans antes de que una tarea es durable. Las etiquetas entre paneles nombran la siguiente tarea y cuánto tomó. De capture/lab/internals/03-checkpoint/a_sync.trace.jsonl.
```

La misma traza muestra un hueco al inicio. El checkpoint de entrada, paso -1, llegó al saver en la línea 9, después de que la tarea `__start__` regresó en la línea 5. Así que `sync` no espera por el checkpoint de entrada antes de la primera tarea. Espera antes del primer nodo de tu grafo.

## Un crash entre tareas terminadas y el checkpoint

El grafo de prueba ejecuta `a`, `b` y `c` en paralelo, luego `d`, en `SqliteSaver`. `a` le pide a Qwen3 4B que nombre una fruta, y `b` llama a la herramienta `get_weather`. `c` espera hasta que ambos hayan regresado, espera un tiempo fijado y llama a `os._exit(17)`. Un proceso nuevo luego reanuda el thread con `invoke(None)` y registra cada nodo que corre.

**Medimos** esto en el guest del servidor x86, 50 trials en cada celda, en dos runs. El run 1 es la matriz de crash. El run 2 repite las celdas de cero y 0.2 s y también registra los namespaces de tareas. Los intervalos son intervalos Wilson del 95 por ciento:

| Modo | Espera antes del crash | Run 1: re-ejecutó `a` | Run 2: re-ejecutó `a` | Combinado, Wilson 95 por ciento |
|---|---|---|---|---|
| `sync` | 0 s | 49 de 50 | 48 de 50 | 97 de 100, 0.915 a 0.990 |
| `async` | 0 s | 45 de 50 | 50 de 50 | 95 de 100, 0.888 a 0.978 |
| `sync` | 0.2 s | 0 de 50 | 0 de 50 | 0 de 100 |
| `async` | 0.2 s | 0 de 50 | 0 de 50 | 0 de 100 |
| `exit` | 0 s y 0.2 s | sin checkpoint, 100 de 100 | no corrido | |

`b` nunca corrió de nuevo en ningún trial. La herramienta regresó en milisegundos, así que su `put_writes` terminó mucho antes del crash. `a` regresó al final, unos milisegundos antes de que `c` saliera, así que sus escrituras aún iban en camino. Cada trial `exit` no dejó checkpoint, y la reanudación lanzó `EmptyInputError: Received no input for __start__`. [La figura](#fig-2-3b) traza cada trial.

```figure
id: fig-2-3b
kind: chart
title: lo que ejecutó la reanudación después de un crash a mitad de un superstep
claim: Sin espera, el nodo del modelo que regresó al final se re-ejecutó en 97 de 100 trials sync y 95 de 100 async, y con 0.2 s en ninguno.
caption: Cada punto es un trial, 50 por celda, dos runs. Los puntos rosa re-ejecutaron el nodo del modelo a y el nodo que crashé c, los puntos teal re-ejecutaron solo c, y los puntos grises no tenían nada que reanudar. De capture/lab/internals/03-checkpoint/crash.json y capture/lab/internals/03-checkpoint/taskns.json.
```

El modo de durability no hizo diferencia con espera cero. Los intervalos se solapan, y el run 2 incluso tuvo más repeticiones bajo `async`. Ambos modos esperan al final del paso, y el crash veio antes del final. El riesgo es la ventana de una llamada `put_writes` después de cada tarea. En `SqliteSaver`, esa llamada tomó un promedio de 4.6 ms bajo `sync` y 4.2 ms bajo `async`, en un guest cargado ([sección 2.6](#s-checkpoint-growth-and-the-cost-of-a-superstep)). En un agente, un nodo del modelo a menudo regresa mientras una hermana más lenta aún corre, y esa es la ventana.

## Por qué una reanudación encuentra las tareas correctas

**Task id:** el id de una tarea en un superstep. El bucle lo calcula como un hash `xxh3` {{code libs/langgraph/langgraph/pregel/_algo.py:616-623}} {{code libs/langgraph/langgraph/pregel/_algo.py:990-997}}. Una tarea PUSH hashea seis valores, y una tarea PULL hashea cinco valores fijos más sus triggers. Los valores son el id del checkpoint, el namespace, el paso, el nombre del nodo, PULL o PUSH, y los triggers o el índice del `Send`.

Las escrituras de una tarea se guardan bajo el checkpoint desde el cual empezó su superstep, con el task id {{code libs/langgraph/langgraph/pregel/_loop.py:523-531}}. Una reanudación carga ese checkpoint, planea las mismas tareas y recibe los mismos ids. Cada tarea con escrituras guardadas las recupera {{code libs/langgraph/langgraph/pregel/_loop.py:841-854}}, y el runner ejecuta solo las tareas sin escrituras {{code libs/langgraph/langgraph/pregel/main.py:3085}}. Una tarea que falló o se detuvo en un interrupt no tiene salida guardada, así que corre de nuevo {{code libs/langgraph/langgraph/pregel/_task_status.py:99-129}}.

El id del checkpoint mismo es un `uuid6` nuevo cada vez {{code libs/langgraph/langgraph/pregel/_checkpoint.py:334}}. Así que los task ids se repiten solo cuando el checkpoint de inicio fue guardado. Cuando se pierde, la reanudación empieza desde un checkpoint más viejo y crea ids nuevos. Eso no ocurrió en ninguno de los 200 trials del run 2. En esos trials, la llamada al modelo en `a` tomó más tiempo que el `put` del checkpoint anterior a él.

## El namespace de la tarea como idempotency key

Un nodo puede leer su namespace de tarea, `<node>:<task id>`, desde su config. El run 2 de la matriz de crash lo registró en la primera línea de cada nodo:

```listing
title: leer el namespace de la tarea en un nodo
source: capture/lab/internals/03-checkpoint/crash.py
lang: python
---
        rec["ns"] = get_config()["configurable"]["checkpoint_ns"]
```

```listing
title: el namespace en el run que crashé contra la reanudación
source: capture/lab/internals/03-checkpoint/taskns.txt
lang: text
note: Cortado a los conteos de namespace de cada celda.
---
  durability=sync  wait=0.0s: {"n": 50, "categories": {"a and c": 48, "only c": 2}, … "ns": {"c ns same": 50, "a ns same when a rerun": 48, "a rerun": 48, "b ns same when b rerun": 0, "b rerun": 0}}
  durability=async wait=0.0s: {"n": 50, "categories": {"a and c": 50}, … "ns": {"c ns same": 50, "a ns same when a rerun": 50, "a rerun": 50, "b ns same when b rerun": 0, "b rerun": 0}}
```

Cada nodo que corrió de nuevo tenía el namespace de su primer run: `c` en 200 de 200 trials, y `a` en 98 de 98 repeticiones. Un efecto secundario claveado por el namespace habría saltado las 98 repeticiones de `a`. Eso se sostuvo en `sync` y en `async`.

Así que clave los efectos secundarios de un nodo por su namespace. Guarda la key con el efecto, como muestra [la sección 5.3](#s-durability-modes-and-a-crash-between-two-steps), y salta el efecto cuando la key está ahí. Un turno nuevo planea tareas nuevas con ids nuevos, así que la misma petición en un turno nuevo es un efecto nuevo. Bajo `exit`, un crash no deja nada que reanudar, así que construye la key a partir de tus propios datos allí.

El namespace se sostiene solo mientras el checkpoint de inicio esté guardado. Cuando ese checkpoint se pierde, el replay recibe task ids nuevos. Entonces solo una business key que tú guardes, como un order id, detiene un efecto repetido.

```takeaways
- Espera que un nodo que regresó justo antes de un crash corra de nuevo, en sync y en async.
- Clave cada efecto secundario de un nodo por checkpoint_ns desde get_config, y guarda la key con el efecto.
- Elige sync o async por otras razones, porque ninguno protege una tarea que regresó en los últimos milisegundos.
- Reinicia un thread de modo exit que crashé desde su entrada, porque invoke(None) lanza EmptyInputError.
```

Sources: capture/lab/internals/03-checkpoint/trace.txt, capture/lab/internals/03-checkpoint/run.py, capture/lab/internals/03-checkpoint/a_sync.trace.jsonl, capture/lab/internals/03-checkpoint/a_async.trace.jsonl, capture/lab/internals/03-checkpoint/a_exit.trace.jsonl, capture/lab/internals/03-checkpoint/crash.py, capture/lab/internals/03-checkpoint/crash.txt, capture/lab/internals/03-checkpoint/crash.json, capture/lab/internals/03-checkpoint/taskns.txt, capture/lab/internals/03-checkpoint/taskns.json, capture/lab/internals/08-costs/trace.txt; libs/langgraph/langgraph/pregel/_loop.py, libs/langgraph/langgraph/pregel/main.py, libs/langgraph/langgraph/pregel/_algo.py, libs/langgraph/langgraph/pregel/_task_status.py, and libs/langgraph/langgraph/pregel/_checkpoint.py at langgraph 1.2.22.