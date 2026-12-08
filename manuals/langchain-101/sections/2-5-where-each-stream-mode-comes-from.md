# Stream modes en su fuente, y el buffer de proyección v3

> Lee una proyección v3 por mensaje, o los eventos crudos, porque un bucle que lee el reasoning primero mostró la respuesta de un modelo de reasoning con 8.8 a 9.0 s de retraso.

Cambias una UI de chat a un modelo de reasoning y a `stream_events(version="v3")`. Los streams de thinking viven media minute. Luego la respuesta aparece en un solo bloque, después de una pausa tan larga como la respuesta misma. El log de tu servidor muestra que el modelo envió la respuesta token por token. Los tokens estaban en el proceso todo el tiempo, en un buffer que no sabías que tenías.

Al terminar esta sección puedes nombrar la función que produce cada stream mode y el momento del superstep en que lo hace. También puedes explicar el issue langchain#38484 a partir del código, y escribir un consumidor v3 que muestre cada token cuando llega.

## Una cola, siete modes, seis productores

Cada stream mode de `stream()` escribe a una cola. El bucle la drena entre finalizaciones de tareas, y el formato v2 envuelve cada ítem como un `StreamPart` con `type`, `ns` y `data` {{code libs/langgraph/langgraph/pregel/main.py:4436-4449}}. Grabamos el stack de llamadas en el momento en que cada ítem fue a la cola:

| Mode | Productor | Cuándo |
|---|---|---|
| `checkpoints`, `debug` | `_prepare_tasks_and_emit_checkpoint` {{code libs/langgraph/langgraph/pregel/_loop.py:806-809}} | al inicio del siguiente superstep |
| `tasks` | `tick` {{code libs/langgraph/langgraph/pregel/_loop.py:697-699}} | cuando las tareas se planean, y de nuevo con cada resultado |
| `updates` | `put_writes`, luego `output_writes` {{code libs/langgraph/langgraph/pregel/_loop.py:563-565}} | a medida que cada tarea termina |
| `values` | `after_tick` {{code libs/langgraph/langgraph/pregel/_loop.py:743-745}} | después de la fase de update |
| `messages` | `StreamMessagesHandler.on_llm_new_token` {{code libs/langgraph/langgraph/pregel/_messages.py:175-188}} | por cada token del modelo, por callback |
| `custom` | el closure `stream_writer` {{code libs/langgraph/langgraph/pregel/main.py:2954-2967}} | cuando tu código llama al writer |

Dos filas importan en la práctica. `updates` llega por tarea, así que una tarea paralela lenta no retrasa la update de una rápida. `values` espera al superstep completo. Un run de `create_agent` con cada mode encendido, con Qwen3 4B en el guest del servidor x86, muestra el orden:

```listing
title: cada mode de un run de agente, por tiempo
source: capture/lab/internals/05-streaming/trace.txt
lang: text
note: El final del primer paso del modelo, el paso de las herramientas y el inicio de la respuesta. El resto del run está cortado.
---
     1894.5 ms  messages    AIMessageChunk chunk text='' node=model step=1
     1894.6 ms  messages    AIMessageChunk chunk text='' node=model step=1
     1894.6 ms  updates     keys=['model']
     1894.6 ms  tasks       result model
     1894.6 ms  debug       type=task_result step=1
     1895.5 ms  values      2 messages
     1895.5 ms  checkpoints step=1 next=['tools']
     1895.5 ms  debug       type=checkpoint step=1
     1895.5 ms  tasks       start tools
     1895.5 ms  debug       type=task step=2
     1899.6 ms  custom      {'progress': 'looking up Paris'}
     1899.6 ms  messages    ToolMessage chunk text='Paris: sunny' node=tools step=2
…
     2658.7 ms  messages    AIMessageChunk chunk text='The' node=model step=3
     2726.1 ms  messages    AIMessageChunk chunk text=' weather' node=model step=3
```

El primer paso del modelo tomó 1.89 s y no transmitió texto, porque su respuesta fue una llamada a herramienta. El paso de las herramientas tomó 4.5 ms. La respuesta luego transmitió un token cada ~67 ms. Estos tiempos vienen de un run en un guest cargado, así que lee el orden de los modes y no los tiempos. [La figura](#fig-2-5) coloca cada mode en las fases del run.

```figure
id: fig-2-5
kind: timeline
title: dónde se produce cada stream mode en un run de agente
claim: updates, messages y custom se producen mientras las tareas corren, values después de la fase de update, y checkpoints solo cuando empieza el siguiente superstep.
caption: El eje x son milisegundos desde el inicio de un run de create_agent, en tres tramos acercados con cortes entre ellos. Cada fila es un stream mode, y cada tick es un ítem. La banda sombreada es el superstep de las herramientas, las etiquetas de arriba nombran los pasos del modelo, y los números siguen las notas bajo el eje. De capture/lab/internals/05-streaming/trace.txt.
```

## El stream v3 lo jala el lector

`stream_events(version="v3")` no ejecuta ningún hilo en background. Ejecuta el grafo solo cuando el lector pide más. Una proyección como `message.text` guarda una lista de deltas y un cursor. Cuando el cursor llega al final de la lista, el iterador llama a `_request_more`, que ejecuta el grafo hasta que llega un evento nuevo {{code libs/core/langchain_core/language_models/chat_model_stream.py:247-269}} {{code libs/langgraph/langgraph/stream/run_stream.py:136-160}}. El iterador se detiene cuando la proyección se marca como terminada.

Cada evento jalado va a cada proyección de su mensaje. Un delta de texto va a la lista de `message.text`, incluso cuando nadie lee esa lista todavía.

## La causa de langchain#38484

El issue langchain#38484 reporta que un consumidor v3 recibe la respuesta final en una ráfaga {{issue langchain#38484}}. [La sección 5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) la reprodujo. El código muestra por qué.

Las tres proyecciones de un mensaje se marcan terminadas en un solo lugar, cuando el mensaje completo termina {{code libs/core/langchain_core/language_models/chat_model_stream.py:1092-1094}}. El final del bloque de reasoning finaliza ese bloque, y no completa `message.reasoning` {{code libs/core/langchain_core/language_models/chat_model_stream.py:962-976}}. Así que este bucle no puede salir de su primer `for` hasta que el último token de texto haya llegado:

```listing
title: los tres bucles consumidores de la captura
source: capture/lab/internals/05-streaming/run.py
lang: python
---
    for message in stream.messages:
        if pattern == "reasoning_then_text":
            for d in message.reasoning:
                got.append((now(), "reasoning", d))
            for d in message.text:
                got.append((now(), "text", d))
        elif pattern == "text_only":
            for d in message.text:
                got.append((now(), "text", d))
        elif pattern == "raw_events":
            for ev in message:
                if ev.get("event") == "content-block-delta":
                    delta = ev.get("delta", {})
                    kind = "reasoning" if delta.get("type") == "reasoning-delta" else "text"
                    got.append((now(), kind, delta.get("reasoning") or delta.get("text")))
```

Mientras el bucle de reasoning espera, jala los deltas de texto a la lista de `message.text`. Cuando el mensaje termina, el segundo bucle los encuentra todos allí.

**Medimos** los tres bucles en el guest del servidor x86 con Qwen3 8B, reasoning encendido, a través de `create_agent`, 5 runs por bucle, con los bucles intercalados. El tiempo de envío es cuando el stream HTTP de Ollama le dio la parte a LangChain. Cada run tuvo 211 deltas de reasoning y luego 60 deltas de texto:

```listing
title: el run 0 de cada bucle
source: capture/lab/internals/05-streaming/trace.txt
lang: text
---
  run 0 reasoning_then_text  emitted r/t=211/60 received r/t=211/60 text emit [31688.1, 40330.7] spread 8642.6 ms; text receive [40474.7, 40474.8] spread 0.1 ms; text lag median/max [4635.1, 8786.6]; reasoning lag median/max [0.7, 7.0]
  run 0 text_only            emitted r/t=211/60 received r/t=0/60 text emit [32307.5, 41001.4] spread 8693.9 ms; text receive [32308.2, 41002.2] spread 8694.0 ms; text lag median/max [0.7, 4.6]; reasoning lag median/max None
  run 0 raw_events           emitted r/t=211/60 received r/t=211/60 text emit [32819.0, 42027.1] spread 9208.1 ms; text receive [32819.8, 42027.8] spread 9208.0 ms; text lag median/max [0.7, 0.9]; reasoning lag median/max [0.7, 4.0]
```

En 5 de 5 runs, el bucle que leyó el reasoning primero recibió los 60 deltas de texto dentro de 0.1 ms entre sí. El modelo los había enviado a lo largo de 8.6 a 8.9 s. Esto es un run en un guest cargado, así que léelo como un orden. Las filas del Mac en la sección 5.1 dan el lag como 4.0 a 8.5 s.

Sus deltas de reasoning llegaron en vivo. El bucle text-only recibió el texto con un lag mediano de 0.7 ms y un máximo de 4.9 ms en 300 deltas. El bucle raw los recibió con una mediana de 0.7 ms y un máximo de 0.9 ms. [La figura](#fig-2-5b) pone el run 0 de cada bucle en un solo eje.

```figure
id: fig-2-5b
kind: timeline
title: deltas de texto enviados y recibidos bajo tres bucles consumidores v3
claim: El bucle que lee el reasoning primero recibe los 60 deltas de texto de una vez, 8.8 s después del primer envío, y los otros bucles reciben cada uno dentro de 5 ms.
caption: Cada par de filas es un bucle, el run 0 de cinco. Los ticks oliva son envíos del modelo, y los ticks de abajo son los momentos en que el bucle recibió un delta. La banda rosa es el span en el que el texto esperó. El reasoning corrió antes del span mostrado. De capture/lab/internals/05-streaming/v3_38484.json y capture/lab/internals/05-streaming/trace.txt.
```

Un pull request cerrado para el issue, #38533, pasó la run config a `model_.invoke` en `create_agent` {{code libs/langchain_v1/langchain/agents/factory.py:1509}}. Ese cambio no toca este mecanismo. En el mismo agente, los bucles text-only y raw ya recibían cada delta en vivo, así que los callbacks del modelo llegan al stream sin él.

## El consumidor que hay que escribir

Elige una de dos formas. Cuando muestres solo la respuesta, lee `message.text` solo. Cuando muestres reasoning y respuesta, lee los eventos crudos de cada mensaje y cambia según el tipo de delta, como hace la rama `raw_events` de arriba. Cada delta llega a tu UI en el orden en que el modelo lo envió.

No leas dos proyecciones de un mensaje una después de otra. La regla se sostiene para `message.tool_calls` también, que [la sección 5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) midió. Una proyección que lees de segunda siempre espera el final del mensaje.

```takeaways
- Usa updates cuando necesites cada resultado de tarea en cuanto exista, y values para estados completos.
- Lee una proyección v3 por mensaje, o itera los eventos crudos y cambia según el tipo de delta.
- Nunca leas message.reasoning antes que message.text en un bucle.
- No esperes un cambio en create_agent que arregle langchain#38484, porque la causa está en la proyección.
```

Sources: capture/lab/internals/05-streaming/trace.txt, capture/lab/internals/05-streaming/run.py, capture/lab/internals/05-streaming/v3_38484.json, capture/lab/internals/common/real.py; libs/langgraph/langgraph/pregel/main.py, libs/langgraph/langgraph/pregel/_loop.py, libs/langgraph/langgraph/pregel/_messages.py, and libs/langgraph/langgraph/stream/run_stream.py at langgraph 1.2.22; libs/core/langchain_core/language_models/chat_model_stream.py at langchain-core 1.8.0; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0; issue langchain-ai/langchain#38484 and pull request #38533.