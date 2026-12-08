---
id: agent-state-graphs
title: Agent State Machines and Durable Graphs
code: AM
subtitle: State, nodes, edges, reducers, checkpoints, interrupts and leased job recovery. LangGraph and a Go job queue.
hue: 165
sources: phases/11-llm-engineering/16-langgraph-state-machines, phases/14-agent-engineering/13-langgraph-stateful-graphs, projects/durable-agent-jobs
source_hash: 9903f6332bc1bd69
---

## Las piezas de un state graph
type: concepts
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md

- **State**: un dict tipado que fluye por el graph. Cada nodo recibe el estado completo.
- **Node**: una función `state -> partial_state`. Un paso discreto.
- **Edge**: las aristas estáticas van a un nodo. Las aristas condicionales llaman a una función router.
- **Reducer**: `(old, new) -> merged` por campo. El default es sobrescribir.
- **Thread**: un string `thread_id` que acota todos los checkpoints de una sesión.
- **Checkpoint**: el estado completo tras un nodo, con clave `(thread_id, checkpoint_id)`.
- **Send**: un nodo devuelve `Send(node_name, state)` para correr nodos en paralelo.
- **Subgraph**: un graph compilado usado como un nodo dentro de otro graph.

## El graph ReAct de cuatro nodos
type: annotated-code
lang: python
from: phases/11-llm-engineering/16-langgraph-state-machines/code/main.py, phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md

```python
class State(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]  # append, not overwrite
def should_continue(state: State) -> str:
    last = state["messages"][-1]
    return "tools" if getattr(last, "tool_calls", None) else END
graph = StateGraph(State)
graph.add_node("agent", agent_node)  # calls the LLM
graph.add_node("tools", ToolNode(TOOLS))  # runs tool_calls
graph.set_entry_point("agent")
graph.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
graph.add_edge("tools", "agent")  # static edge back
app = graph.compile(checkpointer=MemorySaver(),
                    interrupt_before=["tools"])  # pause before side effects
```

## Loop ReAct con un checkpointer
type: architecture
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md

```arch
node | user | 1,1 | User | thread_id | client
node | agent | 2,1 | agent | calls the LLM | model
node | tools | 3,1 | tools | ToolNode | process
node | end | 2,2 | END | no tool_calls |
node | ckpt | 3,2 | Checkpointer | state after each node | store
edge | user | agent | messages
edge | agent | tools | tool_calls
edge | tools | agent | tool results
edge | agent | end | done
edge | tools | ckpt | save
```

## Tareas del graph
type: task-table
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/11-llm-engineering/16-langgraph-state-machines/code/main.py

| Tarea | Código |
|---|---|
| Fijar el thread | `{"configurable": {"thread_id": "<id>"}}` |
| Streamear deltas | `app.stream(<state>, config, stream_mode="updates")` |
| Leer el estado pausado | `app.get_state(config)` |
| Aprobar y reanudar | `app.invoke(Command(resume=True), config)` |
| Denegar con un mensaje | `app.update_state(config, {"messages": [...]})` |
| Listar checkpoints | `list(app.get_state_history(config))` |
| Replayed desde un checkpoint | `app.stream(None, <old_config>)` |
| Store de Postgres | `PostgresSaver.from_conn_string(<url>)` |

## Modos de stream
type: comparison
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md

| Factor | `updates` | `messages` | `values` |
|---|---|---|---|
| Devuelve | Deltas de estado | Tokens del LLM | Snapshots completos |
| Forma | `{node_name: state_delta}` | Tokens en nodos de modelo | Estado entero |
| Úsalo para | La UI | Streaming de tokens | Eval |

## Pausa, aprobación, resume
type: flow
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/11-llm-engineering/16-langgraph-state-machines/code/main.py

1. **Compile**: define `interrupt_before=["tools"]` y un checkpointer.
2. **Run**: el graph se detiene antes de `tools`. El estado persiste.
3. **API**: responde al usuario con "awaiting approval".
4. **Reviewer**: lee los `tool_calls` pendientes desde `app.get_state(config)`.
5. **Approve**: envía `Command(resume=True)` sobre el mismo `thread_id`.
6. **Deny**: escribe un mensaje de rechazo con `app.update_state`, y luego resume.

## Graph de stdlib: pausa y resume
type: flow
from: phases/14-agent-engineering/13-langgraph-stateful-graphs/code/main.py, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md

1. **classify**: fija `route` a refund, bug o sales.
2. **Router**: `add_conditional_edges` elige el nodo de rama desde `route`.
3. **Branch**: escribe un `ticket` como `BUG-...`.
4. **human_gate**: sin `human_approval`, así que fija `_pause_reason`.
5. **Runner**: guarda el estado, y luego lanza `PausedAtNode`.
6. **Human**: `load_latest(session)`, fija `human_approval` a True.
7. **Resume**: `runner.run(..., resume_from="send", state_override=...)`.

## Estados de jobs durables
type: architecture
from: projects/durable-agent-jobs/solution/stage1.go, projects/durable-agent-jobs/solution/stage2.go, projects/durable-agent-jobs/solution/stage3.go

```arch
node | new | 1,1 | NewJob | version 0 |
node | q | 2,1 | queued | waits for a claim | queue
node | r | 3,1 | running | LeaseUntil = now + ttl | process
node | c | 4,1 | completed | LeaseUntil 0 | store
node | lim | 2,2 | ErrLimit | Attempts at cap |
edge | new | q |
edge | q | r | ClaimJob
edge | r | c | Finish
edge | r | q | Reclaim
edge | q | lim | cap
```

## Corre la job queue
type: command-table
from: projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/API.md

| Comando | Qué hace |
|---|---|
| `go build -o /tmp/durable-jobs .` | Construye el worker de referencia |
| `enqueue --store "$STORE" --input samples/jobs.json` | Agrega registros id/text |
| `worker --store "$STORE" --max-jobs 100` | Reclama y corre jobs |
| `status --store "$STORE"` | Muestra jobs, efectos y scope |
| `worker ... --crash-after effect` | Sale con 86 tras el receipt |
| `worker ... --now-ms 111 --lease-ms 10` | Recupera el claim expirado |
| `--crash-after claim` | Crash antes de que exista cualquier output |
| `go run . demo` | Secuencia automatizada de crash de efecto |

## Valores por defecto del worker
type: defaults
from: projects/durable-agent-jobs/API.md, projects/durable-agent-jobs/solution/main.go, projects/durable-agent-jobs/solution/stage4.go, projects/durable-agent-jobs/README.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--lease-ms` | 30000 | Lease del claim en milisegundos |
| `--max-attempts` | 3 | El job sigue visible en el tope |
| `--max-jobs` | 1 | Jobs por llamada de worker |
| `--delay-ms` | 0 | Rango 0..60000 |
| `--now-ms` | -1 | Significa el wall time actual |
| `--store` | jobs-data | Directorio local |
| Tamaño de snapshot | 4 MiB | `ErrLimit` por encima |

## Solución de problemas
type: troubleshooting
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md, projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/API.md, projects/durable-agent-jobs/solution/stage3.go

| Síntoma | Causa | Arreglo |
|---|---|---|
| Se pierde la mitad del turn | Falta el reducer `add_messages` | `Annotated[list, add_messages]` |
| Sin resume ni time-travel | Falta un checkpointer | `MemorySaver` en tests, un store real en prod |
| Daño antes de la aprobación | Interrupt después del side effect | Interrupt antes del nodo de side effect |
| Estado de la herramienta perdido al resumir | Checkpoints demasiado pequeños | Serializa el estado completo |
| Resume da un resultado nuevo | Nodo no determinista | Captura seeds, reloj y respuestas de API |
| Falla la finalización de un worker viejo | Cambió la versión o el lease | Esperado. `Finish` acota a workers rancios |
| `conflict` en enqueue | Texto cambiado bajo un ID viejo | Usa un identificador nuevo |
| Exit code 86 | `--crash-after` definido | Esperado. Corre el worker de nuevo |

## Preguntas y respuestas
type: qa
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md, projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/solution/stage2.go, projects/durable-agent-jobs/solution/stage3.go

- **¿Qué hace `None` como input?** Replayed desde el checkpoint dado.
- **¿Por qué completed v4 tras un solo crash?** Claim, reclaim, claim y finish suman 1 cada uno.
- **¿La ejecución es exactamente una vez?** No. Es al menos una vez.
- **¿Por qué no hay receipt duplicado?** El receipt local inmutable hace idempotente el efecto.
- **¿Cuándo dispara `Reclaim`?** En un job running con `now` en o después de `LeaseUntil`.
- **¿Cuáles son las tres topologías?** Supervisor, swarm y jerárquica.

## Consejos
type: tips
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md, projects/durable-agent-jobs/README.md

- Nombra los nodos primero. Cada decisión o side effect es un nodo.
- Sube campos de tarea como `plan` y `budget` fuera de `messages`.
- Prefiere cadenas lineales con ramas ocasionales.
- Pon las aprobaciones en la arista hacia un nodo con side effects.
- No pongas el job store en NFS.
- Usa un store nuevo para cada test de crash repetible.