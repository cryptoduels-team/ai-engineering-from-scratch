# Time travel: replay, update_state y forks

> Un replay desde un checkpoint pasado ejecuta de nuevo cada nodo posterior, y `update_state` agrega una rama nueva al lado de la vieja, así que ninguna lee resultados guardados ni borra el historial.

Un agente cobró una tarjeta, y quieres ver qué habría hecho con una instrucción distinta. Eliges un checkpoint anterior del historial y corres desde él. La tarjeta se cobra una segunda vez, porque un replay no lee el viejo resultado de herramienta. Llama a la herramienta de nuevo.

Al terminar esta sección puedes listar el historial de un thread, hacer un replay desde cualquier checkpoint, y bifurcarlo con `update_state`. También puedes decir qué nodos corren de nuevo.

## El historial de un thread

**State history:** la lista de checkpoints de un thread, del más reciente al más viejo, de `get_state_history(config)`.

El agente del kit tiene una herramienta, `charge`, que registra cada monto que cobra. Un turno con `Charge 10.` guardó cinco checkpoints. Cada uno nombra a su padre, y el más reciente no tiene siguiente nodo:

```listing
title: el historial de un turno
source: capture/out/30-state-history-forks.txt
lang: json
note: Cortado al step, la source, los next y los ids de los dos primeros checkpoints. Los mensajes están cortados.
---
  "step": 3,
  "source": "loop",
  "next": [],
  "checkpoint_id": "<uuid-1>",
  "parent_checkpoint_id": "<uuid-2>",
…
  "step": 2,
  "source": "loop",
  "next": [
    "model"
  ],
  "checkpoint_id": "<uuid-2>",
  "parent_checkpoint_id": "<uuid-3>",
```

El `config` de cada entrada sostiene `thread_id`, `checkpoint_ns` y `checkpoint_id`. Ese config es la dirección del checkpoint para cada llamada de abajo.

## Replay

**Replay:** un `invoke(None, config)` donde `config` nombra un checkpoint pasado. El run arranca desde ese checkpoint y corre de nuevo los nodos de su `next`.

El kit hace un replay desde el checkpoint cuyo `next` es `tools`. La herramienta corrió una segunda vez, y el thread creció de 5 a 8 checkpoints:

```listing
title: un replay desde el checkpoint antes de tools
source: capture/out/30-state-history-forks.txt
lang: text
---
charge calls so far (the tool ran again on replay):
[
  10,
  10
]

checkpoints on the thread now: 8
```

El modelo recibió los mismos mensajes que en el primer run. Con temperature 0 dio la misma respuesta, `The card has been successfully charged with 10 units.`, y la tarjeta tenía dos cobros. Un modelo con sampling encendido puede responder de otra forma en un replay. La página de time travel dice lo mismo: un replay ejecuta los nodos de nuevo, con sus llamadas a modelo, sus peticiones de API y sus interrupts {{docs oss/python/langgraph/use-time-travel}}.

## update_state hace un fork

**Fork:** un checkpoint nuevo cuyo padre es un checkpoint pasado. Los runs desde él forman una rama al lado de la vieja, y los checkpoints viejos se quedan.

`update_state(config, values)` escribe `values` en un checkpoint nuevo después del que `config` nombra. La actualización pasa por los reducers, como si un nodo la hubiera devuelto. El kit agrega un mensaje humano al primer checkpoint de `model`:

```listing
title: un fork con un mensaje humano más
source: capture/s_persist.py
lang: python
---
    first_model = next(s for s in reversed(states) if s.next == ("model",))
    forked = agent.update_state(first_model.config, {"messages": [{"role": "user", "content": "Actually, charge 99."}]})
```

El checkpoint nuevo tiene la source `update` y el step 1, y su padre es el checkpoint del step 0. Su `next` sigue siendo `model`. Correr desde él cobró 99, y los cobros de la primera rama se quedaron en la lista:

```listing
title: el fork y el run desde él
source: capture/out/30-state-history-forks.txt
lang: json
note: El fork cortado a su step, source, next y parent, y luego los cobros después del run.
---
  "step": 1,
  "source": "update",
  "next": [
    "model"
  ],
  "checkpoint_id": "<uuid-6>",
  "parent_checkpoint_id": "<uuid-4>",
…
charge calls:
[
  10,
  10,
  99
]
```

La página de time travel advierte que `update_state` no rebobina un thread {{docs oss/python/langgraph/use-time-travel}}. El thread ahora tiene tres ramas: el primer run, el replay y el fork.

## Escribe como un nodo con as_node

`update_state` toma `as_node`, el nodo al que la actualización cuenta como. LangGraph luego elige el siguiente nodo como si ese nodo hubiera corrido. El agente del kit se detiene antes de `tools` con `interrupt_before=["tools"]`. Escribe el resultado de la herramienta a mano como el nodo `tools`, y el run continúa hacia `model`:

```listing
title: un resultado de herramienta escrito a mano
source: capture/out/30-state-history-forks.txt
lang: json
---
[
  "human: Charge 5.",
  "ai: ",
  "tool: charged 5 by hand",
  "ai: It seems there was a misunderstanding. I cannot perform actions like charging a card manually. If you'd like, I can assist you with other tasks or help guide you through the correct process. Let me know how I can assist!"
]

charge calls (unchanged):
[
  10,
  10,
  99
]
```

La herramienta no corrió. El modelo luego respondió que no puede cobrar una tarjeta a mano, así que malinterpretó el resultado escrito a mano. Escribe un resultado así en las palabras que usaría la herramienta, como `charged 5`. Úsalo cuando una persona hizo el trabajo de una herramienta fuera del agente. El `ToolMessage` debe llevar el `tool_call_id` de la llamada en espera.

## La dirección debe estar completa

`update_state` necesita la dirección completa de un checkpoint. El lab lo llamó con un config que solo tenía `thread_id` y `checkpoint_id`, y lanzó `KeyError: 'checkpoint_ns'`. Pasa el `config` de una entrada de `get_state_history`, o agrega `"checkpoint_ns": ""` para un grafo sin subgrafo.

## Lo que contó el lab

**Medimos** replays y forks en el Mac, un run de cada caso, con `InMemorySaver`. Un grafo corrió tres nodos `a`, `b` y `c` en fila, y cada uno sumaba uno a `x`. El primer run guardó 5 checkpoints. Un replay desde el checkpoint antes de `b` corrió `b` una vez y `c` una vez, corrió `a` cero veces, y agregó 3 checkpoints. Uno de los tres tenía la source `fork`.

`update_state` sobre ese mismo checkpoint fijó `x` en 100. No corrió ningún nodo, agregó un checkpoint con la source `update`, y conservó cada checkpoint viejo. El run desde él corrió `b` y `c` una vez cada uno y terminó con `x` en 102. El thread entonces tenía 11 checkpoints en tres ramas. [La figura](#fig-6-6) los dibuja.

```figure
id: fig-6-6
kind: tree
title: tres ramas de un thread
claim: Un replay y un update_state desde el checkpoint antes de b arrancan cada uno una rama al lado del primer run, y cada checkpoint viejo se queda.
caption: Lee desde el checkpoint de entrada arriba. Cada caja es un checkpoint con su step y el valor de x. La caja ámbar es el fork del replay, y la caja violeta es el update. De capture/lab/summary/replay-fork-mac.json.
```

Un agente con Qwen3 4B y una herramienta, 3 runs en el guest del servidor x86, dio los mismos conteos en cada run. Un replay desde el step 0, cuyo `next` es `model`, hizo 2 llamadas a modelo y 1 llamada a herramienta. Un replay desde el step 1, cuyo `next` es `tools`, hizo 1 llamada a modelo y 1 llamada a herramienta. Así que un replay cuesta lo que costó el run original desde ese punto en adelante. Haz que cada nodo después del checkpoint sea seguro de correr dos veces antes de hacer un replay.

Las docs dicen que no puedes viajar en el tiempo a un punto entre los nodos de un subgrafo por defecto {{docs oss/python/langgraph/use-time-travel}}. El lab no corrió time travel dentro de un subgrafo. Viene en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

```takeaways
- Lee get_state_history del más reciente al más viejo, y usa el config de una entrada como su dirección.
- Espera que un replay corra de nuevo cada nodo posterior, con sus llamadas a modelo y a herramienta.
- Usa update_state para bifurcar un thread, y espera que los checkpoints viejos se queden.
- Pasa as_node="tools" para registrar un resultado de herramienta que produjo una persona.
- Pasa el config completo del historial a update_state, con checkpoint_ns.
```

Sources: capture/s_persist.py, capture/out/30-state-history-forks.txt; capture/lab/summary/replay-fork-mac.json, capture/lab/T17-claims-mac/02-replay-and-fork.jsonl, capture/lab/summary/replay-fork-x86.json, capture/lab/T17-claims-x86/01-claims.jsonl; libs/langgraph/langgraph/pregel/main.py and libs/checkpoint/langgraph/checkpoint/memory/__init__.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/use-time-travel).