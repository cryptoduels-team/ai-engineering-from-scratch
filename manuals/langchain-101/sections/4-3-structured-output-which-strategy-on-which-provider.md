# Salida estructurada: qué estrategia, en qué proveedor

> En Qwen3 4B, ToolStrategy no dio objeto en 39 de 39 tareas y ProviderStrategy lanzó en 10 de 10, mientras una llamada de extracción igualó la mejor puntuación en cada modelo.

Tu agente busca un precio, lo convierte, y debe entregarle un número a tu código. Pasas una clase Pydantic como `response_format`, como muestra la documentación. En Claude el número llega. En un modelo local a través de Ollama, el mismo agente termina cada lookup y devuelve `structured_response=None`, o lanza antes de llamar a una herramienta.

Al terminar esta sección puedes elegir un método de salida estructurada para cada proveedor a partir de tasas medidas. También puedes explicar ambos fallos de Ollama a partir del código, y agregar la llamada extra que funciona en ambos proveedores.

## La posición

- **En Ollama, mantén `response_format` fuera de un agente que tiene herramientas.** Ejecuta el agente hasta su respuesta final, luego haz una llamada `with_structured_output` sobre esa respuesta.
- **En Claude, usa `ProviderStrategy` o `ToolStrategy`.** Devolvieron el valor correcto en 39 de 39 y 38 de 39 tareas.
- **Nunca parsees el texto libre con un patrón.** Claude Haiku 5.5 tuvo el valor correcto en su respuesta en 37 de 39 tareas. El último número de la respuesta fue correcto en 15.

[La sección 4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) explica cómo funciona cada estrategia y cómo `AutoStrategy` elige una. Esta sección las mide en tareas reales con lookups reales.

## El experimento

El bench corrió las 20 tareas chain y las 19 tareas SQL de [la suite de tareas](#s-do-you-need-langchain) a través de `create_agent`. Cada tarea necesita de dos a seis lookups antes de la respuesta. El schema tenía un campo:

```listing
title: el schema de cada run de salida estructurada
source: capture/lab/bench/kit/structured.py
lang: python
---
class FinalAnswer(BaseModel):
    answer: str = Field(description="Only the final answer value: a number or a name, with no units and no explanation.")
```

El agente tenía las herramientas de lookup de la familia y ningún `submit_answer`. El system prompt le pedía terminar con el valor de la respuesta final. Cuatro métodos corrieron sobre las mismas tareas:

- **Texto libre:** sin `response_format`. El kit tomó el último número de la respuesta final, o toda la respuesta para un nombre.
- **`ToolStrategy`:** `response_format=ToolStrategy(FinalAnswer)`.
- **`ProviderStrategy`:** `response_format=ProviderStrategy(FinalAnswer)`.
- **Llamada de extracción:** sin `response_format`. Después del run, una llamada más del mismo modelo, a través de `with_structured_output(FinalAnswer)`, leyó la pregunta y la respuesta final.

Un run cuenta como correcto cuando los lookups corrieron con los argumentos correctos y el valor estructurado coincidió con la verdad.

**Medimos** cada fila en el Mac: Qwen3 4B y Qwen3 8B en Ollama con temperature 0, y Claude Haiku 5.5 a través de la API. Cada celda es un run por tarea, 39 tareas, excepto `ProviderStrategy` en Qwen3 4B, que corrió 10. Qwen3 8B no corrió `ProviderStrategy`. [La figura](#fig-4-3) muestra cada tarea.

```figure
id: fig-4-3
kind: chart
title: salida estructurada, la respuesta de cada tarea por método y modelo
claim: En Qwen3 4B ambas estrategias no devolvieron objeto, la llamada de extracción conservó cada valor que la respuesta contenía, y en Claude funcionó todo menos el texto libre.
caption: Cada columna es una tarea y cada fila es un modelo y un método. Azul es un valor correcto, rosa claro un valor equivocado, un cuadrado vacío ninguna respuesta estructurada, y rosa sólido un error lanzado. De capture/lab/bench/summary-mac.json.
```

| Modelo | Texto libre | `ToolStrategy` | `ProviderStrategy` | Llamada de extracción |
|---|---|---|---|---|
| Qwen3 4B | 25 de 39, 0.48 a 0.77 | 0 de 39, 0.00 a 0.09 | 0 de 10, 0.00 a 0.28 | 30 de 39, 0.62 a 0.87 |
| Qwen3 8B | 18 de 39, 0.32 a 0.61 | 14 de 39, 0.23 a 0.52 | no corrido | 26 de 39, 0.51 a 0.79 |
| Claude Haiku 5.5 | 15 de 39, 0.25 a 0.54 | 38 de 39, 0.87 a 1.00 | 39 de 39, 0.91 a 1.00 | 39 de 39, 0.91 a 1.00 |

Los intervalos son intervalos Wilson del 95%.

## Por qué ToolStrategy no devuelve nada en Ollama

`ToolStrategy` vincula una herramienta nombrada con el nombre del schema y pide `tool_choice="any"`, así que el modelo debe llamar a alguna herramienta. `ChatOllama.bind_tools` toma ese argumento y lo descarta, porque Ollama no tiene esa opción {{code libs/partners/ollama/langchain_ollama/chat_models.py:1410-1431}}. Nada fuerza la llamada de `FinalAnswer`.

Así que el modelo hace lo que hace sin un schema. Llama los lookups, luego responde en texto. Una respuesta de texto sin llamada a herramienta termina el bucle del agente, y `structured_response` se queda `None`. Ningún error te avisa.

Qwen3 4B hizo cada lookup requerido en 39 de 39 tareas y llamó a `FinalAnswer` en ninguna. Qwen3 8B lo llamó en 14 de 39, y los 14 valores estaban correctos. En Ollama, `AutoStrategy` resuelve a `ToolStrategy`, como muestra [la sección 4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy). Así que el `response_format=FinalAnswer` simple da el mismo resultado. En `claude-haiku-5-5` en el pin, `AutoStrategy` también resuelve a `ToolStrategy`, como explica la sección 4.2.

## Por qué ProviderStrategy lanza en Ollama

`ProviderStrategy` envía el schema como el `format` del request de Ollama, junto a las herramientas. El agente parsea la respuesta como JSON solo cuando la respuesta no tiene llamada a herramienta {{code libs/langchain_v1/langchain/agents/factory.py:1260-1275}}. En los 10 runs en Qwen3 4B, la primera respuesta no tuvo ni llamada a herramienta ni texto:

```listing
title: la primera y única llamada al modelo de un run de ProviderStrategy en Qwen3 4B
source: capture/lab/bench/runs/structured.jsonl
lang: json
note: Una fila, cortada al método, los conteos de llamadas, los tokens, el tiempo y el error.
---
{"run_id": "bd6e197e", "ts": "2026-11-14T20:21:06", "task_id": "chain01", "family": "chain", "model": "qwen3:4b-instruct-2507-q4_K_M", "variant": "provider", "answer_present": false, …"lookups_ok": false, "model_calls": 1, "tool_calls": 0, "in_tokens": 682, "out_tokens": 1024, "wall_s": 38.814, …"final_text": "", "error": "StructuredOutputValidationError: Failed to parse structured output for tool 'FinalAnswer': Native structured output expected valid JSON for FinalAnswer, but parsing failed: Expecting value: line 1 column 1 (char 0).."}
```

Cada una de las 10 respuestas usó los 1,024 output tokens que el kit permitió, en 18 a 43 s, y dejó contenido vacío. El agente parseó el texto vacío y lanzó en la primera llamada, antes de que corriera ningún lookup. Con el schema como `format`, el modelo nunca escribió una llamada a herramienta en nuestros runs, así que la tarea no podía empezar.

La sección 4.2 se encontró con el mismo error con una herramienta `add`. Aquí ocurrió en cada tarea que necesita un lookup.

## La llamada de extracción

**Llamada de extracción:** una llamada a `with_structured_output` después del run del agente, que lee la pregunta y la respuesta final y devuelve el schema.

```listing
title: la llamada de extracción del bench
source: capture/lab/bench/kit/structured.py
lang: python
note: La llamada y sus dos mensajes. El manejo de errores alrededor está cortado.
---
                            ex = model.with_structured_output(FinalAnswer).invoke(
                                [{"role": "system", "content": "Extract the final answer value from the assistant reply. Return only the value."},
                                 {"role": "user", "content": f"Question: {t['turns'][0]}\n\nAssistant reply: {ft}"}], config={"callbacks": [meter]})
```

El bucle del agente corre sin schema, así que el modelo llama a sus herramientas como de todas formas lo haría. La segunda llamada no tiene herramientas, así que `ChatOllama` puede usar el `format` del request sin conflicto.

En Qwen3 4B la llamada de extracción estuvo correcta en 30 de 39 tareas. El valor correcto apareció en algún lugar de la respuesta final exactamente en esas 30. En Qwen3 8B los dos conteos fueron 26 y 26. Así que la extracción no perdió ninguna respuesta que el agente hubiera encontrado, en ninguno de los dos modelos. Los otros fallos fueron lookups equivocados o aritmética equivocada en el bucle del agente, y ningún método de salida puede repararlos.

En Claude Haiku 5.5 la llamada de extracción estuvo correcta en 39 de 39, lo mismo que `ProviderStrategy`.

## El texto libre falla en Claude también

Claude Haiku 5.5 escribió el valor correcto en su respuesta final en 37 de 39 tareas. El último número de la respuesta estuvo correcto en 15. Declara la respuesta primero, luego explica:

```listing
title: una respuesta correcta cuyo último número no es la respuesta
source: capture/lab/bench/runs/structured.jsonl
lang: json
note: Una fila del método de texto libre, cortada al valor que leyó el kit, la verdad y la respuesta.
---
{"run_id": "d2c25350", "ts": "2026-11-15T11:40:49", …"value": "1.086957", "truth": 138.587, "correct": false, "correct_any_number_in_text": true, …"final_text": "The total for 3 trail lanterns is **$138.59 USD**. The unit price is \u20ac42.50, converted at 1 EUR = 1.086957 USD.", "error": null}
```

El último número es el tipo de cambio. En Qwen3 4B el mismo patrón estuvo correcto en 25 de 39, mientras que 30 respuestas contenían el valor. Un patrón pierde respuestas en cada modelo que corrimos.

## Costo y tiempo

**Medimos** el costo de los cuatro métodos en Claude Haiku 5.5 sobre las 39 tareas, a precio de lista. El runner de salida estructurada del kit no agregó prompt cache, así que estos números no tienen descuento de caché.

| Método en Claude Haiku 5.5 | Correcto | Llamadas al modelo, mediana | Costo de 39 tareas | Tiempo por tarea, mediana |
|---|---|---|---|---|
| Texto libre | 15 | 4 | $0.0267 | 4.5 s |
| `ToolStrategy` | 38 | 4 | $0.0287 | 4.4 s |
| `ProviderStrategy` | 39 | 4 | $0.0284 | 5.0 s |
| Llamada de extracción | 39 | 5 | $0.0307 | 4.3 s |

La llamada de extracción costó 8% más que `ProviderStrategy`, por una llamada al modelo más con un prompt corto. En Qwen3 4B tomó 9.3 s por tarea en la mediana, contra 9.8 s para el texto libre, porque la llamada de extracción corta es rápida.

## Qué método, en qué proveedor

| Proveedor | El agente tiene herramientas | Usa | El número detrás |
|---|---|---|---|
| Ollama a través de `ChatOllama` | sí | la llamada de extracción | 30 de 39 contra 0 de 39 y 0 de 10 en Qwen3 4B |
| Ollama a través de `ChatOllama` | no | `ToolStrategy` o `ProviderStrategy`, con un límite en las llamadas | [la sección 4.2](#s-structured-output-autostrategy-providerstrategy-toolstrategy) da las tasas de fallo por schema |
| Anthropic a través de `ChatAnthropic` | sí | `ProviderStrategy` o `ToolStrategy` | 39 y 38 de 39 en Claude Haiku 5.5 |
| Cualquier proveedor | cualquiera | nunca un patrón sobre el texto libre | 15 de 39 en Claude Haiku 5.5 |

Prueba el proveedor en el que corres en producción. Estos resultados se sostienen para `langchain` 1.5.0, `langchain-ollama` 1.1.0 y `langchain-anthropic` 1.7.10.

```takeaways
- Deja response_format fuera de un agente con herramientas en ChatOllama, y agrega una llamada de extracción después del run.
- Comprueba structured_response por None después de cada run, porque ToolStrategy en Ollama falla sin error.
- Usa ProviderStrategy o ToolStrategy en Claude, donde ambos devolvieron el valor correcto en 38 o más de 39 tareas.
- Parsea respuestas con una llamada de schema, nunca con un patrón sobre la respuesta.
```

Sources: capture/lab/bench/summary-mac.json, capture/lab/bench/summarize.py, capture/lab/bench/runs/structured.jsonl, capture/lab/bench/runs/cost-ledger.jsonl, capture/lab/bench/kit/structured.py, capture/lab/bench/kit/harnesses.py, capture/lab/bench/data/tasks.jsonl; libs/partners/ollama/langchain_ollama/chat_models.py at langchain-ollama 1.1.0; libs/langchain_v1/langchain/agents/factory.py and libs/langchain_v1/langchain/agents/structured_output.py at langchain==1.5.0; libs/partners/anthropic/langchain_anthropic/chat_models.py at langchain-anthropic 1.7.10.