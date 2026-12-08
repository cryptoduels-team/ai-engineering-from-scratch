# El tamaño del checkpoint, DeltaChannel y el costo de un superstep

> El framework tomó menos de medio punto porcentual del tiempo de un agente real, mientras sus checkpoints crecieron hasta 10 MB en 100 llamadas a herramienta, así que gasta tu esfuerzo en los bytes.

Tu agente lee un documento largo página por página, 100 llamadas a herramienta en un thread. Los mensajes de toda la conversación tienen unos 110 KB. El archivo SQLite guarda 10.1 MB por ese único thread. Nadie escribió 10 MB de nada. El saver escribió la conversación de nuevo en cada superstep.

Al terminar esta sección puedes predecir el tamaño de un thread a partir de su conteo de pasos y su saver. También puedes elegir entre un canal de mensajes simple y `DeltaChannel`, y decir cuánto cuesta el bucle mismo al lado del modelo.

## Cada checkpoint contiene la lista completa

`SqliteSaver.put` serializa el checkpoint completo, con cada valor de canal, en una sola fila {{code libs/checkpoint-sqlite/langgraph/checkpoint/sqlite/__init__.py:433-449}}. Recibe `new_versions`, la lista de canales que cambiaron, y no la usa.

`InMemorySaver.put` sí la usa. Guarda un blob por canal cambiado, con clave el canal y su versión {{code libs/checkpoint/langgraph/checkpoint/memory/__init__.py:455-457}}. Eso ahorra los canales que no cambiaron. En un agente, `messages` cambia en cada superstep, así que cada blob nuevo es la lista completa de nuevo.

Un thread de n supersteps con un mensaje cada uno guarda 1, 2, 3, hasta n mensajes. Esa suma crece con n al cuadrado.

**Medimos** un run de `create_agent` por saver en el guest del servidor x86 con Qwen3 4B y un contexto de 16,384 tokens. La herramienta `read_page` devuelve una página que nombra el cursor de la siguiente página, así que el modelo debe hacer una llamada por turno. Cada run hizo 100 round trips de herramienta, 101 llamadas al modelo y 203 supersteps, y terminó con `DONE`. El modelo tomó casi todo el tiempo en cada run. No usamos los tiempos, porque cada saver corrió una vez en un guest cargado:

```listing
title: el tamaño del checkpoint a lo largo de 100 round trips de herramienta reales
source: capture/lab/internals/09-growth/trace.txt
lang: text
note: Los bloques de SqliteSaver e InMemorySaver, cortados a las líneas de tamaño.
---
   checkpoint rows=203 total bytes=10132489; row bytes at #1, #50, #100, #150, #200: [689, 25072, 49512, 74045, 98637]; largest 99390; mean 49914
   writes rows=403 bytes=111623 (messages channel 98824); checkpoints + writes = 10244112 bytes; checkpoints / writes = 90.8
…
   InMemorySaver: 203 checkpoints (118969 bytes without channel values); blobs 606 entries, 10002635 bytes, of which messages 9989570 bytes in 202 versions; messages blob at version #1, #50, #100: [861, 24630, 49074], last 98779; writes 111624 bytes
```

La fila creció de 689 bytes a 98,637 bytes. Las 203 filas contenían 10,132,489 bytes, y la tabla `writes`, que guarda cada mensaje una vez, contenía 111,623. Así que los checkpoints contenían 90.8 veces los bytes de las writes. Los blobs de `InMemorySaver` contenían 10,002,635 bytes, y el canal `messages` era 9,989,570 de ellos.

## DeltaChannel guarda las escrituras

**DeltaChannel:** un tipo de canal beta que guarda solo las escrituras de cada superstep, y una instantánea completa después de un número fijado de updates. [La sección 5.5](#s-context-engineering-and-summarization) lo mide a lo largo de 5,000 pasos.

Un checkpoint de `DeltaChannel` no guarda ningún valor entre instantáneas {{code libs/langgraph/langgraph/channels/delta.py:193-202}}. Una instantánea viene cada `snapshot_frequency` updates, 100 por defecto {{code libs/langgraph/langgraph/channels/delta.py:74}}, o después de 5,000 supersteps {{code libs/langgraph/langgraph/_internal/_config.py:45-47}}. Una lectura reconstruye la lista desde la última instantánea y las escrituras posteriores a ella {{code libs/langgraph/langgraph/pregel/_checkpoint.py:458-499}}.

`create_agent` mantiene `messages` en un `BinaryOperatorAggregate`. Su argumento `state_schema` toma una subclase de `AgentState`, y el tercer run usó una que intercambia el canal:

```listing
title: create_agent con una lista de mensajes DeltaChannel
source: capture/lab/internals/09-growth/run.py
lang: python
---
class DState(AgentState):
    messages: Annotated[list, DeltaChannel(_messages_delta_reducer)]
…
    kw = {"state_schema": DState} if label == "sqlite-delta" else {}
```

```listing
title: los mismos 100 round trips con DeltaChannel
source: capture/lab/internals/09-growth/trace.txt
lang: text
note: El bloque sqlite-delta, cortado a las líneas de tamaño y de lectura.
---
   checkpoint rows=203 total bytes=286606; row bytes at #1, #50, #100, #150, #200: [470, 747, 49515, 750, 98638]; largest 98638; mean 1412
   writes rows=403 bytes=111777 (messages channel 98978); checkpoints + writes = 398383 bytes; checkpoints / writes = 2.6
   get_state at the end, 30 reads after 3 warmups: median 2.76 ms (p10 2.75, p90 2.8); 202 messages
```

El run hizo el mismo trabajo: 100 round trips, 101 llamadas al modelo y la misma última respuesta. El thread contenía 398,383 bytes contra 10,244,112, alrededor de una veintiséisava parte.

Las filas se quedaron cerca de 750 bytes, excepto las dos instantáneas en las filas 100 y 200. Leímos el thread 30 veces al final de cada run, y no usamos esos tiempos. [La figura](#fig-2-6) traza cada fila de ambos runs.

```figure
id: fig-2-6
kind: chart
title: bytes de cada fila de checkpoint, mensajes simples contra DeltaChannel
claim: Las filas simples contienen la lista completa y crecen hasta 99 KB, y las filas de DeltaChannel se quedan cerca de 750 bytes excepto una instantánea por cada 100 updates.
caption: Cada punto es una fila de la tabla de checkpoints de un run de create_agent de 100 round trips de herramienta reales, en orden, 203 filas por run. Teal es el canal simple, indigo es DeltaChannel, y los dos anillos son sus filas de instantánea. De capture/lab/internals/09-growth/growth.json.
```

El reducer `_messages_delta_reducer` tiene un nombre privado, y el canal es beta. La sección 5.5 lista las reglas para cambiar el canal de un thread que ya existe.

## Cuánto cuesta un superstep

**Medimos** el tiempo de cada parte de un run en el guest del servidor x86 con Qwen3 4B. Cada run fue un run de `create_agent` de 10 round trips de herramienta, 22 supersteps, 30 runs por celda después de 2 warmups. El tiempo de framework es el wall time menos el tiempo dentro de la llamada a Ollama y dentro de la función de herramienta:

| Saver y modo | parte del wall |
|---|---|
| ninguno, `async` | 0.144 % |
| `InMemorySaver`, `async` | 0.197 % |
| `InMemorySaver`, `sync` | 0.213 % |
| `InMemorySaver`, `exit` | 0.153 % |
| `SqliteSaver`, `async` | 0.245 % |
| `SqliteSaver`, `sync` | 0.449 % |
| `SqliteSaver`, `exit` | 0.190 % |

El guest estaba cargado, así que lee la parte y el orden de las filas, y no los milisegundos.

El modelo llenó más del 99.5 por ciento de cada run. Las funciones del bucle mismas, planificar, aplicar y hacer checkpoint, fueron una parte pequeña del tiempo de framework. [La figura](#fig-2-6b) apila las partes.

```figure
id: fig-2-6b
kind: chart
title: tiempo de framework por superstep, por saver y modo de durability
claim: LangGraph y LangChain tomaron 0.14 a 0.45 por ciento del wall time, y un SqliteSaver sync costó lo más.
caption: Cada barra es un saver y modo, en milisegundos por superstep, medianas de 30 runs de 22 supersteps. Indigo son las funciones del bucle, y gris es el resto del tiempo de framework: envolturas de nodos y esperas del saver en el bucle. La columna de derecha es la parte del wall time. El guest estaba cargado, así que lee la parte y el orden de las barras, y no los milisegundos. De capture/lab/internals/08-costs/breakdown.json.
```

Así que el bucle no es donde un agente gasta su tiempo. El costo que crece son los bytes del checkpoint, y en una base de datos con muchos threads esos bytes son almacenamiento, I/O y respaldo.

## Qué hacer

Estima los bytes de un thread como los bytes de un mensaje, por supersteps al cuadrado, dividido entre dos. Eso dio 9.98 MB para el run de arriba, contra 10.13 MB medidos. Cuando ese número pase lo que tu base de datos deba contener por thread, recorta o resume los mensajes, como muestra la sección 5.5. O pasa a `create_agent` un `state_schema` con una lista de mensajes `DeltaChannel`, y acepta un canal beta.

No ajustes el bucle primero.

Elige `durability` por correctness, como argumenta [la sección 2.3](#s-the-checkpoint-write-path-and-durability). La configuración más costosa en nuestros runs, `sync` en SQLite, tomó 0.449 % del wall time.

```takeaways
- Espera que los bytes del checkpoint crezcan con el cuadrado de la longitud del thread en SqliteSaver e InMemorySaver.
- Vigila el tamaño de fila de la tabla de checkpoints, y genera alertas sobre ello.
- Pasa a create_agent un state_schema con una lista de mensajes DeltaChannel para threads largos, o recórtalos.
- Elige durability por correctness, porque el framework estuvo bajo medio punto porcentual del wall time.
```

Sources: capture/lab/internals/09-growth/trace.txt, capture/lab/internals/09-growth/growth.json, capture/lab/internals/09-growth/run.py, capture/lab/internals/08-costs/trace.txt, capture/lab/internals/08-costs/breakdown.json, capture/lab/internals/08-costs/runs.json, capture/lab/internals/08-costs/run.py, capture/lab/internals/common/real.py, capture/lab/internals/common/pager.py; libs/checkpoint-sqlite/langgraph/checkpoint/sqlite/__init__.py at langgraph-checkpoint-sqlite 3.1.3; libs/checkpoint/langgraph/checkpoint/memory/__init__.py at langgraph-checkpoint 4.3.2; libs/langgraph/langgraph/channels/delta.py, libs/langgraph/langgraph/_internal/_config.py, and libs/langgraph/langgraph/pregel/_checkpoint.py at langgraph 1.2.22; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0.