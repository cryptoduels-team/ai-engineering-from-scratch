# ¿Necesitas LangChain? Cuatro harnesses sobre una suite de tareas

> Tres harnesses dieron runs idénticos en 60 de 60 tareas locales, Claude pasó cada tarea que ejecutó, y solo el deep agent en modelos locales pequeños perdió tareas.

Tienes un bucle de herramientas de unas 40 líneas alrededor de un SDK de proveedor, y funciona. Un compañero quiere moverlo a `create_agent`, y otra persona quiere Deep Agents. Los dos dicen que el agente va a mejorar. Nadie tiene un número, porque nadie corrió las mismas tareas por cada opción.

Nosotros sí. Al terminar esta sección puedes decir qué cambia una harness en un run de agente y qué no cambia. También puedes elegir entre un bucle plano, `create_agent`, un `StateGraph` hecho a mano y Deep Agents a partir de tasas de aprobación, tiempo, tokens y dólares medidos.

## La posición

- **La harness no decide la calidad. El modelo sí.** Un bucle plano, `create_agent` y un `StateGraph` hecho a mano dieron el mismo resultado en cada tarea que compartieron, en dos modelos.
- **Al modelo frontier no le importa qué harness lo ejecuta.** Claude Haiku 5.5 pasó 99 de 99 tareas con un bucle plano y 99 de 99 como deep agent.
- **A un modelo local pequeño sí le importa, y Deep Agents es la harness que lo lastima.** Qwen3 4B pasó 70 de 99 con un bucle plano y 55 de 99 como deep agent.
- **El tiempo del framework es ruido al lado del modelo.** Su mediana fue de 5 a 91 ms por tarea en todos los modelos y harnesses. La primera gráfica muestra solo Qwen3 4B y Haiku, donde las medianas van de 6 a 67 ms. Tomó menos del 1.7% del tiempo de la tarea en cada celda.
- **Elige una harness por lo que hace alrededor del modelo.** La persistencia, el streaming, las aprobaciones y las herramientas de planificación son las razones. La calidad no es una de ellas.

## La suite: 99 tareas, y checkers que leen estado

**Suite de tareas:** las 99 tareas del bench kit, en cinco familias de 20, una de las cuales tiene 19. Cada tarea le da al agente un conjunto de herramientas y uno o más turnos de usuario. Un checker luego lee lo que las herramientas cambiaron.

| Familia | Tareas | Herramientas que recibe el agente | Lo que lee el checker |
|---|---|---|---|
| chain | 20 | lookup de ítems, tipo de cambio, tarifa de transportista, conversión de unidades, calculadora, `submit_answer` | los lookups hechos con el ítem correcto, y el número enviado |
| sql | 19 | listar tablas, describir, un `SELECT` de solo lectura, calculadora, `submit_answer` | la herramienta de consulta usada, un hash de la base de datos que no cambió, y la respuesta |
| retrieval | 20 | búsqueda por palabra clave sobre 26 documentos locales, leer un documento, `submit_answer` | el documento de respaldo abierto, y la respuesta |
| files | 20 | listar, leer, escribir, renombrar y borrar en una carpeta de tarea | cada archivo de la carpeta, byte por byte, después del run |
| multiturn | 20 | un store de notas con set, get, delete y list, una calculadora, un tipo de cambio | cada clave y valor en el store después del último turno, y la respuesta cuando se pide una |

Las tareas se generan a partir de datos fijos: un catálogo de 12 ítems, una tienda SQLite con 240 órdenes y un conjunto de documentos inventados. Un script comprueba que la secuencia correcta de llamadas a herramientas pasa cada tarea, y que un agente sin llamadas a herramientas falla todas.

Quitamos una tarea, `sql19`, de cada tabla de este manual. Pregunta cuál categoría tiene más productos, y dos categorías tienen 5 cada una. El checker aceptó solo una de ellas, así que una respuesta correcta podía fallar.

Un checker que solo lee el texto final aprobaría runs que hicieron lo equivocado. En la tarea `multi13`, el usuario da tres números en tres turnos y pide que su suma por 3 quede en las notas. Qwen3 8B dijo que guardó el resultado:

```listing
title: un run que dice que guardó el resultado, y el store después de él
source: capture/lab/bench/runs/main.jsonl
lang: json
note: Una fila de Qwen3 8B con el bucle plano, cortada al resultado, las llamadas a herramientas, el texto final y el store. El valor esperado es 150.
---
{"run_id": "724bfc7f", "tag": "main", "ts": "2026-11-14T22:54:10", "task_id": "multi13", "family": "multiturn", "harness": "plain", "model": "qwen3:8b", …"passed": false, …"checks": {"kv_state": false}, "category": "wrong_final_state", …"tool_seq": ["kv_set"], "final_text": "The result has been saved under the key 'result' in your notes.", …"final_state": {"result": "129"}}
```

La suma de 17, 25 y 8 es 50, y el resultado es 150. El modelo guardó 129. Su respuesta es verdadera sobre la acción y falsa sobre el valor, y solo el store lo muestra.

**Aprobación:** los checks de una tarea se sostienen al final del run. Una pregunta cuenta como respondida cuando `submit_answer` recibió el valor correcto. También cuenta cuando el texto final contiene el valor y ninguna llamada a herramienta está escrita como texto.

**Aprobación estricta:** una aprobación donde la respuesta también vino por `submit_answer`. Qwen3 4B con el bucle plano pasó 70 de 99 tareas y 20 de forma estricta. A menudo escribía el número correcto en la respuesta y nunca llamó a la herramienta. Claude Haiku 5.5 la llamó todas las veces.

## Cuatro harnesses, un prompt

Cada harness recibió el mismo system prompt, las mismas herramientas y un límite de 10 llamadas a modelo por turno de usuario.

- **Bucle plano:** nuestro propio bucle sobre `bind_tools`. Llama al modelo, ejecuta cada llamada a herramienta, agrega un `ToolMessage` y se detiene cuando el modelo no pide ninguna herramienta. Son 27 líneas en el kit.
- **`create_agent`:** el agente de `langchain` 1.5.0 con `InMemorySaver`.
- **`StateGraph` hecho a mano:** un nodo de modelo, un `ToolNode` y `tools_condition` de `langgraph` 1.2.22, con `InMemorySaver`. Es el grafo que `create_agent` construye, escrito a mano.
- **Deep agent:** `create_deep_agent` de `deepagents` 0.7.38 con su backend por defecto y nuestras herramientas. Agrega herramientas de archivos, una herramienta `task` y su stack de middleware, como muestra [la sección 7.4](#s-deep-agents-0-7).

Los modelos locales corrieron en Ollama con temperature 0 y seed 42. Claude no toma temperature para estos modelos, así que el kit no envió ninguna y corrió cada tarea una vez. En Claude, el bucle plano marcó su system prompt para el prompt cache. El deep agent agrega un middleware de caché propio.

## Resultados

**Medimos** cada fila en el Mac. Los modelos locales corrieron en Ollama allí, y Claude corrió a través de la API de Anthropic desde el mismo Mac. Qwen3 4B, Qwen3 8B y Claude Haiku 5.5 corrieron las 99 tareas. Los otros modelos corrieron un subconjunto estratificado de 30 tareas, seis de cada familia. Cada celda es un run por tarea, y el intervalo es un intervalo Wilson del 95%.

```figure
id: fig-1-2
kind: chart
title: el resultado de cada tarea, para cada modelo y harness
claim: Las filas de bucle plano, create_agent y StateGraph coinciden tarea por tarea, Claude pasa todo en ambas harnesses, y el deep agent pierde tareas solo en modelos locales.
caption: Cada columna es una tarea, agrupada por familia, y cada fila es un modelo y una harness. Un cuadrado relleno es una aprobación en el color de la capa de la harness, y un cuadrado rosa es un fallo. Las filas con 30 tareas corrieron el subconjunto, así que sus otras columnas están en blanco. De capture/lab/bench/summary-mac.json.
```

| Modelo | Tareas | Bucle plano | `create_agent` | `StateGraph` | Deep agent |
|---|---|---|---|---|---|
| Claude Haiku 5.5 | 99 | 99, 0.96 a 1.00 | no corrido | no corrido | 99, 0.96 a 1.00 |
| Qwen3 8B | 99 | 74, 0.65 a 0.82 | no corrido | no corrido | 58, 0.49 a 0.68 |
| Qwen3 4B | 99 | 70, 0.61 a 0.79 | no corrido | no corrido | 55, 0.46 a 0.65 |
| Claude Sonnet 5.5 | 30 | 30, 0.89 a 1.00 | no corrido | no corrido | 30, 0.89 a 1.00 |
| gpt-oss 20B | 30 | 28, 0.79 a 0.98 | no corrido | no corrido | 24, 0.63 a 0.91 |
| Qwen3 14B | 30 | 26, 0.70 a 0.95 | no corrido | no corrido | 24, 0.63 a 0.91 |
| Qwen3 4B | 30 | 23, 0.59 a 0.88 | 23 | 23 | 13, 0.27 a 0.61 |
| Qwen3 8B | 30 | 18, 0.42 a 0.75 | 18 | 18 | 16, 0.36 a 0.70 |
| Qwen3 30B-A3B, thinking activado | 30 | 15, 0.33 a 0.67 | no corrido | no corrido | 15, 0.33 a 0.67 |

### Tres harnesses, un conjunto de requests

En Qwen3 4B y Qwen3 8B, el bucle plano, `create_agent` y el `StateGraph` dieron el mismo resultado en 30 de 30 tareas cada uno. También dieron el mismo texto final, las mismas llamadas a herramientas y los mismos conteos de tokens. El kit guardó los prompt tokens de cada llamada para 42 de esos pares de tareas, y las 198 llamadas coincidieron.

Con decoding greedy, la misma salida significa que el modelo vio el mismo request. Así que `create_agent` y LangGraph no agregan un prompt oculto, ni una herramienta extra, ni un reordenamiento. [La sección 8.3](#s-cost-the-framework-against-a-plain-sdk-loop) encontró los mismos prompt tokens con un proxy.

### Deep Agents: igual en Claude, peor en modelos pequeños

En Claude Haiku 5.5 el bucle plano y el deep agent coincidieron en 99 de 99 tareas. En Claude Sonnet 5.5 coincidieron en 30 de 30. La suite no puede separarlos allí, porque ambos pasan todo.

En Qwen3 4B coincidieron en 42 de 99 tareas. El bucle plano solo pasó 36, y el deep agent solo pasó 21. En Qwen3 8B coincidieron en 73, con 21 y 5. Toda la pérdida está en dos familias:

| Familia | Qwen3 4B plano | Qwen3 4B deep | Qwen3 8B plano | Qwen3 8B deep |
|---|---|---|---|---|
| files | 16 de 20 | 2 de 20 | 17 de 20 | 5 de 20 |
| retrieval | 15 de 20 | 7 de 20 | 13 de 20 | 6 de 20 |
| las otras 59 tareas | 39 | 46 | 44 | 47 |

La pérdida de archivos viene del backend por defecto de Deep Agents, cuyas herramientas de archivos escriben en el estado del agente y no en el disco. [La sección 7.4](#s-deep-agents-0-7) muestra cada uno de esos runs. En retrieval, el deep agent 4B respondió 6 de 20 preguntas sin llamada a herramienta y dijo que no tenía acceso a los datos. El bucle plano no lo hizo en ninguna. En las otras 59 tareas el deep agent pasó más: 46 contra 39 en Qwen3 4B, y 47 contra 44 en Qwen3 8B.

### Tres settings más y el Claude Agent SDK

Corrimos más variantes después del primer bench. [La sección 7.4](#s-deep-agents-0-7) da los detalles. Un perfil de harness oculta las herramientas de archivos integradas. Dej al deep agent en Qwen3 4B en 55 de 99. Subió el deep agent en Qwen3 8B de 58 a 63. El bucle plano pasó 70 y 74. 

La herramienta eval de `langchain-quickjs` no dio ganancia en cuatro modelos. [La sección 4.6](#s-the-built-in-middleware) mide un middleware grader.

**Medimos** el Claude Agent SDK 0.2.182, con su Claude Code CLI 2.1.325 incluido, contra el deep agent en el subconjunto de 30 tareas. Ambos corrieron Claude Haiku 5.5 en el Mac con las mismas cinco herramientas de tarea, un run por tarea. El SDK recibió las herramientas a través de un servidor MCP in-process. [La figura](#fig-1-2c) muestra los dos.

```figure
id: fig-1-2c
kind: chart
title: el Claude Agent SDK y Deep Agents sobre las mismas 30 tareas
claim: Ambas harnesses pasaron 30 de 30 tareas en Haiku, y el SDK leyó 9.3k input tokens por tarea contra 23.7k del deep agent.
caption: Las filas de arriba dan el conteo de aprobaciones, las llamadas a modelo medianas, los input tokens medianos y los dólares de las 30 tareas. Cada punto de abajo es una tarea. Los conteos son como cada harness los reportó. De capture/lab/summary/multiagent-mac.json.
```

Las dos harnesses dieron el mismo resultado en 30 de 30 tareas, así que la suite no puede rankearlas por calidad. Las 30 tareas costaron $0.0168 como deep agent y $0.0139 con el SDK, usando el costo que cada una reportó.

### El modelo pone la puntuación

En el subconjunto de 30 tareas con el bucle plano, los cinco modelos locales pasaron de 15 a 28 tareas, y ambos modelos Claude pasaron 30. En un modelo, las tres harnesses planas movieron la puntuación en 0 tareas. Gasta tu esfuerzo en el modelo antes que en la harness.

El tamaño del modelo solo no ordena los modelos locales. Qwen3 4B Instruct pasó 23 del subconjunto y Qwen3 8B pasó 18, pero en las 99 tareas pasaron 70 y 74. Sus intervalos se solapan. Qwen3 30B-A3B corrió con thinking activado, y escribió una llamada a herramienta como texto en 10 de sus 15 fallos del bucle plano.

## Tiempo y tokens

**Tiempo de framework:** el wall time de una tarea menos el tiempo dentro de las llamadas al modelo y las funciones de herramienta. Contiene el bucle, el grafo, el checkpointer y el middleware.

**Medimos** el tiempo de framework de cada tarea en el Mac. [La figura](#fig-1-2b) muestra cada tarea.

```figure
id: fig-1-2b
kind: chart
title: el tiempo fuera del modelo, y los prompt tokens de un deep agent
claim: El framework tomó de 6 a 67 ms por tarea en la mediana contra segundos de tiempo de modelo, y un deep agent envió de 3.6 a 4.3 veces los tokens.
caption: A la izquierda, cada punto es una tarea, en escala log, y la línea negra es la mediana. A la derecha, cada punto es una tarea: los prompt tokens del deep agent sobre los del bucle plano. La línea negra es la razón de las sumas. De capture/lab/bench/summary-mac.json.
```

En el subconjunto de 30 tareas con Qwen3 4B, el bucle plano tomó 6.2 ms en la mediana y `create_agent` 22.5 ms. El `StateGraph` tomó 18.5 ms, y el deep agent 55.2 ms. El modelo tomó 9.7 s por tarea para el bucle plano. Con Claude Haiku 5.5 en 99 tareas, la mediana fue de 8.4 ms plano y 66.5 ms deep, contra 5.0 s de tiempo de modelo.

Como parte del wall time, el framework tomó menos del 0.5% en cada celda local. En Claude tomó 0.24% para el bucle plano y 1.43% para el deep agent, porque un modelo hospedado responde más rápido. En Claude Sonnet 5.5 la mediana del deep agent fue de 90.8 ms. En 498 llamadas a modelo, el deep agent en Haiku gastó unos 14 ms más por llamada que el bucle plano.

El deep agent envió más tokens en cada modelo. Sobre las tareas que ambas harnesses corrieron, envió de 3.6 a 4.3 veces los prompt tokens del bucle plano. La causa son los schemas de sus propias herramientas en cada llamada. En Qwen3 4B y 8B, gpt-oss y Claude, su conteo mediano de llamadas coincidió con el bucle plano: 4 en local y 5 en Claude. En Qwen3 14B el bucle plano hizo 5 y el deep agent 4. En el modelo 30B el bucle plano hizo 3.5 y el deep agent 4.

En un modelo local esos tokens cuestan tiempo. En Qwen3 4B la tarea mediana tomó 22.6 s como deep agent y 9.1 s con el bucle plano.

## Costo

**Medimos** los dólares de cada llamada a Claude a partir del usage que devolvió la API, a los precios de lista del 2026-11-14. Claude Haiku 5.5 cuesta $0.10 por millón de input tokens y $0.50 por millón de output tokens. Claude Sonnet 5.5 cuesta $2 y $10.

| Modelo y harness | Tareas | Facturado | Por tarea | A precio de lista sin caché |
|---|---|---|---|---|
| Claude Haiku 5.5, bucle plano | 99 | $0.045 | $0.00045 | $0.085 |
| Claude Haiku 5.5, deep agent | 99 | $0.052 | $0.00053 | $0.264 |
| Claude Sonnet 5.5, bucle plano | 30 | $0.263 | $0.0088 | $0.507 |
| Claude Sonnet 5.5, deep agent | 30 | $0.327 | $0.0109 | $1.591 |

El prompt caching cierra la mayor parte de la brecha de tokens. El deep agent costó 1.16 veces el bucle plano en Haiku y 1.24 veces en Sonnet. A precio de lista sin caché, costaría 3.10 y 3.14 veces. [La sección 7.4](#s-deep-agents-0-7) muestra cada tarea.

Todo el bench costó $0.93 en 2,589 llamadas a la API. Las evals de [la sección 9.6](#s-evals-that-check-state) agregaron 64 llamadas a Claude por $0.011. El segundo bench agregó 370 llamadas por $0.069, y los runs multi-agente de [la sección 6.7](#s-subgraphs-and-multi-agent-patterns) agregaron 1,518 llamadas por $0.150.

### Lo que dice la tabla de docs sobre los modelos

La página de models de Deep Agents muestra puntuaciones de una suite de eval para 13 modelos {{docs oss/python/deepagents/models}}. Leímos la página el 2026-11-15 y conservamos sus números. No corrimos estos modelos. La tabla muestra tres de las siete columnas.

| Modelo | Overall | Tool use | File operations | CI runs en la fila |
|---|---|---|---|---|
| `google_genai:gemini-3.6-flash` | 0.82 | 0.90 | 1.00 | 2 |
| `openai:gpt-5.4` | 0.18 | 0.18 | 1.00 | 3 |
| `openai:gpt-5.5` | 0.80 | 0.84 | 0.92 | 2 |
| `anthropic:claude-opus-4-6` | 0.26 | 0.26 | 0.92 | 3 |
| `anthropic:claude-opus-4-7` | 0.80 | 0.82 | 1.00 | 1 |
| `baseten:moonshotai/Kimi-K2.6` | 0.79 | 0.84 | 0.92 | 1 |
| `baseten:zai-org/GLM-5` | 0.77 | 0.89 | 1.00 | 2 |
| `fireworks:accounts/fireworks/models/glm-5p1` | 0.81 | 0.87 | 1.00 | 1 |
| `fireworks:accounts/fireworks/models/minimax-m2p7` | 0.79 | 0.85 | 1.00 | 1 |
| `ollama:minimax-m2.7:cloud` | 0.73 | 0.82 | 0.92 | 2 |
| `openrouter:deepseek/deepseek-v4-flash` | 0.81 | 0.90 | 1.00 | 1 |
| `openrouter:minimax/minimax-m2.7` | 0.80 | 0.89 | 0.92 | 1 |
| `openrouter:z-ai/glm-5.1` | 0.89 | 0.89 | 0.92 | 5 |

Ninguna fila es un modelo local de 20B parámetros o menos. Así que la página no puede decirte cómo se comporta un modelo más pequeño. Siete filas mezclan celdas de dos a cinco CI runs distintos. 

Siete filas no tienen puntuación de memoria. Dos filas son raras: `openai:gpt-5.4` y `anthropic:claude-opus-4-6`. Sus puntuaciones overall, 0.18 y 0.26, igualan sus puntuaciones de tool use. Sus celdas de file operations, retrieval y summarization son de 0.92 a 1.00. 

El registro lo anota como conflicto D137. Lee la página como un ranking de modelos grandes hospedados en una suite, y corre tus propias tareas para cualquier otra cosa.

## Cuál usar

| Tu situación | Elige | El número detrás |
|---|---|---|
| Una llamada a modelo, sin herramientas, sin estado | el SDK del proveedor | ninguna harness tiene nada que agregar |
| Un bucle de herramientas en un proceso, sin pausa, sin reanudación, sin historial entre reinicios | un bucle plano | mismo resultado, tokens y texto que `create_agent` en 60 de 60 tareas, y 6 ms por tarea |
| Necesitas un checkpointer, streaming modes, aprobaciones o middleware | `create_agent` | mismos requests que el bucle plano, 12 a 16 ms más por tarea, 0.20% a 0.25% del tiempo de la tarea |
| Necesitas ramas, nodos paralelos o subgrafos | un `StateGraph` hecho a mano | los mismos requests que `create_agent` en la forma del bucle, y 18.5 ms por tarea |
| Un modelo frontier con prompt caching, y quieres herramientas de archivos y subagentes | Deep Agents | 99 de 99 en Haiku, 30 de 30 en Sonnet, 1.16 a 1.24 veces los dólares |
| Un modelo local en Ollama | un bucle plano o `create_agent`, nunca el deep agent por defecto | 15 y 16 menos de 99 en Qwen3 4B y 8B, 2 a 4 menos de 30 en 14B y 20B |
| Un modelo frontier, y quieres el bucle de herramientas de Claude sin framework | el Claude Agent SDK | 30 de 30 en Haiku, 9.3k input tokens medianos contra 23.7k del deep agent |
| Quieres una mejor puntuación | un mejor modelo | 15 a 30 de 30 entre modelos, y 0 entre las tres harnesses planas |

La Parte 2 muestra qué te da `create_agent` por esos milisegundos: el bucle de superstep, los checkpoints y los streams. [La Parte 9](#p-9) pone `create_agent` en un servicio con aprobaciones, un checkpointer de Postgres y spans, sobre tres modelos reales.

## Lo que esta suite no puede decirte

Las filas de Claude están en el techo. Una suite que ambos modelos Claude pasan completa no puede rankearlos, y no puede mostrar un efecto de harness de unos pocos puntos porcentuales en ellos. Una suite más difícil sí. No corrimos una, para mantener el gasto de API pequeño.

Cada tarea de Claude corrió una vez, con el sampling por defecto de la API. Cada tarea local también corrió una vez, y [la nota de método](#s-ref-the-bench-method) muestra por qué un run greedy basta allí. La suite prueba tareas cortas de 1 a 12 llamadas a modelo, con una mediana de 4. No dice nada sobre threads de cientos de turnos, que [la sección 5.5](#s-context-engineering-and-summarization) cubre. Tampoco dice nada sobre un servicio bajo carga, que [la sección 9.7](#s-workers-the-advisory-lock-and-cost) mide.

```takeaways
- Elige la harness por persistencia, streaming, aprobaciones o archivos, nunca por la calidad de la respuesta.
- Revisa agentes por el estado que dejan sus herramientas, nunca por su texto final.
- Corre tus propias tareas en dos modelos antes de cambiar de harness.
- Mantén los modelos locales pequeños lejos del deep agent por defecto.
- Enciende el prompt caching antes de juzgar el costo de tokens de Deep Agents.
```

Sources: capture/lab/bench/summary-mac.json, capture/lab/bench/summarize.py, capture/lab/bench2/docs-eval-table.json, capture/lab/bench2/summary-bench2.json, capture/lab/summary/multiagent-mac.json, capture/lab/multiagent/runs/n9-sdk-haiku.jsonl, capture/lab/multiagent/runs/n9-deep-haiku.jsonl, capture/lab/bench/runs/main.jsonl, capture/lab/bench/runs/models.jsonl, capture/lab/bench/runs/cost-ledger.jsonl, capture/lab/bench/data/tasks.jsonl, capture/lab/bench/data/subset30.txt, capture/lab/bench/data/anthropic-prices.json, capture/lab/bench/kit/harnesses.py, capture/lab/bench/kit/checks.py, capture/lab/bench/kit/env.py, capture/lab/bench/kit/gen_tasks.py, capture/lab/bench/kit/oracle.py, capture/lab/bench/kit/run.py, capture/lab/bench/kit/models.py; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0; libs/langgraph/langgraph/prebuilt at langgraph 1.2.22; libs/deepagents/deepagents/graph.py at deepagents==0.7.38; the Anthropic pricing page, read 2026-11-14; docs.langchain.com at docs commit 04d4d4a (oss/python/deepagents/models).