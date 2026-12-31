# Máquinas de estados para agentes — grafos, nodos, checkpoints

> Un bucle ReAct escrito a mano es un `while True`. El mismo bucle escrito como un grafo explícito es algo sobre lo que puedes hacer checkpoint, interrumpir, ramificar y viajar en el tiempo. El agente no ha cambiado. El harness que lo rodea, sí.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 11 · 09 (Function Calling), Fase 11 · 14 (Model Context Protocol)
**Tiempo:** ~75 minutos

## El problema

Pones en producción un agente de function calling. Funciona durante tres turnos y luego algo falla: el modelo prueba una herramienta que devuelve un 500, el usuario cambia de opinión a mitad de la tarea, o el agente decide reembolsar un pedido sin que un humano lo apruebe. El bucle `while True:` no tiene hooks. No puedes pausarlo, no puedes rebobinarlo y no puedes ramificar hacia "¿qué pasaría si el modelo hubiera elegido la otra herramienta?". En cuanto esto pasa de la demo a producción, el agente se convierte en una caja negra que o funcionó o no.

El siguiente paso es obvio una vez que lo ves. El agente ya es una máquina de estados — system prompt más historial de mensajes más llamadas a herramientas pendientes más la siguiente acción. Haz explícita la máquina de estados: nodos para "el modelo piensa", "se ejecuta una herramienta", "un humano aprueba", y aristas para las transiciones condicionales entre ellos. Una vez que el grafo es explícito, el harness consigue cuatro cosas gratis: checkpointing (guardar estado entre pasos), interrupciones (pausar para un humano), streaming (transmitir tokens y eventos intermedios) y time-travel (rebobinar a un estado anterior y probar una rama distinta).

La implementación de referencia de esta abstracción es LangGraph. No es un framework de agentes en el sentido de LangChain ("aquí tienes un AgentExecutor, buena suerte"). Es un runtime de grafos con estado de primera clase, persistencia de primera clase e interrupciones de primera clase. El bucle del agente es algo que dibujas, no algo que escribes a mano.

## El concepto

![StateGraph de LangGraph: nodos, aristas y gestión de puntos de control](../assets/langgraph-stategraph.svg)

Un `StateGraph` tiene tres cosas.

1. **Estado.** Un dict tipado (TypedDict o modelo de Pydantic) que fluye por el grafo. Cada nodo recibe el estado completo y devuelve una actualización parcial, que LangGraph fusiona usando un *reducer* por campo — `operator.add` para las listas que deben acumularse, sobrescritura por defecto.
2. **Nodos.** Funciones de Python `state -> partial_state`. Cada uno es un paso discreto: "llamar al modelo", "ejecutar herramientas", "resumir".
3. **Aristas.** Transiciones entre nodos. Las aristas estáticas llevan a un solo lugar. Las aristas condicionales toman una función router `state -> next_node_name` para que el grafo pueda ramificar según la salida del modelo.

Compilas el grafo. Compile vincula la topología, adjunta un checkpointer (opcional, pero esencial para producción) y devuelve un runnable. Lo invocas con un estado inicial y un `thread_id`. Cada paso de la ejecución persiste un checkpoint indexado por `(thread_id, checkpoint_id)`.

### Los cuatro superpoderes

**Checkpointing.** Cada transición de nodo escribe el nuevo estado en un store (en memoria para pruebas, Postgres/Redis/SQLite para producción). Se reanuda invocando de nuevo el grafo con el mismo `thread_id`. El grafo retoma donde se pausó.

**Interrupciones.** Marca un nodo con `interrupt_before=["human_review"]` y la ejecución se detiene antes de que ese nodo corra. El estado persiste. Tu API responde al usuario con "esperando aprobación". Una petición posterior al mismo `thread_id` con `Command(resume=...)` reanuda la ejecución.

**Streaming.** `graph.stream(state, mode="updates")` emite los deltas de estado a medida que ocurren. `mode="messages"` transmite los tokens del LLM dentro de los nodos de modelo. `mode="values"` emite instantáneas completas. Eleges qué mostrar en tu UI.

**Time-travel.** `graph.get_state_history(thread_id)` devuelve el log completo de checkpoints. Pasa cualquier `checkpoint_id` anterior a `graph.invoke` y haces fork desde ese punto. Ideal para depurar ("¿y si el modelo hubiera elegido la herramienta B en su lugar?") y para pruebas de regresión que reproducen trazas de producción.

### Los reducers son la clave

Cada campo del estado tiene un reducer. La mayoría de los valores por defecto funcionan bien — un valor nuevo sobrescribe el anterior. Pero las listas de mensajes necesitan `operator.add` para que los mensajes nuevos se añadan en lugar de reemplazarse. Las aristas en paralelo fusionan sus actualizaciones a través del reducer. Si dos nodos actualizan `messages` y olvidaste el `Annotated[list, add_messages]`, el segundo gana en silencio y pierdes la mitad del turno. El reducer es lo único sutil de la biblioteca; hazlo bien y el resto se compone.

### El grafo ReAct en cuatro nodos

Un agente ReAct de producción son cuatro nodos y dos aristas:

1. `agent` — llama al LLM con el historial de mensajes actual. Devuelve el mensaje del asistente (que puede contener tool_calls).
2. `tools` — ejecuta cualquier tool_calls del último mensaje del asistente y añade los resultados de las herramientas como mensajes de tool.
3. Una arista condicional desde `agent` que enruta hacia `tools` si el último mensaje tiene tool_calls, o hacia `END` en caso contrario.
4. Una arista estática desde `tools` de vuelta hacia `agent`.

Eso es todo. Obtienes el bucle ReAct completo (Thought → Action → Observation → Thought → …) con checkpointing, interrupciones y streaming, en unas 40 líneas de código.

### StateGraph vs Send (fanout)

`Send(node_name, state)` permite que un nodo despache subgrafos en paralelo. Ejemplo: el agente decide consultar tres retrievers a la vez. Cada `Send` genera una ejecución en paralelo del nodo destino; sus salidas se fusionan a través del reducer del estado. Así expresa LangGraph el patrón orchestrator-workers sin primitivas de hilos.

### Subgrafos

Un grafo compilado puede ser un nodo dentro de otro grafo. El grafo externo ve un único nodo; el grafo interno tiene su propio estado y sus propios checkpoints. Así construyen los equipos agentes supervisor-worker: el grafo supervisor enruta la intención del usuario hacia un subgrafo worker por dominio.

```figure
l5-state-graph-ledger
```

## Constrúyelo

### Paso 1: estado y nodos

```python
from typing import Annotated, TypedDict
from langchain_core.messages import AnyMessage, HumanMessage, AIMessage
from langgraph.graph import StateGraph, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.memory import MemorySaver

class State(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]

def agent_node(state: State) -> dict:
    response = llm.invoke(state["messages"])
    return {"messages": [response]}

def should_continue(state: State) -> str:
    last = state["messages"][-1]
    return "tools" if getattr(last, "tool_calls", None) else END

tool_node = ToolNode(tools=[search_web, read_file])

graph = StateGraph(State)
graph.add_node("agent", agent_node)
graph.add_node("tools", tool_node)
graph.set_entry_point("agent")
graph.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
graph.add_edge("tools", "agent")

app = graph.compile(checkpointer=MemorySaver())
```

`add_messages` es el reducer que hace que la lista de mensajes se acumule en lugar de sobrescribirse. Olvidarlo es el bug más común de LangGraph.

### Paso 2: ejecutar con un thread

```python
config = {"configurable": {"thread_id": "user-42"}}
for event in app.stream(
    {"messages": [HumanMessage("find the Anthropic headquarters address")]},
    config,
    stream_mode="updates",
):
    print(event)
```

Cada actualización es un dict `{node_name: state_delta}`. Tu frontend puede transmitirlas en streaming a la UI para que los usuarios vean "el agente está pensando… llamando a search_web… recibió el resultado… respondiendo".

### Paso 3: añadir una interrupción para revisión humana

Marca un nodo para que la ejecución se pause antes de que corra.

```python
app = graph.compile(
    checkpointer=MemorySaver(),
    interrupt_before=["tools"],  # pausa antes de cada llamada a una herramienta
)

state = app.invoke({"messages": [HumanMessage("delete the production database")]}, config)
# state["__interrupt__"] tiene un valor. Revisa las llamadas a herramientas propuestas.
# Si se aprueba:
from langgraph.types import Command
app.invoke(Command(resume=True), config)
# Si se rechaza: escribe un mensaje de rechazo y reanuda la ejecución
app.update_state(config, {"messages": [AIMessage("Blocked by human reviewer.")]})
```

El estado, el checkpoint y el thread persisten a través de la interrupción. Nada queda en memoria salvo durante la ejecución.

### Paso 4: time-travel para depurar

```python
history = list(app.get_state_history(config))
for snapshot in history:
    print(snapshot.values["messages"][-1].content[:80], snapshot.config)

# Crea una rama a partir de un punto de control anterior
target = history[3].config  # three steps back
for event in app.stream(None, target, stream_mode="values"):
    pass  # repite la ejecución desde ese punto
```

Pasar `None` como entrada reproduce la ejecución desde el checkpoint indicado; pasar un valor lo añade como actualización al estado de ese checkpoint antes de reanudar. Así reproduces una mala ejecución del agente sin volver a correr toda la conversación.

### Paso 5: cambiar el checkpointer para producción

```python
from langgraph.checkpoint.postgres import PostgresSaver

with PostgresSaver.from_conn_string("postgresql://...") as checkpointer:
    checkpointer.setup()
    app = graph.compile(checkpointer=checkpointer)
```

SQLite, Redis y Postgres vienen incluidos. `MemorySaver` es para pruebas. Todo lo que deba persistir entre reinicios necesita un store real.

## La habilidad

> Construyes agentes como grafos, no como bucles `while True`.

Antes de recurrir a LangGraph, haz un diseño de 60 segundos:

1. **Nombra los nodos.** Cada decisión discreta o acción con efectos secundarios es un nodo. "El agente piensa", "la herramienta corre", "el revisor aprueba", "se transmite la respuesta". Si no puedes enumerarlos, la tarea todavía no tiene forma de agente.
2. **Declara el estado.** Un TypedDict mínimo con un reducer para cada campo de lista. No metas todo en `messages`; eleva los campos específicos de la tarea (un `plan` de trabajo, un contador `budget`, una lista `retrieved_docs`) al nivel superior.
3. **Dibuja las aristas.** Estáticas, salvo que el siguiente paso dependa de la salida del modelo. Cada arista condicional necesita una función router con ramas con nombre.
4. **Elige un checkpointer desde el principio.** `MemorySaver` para pruebas, Postgres/Redis/SQLite para cualquier otra cosa. No pongas en producción sin uno — sin checkpointer no hay reanudación, ni interrupciones, ni time-travel.
5. **Decide las interrupciones antes de que corran las herramientas, no después.** Las aprobaciones van en la arista que entra a un nodo con efectos secundarios, para que puedas cancelar antes del daño; la validación va en la arista que sale del modelo, para que puedas rechazar las llamadas malas de forma barata.
6. **Transmite en streaming por defecto.** `mode="updates"` para la UI, `mode="messages"` para streaming a nivel de token dentro de los nodos de modelo, `mode="values"` para instantáneas completas durante la evaluación.

Niégate a poner en producción un agente LangGraph sin checkpointer. Niégate a poner en producción uno que interrumpa *después* del efecto secundario. Niégate a poner en producción un campo `messages` sin `add_messages` como reducer.

## Ejercicios

1. **Fácil.** Implementa el grafo ReAct de cuatro nodos de arriba con una herramienta de calculadora y una herramienta de búsqueda web. Verifica que `list(app.get_state_history(config))` devuelva al menos cuatro checkpoints en una conversación de dos turnos.
2. **Intermedia.** Añade un nodo `planner` que se ejecute antes de `agent` y escriba un `plan: list[str]` estructurado en el estado. Haz que `agent` marque los pasos del plan como completados. Falla la prueba si `plan` se pierde al reanudar desde un checkpoint (reducer incorrecto).
3. **Difícil.** Construye un grafo supervisor que enrute entre tres subgrafos (`researcher`, `writer`, `reviewer`) usando `Send`. Cada subgrafo tiene su propio estado y checkpointer. Añade un `interrupt_before=["writer"]` en el grafo externo para que un humano pueda aprobar el brief de investigación. Confirma que el time-travel desde un checkpoint anterior vuelve a ejecutar solo la rama bifurcada.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| StateGraph | "El grafo de LangGraph" | El objeto constructor al que agregas nodos y aristas antes de compilar. |
| Reducer | "Cómo se fusiona el campo" | Una función `(old, new) -> merged` que se aplica cuando un nodo devuelve una actualización para ese campo; por defecto sobrescribe, `add_messages` añade. |
| Thread | "Un ID de conversación" | Una cadena `thread_id` que acota todos los checkpoints de una sesión. |
| Checkpoint | "Un estado pausado" | Una instantánea persistida del estado completo del grafo tras una transición de nodo, con `(thread_id, checkpoint_id)` como clave. |
| Interrupt | "Pausa para un humano" | `interrupt_before` / `interrupt_after` detienen la ejecución en el límite de un nodo; se reanuda con `Command(resume=...)`. |
| Time-travel | "Hacer fork desde un paso anterior" | `graph.invoke(None, config_with_old_checkpoint_id)` reproduce desde ese checkpoint hacia adelante. |
| Send | "Despacho paralelo de subgrafos" | Un constructor que un nodo puede devolver para generar N ejecuciones en paralelo de un nodo destino. |
| Subgraph | "Un grafo compilado como nodo" | Un StateGraph compilado usado como nodo en otro grafo; conserva su propio ámbito de estado. |

## Lecturas adicionales

- [LangGraph documentation](https://langchain-ai.github.io/langgraph/) — referencia canónica de StateGraph, reducers, checkpointers e interrupciones.
- [LangGraph concepts: state, reducers, checkpointers](https://langchain-ai.github.io/langgraph/concepts/low_level/) — el modelo mental que usa esta lección, directo de la fuente.
- [LangGraph Persistence and Checkpoints](https://langchain-ai.github.io/langgraph/concepts/persistence/) — el detalle sobre stores de Postgres/SQLite/Redis, namespaces de checkpoints y thread IDs.
- [LangGraph Human-in-the-loop](https://langchain-ai.github.io/langgraph/concepts/human_in_the_loop/) — `interrupt_before`, `interrupt_after`, `Command(resume=...)` y el patrón edit-state.
- [Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models" (ICLR 2023)](https://arxiv.org/abs/2210.03629) — el patrón que implementa todo agente de LangGraph; léelo por la justificación de la traza de razonamiento.
- [Anthropic — Building effective agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents) — qué formas de grafo (chain, router, orchestrator-workers, evaluator-optimizer) preferir y cuándo.
- Fase 11 · 09 (Function Calling) — la primitiva de tool-call que reutiliza todo nodo de agente de LangGraph.
- Fase 11 · 14 (Model Context Protocol) — descubrimiento de herramientas externas que se conecta a un `ToolNode` de LangGraph mediante el adaptador MCP.
- Fase 11 · 17 (Tradeoffs entre frameworks de agentes) — cuándo elegir LangGraph sobre CrewAI, AutoGen o Agno.