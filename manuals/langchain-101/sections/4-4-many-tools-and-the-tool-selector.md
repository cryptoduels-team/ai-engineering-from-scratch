# Muchas herramientas y el selector de herramientas

> Claude Haiku 5.5 pasó 10 de 10 con 100 herramientas, LLMToolSelectorMiddleware duplicó sus llamadas y costo, y el selector redujo Qwen3 4B a 1 de 10 en cada tamaño.

Tu agente creció a 60 herramientas, una por cada API interna. Alguien lee que una lista larga de herramientas confunde al modelo, y agrega `LLMToolSelectorMiddleware` para enviar solo las pocas relevantes. La idea suena segura: una lista más chica, menos tokens, menos llamadas equivocadas. Lo medimos, y no fue segura en ninguno de los dos proveedores.

Al terminar esta sección puedes predecir cómo cambian la tasa de aprobación, tokens, tiempo y dólares al agregar herramientas. También puedes explicar por el código por qué el selector falla en `langchain` 1.5.0, y decidir qué hacer ante una lista larga.

## La posición

- **Vincula todas tus herramientas a un modelo frontier.** Claude Haiku 5.5 pasó 10 de 10 tareas con 5, 20, 50 y 100 herramientas, e hizo una llamada distractora en 40 ejecuciones.
- **Enciende el prompt caching, porque la lista de herramientas es el costo.** Con 100 herramientas la ejecución mediana envió 44,645 prompt tokens, y la caché redujo la factura al 36% del precio de lista.
- **Deja fuera `LLMToolSelectorMiddleware` en `langchain` 1.5.0.** Su request de selección no lleva descripción de herramienta en sus mensajes. En Claude duplicó llamadas, tiempo y dólares y no ganó nada. En Qwen3 4B redujo las aprobaciones a 1 de 10 en cada tamaño.
- **En un modelo local pequeño, mantén la lista corta.** Qwen3 8B cayó de 5 a 0 de 10 entre 5 y 50 herramientas. Qwen3 4B sostuvo 5 de 10 con 100 herramientas, pero una ejecución mediana tomó 53 s.

## El experimento

**Herramienta distractora:** una herramienta que una tarea no necesita, con nombre y descripción plausibles, como `get_item_price_history`, `search_catalog` o `get_delivery_estimate`. El bench tiene 95 de ellas. Una es un conversor de moneda deprecado cuya descripción dice no usarla.

El bench corrió 10 tareas chain, `chain01` a `chain19` con números impares, a través de `create_agent`. Cada tarea necesita `get_item_info` y de dos a cuatro lookups más. El agente recibió las 5 de lookup y `submit_answer`, y distractores para llegar a 5, 20, 50 o 100 herramientas, sin contar `submit_answer`. El orden se mezcló con una seed fija por tarea y tamaño.

Tres settings corrieron en cada tamaño:

- **Sin selector:** cada herramienta vinculada en cada llamada.
- **Selector:** `LLMToolSelectorMiddleware` con el modelo del agente, `max_tools=6` y `always_include=["submit_answer"]`, con su prompt por defecto.
- **Selector con una lista:** lo mismo, con nuestro propio `system_prompt` que agrega el nombre y la descripción de cada herramienta. Solo los modelos Qwen3 lo corrieron.

**Medimos** cada ejecución en el Mac. Qwen3 4B corrió en los cuatro tamaños y Qwen3 8B en 5 y 50 herramientas, en Ollama con temperature 0. Claude Haiku 5.5 corrió en los cuatro tamaños a través de la API. Cada celda son las 10 tareas, una vez cada una.

Una aprobación aquí es la aprobación laxa del checker. Una aprobación estricta, que también necesita `submit_answer`, fue de 0 a 2 de 10 en las celdas de Qwen3. [La figura](#fig-4-4) muestra cada ejecución.

```figure
id: fig-4-4
kind: chart
title: diez tareas chain en cuatro conteos de herramientas, con y sin el selector
claim: Sin el selector Claude pasó 40 de 40 runs, y con el selector por defecto Qwen3 pasó como máximo 2 de 10 en cualquier celda.
caption: Cada cuadrado es un run de una tarea. Azul y plum son aprobaciones. Rosa sólido es una llamada distractora o ningún lookup de ítem, rosa claro otro fallo, y negro un run lanzado. El número después de cada grupo cuenta aprobaciones de 10. De capture/lab/bench/summary-mac.json.
```

| Modelo y setting | 5 herramientas | 20 herramientas | 50 herramientas | 100 herramientas |
|---|---|---|---|---|
| Claude Haiku 5.5, sin selector | 10 | 10 | 10 | 10 |
| Claude Haiku 5.5, selector | 10 | 10 | 10 | 9 |
| Qwen3 4B, sin selector | 5 | 6 | 5 | 5 |
| Qwen3 4B, selector | 1 | 1 | 1 | 1 |
| Qwen3 4B, selector con una lista | 3 | 2 | 4 | 2 |
| Qwen3 8B, sin selector | 5 | no corrido | 0 | no corrido |
| Qwen3 8B, selector | 2 | no corrido | 2 | no corrido |
| Qwen3 8B, selector con una lista | 3 | no corrido | 3 | no corrido |

Con 10 ejecuciones por celda, un intervalo Wilson del 95% es ancho. Abarca de 0.24 a 0.76 para 5 de 10, y de 0.02 a 0.40 para 1 de 10. Así que lee los tamaños juntos. Sobre los cuatro tamaños, Qwen3 4B pasó 21 de 40 sin el selector y 4 de 40 con él. Los intervalos son 0.37 a 0.67 y 0.04 a 0.23.

Una celda fue al revés. Qwen3 8B con 50 herramientas pasó 0 de 10 sin el selector y 2 con él. Sin él, el modelo hizo 31 llamadas distractoras en esas 10 ejecuciones.

El selector dañó incluso con 5 herramientas, donde no tenía nada que quitar. Qwen3 8B con el selector nunca llamó a `get_item_info` en 7 de 10 ejecuciones. Sin el selector lo llamó en cada ejecución, así que lo más probable es que el selector lo descartara.

## Qué envía el selector

`LLMToolSelectorMiddleware` corre en `wrap_model_call`, antes de cada llamada al modelo del agente. Construye un request de dos mensajes: su system prompt con una nota sobre `max_tools`, y el último mensaje de usuario {{code libs/langchain_v1/langchain/agents/middleware/tool_selection.py:402-405}}. Pide salida estructurada cuyo schema lista cada herramienta por nombre como valor literal y su descripción como descripción de campo {{code libs/langchain_v1/langchain/agents/middleware/tool_selection.py:63-94}}.

Así que los mensajes no contienen ninguna lista de herramientas. El módulo tiene una función que renderiza cada nombre con su descripción, y nada en 1.5.0 la llama {{code libs/langchain_v1/langchain/agents/middleware/tool_selection.py:109-118}}. Las descripciones llegan al modelo solo si el proveedor muestra al modelo las descripciones de campo de un schema.

Los dos proveedores hacen esto de manera distinta. `ChatAnthropic` convierte un schema en una herramienta por defecto {{code libs/partners/anthropic/langchain_anthropic/chat_models.py:2880-2890}}, así que Claude lee las descripciones como parte de una definición de herramienta. `ChatOllama` envía el schema como el `format` del request {{code libs/partners/ollama/langchain_ollama/chat_models.py}}. En Qwen3 la selección parecía una elección solo por nombres:

- Con 20 herramientas, Qwen3 4B nunca llamó a `get_item_info` en 8 de 10 ejecuciones. Llamó herramientas como `search_catalog` y `get_item_price_history` en su lugar.
- Con nuestra lista en el system prompt, no hizo ninguna llamada distractora en las 10 ejecuciones con 20 herramientas. Aun así pasó solo 2. Cinco respuestas estaban equivocadas, y tres ejecuciones escribieron una llamada a herramienta como texto.

El selector también solo ve el último mensaje de usuario. Nunca ve un resultado de herramienta, así que no puede agregar una herramienta que el agente necesite solo después del primer lookup.

## Una selección que termina la ejecución

Cuando la selección nombra una herramienta que no existe, el middleware lanza `ValueError` {{code libs/langchain_v1/langchain/agents/middleware/tool_selection.py:311-328}}. El parámetro `on_parsing_failure` no aplica aquí. Maneja una respuesta que no es una lista de nombres, y un nombre desconocido es una lista válida {{code libs/langchain_v1/langchain/agents/middleware/tool_selection.py:346-372}}.

Claude Haiku 5.5 con 100 herramientas ya había enviado la respuesta correcta cuando el selector nombró una herramienta que el agente no tenía:

```listing
title: un run que encontró la respuesta, luego lanzó en el selector
source: capture/lab/bench/runs/toolscale.jsonl
lang: json
note: Una fila, cortada a los checks, el error, la respuesta y las llamadas a herramienta.
---
{"run_id": "e08495cc", "tag": "toolscale", "ts": "2026-11-15T12:04:50", "task_id": "chain17", …"n_tools": 101, "passed": false, …"checks": {"get_item_info(trail lantern)": true, "get_item_info(camp stove)": true, "answer_submitted": true, "answer_correct": true}, "category": "harness_error", "detail": "ValueError: Model selected invalid tools: ['get_item_weight']", "answer": "camp stove", …"tool_seq": ["get_item_info", "get_item_info", "get_exchange_rate", "submit_answer"], …}
```

La excepción terminó la ejecución, así que su llamador recibió un error en lugar de una tarea terminada. Qwen3 4B lanzó del mismo modo dos veces, con 50 y 100 herramientas, con un string vacío como nombre de herramienta.

## Tokens, tiempo y dólares

**Medimos** los prompt tokens de cada ejecución, con las llamadas del selector incluidas. [La figura](#fig-4-4b) muestra cada ejecución.

```figure
id: fig-4-4b
kind: chart
title: prompt tokens de cada run contra el número de herramientas
claim: Los prompt tokens crecieron seis veces de 5 a 100 herramientas en Claude, y el selector los cortó mientras duplicaba las llamadas y, con caché, los dólares.
caption: Cada punto es un run, en escala log, y cada línea une las medianas. Azul es sin selector y plum es el selector. Las tablas dan los dólares facturados de los 10 runs de Claude y los segundos medianos de los runs de Qwen3 4B. De capture/lab/bench/summary-mac.json.
```

En Claude Haiku 5.5 sin el selector, la ejecución mediana envió 7,380 prompt tokens con 5 herramientas y 44,645 con 100. Cada schema de herramienta agrega a cada llamada. El selector cortó la mediana a 33,277 con 100 herramientas, y la subió con 5 herramientas. Cada ejecución con él hizo 9 o 10 llamadas al modelo, contra 4.5 a 5.

El selector duplicó el tiempo de una ejecución: 10.2 a 12.6 s en la mediana, contra 5.0 a 5.9 s. También duplicó la factura. Con 100 herramientas las 10 ejecuciones costaron $0.016 sin el selector y $0.033 con él.

La caché explica la factura. Sin el selector, las 10 ejecuciones con 100 herramientas se facturaron al 36% de su precio de lista. Con él, se facturaron al 87%. Nuestra lectura es que la selección cambia la lista de herramientas de cada request, y las herramientas van primero en el prefijo cacheado. A precio de lista sin caché, el selector habría ahorrado 15% con 100 herramientas y costado más con 5 y 20.

En Qwen3 4B el selector sí ahorró tiempo. Sin él, una ejecución con 100 herramientas tomó 53 s en la mediana, contra 8 s con 5 herramientas. Ollama leyó 29,000 prompt tokens en esa ejecución. Con el selector una ejecución tomó 6 a 18 s. También falló 9 de 10 veces.

## Qué hacer con una lista larga de herramientas

| Situación | Haz esto | El número detrás |
|---|---|---|
| Claude Haiku 5.5, hasta 100 herramientas | vincula todas, con prompt caching encendido | 40 de 40 ejecuciones, $0.016 por 10 ejecuciones con 100 herramientas |
| Un modelo local pequeño | mantén la lista cerca de las herramientas que la tarea necesita | Qwen3 8B 5 de 10 con 5 herramientas, 0 de 10 con 50 |
| Aun así quieres `LLMToolSelectorMiddleware` | pasa un `system_prompt` que liste cada nombre y descripción, y maneja `ValueError` alrededor de la ejecución | 2 a 4 de 10 con una lista, contra 1 de 10 sin ella |
| Conoces el tipo de tarea antes de la ejecución | elige las herramientas en tu propio código y vincula solo esas | no medimos esto, y no agrega ninguna llamada al modelo |

```takeaways
- Vincula cada herramienta a un modelo frontier, y enciende el prompt caching para los schemas de herramientas.
- Mantén LLMToolSelectorMiddleware fuera de producción en langchain 1.5.0.
- Agrega una lista de descripciones de herramientas al prompt del selector si de todos modos usas el selector.
- Maneja ValueError alrededor de un run con el selector, porque un nombre de herramienta desconocido termina el run.
- Mide el tiempo por run en un modelo local antes de agregar herramientas, porque la lectura de prompts lo domina.
```

Sources: capture/lab/bench/summary-mac.json, capture/lab/bench/summarize.py, capture/lab/bench/runs/toolscale.jsonl, capture/lab/bench/runs/cost-ledger.jsonl, capture/lab/bench/kit/toolscale.py, capture/lab/bench/kit/run.py, capture/lab/bench/kit/harnesses.py; libs/langchain_v1/langchain/agents/middleware/tool_selection.py at langchain==1.5.0; libs/partners/ollama/langchain_ollama/chat_models.py at langchain-ollama 1.1.0; libs/partners/anthropic/langchain_anthropic/chat_models.py at langchain-anthropic 1.7.10.