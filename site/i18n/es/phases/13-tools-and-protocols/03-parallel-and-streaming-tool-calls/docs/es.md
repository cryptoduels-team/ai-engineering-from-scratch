# Llamadas a herramientas en paralelo y streaming con herramientas

> Tres búsquedas meteorológicas independientes serializadas son tres viajes de ida y vuelta. Ejecútalas en paralelo y el tiempo total colapsa al de la llamada individual más lenta. Todos los proveedores frontera emiten ahora múltiples llamadas a herramientas en un solo turno. El beneficio es real; la fontanería es sutil. Esta lección recorre ambas mitades: el fan-out en paralelo y el reensamblado de argumentos en streaming, con énfasis en la trampa de correlación de ids.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, pool de hilos + harness de streaming)
**Prerrequisitos:** Fase 13 · 02 (profundización en function calling)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar por qué existe `parallel_tool_calls: true` y cuándo desactivarlo.
- Correlacionar los chunks de argumentos en streaming con el id de la llamada a herramientas correcto durante el fan-out en paralelo.
- Reensamblar cadenas parciales de `arguments` en JSON completo sin parsear antes de tiempo.
- Ejecutar un benchmark meteorológico de tres ciudades que demuestre la latencia secuencial frente a la paralela.

## El problema

Sin llamadas en paralelo, un agente que responde «¿qué tiempo hace en Bengaluru, Tokio y Zúrich?» hace esto:

```
user -> LLM
LLM -> llamada a get_weather(Bengaluru)
host -> ejecuta el ejecutor, responde con el resultado
LLM -> llamada a get_weather(Tokyo)
host -> ejecuta el ejecutor, responde con el resultado
LLM -> llamada a get_weather(Zurich)
host -> ejecuta el ejecutor, responde con el resultado
LLM -> respuesta final de texto
```

Tres viajes de ida y vuelta al LLM, cada uno de los cuales también paga la latencia del ejecutor. Aproximadamente 4 veces el tiempo ideal de reloj.

Con llamadas en paralelo:

```
user -> LLM
LLM -> llamada a get_weather(Bengaluru); llamada a get_weather(Tokyo); llamada a get_weather(Zurich)
host -> ejecuta los tres ejecutores en paralelo, responde con tres resultados
LLM -> respuesta final de texto
```

Un viaje de ida y vuelta al LLM. El tiempo del ejecutor es el máximo de los tres, no la suma. Benchmarks de producción en OpenAI, Anthropic y Gemini muestran una reducción del 60 al 70 por ciento del tiempo de reloj en cargas de trabajo con fan-out.

El precio es la complejidad de la correlación. Cuando las tres llamadas terminan fuera de orden, tus resultados deben llevar el `tool_call_id` correspondiente para que el modelo pueda emparejarlos. Cuando los resultados llegan en streaming, debes ensamblar los fragmentos parciales de argumentos en JSON completo antes de ejecutar. Gemini 3 añadió ids únicos en parte para resolver un problema real en el que dos llamadas en paralelo a la misma herramienta resultaban indistinguibles.

## El concepto

### Habilitar el paralelismo

- **OpenAI.** `parallel_tool_calls: true` activado por defecto. Establece `false` para forzar el modo serie.
- **Anthropic.** Paralelismo mediante `disable_parallel_tool_use: false` (por defecto en Claude 3.5 y posteriores). Establece `true` para el modo serie.
- **Gemini.** Siempre con capacidad de paralelismo; `tool_config.function_calling_config.mode = "AUTO"` deja que el modelo decida.

Desactiva el paralelismo cuando las herramientas tienen dependencias de orden (`create_file` y luego `write_file`), cuando la salida de una llamada alimenta la entrada de otra, o cuando el limitador de tasa no puede manejar el fan-out.

### Correlación de ids

Cada llamada que el modelo emite tiene un `id`. Cada resultado que devuelve el host debe incluir el mismo id. Sin esto, los resultados son ambiguos.

- **OpenAI.** `tool_call_id` en cada mensaje de rol tool.
- **Anthropic.** `tool_use_id` en cada bloque `tool_result`.
- **Gemini.** `id` en cada `functionResponse` (Gemini 3 y posteriores; Gemini 2 emparejaba por nombre, lo que fallaba con llamadas en paralelo del mismo nombre).

### Ejecutar llamadas de forma concurrente

El host ejecuta el ejecutor de cada llamada en su propio hilo, corrutina o worker remoto. El harness más simple usa un pool de hilos; producción usa asyncio con `asyncio.gather` o concurrencia estructurada. El orden de finalización es impredecible — el id es el identificador.

Un bug común: responder con los resultados en el orden de la lista de llamadas en lugar del orden de finalización. Suele funcionar porque al modelo solo le importa `tool_call_id`, pero si un resultado se pierde o se duplica, una lista de respuestas reordenada respecto del orden en que llegaron los resultados hace más difícil localizar el hueco en los logs. Prefiere responder en orden de finalización con ids explícitos.

### Llamadas a herramientas en streaming

Cuando el modelo emite en streaming, los `arguments` llegan por partes. Tres flujos de chunks separados, correspondientes a tres llamadas en paralelo, se intercalan en el cable. Necesitas un acumulador por id.

Estructura por proveedor:

- **OpenAI.** Cada chunk es `choices[0].delta.tool_calls[i].function.arguments` (cadena parcial). El chunk transporta `index` (posición en la lista de llamadas). Acumulas por índice, lees `id` cuando aparece por primera vez, y parseas el JSON cuando `finish_reason = "tool_calls"`.
- **Anthropic.** Los eventos del stream son `message_start`, y luego un `content_block_start` por bloque con tipo `tool_use` (que contiene id, name e input vacío). Los eventos `content_block_delta` transportan chunks de `input_json_delta`. `content_block_stop` cierra cada bloque.
- **Gemini.** `streamFunctionCallArguments` (Gemini 3 y posteriores) emite chunks con un `functionCallId` para que las llamadas se intercalen de forma limpia. Antes de Gemini 3, el streaming devolvía una llamada completa a la vez.

### JSON parcial y la trampa de parsear antes de tiempo

No puedes parsear `arguments` hasta que esté completo. Un JSON parcial como `{"city": "Beng` no es válido y lanzará una excepción. La condición correcta es la señal de fin de llamada del proveedor: el `finish_reason = "tool_calls"` de OpenAI, el `content_block_stop` de Anthropic o el evento de fin de stream de Gemini. Solo entonces intenta `json.loads`. Un enfoque más robusto usa un parser JSON incremental que emite eventos a medida que se completa la estructura; la guía de streaming de OpenAI lo recomienda para UX que muestra un indicador de «pensando» en vivo. Contar llaves no es fiable como prueba de completitud (las llaves dentro de cadenas entrecomilladas o de contenido escapado provocan falsos positivos) y solo debe usarse como heurística informal de depuración.

### Finalización fuera de orden

```
call_A: API rápida, primera en devolver
call_B: API lenta, segunda en devolver
call_C: API mediana, tercera en devolver
```

La respuesta del host aún debe citar los ids:

```
[{role: "tool", tool_call_id: "call_A", content: ...},
 {role: "tool", tool_call_id: "call_B", content: ...},
 {role: "tool", tool_call_id: "call_C", content: ...}]
```

El orden en la respuesta no afecta a la corrección en OpenAI ni en Anthropic. Gemini acepta cualquier orden siempre que los ids coincidan.

### Benchmark: secuencial vs paralelo

El harness en `code/main.py` simula tres ejecutores con latencias de 400, 600 y 800 ms. En secuencial tarda 1800 ms en total. En paralelo tarda max(400, 600, 800) = 800 ms. La diferencia es constante, no proporcional, así que el ahorro crece con el número de herramientas.

Advertencia del mundo real: las llamadas en paralelo estresan las APIs aguas abajo. Un fan-out de 10 vías hacia un servicio con límite de tasa fallará. Phase 13 · 17 cubre el backpressure a nivel de gateway; la semántica de reintentos está prevista para una fase futura.

### Tiempo de reloj del fan-out en streaming

Si el propio modelo emite en streaming, puedes empezar a ejecutar tan pronto como los argumentos de una llamada se completen, en lugar de esperar a que finalicen todas las llamadas. Es una optimización que OpenAI documenta pero que no todos los SDK exponen. El harness de esta lección lo hace: tan pronto como el stream simulado produce un objeto de argumentos completo, el host lanza esa llamada.

```figure
tp-parallel-fanout
```

## Ponlo en práctica

`code/main.py` tiene dos mitades. La primera ejecuta tres llamadas meteorológicas simuladas de forma secuencial y en paralelo usando `concurrent.futures.ThreadPoolExecutor` e imprime el tiempo de reloj. La segunda mitad reproduce una respuesta de streaming ficticia — chunks de `arguments` para tres llamadas en paralelo entrelazados en un solo stream — y los reensambla por id con `StreamAccumulator`. Sin LLM, sin red, solo la lógica de reensamblado.

Qué observar:

- El cronómetro secuencial marca 1,8 segundos. El cronómetro paralelo marca 0,8 segundos con las mismas latencias ficticias.
- El acumulador maneja chunks que llegan fuera de orden almacenándolos en búfer por id y parseando solo cuando el JSON de cada llamada está completo.
- El ejecutor se lanza tan pronto como los argumentos de un id finalizan, no después de que terminen todos los streams.

## Pásalo a producción

Esta lección produce `outputs/skill-parallel-call-safety-check.md`. Dado un registro de herramientas, la skill audita qué herramientas se pueden paralelizar con seguridad, cuáles tienen dependencias de orden y cuáles saturarían los límites de tasa aguas abajo — y devuelve un registro revisado con flags de `parallel_safe` por herramienta.

## Ejercicios

1. Ejecuta `code/main.py` y varía las latencias simuladas. Confirma que la razón paralelo/secuencial es aproximadamente `max/sum` (las ejecuciones reales se desvían ligeramente del ideal por la planificación de hilos, la serialización y la sobrecarga del harness). ¿Con qué distribución de latencias deja de importar el paralelismo?

2. Amplía el acumulador para manejar el caso «la llamada se canceló a mitad de stream» descartando su búfer y emitiendo un evento `cancelled`. ¿Qué proveedor documenta este caso de forma explícita? Revisa la semántica de `content_block_stop` de Anthropic y el comportamiento de `finish_reason: "length"` de OpenAI.

3. Reemplaza el pool de hilos con `asyncio.gather`. Haz un benchmark de ambos. Deberías ver pequeñas mejoras con async por el menor coste de cambio de contexto, pero solo si los ejecutores hacen I/O real.

4. Elige dos herramientas que NO deben paralelizarse (p. ej. `create_file` y luego `write_file`). Añade un grafo `ordering_dependency` al registro y condiciona el fan-out en paralelo a ese grafo. Esta es la maquinaria mínima para una planificación consciente de las dependencias, que una futura fase de ingeniería de agentes formaliza.

5. Lee la sección de function calling en paralelo de OpenAI y la documentación de `disable_parallel_tool_use` de Anthropic. Identifica el único tipo de herramienta del mundo real para el que Anthropic recomienda desactivar el paralelismo. (Pista: mutaciones con consecuencias importantes sobre el mismo recurso.)

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Llamadas a herramientas en paralelo | «Fan-out en un turno» | El modelo emite múltiples llamadas a herramientas en un solo mensaje del asistente |
| `parallel_tool_calls` | «El flag de OpenAI» | Habilitar o deshabilitar la emisión de múltiples llamadas |
| `disable_parallel_tool_use` | «El inverso de Anthropic» | Flag de exclusión; por defecto el paralelismo está habilitado |
| id de llamada a herramientas | «Identificador de correlación» | Identificador por llamada que el mensaje de resultado debe reflejar |
| Acumulador | «Búfer del stream» | Búfer de cadena por id para chunks parciales de `arguments` |
| Finalización fuera de orden | «Primero el más rápido» | Las llamadas en paralelo terminan en orden impredecible; los ids son el pegamento |
| Grafo de dependencias | «Restricciones de orden» | Herramientas cuyas salidas alimentan las entradas de otras herramientas; no pueden paralelizarse |
| Trampa de parsear antes de tiempo | «JSON.parse explotó» | Intentar parsear una cadena incompleta de `arguments` |
| `streamFunctionCallArguments` | «Funcionalidad de Gemini 3» | Chunks de argumentos en streaming con id único por llamada |
| Respuesta en orden de finalización | «No esperes a todos» | Responder con los resultados a medida que llegan, indexados por id |

## Lecturas adicionales

- [OpenAI — Function calling en paralelo](https://platform.openai.com/docs/guides/function-calling#parallel-function-calling) — comportamiento por defecto y el flag de exclusión
- [Anthropic — Uso de herramientas en paralelo](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use) — `disable_parallel_tool_use` y el envío de resultados por lotes
- [Google — Sección de Gemini sobre function calling en paralelo](https://ai.google.dev/gemini-api/docs/function-calling) — llamadas en paralelo correlacionadas por id desde Gemini 3
- [OpenAI — Respuestas en streaming con herramientas](https://platform.openai.com/docs/api-reference/responses-streaming) — reensamblado de argumentos por chunks para streams de OpenAI
- [Anthropic — Mensajes en streaming](https://docs.anthropic.com/en/api/messages-streaming) — `content_block_delta` con `input_json_delta`