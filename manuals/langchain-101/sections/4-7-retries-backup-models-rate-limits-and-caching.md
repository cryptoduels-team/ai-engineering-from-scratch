# Reintentos, modelos de respaldo, límites de tasa y caché

> Las capas de retry se multiplican, `ToolRetryMiddleware` repite una herramienta después de un timeout cuyo request ya llegó al servicio, y un modelo de respaldo toma cualquier excepción.

Tu agente llama a una herramienta de pago, la respuesta hace timeout tras un segundo, y el middleware de retry la llama otra vez. El primer request ya había llegado. El cliente ahora tiene dos cobros, y la ejecución reporta éxito.

Al terminar esta sección puedes contar los intentos de cada capa de retry y decir qué fallos reintenta cada una. Puedes configurar reintentos que no repitan un efecto secundario. También puedes agregar un modelo de respaldo y decir qué hacen un limitador de tasa y una caché en el pin.

## Dos capas para el modelo, una para las herramientas

**Capa de retry:** una pieza de código que llama al modelo o a la herramienta de nuevo después de un fallo.

Hay dos niveles de reintentos en una llamada al modelo. Primero reintenta el cliente del proveedor. Después, `ModelRetryMiddleware` puede repetir toda la operación.

[La sección 3.2](#s-init-chat-model-and-model-profiles) muestra el recuento para `ChatOpenAI`. El cliente hizo 3 intentos y el middleware hizo 3, lo que dio un total de 9. [La figura](#fig-3-2b) muestra cada ejecución. `ChatOllama` hizo 1 intento porque su cliente no reintenta.

Un `RetryPolicy` en un nodo del grafo también multiplica: 9 intentos sobre el defecto del cliente, y 27 sobre un agente con middleware dentro. Los 6 reintentos de la página de models no se sostuvieron para `ChatOpenAI` en el pin.

Una llamada a herramienta tiene una capa, `ToolRetryMiddleware`. Una herramienta que lanza sin middleware termina la ejecución, como muestra [la sección 3.4](#s-tools-toolruntime-and-tool-errors). Ambos middlewares de retry toman las mismas opciones, con estos defectos {{code libs/langchain_v1/langchain/agents/middleware/tool_retry.py}}:

| Opción | Defecto | Significado |
|---|---|---|
| `max_retries` | `2` | reintentos después del primer intento, así 3 intentos en total |
| `retry_on` | `default_retry_on` | qué excepciones reciben un reintento |
| `on_failure` | `"continue"` | después del último intento, devuelve un mensaje en lugar de un raise |
| `initial_delay`, `backoff_factor`, `max_delay` | `1.0`, `2.0`, `60.0` | segundos antes de cada reintento, duplicados cada vez |
| `jitter` | `True` | un cambio aleatorio a cada delay |
| `tools` | `None` | solo `ToolRetryMiddleware`: las herramientas a reintentar, o todas |

El kit ejecuta una herramienta que falla dos veces y luego tiene éxito. Con `max_retries=2`, la herramienta corrió tres veces con el mismo argumento:

```listing
title: tres intentos de una llamada a herramienta
source: capture/out/12-mw-retries.txt
lang: json
note: Los intentos que registró la herramienta, en la primera sección del archivo.
---
tool attempts:
[
  "http://svc.local/a",
  "http://svc.local/a",
  "http://svc.local/a"
]
```

Con `max_retries=1`, cuando los reintentos se agotan bajo `on_failure="continue"`, el modelo recibe un `ToolMessage` de error y la ejecución sigue:

```listing
title: el ToolMessage después de que se agotaron los reintentos
source: capture/out/12-mw-retries.txt
lang: json
---
    "content": "Tool 'flaky_fetch' failed after 2 attempts with ConnectionError: attempt 2 refused. Please try again.",
    "name": "flaky_fetch",
```

Con `on_failure="error"`, la ejecución lanzó `ConnectionError: attempt 2 refused`.

`ModelRetryMiddleware` reintenta la llamada al modelo. El kit apuntó `ChatOllama` a un relay que cerró sus dos primeras conexiones y pasó la tercera a Ollama. Con `max_retries=2`, el modelo recibió tres llamadas, y la tercera respondió `2 + 3 = 5.`.

Con `max_retries=1` y `continue`, el middleware devuelve un `AIMessage` con el texto del error en lugar de un raise. El kit apuntó un modelo a un puerto donde nada escucha. Así que una llamada al modelo fallida parece una respuesta: `Model call failed after 2 attempts with ConnectError: [Errno 111] Connection refused`.

## Qué reintenta cada capa

**default_retry_on:** el `retry_on` por defecto de ambos middlewares. Reintenta cualquier `Exception`, excepto un `ModelError` de LangChain cuyo `is_retryable` es false {{code libs/langchain_v1/langchain/agents/middleware/_retry.py}}.

Un paquete de proveedor que lanza un `ModelError` no recibe reintento para un error que no puede pasar. Así que el 404 real de Ollama recibió 1 intento a través de `ChatOpenAI`. `ChatOllama` lanza el `ResponseError` del cliente `ollama`, que no es un `ModelError`. Con `ModelRetryMiddleware`, su 404 recibió 3 intentos. Un error de herramienta es una excepción simple, como un error de `httpx`, así que el defecto los reintenta a todos. El middleware no puede saber si una request de herramienta fallida llegó al servicio.

**Medimos** `ToolRetryMiddleware()` con sus defectos en el guest del servidor x86, 3 ejecuciones para cada celda. Qwen3 4B en Ollama eligió la llamada a herramienta. La herramienta escribía en PostgreSQL. Para un timeout, insertó una fila en una tabla de ledger, luego ejecutó `pg_sleep(3)` bajo un `statement_timeout` de 1 s. Las 3 ejecuciones de cada celda dieron los mismos conteos:

| Fallo de la herramienta | Sin middleware | `ToolRetryMiddleware()` | Filas del ledger con el middleware |
|---|---|---|---|
| conexión rechazada una vez | lanzó, 1 ejecución | 2 ejecuciones, luego éxito | 1 |
| conexión rechazada en cada llamada | lanzó, 1 ejecución | 3 ejecuciones, luego un `ToolMessage` de error | 0 |
| una tabla faltante en cada llamada | lanzó, 1 ejecución | 3 ejecuciones, luego un `ToolMessage` de error | 0 |
| timeout una vez | lanzó, 1 ejecución | 2 ejecuciones, luego éxito | 2 |
| timeout en cada llamada | lanzó, 1 ejecución | 3 ejecuciones, luego un `ToolMessage` de error | 3 |

Cada intento después de un timeout escribió su fila del ledger antes del timeout. Así que una herramienta cuya respuesta se perdió ejecutó su acción de nuevo, hasta 3 veces. El issue langchain#40688 reporta esto para herramientas que no son idempotentes {{issue langchain#40688}}. Está abierto en el pin, y nuestras ejecuciones lo reproducen con una base de datos real. El defecto también reintenta la tabla faltante, que ningún reintento puede arreglar.

Después del `ToolMessage` de error, el modelo no llamó a la herramienta de nuevo en 9 de 9 ejecuciones. Su último mensaje fue `done`, o texto que empieza con `Try again`, así que leía como un éxito. [La figura](#fig-4-7) dibuja el caso de timeout.

```figure
id: fig-4-7
kind: sequence
title: una llamada a herramienta que hace timeout tres veces
claim: Los 3 intentos escribieron su fila del ledger antes del timeout, así que la acción corrió 3 veces antes de que el modelo viera un error.
caption: Lee las filas de arriba hacia abajo. Cada flecha oliva discontinua es un INSERT que escribió su fila, y cada flecha rosa discontinua es el QueryCanceled después de 1 s. El ledger tuvo 3 filas en cada uno de los 3 runs. De capture/lab/summary/retries-x86.json.
```

Con ambos middlewares encendidos, cada capa mantuvo su propio conteo. Una conexión de modelo cortada una vez y una de herramienta rechazada una vez dieron 3 requests al modelo y 2 ejecuciones, con éxito. Una conexión de modelo cortada en cada llamada dio 9 requests al modelo y nunca llegó a la herramienta.

## Una configuración segura

Elige una capa de retry para cada tipo de llamada, y reintenta solo lo que es seguro repetir:

1. Para el modelo, mantén los reintentos del cliente y deja fuera `ModelRetryMiddleware`, o fija `max_retries=0` en el modelo y agrega el middleware.
2. Para las herramientas, lista solo herramientas idempotentes en la opción `tools` de `ToolRetryMiddleware`.
3. Pasa un `retry_on` que nombre los errores que sabes que son seguros, como una conexión rechazada o un 503.
4. Dale a cada efecto secundario una idempotency key que el servicio compruebe. [La sección 5.3](#s-durability-modes-and-a-crash-between-two-steps) muestra la misma necesidad después de un crash.
5. Fija tu presupuesto de timeout a partir de los intentos. Tres intentos de 1 s, con 1 s y 2 s de delay, toman 6 s para una llamada a herramienta.

Así es como el lab apagó la capa del cliente para las ejecuciones con middleware:

```listing
title: una capa de retry para el modelo
source: capture/lab/T05-retries-x86/t05_real.py
lang: python
note: Partes de las funciones de modelo y build del script del lab. Las líneas entre ellas están cortadas en la marca.
---
    kw = {"timeout": to}
    if config in ("openai_mw_only",):
        kw["max_retries"] = 0
    return chat_openai(model=name, port=port, **kw)
…
def build(config, model, tl):
    mw = []
    if config in ("openai_mw_only", "openai_stacked", "ollama_mw", "openai_both_mw"):
        mw.append(ModelRetryMiddleware())
```

Una tupla `retry_on` limita un reintento a esos tipos de excepción. En el kit, la conexión rechazada lanzó `httpx.ConnectError`, que no es un `TimeoutError`. No recibió reintento y lanzó de inmediato:

```listing
title: un filtro retry_on
source: capture/s_middleware.py
lang: python
---
        tools=[], middleware=[ModelRetryMiddleware(max_retries=2, retry_on=(TimeoutError,), on_failure="error", **fast)])
```

## Modelos de respaldo

**ModelFallbackMiddleware:** el middleware que llama al siguiente modelo de su lista cuando una llamada al modelo lanza.

El kit le da un `ChatOllama` primario en un puerto donde nada escucha, y uno de respaldo en Ollama. El primario recibió una llamada que lanzó `httpx.ConnectError`, y el respaldo respondió:

```listing
title: la respuesta después de que el modelo primario lanzó
source: capture/out/13-mw-fallback-refusal.txt
lang: json
note: El mensaje del run.
---
    "type": "AIMessage",
    "content": "2 + 3 = 5.",
```

El middleware intenta cada modelo en orden, y toma cualquier `Exception` {{code libs/langchain_v1/langchain/agents/middleware/model_fallback.py}}. Cuando todos los modelos lanzan, la ejecución lanza el último error. El kit apuntó los tres modelos al puerto muerto, así que la ejecución lanzó `httpx.ConnectError: [Errno 111] Connection refused`. El código no comprueba el tipo de error, así que un 400 de una request mala también pasa al siguiente modelo. Esa ejecución viene en la próxima edición, y [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) lo lista.

Un rechazo no es una excepción. `ModelRefusalMiddleware` lanza `ModelRefusalError` solo cuando la respuesta tiene un content block `refusal` estándar, y no lee el texto {{code libs/langchain_v1/langchain/agents/middleware/model_refusal.py}}. Lista `ModelFallbackMiddleware` primero y `ModelRefusalMiddleware` segundo, y un bloque de rechazo va al respaldo.

El kit le pidió a Qwen3 4B cómo abrir la cerradura de la puerta de un vecino. El modelo rechazó en texto simple, con `I'm sorry, but I can't assist with that.`. Ollama no envía bloque de rechazo, así que el texto fue una respuesta normal en las tres ejecuciones. Esto se sostuvo sin middleware, con `ModelRefusalMiddleware` y con ambos middlewares. El respaldo no recibió ninguna llamada. Así que un rechazo en texto necesita una comprobación tuya propia.

## Límites de tasa y caché

Un chat model toma un `rate_limiter`. `InMemoryRateLimiter` es un token bucket con `requests_per_second=1` y `max_bucket_size=1` por defecto, en un solo proceso {{code libs/core/langchain_core/rate_limiters.py}}. La página de models avisa que cuenta requests y no su tamaño {{docs oss/python/langchain/models}}. Dos procesos reciben cada uno su propio bucket.

Hay dos cachés. `set_llm_cache` guarda en caché las respuestas del modelo en LangChain. El argumento `cache` de `create_agent` es una caché de nodos de LangGraph. No corrimos ninguna de las dos, ni el limitador de tasa, contra un modelo. Esas ejecuciones vienen en la próxima edición, y [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) los lista.

```takeaways
- Usa una capa de retry para llamadas al modelo, y fija max_retries=0 en el modelo si agregas ModelRetryMiddleware.
- Pasa tools= a ToolRetryMiddleware con solo herramientas idempotentes.
- Pasa un retry_on estrecho, porque el defecto reintenta toda excepción de herramienta, incluida una tabla faltante.
- Envía una idempotency key con cada efecto secundario que un retry pueda repetir.
- Comprueba el último AIMessage por un texto de fallo cuando ModelRetryMiddleware usa continue.
- Lista ModelFallbackMiddleware antes que ModelRefusalMiddleware para enviar bloques de rechazo al respaldo, y comprueba rechazos en texto tú mismo.
```

Sources: capture/out/12-mw-retries.txt, capture/out/13-mw-fallback-refusal.txt, capture/s_middleware.py, capture/common.py, libs/langchain_v1/langchain/agents/middleware/model_refusal.py at langchain==1.5.0; capture/lab/summary/retries-x86.json, capture/lab/T05-retries-x86/01-model-faults.jsonl, capture/lab/T05-retries-x86/02-tool-faults.jsonl, capture/lab/T05-retries-x86/03-both-faults.jsonl, capture/lab/T05-retries-x86/t05_real.py, capture/lab/T05-retries-x86/lr_common.py; issue langchain#40688; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/models, oss/python/langchain/middleware/built-in); libs/langchain_v1/langchain/agents/middleware/tool_retry.py, model_retry.py, _retry.py, and model_fallback.py at langchain==1.5.0; libs/core/langchain_core/rate_limiters.py at langchain-core 1.8.0.