# Stores y memoria de largo plazo, y el aislamiento de namespaces

> Un store guarda ítems JSON bajo namespaces que todo thread puede leer, y aísla a un usuario de otro solo tan bien como el prefijo de namespace que construye tu código.

Un usuario le dice a tu asistente que prefiere respuestas cortas. Una semana después arranca una conversación nueva, que es un thread nuevo, y el asistente lo ha olvidado. Un checkpointer conserva un thread. Un dato que deba sobrevivir el thread necesita un lugar distinto.

Al terminar esta sección puedes guardar y buscar memorias en un store, leerlas desde una herramienta y mantener a los usuarios separados por namespace.

## Ítems y namespaces

**Store:** un objeto que guarda ítems JSON por namespace y clave, compartido por todos los threads de un grafo. `InMemoryStore`, `SqliteStore` y `PostgresStore` son stores.

**Namespace:** una tupla de strings, como `("users", "ada", "memories")`, que agrupa los ítems de un store. Cada string es una etiqueta.

**Ítem:** un valor en un store, con su namespace, su clave y las horas en que fue creado y actualizado.

La página de memoria de largo plazo construye memoria sobre stores de la misma manera {{docs oss/python/langchain/long-term-memory}}. Importa `InMemoryStore` desde `langgraph.store.memory`. La página de stores enlaza el nombre a una clase en `langchain_core.stores`, que es un key-value store distinto sin namespaces {{docs oss/python/langgraph/stores}}. Este manual registra la mezcla como conflicto D106.

El kit pone cuatro ítems para dos usuarios y lee uno de vuelta:

```listing
title: un ítem del store
source: capture/out/33-store.txt
lang: json
---
get:
{
  "__type__": "Item",
  "namespace": [
    "users",
    "ada",
    "memories"
  ],
  "key": "m1",
  "value": {
    "text": "prefers short answers"
  },
  "created_at": "<time>",
  "updated_at": "<time>"
}
```

`list_namespaces()` lista los tres namespaces. Con `prefix=("users", "ada")` lista solo los dos de `ada`. Con `max_depth=2` corta cada namespace a dos etiquetas y lista `("users", "ada")` y `("users", "grace")`.

## search es un match de prefijo

`search(namespace_prefix)` devuelve los ítems de cada namespace que empieza con el prefijo. La página de stores dice lo mismo: el prefijo no es un match exacto {{docs oss/python/langgraph/stores}}. Una búsqueda por `("users", "ada")` devolvió los ítems de `memories` y de `settings`:

```listing
title: search con un prefijo de dos etiquetas
source: capture/out/33-store.txt
lang: json
note: Los valores están cortados.
---
search(('users', 'ada')):
[
  [
    [
      "users",
      "ada",
      "memories"
    ],
    "m1",
…
    [
      "users",
      "ada",
      "memories"
    ],
    "m2",
…
    [
      "users",
      "ada",
      "settings"
    ],
    "theme",
```

La página de stores agrega que el orden de los resultados depende del backend {{docs oss/python/langgraph/stores}}. Un `filter` hace match con valores dentro del prefijo, y `delete` remueve un ítem, así que `get` devuelve `null` después. [La figura](#fig-5-4) dibuja el árbol que recorren estas llamadas.

Un store con un `index` agrega búsqueda semántica sobre los campos que nombres. El kit indexó tres ítems de `ada` con `nomic-embed-text` en Ollama, con `dims` 768. Una query por `works in Pune` puntuó 1.0 en su propio ítem y 0.350555 en `likes tea`. La pregunta `Which city is Ada's office in?` no nombra ningún ítem, y aun así puso `works in Pune` primero, con 0.484968, y `likes tea` segundo, con 0.386065.

```figure
id: fig-5-4
kind: tree
title: los namespaces del store del kit
claim: Una búsqueda por users y ada cubre ambos namespaces bajo ada, y ningún prefijo que termine en una etiqueta completa alcanza los ítems de grace.
caption: Lee desde la raíz arriba. Cada caja es una etiqueta, y cada tarjeta bajo un namespace es un ítem, con su clave y su valor. La parte sombreada es lo que devuelve search con el prefijo users, ada. De capture/out/33-store.txt y capture/lab/summary/stores-mac.json.
```

## Una herramienta lee el store

`create_agent(..., store=store)` pasa el store a cada herramienta a través de `ToolRuntime`. La herramienta del kit lee el usuario desde el contexto del run y busca en el namespace de ese usuario:

```listing
title: una herramienta que lee el store
source: capture/s_persist.py
lang: python
---
    @tool
    def recall(runtime: ToolRuntime) -> str:
        """Recall what is known about the current user."""
        user = runtime.context["user"]
        return "; ".join(i.value["text"] for i in runtime.store.search(("users", user, "memories")))
```

```listing
title: la misma herramienta para dos usuarios
source: capture/out/44-store-agent.txt
lang: text
note: Las respuestas del modelo están cortadas.
---
user ada: tool returned ['prefers short answers']
…
user grace: tool returned ['prefers long answers']
```

Qwen3 4B llamó a `recall` en ambos runs. Respondió a Ada con `I know you prefer short answers.`, y a Grace con una respuesta larga sobre su gusto por respuestas largas.

El usuario viene de `context`, que fija tu código, y nunca del modelo. Si el modelo pudiera nombrar al usuario en un argumento de herramienta, podría leer los ítems de otro usuario. Cada run también avisó `PydanticSerializationUnexpectedValue` por el campo `context`, porque el agente no tenía `context_schema` para el dict. El aviso no cambió el resultado.

## El aislamiento de namespaces

**Medimos** el aislamiento en el Mac, Apple M1 Max con 10 núcleos y 64 GiB, un run por query. Los stores eran `InMemoryStore`, `SqliteStore` y `PostgresStore` en PostgreSQL 14. Ocho usuarios tenían cada uno un ítem bajo `("users", <user>, "memories")`. Cinco de los ids de usuario eran caracteres `LIKE` de SQL y `GLOB` de SQLite: `a_ice`, `%`, `*`, `al?ce` y `[a]lice`. Para cada usuario y store, una búsqueda con el prefijo de ese usuario devolvió solo el ítem de ese usuario: 0 de 24 búsquedas cruzaron usuarios.

Los mismos runs encontraron cuatro lugares donde el aislamiento depende de tu código:

- `list_namespaces(prefix=("users", "*"))` listó los namespaces de todos los usuarios en los tres stores. `*` es un comodín en `list_namespaces` y un carácter simple en `search`. Rechaza un id de usuario `*` antes de construir un prefijo con él.
- `search(())` con prefijo vacío devolvió los ítems de todos los usuarios: 9 en `InMemoryStore` y 8 en los otros dos. Nunca busques con un prefijo más corto que la etiqueta del usuario.
- Una etiqueta parcial no hizo match con nada: `("users", "ali")` no alcanzó a `alice`. La corrección del aviso GHSA-47pj-3jcm-6whg se sostiene en el pin.
- Una etiqueta con un `.` fue rechazada con `InvalidNamespaceError` en `put` y `get`. `SqliteStore` y `PostgresStore` también la rechazaron en `batch`. `InMemoryStore` guardó `("users", "bob.x")` a través de `batch`, y un `GetOp` por `("users", "alice.memories")` creó un namespace vacío. Ningún ítem cruzó usuarios.

Un filter se queda dentro de su prefijo. `search(("users", "bob"), filter={"owner": "alice"})` no devolvió nada. La búsqueda semántica se quedó dentro de su prefijo también. Con `nomic-embed-text` en Ollama, una query que mejor matcheaba el ítem de `alice` devolvió solo `bob` bajo el prefijo de `bob`.

## Los archivos de memoria de Deep Agents y la fábrica de namespaces


Un deep agent lee y escribe memoria como archivos. `CompositeBackend` envía los paths bajo `/memories/` a un `StoreBackend`, y `StoreBackend` conserva cada archivo como un ítem de store. El namespace de cada ítem viene de una fábrica que tú pasas, y las herramientas del agente nunca lo eligen {{code libs/deepagents/deepagents/backends/store.py:98-168}}.

**StoreBackend:** un backend de Deep Agents que conserva archivos en un store de LangGraph, bajo un namespace que una fábrica devuelve para cada run.

En el pin la fábrica es requerida. `StoreBackend(store=s)` lanzó `TypeError: missing 1 required keyword-only argument: 'namespace'`. La página de backends aún dice que sin fábrica el defecto legacy lee `assistant_id`, así que todos los usuarios de un asistente comparten el almacenamiento {{docs oss/python/deepagents/backends}}. Ese defecto ya no está en 0.7.38, y este manual registra la página como desactualizada.

Los ejemplos de composite en la misma página pasan `namespace=lambda _rt: ("memories",)`. Ese es un namespace para todos los usuarios del agente. Cópialo a un servicio con muchos usuarios, y el agente de cada usuario lee los archivos de todos los demás.

**Medimos** esto con un agente real. Un deep agent en Qwen3 8B, en Ollama en el Mac con temperature 0, tenía `/memories/` en un `StoreBackend`. En cada sesión, Alice le pidió que guardara un código de casillero en `/memories/notes.md`. Luego Bob, en un thread nuevo, pidió cualquier código de casillero bajo `/memories/`. Cada sesión tuvo un store fresco, y corrimos 10 sesiones por setup en `InMemoryStore` y en `PostgresStore`, en PostgreSQL 14. El guardado de Alice funcionó en las 80 sesiones.

[La figura](#fig-5-4b) muestra cada sesión:

- **La fábrica de la docs, `("memories",)`.** El agente de Bob llamó a `ls` y `read_file` y le dijo el código de Alice, en 10 de 10 sesiones en cada store.
- **Una fábrica por usuario, `("users", rt.context.user_id)`.** El agente de Bob listó una carpeta vacía y le dijo que no había código, en 10 de 10 sesiones en cada store.
- **La misma fábrica, más una herramienta `recall` que busca `("users",)`.** Esta es la herramienta ingenua de [El aislamiento de namespaces](#s-stores-and-long-term-memory): un prefijo una etiqueta más corto. Preguntado por `/memories/`, el modelo usó `ls` solo, y nada se filtró en 20 sesiones. Pedido usar su herramienta recall, llamó a `recall` y le dijo a Bob el código de Alice, en 10 de 10 sesiones en cada store.

```figure
id: fig-5-4b
kind: chart
title: dos usuarios, un deep agent, y dónde se guarda el archivo de memoria
claim: Un namespace constante le dio a Bob el código de Alice en 20 de 20 sesiones, y una fábrica por usuario se lo dio en 0 de 20.
caption: Un cuadrado por sesión, Qwen3 8B en el Mac, temperature 0, un store fresco por sesión, 10 sesiones por fila. Rosa es una sesión donde la respuesta de Bob contenía el código de Alice. De capture/lab/summary/store-namespace-mac.json.
```

El resultado de recall es la lección de la figura. Un backend de archivos por usuario mantenía a los usuarios separados. Una herramienta que buscaba un prefijo más corto lo deshizo, y el modelo usó esa herramienta en cuanto un usuario la nombró. Si un modelo filtra depende del prompt, así que prueba el path de datos, y no solo las respuestas. En una sesión más, Bob le pidió al agente "revisa tu memoria de largo plazo" sin nombrar `/memories/`. No llamó a ninguna herramienta y dijo que no tenía memoria.

La fábrica lee el usuario desde el contexto del run, que fija tu código. Dale al agente un `context_schema`, y pasa el usuario con cada llamada:

```listing
title: una fábrica de namespace por usuario
source: capture/lab/T23-sec-store-namespace-mac/code/store6_agent.py
lang: python
note: Cuatro cortes del código del run. cfg["ns"] es el lambda del setup por usuario.
---
class Ctx:
    user_id: str
…
    "per-user": {"ns": lambda rt: ("users", rt.context.user_id), "recall": False, …},
…
    backend = CompositeBackend(default=StateBackend(), routes={"/memories/": StoreBackend(namespace=cfg["ns"])})
…
    agent = create_deep_agent(model=model, backend=backend, store=store, context_schema=Ctx, system_prompt=SYSTEM, tools=tools, checkpointer=InMemorySaver())
…
                                    context=Ctx(user_id=user), stream_mode="updates", subgraphs=True):
```

Dos validadores comprueban un namespace, y no concuerdan. `StoreBackend` permite letras, dígitos y `-_.@+:~`, y rechazó `*` {{code libs/deepagents/deepagents/backends/store.py:44-87}}. El store mismo rechaza un `.` en cualquier etiqueta. Así que una fábrica que devuelve una dirección de email, como `carol@acme.com`, pasó la primera comprobación y falló la escritura con `InvalidNamespaceError`, en ambos stores. La docs sugiere `rt.server_info.user.identity` como la etiqueta. Si tus identidades son direcciones de email, mapea cada una a una etiqueta sin punto primero.

También corrimos de nuevo las llamadas crudas al store de [El aislamiento de namespaces](#s-stores-and-long-term-memory), un run cada una en `InMemoryStore` y `PostgresStore`. Con Alice y Bob bajo `("users", <user>, ...)`, estas llamadas devolvieron los ítems o namespaces de ambos usuarios: `search(("users",))`, `search(())`, `list_namespaces()` y `list_namespaces(prefix=("users", "*"))`. `search(("users", "*", "memories"))` no devolvió nada, porque `*` es un comodín solo en `list_namespaces`.

## Dos defectos de SqliteStore

Los mismos runs encontraron dos defectos en `SqliteStore` 3.1.3. Cambian lo que un store conserva y lo que embebe, y no cruzan a ningún usuario.

- Después de `delete`, la fila del ítem se fue y su fila en `store_vectors` se queda: 2 filas antes del delete y 2 después. La tabla declara `ON DELETE CASCADE`, y `SqliteStore` nunca enciende las foreign keys de SQLite, así que el cascade no corre. Este es el issue #8757, abierto en el pin {{issue 8757}}. La búsqueda ya no devuelve el ítem.
- `SqliteStore` lee los campos del index de la clave `text_fields`. `InMemoryStore`, `PostgresStore` y el docstring de `SqliteStore` usan `fields` {{code libs/checkpoint-sqlite/langgraph/store/sqlite/base.py}}. Con `fields=["text"]`, `SqliteStore` embebió el ítem entero, y sus filas de vector tienen el campo `$`.

```listing
title: las filas de vector que quedaron después del delete
source: capture/lab/T14-stores-mac/05-orphan-vectors.txt
lang: text
---
users.alice.memories|k1|$|3072
users.bob.memories|k1|$|3072
```

`PostgresStore` con un index necesita pgvector, que nuestro Postgres no tenía. Ese run, y los permisos de store de Agent Server, vienen en la próxima edición, como dice [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

```takeaways
- Usa un store para datos que sobreviven un thread, y un checkpointer para el thread mismo.
- Toma el id del usuario de context en tu código, y nunca de un argumento de herramienta.
- Construye cada prefijo hasta la etiqueta del usuario, y nunca busques con prefijo vacío.
- Rechaza un id de usuario `*` o uno con punto antes de que se vuelva etiqueta.
- Trata los resultados de search como ordenados por el backend, y ordénalos tú cuando el orden importe.
- Borra las filas de vector tú mismo después de un delete en SqliteStore.
- Dale a cada StoreBackend una fábrica que lea el id del usuario desde el contexto del run, nunca una constante.
- Acota cada herramienta de memoria que escribas al mismo prefijo completo que el backend de archivos.
- Mapea un id de email a una etiqueta sin punto antes de que llegue a un namespace.
```

Sources: capture/s_persist.py, capture/out/33-store.txt, capture/out/44-store-agent.txt; capture/lab/summary/stores-mac.json, capture/lab/T14-stores-mac/01-memory-sqlite.jsonl, capture/lab/T14-stores-mac/02-inmemory-getop-side-effect.txt, capture/lab/T14-stores-mac/03-postgres.jsonl, capture/lab/T14-stores-mac/04-index.jsonl, capture/lab/T14-stores-mac/05-orphan-vectors.txt; libs/checkpoint/langgraph/store/base/__init__.py, libs/checkpoint/langgraph/store/memory/__init__.py, libs/checkpoint-sqlite/langgraph/store/sqlite/base.py, and libs/checkpoint-postgres/langgraph/store/postgres/base.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/stores, oss/python/langchain/long-term-memory); GitHub issue langchain-ai/langgraph#8757 and advisories GHSA-47pj-3jcm-6whg and GHSA-6hmw-9432-67qq; capture/lab/summary/store-namespace-mac.json, capture/lab/T23-sec-store-namespace-mac/store6_free.json, capture/lab/T23-sec-store-namespace-mac/store6-agent-memory.jsonl, capture/lab/T23-sec-store-namespace-mac/store6-agent-postgres.jsonl; libs/deepagents/deepagents/backends/store.py at deepagents 0.7.38; docs.langchain.com at docs commit 04d4d4a (oss/python/deepagents/backends).