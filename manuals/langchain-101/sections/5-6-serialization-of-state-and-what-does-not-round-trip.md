# Serialización del estado, y lo que no hace round trip

> Un checkpointer almacena el estado con msgpack, así que la mayoría de los valores Python vuelve como entró, y las tuplas, los sets de tuplas, las subclases de dict y las zonas horarias vuelven cambiados.

Tu nodo pone un `Counter` en el estado y le suma en el siguiente paso. En un thread el código funciona. En un thread reanudado lanza, porque el valor que volvió del checkpoint es un `dict` simple. El estado que lees después de un checkpoint es el estado que el serializer pudo reconstruir.

Al terminar esta sección puedes predecir qué valores sobreviven un checkpoint, elegir tipos que sí, y evitar que una fila de checkpoint ejecute código.

## JsonPlusSerializer

**Serializer:** el objeto que convierte valores de estado en bytes para un checkpointer y de vuelta. El defecto es `JsonPlusSerializer` en `langgraph.checkpoint.serde.jsonplus`.

**Round trip:** un valor escrito en un checkpoint y leído de vuelta. Un valor hace round trip cuando vuelve con el mismo tipo y un valor igual.

`JsonPlusSerializer` escribe la mayoría de los valores con msgpack y etiqueta cada valor con un tipo, como `msgpack`, `bytes` o `null`. La página de checkpointers dice que usa ormsgpack y JSON, y que un modo pickle se permite cuando lo enciendes {{docs oss/python/langgraph/checkpointers}}. Cada fila del archivo SQLite de [la sección 5.2](#s-checkpointers-and-threads) tenía el tipo `msgpack`. Los tipos conocidos como mensajes, modelos Pydantic, dataclasses y enums llevan su módulo y nombre de clase, así que el loader puede reconstruirlos.

## Lo que vuelve cambiado

**Medimos** 29 valores en el Mac, Apple M1 Max con 10 núcleos y 64 GiB, con `langgraph-checkpoint` 4.3.2, un run cada uno. Cada valor pasó por `dumps_typed` y `loads_typed`, luego por un grafo de un nodo en `SqliteSaver` y `get_state`. Ambos paths dieron el mismo resultado para cada valor. Veinte valores hicieron round trip:

- `str`, `int`, `float`, `bool`, `None`, `list` y `bytes`
- un `dict` con claves enteras, un `set` y un `frozenset` de enteros
- `Decimal`, `UUID`, `Path`, `date`, `timedelta` y un `datetime` en UTC
- un `Enum`, un dataclass, un modelo Pydantic y un `AIMessage`

Nueve volvieron cambiados o no se guardaron. [La figura](#fig-5-6) los ordena.

```figure
id: fig-5-6
kind: decision
title: lo que un checkpoint devuelve para nueve valores
claim: Las tuplas y los sets de tuplas vuelven como listas, las subclases de dict como dicts, las zonas horarias como offsets fijos, y una clase simple no se guarda.
caption: Cada fila es un valor de nuestro run. Lee el valor a la izquierda, luego lo que devolvió get_state. Las filas ámbar cambiaron de tipo, y la fila rosa lanzó antes de cualquier checkpoint. De capture/lab/summary/serde-mac.json.
```

| Valor | Lo que volvió | Mismo valor |
|---|---|---|
| `(1, 2)` | `[1, 2]`, una `list` | no |
| `{(1, 2), (3, 4)}` | `[[1, 2], [3, 4]]`, una `list` | no |
| `frozenset({(1, 2)})` | `[[1, 2]]`, una `list` | no |
| `defaultdict(list, ...)` | un `dict` sin defecto | igual |
| `Counter("abca")` | un `dict` | igual |
| `OrderedDict(...)` | un `dict` | igual |
| `datetime` en `Asia/Kolkata` | la misma hora con un offset fijo `+05:30` | igual |
| `datetime` con `fold=1` en `America/New_York` | un offset fijo, `fold` 0 | no |
| una instancia de una clase simple | `TypeError: Type is not msgpack serializable: Plain` | no se guardó |

Un set de tuplas falló al reconstruirse, y el loader devolvió sus datos crudos con una línea de log:

```listing
title: las líneas de log del round trip
source: capture/lab/T13-serde-mac/04-round-trip-log.txt
lang: text
note: Las líneas para Point y Card están cortadas.
---
Could not reconstruct builtins.set from checkpoint (TypeError); returning its serialized data instead.
Could not reconstruct builtins.frozenset from checkpoint (TypeError); returning its serialized data instead.
Deserializing unregistered type __main__.Color from checkpoint. This will be blocked in a future version. Set LANGGRAPH_STRICT_MSGPACK=true to block now, or add to allowed_msgpack_modules to allow explicitly: [('__main__', 'Color')]
…
```

Tres issues abiertos reportan estos casos. El issue #8388 reporta que un set de tuplas vuelve como `None` {{issue 8388}}. En el pin volvió como una lista de listas. El issue #8184 reporta las subclases de dict, y el issue #8826 reporta la zona horaria y `fold` {{issue 8184}} {{issue 8826}}. Ambos se reproducen en el pin.

Una hora `ZoneInfo` que vuelve como offset fijo aún compara igual. Después del siguiente cambio de horario de verano, su hora local está mal.

Mantén el estado en tipos que hacen round trip. Guarda una hora como `datetime` en UTC y el nombre de zona como string. Guarda un `Counter` o un `defaultdict` como `dict` y reconstrúyelo en el nodo. Usa listas en lugar de tuplas, y listas de listas en lugar de sets de tuplas. Dale a una clase custom un modelo Pydantic o un dataclass.

## Tus tipos y el msgpack estricto

El log de arriba tiene un segundo aviso. Un enum, un dataclass o un modelo Pydantic de tu propio módulo es un tipo no registrado. El loader lo construye y avisa que una versión futura lo bloqueará. Con `LANGGRAPH_STRICT_MSGPACK=true`, el loader lo bloquea ahora y devuelve los campos crudos. El aviso nombra la solución: lista tu módulo y tu clase en `allowed_msgpack_modules` de `JsonPlusSerializer`.

La misma regla te protege de una fila de checkpoint cambiada. Una fila nombra un módulo y una clase, y el loader importa y construye esa clase.

**Medimos** lo que aceptan los loaders en el Mac, un run por caso. Una clase del lab escribió un archivo marker cuando se construyó. Con los settings por defecto, 5 de 26 casos construyeron la clase. Dos eran las opciones opt-in `allowed_json_modules=True` y `pickle_fallback=True`, y dos eran valores msgpack que nombraban la clase del lab. El quinto fue una fila de checkpoint de `SqliteSaver` que editamos para nombrar la clase, y `get_state` la construyó. Con `LANGGRAPH_STRICT_MSGPACK=true`, solo los dos casos opt-in construyeron la clase, y la fila editada volvió como un dict simple.

Así que en el pin, cualquiera que pueda escribir una fila de checkpoint puede hacer que tu proceso importe y construya una clase de su elección. El docstring de `JsonPlusSerializer` avisa de esto {{code libs/checkpoint/langgraph/checkpoint/serde/jsonplus.py}}. Fija `LANGGRAPH_STRICT_MSGPACK=true`, registra tus módulos y da acceso de escritura a la base de datos de checkpoints solo al servicio que ejecuta el grafo. [La sección 8.4](#s-security-deserialization-store-isolation-approvals-and-mcp-subprocesses) cubre `load()` y los avisos detrás de estos casos.

`PostgresSaver` usa el mismo serializer, y no lo corrimos. `EncryptedSerializer` y el issue #8938, sobre filas en texto plano que acepta, vienen en la próxima edición, como dice [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

```takeaways
- Mantén el estado en tipos que hacen round trip: dicts, listas, strings, números, modelos y dataclasses.
- Guarda horas en UTC con el nombre de zona como string aparte.
- Convierte tuplas, sets de tuplas y subclases de dict antes de que entren al estado.
- Fija LANGGRAPH_STRICT_MSGPACK=true y lista tus módulos en allowed_msgpack_modules.
- Restringe quién puede escribir en la base de datos de checkpoints, porque una fila nombra la clase que se carga.
```

Sources: capture/out/29-checkpoint-sqlite.txt; capture/lab/summary/serde-mac.json, capture/lab/T13-serde-mac/01-serde-default.jsonl, capture/lab/T13-serde-mac/02-serde-strict-msgpack.jsonl, capture/lab/T13-serde-mac/03-round-trip.jsonl, capture/lab/T13-serde-mac/04-round-trip-log.txt, capture/lab/T13-serde-mac/t13_roundtrip.py; libs/checkpoint/langgraph/checkpoint/serde/jsonplus.py and libs/checkpoint/langgraph/checkpoint/serde/_msgpack.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/checkpointers); GitHub issues langchain-ai/langgraph#8388, #8184, #8826, #8938, and advisories GHSA-g48c-2wqr-h844 and GHSA-fjqc-hq36-qh5p.