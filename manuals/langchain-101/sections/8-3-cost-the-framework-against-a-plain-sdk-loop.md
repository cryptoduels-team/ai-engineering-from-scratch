# Costo: el framework contra un bucle SDK plano

> `create_agent` agrega unos 5 ms por llamada a modelo y ningún token a un bucle plano, mientras Deep Agents y los threads planos largos cuestan mucho más.

Tu equipo tiene un bucle plano en el cliente `openai` que funciona. Alguien pregunta qué costaría LangChain antes de mudarse a él. La respuesta tiene varias partes: tiempo por llamada, tokens, bytes de petición, tiempo de import, disco, checkpoints y traces.

Al terminar esta sección puedes decir qué agrega cada capa del stack a una ejecución, y elegir dónde gastarlo.

## La hoja de costos

**Medimos** cada fila de esta tabla en una máquina, y la fila nombra la máquina y el conteo. El Mac es un Apple M1 Max con 10 cores y 64 GiB, compartido con otro trabajo. El guest del servidor x86 tiene 32 vCPU y 48 GiB. Las máquinas difieren, así que compara números dentro de una fila, nunca entre filas.

| Costo | Bucle plano | LangChain | Máquina y conteo | Sección |
|---|---|---|---|---|
| tiempo más allá del modelo en una ejecución de tres llamadas Qwen3 4B | 25.1 ms (1.3% de la ejecución) | 37.6 ms con `create_agent` (2.3%), 15.6 ms más en la misma ronda | el Mac, 40 ejecuciones cada uno | esta sección |
| prompt tokens de las tres llamadas de esa ejecución, en Qwen3 4B | 261, 300, 340 | los mismos | el Mac, 40 ejecuciones cada uno | esta sección |
| bytes de petición de esas tres llamadas, en Qwen3 4B | 679, 936, 1,199 | 696, 948, 1,206 | el Mac, 40 ejecuciones cada uno | esta sección |
| prompt tokens de una respuesta de una palabra, en Qwen3 8B | 28 | 28 con `create_agent`, 2,279 con `create_deep_agent` | el Mac, 3 ejecuciones cada uno | [7.4](#s-deep-agents-0-7) |
| imports, con bytecode escrito | 0.329 s para `openai` | 0.831 s para `create_agent` y `ChatOpenAI` | el Mac, 10 ejecuciones cada uno | [3.1](#s-install-and-the-package-map) |
| install | 14 paquetes, 26,356 KiB | 44 paquetes, 54,312 KiB | el Mac, una instalación cada uno | [3.1](#s-install-and-the-package-map) |
| una escritura de checkpoint en `PostgresSaver`, mediana de las últimas 10 de 5,000 steps | ninguno | 148.65 ms plano, 1.13 ms con `DeltaChannel` | el guest del servidor x86, una ejecución | [5.5](#s-context-engineering-and-summarization) |
| tiempo fuera del modelo de una ejecución de agente Qwen3 4B con tracing encendido, contra un grabador local | ninguno | 26.3 ms contra 17.7 ms con tracing apagado, 0.5% de la ejecución | el Mac, 60 ejecuciones intercalados cada uno | [7.6](#s-langsmith-tracing) |
| un hook de middleware, cada vez que corre | ninguno | 183 a 190 µs de hook de nodo, 45 a 50 µs de hook wrap, 0.2 a 0.5% de una ejecución real de Qwen3 4B | el guest del servidor x86 bajo carga 14 a 25, 20 ejecuciones por celda | esta sección |

El resto de esta sección da las grabaciones detrás de las tres primeras filas y la última, que ninguna otra sección cubre. [La sección 9.7](#s-workers-the-advisory-lock-and-cost) precia una conversación de soporte entera desde tokens medidos: $0.61 por 1,000 conversaciones en Claude Haiku 5.5.

## Tiempo por ejecución

La tarea de la grabación es una pregunta que necesita dos herramientas, `add` y luego `multiply`, y tres llamadas a modelo. Ocho programas la corrieron contra Qwen3 4B en Ollama, cinco por la path `/v1` y tres por la path nativa. Un proxy cronometró cada llamada a modelo. Cada ejecución dio la respuesta correcta, y cada programa llamó las mismas herramientas con los mismos argumentos.

**Tiempo fuera del modelo:** el wall time de una ejecución menos el tiempo de sus llamadas a modelo en el proxy. También sostiene el cliente HTTP y el salto del proxy, así que un bucle plano también tiene algo.

- **bucle `openai` plano**: el cliente `openai`, una lista de mensajes y un bucle sobre las llamadas a herramienta.
- **bucle `ChatOpenAI.bind_tools`**: el mismo bucle, con el modelo de `langchain-openai` en lugar del cliente.
- **`create_agent`**: el agente con `ChatOpenAI` y las dos herramientas.
- **`create_agent` con `InMemorySaver`**: el mismo agente con un checkpointer y un thread.
- **`StateGraph` armado a mano**: un nodo de modelo, un `ToolNode` y `tools_condition`, el mismo grafo que `create_agent` escrito a mano.
- **programas nativos**: un bucle `ollama` plano, `create_agent` con `ChatOllama`, y el `StateGraph` armado a mano con `ChatOllama`, todos en `/api/chat`.

```figure
id: fig-8-3
kind: chart
title: tiempo más allá del modelo en un run de tres llamadas Qwen3 4B
claim: En un run de 1.8 s, create_agent gastó 37.6 ms fuera del modelo contra 25.1 ms de un bucle openai, y un StateGraph a mano 36.7 ms.
caption: Cada punto es un run en el Mac, 40 por programa, en rondas mezcladas, y la línea negra es la mediana. De capture/lab/summary/overhead-mac-real.json.
```

**Medimos** 40 ejecuciones de cada programa en el Mac, en 40 rondas mezcladas después de 2 rondas de warm-up. [La figura](#fig-8-3) muestra cada ejecución. Cada ejecución dio 20 después de `add(2, 3)` y `multiply(5, 4)`. El tiempo mediano fuera del modelo fue 25.1 ms para el bucle plano y 29.3 ms para el bucle `bind_tools`. Fue 37.6 ms para `create_agent`, 37.6 ms con `InMemorySaver` y 36.7 ms para el `StateGraph` armado a mano. Contra el bucle plano en la misma ronda, agregaron 6.6, 15.6, 12.2 y 11.5 ms.

En la path nativa, el bucle `ollama` plano gastó 11.7 ms fuera del modelo. `create_agent` con `ChatOllama` gastó 29.0 ms, 13.0 ms más, y el `StateGraph` 22.2 ms, 7.8 ms más.

Por llamada a modelo, la capa del agente agrega unos 4 a 5 ms, y 3 ms de CPU. En la path `/v1`, el tiempo fuera del modelo fue 1.3 a 2.3% de una ejecución de 1.7 a 2.0 s. El tiempo del modelo se movió de 1.2 s a 3.7 s por ejecución con la otra carga en la máquina. Así que compara el tiempo fuera del modelo, no el wall time.

## Tokens y bytes de petición

Un framework podría agregar tokens: un system prompt propio, campos extra de herramienta o un schema. `create_agent` no agrega ninguno. **Medimos** el usage que devolvió Ollama por cada llamada, a través de un proxy que registró cada petición, 40 ejecuciones por programa. Cada ejecución de un programa tenía las mismas tres llamadas:

| Llamada | Bucle plano: bytes, prompt tokens, completion tokens | `create_agent`: bytes, prompt tokens, completion tokens |
|---|---|---|
| 1 | 679, 261, 25 | 696, 261, 25 |
| 2 | 936, 300, 25 | 948, 300, 25 |
| 3 | 1,199, 340, 3 | 1,206, 340, 3 |

Los tokens fueron los mismos para los dos programas, llamada por llamada. La petición de `create_agent` fue 7 a 17 bytes más larga en cada llamada.

**Capturamos** los bodies raw de las peticiones de los dos programas en el proxy, 5 ejecuciones cada uno, y los comparamos llamada por llamada. Cada byte de la diferencia está en este ledger:

```listing
title: los bytes que create_agent agrega a cada petición
source: capture/lab/last-two-mac/03-request-body-diff.txt
lang: text
note: Cortado al ledger de cada petición. Los otros bytes son las mismas claves y valores en otro orden.
---
### request 1: a_plain_openai (679 B) vs c_create_agent (696 B), round 1, raw bodies as sent
…
  +15 B  "stream":false added
  +2 B  "temperature":0 -> "temperature":0.0
  ledger sum +17 B; measured +17 B
### request 2: a_plain_openai (936 B) vs c_create_agent (948 B), round 1, raw bodies as sent
…
  +15 B  "stream":false added
  +2 B  "temperature":0 -> "temperature":0.0
  +2 B  assistant turn 1: "content":"" -> "content":null
  +3 B  assistant turn 1: arguments {"a":2,"b":3} -> {"a": 2, "b": 3}
  -10 B  assistant turn 1: "index":0 dropped
  ledger sum +12 B; measured +12 B
### request 3: a_plain_openai (1199 B) vs c_create_agent (1206 B), round 1, raw bodies as sent
…
  +2 B  assistant turn 2: "content":"" -> "content":null
  +3 B  assistant turn 2: arguments {"a":5,"b":4} -> {"a": 5, "b": 4}
  -10 B  assistant turn 2: "index":0 dropped
  ledger sum +7 B; measured +7 B
```

`ChatOpenAI` agrega `"stream": false` y escribe la temperatura como float, 17 bytes en cada llamada. Por cada llamada a herramienta anterior en el historial, envía `"content": null` donde el bucle plano repetía el string vacío de Ollama. Escribe los argumentos de nuevo con espacios, y deja fuera el `"index": 0` que el bucle plano copió de `model_dump()`. Eso son 5 bytes menos por turno. Los schemas de herramienta son iguales como JSON pero no como bytes: `create_agent` escribe `"type": "object"` tras `"required"`, y `"content"` antes de `"role"` en cada mensaje.

Los headers difieren en dos campos. Los programas de LangChain envían `x-stainless-raw-response: true`, porque `ChatOpenAI` llama al cliente a través de `with_raw_response` {{code libs/partners/openai/langchain_openai/chat_models/base.py}}. En las peticiones registradas tampoco tenían `x-stainless-read-timeout`, que sí envió el bucle plano.

La harness de Deep Agents es la excepción. En Qwen3 8B, `create_deep_agent` envió 2,075 a 2,251 prompt tokens más en cada llamada que un bucle plano. Eso fueron 81.4 veces los tokens de una respuesta de una palabra, 10.0 veces para dos llamadas a herramienta, y 9.1 veces para archivos. [La sección 7.4](#s-deep-agents-0-7) y [la figura](#fig-7-4) muestran cada llamada. Paga esos tokens solo cuando uses la planificación, los archivos o los subagentes.

La suite de tareas de [la sección 1.2](#s-do-you-need-langchain) da la misma imagen a escala. El deep agent envió 3.6 a 4.3 veces los prompt tokens del bucle plano. En Claude Haiku 5.5 eso fueron unos 3,570 más por llamada. El prompt caching cambia la cuenta. En Claude el deep agent costó 1.16 a 1.24 veces el bucle plano, y 3.10 a 3.14 veces a precio de lista sin cache.

## Imports y disco

El costo de un arranque de proceso importa para una herramienta CLI, una ejecución de prueba y un handler serverless. [La sección 3.1](#s-install-and-the-package-map) da los tiempos de import con [la figura](#fig-3-1b). Con bytecode ya escrito, los imports de `create_agent` y `ChatOpenAI` tomaron 0.831 s en la mediana, contra 0.329 s de `import openai`. En el primer arranque sin bytecode, tomaron 2.64 s contra 1.064 s. La instalación es de unos el doble de tamaño: 54,312 KiB contra 26,356 KiB.

## Checkpoints

Un checkpointer escribe el estado entero en cada step, a menos que un canal guarde solo el cambio. [La sección 5.5](#s-context-engineering-and-summarization) da la grabación con [la figura](#fig-5-5b). En `PostgresSaver` con una lista de mensajes plana, la mediana de las últimas 10 escrituras fue 2.88 ms a 10 steps. A 5,000 steps fue 148.65 ms.

Un thread de 5,000 steps sostuvo 7,289 MB. Con `DeltaChannel`, la escritura se quedó cerca de 1.1 ms, y el thread sostuvo 81 MB con un snapshot cada 100 steps. Resume threads largos, y mide el conteo de steps de tus propios threads.

## Tracing

Registrar trazas tiene un costo durante cada ejecución y otro al salir. [La sección 7.6](#s-langsmith-tracing) muestra ambos en [la figura](#fig-7-6). Con un receptor local de respuesta inmediata, las trazas añadieron 7.4 ms a una ejecución de 1.6 s con Qwen3 4B. En seis de siete procesos, la primera ejecución con trazas consumió entre 83 y 243 ms fuera del modelo. Si el receptor fallaba, la salida se retrasaba entre 10 y 17 s. Si dejaba de responder, el proceso seguía activo.

[La sección 9.4](#s-opentelemetry-spans-with-langsmith-off) tracea un servicio con sus propios spans de OpenTelemetry. Con `LANGSMITH_TRACING` false o sin fijar, un grabador no recibió ninguna petición.

## Hooks de middleware

Cada hook de middleware añade un nodo al grafo o un wrapper alrededor de una llamada, como muestra [la sección 4.5](#s-middleware-hooks-and-their-order). Un hook de nodo, como `before_model`, agrega un step del bucle cada vez que corre. Un hook wrap, como `wrap_model_call`, agrega una llamada a función y ningún nodo.

**Medimos** el costo en el guest del servidor x86 con Qwen3 4B en Ollama. El tiempo de framework es el wall time menos el tiempo dentro de la llamada a modelo. Una ejecución de dos llamadas a modelo y una llamada a herramienta tomó 2.61 s, de los cuales 5.88 ms fueron de framework. Las celdas tenían 1, 10 o 20 middlewares, 20 ejecuciones cronometradas cada una en rondas mezcladas. Cada ejecución dio la respuesta correcta, y los middlewares no hicieron nada. El costo por llamada a hook es la pendiente de la mediana sobre el conteo de middlewares, dividida entre las llamadas de ese hook.

| Hook | Llamadas en una ejecución | Costo de cada llamada | Tiempo de framework con 20 middlewares | Nodos del grafo con 20 |
|---|---|---|---|---|
| `before_model` | 2 | 183 µs | 13.2 ms | 24 |
| `after_model` | 2 | 190 µs | 13.5 ms | 24 |
| `before_agent` | 1 | 187 µs | 9.6 ms | 24 |
| `wrap_model_call` | 2 | 45 µs | 7.7 ms | 4 |
| `wrap_tool_call` | 1 | 50 µs | 6.9 ms | 4 |

La proporción de framework de la ejecución fue 0.2% sin middleware y 0.5% con 20 hooks de nodo. El load average fue 14 a 25, porque Ollama usó cada core. Así que lee las proporciones y la razón de hooks de nodo a hooks wrap, no los microsegundos.

**Medimos** nueve setups de middleware integrado del mismo modo en el guest del servidor x86 con Qwen3 4B, 20 ejecuciones por celda. Siete sostuvieron un middleware, una sostuvo cinco instancias de `PIIMiddleware`, y una sostuvo un stack de cinco. Ninguno actuó: sin retry, sin límite alcanzado, sin resumen, sin interrupt.

| Middleware, como está configurado | Agregado a una ejecución | Nodos del grafo |
|---|---|---|
| `ToolRetryMiddleware()` | 0.14 ms | 4 |
| `ModelRetryMiddleware()` | 0.15 ms | 4 |
| `SummarizationMiddleware` con un trigger que nunca se dispara | 0.36 ms | 5 |
| `ToolCallLimitMiddleware(run_limit=1000)` | 0.75 ms | 5 |
| `HumanInTheLoopMiddleware` sin interrupt para la herramienta que corrió | 0.86 ms | 5 |
| `ModelCallLimitMiddleware(run_limit=1000)` | 1.30 ms | 6 |
| `PIIMiddleware("email", strategy="redact")` | 1.36 ms | 6 |
| cinco instancias `PIIMiddleware`, una por tipo | 4.77 ms | 14 |
| un stack de summarization, PII, un límite de llamadas a modelo, tool retry y revisión | 3.39 ms | 10 |

El costo sigue al conteo de nodos. Los reintentos envuelven llamadas y agregan menos de 0.2 ms, y cada middleware con un nodo agrega 0.4 a 1.4 ms. Las cinco instancias de PII agregaron 4.8 ms a una ejecución de 2.64 s de Qwen3 4B, 0.4%. Así que elige middleware por lo que hace, y mantén los hooks de nodo fuera de un bucle de miles de llamadas rápidas.

```takeaways
- Presupuesta unos 5 ms por llamada a modelo para create_agent más allá del modelo, menos del 3%.
- Espera los mismos prompt tokens de create_agent que de tu bucle plano.
- Elige Deep Agents por sus herramientas, y enciende prompt caching, porque cada llamada lleva miles de tokens más.
- Usa DeltaChannel o summarization cuando un thread corra a miles de steps.
- Cuenta el tiempo de import en todo proceso de vida corta, como una herramienta CLI o un handler.
- Llama wait_for_all_tracers() antes de que salga un proceso tracado.
- Prefiere un hook wrap a un hook de nodo cuando un middleware corra en cada llamada.
```

Sources: capture/lab/summary/overhead-mac-real.json, capture/lab/T01-overhead-mac-real/01-runs.jsonl, capture/lab/T01-overhead-mac-real/t01_real.py, capture/lab/T01-overhead-mac-real/mr_common.py, capture/lab/last-two-mac/02-request-bodies.jsonl, capture/lab/last-two-mac/03-request-body-diff.txt, capture/lab/last-two-mac/lt2_body_diff.py, capture/lab/last-two-mac/lt2_diff.py, capture/lab/last-two-mac/lt_common.py; capture/lab/bench/summary-mac.json, capture/lab/bench/runs/main.jsonl, capture/lab/bench/runs/cost-ledger.jsonl; capture/lab/summary/import-times-mac.json, capture/lab/summary/install-size-mac.json, capture/lab/summary/tokens-mac.json, capture/lab/summary/checkpoint-cost-x86.json, capture/lab/summary/tracing-mac-real.json; capture/lab/summary/middleware-x86.json, capture/lab/T11-middleware-cost-x86/01-cost.jsonl, capture/lab/T11-middleware-cost-x86/t11_real.py; capture/lab/summary/middleware-mac.json; libs/partners/openai/langchain_openai/chat_models/base.py at langchain-openai 1.8.0.