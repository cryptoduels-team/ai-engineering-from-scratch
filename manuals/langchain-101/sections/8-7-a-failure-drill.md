# Un failure drill

> Un script causa siete fallos con Qwen3 4B en Ollama local e imprime el síntoma, el estado, el fix y el tiempo de cada uno en unos 100 s.

Tu agente falla en producción con un síntoma que los logs no explican. Una llamada a modelo tomó seis segundos y nada lanzó. Un cliente tiene dos cobros. Salió un correo que nadie aprobó. Cada uno de estos fallos tiene una sección en este manual, y cada uno se arregla más fácil cuando ya lo viste.

Al terminar esta sección puedes correr siete fallos documentados en tu propia máquina. También puedes leer el síntoma de cada uno y aplicar su fix.

## Qué hace el drill

**Failure drill:** un script que causa cada fallo conocido a propósito, en una máquina que puedes perder, e imprime lo que verías.

Qwen3 4B en Ollama hace de modelo. Un relay delante de Ollama cae cada conexión para el caso de retry. Ninguna petición sale de la máquina. Dos casos arrancan procesos hijos, uno para matar y otro para observar en la salida.

```bash
cd capture/demos/failure-drill
./run.sh
```

Para cada caso, el drill imprime cinco líneas: el síntoma, el estado, el fix, el resultado después del fix y el tiempo. Los siete casos vienen de estas secciones:

| Caso | Fallo | Sección |
|---|---|---|
| 1 | las capas de retry se apilan en una llamada a modelo | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| 2 | un crash entre un efecto secundario y su checkpoint | [5.3](#s-durability-modes-and-a-crash-between-two-steps) |
| 3 | una aprobación saltada por un middleware que salta a tools | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| 4 | una ejecución que termina sin respuesta estructurada | [4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) |
| 5 | un endpoint de tracing que está caído | [7.6](#s-langsmith-tracing) |
| 6 | dos herramientas con el mismo nombre | [3.4](#s-tools-toolruntime-and-tool-errors) |
| 7 | un modelo que llama una herramienta por siempre | [6.8](#s-error-handlers-node-timeouts-and-the-recursion-limit) |

Cada caso es una función corta. Este es el middleware del caso 3. Devuelve `jump_to="tools"` después de cualquier mensaje de modelo con una llamada a herramienta:

```listing
title: el middleware que salta por encima de la revisión
source: capture/demos/failure-drill/drill.py
lang: python
---
class JumpToTools(AgentMiddleware):
    @hook_config(can_jump_to=["tools"])
    def after_model(self, state, runtime):
        if getattr(state["messages"][-1], "tool_calls", None):
            return {"jump_to": "tools"}
        return None
```

El caso 2 corre esta herramienta en un proceso hijo sobre `SqliteSaver`. En el primer proceso escribe el cobro, sincroniza el archivo y mata su propio proceso. Un segundo proceso reanuda el thread con `invoke(None)`. Con `keyed` encendido, la herramienta comprueba su `tool_call_id` primero:

```listing
title: la herramienta de cobro del caso 2
source: capture/demos/failure-drill/drill.py
lang: python
---
    def charge_card(amount: int, runtime: ToolRuntime) -> str:
        """Charge the card of the customer."""
        key = runtime.tool_call_id
        lines = Path(sink).read_text().splitlines() if Path(sink).exists() else []
        if keyed and any(line.startswith(f"{key}\t") for line in lines):
            return f"already charged under key {key}"
        with open(sink, "a") as handle:
            handle.write(f"{key}\t{amount}\t{phase}\n")
            handle.flush()
            os.fsync(handle.fileno())
        if phase == "start":
            os.kill(os.getpid(), signal.SIGKILL)
        return f"charged {amount}"
```

## La ejecución registrada

**Medimos** tres ejecuciones en el guest del servidor x86, n=3 para cada caso. Cada ejecución tomó 101 a 103 s. La mayor parte se fue en llamadas a modelo en CPU. El caso de tracing tomó el más largo, unos 27 s, porque esperó por la salida.

El drill imprime los números de sección del layout anterior de este manual. Lee las secciones 3.5, 4.3, 5.5, 3.2, 6.4, 2.4 y 5.8 en su output como las secciones 4.7, 5.3, 6.5, 4.2, 7.6, 3.4 y 6.8.

Los dos primeros casos son silenciosos. Nada lanzó, y el daño está en un conteo:

```listing
title: capas de retry y un crash después de un efecto secundario
source: capture/lab/failure-drill-x86/drill-run1.log
lang: text
note: El primero de tres runs.
---
== 1 retry layers stack on one model call (section 3.5)
  symptom   one model call sent 9 requests to a relay in front of Ollama that drops every connection, in 6.8 s
  state     the run ended without an exception, last AIMessage: Model call failed after 3 attempts with OpenAIConnectionError: Connection error.
  fix       ChatOpenAI(max_retries=0), so ModelRetryMiddleware is the only retry layer
  after     3 requests in 2.3 s
  time      9.59 s

== 2 a crash between a side effect and its checkpoint (section 4.3)
  symptom   the first process exited with -9 inside charge_card, the resume ran charge_card again: 4 charges
  state     after the resume: next [], 5 messages, charges ['start', 'start', 'resume', 'resume'], last 'Charged'
  fix       check runtime.tool_call_id against the charges before the charge, with durability sync
  after     exit -9, then the resume: 2 charge, next [], last 'Charged'
  time      14.32 s
```

En el caso 1, `ChatOpenAI` hizo 3 intentos por cada uno de los 3 intentos de `ModelRetryMiddleware`. El error acabó como texto en un `AIMessage`. Quien solo lee el último mensaje puede confundirlo con una respuesta.

En el caso 2, el código de salida `-9` corresponde a SIGKILL. El modelo pidió dos cobros en la misma respuesta. La clave no evita la segunda llamada. Comprueba el pedido antes de cobrar.

Sin la key, las tres ejecuciones dejaron 4, 4 y 3 cobros. Con la key, cada ejecución dejó 2: uno por cada call id. El mensaje AI guardado conserva sus call ids, así que la key hizo match con cada llamada en la reanudación.

Los siguientes dos casos cambian lo que hace una ejecución sin un error:

```listing
title: una aprobación saltada y una respuesta estructurada que falta
source: capture/lab/failure-drill-x86/drill-run1.log
lang: text
note: El primero de tres runs. Los últimos mensajes de los tres runs con None están cortados en la marca.
---
== 3 an approval skipped by a middleware that jumps to tools (section 5.5)
  symptom   send_email ran 1 time before any decision, with 0 interrupts, to ['all-staff@example.org']
  state     batched mode, middleware=[HumanInTheLoopMiddleware, JumpToTools], next []
  fix       interrupt_mode="per_call", which pauses inside the tool call
  after     send_email ran 0 times, 1 interrupt waits, next ['tools']
  time      7.06 s

== 4 a run that ends with no structured response (section 3.2)
  symptom   3 of 5 prompts ended with no exception and structured_response None: ['Hello! How are you today?', 'Tell me a one-line joke.', 'What is the total of an empty order?']
  state     bound tools ['add', 'Answer']; last messages of the None runs: …
  fix       check structured_response for None after each run, and treat None as a failure
  after     the check raised on 3 of 5 runs
  time      15.56 s
```

En el caso 4, los dos prompts aritméticos dieron una respuesta estructurada. Los otros tres terminaron con texto plano y sin excepción, en 3 de 3 ejecuciones. Para el orden vacío, el modelo escribió `Answer(total=0)` como texto en lugar de una llamada a la herramienta `Answer`.

Los últimos tres casos son una salida lenta, una herramienta perdida y un bucle sin fin:

```listing
title: un endpoint de tracing caído, un nombre de herramienta duplicado y el límite de recursión
source: capture/lab/failure-drill-x86/drill-run1.log
lang: text
note: El primero de tres runs. El resto del mensaje GraphRecursionError está cortado en la marca.
---
== 5 a tracing endpoint that is down (section 6.4)
  symptom   the agent run took 4436.9 ms, and the process exited 16.9 s after it (22.0 s in all)
  state     LANGSMITH_TRACING=true, nothing listens on the endpoint port, 3 lines of upload errors on stderr
  fix       probe GET /info with a 1 s timeout at start, and run inside tracing_context(enabled=False) when it fails
  after     tracing False, exit 0.3 s after the run (5.0 s in all), 0 lines of upload errors
  time      26.97 s

== 6 two tools with the same name (section 2.4)
  symptom   create_agent raised nothing, the model saw 1 tool named ['lookup']
  state     the call to lookup ran: ['from the refunds table']; final answer "I'm sorry, but I couldn't find any information about order 7 in the refunds tabl"
  fix       check that tool names are unique before create_agent
  after     the check found duplicate names ['lookup']
  time      5.92 s

== 7 a model that calls a tool forever (section 5.8)
  symptom   GraphRecursionError: Recursion limit of 10 reached without hitting a stop condition. …
  state     the model was called 5 times before the limit
  fix       ModelCallLimitMiddleware(run_limit=3, exit_behavior="end"), first with the same recursion_limit of 10
  after     recursion_limit 10: 3 model calls, GraphRecursionError: Recursion limit of 10 reached without hi …
  after     recursion_limit 25: 3 model calls, no exception, last message 'Model call limits exceeded: run limit (3/3)'
  time      23.61 s
```

El caso 6 es un fallo que las secciones anteriores no muestran. El nodo de herramienta de `create_agent` conserva sus herramientas en un dict claveado por nombre, así que el segundo `lookup` reemplazó al primero {{code libs/prebuilt/langgraph/prebuilt/tool_node.py}}. El modelo vio una herramienta, el agente no lanzó nada, y cada llamada fue a la función de refunds. Así que la respuesta dijo que no encontró nada sobre el orden 7 en la tabla de refunds. Dos instancias de un middleware lanzan un `AssertionError`, como muestra [la sección 4.5](#s-middleware-hooks-and-their-order). Dos herramientas con un nombre no lanzan nada.

El caso 7 muestra un fix que necesita un segundo cambio. `ModelCallLimitMiddleware` agrega su propio nodo a cada bucle del agente, así que tres llamadas a modelo necesitaron más de 10 steps. Con `recursion_limit` 10 la ejecución aún lanzó. Con 25 terminó solo después de la tercera llamada. [La figura](#fig-8-7) pone cada síntoma al lado de su resultado después del fix.

```figure
id: fig-8-7
kind: comparison
title: siete fallos del drill, antes y después de cada fix
claim: Seis de los siete fallos no lanzaron nada, y cada fix en la columna derecha viene de la sección que documenta el fallo.
caption: Lee cada fila desde el síntoma a la izquierda hasta el resultado después del fix a la derecha. Las celdas rosa son el fallo, las celdas teal el resultado con el fix. De capture/lab/summary/failure-drill-x86.json.
```

## Lo que el drill agrega a las secciones anteriores

Tres casos repiten un resultado medido de una parte anterior a una escala más pequeña. Compara los conteos, no los segundos, porque las ejecuciones difieren en tamaño y máquina.

| Caso | Resultado anterior | El drill |
|---|---|---|
| capas de retry | 9 peticiones de modelo por una conexión caída en cada llamada, 3 ejecuciones, sección 3.2 | 9 peticiones, 3 ejecuciones |
| crash después de un efecto secundario | el efecto corrió dos veces en 80 de 150 trials de grafo, sección 5.3 | 3 o 4 cobros sin la key, 2 con ella, 3 trials |
| endpoint de tracing caído | la salida esperó 9.9 s después de 50 ejecuciones, sección 7.6 | la salida esperó 16.9 a 17.3 s después de 1 ejecución |

Los números de tracing vienen de procesos de tamaños distintos, 350 ejecuciones con trazas contra 7, así que no compares sus segundos. Ambos muestran el mismo síntoma: un proceso con tracing encendido espera en la salida por un endpoint que no responde. El probe en el caso 5 es nuestro propio fix. La sección 7.6 da otros dos: llama `wait_for_all_tracers()` en un punto que elijas, y pon un timeout en el job.

## Límites del drill

- El mensaje AI guardado conserva sus call ids, así que la key hace match en la reanudación. Un modelo real aún puede pedir el mismo cobro dos veces en una respuesta.
- El caso de retry usa `ChatOpenAI` a través de un relay que cae conexiones. Otros paquetes de proveedor tienen sus propios reintentos de cliente. `ChatOllama` hace 1 intento.
- El drill cubre los fallos que solo necesitan Ollama. Los fallos de MCP, Postgres y Agent Server de las partes 7 y 8 necesitan sus servicios. [La parte 9](#p-9) corre los fallos de Postgres en un servicio: un crash después de un reembolso, un SIGTERM y una herramienta colgada.
- Tres ejecuciones muestran que los casos se repiten, no qué tan seguido fallan en otros modelos.

```takeaways
- Corre el drill después de cada upgrade del stack, y compara su log con el registrado.
- Cuenta peticiones, cobros y runs de herramienta, porque seis de los siete fallos no lanzan nada.
- Comprueba los nombres de herramienta por duplicados antes de create_agent.
- Sube recursion_limit cuando agregues un límite de llamadas, porque el middleware agrega steps.
- Probea el endpoint de tracing al inicio, y apaga el tracing cuando no responda.
```

Sources: capture/demos/failure-drill/drill.py, capture/demos/failure-drill/real.py, capture/demos/failure-drill/run.sh, capture/demos/failure-drill/README.md; capture/lab/failure-drill-x86/drill-run1.log, capture/lab/failure-drill-x86/drill-run1.jsonl, capture/lab/failure-drill-x86/drill-run2.jsonl, capture/lab/failure-drill-x86/drill-run3.jsonl, capture/lab/summary/failure-drill-x86.json, capture/lab/summary/retries-x86.json, capture/lab/summary/crash-resume-mac.json, capture/lab/summary/tracing-mac-real.json; libs/prebuilt/langgraph/prebuilt/tool_node.py at langgraph 1.2.22; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0.