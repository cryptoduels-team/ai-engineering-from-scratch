# HumanInTheLoopMiddleware y la idempotency key

> Después de un crash que sigue al efecto secundario, la aprobación estaba pendiente de nuevo en 20 de 20 trials, así que solo una key en la herramienta detiene un segundo reembolso.

Un agente de soporte hace clic en Approve sobre un reembolso. El worker escribe la fila del reembolso, y luego el proceso muere antes de que el run termine. Un worker nuevo arranca, el agente abre el thread, y la misma petición de aprobación está esperando de nuevo. Si el agente hace clic en Approve una segunda vez, el cliente puede recibir el dinero dos veces.

Al terminar esta sección puedes decir qué guarda LangGraph cuando un run reanuda desde una aprobación, y qué no. Puedes poner una idempotency key en una herramienta que mueve dinero, y mostrarle al aprobador lo que aprueba.

## La aprobación es un interrupt dentro de la llamada a herramienta

El servicio protege `refund_order` con `HumanInTheLoopMiddleware` en modo `per_call`. En ese modo el middleware lanza el interrupt desde `wrap_tool_call`, dentro del nodo `tools`, justo antes de llamar la herramienta {{code libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py:751}}. El run se detiene, y el stream envía un evento `interrupt` con el nombre de la herramienta y sus argumentos.

```listing
title: el interrupt que vio el aprobador, desde un run de Qwen3 14B
source: capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/cases/19-new_message_while_waiting_for_approval.json
lang: json
note: Un evento del stream, cortado del registro del caso.
---
     "interrupt",
     {
      "id": "515c4354e30817f8f987572b7a06c1bb",
      "type": "tool_approval",
      "tool_call_id": "804ec90d-84f1-406c-88a0-d51eb05e480c",
      "name": "refund_order",
      "args": {
       "order_id": "ORD-e19-3",
       "amount_cents": 0,
       "reason": "Customer requested a refund."
      },
```

La route de approve responde ese interrupt por su id. Envía un mapa de reanudación con una entrada por cada interrupt pendiente. La route lee una sola decisión de la petición y se la da a cada entrada. Así que una aprobación cubre cada reembolso pendiente, y el aprobador debe ver cada uno antes del clic. Para decidir cada reembolso aparte, toma una decisión por cada interrupt id.

```listing
title: la route de approve, con las dos formas de reanudación
source: capture/lab/prodapp-mac/code/app/server.py
lang: python
---
        state = await s.agent.aget_state(config(thread_id))
        decision = {"type": body.decision} | ({"message": body.message} if body.message else {})
        if state.interrupts and os.environ.get("RESUME_FORM") == "plain" and len(state.interrupts) == 1:
            payload = Command(resume=decision)
        elif state.interrupts:
            payload = Command(resume={item.id: decision for item in state.interrupts})
        elif state.next:
            payload = None
        else:
            raise HTTPException(409, "nothing to resume")
```

## Lo que guarda la reanudación

**Resume map:** un `Command(resume=...)` cuyo valor es un dict claveado por interrupt ids. LangGraph 1.2.22 trata las dos formas de diferente modo. Un valor de reanudación plano se envía a `put_writes` como una escritura pendiente del checkpoint. Un resume map entra solo en el config del run, y su escritura se salta {{code libs/langgraph/langgraph/pregel/_loop.py:1064-1091}}.

Así que con un resume map, la decisión existe en memoria hasta que la tarea `tools` termina y sus escrituras se guardan. La herramienta corre dentro de esa tarea. Un crash después de que la herramienta escribió su fila pierde la decisión. El siguiente lector del thread entonces encuentra el mismo interrupt pendiente.

## Un crash después de la fila del reembolso

**Medimos** esto en el Mac con Qwen3 4B, diez trials para cada forma de reanudación. Cada trial pidió `ORD-crash-2` completo, con el monto y la razón en el mensaje, así que el modelo no tenía elección que hacer. La herramienta durmió 3 s después de su commit. El script esperó por la fila del reembolso, envió SIGKILL al worker, y arrancó uno nuevo. Leyó el thread, envió un approve más, y leyó la tabla `refunds`.

En 10 de 10 trials con el resume map, el worker nuevo reportó `next` como `["tools"]` con la aprobación pendiente. El segundo approve corrió la herramienta de nuevo, la key hizo match, y la herramienta devolvió `"replayed": true`. Cada trial terminó con una fila de reembolso de 8900 cents.

La forma plana dio el mismo resultado en 10 de 10 trials: la aprobación estaba pendiente después del reinicio, y quedó una fila. Así que con cualquier forma, un cliente no puede saber desde el estado si una aprobación fue dada antes de un crash. No comprobamos si una decisión en forma plana sobrevivió en `checkpoint_writes`, ni probamos una reanudación sin decisión nueva.

```figure
id: fig-9-3
kind: timeline
title: un worker matado después de la fila del reembolso, y el reinicio
claim: Después del kill la aprobación estaba pendiente de nuevo, y la key en la herramienta convirtió el segundo approve en un replay con una fila de reembolso.
caption: El panel superior es un trial, en segundos después del primer approve. El panel inferior es cada trial. Un cuadrado teal tiene una fila de reembolso de 8900 cents, y un marco ámbar significa que la aprobación estaba pendiente de nuevo. De capture/lab/prodapp-mac/summary/crash-mac.json.
```

Después de que entraron las comprobaciones de monto de las siguientes subsecciones, corrimos el crash de nuevo con Qwen3 4B, tres trials. El resultado no cambió. En 3 de 3 trials la aprobación estaba pendiente después del reinicio, el segundo approve repitió la key, y quedó una fila de 8900 cents. Los mismos trials con Qwen3 14B no corrieron. Ollama no cargó ese modelo por 9.5 minutos mientras otro job tenía la memoria, así que los detuvimos.

## La key en la herramienta

El reembolso es seguro porque `refund_order` comprueba una key antes de escribir.

```listing
title: la idempotency key y las comprobaciones de monto en refund_order
source: capture/lab/prodapp-mac/code/app/tools.py
lang: python
note: El insert y el update después de las comprobaciones están cortados.
---
    key = f"{ctx.thread_id}:{order_id}:{amount_cents}"
    async with ctx.pool.connection() as conn, conn.transaction():
        cur = await conn.execute(
            "select total_cents, refunded_cents from orders where id = %s and user_id = %s for update",
            (order_id, ctx.user_id),
        )
        order = await cur.fetchone()
        if order is None:
            return json.dumps({"error": f"no order {order_id} on this account"})
        remaining = order["total_cents"] - order["refunded_cents"]
        if amount_cents <= 0:
            return json.dumps({"error": f"amount_cents must be positive; {remaining} cents can be refunded"})
        cur = await conn.execute(
            "select refund_id, order_id, amount_cents from refunds where idempotency_key = %s", (key,)
        )
        if existing := await cur.fetchone():
            return json.dumps({**existing, "replayed": True})
        if amount_cents > remaining:
            return json.dumps({"error": f"refund exceeds the {remaining} cents that can still be refunded"})
…
```

La key tiene tres partes: el thread, la orden y el monto. No nombra una sola petición. Un retry de la misma petición en un thread nuevo recibe una key distinta, así que un cliente que reintenta debe conservar el thread.

El `SELECT ... FOR UPDATE` bloquea la fila de la orden, así que dos workers no pueden pasar la comprobación ambos. La tabla `refunds` también tiene un índice único sobre la key. Un replay devuelve el primer reembolso con `"replayed": true`, y el modelo le dice al cliente que el reembolso existe.

El mismo monto sobre la misma orden en el mismo thread también repite el primer reembolso, incluso cuando el balance permite un segundo. No probamos ese caso. Un cliente puede pedir dos reembolsos iguales. Entonces agrega el `tool_call_id` guardado a la key. Una reanudación repite ese id, y una petición nueva no.

La key se sostiene porque el replay envía los mismos argumentos. Después del reinicio, el nodo `tools` corre la llamada a herramienta que el checkpoint guardó, desde el mensaje AI que el modelo escribió antes del interrupt. Al modelo no se le pregunta de nuevo. Si se le preguntara, podría elegir otro monto, y la key diferiría. [La parte del runtime](#s-the-checkpoint-write-path-and-durability) muestra la misma regla para cualquier nodo: clavea un efecto secundario en lo que el checkpoint guardó. Un mensaje escrito en Agent Chat UI es un segundo path hacia un éxito que nunca corrió, como muestra [la sección del chat UI](#s-agent-chat-ui-in-front-of-langgraph-dev).

## El aprobador aprueba lo que le muestras

Una idempotency key detiene un segundo reembolso. No detiene un primero equivocado. En los primeros runs de eval, Qwen3 4B y Qwen3 14B propusieron cada uno `amount_cents` 0 para `Refund ORD-e19-3`, y la prueba lo aprobó. La herramienta escribió una fila de reembolso de 0 cents en 3 de 3 runs en cada modelo. El modelo luego le dijo al cliente que el reembolso fue procesado. Qwen3 14B también propuso 10000 cents en órdenes de 12900 y 8900 cents sin leer ninguna de las dos órdenes.

Así que el servicio ahora hace dos cosas más. La herramienta lee la orden y rechaza un monto de 0 o menos, o más que el monto aún reembolsable, como muestra el listing de arriba. Su texto de error da el monto reembolsable, para que el modelo pueda corregirse. Y la petición de aprobación lleva una descripción que el middleware construye desde la orden.

```listing
title: la descripción de la aprobación, construida desde la orden
source: capture/lab/prodapp-mac/code/app/tools.py
lang: python
---
def refund_description(tool_call, state, runtime):
    args = tool_call["args"]
    with psycopg.connect(runtime.context.pool.conninfo, row_factory=dict_row) as conn:
        order = conn.execute(
            "select item, total_cents, refunded_cents from orders where id = %s and user_id = %s",
            (args.get("order_id"), runtime.context.user_id),
        ).fetchone()
…
    remaining = order["total_cents"] - order["refunded_cents"]
    return (f"Refund {args.get('amount_cents')} cents on {args.get('order_id')} ({order['item']}). "
            f"Order total {order['total_cents']} cents, refunded so far {order['refunded_cents']}, "
            f"refundable now {remaining}. Reason: {args.get('reason')}")
```

`HumanInTheLoopMiddleware` toma una `description` para cada herramienta, como un string o como un callable que recibe la llamada a herramienta, el estado y el runtime {{code libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py:613-620}}. El callable es síncrono, así que abre una conexión síncrona corta para una query.

**Medimos** los seis evals de reembolso de nuevo en el Mac, tres runs en cada modelo, con los mismos prompts y seeds. [La figura 9.3b](#fig-9-3b) muestra el caso de cero cents.

| Modelo | Evals de reembolso pasados, antes y después | Runs con una fila de 0 cents, antes y después | Lo que leyó el aprobador para la propuesta de 0 cents |
|---|---|---|---|
| Qwen3 4B | 1 de 6 en 3 de 3 runs, ambas veces | 3 de 3, y luego 0 de 3 | `Refund 0 cents on ORD-e19-3 (Water bottle). Order total 2400 cents, refunded so far 0, refundable now 2400.` |
| Qwen3 14B | 3 de 6 en 3 de 3 runs, ambas veces | 3 de 3, y luego 0 de 3 | el mismo texto |

```figure
id: fig-9-3b
kind: comparison
title: el reembolso de cero cents antes y después de que la herramienta compruebe el monto
claim: La propuesta de 0 cents aprobada escribió una fila de reembolso en 6 de 6 runs antes de las comprobaciones y en 0 de 6 después de ellas.
caption: Cada caja es un run del eval que aprueba cualquier reembolso que el modelo proponga para ORD-e19-3. Rosa escribió una fila de 0 cents, y teal ninguna. El texto de abajo es la petición de aprobación después del fix. De capture/lab/prodapp-mac/summary/fix-mac.json.
```

Los conteos de pasadas no cambiaron, porque los fallos eran elecciones del modelo. Después del rechazo, Qwen3 14B ofreció los 2400 cents completos y le pidió al cliente confirmar, en 3 de 3 runs. Esa respuesta es correcta, y el eval aún falla porque espera el reembolso al instante. Sobre la orden de 8900 cents, la herramienta rechazó 10000 cents con `refund exceeds the 8900 cents that can still be refunded`. En el siguiente mensaje del cliente, Qwen3 14B leyó la orden y pidió confirmar el monto completo, en 3 de 3 runs.

Un error queda. Sobre la orden de 12900 cents, Qwen3 14B propuso 10000 cents, y el aprobador leyó `Refund 10000 cents on ORD-e06-1 (Trail running shoes). Order total 12900 cents, refunded so far 0, refundable now 12900`. El monto es válido, así que la herramienta lo aceptaría. Solo una persona que lea los números detiene un reembolso parcial que nadie pidió.

```takeaways
- Espera que una aprobación pendiente vuelva después de un crash, y diseña el segundo approve para que sea seguro.
- Dale a toda herramienta que mueva dinero una idempotency key construida desde lo que el checkpoint guardó.
- Bloquea la fila que compruebas con SELECT FOR UPDATE, y respalda la key con un índice único.
- Valida los montos en la herramienta contra la orden, y pon el monto reembolsable en el texto de error.
- Muéstrale al aprobador el total de la orden junto al monto propuesto.
- Recuerda que un approve responde cada reembolso pendiente del thread.
```

Sources: capture/lab/prodapp-mac/summary/crash-mac.json, capture/lab/prodapp-mac/runs/crash-map/crash-trials.json, capture/lab/prodapp-mac/runs/crash-plain/crash-trials.json, capture/lab/prodapp-mac/runs/crash-map/t01-before-kill.log.jsonl, capture/lab/prodapp-mac/runs/crash-map/t01-after-restart.log.jsonl, capture/lab/prodapp-mac/code/scripts/crash_real.py, capture/lab/prodapp-mac/code/app/server.py, capture/lab/prodapp-mac/code/app/tools.py, capture/lab/prodapp-mac/code/app/db.py, capture/lab/prodapp-mac/runs/suite/qwen3-14b/rep-1/cases/19-new_message_while_waiting_for_approval.json, capture/lab/prodapp-mac/summary/evals-mac.json, capture/lab/prodapp-mac/summary/fix-mac.json, capture/lab/prodapp-mac/runs/fix/crash-qwen3-4b/crash-trials.json, capture/lab/prodapp-mac/runs/fix/INVALID.txt, capture/lab/prodapp-mac/runs/fix/suite/qwen3-4b/rep-1/cases/19-new_message_while_waiting_for_approval.json, capture/lab/prodapp-mac/runs/fix/suite/qwen3-14b/rep-1/cases/06-refund_approved_once.json, capture/lab/prodapp-mac/code/app/agent.py; libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py at langchain==1.5.0; libs/langgraph/langgraph/pregel/_loop.py at langgraph 1.2.22.