# Un asistente con memoria y aprobaciones que sobrevive un reinicio

> Un asistente que deba sobrevivir un reinicio necesita un checkpointer durable, un store, revisión per-call, un trigger de resumen y una idempotency key, y un crash aun así le pregunta al revisor dos veces.

Tu asistente pide aprobación antes de enviar un email. El revisor hace clic en aprobar, y el servidor se reinicia un momento después. ¿Salió el email? ¿El asistente volverá a preguntar, o lo enviará de nuevo? El usuario también espera que el asistente recuerde a su jefe la próxima semana, en una conversación nueva.

Al terminar esta sección puedes construir un asistente que conserva sus threads, sus memorias y sus aprobaciones pendientes a través de procesos. También puedes predecir qué hace un crash después de un efecto secundario aprobado, y limitar ese efecto a un solo run.

## Qué construye la demo

La demo es un asistente `create_agent` con tres herramientas: `remember` y `recall` para datos sobre el usuario, y `send_email`. Cada paso del run es un proceso Python nuevo, así que cada reanudación es un reinicio. El modelo es Qwen3 4B en Ollama.

La demo aplica estas secciones:

- [Checkpointers y threads](#s-checkpointers-and-threads): `SqliteSaver` conserva cada thread en un archivo.
- [Modos de durabilidad, y un crash entre dos pasos](#s-durability-modes-and-a-crash-between-two-steps): el crash, y la idempotency key.
- [Stores y memoria de largo plazo](#s-stores-and-long-term-memory): `SqliteStore`, con el id del usuario desde `context`.
- [Context engineering y resumición](#s-context-engineering-and-summarization): `SummarizationMiddleware` con un trigger.
- [Human in the loop, batched y per call](#s-human-in-the-loop-batched-and-per-call): revisión `per_call` en `send_email`.

## El código

El agente toma ambos objetos de persistencia y dos middlewares. El trigger de resumen son 10 mensajes, y el resumen conserva los últimos 4:

```listing
title: el asistente
source: capture/demos/assistant/assistant.py
lang: python
---
def build(saver, store):
    return create_agent(
        model(),
        tools=[remember, recall, send_email],
        system_prompt=SYSTEM_PROMPT,
        middleware=[
            SummarizationMiddleware(model(), trigger=("messages", 10), keep=("messages", 4)),
            HumanInTheLoopMiddleware(interrupt_on={"send_email": {"allowed_decisions": ["approve", "reject"]}}, interrupt_mode="per_call"),
        ],
        checkpointer=saver,
        store=store,
        context_schema=Context,
    )
```

Las herramientas leen el id del usuario desde `runtime.context`, que fija tu código. El modelo no puede nombrar a otro usuario, y `context_schema` tipa el contexto como una dataclass.

`send_email` usa su `tool_call_id` como idempotency key. La clave es la llave primaria de la tabla `sent`, así que un segundo insert con la misma clave no cambia nada. Cada run de la herramienta también escribe una fila en `attempts`, para que el run pueda contar cuántas veces corrió la herramienta:

```listing
title: el efecto secundario con su clave
source: capture/demos/assistant/assistant.py
lang: python
note: Las líneas de print y el switch de crash de la demo están cortados.
---
@tool
def send_email(to: str, subject: str, body: str, runtime: ToolRuntime[Context]) -> str:
    """Send an email. A person approves each email before it is sent."""
    key = runtime.tool_call_id
    conn = outbox()
    cur = conn.execute("INSERT OR IGNORE INTO sent VALUES (?, ?, ?, ?)", (key, to, subject, body))
    outcome = "sent" if cur.rowcount == 1 else "skipped, key already sent"
    conn.execute("INSERT INTO attempts (idempotency_key, pid, outcome) VALUES (?, ?, ?)", (key, os.getpid(), outcome))
    conn.commit()
    conn.close()
…
    return f"email {outcome}: to {to}, subject {subject!r}"
```

Un servicio de email real necesita la misma comprobación de su lado. Envía la clave con el request, y deja que el servicio rechace un segundo request con una clave que ya ha visto.

## El run registrado

`run.sh` corre siete pasos. En el paso 1 el usuario da dos datos, y el asistente los guarda. En el paso 2 el usuario pide el email. El asistente llama a `recall`, luego `send_email`, y el run se detiene en la aprobación:

```listing
title: paso 2, la aprobación espera en el checkpoint
source: capture/lab/assistant/run.log
lang: text
---
== 2-ask-to-send: process 88002, thread t1, durability default, say: Email my manager that the quarterly report is ready.
  call       recall({})
  result     - my manager's email address is lead@example.org - I prefer short replies
  call       send_email({"to": "lead@example.org", "subject": "Quarterly Report Ready", "body": "The quarterly report is ready for review."})
  interrupt  send_email({"to": "lead@example.org", "subject": "Quarterly Report Ready", "body": "The quarterly report is ready for review."}), tool_call_id 3c72b9ba-6b66-47cc-af7a-d11e3338822c
  state      next ['tools'], 9 messages, 18 checkpoints, 1 pending interrupts
  store      2 memories for reader-1
  outbox     0 sent, 0 attempts of send_email
  exit       0
```

El paso 3 es un proceso nuevo. Lee el interrupt pendiente del archivo, lo aprueba y envía el email. Luego se mata a sí mismo antes de que LangGraph guarde el paso. El paso 4 reanuda el thread en otro proceso nuevo:

```listing
title: pasos 3 y 4, un crash después del envío y una reanudación
source: capture/lab/assistant/run.log
lang: text
---
== 3-approve-then-crash: process 88024, thread t1, durability default, approve
  reviewer   approve send_email({"to": "lead@example.org", "subject": "Quarterly Report Ready", "body": "The quarterly report is ready for review."})
  tool       send_email ran in this process: sent (key 3c72b9ba-6b66-47cc-af7a-d11e3338822c)
  crash      SIGKILL after the email and before the checkpoint of the tools step
  exit       137

== 4-resume-after-crash: process 88029, thread t1, durability default, resume
  resume     invoke(None) on the thread, next was ['tools']
  interrupt  send_email({"to": "lead@example.org", "subject": "Quarterly Report Ready", "body": "The quarterly report is ready for review."}), tool_call_id 3c72b9ba-6b66-47cc-af7a-d11e3338822c
  state      next ['tools'], 9 messages, 18 checkpoints, 1 pending interrupts
  store      2 memories for reader-1
  outbox     1 sent, 1 attempts of send_email
  exit       0
```

La aprobación se había ido. El thread tenía 18 checkpoints antes del paso 3 y 18 después de él, y el mismo interrupt volvió a esperar con el mismo `tool_call_id`. El revisor ve una petición de un email que ya está en el outbox. El paso 5 aprueba de nuevo. La herramienta corre una segunda vez, encuentra su clave y se salta el envío:

```listing
title: paso 5, la segunda aprobación
source: capture/lab/assistant/run.log
lang: text
note: La línea del resumen está cortada en la marca.
---
== 5-approve-again: process 88037, thread t1, durability default, approve
  reviewer   approve send_email({"to": "lead@example.org", "subject": "Quarterly Report Ready", "body": "The quarterly report is ready for review."})
  tool       send_email ran in this process: skipped, key already sent (key 3c72b9ba-6b66-47cc-af7a-d11e3338822c)
  result     email skipped, key already sent: to lead@example.org, subject 'Quarterly Report Ready'
  answer     The email was already sent. Let me know if you'd like to take any further action.
  state      next [], 6 messages, 22 checkpoints, 0 pending interrupts
  summary    Here is a summary of the conversation to date: ## SESSION INTENT Send an email to the manager to notify them that the quarterly report is ready. ## SUMMARY - The user’s primary request is to email their manager about the readiness of the quarterly report. - The user has specified a preference for  …
  store      2 memories for reader-1
  outbox     1 sent, 2 attempts of send_email
  exit       0
```

El mismo paso muestra el resumen. El thread había pasado los 10 mensajes, así que `SummarizationMiddleware` reemplazó los viejos con un mensaje de resumen antes de la llamada al modelo. El estado contuvo 6 mensajes después del paso. En el paso 6, el asistente respondió la dirección del jefe a partir del resumen, sin llamada a herramienta. En el paso 7, un thread nuevo `t2` llamó a `recall` y encontró ambos datos en el store. [La figura](#fig-5-7) muestra cada proceso.

```figure
id: fig-5-7
kind: timeline
title: siete procesos del asistente, y lo que cada uno dejó atrás
claim: El crash perdió el paso aprobado, así que el revisor aprobó dos veces y send_email corrió dos veces, y la clave mantuvo el outbox en un email.
caption: Lee una fila por proceso, de arriba hacia abajo. Los conteos se leyeron cuando el proceso terminó. La fila rosa es el proceso que fue matado y no dejó estado. De capture/lab/summary/demos-mac.json.
```

El run terminó con estas filas en los tres archivos:

```listing
title: el outbox, los checkpoints y el store después del run
source: capture/lab/assistant/run.log
lang: text
---
== files after the run
sent|3c72b9ba-6b66-47cc-af7a-d11e3338822c|lead@example.org|Quarterly Report Ready
attempt|1|3c72b9ba-6b66-47cc-af7a-d11e3338822c|sent
attempt|2|3c72b9ba-6b66-47cc-af7a-d11e3338822c|skipped, key already sent
checkpoints|t1|27
checkpoints|t2|9
```

## Qué muestra el run

**Medimos** dos runs de los siete pasos en el Mac, Apple M1 Max, 10 núcleos, 64 GiB. Uno usó la durabilidad por defecto, y uno usó `durability="sync"`. Cada run es un ensayo, así que lee los conteos como un ejemplo, no como una tasa.

Los dos runs dieron los mismos conteos en cada paso. En ambos, la aprobación no sobrevivió el crash. El conteo de checkpoints no cambió en el paso 3, y la reanudación volvió a lanzar el mismo interrupt. En ambos, `send_email` corrió dos veces y el outbox contuvo un email. [La sección 5.3](#s-durability-modes-and-a-crash-between-two-steps) corrió su matriz de agentes sin clave, y estos dos runs son un primer ensayo de un agente con una.

El paso de resumen tomó 10.2 s en el run por defecto, contra 1.4 s del paso 2. `SummarizationMiddleware` escribe el resumen con una llamada al modelo propia, y el run no cronometró esa llamada por aparte. La aprobación pendiente, el store y el resumen vivieron en los dos archivos SQLite, así que cada proceso nuevo los encontró.

Dos resultados vienen del modelo. Qwen3 4B siguió la regla de llamar a `recall` antes de escribir, y respondió el paso 6 a partir del resumen. Un modelo que se salte `recall` tiene que adivinar la dirección, y la revisión es el lugar para detener eso.

## Qué cambiar para producción

- Muéstrale al revisor lo que el outbox contiene para la clave de la llamada, para que un segundo request después de un crash quede claro.
- Pon la comprobación de la clave en el servicio que envía, no solo en tu herramienta.
- Mantén el store y el checkpointer en una base de datos a la que tus otros procesos puedan llegar, como Postgres.
- Espera que la llamada al modelo de resumen agregue tiempo al turno que dispara el trigger.

```takeaways
- Usa el tool_call_id para detener el rerun de una llamada.
- Agrega una clave de la acción de negocio, porque el modelo puede enviar el mismo email en dos llamadas.
- Espera que un crash después de un efecto aprobado le vuelva a preguntar al revisor.
- Lee el id del usuario de context en cada herramienta que toque el store.
- Fija un trigger en SummarizationMiddleware, y espera un turno lento cuando se dispare.
- Corre cada paso de tus pruebas en un proceso nuevo, para que cada reanudación sea un reinicio.
```

Sources: capture/demos/assistant/assistant.py, capture/demos/assistant/run.sh, capture/demos/assistant/README.md; capture/lab/assistant/run.log, capture/lab/assistant/run-sync.log, capture/lab/assistant/run.jsonl, capture/lab/assistant/run-sync.jsonl, capture/lab/summary/demos-mac.json; libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py and summarization.py at langchain==1.5.0; libs/checkpoint-sqlite/langgraph/checkpoint/sqlite/__init__.py and libs/checkpoint-sqlite/langgraph/store/sqlite/base.py at langgraph 1.2.22.