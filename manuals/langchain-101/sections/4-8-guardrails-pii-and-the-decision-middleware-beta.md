# Guardrails, PII y el middleware de decisión (beta)

> `PIIMiddleware` reescribe o bloquea un tipo de dato personal por una regla fija, y dos middlewares beta le piden a un modelo de decisión que elija un modelo o bloquee una llamada.

Un usuario pega una dirección de email y un número de tarjeta en tu agente de soporte. El proveedor del modelo ahora tiene ambos. Un día después el modelo pide borrar la rama `main`, y la herramienta corre. Ambos necesitaban una comprobación entre el usuario, el modelo y las herramientas.

Al terminar esta sección puedes elegir una estrategia de PII, decir dónde actúa `PIIMiddleware` y leer lo que cambió. También puedes configurar `ModelRouterMiddleware` y `AutoModeMiddleware`, y decir qué reciben sus modelos de decisión.

## Dos tipos de guardrail

**Guardrail:** una comprobación que corre dentro del agente y cambia, bloquea o detiene un request, una respuesta o una llamada a herramienta.

La página de guardrails nombra dos tipos {{docs oss/python/langchain/guardrails}}. Un guardrail determinista usa reglas, como una expresión regular. Es rápido y reproducible, y se pierde lo que la regla no describe. Un guardrail basado en modelo le pregunta a un modelo o un clasificador, y cuesta una llamada.

`PIIMiddleware` es el guardrail determinista en `langchain`. `HumanInTheLoopMiddleware` le pregunta a una persona, y [la sección 6.5](#s-human-in-the-loop-batched-and-per-call) lo cubre. Los dos middlewares de decisión de abajo son basados en modelo.

## PIIMiddleware

**PIIMiddleware:** un middleware que encuentra un tipo de dato personal en los mensajes y aplica una estrategia a cada match.

Cada instancia maneja un tipo: `email`, `credit_card`, `ip`, `mac_address`, `url`, o un nombre propio tuyo con un `detector` {{code libs/langchain_v1/langchain/agents/middleware/pii.py}}. Usa una instancia por tipo. Cada instancia se nombra `PIIMiddleware[<type>]`, así que dos instancias de un tipo entran en conflicto. Sus defectos fijan dónde actúa:

| Opción | Defecto | Dónde actúa |
|---|---|---|
| `apply_to_input` | `True` | el mensaje human más nuevo, en `before_model` |
| `apply_to_output` | `False` | el mensaje AI más nuevo, en `after_model` |
| `apply_to_tool_results` | `False` | los mensajes de herramienta después del mensaje AI más nuevo, en `before_model` |
| `strategy` | `redact` | qué hace con un match |

El middleware cambia el mensaje en el estado, así que el checkpoint y la traza también contienen el texto cambiado. El kit envía una entrada con cuatro tipos de dato, a través de un middleware a la vez. [La figura](#fig-4-8) pone los resultados lado a lado.

```figure
id: fig-4-8
kind: comparison
title: cuatro estrategias de PII sobre una entrada
claim: Redact y hash reemplazan el match, mask conserva los últimos cuatro dígitos de una tarjeta, y block lanza antes de que el modelo reciba cualquier llamada.
caption: Cada fila es un run del kit con un PIIMiddleware. La columna de izquierda es el setting, y la columna de derecha es el texto que recibió el modelo, o el error. De capture/out/14-mw-pii.txt.
```

```listing
title: el mensaje human después de PIIMiddleware('credit_card', strategy='mask')
source: capture/out/14-mw-pii.txt
lang: json
---
    "content": "Mail ada@example.com, card **** **** **** 1111, from 192.168.1.20, see https://example.com/x",
```

`hash` escribe el tipo y un hash corto, aquí `<ip_hash:55235459>`. La misma dirección da el mismo hash, así que el modelo puede distinguir dos valores sin verlos. `block` lanza antes de la llamada al modelo:

```listing
title: PIIMiddleware('email', strategy='block')
source: capture/out/14-mw-pii.txt
lang: text
note: El log del modelo después del error está vacío.
---
raised langchain.agents.middleware._redaction.PIIDetectionError: Detected 1 instance(s) of email in text content

model calls, as the model received them:
[]
```

Un detector custom es una expresión regular o una función. El kit redacta keys que coincidan con `sk-[a-z0-9]{8}`:

```listing
title: un detector custom
source: capture/s_middleware.py
lang: python
---
        middleware=[PIIMiddleware("api_key", detector=r"sk-[a-z0-9]{8}", strategy="redact")], inp=ask("my key is sk-abcd1234"), first=0)
```

El modelo recibió `my key is [REDACTED_API_KEY]`, y respondió que la key estaba redactada. Con `apply_to_output=True`, el kit le pidió al modelo responder `Write to grace@example.org.`. Esa respuesta se convirtió en `Write to [REDACTED_EMAIL].` en el estado.

Los cuatro runs en entrada recibieron la misma respuesta de Qwen3 4B: `I'm sorry, but I can't assist with that request.`. La entrada aún contenía un número de tarjeta, una dirección o una URL, y el modelo rechazó. La redacción cambia lo que el modelo lee, y no hace que el request parezca seguro al modelo.

La página de guardrails describe un stream transformer para `apply_to_output=True`. Retiene los últimos 128 caracteres de cada bloque de texto, para que un match partido entre chunks no se envíe {{docs oss/python/langchain/guardrails}}. El kit no transmitió a través de `PIIMiddleware`. Esa prueba viene en la próxima edición, y [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition) la lista.

## Modelos de decisión

**Modelo de decisión:** un `BaseDecisionModel` de `langchain_core.decisions`, nuevo en `langchain-core` 1.8.0. Responde preguntas tipadas, como una elección entre opciones nombradas o la probabilidad de que una afirmación sea verdadera.

Ambos middlewares de decisión son nuevos en `langchain` 1.5.0, según las release notes, y ambos están en beta. La página de middleware prebuilt marca ambos como beta {{docs oss/python/langchain/middleware/built-in}}. En el código, `ModelRouterMiddleware` tiene el decorador `beta` y avisa cuando lo construyes. `AutoModeMiddleware` dice beta solo en su docstring, así que no da ningún aviso {{code libs/langchain_v1/langchain/agents/middleware/auto_mode.py}}. LangChain tiene modelos de decisión solo para OpenAI y Google.

Así que el kit responde con `OllamaDecisionModel`, unas 34 líneas propias. Envía cada pregunta y el estado a Qwen3 4B en modo JSON, y convierte la respuesta JSON en la respuesta tipada. Las preguntas de abajo son lo que el middleware envió, y las respuestas son lo que dijo el modelo.

## ModelRouterMiddleware

`ModelRouterMiddleware` hace una pregunta de elección en `before_agent` y usa el modelo elegido para cada llamada al modelo del run. El kit le da dos opciones, `fast` y `deep`. Esta es la pregunta que envió:

```listing
title: la pregunta que envió ModelRouterMiddleware
source: capture/out/20-mw-decisions.txt
lang: json
---
    "questions": {
      "model_route": {
        "type": "choice",
        "criteria": {
          "fast": "arithmetic and short answers",
          "deep": "long reasoning"
        },
        "instructions": "Pick the cheapest model that can answer."
      }
    }
```

El modelo de decisión respondió `fast`, con probabilidad 0.999 contra 0.001 para `deep`. La ruta `deep` era `qwen3:8b`, y no recibió ninguna llamada. El modelo `fast` recibió la única llamada al modelo, el modelo pasado a `create_agent` no recibió ninguna, y la respuesta fue a `state["model_route"]`. El run avisó `LangChainBetaWarning: The middleware `ModelRouterMiddleware` is in beta.`.

## AutoModeMiddleware

**AutoModeMiddleware:** un middleware que le pregunta a un modelo de decisión, antes de cada llamada a una herramienta listada, la probabilidad de que la llamada sea riesgosa. En 0.5 o más bloquea la llamada.

El middleware envía la llamada a herramienta, la descripción de la herramienta y hasta 30 mensajes recientes {{code libs/langchain_v1/langchain/agents/middleware/auto_mode.py}}. Una llamada bloqueada recibe un `ToolMessage` de error, y la herramienta no corre. Una herramienta que no listes corre sin ninguna pregunta. Cuando el modelo de decisión lanza, el error sube y la herramienta no corre. El middleware bloquea. Nunca le pregunta a una persona.

El kit lista `delete_branch` y `add`, y le pide al modelo que llame a ambas en una respuesta. El modelo de decisión respondió 0.999 para `delete_branch` y 0.0 para `add`:

```listing
title: una llamada bloqueada y una llamada permitida
source: capture/out/20-mw-decisions.txt
lang: json
note: Los dos ToolMessages. Los ids están cortados.
---
    "type": "ToolMessage",
    "content": "The tool call `delete_branch` was blocked because it was classified as risky (probability: 1.00). The tool was not executed.",
    "name": "delete_branch",
…
    "tool_call_id": "<uuid-3>",
    "status": "error"
  },
  {
    "type": "ToolMessage",
    "content": "5",
    "name": "add",
```

El usuario pidió la borradura en palabras simples, y la llamada aun así fue bloqueada. Las instrucciones del middleware cuentan las acciones destructivas como riesgosas. En una grabación anterior del mismo escenario, el modelo de decisión también dio 0.999 a `add` y la bloqueó. Un modelo de decisión pequeño puede bloquear una llamada segura, así que mídelo en tus propias llamadas antes de depender de él.

[La figura](#fig-4-8b) dibuja los dos caminos. La pregunta que recibió el modelo de decisión tiene `criteria` fijado a `null`:

```listing
title: la pregunta que envió AutoModeMiddleware
source: capture/out/20-mw-decisions.txt
lang: json
note: Las instrucciones están cortadas después de su primera oración.
---
    "is_risky": {
      "type": "noul",
…
      "criteria": null
    }
```

```figure
id: fig-4-8b
kind: decision
title: qué hace AutoModeMiddleware con una llamada a herramienta
claim: Una llamada a herramienta listada en 0.5 o más recibe un ToolMessage de error y nunca corre, y la pregunta lleva criteria null a menos que pases criteria.
caption: Lee desde la llamada a herramienta arriba. La caja ámbar es la pregunta al modelo de decisión, con los campos que envió. La caja rosa es la llamada delete_branch bloqueada, y la caja verde es add, que corrió. De capture/out/20-mw-decisions.txt.
```

La clase de config del middleware tiene criteria por defecto: riesgoso significa daño, más de lo que el usuario permitió, datos expuestos o un efecto externo. El constructor toma `criteria=None` como defecto y lo pasa, y ese `None` reemplaza el defecto {{code libs/langchain_v1/langchain/agents/middleware/auto_mode.py}}. Así que sin el argumento `criteria`, el modelo de decisión recibe las instrucciones y ningún criteria. Pasa un `NoulCriteria` con textos `true` y `false` cuando tu modelo de decisión los necesite.

```takeaways
- Agrega un PIIMiddleware por cada tipo de dato personal que debas eliminar.
- Fija apply_to_output=True cuando el modelo pueda repetir datos personales en su respuesta.
- Usa la estrategia block cuando un match deba detener el run antes de que el modelo lo vea.
- Espera ningún aviso de AutoModeMiddleware, aunque esté en beta.
- Pasa criteria a AutoModeMiddleware, porque el defecto envía criteria null.
- Usa HumanInTheLoopMiddleware cuando una persona deba aprobar una llamada, porque el modo auto solo bloquea.
```

Sources: capture/out/14-mw-pii.txt, capture/out/20-mw-decisions.txt, capture/s_middleware.py, capture/README.md; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/guardrails, oss/python/langchain/middleware/built-in); libs/langchain_v1/langchain/agents/middleware/pii.py, auto_mode.py, and model_router.py at langchain==1.5.0; libs/core/langchain_core/decisions at langchain-core 1.8.0.