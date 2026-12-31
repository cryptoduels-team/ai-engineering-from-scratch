# API de checkpointer y store

> Un checkpointer guarda un thread step por step bajo `thread_id`, un store guarda ítems JSON por namespace entre threads, y cada uno tiene tres backends en el pin.

Las clases están en `langgraph-checkpoint` 4.3.2, `langgraph-checkpoint-sqlite` 3.1.3 y `langgraph-checkpoint-postgres` 3.2.1, del repositorio `langgraph` en 1.2.22. Un path de abajo empieza en `libs/` de ese repositorio. [La sección 5.2](#s-checkpointers-and-threads) corre los checkpointers, y [la sección 5.4](#s-stores-and-long-term-memory) corre los stores.

## Los checkpointers

| Clase | Import | Línea | Notas |
|---|---|---|---|
| `InMemorySaver` | `langgraph.checkpoint.memory` | `checkpoint/.../memory/__init__.py:34` | solo en un proceso. `MemorySaver` es el nombre viejo de la misma clase, en la línea 634 |
| `SqliteSaver` | `langgraph.checkpoint.sqlite` | `checkpoint-sqlite/.../sqlite/__init__.py:49` | `from_conn_string` en la línea 104, `setup` en la línea 134 |
| `AsyncSqliteSaver` | `langgraph.checkpoint.sqlite.aio` | `checkpoint-sqlite/.../sqlite/aio.py:49` | `setup` en la línea 317 |
| `PostgresSaver` | `langgraph.checkpoint.postgres` | `checkpoint-postgres/.../postgres/__init__.py:45` | `from_conn_string` en la línea 69, `setup` en la línea 90 |
| `AsyncPostgresSaver` | `langgraph.checkpoint.postgres.aio` | `checkpoint-postgres/.../postgres/aio.py:45` | `setup` en la línea 95 |

{{code checkpoint/langgraph/checkpoint/memory/__init__.py:34}} {{code checkpoint-sqlite/langgraph/checkpoint/sqlite/__init__.py:49-134}} {{code checkpoint-postgres/langgraph/checkpoint/postgres/__init__.py:45-90}}

Cada clase es una subclase de `BaseCheckpointSaver` {{code checkpoint/langgraph/checkpoint/base/__init__.py:199}}. Cada método tiene un gemelo async con una `a` delante de su nombre.

| Método | Qué hace | Línea |
|---|---|---|
| `get_tuple(config)` | devuelve el `CheckpointTuple` que nombra el config, o el más reciente del thread | 262 |
| `list(config, ...)` | devuelve los checkpoints de un thread, del más nuevo primero | 277 |
| `put(config, checkpoint, metadata, new_versions)` | guarda un checkpoint | 301 |
| `put_writes(config, writes, task_id)` | guarda las escrituras pendientes de una tarea | 324 |
| `delete_thread(thread_id)` | borra cada checkpoint y escritura de un thread | 344 |
| `get_next_version(current, channel)` | devuelve la siguiente versión de un canal | 721 |

## Las tablas en disco

`setup()` crea las tablas. Llámalo una vez antes de la primera ejecución en una base de datos nueva.

| Saver | Tablas |
|---|---|
| `SqliteSaver` | `checkpoints`, `writes` {{code checkpoint-sqlite/langgraph/checkpoint/sqlite/__init__.py:147-157}} |
| `PostgresSaver` | `checkpoint_migrations`, `checkpoints`, `checkpoint_blobs`, `checkpoint_writes` {{code checkpoint-postgres/langgraph/checkpoint/postgres/base.py:47-69}} |

## Los registros

| Tipo | Campos | Línea |
|---|---|---|
| `CheckpointTuple` | `config`, `checkpoint`, `metadata`, `parent_config`, `pending_writes` | `base/__init__.py:140` |
| `Checkpoint` | `v`, `id`, `ts`, `channel_values`, `channel_versions`, `versions_seen`, `updated_channels` | `base/__init__.py:93` |
| `CheckpointMetadata` | `source`, `step`, `parents` | `base/__init__.py:39` |
| `StateSnapshot` | `values`, `next`, `config`, `metadata`, `created_at`, `parent_config`, `tasks`, `interrupts` | `langgraph/langgraph/types.py:721` |

{{code checkpoint/langgraph/checkpoint/base/__init__.py:39-150}} {{code langgraph/langgraph/types.py:721-746}}

`source` es `input`, `loop`, `update` o `fork`. `step` es `-1` para el checkpoint de entrada y `0` para el primer checkpoint del bucle. La captura `30-state-history-forks.txt` muestra `input`, `loop` y `update`, y el replay del lab de [la sección 6.6](#s-time-travel-replay-update-state-and-forks) muestra `fork`.

## Claves de config de un thread

| Clave en `configurable` | Significado |
|---|---|
| `thread_id` | el thread. Un valor nuevo arranca un thread nuevo en el primer checkpoint |
| `checkpoint_id` | un checkpoint del thread, para un replay o un fork |
| `checkpoint_ns` | el namespace de un subgrafo. El string vacío es el grafo de arriba |

Un grafo con checkpointer lanza `ValueError` cuando el config de la ejecución no tiene entradas `configurable` en absoluto {{code langgraph/langgraph/pregel/main.py:2701-2705}}. Un `configurable` con otras claves pasa esa comprobación y falla después, como con `KeyError: 'checkpoint_ns'`. [La referencia de errores](#s-ref-errors) tiene el texto.

## Métodos de estado de un grafo compilado

| Método | Qué hace | Línea en `pregel/main.py` |
|---|---|---|
| `get_state(config)` | devuelve un `StateSnapshot` del checkpoint más reciente o del nombrado | 1479 |
| `get_state_history(config)` | devuelve los snapshots de un thread, del más nuevo primero | 1529 |
| `update_state(config, values, as_node=None)` | escribe un checkpoint nuevo como si un nodo hubiera devuelto `values` | 2636 |
| `bulk_update_state(config, supersteps)` | escribe varios updates en orden | 1634 |

{{code langgraph/langgraph/pregel/main.py:1479-2636}}

## Durability

`Durability` es `sync`, `async` o `exit` {{code langgraph/langgraph/types.py:99}}. El defecto es `async` {{code langgraph/langgraph/pregel/main.py:2715}}. El argumento viejo `checkpoint_during` aún funciona con un warning: `True` mapea a `async` y `False` a `exit` {{code langgraph/langgraph/pregel/main.py:2837-2847}}. [La sección 5.3](#s-durability-modes-and-a-crash-between-two-steps) da lo que cada mode guarda antes de un crash.

## Checkpointers de un subgrafo

El argumento `checkpointer` de `compile` toma `None`, `True`, `False` o un saver {{code langgraph/langgraph/types.py:110}}. `None` hereda el saver del padre, `True` conserva el estado del subgrafo entre llamadas, y `False` apaga los checkpoints. [La sección 6.7](#s-subgraphs-and-multi-agent-patterns) describe los tres.

## Los stores

| Clase | Import | Línea | Notas |
|---|---|---|---|
| `InMemoryStore` | `langgraph.store.memory` | `checkpoint/.../store/memory/__init__.py:136` | `index=None` en la línea 183 |
| `SqliteStore` | `langgraph.store.sqlite` | `checkpoint-sqlite/.../store/sqlite/base.py:789` | `from_conn_string` en la línea 1014, `setup` en la línea 1064 |
| `PostgresStore` | `langgraph.store.postgres` | `checkpoint-postgres/.../store/postgres/base.py:668` | `from_conn_string` en la línea 784, `setup` en la línea 1121. Un índice necesita pgvector |

{{code checkpoint/langgraph/store/memory/__init__.py:136-183}} {{code checkpoint-sqlite/langgraph/store/sqlite/base.py:789-1064}} {{code checkpoint-postgres/langgraph/store/postgres/base.py:668-1121}}

`InMemoryStore` en `langchain_core.stores` es otra clase, un key-value store sin namespaces. El registro tiene el link de las docs a él como D106.

Cada store es una subclase de `BaseStore` {{code checkpoint/langgraph/store/base/__init__.py:708}}. Cada método tiene un gemelo async con una `a` delante de su nombre.

| Método | Parámetros y defectos | Línea |
|---|---|---|
| `get` | `namespace`, `key`, `refresh_ttl=None` | 756 |
| `search` | `namespace_prefix`, y luego `query=None`, `filter=None`, `limit=10`, `offset=0`, `refresh_ttl=None` | 784 |
| `put` | `namespace`, `key`, `value`, `index=None`, `ttl` | 866 |
| `delete` | `namespace`, `key` | 952 |
| `list_namespaces` | `prefix=None`, `suffix=None`, `max_depth=None`, `limit=100`, `offset=0` | 966 |
| `batch` | una lista de operaciones | 733 |

{{code checkpoint/langgraph/store/base/__init__.py:733-980}}

Un `Item` tiene `value`, `key`, `namespace`, `created_at` y `updated_at`. Un `SearchItem` agrega `score` {{code checkpoint/langgraph/store/base/__init__.py:51-151}}. `IndexConfig` fija el embedding, su tamaño y los campos a embeddear, y `TTLConfig` fija la expiración {{code checkpoint/langgraph/store/base/__init__.py:545-578}}.

Una label de un namespace no puede estar vacía, y no puede sostener un punto ni un byte NUL. Cada caso lanza `InvalidNamespaceError` {{code checkpoint/langgraph/store/base/__init__.py:1317-1341}}.

| Store | Tablas |
|---|---|
| `SqliteStore` | `store`, `store_vectors`, `store_migrations`, `vector_migrations` {{code checkpoint-sqlite/langgraph/store/sqlite/base.py:44-1106}} |
| `PostgresStore` | `store`, `store_vectors` y sus tablas de migración {{code checkpoint-postgres/langgraph/store/postgres/base.py:66-1132}} |

## El serializador

Ambos savers usan `JsonPlusSerializer` por defecto {{code checkpoint/langgraph/checkpoint/serde/jsonplus.py:104}}. `EncryptedSerializer` lo envuelve con AES y lee su key de `LANGGRAPH_AES_KEY` {{code checkpoint/langgraph/checkpoint/serde/encrypted.py:54-59}}. [La sección 5.6](#s-serialization-of-state-and-what-does-not-round-trip) muestra qué valores vuelven cambiados.

Sources: libs/checkpoint/langgraph/checkpoint/base/__init__.py, libs/checkpoint/langgraph/checkpoint/memory/__init__.py, libs/checkpoint/langgraph/store/base/__init__.py, libs/checkpoint/langgraph/store/memory/__init__.py, libs/checkpoint/langgraph/checkpoint/serde/jsonplus.py, libs/checkpoint/langgraph/checkpoint/serde/encrypted.py, libs/checkpoint-sqlite/langgraph/checkpoint/sqlite/__init__.py, libs/checkpoint-sqlite/langgraph/checkpoint/sqlite/aio.py, libs/checkpoint-sqlite/langgraph/store/sqlite/base.py, libs/checkpoint-postgres/langgraph/checkpoint/postgres/__init__.py, libs/checkpoint-postgres/langgraph/checkpoint/postgres/aio.py, libs/checkpoint-postgres/langgraph/checkpoint/postgres/base.py, libs/checkpoint-postgres/langgraph/store/postgres/base.py, libs/langgraph/langgraph/types.py, and libs/langgraph/langgraph/pregel/main.py at langgraph 1.2.22; capture/out/28-checkpoint-memory.txt, capture/out/29-checkpoint-sqlite.txt, capture/out/30-state-history-forks.txt, capture/out/33-store.txt.