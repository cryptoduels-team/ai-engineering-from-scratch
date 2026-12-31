# Salida estructurada: AutoStrategy, ProviderStrategy, ToolStrategy

> `ToolStrategy` pide una llamada a herramienta y reintenta sin límite, `ProviderStrategy` le pide JSON al proveedor y nunca reintenta, y `AutoStrategy` elige una antes de cada llamada al modelo.

Necesitas un objeto de orden a partir de un email, así que pasas una clase Pydantic como `response_format`. En un modelo la ejecución devuelve el objeto. En un modelo más pequeño buclea hasta el límite de recursión. En un tercer proveedor lanza antes del primer request. La estrategia que corrió decide cuál de las tres obtienes.

Al terminar esta sección puedes predecir qué estrategia usa un agente, qué envía al modelo y cómo falla. También puedes elegir una estrategia a partir de tasas de fallo que medimos en cuatro tamaños de modelo.

## Tres estrategias

**Estrategia de salida estructurada:** la manera en que `create_agent` consigue un objeto de tu schema desde el modelo. El resultado va en `structured_response` en el estado de salida.

- **ToolStrategy:** vincula una herramienta por cada schema, fuerza `tool_choice="any"` y parsea los argumentos de la llamada a herramienta. En un error de parseo envía el error de vuelta al modelo y pide de nuevo.
- **ProviderStrategy:** pasa el schema al proveedor como `response_format`, y parsea el texto JSON de la respuesta. Hace un solo intento.
- **AutoStrategy:** guarda un schema y resuelve a una de las otras dos antes de cada llamada al modelo.

Un schema simple, como una clase Pydantic, se convierte en `AutoStrategy` {{code libs/langchain_v1/langchain/agents/factory.py}}. Las estrategias están en `langchain.agents.structured_output`.

## Cómo elige AutoStrategy

`AutoStrategy` elige `ProviderStrategy` cuando el perfil del modelo dice que `structured_output` es true. Un modelo Gemini anterior a la serie 3 es la excepción cuando el agente tiene herramientas. En cualquier otro caso, comprueba el nombre del modelo contra una lista fija, como `gpt-4o`, `gpt-4.1` y algunos modelos Claude. Cuando ningún nombre coincide, elige `ToolStrategy` {{code libs/langchain_v1/langchain/agents/factory.py:581-626}}. [La figura](#fig-4-2) dibuja la elección.

```figure
id: fig-4-2
kind: decision
title: qué estrategia corre, y cómo falla
claim: Una estrategia explícita nunca se cambia, y AutoStrategy elige antes de cada llamada según el perfil o el nombre, sin que un fallo la cambie.
caption: Lee de arriba. Las cajas ámbar son elecciones que create_agent hace antes del request. Las cajas rosa son los fallos en los que termina cada estrategia. De capture/out/07-structured-output.txt, capture/out/08-structured-errors.txt, capture/lab/summary/structured-output-mac.json y capture/lab/T06-structured-output-mac-real/01-provider-paths.jsonl.
```

El kit ejecuta el mismo schema en dos modelos `ChatOllama` sin herramientas propias. El primero no tiene perfil, y el agente vincula una herramienta nombrada con el nombre del schema:

```listing
title: un schema simple en un modelo sin perfil
source: capture/out/07-structured-output.txt
lang: json
note: La primera llamada al modelo, cortada a sus mensajes y herramientas vinculadas.
---
    "messages": [
      "human: What is 2 + 3?"
    ],
    "tools": [
      "Answer"
    ]
```

El agente también pide `tool_choice="any"`. `ChatOllama.bind_tools` descarta ese argumento, porque Ollama no tiene esa opción {{code libs/partners/ollama/langchain_ollama/chat_models.py}}. Así que en Ollama nada fuerza la llamada de la herramienta del schema. Aquí el modelo llamó a `Answer` de todos modos, con `value` 5.

El segundo modelo tiene el perfil `{"structured_output": True}`. El agente no vincula ninguna herramienta de schema y pasa `response_format`, que `ChatOllama` envía a Ollama como formato de JSON schema:

```listing
title: un schema simple en un modelo cuyo perfil dice structured_output
source: capture/out/07-structured-output.txt
lang: json
note: La primera llamada al modelo, cortada a sus mensajes y a su formato.
---
    "messages": [
      "human: What is 2 + 3?"
    ],
    "format": "json schema"
```

La respuesta fue el texto `{"value": 5}`, y el agente completó `unit` desde su defecto.

`ChatOllama` no tiene perfil, y los nombres de modelos de Ollama no están en la lista. Así que en Ollama un schema simple y `AutoStrategy` siempre corren como `ToolStrategy`. En `claude-haiku-5-5` en el pin, `AutoStrategy` también resuelve a `ToolStrategy`. Su perfil tiene `structured_output` false, y el nombre del modelo no está en la lista de nombres que eligen `ProviderStrategy`.

## ToolStrategy

`ToolStrategy` acepta una clase Pydantic, un dataclass, un `TypedDict`, un `dict` de JSON schema o una unión de clases. Divide una unión en una herramienta por cada miembro, así que el modelo elige el tipo eligiendo la herramienta:

```listing
title: ToolStrategy con una unión vincula una herramienta por cada schema
source: capture/out/07-structured-output.txt
lang: json
note: Las herramientas vinculadas del run de la unión.
---
    "tools": [
      "Answer",
      "Refusal"
    ]
```

Un `TypedDict` devuelve un `dict`, y un dataclass devuelve una instancia de él. Un `dict` de JSON schema devuelve los argumentos sin validación {{code libs/langchain_v1/langchain/agents/structured_output.py}}. El kit pidió el valor como una palabra en inglés, para enviar un string a un campo entero. Qwen3 4B envió el número de todos modos:

```listing
title: el run de JSON schema
source: capture/out/07-structured-output.txt
lang: text
note: El structured_response del run de JSON schema.
---
structured_response:
{
  "value": 5
}
```

Cuando los argumentos fallan la validación, `ToolStrategy` escribe el error en un `ToolMessage` y llama al modelo de nuevo. El mensaje termina con `Please fix your mistakes.` Es la plantilla `STRUCTURED_OUTPUT_ERROR_TEMPLATE` {{code libs/langchain_v1/langchain/agents/factory.py:128}}. Nuestro modelo nunca envió un valor inválido. Pedido poner 3.5 en el campo entero `value`, envió `value` 3 y `unit` `"5"`, lo cual es válido.

Dos llamadas a herramienta estructuradas en un mensaje AI reciben el mismo tipo de reintento. El kit pidió `Answer` y `Refusal` en una sola respuesta, y el modelo envió ambas:

```listing
title: el mensaje de reintento después de dos llamadas estructuradas
source: capture/out/08-structured-errors.txt
lang: json
note: El primero de los dos ToolMessages. El segundo tiene el mismo texto.
---
    "content": "Error: Model incorrectly returned multiple structured responses (Answer, Refusal) when only one is expected.\n Please fix your mistakes.",
    "name": "Answer",
…
    "status": "success"
```

El modelo luego envió una llamada `Answer`, y la ejecución terminó con `value` 5. El `status` de cada mensaje de reintento es `success`, aunque trae un error. El código que cuenta objetos `ToolMessage` de error no cuenta estos reintentos.

**handle_errors:** el parámetro de `ToolStrategy` que fija el reintento. `True`, el defecto, reintenta en cada error de parseo. Un string reemplaza el texto de reintento. Un tipo de excepción o una tupla reintenta solo esos errores. Un callable recibe el error y devuelve el texto de reintento. `False` lanza `StructuredOutputValidationError` en la primera llamada mala.

La lógica de reintento es `_handle_structured_output_error` {{code libs/langchain_v1/langchain/agents/factory.py:649-671}}. Los dos raises están en {{code libs/langchain_v1/langchain/agents/factory.py:1271}} y {{code libs/langchain_v1/langchain/agents/factory.py:1333}}. El parámetro, con su tipo y su defecto `True`, está en {{code libs/langchain_v1/langchain/agents/structured_output.py:212-253}}. Su docstring dice que los schemas dict no se validan, así que `handle_errors` no hace nada para ellos.

## ProviderStrategy

`ProviderStrategy` envía el schema al proveedor y lee el texto de la respuesta como JSON. Cuando el texto no es JSON, o falla la validación, la ejecución lanza en la primera llamada.

En Ollama el schema se convierte en el formato del request, y la respuesta debe encajar en él. El kit pidió una palabra, por 3.5, y por una oración simple en inglés. Cada vez el modelo devolvió JSON válido, como `{ "value": 5 }`. El fallo vino de una herramienta. Con `add` vinculada, la respuesta no tuvo texto, y el agente parseó el contenido vacío como JSON:

```listing
title: ProviderStrategy con la herramienta add vinculada
source: capture/out/07-structured-output.txt
lang: text
---
raised langchain.agents.structured_output.StructuredOutputValidationError: Failed to parse structured output for tool 'Answer': Native structured output expected valid JSON for Answer, but parsing failed: Expecting value: line 1 column 1 (char 0)..
```

Una unión no llega tan lejos. `ProviderStrategy(Union[Refund, Exchange])` lanzó `ValueError: Unsupported schema type` cuando se construyó la estrategia, antes de que `create_agent` corriera, en cada ejecución que hicimos {{code libs/langchain_v1/langchain/agents/structured_output.py:180-194}}.

## Ningún cambio de estrategia en tiempo de ejecución

La página de salida estructurada dice que un agente usa tool calling en lugar de la del proveedor cuando el modelo no la soporta. Dice esto tanto de un schema simple como de `ProviderStrategy` {{docs oss/python/langchain/structured-output}}. El código mantiene una estrategia explícita tal cual, y resuelve `AutoStrategy` desde el perfil y el nombre solo {{code libs/langchain_v1/langchain/agents/factory.py}}. Este manual sigue el código y registra la discrepancia como conflictos D121 y D209.

Lo ejecutamos contra cinco modelos en Ollama, con `ChatOpenAI` y `ChatOllama`, 3 ejecuciones por caso. Ningún chat model rechazó el formato. `ProviderStrategy` envió `response_format` `json_schema` en `/v1` y `format` en `/api/chat`, y obtuvo un `Contact` válido en 24 de 24 ejecuciones. `AutoStrategy` eligió `ToolStrategy` para cada modelo de Ollama, porque ningún perfil los marca para salida estructurada. El único rechazo real vino de `nomic-embed-text`, un modelo de embeddings:

```listing
title: un ProviderStrategy explícito contra un modelo que no puede chatear
source: capture/lab/T06-structured-output-mac-real/01-provider-paths.jsonl
lang: json
note: Cortado al cliente, la estrategia, el modelo, el resultado, el error y el único request.
---
{"kind": "run", "client": "ChatOpenAI", "strategy": "ProviderStrategy", "model": "nomic-embed-text:latest", …"outcome": "raised", "error_type": "OpenAIInvalidRequestError", "error": "Error code: 400 - \"nomic-embed-text:latest\" does not support chat", …"requests": [{"path": "/v1/chat/completions", "status": 400, "req_keys": ["messages", "model", "response_format", "seed", "stream", "temperature", "tools"], "response_format_type": "json_schema", …}], "n_requests": 1, …}
```

Un request, un error, y ningún segundo request con herramientas. El código no cambia de estrategia ante un error, así que la página se sostiene solo donde el código conoce el modelo.

Los dos paths también difieren en tiempo. En el Mac, con Qwen3 4B, `ProviderStrategy` tomó 18 a 27 s por ejecución, contra 2.3 a 3.9 s para la llamada a herramienta. El modelo escribió 239 tokens bajo el formato, contra 35 para la llamada. Con `gpt-oss:20b` y `qwen3:8b`, el formato tomó 35 a 46 s, aunque el modelo escribió menos tokens que para la llamada. `qwen3:0.6b` tomó 2.3 a 3.9 s en ambos paths.

## Dos ejecuciones que terminan con nada

`handle_errors=True` no tiene conteo de reintentos. Con `tools=[]`, el grafo del agente tiene una arista de `model` a `model` que buclea hasta que exista una respuesta estructurada. Solo el límite de recursión lo detiene, y el defecto del agente es de 9999 pasos. En el lab, Qwen3 0.6B en Ollama nunca llamó a la herramienta. Respondió en texto o con un mensaje vacío en cada llamada, y el agente envió cada respuesta de vuelta con las anteriores. Hizo 12 llamadas al modelo bajo `recursion_limit=12` y 25 bajo 25, y luego lanzó `GraphRecursionError`, en 10 de 10 ejecuciones.

Qwen3 4B Instruct termina el bucle antes, en el proveedor. Con un `TypedDict` y con un dataclass, el modelo respondió `2 + 3 = 5.` en texto, dos veces. El agente envió el tercer request con dos mensajes AI al final, y Ollama lo rechazó con un 400.

En el Mac esto ocurrió en 40 de 40 ejecuciones, con `ChatOllama` y con `ChatOpenAI` en `/v1`, bajo `recursion_limit` 12 y 25. `ChatOpenAI` envió `tool_choice: "required"`, y el modelo aún respondió en texto. Qwen3 0.6B en el mismo servidor no recibió 400, así que la comprobación depende del modelo. La ejecución del kit en el guest del servidor x86 muestra el tercer request:

```listing
title: el tercer request del run de TypedDict
source: capture/out/07-structured-output.txt
lang: text
note: El error, luego los mensajes de la tercera llamada al modelo.
---
raised ollama._types.ResponseError: {"error":{"code":400,"message":"Cannot have 2 or more assistant messages at the end of the list.","type":"invalid_request_error"}} (status code: 400)
…
    "call": 3,
    "messages": [
      "human: What is 2 + 3?",
      "ai: 2 + 3 = 5.",
      "ai: 2 + 3 = 5."
    ],
```

Con al menos una herramienta propia, una respuesta de texto simple termina la ejecución. Con `add` vinculada, el modelo llamó a `add`, luego respondió en texto. `structured_response` fue `None` después de dos llamadas al modelo, sin excepción. Comprueba `structured_response` por `None` después de cada ejecución.

## Tasas de fallo en cuatro tamaños de modelo

**Medimos** cada estrategia en el Mac con cuatro modelos Qwen3 en Ollama, con thinking apagado y temperature 0. El agente no tenía herramientas y un límite de 10 llamadas al modelo por ejecución. Cuatro schemas: plano, anidado, una unión y dos enums. Cada modelo y schema tuvo 20 entradas en el modelo 0.6B y 10 en los otros, así que 600 runs en total. Estas ejecuciones no tenían herramientas. Con herramientas de lookup vinculadas, ambas estrategias fallaron en Ollama, y [la sección 4.3](#s-structured-output-which-strategy-on-which-provider) mide ese caso.

`AutoStrategy` y `ToolStrategy` fueron la misma configuración en Ollama, y sus ejecuciones dieron los mismos resultados. Una ejecución falló cuando lanzó o no devolvió `structured_response`:

| Modelo | `ToolStrategy` falló | `ProviderStrategy` falló | `ProviderStrategy` sin la unión |
|---|---|---|---|
| `qwen3:0.6b` | 36 de 80, 45% | 20 de 80, 25% | 0 de 60 |
| `qwen3:1.7b` | 6 de 40, 15% | 10 de 40, 25% | 0 de 30 |
| `qwen3:4b-instruct` | 11 de 40, 27.5% | 13 de 40, 32.5% | 3 de 30 |
| `qwen3:8b` | 10 de 40, 25% | 10 de 40, 25% | 0 de 30 |

Cada fallo de `ProviderStrategy` en los modelos 0.6B, 1.7B y 8B fue la unión en tiempo de construcción. Sin la unión, `ToolStrategy` falló 36 de 60, 6 de 30, 11 de 30 y 10 de 30. [La figura](#fig-4-2b) muestra cada ejecución.

```figure
id: fig-4-2b
kind: chart
title: el resultado de cada run de salida estructurada
claim: ProviderStrategy falló solo en la unión y en 3 runs de enum, y todos menos 2 fallos de ToolStrategy fueron en los schemas anidado y enum.
caption: Cada punto es un run en el Mac. Cada fila es un schema y una estrategia, y cada columna es un modelo. Azul es válido en la primera llamada, ámbar es válido después de un reintento, y rosa lanzó. De capture/lab/summary/structured-output-mac.json.
```

El schema anidado tocó el límite de 10 llamadas en 10 de 10 ejecuciones de `ToolStrategy` en el modelo 8B. Lo tocó en 19 de 20 en el modelo 0.6B. El modelo envió el schema de vuelta en lugar de los datos, y cada reintento lo repitió. En el modelo 4B, tres ejecuciones anidados terminaron con un error de Ollama sobre JSON de llamada a herramienta truncado. Tres ejecuciones de enum terminaron con un 400 de Ollama, porque los reintentos dejaron dos mensajes AI seguidos.

La página de salida estructurada llama a `ProviderStrategy` el método más confiable cuando está disponible {{docs oss/python/langchain/structured-output}}. En el schema anidado dio más objetos válidos que `ToolStrategy` en tres modelos, y empató en el modelo 1.7B. En el schema enum dio más en los modelos 0.6B y 1.7B, y empató en los modelos 4B y 8B. No puede tomar una unión, y nunca reintenta.

## Válido no es correcto

Un objeto válido encaja en el schema. Aún puede contener los valores equivocados. En el schema enum, el modelo eligió una prioridad y una categoría para un ticket de soporte. Mira las ejecuciones de `ProviderStrategy` con un `structured_response`, del modelo más pequeño al más grande. Los valores coincidieron con nuestras etiquetas en 4 de 20, 3 de 10, 4 de 7 y 4 de 10. Nuestras etiquetas son decisiones de criterio, así que lee esto como acuerdo con un solo lector.

```takeaways
- Elige la estrategia para cada proveedor tú mismo, porque AutoStrategy solo lee el perfil y el nombre del modelo.
- Usa ToolStrategy para una unión, porque ProviderStrategy la rechaza cuando construyes la estrategia.
- Fija recursion_limit en runs con ToolStrategy, porque handle_errors=True reintenta sin conteo.
- Comprueba structured_response por None después de cada run que tenga herramientas.
- Espera que ProviderStrategy lance en la primera respuesta mala, y en Ollama con herramientas en la primera llamada.
- Prueba los valores de la salida estructurada contra etiquetas, porque un objeto válido puede estar equivocado.
```

Sources: capture/out/07-structured-output.txt, capture/out/08-structured-errors.txt, capture/s_agents.py; libs/partners/ollama/langchain_ollama/chat_models.py at langchain-ollama 1.1.0; capture/lab/summary/structured-output-mac.json, capture/lab/T06-structured-output-mac/01-ollama-runs.jsonl, capture/lab/T06-structured-output-mac/03-ollama-seq-n10.jsonl, capture/lab/T06-structured-output-mac/t06_run.py, capture/lab/T06-structured-output-mac/t06_schemas.py; capture/lab/last-two-mac/01-toolstrategy-text.jsonl, capture/lab/last-two-mac/04-small-model-probe.jsonl, capture/lab/last-two-mac/lt1_toolstrategy_text.py, capture/lab/last-two-mac/lt1b_small_model_probe.py, capture/lab/last-two-mac/lt_common.py; capture/lab/summary/structured-output-mac-real.json, capture/lab/T06-structured-output-mac-real/01-provider-paths.jsonl, capture/lab/T06-structured-output-mac-real/t06_provider_real.py; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/structured-output); libs/langchain_v1/langchain/agents/factory.py and libs/langchain_v1/langchain/agents/structured_output.py at langchain==1.5.0.