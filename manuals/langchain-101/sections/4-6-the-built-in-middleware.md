# El middleware integrado

> `langchain` 1.5.0 tiene 19 clases de middleware, cada una construida sobre uno o dos de los seis hooks, y la documentación lista tres más que vienen de Deep Agents.

Necesitas un límite en las llamadas al modelo, un reintento para una herramienta inestable y un paso de revisión antes de que salga un email. Cada uno de estos es una clase en `langchain.agents.middleware`, y los defectos de algunos hacen menos de lo que dicen sus nombres.

Al terminar esta sección puedes elegir el middleware integrado para una necesidad, decir qué hook usa y nombrar el defecto que importa. También puedes encontrar la sección de este manual que lo prueba.

## Las 19 clases en el pin

**Middleware integrado:** una clase de middleware que el paquete `langchain` exporta desde `langchain.agents.middleware`.

El paquete exporta 50 nombres desde ese módulo. Diecinueve de ellos son clases de middleware {{code libs/langchain_v1/langchain/agents/middleware/__init__.py}}. Esta tabla lista cada una con sus hooks y el defecto que debes conocer:

| Clase | Hooks | Qué hace, y el defecto que importa | Sección |
|---|---|---|---|
| `SummarizationMiddleware` | `before_model` | Reemplaza mensajes viejos con un resumen de un segundo modelo. Con el defecto `trigger=None` nunca corre. | [5.5](#s-context-engineering-and-summarization) |
| `ContextEditingMiddleware` | `wrap_model_call` | Limpia resultados de herramienta viejos del request con `ClearToolUsesEdit`. El estado los conserva. | esta sección |
| `HumanInTheLoopMiddleware` | `after_model`, `wrap_tool_call` | Pausa para una decisión humana sobre herramientas nombradas. El modo por defecto es `batched`. | [6.5](#s-human-in-the-loop-batched-and-per-call) |
| `ModelCallLimitMiddleware` | `before_model`, `after_model` | Se detiene después de un número de llamadas al modelo por run o por thread. El defecto `exit_behavior` es `end`. | esta sección |
| `ToolCallLimitMiddleware` | `after_model` | Limita llamadas a herramienta, para una herramienta o todas. El defecto `exit_behavior` es `continue`. | esta sección |
| `ToolRetryMiddleware` | `wrap_tool_call` | Ejecuta una herramienta fallida de nuevo, 3 intentos en total por defecto, ante cualquier excepción. | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| `ModelRetryMiddleware` | `wrap_model_call` | Llama al modelo de nuevo después de un error, 3 intentos en total por defecto. | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| `ModelFallbackMiddleware` | `wrap_model_call` | Llama al siguiente modelo de una lista cuando un modelo lanza. | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| `ModelRefusalMiddleware` | `wrap_model_call` | Lanza `ModelRefusalError` cuando la respuesta es un bloque de rechazo. | [4.7](#s-retries-backup-models-rate-limits-and-caching) |
| `ToolErrorMiddleware` | `wrap_tool_call` | Convierte una excepción dentro de una herramienta en un `ToolMessage` de error. Necesita `on_error`. | [3.4](#s-tools-toolruntime-and-tool-errors) |
| `PIIMiddleware` | `before_model`, `after_model` | Encuentra un tipo de dato personal y lo redacta, enmascara, hashea o bloquea. Solo entrada por defecto. | [4.8](#s-guardrails-pii-and-the-decision-middleware-beta) |
| `ModelRouterMiddleware` | `before_agent`, `wrap_model_call` | Le pregunta a un modelo de decisión qué modelo usar para el run. Beta, nueva en 1.5.0 según las release notes. | [4.8](#s-guardrails-pii-and-the-decision-middleware-beta) |
| `AutoModeMiddleware` | `wrap_tool_call` | Le pregunta a un modelo de decisión si una llamada a herramienta es riesgosa, y la bloquea. Beta, nueva en 1.5.0 según las release notes. | [4.8](#s-guardrails-pii-and-the-decision-middleware-beta) |
| `TodoListMiddleware` | `wrap_model_call`, `after_model` | Agrega una herramienta `write_todos` y un prompt, y mantiene la lista en `state["todos"]`. | esta sección |
| `LLMToolSelectorMiddleware` | `wrap_model_call` | Le pregunta a un modelo, por defecto el modelo del agente mismo, qué herramientas vincular antes de cada llamada al modelo. | esta sección, [4.4](#s-many-tools-and-the-tool-selector) |
| `LLMToolEmulator` | `wrap_tool_call` | Deja que un modelo invente el resultado de una herramienta, para pruebas. La herramienta nunca corre. | esta sección |
| `ProviderToolSearchMiddleware` | `wrap_model_call` | Difiere herramientas a la búsqueda de herramientas del lado del servidor de Anthropic u OpenAI. | esta sección |
| `ShellToolMiddleware` | `before_agent`, `after_agent` | Agrega una herramienta `shell` con una sesión de shell por run. Corre en el host por defecto. | esta sección |
| `FilesystemFileSearchMiddleware` | ninguno, solo herramientas | Agrega `glob_search` y `grep_search` sobre una carpeta raíz. | esta sección |

[La figura](#fig-4-6) agrupa las clases por el hook que usan. El hook te dice dónde actúa una clase: sobre el request, sobre el resultado o sobre el estado entre pasos.

```figure
id: fig-4-6
kind: tree
title: las 19 clases de middleware integrado por hook
claim: Diez clases integradas solo envuelven la llamada al modelo o la llamada a herramienta, ocho agregan nodos del grafo propios, y una solo agrega herramientas.
caption: Lee desde la raíz hacia abajo. Cada rama es un tipo de hook, y cada hoja es una clase. Bajo los hooks de nodo, la línea debajo de cada clase nombra todos sus hooks. De libs/langchain_v1/langchain/agents/middleware en langchain==1.5.0 y capture/out/09-middleware-order.txt.
```

## La documentación lista 22

La página de middleware prebuilt lista 22 middlewares independientes del proveedor {{docs oss/python/langchain/middleware/built-in}}. Diecinueve de ellos son las clases de arriba. Las otras tres son `FilesystemMiddleware`, `SubAgentMiddleware` y `RubricMiddleware`, que importas desde `deepagents`. La página muestra el import, pero la tabla no marca qué paquete necesita cada una. Este manual cuenta las 19 que están en `langchain`, y registra la diferencia como conflicto D130. La sección 7.4 cubre el middleware de Deep Agents, y la sección de abajo mide `RubricMiddleware`.

## Límites de llamadas

`ModelCallLimitMiddleware` cuenta llamadas al modelo por run con `run_limit`, y por thread con `thread_limit`. Con el defecto `exit_behavior="end"`, el run termina con un mensaje AI en lugar de la siguiente llamada al modelo:

```listing
title: ModelCallLimitMiddleware(run_limit=1) después de una llamada al modelo
source: capture/out/11-mw-call-limits.txt
lang: json
note: El último mensaje del run. La llamada a herramienta y el resultado de herramienta antes están cortados.
---
    "type": "AIMessage",
    "content": "Model call limits exceeded: run limit (1/1)",
```

Con `exit_behavior="error"`, el run lanza `ModelCallLimitExceededError` con el mismo texto. El conteo por thread se guarda en el checkpoint, así que `thread_limit` necesita un checkpointer. En el tercer turno de un thread con `thread_limit=2`, la respuesta fue `Model call limits exceeded: thread limit (2/2)`.

`ToolCallLimitMiddleware` cuenta llamadas a herramienta. Con el defecto `exit_behavior="continue"`, una llamada por encima del límite recibe un `ToolMessage` de error, y las otras llamadas corren:

```listing
title: ToolCallLimitMiddleware(tool_name='add', run_limit=1) con dos llamadas en un mensaje
source: capture/out/11-mw-call-limits.txt
lang: json
note: Los dos ToolMessages. Los ids están cortados.
---
    "type": "ToolMessage",
    "content": "Tool call limit exceeded. Do not call 'add' again.",
    "name": "add",
…
    "tool_call_id": "<uuid-10>",
    "status": "error"
  },
  {
    "type": "ToolMessage",
    "content": "2",
    "name": "add",
…
    "tool_call_id": "<uuid-9>",
    "status": "success"
```

El modelo pidió `add(1, 1)` como `<uuid-9>` y `add(2, 2)` como `<uuid-10>` en una respuesta. La segunda llamada fue bloqueada, y el mensaje de error viene primero en el estado. El modelo aun así respondió que 2 + 2 es 4, a partir de su propia aritmética.

Con `exit_behavior="end"`, el run se detiene después de ese batch con `Tool call limit reached: run limit exceeded (2/1 calls).`. Con `error`, lanza `ToolCallLimitExceededError`. El modelo aún puede pedir de nuevo después de `continue`, o responder sin la herramienta, así que agrega también un límite de llamadas al modelo cuando el costo importe.

## Planificación y contexto

`TodoListMiddleware` agrega la herramienta `write_todos` y una sección del system prompt sobre ella. Cada llamada reemplaza la lista en `state["todos"]`. El kit le pidió a Qwen3 4B que planeara, agregara y marcara el plan como hecho. Llamó a `write_todos`, `add` y `write_todos` de nuevo, y su propio plan tenía dos ítems. Después del run, el estado contenía la lista final:

```listing
title: state["todos"] después del run
source: capture/out/17-mw-todo-context-editing.txt
lang: text
note: La clave todos del estado de salida.
---
todos:
[
  {
    "content": "Understand the task: calculate 2 + 3",
    "status": "completed"
  },
  {
    "content": "Perform the addition: 2 + 3",
    "status": "completed"
  }
]
```

`ContextEditingMiddleware` con `ClearToolUsesEdit` reemplaza resultados de herramienta viejos en el request con `[cleared]`. El kit envió tres resultados de herramienta con `trigger=10` y `keep=1`. El modelo recibió el resultado más nuevo y dos placeholders:

```listing
title: lo que recibió el modelo después de ClearToolUsesEdit(trigger=10, keep=1)
source: capture/out/17-mw-todo-context-editing.txt
lang: json
---
[
  "Add three pairs: 1 + 1, 2 + 2, and 3 + 3.",
  "",
  "[cleared]",
  "",
  "[cleared]",
  "",
  "result 6 result 6 result 6 result 6 result 6 "
]
```

El modelo aun respondió 2, 4 y 6, porque la pregunta nombra los pares. La edición es un hook `wrap_model_call`, así que cambia solo el request. El estado conserva cada resultado de herramienta, y el checkpoint crece como antes. [La sección 5.5](#s-context-engineering-and-summarization) la compara con la resumición.

## Selección de herramientas, emulación y búsqueda de herramientas

`LLMToolSelectorMiddleware` le pregunta a un modelo qué herramientas vincular. Sin el argumento `model`, le pregunta al modelo del agente mismo {{code libs/langchain_v1/langchain/agents/middleware/tool_selection.py:278}}. [La sección 4.4](#s-many-tools-and-the-tool-selector) mide lo que le hace a la precisión y al costo. Con `max_tools=1`, el modelo del agente vio una de tres herramientas. El selector corrió una vez por cada llamada al modelo del agente, así que un run de dos llamadas al modelo hizo cuatro llamadas al modelo en total:

```listing
title: el modelo del agente con LLMToolSelectorMiddleware(max_tools=1)
source: capture/out/18-mw-selection-emulation.txt
lang: json
note: La primera llamada al modelo del agente. El agente tenía add, get_weather y send_email.
---
    "model": "agent",
    "call": 1,
    "messages": [
      "human: Weather in Pune?"
    ],
    "tools": [
      "get_weather"
    ]
```

`LLMToolEmulator` envía cada llamada a herramienta listada a un modelo y devuelve su texto como resultado. El cuerpo de la herramienta nunca corrió. El modelo emulator escribió el resultado, y el `ToolMessage` contenía `Email sent successfully to ops@example.com. 📩`. Pasa `model`, porque el defecto es un modelo nombrado de Anthropic, y el defecto avisa que está deprecado {{code libs/langchain_v1/langchain/agents/middleware/tool_emulator.py}}.

`ProviderToolSearchMiddleware` necesita un proveedor con búsqueda de herramientas del lado del servidor. En `ChatOllama` lanzó `ValueError` con el texto `but got 'ollama'; supported providers: anthropic, openai`. Sin herramientas que diferir, dejó pasar el request. No lo corrimos contra un proveedor, y esa prueba viene en la próxima edición. [La sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) lo lista.

## Shell y búsqueda de archivos

`ShellToolMiddleware` agrega una herramienta `shell`. Inicia una shell en `before_agent` y la detiene en `after_agent`. El kit le pidió a Qwen3 4B que ejecutara un comando en su workspace, en dos runs. El modelo nunca ejecutó uno. Envió el comando como objeto en lugar de string, 13 veces en total, y cada llamada falló la validación:

```listing
title: la llamada a la herramienta shell que falló
source: capture/out/19-mw-shell-files.txt
lang: json
note: El contenido del primer ToolMessage del run que pidió ls.
---
    "content": "Error invoking tool 'shell' with kwargs {'command': {'command': 'ls'}} with error:\n command: Input should be a valid string\n Please fix the error and try again.",
```

El modelo luego dijo que la herramienta tenía un problema propio. Así que comprueba una herramienta de middleware con el modelo que usarás, antes de depender de ella.

Sin `execution_policy`, el middleware usa `HostExecutionPolicy`, que ejecuta comandos en tu máquina con tus derechos {{code libs/langchain_v1/langchain/agents/middleware/shell_tool.py}}. `DockerExecutionPolicy` y `CodexSandboxExecutionPolicy` son las opciones aisladas. [La sección 8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) cubre el riesgo.

`FilesystemFileSearchMiddleware` agrega `glob_search` y `grep_search` bajo `root_path`. Los paths en los resultados empiezan en esa raíz. Con `use_ripgrep=False` busca en Python. En el kit, `glob_search` con `**/*.py` devolvió `/src/app.py`. Las 8 llamadas a `grep_search` fallaron, porque el modelo envió `include` como objeto, como `{'pattern': '*.py'}`. Después de 10 llamadas al modelo se rindió y culpó a la herramienta.

## RubricMiddleware, un grader de Deep Agents

**RubricMiddleware:** un middleware de `deepagents` que califica la respuesta de un agente contra una rúbrica. El llamador pasa la rúbrica como la clave de estado `rubric`. Sin rúbrica el middleware no hace nada {{code libs/deepagents/deepagents/middleware/rubric.py}}. Cuando el agente estaría por terminar, un modelo grader lee el transcript y da un veredicto por criterio. Un veredicto `needs_revision` devuelve al agente para otra ronda. Después de `max_iterations` rondas el run termina con `max_iterations_reached`.

**Medimos** esto en las 25 tareas que un bucle plano de Qwen3 8B falló en el primer bench. El worker fue Qwen3 8B en `create_agent` con el middleware y `max_iterations=3`. El grader fue Qwen3 14B en un segundo Ollama 0.31.1, en el Mac.

La rúbrica tenía cuatro criterios. Cada hecho vino de un resultado de herramienta. La respuesta se envió una vez con el valor correcto. Cada cambio solicitado se hizo. Cada parte de la petición se hizo.

Cada tarea corrió una vez. Una celda de 25 tareas es pequeña, y las tareas se eligieron porque el bucle plano las falló. [La figura](#fig-4-6b) muestra cada run.

```figure
id: fig-4-6b
kind: chart
title: RubricMiddleware en las 25 tareas que Qwen3 8B falló como bucle plano
claim: Un grader Qwen3 14B dijo satisfied en 14 runs, y 12 de esos runs aun fallaron el check de estado.
caption: Cada fila es una tarea. Los cuadrados dan los veredictos del grader en orden, y la siguiente columna es el check de estado. Los conteos son llamadas al modelo del worker. De capture/lab/bench2/summary-bench2.json.
```

Tres tareas pasaron: `r06`, `sql03` y `sql09`. Doce runs recibieron `satisfied` a la primera mirada, y 11 de ellos fallaron el check. Once runs terminaron en el límite de rondas, y `r06` fue uno de ellos.

La rúbrica subió las llamadas del worker de 108 a 173 y los prompt tokens del worker de 75,987 a 174,192. El grader agregó 56 llamadas y 113,851 prompt tokens. La tarea de tres turnos `multi13` tuvo rondas de grader en cada turno, 9 llamadas al grader y 22 llamadas al worker en total. Los 25 runs tomaron 16,841 s, contra 446 s para los runs planos, y 11,379 s de eso fue tiempo de grader. El Mac era compartido, así que esos tiempos son cotas superiores.

Así que el grader es solo tan bueno como su modelo. Un grader de 14B dijo satisfied en runs que el check de estado falló. Comprueba un grader contra tu checker de estado antes de depender de su veredicto.

```takeaways
- Fija trigger en SummarizationMiddleware, porque el defecto nunca resume.
- Empareja ToolCallLimitMiddleware con ModelCallLimitMiddleware cuando un bucle deba detenerse.
- Dale a ModelCallLimitMiddleware un checkpointer cuando uses thread_limit.
- Pasa un execution_policy distinto de HostExecutionPolicy a ShellToolMiddleware fuera de un sandbox.
- Importa FilesystemMiddleware, SubAgentMiddleware y RubricMiddleware desde deepagents, no desde langchain.
- Comprueba un grader de RubricMiddleware contra un checker de estado, porque un grader de 14B aceptó 12 runs fallidos.
```

Sources: capture/out/09-middleware-order.txt, capture/out/11-mw-call-limits.txt, capture/out/17-mw-todo-context-editing.txt, capture/out/18-mw-selection-emulation.txt, capture/out/19-mw-shell-files.txt, capture/s_middleware.py; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/middleware/built-in); libs/langchain_v1/langchain/agents/middleware at langchain==1.5.0; capture/lab/bench2/summary-bench2.json, capture/lab/bench2/runs/rubric.jsonl, capture/lab/bench2/logs/q-rubric.log, capture/lab/bench2/kit2/run2.py; libs/deepagents/deepagents/middleware/rubric.py at deepagents==0.7.38.