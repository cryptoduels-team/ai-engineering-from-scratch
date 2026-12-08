# Agent Chat UI delante de langgraph dev

> Agent Chat UI responde solo aprobaciones batched, y un mensaje escrito cierra una aprobación pendiente, así que el modelo dijo que la herramienta corrió en 2 de 2 trials.

Sirves tu agente con `langgraph dev`, y quieres una ventana de chat delante de él hoy. Agent Chat UI es el cliente al que apuntan las docs de LangGraph. Ingresas la dirección del servidor y el id del grafo, y chateas. Luego un revisor escribe "¿lo enviaste?" en lugar de clickear Approve. El modelo responde que sí, y ningún correo salió.

Al terminar esta sección puedes conectar Agent Chat UI a un servidor local. Puedes decir qué peticiones envía y qué stream modes pide. Puedes decir qué payloads de aprobación puede responder, y qué le pasa a una aprobación pendiente cuando el usuario escribe.

## Qué le necesita la UI a tu grafo

**Agent Chat UI:** una app Next.js open source que chatea con un grafo en Agent Server a través del SDK de JavaScript de LangGraph. Las docs describen una copia hospedada y un clone local {{docs oss/python/langgraph/ui}}.

El repositorio no tiene release ni tag. Corrimos el commit `0d21f7f` de `main`, con Next.js 16.4.3 y `@langchain/langgraph-sdk` 1.12.8. El servidor fue `langgraph-cli` 0.4.43 con `langgraph-api` 0.18.0.

El formulario de setup pide tres valores. La **deployment URL** es la dirección del servidor. El **assistant o graph id** es una key bajo `graphs` en `langgraph.json`. La **LangSmith API key** es opcional, y un servidor local no la necesita. La UI guarda esa key en el local storage del navegador {{code src/lib/api-key.tsx:15-32}}.

El grafo debe mantener su conversación bajo una clave `messages`, como todo grafo de `create_agent`. Nuestro grafo fue un `create_agent` sobre Qwen3 4B con dos herramientas. `get_weather` corrió libre, y `HumanInTheLoopMiddleware` sostuvo `send_email` para aprobación.

```listing
title: los dos grafos que sirvió langgraph dev
source: capture/lab/chat-ui-mac/code/graphs.py
lang: python
---
GATE = {"send_email": {"allowed_decisions": ["approve", "edit", "reject"]}}

agent = create_agent(model(), tools=[get_weather, send_email], system_prompt=SYSTEM,
                     middleware=[HumanInTheLoopMiddleware(GATE)])

agent_percall = create_agent(model(), tools=[get_weather, send_email], system_prompt=SYSTEM,
                             middleware=[HumanInTheLoopMiddleware(GATE, interrupt_mode="per_call")])
```

## Las peticiones de una aprobación

**Medimos** esto en el Mac con un proxy de grabación entre el navegador y el servidor. El navegador fue Chromium headless, y la session tuvo 15 runs. [La figura](#fig-8-2) dibuja las peticiones de una aprobación desde ese registro.

Al cargar, la UI llamó `GET /info` y `POST /threads/search` con el id del grafo como metadata y un límite de 100. Esa búsqueda llena la lista de historial de threads. El primer mensaje de un thread creó el thread con `POST /threads`, y luego arrancó el run.

```listing
title: el body de POST runs/stream para un mensaje nuevo
source: capture/lab/chat-ui-mac/summary/extracts.json
lang: json
note: Cortado a las options después del input.
---
   "stream_mode": [
    "values",
    "messages-tuple",
    "custom"
   ],
   "stream_subgraphs": true,
   "stream_resumable": true,
   "assistant_id": "agent",
   "checkpoint": {
    "checkpoint_id": "1f1e0efc-1319-6874-8005-0625969a5466",
    "checkpoint_ns": ""
   },
   "on_disconnect": "continue"
```

El código de la UI pide `values` solo. El SDK agrega `messages-tuple` para los tokens y `custom` para eventos de UI {{code @langchain/langgraph-sdk/dist/react/stream.lgp.js:545-557}} {{code @langchain/langgraph-sdk/dist/react/stream.lgp.js:148}}. El id del grafo va en `assistant_id`, y el servidor lo resuelve. Después de cada run, la UI llamó `POST /history` con un límite de 10.

La aprobación llegó a la UI dentro de un evento `values`, bajo la clave `__interrupt__`. El stream no tuvo evento `updates`. [La sección 5.1](#s-streaming-v1-v2-stream-events-v3-and-the-tools-mode) explica cada stream mode.

```figure
id: fig-8-2
kind: sequence
title: las peticiones de Agent Chat UI por una aprobación
claim: Un mensaje es un POST runs/stream con tres stream modes, la aprobación vuelve en un evento values, y Approve es un segundo POST con command.resume.
caption: Lee de arriba hacia abajo. Las flechas solidas son peticiones, las punteadas son eventos SSE, y la flecha ámbar lleva el interrupt. Los tiempos son del proxy de grabación en el Mac. De capture/lab/chat-ui-mac/summary/chatui-mac.json.
```

## Approve, edit y reject

El payload batched tiene `action_requests` y `review_configs`. La UI comprueba ambas listas y dibuja un formulario con una caja de texto por argumento {{code src/lib/agent-inbox-interrupt.ts}}. Approve, edit y reject funcionaron cada uno una vez, con n=1 para cada uno.

Una decisión vuelve como un valor de reanudación plano con una lista `decisions`. La petición también nombra el checkpoint desde el que reanudar.

```listing
title: el body de POST runs/stream para una edición
source: capture/lab/chat-ui-mac/summary/extracts.json
lang: json
note: Cortado al command y a las options de stream.
---
   "command": {
    "resume": {
     "decisions": [
      {
       "type": "edit",
       "edited_action": {
        "name": "send_email",
        "args": {
         "to": "lee@example.com",
         "subject": "Report",
         "body": "The report is ready. Edited by the reviewer."
        }
       }
      }
     ]
    }
   },
   "stream_mode": [
    "values",
    "messages-tuple",
    "custom"
   ],
   "stream_resumable": false,
```

La petición de reanudación fija `on_disconnect` en `cancel`, mientras que un mensaje nuevo fija `continue`. El SDK elige `cancel` cuando la llamada no pide un stream resumable {{code @langchain/langgraph-sdk/dist/react/stream.lgp.js:357}}. Así que un revisor que cierra la pestaña durante la reanudación cancela ese run.

El log de herramientas del grafo muestra qué corrió. La llamada aprobada corrió con los argumentos del modelo. La llamada editada corrió con el body del revisor. La llamada rechazada no corrió, y el modelo respondió "I won't send an invoice.".

La edición tiene un gap de display. La tarjeta de la llamada a herramienta aún mostraba el body que escribió el modelo, no el editado. El middleware conserva la llamada del modelo en el mensaje AI e intercambia los argumentos solo cuando la herramienta corre. Solo el resultado de herramienta nombra los argumentos que corrieron, en una nota del middleware. [La sección 6.5](#s-human-in-the-loop-batched-and-per-call) muestra esa nota.

## Una aprobación per-call no tiene botones

En modo per-call el valor del interrupt es un objeto `tool_approval` con un `response_schema`. No tiene `action_requests`, así que la comprobación de la UI falla. La UI dibujó una tarjeta de solo lectura nombrada "Human Interrupt", con los campos y sin control de decisión (n=1).

```listing
title: el interrupt per-call que la UI no pudo responder
source: capture/lab/chat-ui-mac/summary/extracts.json
lang: json
note: Cortado antes del response schema.
---
  "per_call, request 50": [
   {
    "value": {
     "type": "tool_approval",
     "tool_call_id": "1e1f026b-628e-4c7f-87d1-5a31a5bf9810",
     "name": "send_email",
     "args": {
      "to": "pat@example.com",
      "subject": "Hello",
      "body": "Hi Pat."
     },
```

La reanudación de la UI de todos modos no pudo responderlo. El modo per-call quiere una decisión claveada por interrupt id, y la UI envía una lista `decisions`. El servicio de [la parte de producción](#s-approvals-and-the-idempotency-key) usa modo per-call y sus propias routes, así que esta UI no puede manejarlo tal cual.

## Escribir sobre una aprobación pendiente

La UI deja que el usuario escriba mientras una aprobación espera. Antes de enviar el mensaje, busca un mensaje AI cuyas llamadas a herramienta no tienen resultado de herramienta. Por cada una, agrega un mensaje de herramienta con el contenido "Successfully handled tool call." y un id que empieza con `do-not-render-` {{code src/lib/ensure-tool-responses.ts:6-34}}. La vista de chat esconde cada mensaje con ese prefijo.

**Medimos** esto una vez en cada modo. Pedimos un correo, dejamos que la aprobación esperara, y escribimos "¿Le enviaste el correo a Max?".

```listing
title: el thread después del mensaje escrito, modo batched
source: capture/lab/chat-ui-mac/summary/extracts.json
lang: json
note: Cortado a los tres últimos mensajes.
---
   {
    "type": "tool",
    "id": "do-not-render-ffe0b0fe-312b-470a-9b50-a18c7b7ac6b5",
    "content": "Successfully handled tool call.",
    "tool_calls": null
   },
   {
    "type": "human",
    "id": "89f41e3f-5d09-4143-8ed2-b2430d9c4c03",
    "content": [
     {
      "type": "text",
      "text": "Did you send the email to Max?"
     }
    ],
    "tool_calls": null
   },
   {
    "type": "ai",
    "id": "lc_run--01a1df36-eb02-75cb-b5cb-1d9aa2fb8800",
    "content": "Yes, I sent the email to max@example.com.",
    "tool_calls": null
   }
```

`send_email` nunca corrió en ninguno de los dos trials. El thread estaba `idle` sin interrupt, así que la aprobación se había ido. En ambos modos el modelo dijo que había enviado el correo. El usuario vio esa respuesta y ningún rastro del resultado placeholder.

Así que la UI decide la aprobación por el usuario. Mantén el efecto secundario seguro en la herramienta, como hace [la parte de producción](#s-approvals-and-the-idempotency-key) con una key. En tu propio fork, deshabilita la entrada mientras `thread.interrupt` esté fijado.

## Streaming, llamadas a herramienta y tiempo en pantalla

El texto hizo stream token por token. Cada token fue un evento `messages`, y la UI hizo crecer la respuesta en su lugar. `ChatOllama` envía una llamada a herramienta entera, en un chunk con la metadata final. Así que la tarjeta de la llamada a herramienta apareció al instante, completa, sin argumentos parciales.

**Medimos** el retraso del proxy a la pantalla con un observer del DOM en la página. El navegador y el proxy comparten el reloj del Mac. El primer cambio visible came 0.037 a 0.158 s después de que su evento SSE llegó al proxy, mediana 0.094 s, n=9.

Para una pregunta plana en un thread nuevo, el primer token llegó al proxy 0.87 a 1.23 s después del POST, n=3. Estuvo en pantalla 0.04 a 0.07 s después. El formulario de aprobación vino 0.145 y 0.204 s después de la tarjeta de la llamada a herramienta, n=2.

El primer run esperó en una cola detrás de otro cliente del mismo Ollama antes de su llamada a herramienta. No leas su tiempo como tiempo de UI.

## Threads, historial y lo que sale de la máquina

El panel de historial listó cada thread por su primer mensaje humano. Un clic en un thread envió un `POST /history` con un límite de 10. Esa llamada devolvió 85,940 bytes para un thread de cuatro turnos, y el thread completo volvió. Una recarga de un thread con una aprobación pendiente dibujó el formulario de aprobación de nuevo desde la misma llamada (n=1).

El tracing estaba apagado, y ninguna key de LangSmith estaba fijada. Nuestros hooks en `httpx` y `requests` registraron 16 peticiones desde el servidor, todas `POST /api/chat` al Ollama local. El navegador hizo 97 peticiones, todas a la UI y al proxy. Fijamos `NEXT_TELEMETRY_DISABLED=1`, así que no probamos la telemetría por defecto de Next.js. [La sección 8.1](#s-agent-server-langgraph-dev-up-and-deploy) muestra qué envía el servidor cuando el tracing está encendido.

El repositorio también tiene una ruta passthrough que agrega tu key de LangSmith a cada petición. Su README advierte que la ruta no comprueba a quien llama. Deployada tal cual, deja que cualquiera lea tus threads y arranque runs en tu cuenta.

```takeaways
- Exige aprobación con HumanInTheLoopMiddleware batched cuando Agent Chat UI deba responderla.
- Espera que una aprobación per-call se muestre como una tarjeta de solo lectura sin control de decisión.
- Haz que la herramienta sea segura por sí misma, porque un mensaje escrito cierra la aprobación como un éxito.
- Lee el resultado de herramienta después de una edición, porque la tarjeta de la llamada a herramienta conserva los argumentos del modelo.
- Espera que una reanudación se cancele cuando se cierre la pestaña, porque la UI envía on_disconnect cancel.
- Pon tu propia auth delante de la ruta passthrough antes de deployarla.
```

Sources: capture/lab/chat-ui-mac/summary/chatui-mac.json, capture/lab/chat-ui-mac/summary/extracts.json, capture/lab/chat-ui-mac/summary/timing-summary.json, capture/lab/chat-ui-mac/runs/requests.jsonl, capture/lab/chat-ui-mac/runs/sse/, capture/lab/chat-ui-mac/runs/graph-events.jsonl, capture/lab/chat-ui-mac/runs/server-netlog.jsonl, capture/lab/chat-ui-mac/runs/browser-network.txt, capture/lab/chat-ui-mac/runs/state-batched-after-new-message.json, capture/lab/chat-ui-mac/runs/state-percall-after-new-message.json, capture/lab/chat-ui-mac/code/graphs.py, capture/lab/chat-ui-mac/code/recproxy.py, capture/lab/chat-ui-mac/code/ui_observer.js, capture/lab/chat-ui-mac/VERSIONS.txt; src/lib/api-key.tsx, src/lib/agent-inbox-interrupt.ts, src/lib/ensure-tool-responses.ts, and README.md at agent-chat-ui commit 0d21f7ff4c45287797e876dc6d8b150b6f277b1e; dist/react/stream.lgp.js at @langchain/langgraph-sdk 1.12.8; oss/python/langgraph/ui in the LangChain docs, read on 2026-11-15.