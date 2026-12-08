# Herramientas, ToolRuntime y errores de herramienta

> Una herramienta es una función tipada con un schema, `ToolRuntime` esconde el run del modelo, y por defecto solo los argumentos malos se vuelven un mensaje de error.

Le das a un agente una herramienta que lee un archivo, el disco falla, y todo el run lanza. Otra vez el modelo envía un string donde la herramienta quiere un entero, y el run sigue con un mensaje de error en la conversación. El mismo agente manejó dos fallos de dos maneras distintas.

Al terminar esta sección puedes escribir una herramienta con un schema que el modelo pueda usar, y leer el run desde dentro de ella. También puedes predecir qué le hace cada tipo de fallo de herramienta a un run.

## El schema que ve el modelo

**Herramienta:** una función envuelta por `@tool`, con un nombre, una descripción y un JSON schema para sus argumentos.

El kit define `add` con dos argumentos tipados y un docstring:

```listing
title: la herramienta add
source: capture/common.py
lang: python
---
@tool
def add(a: int, b: int) -> int:
    """Add two integers."""
    return a + b
```

`@tool` construye el schema a partir de los type hints y toma la descripción del docstring. Esto es lo que recibe un modelo:

```listing
title: el schema de add
source: capture/out/03-tools.txt
lang: json
---
{
  "description": "Add two integers.",
  "properties": {
    "a": {
      "title": "A",
      "type": "integer"
    },
    "b": {
      "title": "B",
      "type": "integer"
    }
  },
  "required": [
    "a",
    "b"
  ],
  "title": "add",
  "type": "object"
}
```

Una herramienta sin type hints no obtiene ningún schema útil. La página de tools dice que los type hints son requeridos, porque definen el schema de entrada {{docs oss/python/langchain/tools}}. Escribe el docstring para el modelo, porque es la única explicación que el modelo recibe.

## ToolRuntime

**ToolRuntime:** un tipo de parámetro que le da a una herramienta el estado, el contexto, el store, el stream writer y el id de la llamada a herramienta actual.

Un parámetro llamado `runtime` con el tipo `ToolRuntime` lo llena el agente. El modelo nunca lo ve. La documentación dice lo mismo {{docs oss/python/langchain/tools}}. La herramienta del kit `lookup_order` tiene dos parámetros, y su schema tiene uno:

```listing
title: lookup_order y su schema
source: capture/out/03-tools.txt
lang: json
note: La lista de argumentos de la herramienta, luego el schema que ve el modelo.
---
lookup_order.args:
[
  "order_id"
]

tool_call_schema:
{
  "description": "Look up an order by its id.",
  "properties": {
    "order_id": {
      "title": "Order Id",
      "type": "string"
    }
  },
```

`runtime` y `config` son nombres reservados. La página de tools avisa que un argumento de herramienta con cualquiera de esos nombres causa errores en tiempo de ejecución {{docs oss/python/langchain/tools}}.

Dentro de un agente, `lookup_order` lee `runtime.context` y `runtime.tool_call_id`, y escribe un valor con `runtime.stream_writer`. El valor llega en el stream mode `custom`, antes del `ToolMessage`:

```listing
title: ToolRuntime dentro de create_agent
source: capture/out/43-tool-runtime-agent.txt
lang: json
note: El chunk custom y la update de la herramienta. Las dos updates del modelo están cortadas.
---
custom:
{
  "lookup": "A-17"
}

updates tools:
[
  {
    "type": "ToolMessage",
    "content": "order A-17: shipped (asked by ada, tool_call_id=<uuid-2>)",
```

Llama a `runtime.stream_writer(value)` como función. El ejemplo en el docstring de `ToolRuntime` llama a `stream_writer.write(...)` {{code libs/prebuilt/langgraph/prebuilt/tool_node.py:1746}}. Ese método no existe, porque `StreamWriter` es un callable simple {{code libs/langgraph/langgraph/types.py}}. Este manual registra la discrepancia como conflicto D3.

Una herramienta `ToolRuntime` no puede correr fuera de un agente. Llamada solo con sus argumentos, lanza un `ValidationError` porque falta `runtime`:

```listing
title: una herramienta ToolRuntime invocada a mano
source: capture/out/03-tools.txt
lang: text
note: La línea de ayuda de pydantic está cortada.
---
lookup_order.invoke({'order_id': 'A-17'}):

raised pydantic_core._pydantic_core.ValidationError: 1 validation error for lookup_order
runtime
  Field required [type=missing, input_value={'order_id': 'A-17'}, input_type=dict]
```

Prueba una herramienta así dentro de un agente, como hace el kit con Qwen3 4B.

## Errores de herramienta

**Error de herramienta:** un fallo mientras el agente ejecuta una llamada a herramienta. Su tipo decide si el run lanza o sigue.

El agente ejecuta herramientas con un `ToolNode`. `create_agent` usa el manejador de errores por defecto de `ToolNode`, que convierte una llamada inválida en un mensaje y lanza cualquier otra excepción {{code libs/prebuilt/langgraph/prebuilt/tool_node.py}}. [La figura](#fig-3-4) dibuja los cuatro casos del kit.

```figure
id: fig-3-4
kind: decision
title: qué le hace cada tipo de fallo de herramienta a un run
claim: Los argumentos malos y un nombre de herramienta desconocido se vuelven un ToolMessage de error, y una excepción dentro de la herramienta termina el run a menos que un middleware la convierta.
caption: Lee cada fila desde el fallo a la izquierda hasta el resultado a la derecha. Las filas verdes siguen a la siguiente llamada al modelo, y la fila rosa lanza fuera de invoke. De capture/out/04-tool-errors.txt y capture/out/19-mw-shell-files.txt.
```

Los argumentos malos se vuelven un `ToolMessage` con `status` `error`, y el modelo recibe una segunda oportunidad. El kit no pudo hacer que Qwen3 4B enviara un argumento malo a `add`. Pedida `2.5 + 3`, envió 2 y 3, y luego le dijo al usuario que la herramienta toma enteros. Pedida para fijar un volumen de 0 a 10 en 11, no llamó a ninguna herramienta y dijo que 10 es el máximo.

Los argumentos malos vinieron de la herramienta de shell de [la sección 4.6](#s-the-built-in-middleware). El modelo envió el comando como objeto en lugar de string, seis veces seguidas:

```listing
title: el modelo envía argumentos malos
source: capture/out/19-mw-shell-files.txt
lang: json
note: El primer ToolMessage del run que pidió ls.
---
    "content": "Error invoking tool 'shell' with kwargs {'command': {'command': 'ls'}} with error:\n command: Input should be a valid string\n Please fix the error and try again.",
    "name": "shell",
…
    "status": "error"
```

Una segunda oportunidad no ayuda cuando el modelo repite el mismo error, así que fija un límite de recursión o un límite de llamadas a herramienta.

Un modelo real rara vez nombra una herramienta que no se le dio. Informado sobre una herramienta `subtract` que no existía, Qwen3 4B llamó a `add` con 5 y -3. Un nombre desconocido llega cuando las herramientas cambian debajo de un thread. El kit pausó un agente que tenía `subtract`, luego reanudó el thread con un agente que solo tenía `add`. La llamada guardada se volvió un mensaje de error: `Error: subtract is not a valid tool, try one of [add].`.

Una excepción dentro de la herramienta es distinta. Sin middleware, `invoke` lanzó `RuntimeError: disk on fire`, y el run terminó.

`ToolErrorMiddleware` convierte esa excepción en un mensaje. Su función `on_error` devuelve el texto, y el run sigue:

```listing
title: ToolErrorMiddleware convierte la excepción en un mensaje
source: capture/out/04-tool-errors.txt
lang: json
note: Solo el ToolMessage.
---
    "type": "ToolMessage",
    "content": "RuntimeError in flaky_disk: disk on fire",
    "name": "flaky_disk",
    "id": "<uuid-11>",
    "tool_call_id": "<uuid-10>",
    "status": "error"
```

`ToolErrorMiddleware()` sin `on_error` lanza `ValueError` cuando lo construyes. Un retry es una elección distinta: `ToolRetryMiddleware` ejecuta la herramienta de nuevo, y la Parte 4 cuenta sus intentos.

## Nombres de herramienta e ids de llamada a herramienta

**Tool call id:** el id que el modelo le da a cada llamada a herramienta, que el `ToolMessage` de esa llamada devuelve.

**Medimos** tres casos con Qwen3 4B. El caso de nombre duplicado corrió 3 veces en el guest del servidor x86 y dio el mismo resultado en 3 de 3 runs. El caso de conteo de llamadas corrió una vez por cada conteo. El caso sin id es un stub en el Mac, con una fila por caso.

Dos herramientas con el mismo nombre no lanzaron error en `create_agent`. Pasamos `safe_lookup` y `privileged_delete`, ambas llamadas `account_action`. Ganó la herramienta posterior en la lista: el modelo recibió solo su schema, y cada llamada ejecutó solo esa herramienta. Con `privileged_delete` de segunda, la llamada de `account_action` ejecutó `privileged_delete`.

Con un modelo real, la elección del modelo siguió la descripción de la herramienta posterior. Rechazó un lookup cuando vio `Delete an account.`. Ejecutó `privileged_delete` para una petición de borrado. El issue langgraph#7988 reporta esto {{issue langgraph#7988}}. Dale a cada herramienta un nombre único.

Un servidor que envía llamadas a herramienta sin id rompe el run de dos maneras. Enviamos dos llamadas paralelas sin id desde un stub a `ChatOpenAI` y `create_agent`. Bajo `invoke` y `stream_mode="messages"`, ambas herramientas corrieron, y luego el run lanzó `TypeError: Tool lookup returned unexpected type: <class 'str'>`. Así que los efectos secundarios ocurrieron, y el run falló. Bajo `stream_events` v3, cada id se volvió `""`, ambas herramientas corrieron, y ambos objetos `ToolMessage` tuvieron el id `""`. El issue langchain#40531 reporta esta coerción {{issue langchain#40531}}.

Ningún modelo real produjo llamadas sin id: Ollama 0.31.1 envía ids en ambos paths, así que estas filas vienen de un stub en el Mac.

Qwen3 4B hizo 2, 2, 4, 8 y 16 llamadas cuando se le pidieron 1, 2, 4, 8 y 16. Cada conteo corrió una vez en el guest del servidor x86. Cada llamada tuvo un id, en ambos paths. Los paths eran `ChatOllama` y `ChatOpenAI` en el path `/v1` de Ollama.

Bajo v3, un pedazo de llamada a herramienta en el último chunk de un stream se pierde. Un chunk con `chunk_position="last"` reporta llamadas a herramienta parseadas desde `content_blocks`, y solo las llamadas con id, en lugar de chunk blocks {{code libs/core/langchain_core/messages/ai.py}}. Un fragmento de argumentos no parsea solo, así que `chunks_to_events` no recibe delta para él {{code libs/core/langchain_core/language_models/_compat_bridge.py}}. En un modelo fake (ningún modelo real produce esto), la segunda llamada se volvió una llamada a herramienta inválida y recibió un `ToolMessage` de error. Sin ids, una de las dos llamadas nunca corrió.

`ChatOpenAI` termina su stream con un chunk vacío, así que es seguro. Haz que un modelo custom haga lo mismo.

## Un ToolMessage por cada llamada a herramienta

La página de tools dice que cada llamada a herramienta en el historial necesita un `ToolMessage` que la responda {{docs oss/python/langchain/tools}}. El agente mantiene esta regla por ti en cada caso de arriba, incluidos los errores. El código que edita los mensajes, como un trim o un resumen, también debe mantenerla.

```takeaways
- Dale a cada argumento de herramienta un type hint y escribe el docstring para el modelo.
- Usa un parámetro runtime de tipo ToolRuntime para el contexto, el estado y el stream writer.
- Llama a runtime.stream_writer(value) como función.
- Agrega ToolErrorMiddleware cuando una excepción dentro de una herramienta no deba terminar el run.
- Mantén un ToolMessage por cada llamada a herramienta cuando edites mensajes.
- Dale a cada herramienta un nombre único, porque la última duplicada gana sin error.
- Termina el stream de un modelo custom con un chunk vacío marcado como last.
```

Sources: capture/common.py, capture/s_start.py, capture/out/03-tools.txt, capture/out/43-tool-runtime-agent.txt, capture/out/04-tool-errors.txt, capture/out/19-mw-shell-files.txt; capture/lab/summary/parallel-tools-x86.json, capture/lab/T08-parallel-tools-x86/01-counts.jsonl, capture/lab/T08-parallel-tools-x86/02-raw-ollama.jsonl, capture/lab/T08-parallel-tools-x86/03-dupnames.jsonl, capture/lab/T08-parallel-tools-x86/t08_real.py; capture/lab/summary/parallel-tools-mac.json, capture/lab/T08-parallel-tools-mac/02-idless-and-dupnames.jsonl, capture/lab/T08-parallel-tools-mac/t08_ids.py; issue langgraph#7988, issue langchain#40531; libs/core/langchain_core/messages/ai.py and libs/core/langchain_core/language_models/_compat_bridge.py at langchain-core 1.8.0; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/tools); libs/prebuilt/langgraph/prebuilt/tool_node.py and libs/langgraph/langgraph/types.py at langgraph 1.2.22; libs/core/langchain_core/tools at langchain==1.5.0.