# Context engineering y resumición

> Un thread crece en cada turno, así que cada llamada al modelo se alarga y cada checkpoint crece, hasta que recortas o resume los mensajes y los guardas como deltas.

Tu asistente se siente rápido en la primera hora. Después de unas cuantas docenas de turnos en un thread, cada respuesta tarda más, la factura del proveedor crece, y la base de datos crece más rápido que la factura. Nada falló. El agente envía todo el thread al modelo en cada llamada, y el checkpointer guarda todo el thread en cada paso.

Al terminar esta sección puedes elegir qué recibe el modelo, fijar un trigger de resumición y predecir cómo crece un thread largo.

## Qué recibe el modelo

**Context engineering:** la elección de lo que el modelo recibe en cada llamada: qué mensajes, qué herramientas y qué instrucciones.

**Ventana de contexto:** la mayor cantidad de tokens que un modelo acepta en una llamada, entrada y salida juntas.

[La sección 5.2](#s-checkpointers-and-threads) mostró que cada llamada recibe todos los mensajes del thread. La página de memoria de corto plazo nombra tres maneras de mantener la lista corta: recortarla, borrar mensajes y resumirla {{docs oss/python/langchain/short-term-memory}}. Cada una debe mantener la regla de [la sección 3.4](#s-tools-toolruntime-and-tool-errors): un `ToolMessage` responde cada llamada a herramienta, y ningún `ToolMessage` se sostiene solo.

## trim_messages

**trim_messages:** una función en `langchain_core.messages` que conserva los primeros o los últimos mensajes de una lista hasta un presupuesto de tokens. Cambia la lista que pasas a un modelo, y deja el estado como estaba.

El kit recorta los cinco mensajes de [la sección 3.3](#s-messages-and-content-blocks) a un presupuesto de tres. El contador de tokens es `len`, así que cada mensaje cuenta como un token:

```listing
title: trim_messages conserva los tres últimos mensajes
source: capture/out/02-messages.txt
lang: json
note: Los números de usage están cortados.
---
max_tokens=3, token_counter=len:
[
  {
    "type": "SystemMessage",
    "content": "You are terse."
  },
  {
    "type": "ToolMessage",
    "content": "5",
    "name": "add",
    "tool_call_id": "call_1",
    "status": "success"
  },
  {
    "type": "AIMessage",
    "content": "The sum is 5.",
…
]
```

El resultado conserva el `ToolMessage` de `call_1` y descarta el mensaje AI que hizo la llamada. La mayoría de los proveedores rechaza un request así. Con `start_on="human"`, el recorte descarta mensajes hasta encontrar un mensaje human. Los dos últimos mensajes no contienen ninguno, así que solo quedó el mensaje de sistema. Recorta en turnos completos, y comprueba el primer mensaje después del mensaje de sistema.

## SummarizationMiddleware

**Mensaje de resumen:** un mensaje human que `SummarizationMiddleware` escribe en lugar de los mensajes viejos. Empieza con `Here is a summary of the conversation to date:` y lleva `lc_source` `summarization`.

`SummarizationMiddleware` llama a un segundo modelo para resumir los mensajes viejos cuando se dispara un trigger, y conserva los más nuevos. El kit fija `trigger=("messages", 6)` y `keep=("messages", 2)`, y envía siete mensajes:

```listing
title: el estado después del resumen
source: capture/out/10-mw-summarization.txt
lang: json
note: El resumen está cortado después de su primera sección. Los ids de los dos últimos mensajes están cortados.
---
  {
    "type": "HumanMessage",
    "content": "Here is a summary of the conversation to date:\n\n## SESSION INTENT  \nCalculate the sum of two numbers provided by the user.…",
    "id": "<uuid-1>",
    "additional_kwargs": {
      "lc_source": "summarization"
    }
  },
  {
    "type": "AIMessage",
    "content": "The sum is 9.",
…
  {
    "type": "HumanMessage",
    "content": "Now 1 + 1?",
```

El modelo del agente luego recibió tres mensajes: el resumen, la última respuesta y la pregunta nueva. Llamó a `add` con 1 y 1, y respondió `The sum is 2.`.

El resumen es una salida del modelo, así que puede estar equivocado. El resumidor vio solo los cinco mensajes viejos. Escribió que 4 + 5 no recibió respuesta, y listó una llamada `add` para ella que nunca corrió. La respuesta `The sum is 9.` estaba en los dos mensajes conservados, fuera de su vista. El middleware reemplazó los mensajes en el estado, así que los turnos posteriores empiezan desde el resumen.

Sin `trigger`, el middleware nunca resume. La página de middleware integrado dice lo mismo {{docs oss/python/langchain/middleware/built-in}}. En el kit, el modelo recibió los siete mensajes. Fija el trigger. El `keep` por defecto es `("messages", 20)`. La Parte 4 cubre `ContextEditingMiddleware`, que limpia resultados de herramienta viejos en lugar de un resumen.

## Un thread largo en un modelo real

**Medimos** threads largos en el guest del servidor x86, 32 vCPU y 48 GiB, con `create_agent`, `PostgresSaver` en PostgreSQL 16.15 y durabilidad por defecto. El modelo fue Qwen3 4B en Ollama en CPU, temperature 0, seed 42, con un contexto de 8192 tokens. El modelo de resumen fue el mismo modelo.

Cada variante fue un run de 200 turnos en un thread. Los turnos 1 a 5 dieron cinco hechos, y el resto cicló entre una respuesta simple, una llamada add y dos llamadas add paralelas. Cada 25 turnos, cinco preguntas de recall sobre los hechos corrieron en un fork del thread, para que nunca entraran en él. El script dio a cada variante unos 70 minutos.

| Variante | Resúmenes | Turno p50 sin / con una llamada de resumen | Prompt más grande | Turnos add correctos | Recall de los 5 hechos | Tamaño del thread |
|---|---|---|---|---|---|---|
| sin resumición | 0 | 7.4 s, y 308 a 621 s desde el turno 88 | 8,191 tokens, el contexto completo | 59 de 59 | 5 de 5 hasta el turno 75, luego 0 de 4 después del turno 94, y el quinto recibió HTTP 400 | 20.52 MB en el turno 90 |
| `("messages", 60)`, keep 7 | 13 | 5.5 s / 55.2 s | 2,146 tokens | 126 de 130 | 5 de 5 en los 8 probes | 12.42 MB en el turno 200 |
| `("tokens", 6000)`, keep 1,500 tokens | 4 | 7.5 s / 108.4 s | 5,985 tokens | 130 de 130 | 5 de 5 hasta el turno 50, 0 de 5 desde el turno 75 | 38.00 MB en el turno 200 |
| `("messages", 20)`, keep 1 | 39 | 5.4 s / 57.3 s | 1,219 tokens | 103 de 130: las sumas estaban correctas en 129, y la herramienta se saltó en 26 | 5 de 5 hasta el turno 75, luego 4 de 5 sin la palabra clave | 6.40 MB en el turno 200 |

[La figura](#fig-5-5) muestra la mediana de cada bloque de 25 turnos. Sin resumición, el turno mediano creció de 4.7 s en los turnos 1 a 25 a 11.2 s en los turnos 51 a 75. En el turno 88 el prompt alcanzó el contexto de 8,192 tokens. Desde entonces, cada llamada al modelo tomó unos 300 s en esta CPU, casi todo leyendo el prompt. Los turnos tomaron 308 a 621 s, y el run se detuvo en su límite de tiempo después del turno 94.

Ollama cortó la parte más vieja del prompt sin un error. Las respuestas se mantuvieron correctas. Pero cuatro preguntas de recall en el último checkpoint dijeron todas que el modelo no sabía. La quinta falló con HTTP 400, `request (8192 tokens) exceeds the available context size (8192 tokens)`.

Con un trigger, el turno mediano se mantuvo entre 5.4 y 7.5 s. El turno mediano con una llamada de resumen tomó 55 a 108 s, porque el resumen es una llamada al modelo más sobre los mensajes viejos. La llamada de resumen sola tomó 44 a 85 s en la mediana. LangChain, LangGraph y Postgres tomaron 18.9 a 24.7 ms de un turno en la mediana.

Un resumen puede perder hechos. El trigger de 6,000 tokens resumió primero en el turno 65. Desde el turno 75 en adelante, el modelo no conocía ninguno de los cinco hechos, en 6 de 6 probes. El trigger de 20 mensajes perdió la palabra clave desde el turno 100 en adelante. El trigger de 60 mensajes conservó los cinco en los 8 probes. Comprueba qué conserva tu resumen antes de confiar en un trigger.

Los mensajes de herramienta se mantuvieron emparejados en cada caso. 0 de 1,143 requests al modelo tuvieron un `ToolMessage` sin su llamada a herramienta (Qwen3 4B, guest del servidor x86). El issue #38352 reporta tales huérfanos después de un resumen, y no ocurrieron en nuestros runs.

```figure
id: fig-5-5
kind: chart
title: tiempo de turno a través de 200 turnos en Qwen3 4B, con y sin resumición
claim: Sin resumición un turno toma 5 a 10 minutos una vez que el contexto se llena en el turno 88, y con un trigger las medianas por bloque se mantienen en 4.4 a 9.2 s.
caption: Cada punto es el tiempo mediano de turno de 25 turnos en un run, un run por variante. Cada anillo abierto es un turno del run sin resumición después de que su prompt llenó el contexto. La banda sombreada abarca del percentil 10 al 90 de los mismos 25 turnos. El eje y está en escala log. De capture/lab/summary/long-threads-x86-real.json.
```

El thread aún creció con un resumen. Cada checkpoint viejo se queda en Postgres, así que el almacenamiento creció en línea recta. Con el trigger de 60 mensajes, creció de 5.98 MB en el turno 100 a 12.42 MB en el turno 200. Con el trigger de 6,000 tokens, creció de 17.58 MB a 38.00 MB. Un resumen limita lo que recibe el modelo. No limita lo que conserva el checkpointer.

## El crecimiento del checkpoint, y DeltaChannel

Un canal de mensajes simple guarda la lista entera en cada checkpoint. Un thread de n pasos entonces almacena alrededor de n al cuadrado sobre dos mensajes.

**DeltaChannel:** un tipo de canal en `langgraph.channels.delta` que guarda solo las escrituras nuevas de cada paso, más una captura completa. La captura viene después de `snapshot_frequency` updates al canal, 100 por defecto, o después de 5,000 pasos, lo que ocurra primero {{code libs/langgraph/langgraph/channels/delta.py:50-64}}. Está en beta en el pin.

El grafo del lab declara su canal de mensajes de tres maneras:

```listing
title: un canal simple y dos settings de DeltaChannel
source: capture/lab/T03-checkpoint-cost-x86/t03_ckpt.py
lang: python
---
    if mode == "plain":
        ann = add_messages
    elif mode == "delta100":
        ann = DeltaChannel(_messages_delta_reducer, snapshot_frequency=100)
    else:
        ann = DeltaChannel(_messages_delta_reducer, snapshot_frequency=1000)

    class S(TypedDict):
        messages: Annotated[list, ann]
        n: int
```

`_messages_delta_reducer` es la forma delta de `add_messages` en `langgraph.graph.message`. Su nombre empieza con `_`, así que es privado en el pin.

**Medimos** el costo del checkpoint en el guest del servidor x86 con `durability="sync"`, un mensaje de 400 caracteres por paso, y un thread por run. Corrimos 3 runs a 10, 100 y 1,000 pasos y 1 run a 5,000, para `InMemorySaver`, `SqliteSaver` y `PostgresSaver`. En Postgres, un thread simple contuvo 0.05 MB a 10 pasos y 3.08 MB a 100. Contuvo 292.58 MB a 1,000 pasos y 7,289.37 MB a 5,000.

Con `DeltaChannel` y una captura cada 100 pasos, el thread de 5,000 pasos contuvo 81.2 MB. Con una captura cada 1,000, contuvo 15.7 MB. Desde 1,000 pasos en adelante, el thread simple tuvo el mismo tamaño en los tres savers, dentro de 0.05 por ciento. [La figura](#fig-5-5b) plotea cada run.

```figure
id: fig-5-5b
kind: chart
title: almacenamiento de un thread por pasos, simple y DeltaChannel
claim: Un canal de mensajes simple almacena 7,289 MB después de 5,000 pasos, y DeltaChannel almacena 81 MB con capturas cada 100 pasos y 16 MB cada 1,000.
caption: Ambos ejes están en escala log. Cada punto es un run en PostgresSaver, tres runs a 10 a 1,000 pasos y uno a 5,000. De capture/lab/summary/checkpoint-cost-x86.json.
```

El tiempo de escritura creció con el thread simple también. El `put` mediano de los últimos 10 pasos en Postgres fue de 2.88 ms a 10 pasos a 148.65 ms a 5,000. Con cualquiera de los dos settings de `DeltaChannel` se mantuvo entre 1.02 y 1.18 ms.

Las lecturas fueron al revés. A 1,000 pasos en Postgres, `get_state` tomó 29.28 a 31.8 ms en el thread simple. Con `DeltaChannel` tomó 43.24 a 65.61 ms, lo mejor de tres lecturas en cada run. Un canal delta reconstruye la lista a partir de sus escrituras desde la última captura. [La sección 2.6](#s-checkpoint-growth-and-the-cost-of-a-superstep) encontró la misma dirección en un agente real en `SqliteSaver`, a una escala menor. Después de 100 round trips, una lectura tomó 2.76 ms con `DeltaChannel` contra 2.59 ms simple.

La página de pregel lista dos reglas para `DeltaChannel` {{docs oss/python/langgraph/pregel}}. No cambies un canal persistido entre delta y simple, porque los dos codifican checkpoints de maneras distintas. No muevas un thread que usó `DeltaChannel` a un LangGraph anterior a 1.2, porque no puede leer el formato delta. El issue #7714 midió un costo de tokens de los checkpoints, y un maintainer lo cerró, porque los checkpoints no se envían al modelo {{issue 7714}}. Nuestros números concuerdan: el costo de un checkpoint es almacenamiento y tiempo, y el costo del contexto es tokens.

```takeaways
- Fija un trigger en SummarizationMiddleware, porque el defecto nunca resume.
- Recorta en turnos completos, y comprueba que ningún ToolMessage empiece la lista.
- Espera que el tiempo de turno crezca con el thread cuando nada limite el contexto.
- Dimensiona el trigger por debajo del contexto del modelo, porque un contexto lleno se corta en silencio y luego se rechaza.
- Prueba qué conserva un resumen con preguntas de recall, porque un resumen puede soltar hechos.
- Usa DeltaChannel para un canal de mensajes largo, y mantén su tipo por toda la vida del thread.
- Poda los checkpoints viejos tú mismo, porque un resumen no encoge el checkpointer. Con DeltaChannel, conserva la captura y las escrituras posteriores a ella, o guarda una captura completa primero.
```

Sources: capture/s_start.py, capture/s_middleware.py, capture/out/02-messages.txt, capture/out/10-mw-summarization.txt; capture/lab/summary/long-threads-x86-real.json, capture/lab/summary/checkpoint-cost-x86.json, capture/lab/summary/checkpoint-reads-x86.json, capture/lab/T10-long-threads-x86-real/01-turns-none.jsonl, capture/lab/T10-long-threads-x86-real/01-turns-msgs60_keep7.jsonl, capture/lab/T10-long-threads-x86-real/01-turns-tok6000_keep1500.jsonl, capture/lab/T10-long-threads-x86-real/01-turns-msgs20_keep1.jsonl, capture/lab/T10-long-threads-x86-real/02-none-probe-after-deadline.log, capture/lab/T10-long-threads-x86-real/t10r_long.py, capture/lab/T03-checkpoint-cost-x86/01-steps.jsonl, capture/lab/T03-checkpoint-cost-x86/02-steps-5000.jsonl, capture/lab/T03-checkpoint-cost-x86/t03_ckpt.py; libs/langchain_v1/langchain/agents/middleware/summarization.py and libs/core/langchain_core/messages/utils.py at langchain==1.5.0; libs/langgraph/langgraph/channels/delta.py and libs/langgraph/langgraph/graph/message.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/short-term-memory, oss/python/langchain/middleware/built-in, oss/python/langgraph/pregel); GitHub issues langchain-ai/langchain#38352 and langchain-ai/langgraph#7714.