# init_chat_model y perfiles de modelo

> `init_chat_model` convierte un string `provider:model` en un chat model del paquete de proveedor, y ese paquete, no LangChain, decide cada cuántas veces se reintenta una llamada fallida.

Pasas `"qwen3:4b"` a `create_agent` y recibes un `ValueError` antes del primer request. O fijas un timeout de cliente de 15 s, y una llamada que siempre hace timeout regresa después de 46.3 s. Ambos vienen de cómo se resuelve un string de modelo y qué capa reintenta.

Al terminar esta sección puedes escribir un string de modelo que resuelva y leer el perfil de un modelo. También puedes contar los intentos de una llamada a modelo fallida.

## Strings de modelo

**String de modelo:** la forma de texto de un modelo, como `openai:gpt-4.1`, que `init_chat_model` y `create_agent` aceptan en lugar de un objeto de modelo.

La documentación da la forma como el proveedor, dos puntos, y el modelo, como `openai:o1` {{docs oss/python/langchain/models}}. `init_chat_model` divide el string en el primer dos puntos solo cuando la parte antes de él es uno de 30 proveedores conocidos {{code libs/langchain_v1/langchain/chat_models/base.py}}. Luego importa la clase desde el paquete de proveedor:

```listing
title: tres strings de modelo y la clase que cada uno construyó
source: capture/out/01-init-chat-model.txt
lang: text
note: Cortado a las tres líneas de resultado. Los perfiles entre ellas están cortados.
---
openai:gpt-4.1 -> langchain_openai.chat_models.base.ChatOpenAI
…
anthropic:claude-sonnet-4-6 -> langchain_anthropic.chat_models.ChatAnthropic
…
ollama:qwen3:4b -> langchain_ollama.chat_models.ChatOllama
```

Sin un prefijo conocido, `init_chat_model` adivina el proveedor a partir del inicio del nombre. `gpt-` y `o3` significan OpenAI, y `claude` significa Anthropic. Un nombre que no coincide con ninguna regla lanza de inmediato:

```listing
title: un nombre sin proveedor conocido
source: capture/out/01-init-chat-model.txt
lang: text
note: La lista de proveedores y la línea de ayuda están cortadas.
---
init_chat_model('qwen3:4b'):

raised builtins.ValueError: Unable to infer model provider for model='qwen3:4b'. Please specify 'model_provider' directly.
```

Así que `ollama:qwen3:4b` funciona y `qwen3:4b` no. Los dos puntos dentro de un tag de Ollama son parte del nombre del modelo, porque solo el primer dos puntos divide. [La figura](#fig-3-2) dibuja los tres caminos.

```figure
id: fig-3-2
kind: decision
title: cómo init_chat_model resuelve un string de modelo
claim: Un prefijo conocido elige el proveedor, un inicio de nombre conocido lo elige después, y cualquier otro string lanza ValueError antes de enviar un request.
caption: Lee de arriba. Cada fila es una prueba en el orden en que el código la ejecuta, con un string de la captura en el camino tomado. De capture/out/01-init-chat-model.txt.
```

`init_chat_model` sin modelo y con `configurable_fields` devuelve un `_ConfigurableModel`. Su modelo se elige en tiempo de ejecución desde la config, bajo el prefijo que des, como `llm_model`.

## Perfiles de modelo

**Perfil de modelo:** un dict en `model.profile` con los límites y características de un modelo, como su contexto y si soporta salida estructurada.

Los paquetes de proveedor leen perfiles desde archivos de datos dentro de cada paquete. Esta es parte del perfil de `gpt-4.1`:

```listing
title: parte del perfil de openai:gpt-4.1
source: capture/out/01-init-chat-model.txt
lang: json
note: Cortado a los límites de tamaño y cuatro características.
---
  "max_input_tokens": 1047576,
  "max_output_tokens": 32768,
…
  "tool_calling": true,
  "structured_output": true,
…
  "tool_call_streaming": true,
…
  "mid_conversation_tools": false
```

El perfil de `ollama:qwen3:4b` es `null`, y también lo es el perfil del modelo `ChatOllama` del kit. El código que lee un perfil debe aceptar `None`. `create_agent` lee `structured_output` de él para elegir una estrategia de salida estructurada, que la Parte 4 explica.

## Reintentos

**Capa de retry:** una pieza de código que llama al modelo de nuevo después de un fallo. El cliente dentro de un paquete de proveedor es una capa, y `ModelRetryMiddleware` es otra.

La página de models dice que un chat model reintenta hasta 6 veces por defecto ante errores de red, 429 y 5xx {{docs oss/python/langchain/models}}. La página del middleware de retry dice que sus valores por defecto hacen 3 intentos en total {{docs oss/python/langchain/middleware/built-in}}. Contamos ambas en el pin.

**Medimos** los intentos en el guest del servidor x86, 3 ejecuciones para cada celda. `ChatOpenAI` de `langchain-openai` 1.8.0 llamó a Qwen3 4B en el path `/v1` de Ollama. Un relay delante de Ollama cortó cada conexión o la sostuvo más allá del timeout.

Para una conexión rechazada, nada escuchaba en el puerto. `ChatOllama` llamó al path nativo de Ollama de la misma manera. Los conteos fueron los mismos en las 3 ejecuciones. [La figura](#fig-3-2b) muestra cada ejecución.

| Fallo en el relay | Defecto del cliente | Solo middleware | Ambas capas |
|---|---|---|---|
| conexión cortada en cada llamada | 3 intentos, luego `OpenAIConnectionError` | 3 intentos, luego un `AIMessage` | 9 intentos |
| conexión rechazada en cada llamada | 3 intentos, luego `OpenAIConnectionError` | 3 intentos, luego un `AIMessage` | 9 intentos |
| timeout en cada llamada | 3 intentos, luego `OpenAITimeoutError` | 3 intentos, luego un `AIMessage` | 9 intentos |
| el 404 real de Ollama para un modelo desconocido | 1 intento, luego `OpenAIModelNotFoundError` | 1 intento | 1 intento |
| `ChatOllama`, cualquiera de los fallos de arriba | 1 intento, luego el error del cliente `ollama` | 3 intentos, luego un `AIMessage`, también para el 404 | sin capa de cliente |

El defecto del cliente de `ChatOpenAI` hizo 3 intentos, que son 2 reintentos. `ChatOpenAI` deja `max_retries` al cliente `openai`, cuyo defecto es 2 {{code libs/partners/openai/langchain_openai/chat_models/base.py}}. Los mismos 3 intentos vinieron de `init_chat_model("openai:...")`. Los 6 de la documentación no se sostuvieron para este paquete. `ChatOllama` hizo 1 intento, porque el cliente `ollama` no reintenta.

Con ambas capas encendidas, las capas se multiplican. Cada uno de los 3 intentos del middleware hizo 3 intentos del cliente. El timeout del cliente era de 15 s y el relay sostuvo cada request 20 s. Así que los 9 intentos tomaron 142 s en la mediana, contra 46.3 s para los 3 intentos del cliente solo.

Con el middleware solo, la ejecución no lanzó. Terminó con un `AIMessage` que dijo `Model call failed after 3 attempts with OpenAIConnectionError`, porque el defecto de `on_failure` es `continue`. Un 429 o un 500 que el relay envió en lugar del modelo dio los mismos conteos.

```figure
id: fig-3-2b
kind: chart
title: intentos al modelo en el relay para una llamada a modelo fallida
claim: El defecto del cliente y el middleware hicieron 3 intentos cada uno, y las dos capas juntas hicieron 9, en cada run de cada fallo persistente.
caption: Cada punto es un run, y cada columna es una configuración. Los tres grupos son una conexión cortada, un puerto rechazado y un timeout en cada llamada. El 404 real hizo 1 intento con ChatOpenAI y no se dibuja. De capture/lab/summary/retries-x86.json.
```

Una caída, rechazo o timeout de una sola vez se recuperó en cada configuración excepto `ChatOllama` sin middleware, que lanzó. El cliente reintentó en el defecto del cliente y con ambas capas. El middleware reintentó cuando corrió solo, porque los reintentos del cliente estaban apagados allí. Las ejecuciones recuperadas tuvieron 3 intentos al modelo, que incluye la llamada al modelo después del paso de herramienta.

Elige una capa. Pon `max_retries=0` en el modelo cuando uses `ModelRetryMiddleware`, o deja el middleware fuera. Luego fija tu propio timeout a partir de los intentos que esa capa hace.

```takeaways
- Escribe un string de modelo como provider:model, como ollama:qwen3:4b.
- Comprueba model.profile por None antes de leer un campo de él.
- Cuenta los reintentos de tu propio paquete de proveedor, porque los 6 documentados no se sostuvieron para ChatOpenAI.
- Apaga los reintentos del cliente con max_retries=0 cuando agregues ModelRetryMiddleware.
- Espera que un 404 de ChatOpenAI falle de inmediato, y agrega un filtro retry_on para ChatOllama.
```

Sources: capture/out/01-init-chat-model.txt; capture/lab/summary/retries-x86.json, capture/lab/T05-retries-x86/01-model-faults.jsonl, capture/lab/T05-retries-x86/t05_real.py, capture/lab/T05-retries-x86/lr_common.py; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/models, oss/python/langchain/middleware/built-in); libs/langchain_v1/langchain/chat_models/base.py at langchain==1.5.0; libs/partners/openai/langchain_openai/chat_models/base.py at langchain-openai==1.8.0.