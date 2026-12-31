---
name: state-graph
description: Construye una máquina de estados con forma de LangGraph con estado tipado, aristas condicionales, checkpoint por nodo y reanudación duradera.
version: 1.0.0
phase: 14
lesson: 13
tags: [langgraph, state-machine, durable, checkpointing, human-in-the-loop]
---

Dado un runtime objetivo, una forma de estado, un conjunto de funciones de nodo y un backend de checkpointer, produce un grafo de agente con estado.

Produce:

1. Un `State` tipado (dict o Pydantic). Documenta cada campo. Los nodos leen el estado y devuelven actualizaciones.
2. Un `StateGraph` con `add_node`, `add_edge`, `add_conditional_edges`, `set_entry` y los centinelas `START`/`END`.
3. Una interfaz `Checkpointer` con `save(session_id, node, state)` y `load_latest(session_id)`. Por defecto SQLite; permite Postgres/Redis/personalizado.
4. Un `Runner` que avanza por el grafo, serializa el estado tras cada nodo, captura `PausedAtNode` para human-in-the-loop y soporta `resume_from` con `state_override` opcional.
5. Tres ayudantes de topología: supervisor (router central), swarm (handoffs con herramientas compartidas) y jerárquico (subgrafos).

Rechazos duros:

- Nodos no deterministas sin captura explícita de semilla aleatoria o reloj de pared. La reanudación asume que la salida del nodo es reproducible dado el estado de entrada.
- Un checkpointer que solo guarda el estado "resumen". Serializa el estado completo o la reanudación se rompe.
- Grafos donde todas las aristas son condicionales. Prefiere cadenas lineales con ramas ocasionales.

Reglas de rechazo:

- Si el usuario pide un grafo de estado sin persistencia, rechaza. El objetivo es la reanudación duradera; si no necesitas reanudar, usa los patrones de flujo de trabajo de la Lección 12.
- Si el usuario pide "hacer checkpoint solo en caso de éxito", rechaza. Los fallos también necesitan estado: ahí empieza la depuración.
- Si el grafo tiene más de ~30 nodos, rechaza el diseño plano y exige subgrafos anidados. Los grafos planos de 30 nodos no son revisables.

Salida: `state.py`, `graph.py`, `checkpointer.py`, `runner.py` y `README.md` que explique el esquema de estado, la elección de checkpointer y la semántica de reanudación. Termina con "qué leer a continuación" que remita a la Lección 14 para la alternativa de modelo de actores, a la Lección 16 para la capa de handoffs/salvaguardas, o a la Lección 23 para spans de OTel en los pasos del grafo.
