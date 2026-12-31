---
id: agent-state-graphs
title: Agent State Machines and Durable Graphs
code: AM
subtitle: Estado, nodos, aristas, reductores, puntos de control, interrupciones y recuperación con LangGraph y una cola en Go.
hue: 165
sources: phases/11-llm-engineering/16-langgraph-state-machines, phases/14-agent-engineering/13-langgraph-stateful-graphs, projects/durable-agent-jobs
source_hash: 9903f6332bc1bd69
---

## Componentes de un grafo de estados
type: concepts
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md

- **Estado**: diccionario tipado que cada nodo recibe completo.
- **Nodo**: función `state -> partial_state` que ejecuta un paso.
- **Arista**: si es fija, apunta a un nodo. Si es condicional, una función elige el destino.
- **Reductor**: combina cada campo con `(old, new) -> merged`. Por defecto, sobrescribe.
- **Hilo**: `thread_id` agrupa los puntos de control de una sesión.
- **Punto de control**: estado completo tras ejecutar un nodo. Clave: `(thread_id, checkpoint_id)`.
- **Send**: devuelve `Send(node_name, state)` para ejecutar nodos en paralelo.
- **Subgrafo**: grafo compilado que se usa como nodo de otro grafo.

## Grafo ReAct de cuatro nodos
type: annotated-code
lang: python
from: phases/11-llm-engineering/16-langgraph-state-machines/code/main.py, phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md

```python
class State(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]  # añade sin sobrescribir
def should_continue(state: State) -> str:
    last = state["messages"][-1]
    return "tools" if getattr(last, "tool_calls", None) else END
graph = StateGraph(State)
graph.add_node("agent", agent_node)  # llama al LLM
graph.add_node("tools", ToolNode(TOOLS))  # ejecuta tool_calls
graph.set_entry_point("agent")
graph.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
graph.add_edge("tools", "agent")  # arista fija de retorno
app = graph.compile(checkpointer=MemorySaver(),
                    interrupt_before=["tools"])  # pausa antes de aplicar cambios
```

## Bucle ReAct con puntos de control
type: architecture
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md

```arch
node | user | 1,1 | Usuario | thread_id | client
node | agent | 2,1 | agente | llama al LLM | model
node | tools | 3,1 | herramientas | ToolNode | process
node | end | 2,2 | END | sin tool_calls |
node | ckpt | 3,2 | Checkpointer | estado tras cada nodo | store
edge | user | agent | mensajes
edge | agent | tools | tool_calls
edge | tools | agent | resultados de herramientas
edge | agent | end | listo
edge | tools | ckpt | guardar
```

## Operaciones del grafo
type: task-table
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/11-llm-engineering/16-langgraph-state-machines/code/main.py

| Tarea | Código |
|---|---|
| Definir el hilo | `{"configurable": {"thread_id": "<id>"}}` |
| Transmitir los cambios | `app.stream(<state>, config, stream_mode="updates")` |
| Leer el estado pausado | `app.get_state(config)` |
| Aprobar y reanudar | `app.invoke(Command(resume=True), config)` |
| Denegar con un mensaje | `app.update_state(config, {"messages": [...]})` |
| Listar puntos de control | `list(app.get_state_history(config))` |
| Repetir desde un punto de control | `app.stream(None, <old_config>)` |
| Almacenamiento en PostgreSQL | `PostgresSaver.from_conn_string(<url>)` |

## Modos de transmisión
type: comparison
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md

| Factor | `updates` | `messages` | `values` |
|---|---|---|---|
| Devuelve | Cambios de estado | Tokens del LLM | Instantáneas completas |
| Forma | `{node_name: state_delta}` | Tokens en nodos de modelo | Estado entero |
| Uso | Interfaz | Transmisión de tokens | Evaluación |

## Pausa, aprobación y reanudación
type: flow
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/11-llm-engineering/16-langgraph-state-machines/code/main.py

1. **Compilación**: configura `interrupt_before=["tools"]` y guarda puntos de control.
2. **Ejecución**: el grafo se detiene antes de `tools` y conserva el estado.
3. **API**: responde al usuario con "awaiting approval".
4. **Revisión**: consulta las llamadas `tool_calls` pendientes con `app.get_state(config)`.
5. **Aprobación**: envía `Command(resume=True)` con el mismo `thread_id`.
6. **Rechazo**: registra el motivo con `app.update_state` y reanuda el proceso.

## Grafo con la biblioteca estándar: pausa y reanudación
type: flow
from: phases/14-agent-engineering/13-langgraph-stateful-graphs/code/main.py, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md

1. **classify**: fija `route` a refund, bug o sales.
2. **Enrutamiento**: `add_conditional_edges` elige el nodo según `route`.
3. **Rama**: escribe un `ticket` como `BUG-...`.
4. **human_gate**: si falta `human_approval`, define `_pause_reason`.
5. **Ejecutor**: guarda el estado y lanza `PausedAtNode`.
6. **Revisión humana**: recupera `load_latest(session)` y cambia `human_approval` a True.
7. **Reanudación**: `runner.run(..., resume_from="send", state_override=...)`.

## Estados de los trabajos persistentes
type: architecture
from: projects/durable-agent-jobs/solution/stage1.go, projects/durable-agent-jobs/solution/stage2.go, projects/durable-agent-jobs/solution/stage3.go

```arch
node | new | 1,1 | NewJob | versión 0 |
node | q | 2,1 | queued | espera un claim | queue
node | r | 3,1 | running | LeaseUntil = now + ttl | process
node | c | 4,1 | completed | LeaseUntil 0 | store
node | lim | 2,2 | ErrLimit | intentos en el tope |
edge | new | q |
edge | q | r | ClaimJob
edge | r | c | Finish
edge | r | q | Reclaim
edge | q | lim | cap
```

## Ejecuta la cola de trabajos
type: command-table
from: projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/API.md

| Comando | Qué hace |
|---|---|
| `go build -o /tmp/durable-jobs .` | Compila el proceso de referencia |
| `enqueue --store "$STORE" --input samples/jobs.json` | Agrega registros id/text |
| `worker --store "$STORE" --max-jobs 100` | Reserva y ejecuta trabajos |
| `status --store "$STORE"` | Muestra trabajos, efectos y alcance |
| `worker ... --crash-after effect` | Devuelve 86 tras el comprobante |
| `worker ... --now-ms 111 --lease-ms 10` | Recupera la reserva vencida |
| `--crash-after claim` | Fallo antes de generar resultados |
| `go run . demo` | Simula un fallo tras aplicar el efecto |

## Valores predeterminados del ejecutor
type: defaults
from: projects/durable-agent-jobs/API.md, projects/durable-agent-jobs/solution/main.go, projects/durable-agent-jobs/solution/stage4.go, projects/durable-agent-jobs/README.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--lease-ms` | 30000 | Duración de la reserva en milisegundos |
| `--max-attempts` | 3 | El trabajo sigue visible al alcanzar el límite |
| `--max-jobs` | 1 | Trabajos por invocación |
| `--delay-ms` | 0 | Rango 0..60000 |
| `--now-ms` | -1 | Usa la hora actual del sistema |
| `--store` | jobs-data | Directorio local |
| Tamaño de la instantánea | 4 MiB | `ErrLimit` por encima |

## Solución de problemas
type: troubleshooting
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md, projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/API.md, projects/durable-agent-jobs/solution/stage3.go

| Síntoma | Causa | Arreglo |
|---|---|---|
| Se pierde parte del turno | Falta el reductor `add_messages` | `Annotated[list, add_messages]` |
| No se puede reanudar ni retroceder | No se guarda el estado | `MemorySaver` en pruebas y almacenamiento persistente en producción |
| Cambios sin aprobación | Pausa demasiado tarde | Detén el flujo antes del nodo que aplica cambios |
| Se pierde el estado al reanudar | Punto de control incompleto | Serializa el estado completo |
| Cambia el resultado al reanudar | Nodo no determinista | Guarda semillas, hora y respuestas de la API |
| El ejecutor anterior no puede terminar | Cambió la versión o la reserva | Es normal: `Finish` rechaza ejecutores sin autorización vigente |
| `conflict` al encolar | ID existente con texto distinto | Usa otro ID |
| Código de salida 86 | Se usó `--crash-after` | Vuelve a iniciar el ejecutor |

## Preguntas y respuestas
type: qa
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md, projects/durable-agent-jobs/README.md, projects/durable-agent-jobs/solution/stage2.go, projects/durable-agent-jobs/solution/stage3.go

- **¿Qué indica `None` como entrada?** Repite la ejecución desde el punto de control indicado.
- **¿Por qué aparece completed v4 tras un fallo?** Reservar, recuperar, volver a reservar y terminar suman 1 cada vez.
- **¿La ejecución es exactamente una vez?** No. Es al menos una vez.
- **¿Por qué no se duplica el comprobante?** Es local e inmutable y hace que el efecto sea idempotente.
- **¿Cuándo actúa `Reclaim`?** En trabajos en estado running cuando `now` alcanza o supera `LeaseUntil`.
- **¿Qué topologías hay?** Supervisor, enjambre y jerarquía.

## Consejos
type: tips
from: phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md, phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md, projects/durable-agent-jobs/README.md

- Nombra primero los nodos. Cada decisión o efecto externo corresponde a un nodo.
- Separa los campos `plan` y `budget` de `messages`.
- Prefiere cadenas lineales con ramas ocasionales.
- Pide aprobación antes de entrar al nodo que produce efectos externos.
- No guardes los trabajos en NFS.
- Para reproducir fallos, usa un almacén nuevo en cada prueba.