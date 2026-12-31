# Modos de durabilidad, y un crash entre dos pasos

> Ningún modo de durabilidad protege una tarea que apenas retornó, y un modelo puede pedir un cobro dos veces: clave cada efecto secundario y revisa tus registros primero.

Tu agente cobra una tarjeta en una herramienta, y el proceso muere un momento después. Lo arrancas de nuevo y reanudas el thread. Corriste `durability="sync"`, porque la docs lo lista como el modo más durable. El ledger aún contiene dos cobros para la orden.

Al terminar esta sección puedes decir qué guarda cada modo de durabilidad y qué espera. Puedes predecir qué corre una reanudación después de un crash, y hacer que un efecto secundario corra una sola vez.

## Tres modos

**Modo de durabilidad:** el argumento `durability` de `invoke` y `stream` determina cuándo guardar los puntos de control. Admite `sync`, `async` o `exit`.

La página de checkpointers ordena los modes de menos a más durable {{docs oss/python/langgraph/checkpointers}}. El código le da a `sync` una espera extra, y solo una. [La sección 2.3](#s-the-checkpoint-write-path-and-durability) traza cada llamada al saver de una ejecución. El bucle guarda la salida de cada tarea terminada con `put_writes` en background, en cada modo. `sync` luego espera el `put` del checkpoint al final de cada paso, antes de planear el siguiente paso.

| Modo | Qué guarda el bucle durante una ejecución | Qué espera | Lo que un crash repitió en nuestras ejecuciones |
|---|---|---|---|
| `exit` | nada hasta que la ejecución termine, falle o se detenga en un interrupt | nada | la ejecución completa, desde la entrada |
| `async` | cada checkpoint y las escrituras de cada tarea, en background | nada | una tarea que apenas retornó, y un paso después del último checkpoint guardado |
| `sync` | lo mismo que `async` | el `put` de cada checkpoint, antes del siguiente paso | una tarea que apenas retornó |

El defecto es `async` en el código {{code libs/langgraph/langgraph/pregel/main.py}}. La página de checkpointers no dice qué modo es el defecto, y las páginas de Agent Server dicen `async` {{docs langsmith/agent-server}}. Este manual registra el faltante como conflicto D119.

El kit corre un grafo con dos nodos en `InMemorySaver` en cada modo, y cuenta los checkpoints:

```listing
title: checkpoints guardados en cada modo
source: capture/out/31-durability.txt
lang: text
---
durability=sync: result {'n': 2}, 4 checkpoints, steps [2, 1, 0, -1]

durability=async: result {'n': 2}, 4 checkpoints, steps [2, 1, 0, -1]

durability=exit: result {'n': 2}, 1 checkpoints, steps [2]
```

`exit` guarda solo el último checkpoint, así que un thread corrido en modo `exit` no tiene historial al que volver.

## sync sin checkpointer

Sin checkpointer, cada modo avisa que no tiene efecto. `async` y `exit` entonces corren. `sync` lanza, en `invoke` y en `stream`:

```listing
title: durability="sync" sin checkpointer
source: capture/out/31-durability.txt
lang: text
---
durability=sync invoke: raised AttributeError: 'SyncPregelLoop' object has no attribute '_put_checkpoint_fut'
  warning: `durability` has no effect when no checkpointer is present.
```

El bucle espera en una escritura de checkpoint que nunca empezó {{code libs/langgraph/langgraph/pregel/main.py}}. Este es el issue #9267, abierto en el pin, y este manual lo registra como conflicto D6. Pasa `durability="sync"` solo a un grafo con checkpointer. El argumento viejo `checkpoint_during` aún funciona, y avisa `LangGraphDeprecatedSinceV10`.

## Una tarea que apenas retornó

**Efecto secundario:** un cambio que un nodo o herramienta hace fuera del estado del grafo, como un cobro o un email. Un checkpoint no lo puede deshacer.

La parte de runtime corrió el caso que `sync` supuestamente cubre. Tres nodos corren en paralelo en `SqliteSaver`. `a` le pide a Qwen3 4B que nombre una fruta, y `b` llama a una herramienta del clima. `c` espera hasta que ambos hayan retornado, luego espera un tiempo fijado y mata el proceso. Un proceso nuevo reanuda el thread con `invoke(None)`.

**Medimos** esto en el guest del servidor x86, 50 ensayos en cada celda, en dos ejecuciones. Los intervalos son intervalos Wilson del 95 por ciento:

| Modo | Espera antes del crash | `a` corrió de nuevo, run 1 y run 2 | Pooled |
|---|---|---|---|
| `sync` | 0 s | 49 de 50, 48 de 50 | 97 de 100, 0.915 a 0.990 |
| `async` | 0 s | 45 de 50, 50 de 50 | 95 de 100, 0.888 a 0.978 |
| `sync` y `async` | 0.2 s | 0 de 50 en cada ejecución | 0 de 200 |
| `exit` | 0 s y 0.2 s | sin checkpoint, 100 de 100 | |

Los intervalos se solapan, así que `sync` no dio protección sobre `async` aquí. `a` retornó unos cuantos milisegundos antes del crash, y su llamada `put_writes` no había terminado. Ambos modos esperan solo al final del paso, y el crash vino primero. Después de una espera de 0.2 s, las escrituras se guardaron en cada ensayo. Cada ensayo `exit` no dejó checkpoint, y `invoke(None)` lanzó `EmptyInputError`.

## Un crash en cinco puntos de un agente

El agente del lab es `create_agent` con Qwen3 4B en Ollama y una herramienta, `charge(order_id, amount_usd)`. La herramienta inserta una fila en una tabla ledger de PostgreSQL, con autocommit. Un driver arrancó el agente en un proceso nuevo y lo mató con SIGKILL en uno de cinco puntos. Otro proceso nuevo luego reanudó el thread con `invoke(None)`, o corrió la entrada de nuevo cuando no había checkpoint. [La figura](#fig-5-3b) muestra los cinco puntos en un paso.

```figure
id: fig-5-3b
kind: sequence
title: los cinco puntos de kill en el paso de la herramienta
claim: El cobro está en el ledger desde el segundo punto de kill, y el paso es durable solo después de que put retorna.
caption: Lee las filas de arriba hacia abajo. Cada línea rosa es un punto de kill del test, en el lugar del paso donde murió el proceso. De capture/lab/T02-crash-resume-x86/t02r_child.py.
```

1. `before_tool`: la herramienta empezó, y el cobro no ha corrido.
2. `inside_tool`: el cobro está commiteado, y la herramienta no ha retornado.
3. `before_put_writes`: la herramienta retornó, y sus escrituras no están guardadas.
4. `before_put`: las escrituras se dieron al saver, y el checkpoint del paso no está guardado.
5. `after_tool`: la siguiente llamada al modelo está por empezar.

**Medimos** esto en el guest del servidor x86, con `SqliteSaver` y con `PostgresSaver` en PostgreSQL 16.15. Cada celda de modo, saver y punto de kill tuvo 20 ensayos sin clave. De 560 ensayos matados, 331 cobraron la orden dos veces. El estado final fue correcto en todos ellos. Conteos por modo, ambos savers juntos:

| Punto de kill | `sync` | `async` | `exit` |
|---|---|---|---|
| `before_tool` | 0 de 40 | 0 de 40 | 0 de 40 |
| `inside_tool` | 40 de 40 | 40 de 40 | 40 de 40 |
| `before_put_writes` | 24 de 40 | 38 de 40 | nunca alcanzado, 10 ensayos |
| `before_put` | 20 de 40 | 11 de 40 | 40 de 40 |
| `after_tool` | 0 de 40 | 38 de 40 | 40 de 40 |

```figure
id: fig-5-3
kind: chart
title: ensayos de crash que cobraron la orden dos veces
claim: Sin clave, un kill dentro de la herramienta repitió el cobro en cada modo, y tras retornar la herramienta solo sync fue seguro en el siguiente paso.
caption: El panel de izquierda es el grafo en el Mac, sin modelo, y cada punto es un ensayo. Los puntos rosa escribieron dos veces, los teal una vez, y los huecos nunca fueron matados. El panel de derecha es el agente Qwen3 4B en el guest del servidor x86, sin clave. Cada barra son 20 ensayos en los mismos colores, y el número cuenta los ensayos que cobraron dos veces. De capture/lab/summary/crash-resume-mac.json y capture/lab/summary/crash-resume-x86.json.
```

Lee la tabla por punto de kill:

- `inside_tool` repitió el cobro en los 120 ensayos. La herramienta no tenía resultado guardado, así que la reanudación la corrió de nuevo. Ningún modo de durabilidad cambia esto.
- `before_put_writes` es la tarea que apenas retornó. `sync` lo repitió en 24 de 40 ensayos, en SQLite 8 de 20 y en Postgres 16 de 20. `async` lo repitió en 38 de 40.
- `before_put` bajo `sync` lo repitió en ambos savers, SQLite 12 de 20 y Postgres 8 de 20. El `put_writes` de la herramienta corre en background, y aún puede estar corriendo cuando empieza `put` ([la sección 2.3](#s-the-checkpoint-write-path-and-durability)).
- `after_tool` es donde `sync` ayuda: 0 de 40 contra 38 de 40 bajo `async`. El checkpoint del paso de la herramienta se guardó antes de que empezara el siguiente paso.
- `exit` no escribe pending writes durante la ejecución, así que el kill en `before_put_writes` nunca vino. Cada otro kill después del cobro no dejó checkpoint, y el rerun cobró de nuevo.

El issue #8039 reporta que `sync` no arregla el orden de `put_writes` y `put`, así que la recuperación difiere entre hosts {{issue 8039}}. Está abierto en el pin. La promesa que las docs hacen de `sync` se sostiene en el límite del paso, y nuestras celdas `after_tool` lo confirman. No dice nada sobre un crash dentro de un paso.

El Mac corrió los mismos cinco puntos en un grafo cuyo nodo agrega una línea a un archivo, sin modelo. La línea se escribió dos veces en 80 de 150 ensayos, con la misma forma por punto de kill. Esas filas siguen siendo válidas. Las filas de agente de esa matriz usaban un modelo guionizado, y las filas x86 de arriba las reemplazan.

Una reanudación también repite llamadas al modelo. Una ejecución necesita dos. Bajo `sync`, cada ensayo hizo 2 llamadas al modelo en total. Bajo `async`, 77 de 450 ensayos hicieron 3, porque la primera llamada al modelo corrió de nuevo después de un kill en `before_tool`. Bajo `exit`, 270 de 390 ensayos hicieron 3 y 90 hicieron 4.

## next está vacío, y la ejecución no está terminado

Después de un crash, lees el thread y decides si necesita una reanudación. Una comprobación natural es `get_state(config).next`: una tupla vacía significa que la ejecución terminó. En el pin, esa comprobación es incorrecta después de un crash.

**Medimos** esto en la misma matriz de agentes en el guest del servidor x86. Después del kill, `next` fue `()` en 217 de 1,260 ensayos matados, y ninguno de esas ejecuciones había terminado. En cada uno de ellos, `invoke(None, config)` corrió el resto de la ejecución y dio el estado final correcto. 177 de ellos estaban bajo `async`. Los otros 40 estaban bajo `sync` en `before_put`. La matriz del grafo del Mac, sin modelo, lo mostró en 31 de 140 ensayos matados.

No decidas por `next` solo. Registra en tu propio store que una ejecución empezó y que terminó, y reanuda cada thread que empezó y no terminó. Un thread sin checkpoint no tiene nada que reanudar, así que guarda la entrada original en ese store y arranca la ejecución de nuevo.

El historial después de un kill en `before_tool` también difiere por modo. Bajo `sync` contuvo 3 checkpoints en 90 de 90 ensayos, y bajo `async` 2 en 90 de 90. Bajo `exit` no contuvo ninguno, así que el driver tuvo que arrancar la ejecución de nuevo desde la entrada. La página de checkpointers avisa que un thread sin checkpoint durable parece un thread que nunca corrió {{docs oss/python/langgraph/checkpointers}}.

## La solución: una clave en el efecto, y una comprobación de tus registros

**Idempotency key:** un valor que nombra un efecto secundario, para que el efecto pueda comprobar si ya ocurrió y saltarse a sí mismo.

La página de fault tolerance dice que la clave debe ser durable antes de que corra el efecto {{docs oss/python/langgraph/fault-tolerance}}. La herramienta del lab construye una de dos claves y la escribe en el mismo statement que el cobro. Una columna única en la clave rechaza una segunda fila:

```listing
title: la herramienta de cobro con una idempotency key
source: capture/lab/T02-crash-resume-x86/t02r_child.py
lang: python
note: El insert en la tabla attempts y la rama sin clave están cortados.
---
    @tool
    def charge(order_id: str, amount_usd: int, runtime: ToolRuntime) -> str:
        """Charge an order. Returns a receipt."""
        signal("before_tool")
        call_id = runtime.tool_call_id
        if A.key == "call_id":
            key = f"{A.thread}:{call_id}"
        elif A.key == "order":
            key = f"{A.thread}:{order_id}"
        else:
            key = None
…
            conn.execute("insert into t02r_ledger(trial, phase, call_id, order_id, amount, t, idem_key) values (%s,%s,%s,%s,%s,%s,%s) on conflict (idem_key) do nothing",
                         (A.trial, A.phase, call_id, str(order_id), amount_usd, time.time(), key))
```

**Medimos** ambas claves en la misma matriz en el guest del servidor x86:

| Clave | Ensayos matados que cobraron dos veces | Dónde |
|---|---|---|
| ninguna | 331 de 560 | cada modo, mira la tabla de arriba |
| thread y `tool_call_id` | 120 de 560 | los 120 en `exit`, 0 de 400 en `sync` y `async` |
| thread e id de orden | 0 de 140 | ninguna, 5 ensayos por celda |

La clave `tool_call_id` falló solo en `exit`. No hubo checkpoint, así que el rerun llamó al modelo de nuevo, y `ChatOllama` le dio un id nuevo a la nueva llamada. Un maintainer sugiere la clave `tool_call_id` en el issue #9185 {{issue 9185}}. Funciona cuando el mensaje AI que contiene el id está en un checkpoint, lo que `sync` y `async` dieron en cada ensayo aquí. En el grafo del Mac sin modelo, una clave en el thread y el nombre del nodo dio 0 repeticiones en 150 ensayos.

Para un nodo en un grafo, el namespace de la tarea hace la misma parte. Un nodo lo lee como `checkpoint_ns`, en la forma `<node>:<task id>`:

```listing
title: leyendo el namespace de la tarea en un nodo
source: capture/lab/internals/03-checkpoint/crash.py
lang: python
---
        rec["ns"] = get_config()["configurable"]["checkpoint_ns"]
```

Tras un fallo del entorno de ejecución, los nodos ejecutados de nuevo conservaron su espacio de nombres original en los modos `sync` y `async`. Una clave basada en ese espacio habría evitado las 98 repeticiones de `a`. Con `exit`, el fallo no deja ningún estado que reanudar, por lo que también cambian los identificadores.

## Un modelo que pide dos veces

Una clave en la llamada detiene el rerun de una llamada que el checkpoint guardó. No puede detener una segunda llamada que el modelo pidió. El drill de [la sección 8.7](#s-a-failure-drill) le pide a Qwen3 4B cobrar una tarjeta una vez en `SqliteSaver` con `durability="sync"`, y mata el proceso:

```listing
title: el caso de crash del drill de fallos, primero de tres runs
source: capture/lab/failure-drill-x86/drill-run1.log
lang: text
---
  symptom   the first process exited with -9 inside charge_card, the resume ran charge_card again: 4 charges
  state     after the resume: next [], 5 messages, charges ['start', 'start', 'resume', 'resume'], last 'Charged'
  fix       check runtime.tool_call_id against the charges before the charge, with durability sync
  after     exit -9, then the resume: 2 charge, next [], last 'Charged'
```

**Medimos** esto tres veces en el guest del servidor x86. El modelo envió dos llamadas `charge_card` para el único cobro en su primera respuesta, en 3 de 3 ejecuciones. Sin clave, las ejecuciones cobraron 4, 4 y 3 veces. Con la clave `tool_call_id`, cobraron 2, 2 y 2 veces. La clave detuvo cada rerun de una llamada guardada, y dejó pasar la segunda llamada.

En la matriz de agentes, el system prompt decía llamar a la herramienta una vez. Allí el modelo pidió exactamente una llamada en 1,290 de 1,290 ensayos. Un prompt baja la tasa, y el efecto aún necesita una comprobación.

Así que pon la clave del efecto en lo que significa. Usa el id de la orden, o el id del registro de negocio que el efecto cambia, y deja fuera el id del thread. La misma orden en un segundo thread debe dar la misma clave. Comprueba tus registros por esa clave antes del efecto, y devuelve el resultado guardado cuando esté allí. Con un servicio externo, envía la clave con el request, y deja que el servicio rechace un segundo request con la misma clave.

`AsyncSqliteSaver`, `AsyncPostgresSaver` bajo un crash y Agent Server bajo un crash vienen en la próxima edición, como dice [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

```takeaways
- Espera que un nodo o herramienta que retornó antes de un crash corra de nuevo, en sync y async.
- Espera que sync proteja solo el límite del paso, y pásalo solo con un checkpointer.
- Dale a cada efecto una clave de negocio, como el id de la orden, no el id del thread.
- Usa checkpoint_ns o tool_call_id solo para detectar una llamada repetida, nunca para detener un request repetido.
- Comprueba tus registros antes del efecto, porque un modelo puede pedir un cobro dos veces.
- No leas un next vacío como un run terminado después de un crash.
- Registra el inicio y el fin del run en tu propio store, y reanuda cada run sin fin.
```

Sources: capture/s_persist.py, capture/out/31-durability.txt; capture/lab/internals/03-checkpoint/crash.py, capture/lab/internals/03-checkpoint/crash.txt, capture/lab/internals/03-checkpoint/crash.json, capture/lab/internals/03-checkpoint/taskns.txt, capture/lab/internals/03-checkpoint/taskns.json; capture/lab/summary/crash-resume-x86.json, capture/lab/T02-crash-resume-x86/01-agent-matrix.jsonl, capture/lab/T02-crash-resume-x86/02-agent-matrix-rep5-19.jsonl, capture/lab/T02-crash-resume-x86/09-summary-table.txt, capture/lab/T02-crash-resume-x86/10-summary.txt, capture/lab/T02-crash-resume-x86/t02r_child.py, capture/lab/T02-crash-resume-x86/t02r_drive.py; capture/lab/summary/failure-drill-x86.json, capture/lab/failure-drill-x86/drill-run1.log, capture/lab/failure-drill-x86/drill-run2.log, capture/lab/failure-drill-x86/drill-run3.log, capture/lab/failure-drill-x86/drill_real.py; capture/lab/summary/crash-resume-mac.json, capture/lab/summary/crash-next-mac.json, capture/lab/T02-crash-resume-mac/01-graph-matrix.jsonl, capture/lab/T02-crash-resume-mac/03-graph-idempotent.jsonl, capture/lab/T02-crash-resume-mac/t02_child.py; libs/langgraph/langgraph/pregel/main.py, libs/langgraph/langgraph/pregel/_loop.py, and libs/langgraph/langgraph/types.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/checkpointers, oss/python/langgraph/fault-tolerance, langsmith/agent-server); GitHub issues langchain-ai/langgraph#9267, #8039, #9185.