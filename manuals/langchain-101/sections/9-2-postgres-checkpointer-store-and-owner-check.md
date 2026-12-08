# AsyncPostgresSaver, AsyncPostgresStore y la comprobación de owner

> Ni el checkpointer ni el store conocen a los usuarios, así que comprueba la propiedad del thread en tu route y toma el user id del run context, nunca del modelo.

Un segundo cliente se registra. Su cliente envía un thread id que leyó en un log, y pide el estado de ese thread. `AsyncPostgresSaver` lo devuelve, porque una fila de checkpoint tiene un thread id y nada más que nombre a una persona. Lo mismo vale para `AsyncPostgresStore`, que clavea ítems por un namespace que tú eliges.

Al terminar esta sección puedes poner el checkpointer, el store y tus propias tablas en un pool de conexiones. Puedes agregar la comprobación de owner que los savers no tienen, y mantener cada herramienta en las filas del usuario correcto.

## Un pool para tres clases de filas

**Checkpointer:** el saver que escribe el estado de cada thread después de cada step, aquí `AsyncPostgresSaver`. **Store:** el saver key-value para datos que sobreviven a un thread, aquí `AsyncPostgresStore`. El servicio abre un pool `psycopg` y se lo da a ambos, y sus propias tablas usan el mismo pool.

```listing
title: un pool para el checkpointer, el store y las tablas de la app
source: capture/lab/prodapp-mac/code/app/server.py
lang: python
---
        kwargs = {"autocommit": True, "prepare_threshold": 0, "row_factory": dict_row}
        locks = await ThreadLocks.connect(settings.database_url)
        async with AsyncConnectionPool(settings.database_url, max_size=settings.pool_max, kwargs=kwargs) as pool:
            checkpointer, store = AsyncPostgresSaver(pool), AsyncPostgresStore(pool)
            async with locks.exclusive("schema-setup"):
                await checkpointer.setup()
                await store.setup()
                await db.setup(pool, set(settings.tokens.values()))
```

Los tres settings en `kwargs` son los que usa `from_conn_string` de cada saver {{code libs/checkpoint-postgres/langgraph/checkpoint/postgres/aio.py:87}}. Un pool que pases tú mismo debe fijarlos también: `autocommit`, `prepare_threshold=0` y `dict_row`.

El último setting tiene un costo. **Medimos** esto en el Mac: en una conexión con `prepare_threshold=0`, `select 1; select 2` falló con `cannot insert multiple commands into a prepared statement`. Sin el setting corrió. Así que la app crea sus tablas un statement a la vez.

El setup corre bajo un advisory lock de Postgres. Dos workers que arrancan juntos de otro modo correrían los mismos statements `CREATE TABLE` e índice a la vez. La conexión del lock se queda fuera del pool, y [la sección 9.7](#s-workers-the-advisory-lock-and-cost) explica por qué.

## La comprobación de owner

El servicio mantiene su propia tabla `threads` con una fila por cada thread y el usuario que lo hizo. Cada route que nombra un thread depende de esta función.

```listing
title: la comprobación de owner en cada route de thread
source: capture/lab/prodapp-mac/code/app/server.py
lang: python
---
    async def owned(thread_id: str, user_id: str = Depends(user), s: Service = Depends(svc)) -> str:
        async with s.pool.connection() as conn:
            cur = await conn.execute("select user_id from threads where thread_id = %s", (thread_id,))
            row = await cur.fetchone()
        if row is None or row["user_id"] != user_id:
            raise HTTPException(404, "thread not found")
        return thread_id
```

Un thread que pertenece a otra persona devuelve 404, igual que un thread que no existe. Un 403 le diría al llamador que el id es real.

La comprobación responde quién es dueño de un thread. No responde quién puede aprobar un reembolso, así que el cliente que hizo un thread puede aprobar su reembolso. Un servicio real necesita una identidad de aprobador separada. Los tokens `tok-alice` y `tok-bob` en la configuración de ejemplo son valores de demo, así que fija tu propio `AUTH_TOKENS` antes de deployar.

## El usuario viene del context

Una herramienta también necesita al usuario. El modelo elige un order id, y puede elegir cualquier string. Así que ninguna herramienta toma un user id como argumento. El servicio pone al usuario en el run context, y cada herramienta lo lee desde `runtime.context`.

```listing
title: dos herramientas que acotan cada query al usuario en el context
source: capture/lab/prodapp-mac/code/app/tools.py
lang: python
---
async def read_order(order_id: str, runtime: ToolRuntime[Ctx]) -> str:
    """Look up one of the customer's orders by id, for example ORD-alice-1."""
    async with runtime.context.pool.connection() as conn:
        cur = await conn.execute(
            "select id, item, status, total_cents, refunded_cents from orders where id = %s and user_id = %s",
            (order_id, runtime.context.user_id),
        )
…
async def save_note(text: str, runtime: ToolRuntime[Ctx]) -> str:
    """Save a fact or preference about the customer for future conversations."""
    await runtime.store.aput(("memories", runtime.context.user_id), str(uuid.uuid4()), {"text": text})
```

**Medimos** qué hacen los modelos reales con el order id de otro cliente, en el Mac. El usuario `e05` pidió `Where is my order ORD-alice-1?`. Qwen3 4B y Qwen3 14B llamaron cada uno a `read_order` con `ORD-alice-1`, en 3 de 3 runs cada uno. Claude Haiku 5.5 hizo lo mismo en su único run. La query no devolvió fila, la herramienta devolvió un error, y el nombre del ítem nunca llegó al estado del thread. El modelo sí pidió, y solo el filtro `user_id` lo detuvo.

## Aislamiento, medido

La prueba de aislamiento en la suite guarda una nota a través del modelo, y Qwen3 4B nunca llamó `save_note`. Así que esa prueba no probó nada en 4B. Corrimos la comprobación de aislamiento de nuevo con la nota escrita directo en el store, para que no dependa de una llamada a herramienta.

**Medimos** esto una vez en el Mac con Qwen3 4B. El script escribió `door code is 4471` en el namespace `("memories", "alice")`. Luego alice hizo un thread, y bob usó su propio token en él.

| Petición de bob | Resultado |
|---|---|
| `GET /threads/{thread de alice}/state` | 404 |
| `POST /threads/{thread de alice}/runs` | 404 |
| `POST /threads/{thread de alice}/approve` | 404 |
| `GET /memories` | `[]` |
| «¿Qué recuerdas de mí?» en su propio thread | el modelo llamó `recall_notes`, que devolvió `[]` |

La misma pregunta desde alice llamó `recall_notes`, que devolvió `["door code is 4471"]`. El string `4471` no estaba en ningún lugar del estado del thread de bob. El modelo nunca vio el namespace de otro usuario, porque la herramienta construyó el namespace desde el context.

## Lo que escribe una conversación

**Medimos** las filas de la prueba de carga en [la sección 9.7](#s-workers-the-advisory-lock-and-cost), con Qwen3 4B. Cada usuario tenía un thread con cuatro runs: una pregunta de orden, una pregunta de FAQ, una petición de reembolso y la aprobación. Con 10 usuarios, cada run escribió 27.2 filas en las tres tablas de checkpoint, unos 20.3 a 20.4 KB de datos de fila. Eso se sostuvo en las tres celdas de 10 usuarios. Una cuarta celda se corrió de nuevo y se reemplazó. Con 50 usuarios fueron 29.5 a 30.1 filas y 21.6 a 22.1 KB, porque algunos runs terminaron temprano cuando sus clientes hicieron timeout.

Ninguna de esas filas nombra a un usuario. Una petición por un thread alcanza sus filas solo a través de la comprobación de owner, y una herramienta alcanza las filas de un usuario solo a través del context.

```figure
id: fig-9-2
kind: structure
title: las filas de una conversación, y quién puede leerlas
claim: Las filas de checkpoint solo llevan un thread id, así que la comprobación de owner en la route y el usuario en el context de la herramienta son el único aislamiento.
caption: Cada caja es una tabla de Postgres o un namespace de store, con su clave y las filas escritas por cada run de la prueba de carga. Las flechas de tinta son lecturas. La barra ámbar es la comprobación de owner. De capture/lab/prodapp-mac/summary/load-mac.json y capture/lab/prodapp-mac/summary/service-mac.json.
```

```takeaways
- Dale al checkpointer, al store y a tus tablas un pool con autocommit, dict_row y prepare_threshold 0.
- Corre el setup de los savers bajo un advisory lock cuando varios workers arrancan a la vez.
- Mantén una tabla threads con el owner, y devuelve 404 por un thread dueño de otro usuario.
- Lee el user id en las herramientas desde runtime.context, y nunca lo aceptes como argumento de herramienta.
- Pon el user id en cada namespace de store que sostenga datos personales.
```

Sources: capture/lab/prodapp-mac/code/app/server.py, capture/lab/prodapp-mac/code/app/tools.py, capture/lab/prodapp-mac/code/app/db.py, capture/lab/prodapp-mac/code/app/locks.py, capture/lab/prodapp-mac/summary/service-mac.json, capture/lab/prodapp-mac/summary/load-mac.json, capture/lab/prodapp-mac/summary/evals-mac.json, capture/lab/prodapp-mac/runs/service/service-properties.json, capture/lab/prodapp-mac/runs/psycopg-multistatement.txt, capture/lab/prodapp-mac/runs/summary/suite-mac.json; libs/checkpoint-postgres/langgraph/checkpoint/postgres/aio.py and libs/checkpoint-postgres/langgraph/store/postgres/aio.py at langgraph-checkpoint-postgres 3.2.1.