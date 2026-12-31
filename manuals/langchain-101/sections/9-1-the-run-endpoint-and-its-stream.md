# El endpoint de ejecuciones: StreamingResponse y una tarea por ejecución

> Arranca cada ejecución como una tarea asyncio que escribe eventos a una queue: la respuesta HTTP solo lee, y un cliente que se vaya no cancela la ejecución.

Pones `agent.astream` dentro de una route de FastAPI y devuelves sus chunks como server-sent events. Funciona hasta que un teléfono pierde señal a mitad de un reembolso. Cuando un cliente se desconecta, Starlette cancela el task group de la respuesta {{code starlette/responses.py:247-285}}. El cancel también alcanza a `astream`, porque corre en ese grupo.

Al terminar esta sección puedes construir la forma que usa esta parte. Una route arranca una ejecución, una tarea lo posee, y un stream solo lee. También puedes decir qué eventos recibe el cliente, y en qué orden.

## El servicio en una página

El servicio de referencia es una app FastAPI con un `create_agent` y una base de datos Postgres. Tiene seis routes.

| Route | Qué hace |
|---|---|
| `POST /threads` | crea un thread y registra su owner |
| `POST /threads/{id}/runs` | arranca una ejecución con un mensaje del usuario, y hace stream de sus eventos |
| `POST /threads/{id}/approve` | responde una aprobación pendiente, y hace stream del resto de la ejecución |
| `GET /threads/{id}/state` | devuelve los mensajes, los next nodes y los interrupts pendientes |
| `GET /memories` | lista las notas guardadas para quien llama |
| `GET /healthz` | reporta que el proceso está arriba |

El agente tiene seis herramientas, un stack de middleware que explica [la sección 9.5](#s-timeouts-retries-backup-model-and-shutdown), y el checkpointer y store de [la sección 9.2](#s-postgres-checkpointer-store-and-owner-check). El modelo es un setting: `ollama:<name>` o `anthropic:<name>`.

El stack tiene ocho middleware, y tres de ellos agregan nodos. [La figura](#fig-9-1b) dibuja el grafo compilado de `build_agent` desde su texto Mermaid. El kit lo construye con modelos que nunca se llaman, y con un sustituto para el módulo OpenTelemetry. `Tracing` y `ToolTimeout` solo tienen wrap hooks, así que el sustituto no cambia ningún nodo.

```figure
id: fig-9-1b
kind: structure
title: el grafo del agente del servicio
claim: Cuatro nodos de hook de tres middleware se sientan alrededor de model, y ModelCallLimitMiddleware puede terminar el run antes o después de la llamada a modelo.
caption: Lee desde __start__ arriba. Las cajas azules son nodos de hook. Los otros cinco middleware envuelven la llamada a modelo o las llamadas a herramienta y no agregan nodo. De capture/out/54-draw-service-agent.txt.
```

## Una tarea posee la ejecución

**Run task:** la tarea `asyncio` que itera `agent.astream` para una ejecución y pone cada evento en una queue. La route la arranca y devuelve al instante. La respuesta lee la queue.

```listing
title: la route arranca una tarea, y la respuesta lee su queue
source: capture/lab/prodapp-mac/code/app/server.py
lang: python
---
    async def start(self, user_id, thread_id, payload):
        if not await self.locks.acquire(thread_id):
            raise HTTPException(409, "a run is already active on this thread")
        queue = asyncio.Queue()
        task = asyncio.create_task(self.run(user_id, thread_id, payload, queue))
        self.active[thread_id] = task
        task.add_done_callback(lambda _: self.active.pop(thread_id, None))
        return queue
```

Tres cosas vienen de esa separación. Un cliente que se desconecta termina la respuesta, y la run task no lo ve. El servicio mantiene una lista de tareas activas, así que un shutdown puede esperarlas, como muestra [la sección 9.5](#s-timeouts-retries-backup-model-and-shutdown). El lock del thread se toma antes de que arranque la tarea y se libera en su `finally`. Así que una segunda ejecución en el mismo thread recibe 409 al instante.

```listing
title: la run task libera el lock, y luego envía done
source: capture/lab/prodapp-mac/code/app/server.py
lang: python
---
    async def run(self, user_id, thread_id, payload, queue):
        status, started = "cancelled", time.perf_counter()
        try:
            status = await self.traced(user_id, thread_id, payload, queue)
        finally:
            seconds = round(time.perf_counter() - started, 4)
            event("run.end", thread_id=thread_id, status=status, seconds=seconds)
            await self.locks.release(thread_id)
            queue.put_nowait(("done", {"status": status, "seconds": seconds}))
            queue.put_nowait(None)
```

El orden en el `finally` importa. El lock se libera antes de enviar `done`. Si no, un cliente que arranca su siguiente ejecución al leer `done` puede competir con el release y recibir un 409.

**Medimos** lo que le hace a una ejecución un cliente que se va, en el Mac con Qwen3 4B, cinco trials. Cada trial pidió una pregunta de FAQ y cerró la conexión tras el primer evento SSE, 245 a 1910 ms después. Luego posteó un segundo mensaje al thread al instante, y leyó el estado hasta que la ejecución terminó.

- El segundo post recibió 409 en 5 de 5 trials, porque la primera ejecución aún tenía el thread.
- La ejecución terminó en 5 de 5 trials, con status `done` después de 3.56 a 4.71 s. Cada thread terminó con el mensaje humano, una llamada `search_faq`, su resultado y una respuesta final.

## Los eventos en el stream

La run task le pide a `astream` dos stream modes a la vez, `messages` y `updates`, con `version="v2"`. Convierte cada parte en `token`, `tool_call`, `tool_result` o `interrupt`. La run task agrega `done` al final, y `error` cuando la ejecución lanza.

```listing
title: cómo las partes de stream se vuelven eventos SSE
source: capture/lab/prodapp-mac/code/app/server.py
lang: python
---
def to_events(part):
    if part["type"] == "messages":
        chunk, meta = part["data"]
        if chunk.type == "AIMessageChunk" and chunk.text and meta.get("langgraph_node") == "model":
            yield "token", {"text": chunk.text}
        return
    for node, update in part["data"].items():
        if node == "__interrupt__":
            for item in update:
                yield "interrupt", {"id": item.id, **item.value}
            continue
        if node not in ("model", "tools") or not isinstance(update, dict):
            continue
```

El filtro por el nombre del nodo está por una razón. El middleware de summarization corre como un nodo propio. Su update remueve cada mensaje y escribe el resumen y los mensajes conservados de vuelta {{code libs/langchain_v1/langchain/agents/middleware/summarization.py:551-557}}. Así que repite mensajes AI que el cliente ya vio. Sin el filtro, un cliente recibiría esos eventos `tool_call` de nuevo. Los tokens vienen solo del nodo `model`, así que el texto de un resumen nunca llega al cliente.

**Medimos** una conversación de tres peticiones en el Mac con Qwen3 4B, y registramos el tiempo que cada evento tardó en llegar al cliente. El modelo ya estaba cargado.

| Petición | Primer evento | Eventos, en orden | `done` |
|---|---|---|---|
| pregunta de orden | `tool_call` a 682 ms | `tool_call`, `tool_result` a 698 ms, 30 tokens desde 1016 ms | 1527 ms |
| reembolso de 8900 cents | `tool_call` a 2090 ms | `tool_call`, `interrupt` a 2122 ms | 2125 ms, status `interrupted` |
| aprobación | `tool_result` a 32 ms | `tool_result`, 38 tokens desde 765 ms | 2158 ms |

Cada evento `tool_call` llegó al cliente dentro de 30 ms del fin de su llamada a modelo. La petición de aprobación fue un evento `interrupt`, y el stream terminó 3 ms después con `done` y status `interrupted`. La petición de aprobación saltó el modelo: su primer evento fue el resultado del reembolso, 32 ms después de la petición.

La primera petición de una captura anterior, enviada justo después de que los trials de drain usaran Qwen3 14B, tomó 15.42 s. Su primera llamada a modelo tomó 13.4 s mientras Qwen3 4B se volvía a cargar. Mantén el modelo cargado en un servidor compartido, o el primer cliente después de un switch lo espera.

```figure
id: fig-9-1
kind: timeline
title: tres peticiones, los spans de cada run y los eventos que leyó el cliente
claim: El cliente leyó cada llamada a herramienta cuando su llamada a modelo terminó, y la aprobación llegó como un interrupt que cerró el stream.
caption: Cada panel es una petición HTTP, en milisegundos después de haber sido enviada. La fila superior es la run task, con spans de modelo y herramienta. La fila inferior es el cliente, con cada evento SSE en el momento en que llegó. De capture/lab/prodapp-mac/summary/stream-mac.json.
```

## Un heartbeat mientras una ejecución espera

Una ejecución puede esperar mucho tiempo antes de su primer evento, por ejemplo detrás de otras ejecuciones en el servidor de modelo. Hasta entonces el stream no envía ningún byte, y un cliente HTTP cuenta eso como una conexión muerta. El servicio escribe una línea de comentario SSE cuando ningún evento ha venido en 15 s. Un cliente debe ignorar las líneas que empiezan con dos puntos, así que el comentario no lleva datos.

```listing
title: el reader del stream, con una línea de comentario cada 15 s de silencio
source: capture/lab/prodapp-mac/code/app/server.py
lang: python
---
HEARTBEAT = float(os.environ.get("HEARTBEAT_SECONDS", "15"))


async def sse(queue):
    while True:
        try:
            item = await asyncio.wait_for(queue.get(), HEARTBEAT) if HEARTBEAT > 0 else await queue.get()
        except TimeoutError:
            yield ": waiting\n\n"
            continue
        if item is None:
            return
        name, data = item
        yield f"event: {name}\ndata: {json.dumps(data, default=str)}\n\n"
```

**Medimos** otra vez la celda de carga de 50 usuarios de [la sección 9.7](#s-workers-the-advisory-lock-and-cost), con un worker y Qwen3 4B en el Mac. Los clientes mantuvieron su read timeout de 120 s.

| | Peticiones | Read timeouts de cliente | Runs que los clientes vieron terminar | Runs que terminó el servidor | Mediana y máx s por ejecución |
|---|---|---|---|---|---|
| sin heartbeat | 157 | 48 | 107 | 155, de los cuales 19 `cancelled` en el shutdown | 164.7 y 193.8 |
| con heartbeat | 200 | 0 | 192 | 192, ninguno cancelado | 194.8 y 286.7 |

Con el heartbeat cada sesión envió las cuatro peticiones, y la ejecución más lenta tomó 286.7 s sin timeout. Las otras 8 peticiones fueron approves que recibieron 409, porque el modelo no había propuesto ningún reembolso. Las ejecuciones tomaron más tiempo porque más de ellos llegaron al modelo, y el servidor aún terminó 0.231 runs por segundo.

El Mac estaba cargado para esta ejecución, con un load average de 32.78. Lee los segundos como cotas superiores y los conteos como el resultado. El heartbeat mantiene a un cliente pegado. No hace al modelo más rápido.

```figure
id: fig-9-1c
kind: comparison
title: lo que vieron 50 clientes, sin y con un heartbeat en el stream
claim: Con una línea de comentario cada 15 s, 0 de 200 peticiones hizo timeout, contra 48 sesiones perdidas a read timeouts sin él.
caption: Cada barra es un run de la celda de carga con 50 usuarios y un worker. Las partes son las peticiones que terminaron done, interrupted por aprobación, rechazadas con 409 y perdidas a un read timeout de cliente. De capture/lab/prodapp-mac/summary/fix-mac.json.
```

```takeaways
- Corre cada run de agente en su propia tarea asyncio, y haz stream desde una queue que la tarea llena.
- Mantén un registro de run tasks activas, para que el shutdown pueda esperarlas.
- Libera el lock del thread antes de enviar el evento done.
- Envía eventos de herramienta solo desde los nodos model y tools, para que los resúmenes no los repitan.
- Responde 409 mientras un thread tenga una aprobación pendiente o un run activo.
- Envía una línea de comentario SSE cuando un run ha estado en silencio 15 s.
```

Sources: capture/lab/prodapp-mac/code/app/server.py, capture/lab/prodapp-mac/code/app/agent.py, capture/out/54-draw-service-agent.txt, capture/s_draw.py, capture/lab/prodapp-mac/code/scripts/capture_stream.py, capture/lab/prodapp-mac/code/scripts/disconnect_real.py, capture/lab/prodapp-mac/summary/stream-mac.json, capture/lab/prodapp-mac/summary/disconnect-mac.json, capture/lab/prodapp-mac/runs/stream/stream-events.jsonl, capture/lab/prodapp-mac/runs/stream/stream.spans.jsonl, capture/lab/prodapp-mac/runs/disconnect/disconnect-trials.json, capture/lab/prodapp-mac/summary/fix-mac.json, capture/lab/prodapp-mac/runs/fix/load/load-summary.json, capture/lab/prodapp-mac/runs/load/load-summary.json; libs/langgraph/langgraph/pregel/main.py at langgraph 1.2.22; starlette/responses.py at starlette 1.10.0.