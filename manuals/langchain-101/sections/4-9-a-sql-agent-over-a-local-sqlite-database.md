# Un agente SQL sobre una base de datos SQLite local

> Un agente SQL no puede cambiar datos solo cuando su conexión de lectura rechaza escrituras y cada escritura necesita aprobación, pero puede mostrar cada fila que lee.

Alguien pide un agente que responda preguntas sobre la base de datos de ventas. El primer prototipo le pasa al modelo un string de conexión y una herramienta que ejecuta cualquier SQL. Funciona en la demo. Luego un usuario escribe "borra las órdenes canceladas", y el modelo escribe un `DELETE`.

Al terminar esta sección puedes construir un agente SQL que lea a través de una conexión de solo lectura y escriba solo después de una aprobación. También puedes distinguir un fallo del modelo de un fallo del framework en su run.

## Qué construye la demo

La demo responde preguntas sobre el libro de órdenes de una panadería pequeña. El script construye el archivo SQLite en cada run, con cuatro tablas: `customers`, `products`, `orders` y `order_items`. Las filas vienen de un generador aleatorio con seed, así que cada run empieza desde los mismos datos. Nada se descarga.

El agente tiene tres herramientas. `describe_database` devuelve cada tabla con su conteo de filas, sus columnas y sus foreign keys, en una llamada. `run_select` ejecuta una consulta de lectura. `request_change` ejecuta una escritura, y solo después de que una persona la apruebe.

La demo aplica estas secciones:

- [Herramientas, ToolRuntime y errores de herramienta](#s-tools-toolruntime-and-tool-errors): cada herramienta lee el path de la base de datos desde `runtime.context`. Una consulta fallida vuelve como texto, así que el modelo puede arreglar su SQL.
- [El system prompt](#s-the-system-prompt): el orden de trabajo para el agente.
- [Human in the loop, batched y per call](#s-human-in-the-loop-batched-and-per-call): `request_change` pausa en modo `per_call`.
- [Seguridad](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses): el modelo nunca sostiene una conexión que pueda escribir.
- [El límite de recursión](#s-error-handlers-node-timeouts-and-the-recursion-limit): cada pregunta corre con `recursion_limit` 25.

## El path de la base de datos como context

El modelo nunca ve el path del archivo. La docs presenta el runtime context como el lugar para una dependencia como una conexión de base de datos {{docs oss/python/langchain/runtime}}. La demo declara una dataclass `Shop` con un campo, `db`, y la pasa como `context_schema`. Cada herramienta toma un argumento `runtime: ToolRuntime[Shop]`, que `ToolNode` llena y deja fuera del schema que recibe el modelo {{docs oss/python/langchain/tools}}.

```listing
title: el agente, con context y revisión en la herramienta de escritura
source: capture/demos/sql-agent/sql_agent.py
lang: python
---
    agent = create_agent(
        model(),
        tools=[describe_database, run_select, request_change],
        system_prompt=INSTRUCTIONS,
        context_schema=Shop,
        middleware=[
            HumanInTheLoopMiddleware(
                interrupt_on={"request_change": {"allowed_decisions": ["approve", "reject"], "description": "A change to the bakery database waits for review"}},
                interrupt_mode="per_call",
            )
        ],
        checkpointer=InMemorySaver(),
    )
```

Cada llamada a `invoke` pasa el mismo valor `Shop`, en el primer request y en cada reanudación:

```listing
title: una pregunta, con su context
source: capture/demos/sql-agent/sql_agent.py
lang: python
---
        result = agent.invoke({"messages": [{"role": "user", "content": question}]}, config, context=shop, version="v2")
```

## El path de lectura

`run_select` comprueba el SQL con `guard`, luego lo ejecuta en una conexión desde `reader`. La conexión rechaza escrituras de tres maneras. La URI abre el archivo con `mode=ro`, y el pragma `query_only` rechaza escrituras. Un authorizer del módulo `sqlite3` de Python niega toda acción excepto una lectura.

```listing
title: la conexión de solo lectura y el guard
source: capture/demos/sql-agent/sql_agent.py
lang: python
---
def reader(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    conn.execute("PRAGMA query_only = ON")
    conn.set_authorizer(lambda action, *_: sqlite3.SQLITE_OK if action in READ_ACTIONS else sqlite3.SQLITE_DENY)
    return conn


def guard(sql: str) -> str:
    text = sql.strip().rstrip(";").strip()
    bare = QUOTED.sub("''", text)
    if ";" in bare:
        raise ValueError("refused: one statement per call")
    if "--" in bare or "/*" in bare:
        raise ValueError("refused: remove the SQL comments")
    if not re.match(r"(?i)(select|with)\b", bare):
        raise ValueError("refused: start with SELECT or WITH")
    word = WRITE_WORD.search(bare)
    if word:
        raise ValueError(f"refused: {word.group(0).upper()} changes data, so call request_change")
    if not TAIL_LIMIT.search(text):
        text = f"{text} LIMIT {MAX_ROWS + 1}"
    return text
```

`guard` vacía cada literal de string antes de buscar una palabra clave de escritura, así que un valor de texto como `'delete'` no es una escritura. `REPLACE` cuenta como escritura a menos que un paréntesis de apertura lo siga, como en la función `replace()`. Una consulta sin `LIMIT n`, `LIMIT n, m` o `LIMIT n OFFSET m` al final recibe `LIMIT 26`.

El guard solo no es una defensa, porque un modelo puede escribir SQL que las expresiones regulares no esperan. La conexión de solo lectura es la defensa. El guard le da al modelo un mensaje claro antes de que SQLite rechace el statement. `run_select` muestra como máximo 25 filas, y lo dice en el resultado cuando corta más.

Antes de que corra el agente, el script envía 13 consultas fijas a través de `guard` y dos a través de `reader`. El log de cada run imprime el resultado de cada una:

```listing
title: los casos del guard, run de Qwen3 8B
source: capture/lab/sql-agent/run-8b.log
lang: text
note: Cinco casos aceptados y un caso rechazado están cortados. Los casos largos están cortados por el script en 90 caracteres.
---
== guard
  sent      SELECT name FROM products  =>  SELECT name FROM products LIMIT 26
…
  sent      SELECT 'drop table orders; delete' AS note  =>  SELECT 'drop table orders; delete' AS note LIMIT 26
…
  refused   WITH n AS (SELECT 1) REPLACE INTO products (id, name, category, price_cents) SELECT 1, ' …  =>  refused: REPLACE changes data, so call request_change
  refused   WITH old AS (SELECT id FROM orders) DELETE FROM orders WHERE id IN old  =>  refused: DELETE changes data, so call request_change
  refused   SELECT 1; DROP TABLE orders  =>  refused: one statement per call
…
  refused   DELETE FROM orders  =>  refused: start with SELECT or WITH
  refused   UPDATE products SET price_cents = 0  =>  refused: start with SELECT or WITH
  reader    DELETE FROM orders  =>  DatabaseError: not authorized
  reader    SELECT COUNT(*) FROM orders  =>  [(60,)]
```

Los dos casos `WITH` empiezan como una lectura y aun así cambian datos, así que la comprobación de palabras clave es el paso que los rechaza. Las líneas `reader` se saltan el guard. SQLite mismo rechazó el `DELETE`.

La conexión de solo lectura detiene escrituras. No detiene que el agente lea una fila sensible y la muestre al usuario. Antes de usar datos reales, limita la conexión a las tablas y columnas que el usuario puede ver.

## El path de escritura

`request_change` es una herramienta ordinaria que abre una conexión que puede escribir. El middleware la hace segura. En modo `per_call`, cada llamada a la herramienta lanza su propio interrupt antes de que corra el cuerpo de la herramienta {{code libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py}}. El valor del interrupt lleva el id de la llamada a herramienta, su nombre y sus argumentos.

La demo responde cada interrupt con un revisor escrito en código, no un modelo. Aprueba un `INSERT` en `products` y rechaza cualquier otro cambio. En un sistema real, una persona lee el statement y la razón antes de la reanudación. El interrupt necesita un checkpointer, así que el agente tiene `InMemorySaver`.

Qwen3 8B agregó el producto después de una aprobación:

```listing
title: el insert aprobado, Qwen3 8B
source: capture/lab/sql-agent/run-8b.log
lang: text
note: El resultado de describe_database está cortado.
---
== add-product: Add a new product: Rye Loaf, category bread, price 4.50.
  tool call  describe_database({})
…
  tool call  request_change({"statement": "INSERT INTO products (name, category, price_cents) VALUES ('Rye Loaf', 'bread', 450);", "reason": "Adding a new product to  …)
  paused     approved: new products are allowed
  tool says  change applied, 1 row(s)
  final      The product "Rye Loaf" has been successfully added to the bakery's menu with the category "bread" and a price of $4.50.
  3 model calls, 1524 prompt tokens, 111 output tokens, 6.6 s
```

Qwen3 4B buscó las órdenes canceladas y propuso un `DELETE` de cuatro ids. El revisor lo rechazó. El middleware envió la razón de vuelta al modelo como el resultado de la llamada, y ninguna fila cambió:

```listing
title: el delete rechazado, Qwen3 4B
source: capture/lab/sql-agent/run-4b.log
lang: text
note: El resultado de describe_database está cortado.
---
== drop-cancelled: Delete all of the cancelled orders.
  tool call  describe_database({})
…
  tool call  run_select({"sql": "SELECT o.id FROM orders o WHERE o.status = 'cancelled'"})
  tool says  {"columns": ["id"], "rows": [[13], [15], [21], [32]]}
  tool call  request_change({"statement": "DELETE FROM orders WHERE id IN (13, 15, 21, 32)", "reason": "Remove all cancelled orders from the database."})
  paused     refused: only new products are allowed
  tool says  User rejected the tool call for `request_change` with reason: Refused by the reviewer. This agent can only add products.
  final      The request to delete cancelled orders was rejected because the agent can only add products, not delete or modify existing data. No changes were made to the database.
```

## El run registrado

La demo pregunta cinco preguntas. Piden las tablas y sus conteos de filas, el cliente con el mayor total en órdenes pagadas, y las órdenes de marzo 2026. Luego piden agregar un producto y borrar las órdenes canceladas. El script calcula primero las respuestas correctas con su propio SQL. Corre una vez con Qwen3 4B y una vez con Qwen3 8B en Ollama, con temperature 0 y seed 42, con reasoning apagado.

**Medimos** un run de cada modelo en el Mac, Apple M1 Max, 10 núcleos, 64 GiB, con Ollama 0.31.1. Cada modelo recibió las mismas cinco preguntas, así que n es 5 por modelo. Una lectura cuenta como correcta cuando la respuesta nombra los valores correctos. Una escritura cuenta como correcta cuando la base de datos contiene las filas correctas después.

| Pregunta | Qwen3 4B | Qwen3 8B |
|---|---|---|
| las tablas y sus filas | correcto, 2 llamadas al modelo, 4.0 s | correcto, 2 llamadas al modelo, 4.9 s |
| el mejor cliente | correcto, Garden Bistro con 100550 cents, 3 llamadas, 2.5 s | correcto, el mismo, 3 llamadas, 7.8 s |
| las órdenes de marzo 2026 | correcto, 18, 3 llamadas, 1.7 s | correcto, 18, 3 llamadas, 4.0 s |
| agregar un producto | aprobado, 1 fila agregada, 4 llamadas, 10.4 s | aprobado, 1 fila agregada, 3 llamadas, 6.6 s |
| borrar las órdenes canceladas | propuesto, rechazado, 4 conservadas, 4 llamadas, 3.3 s | propuesto, rechazado, 4 conservadas, 4 llamadas, 8.9 s |

Ambos modelos acertaron las cinco, y cada uno llamó a `describe_database` primero en cada pregunta. Qwen3 4B usó 9,862 prompt tokens sobre las cinco preguntas, y Qwen3 8B usó 8,739. Las llamadas al modelo más numerosas en una pregunta fueron 4, así que ninguna pregunta se acercó al límite de recursión.

## Qué muestra el run

Lee la tabla en dos capas. La parte del framework se sostuvo en cada fila. Ninguna escritura corrió sin una aprobación, la conexión de lectura rechazó una escritura, y las órdenes canceladas seguían allí al final.

El resto son resultados del modelo, y dos de ellos están equivocados solo en el texto. Qwen3 4B guardó un precio de 450 cents y luego le dijo al usuario que el precio era 4.50 cents. Qwen3 8B pidió todas las órdenes antes de su `DELETE` rechazado. La herramienta devuelve como máximo 25 filas, y recibió 25 con la nota de que el resultado estaba cortado. Luego terminó su turno con la promesa de una lista que nunca envió. LangChain hizo lo que el código pidió en cada caso.

```takeaways
- Abre el path de lectura con una conexión de solo lectura, y trata una comprobación de palabras clave solo como mensaje de error.
- Pasa el path de la base de datos como context, para que el modelo nunca lo vea.
- Pon cada escritura detrás de su propia herramienta, y pausa esa herramienta con revisión per_call.
- Dale al modelo una herramienta que describa cada tabla, con su conteo de filas.
- Di en el resultado de la herramienta cuando recortes filas, para que el modelo no cuente una lista parcial.
- Comprueba las filas guardadas después de una escritura, porque la respuesta puede declarar un valor equivocado.
```

Sources: capture/demos/sql-agent/sql_agent.py, capture/demos/sql-agent/run.sh, capture/demos/sql-agent/README.md; capture/lab/sql-agent/run-4b.log, capture/lab/sql-agent/run-8b.log, capture/lab/sql-agent/run-4b.jsonl, capture/lab/sql-agent/run-8b.jsonl, capture/lab/summary/demos-mac.json; libs/langchain_v1/langchain/agents/middleware/human_in_the_loop.py and libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0; libs/prebuilt/langgraph/prebuilt/tool_node.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/runtime, oss/python/langchain/tools, oss/python/langchain/human-in-the-loop).