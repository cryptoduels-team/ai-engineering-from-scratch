# Error handlers, timeouts de nodo y el límite de recursión

> Un intento de nodo fallido va a su `RetryPolicy` y luego a su `error_handler`, un timeout cuenta como un fallo, y el límite de recursión detiene un run sin fin.

Un nodo llama a un servicio que falla, y quieres que el grafo lo intente de nuevo y luego continúe hacia un reporte. Otro nodo espera un servicio que nunca responde. Un tercer bucle nunca encuentra su condición de parada. LangGraph tiene un ajuste para cada uno de estos, y actúan en un orden fijo.

Al terminar esta sección puedes darle a un nodo una retry policy, un error handler y un timeout. También puedes predecir sus intentos y fijar un límite de recursión adecuado.

## RetryPolicy, y luego el error handler

**RetryPolicy:** los ajustes para correr de nuevo un nodo fallido: `max_attempts`, la espera entre intentos y `retry_on`, que decide qué excepciones reintentar.

**Error handler:** una función que corre después del último intento fallido de un nodo. Recibe el estado y un `NodeError`, y devuelve una actualización o un `Command`.

El nodo `flaky` del kit lanza `ValueError` en cada intento. Tiene una policy de 3 intentos que reintenta `ValueError`, y un handler que va a `report`:

```listing
title: un nodo con una retry policy y un error handler
source: capture/s_graph.py
lang: python
---
    def handler(state, error: NodeError):
        return Command(update={"status": f"recovered from {error.node}: {error.error}"}, goto="report")

    g = StateGraph(S)
    g.add_node("flaky", flaky, retry_policy=RetryPolicy(max_attempts=3, initial_interval=0.0, jitter=False, retry_on=ValueError), error_handler=handler)
```

`compile` agrega un nodo nombrado `__error_handler__flaky` para el handler. El run hizo tres intentos, luego corrió el handler, y el grafo terminó:

```listing
title: tres intentos, y luego el handler
source: capture/out/37-error-handler-timeout.txt
lang: json
---
{
  "status": "recovered from flaky: upstream failed on try 3",
  "attempts": 3
}

tries:
[
  1,
  2,
  3
]
```

`max_attempts` cuenta el primer intento. La página de fault tolerance declara el orden: la retry policy decide primero, y el handler corre solo cuando ya no queda ningún intento {{docs oss/python/langgraph/fault-tolerance}}. `set_node_defaults(error_handler=...)` en el `StateGraph` le da a cada nodo el mismo handler. En el kit, un nodo que lanzó `KeyError` fue a él, y el run terminó con `default handler: KeyError in boom`.

## El retry_on por defecto no reintenta ValueError

Un `RetryPolicy()` sin argumentos hace 3 intentos, espera 0.5 s antes del segundo, duplica cada espera hasta 128 s, y agrega jitter {{code libs/langgraph/langgraph/types.py}}. Su `retry_on` es `default_retry_on`. Esa función reintenta `ConnectionError` y errores de status HTTP de 500 a 599 de `httpx` y `requests`. Un `requests.HTTPError` sin response también se reintenta. No reintenta `ValueError`, `TypeError`, `ArithmeticError`, `ImportError`, `LookupError`, `NameError`, `SyntaxError`, `RuntimeError`, `ReferenceError`, `StopIteration`, `StopAsyncIteration`, ni otro `OSError`. Reintenta cualquier otra excepción {{code libs/langgraph/langgraph/_internal/_retry.py}}.

El kit le dio a `flaky` una policy de 2 intentos con el `retry_on` por defecto. El nodo corrió una vez, y el run lanzó:

```listing
title: un ValueError con el retry_on por defecto
source: capture/out/37-error-handler-timeout.txt
lang: text
---
raised builtins.ValueError: upstream failed on try 1

tries:
[
  1
]
```

Así que una policy que agregas para un servicio inestable no hace nada para un error de parseo, y eso a menudo es lo que quieres. `KeyError` es un `LookupError`, así que tampoco se reintenta. Nombra los tipos de excepción en `retry_on` cuando quieras que se reintenten.

Un reintento corre el nodo entero de nuevo. La página de fault tolerance dice que las escrituras de un intento fallido se descartan, y que un efecto secundario dentro del nodo no {{docs oss/python/langgraph/fault-tolerance}}. Envía una idempotency key con cada efecto secundario. La sección 1.1 muestra qué hizo una clave así en el lab de crash.

## Timeouts de nodo

**Timeout de nodo:** el `timeout` de `add_node`, en segundos, para cada intento de un nodo async. Cuando un intento corre más tiempo, falla con `NodeTimeoutError`.

El nodo `slow` del kit duerme 2 s, con un timeout de 0.05 s. `ainvoke` lanzó:

```listing
title: un nodo async que pasó su timeout
source: capture/out/37-error-handler-timeout.txt
lang: text
---
raised langgraph.errors.NodeTimeoutError: Node 'slow' exceeded its run timeout of 0.050s (elapsed: <seconds>).
```

Un timeout es un intento fallido, así que la retry policy y luego el error handler lo ven. Con un handler, el mismo nodo dio el estado `NodeTimeoutError: Node 'slow' exceeded its run timeout of 0.050s (elapsed: <seconds>).` en `status`, y el run continuó. [La figura](#fig-6-8) dibuja el camino de un fallo.

```figure
id: fig-6-8
kind: decision
title: el camino de un intento de nodo fallido
claim: Cada intento fallido, un timeout también, va primero a retry_on, y el error handler corre solo después del último intento, o el run lanza.
caption: Lee desde el intento fallido arriba. Cada caja gris es una comprobación, con el resultado del kit al lado de su flecha. La caja rosa es el error que sale de invoke. De capture/out/37-error-handler-timeout.txt.
```

Un timeout aplica solo a nodos async. El código rechaza un timeout en un nodo sync, porque una función Python sync no se puede detener desde afuera {{code libs/langgraph/langgraph/_internal/_timeout.py}}. El kit aún no registra ese rechazo. Una captura de él viene en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

## El límite de recursión

**Límite de recursión:** el número de steps después del cual un run lanza `GraphRecursionError`. Cada step del bucle Pregel cuenta una vez, sea cual sea el número de nodos que corran en él.

Un bucle con `recursion_limit=5` en el config lanzó después de cinco steps:

```listing
title: un bucle que pasó su límite de recursión
source: capture/out/38-recursion-limit.txt
lang: text
---
raised langgraph.errors.GraphRecursionError: Recursion limit of 5 reached without hitting a stop condition. You can increase the limit by setting the `recursion_limit` config key.
For troubleshooting, visit: https://docs.langchain.com/oss/python/langgraph/errors/GRAPH_RECURSION_LIMIT
```

Tres números son el límite por defecto en lugares distintos, y se confunden fácil:

| Dónde | Defecto | Qué lo fija |
|---|---|---|
| un `StateGraph` compilado | 10007 | `DEFAULT_RECURSION_LIMIT` en `langgraph`, o la variable `LANGGRAPH_DEFAULT_RECURSION_LIMIT` |
| un grafo de `create_agent` | 9999 | el config que `create_agent` liga a su grafo |
| un config de runnable de `langchain-core` | 25 | `DEFAULT_RECURSION_LIMIT` en `langchain_core` |

La página de la graph API da 10,007 desde `langgraph` 1.1.4, y 10,000 entre 1.0.6 y 1.1.3 {{docs oss/python/langgraph/graph-api}}. Un consejo más viejo nombra 25 como el defecto del grafo. En el pin, 25 es el defecto de un config de runnable de `langchain_core`, y un grafo no lo usa {{code libs/core/langchain_core/runnables/config.py}}. Pasa `recursion_limit` al nivel superior del config, no bajo `configurable` {{docs oss/python/langgraph/graph-api}}. Este manual registra los números distintos como el conflicto D105, y [la sección 8.1](#s-agent-server-langgraph-dev-up-and-deploy) muestra el límite de Agent Server.

**Medimos** cada defecto de un bucle plano en el Mac, un run de cada caso, sin modelo. Un bucle plano se detuvo en 10007 steps. Con la variable fijada en 25, o con `recursion_limit=25`, se detuvo en 25.

El agente corrió con Qwen3 4B en el guest del servidor x86, con la instrucción de llamar una herramienta hasta que la herramienta respondiera finished, lo cual nunca hizo. Con `recursion_limit=25`, el agente hizo 13 llamadas a modelo (Qwen3 4B, guest del servidor x86, 3 de 3). Hizo 51 con `recursion_limit` 101. Sin límite, el script del lab lo detuvo en 1200 s, después de 121 llamadas a modelo. [La figura](#fig-6-8b) muestra cada run.

```figure
id: fig-6-8b
kind: chart
title: steps antes de GraphRecursionError
claim: Un grafo plano se detiene en 10007 steps, y cada step de un agente es una llamada a modelo o una llamada a herramienta, así que 25 steps permiten 13 llamadas a modelo.
caption: Lee un punto por cada caso, en escala log. Los runs del grafo son del Mac y los runs del agente de Qwen3 4B en el guest del servidor x86. La etiqueta nombra el caso y sus llamadas a modelo. De capture/lab/summary/recursion-mac.json y capture/lab/summary/recursion-x86.json.
```

Así que cada turno de un agente son dos steps, uno en `model` y uno en `tools`. Las llamadas a herramienta paralelas de un turno de modelo corren como tareas del mismo step `tools` {{code libs/langchain_v1/langchain/agents/factory.py}}. Un agente que necesita `n` rondas secuenciales de llamadas a herramienta y una respuesta necesita al menos `2n + 1` steps.

## RemainingSteps

**RemainingSteps:** un valor manejado que declaras como clave del estado. LangGraph lo llena con el número de steps que quedan antes del límite, y un nodo o una arista puede leerlo.

El bucle del kit enruta a `END` cuando `remaining_steps` es 2 o menos. Con `recursion_limit=5`, el run se detuvo solo con `n` en 3 y no lanzó nada. Úsalo para terminar un run largo con una respuesta parcial en lugar de una excepción.

```takeaways
- Nombra los tipos de excepción en retry_on, porque el defecto salta ValueError y RuntimeError.
- Agrega un error_handler que enrute a un nodo que reporte el fallo.
- Dale un timeout a un nodo async lento, y deja que la retry policy lo trate como un fallo.
- Fija recursion_limit al nivel superior del config en cada run.
- Permite al menos 2n más 1 steps para n rondas secuenciales de llamadas a herramienta.
- Lee RemainingSteps en un bucle para detenerte antes de que el límite lance.
```

Sources: capture/s_graph.py, capture/out/37-error-handler-timeout.txt, capture/out/38-recursion-limit.txt; capture/lab/summary/recursion-mac.json, capture/lab/T17-claims-mac/01-recursion-limit.jsonl, capture/lab/summary/recursion-x86.json, capture/lab/T17-claims-x86/01-claims.jsonl, capture/lab/T17-claims-x86/02-nolimit.jsonl; libs/langgraph/langgraph/types.py, libs/langgraph/langgraph/_internal/_retry.py, libs/langgraph/langgraph/_internal/_timeout.py, libs/langgraph/langgraph/_internal/_config.py, and libs/langgraph/langgraph/graph/state.py at langgraph 1.2.22; libs/core/langchain_core/runnables/config.py and libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/fault-tolerance, oss/python/langgraph/graph-api).