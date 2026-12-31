# Orquestación de grafos con estado — Ejecución duradera y checkpoints

> Un agente es una máquina de estados; los nodos son funciones; las aristas son transiciones; se toma un checkpoint del estado después de cada nodo. Reanuda desde cualquier fallo en el último checkpoint exitoso. LangGraph es la referencia de 2026 para este modelo de orquestación de bajo nivel con estado.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib)
**Prerrequisitos:** Fase 14 · 01 (Agent Loop), Fase 14 · 12 (Workflow Patterns)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Describir el modelo central de LangGraph: máquina de estados con estado tipado, nodos función, aristas condicionales y checkpoints posteriores a cada nodo.
- Nombrar las cuatro capacidades que destaca la documentación: ejecución duradera, transmisión continua, supervisión humana y memoria integrada.
- Explicar las tres topologías de orquestación que LangGraph admite: supervisor, peer-to-peer (swarm) y jerárquica (subgrafos anidados).
- Implementar un grafo de estados con la biblioteca estándar (stdlib), con estado tipado, aristas condicionales y un ciclo de checkpoint/reanudación.

## El problema

Agentes y flujos de trabajo comparten un problema: cuando una ejecución de 40 pasos falla en el paso 38, quieres reanudar desde el paso 38, no empezar de cero. Los modelos de estado de segunda clase dejan a los operadores improvisando reintentos alrededor de una biblioteca que asume ejecuciones que empiezan de cero.

La respuesta de diseño de LangGraph: el estado es un objeto tipado de primera clase, las mutaciones son explícitas y los checkpoints persisten después de cada nodo. Reanudar es una llamada `load_state(session_id)`.

## El concepto

### El grafo

Un grafo se define por:

- **Tipo de estado.** Un dict tipado (o modelo Pydantic) que cada nodo lee y muta.
- **Nodos.** Funciones puras `(state) -> state_update`. Las actualizaciones se fusionan en el estado después del retorno.
- **Aristas.** Transiciones condicionales o directas entre nodos.
- **Entrada y salida.** Los nodos centinela `START` y `END` marcan el límite.

Ejemplo: un agente con los nodos `classify`, `refund`, `bug`, `sales`, `done` — un flujo de trabajo de enrutamiento modelado como grafo.

### Ejecución duradera

Después de que cada nodo retorna, el runtime serializa el estado y lo escribe en un checkpointer (SQLite, Postgres, Redis, personalizado). Ante un fallo en el paso N, el runtime puede `resume(session_id)` y retomar desde el paso N+1 con el estado exacto.

La documentación de LangGraph destaca explícitamente usuarios en producción donde esto importa: Klarna, Uber, J.P. Morgan. La afirmación no va sobre la forma del grafo, sino sobre que la forma del grafo combinada con el checkpointing hace que la recuperación sea barata.

### Streaming

Cada nodo puede emitir salida parcial. El grafo transmite al invocador eventos de delta por nodo, de modo que las UIs se actualizan mientras el grafo se ejecuta.

### Intervención humana

Inspeccionar y modificar el estado entre nodos. Implementaciones: pausar antes de un nodo crítico, mostrar el estado a un humano, aceptar modificaciones, reanudar. El checkpointer lo facilita porque el estado ya está serializado.

### Memoria

A corto plazo (dentro de una ejecución — el historial de conversación en el estado) y a largo plazo (entre ejecuciones — persistente mediante el checkpointer más un almacén de largo plazo separado). LangGraph se integra con sistemas de memoria externos (Mem0, personalizados) vía herramientas.

### Tres topologías

1. **Supervisor.** Un LLM enrutador central despacha a subagentes especialistas. `create_supervisor()` en `langgraph-supervisor` (aunque el equipo de LangChain en 2026 recomienda hacerlo directamente mediante llamadas a herramientas para tener más control del contexto).
2. **Swarm / peer-to-peer.** Los agentes se pasan el control directamente mediante una superficie de herramientas compartida. Sin enrutador central.
3. **Jerárquica.** Supervisores que gestionan sub-supervisores, implementados como subgrafos anidados.

### Dónde falla este patrón

- **Checkpoints demasiado pequeños.** Hacer checkpoint únicamente de los turnos de conversación deja el estado de las herramientas y las escrituras de memoria sin posibilidad de recuperación. El estado completo debe serializarse.
- **Nodos no deterministas.** La reanudación asume que las entradas del nodo producen la misma actualización de estado. Las semillas aleatorias, el reloj del sistema y las APIs externas deben capturarse.
- **Abuso de las aristas condicionales.** Un grafo en el que toda arista es condicional es una máquina de estados sobre la que no se puede razonar. Prefiere cadenas lineales con ramas ocasionales.

```figure
langgraph-state
```

## Constrúyelo

`code/main.py` implementa un grafo con estado con la biblioteca estándar (stdlib):

- `State` — un dict tipado con `messages`, `step`, `route`, `output`, `human_approval`.
- `Node` — un callable que toma el estado y devuelve un dict de actualización.
- `StateGraph` — nodos + aristas + aristas condicionales + ejecución + reanudación.
- `SQLiteCheckpointer` (simulador en memoria) — serializa el estado después de cada nodo; `load(session_id)` restaura.
- Un grafo de demostración: classify -> branch(refund / bug / sales) -> human gate -> send.

Ejecútalo:

```
python3 code/main.py
```

La traza muestra la primera ejecución fallando en la compuerta humana, luego la persistencia, y finalmente la reanudación produciendo la salida final.

## Úsalo

- **LangGraph** — la referencia, lista para producción. Usa `create_react_agent`, `create_supervisor` o construye tu propio grafo.
- **AutoGen v0.4** (Lección 14) — alternativa basada en el modelo de actores para escenarios de alta concurrencia.
- **Claude Agent SDK** (Lección 17) — harness gestionado con almacén de sesiones integrado.
- **Personalizado** — cuando necesitas control exacto sobre la forma del estado o el backend del checkpointer.

## Envíalo a producción

`outputs/skill-state-graph.md` genera un grafo de estados con forma de LangGraph en cualquier runtime de destino, con checkpointing y reanudación ya integrados.

## Ejercicios

1. Añade una arista condicional de `classify` a `end` cuando la confianza de la clasificación esté por debajo de un umbral. Reanuda la ejecución después de que un humano establezca `route` manualmente.
2. Sustituye el simulador tipo SQLite por un checkpointer SQLite real. Mide la sobrecarga de serialización por paso.
3. Implementa aristas paralelas: dos nodos se ejecutan de forma concurrente y se fusionan mediante un reducer personalizado. ¿Qué aporta aquí el estado inmutable?
4. Lee la referencia `langgraph-supervisor`. Porta el código de juguete a `create_supervisor`. Compara las formas de las trazas.
5. Añade streaming: cada nodo emite estado parcial mientras se ejecuta. Imprime los deltas a medida que llegan.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Grafo de estados | "Agente como máquina de estados" | Estado tipado + nodos + aristas + reducers |
| Checkpointer | "Backend de persistencia" | Serializa el estado después de cada nodo; habilita la reanudación |
| Reducer | "Fusionador de estado" | Función que combina el estado actual con la actualización de un nodo |
| Arista condicional | "Rama" | Arista elegida por una función del estado |
| Subgrafo | "Grafo anidado" | Un grafo usado como nodo dentro de otro grafo |
| Ejecución duradera | "Reanudar tras un fallo" | Reiniciar en el último nodo exitoso con el estado exacto |
| Supervisor | "LLM enrutador" | Despachador central para subagentes especialistas |
| Swarm | "Agentes P2P" | Los agentes se pasan el control vía herramientas compartidas; sin enrutador central |

## Lecturas adicionales

- [Visión general de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — la documentación de referencia
- [Referencia de langgraph-supervisor](https://reference.langchain.com/python/langgraph/supervisor/) — API del patrón supervisor
- [AutoGen v0.4, Microsoft Research](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/) — alternativa basada en el modelo de actores
- [Visión general de Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — almacén de sesiones y subagentes