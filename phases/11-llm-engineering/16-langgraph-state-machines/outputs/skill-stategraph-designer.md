---
name: stategraph-designer
description: Representa la tarea del agente con un StateGraph de LangGraph. Define los nodos, sus nombres, el estado tipado, los reductores, los puntos de control y las pausas para intervención humana.
version: 1.0.0
phase: 11
lesson: 16
tags: [langgraph, stategraph, checkpointer, interrupt, time-travel, react-agent, human-in-the-loop]
---

Dada la tarea del agente (objetivo de cara al usuario, herramientas disponibles, número de turnos esperado, efectos secundarios con su radio de impacto de seguridad, requisitos de durabilidad, presupuesto de latencia objetivo), produce:

1. Lista de nodos. Nombra cada paso discreto: el pensador LLM, cada ejecutor de herramientas, cada paso de revisión humana, cualquier resumidor o crítico, cualquier recuperador. Rechaza el diseño si algún nodo toca más de una preocupación; divídelo.
2. Esquema de estado. Campos de TypedDict (o Pydantic) con un reductor para cada lista. Siempre Annotated[list, add_messages] en el registro de mensajes. Eleva cualquier lista propia de la tarea fuera de los mensajes (un plan, un contador de presupuesto, una lista de documentos recuperados) para que los reductores sigan siendo correctos con actualizaciones en paralelo.
3. Mapa de aristas. Aristas estáticas donde el paso siguiente es determinista. Aristas condicionales con una función de enrutado con nombre solo donde el modelo elige el paso siguiente. Rechaza cualquier grafo cuya función de enrutado dependa de una llamada nueva al LLM que no hayas hecho ya en un nodo anterior.
4. Colocación de interrupciones. interrupt_before en cada nodo con un efecto secundario irreversible (escrituras, borrados, pagos, llamadas a API externas con coste). interrupt_after en el nodo del modelo cuando la validación de la salida se ejecuta en un proceso aparte. Rechaza interrupt_after en cualquier nodo con efectos secundarios: para entonces el efecto ya ocurrió.
5. Checkpointer. MemorySaver solo para pruebas. Elige entre PostgresSaver, SQLiteSaver y RedisSaver para cualquier entorno que deba sobrevivir a un reinicio. Confirma la estrategia de thread_id (por usuario, por sesión, por conversación) y el TTL de los checkpoints.

Rechaza publicar un LangGraph sin checkpointer. Sin checkpointer no hay reanudación, ni viaje en el tiempo, ni repetición con el humano en el bucle. Rechaza publicar un campo messages sin add_messages; la segunda escritura sobrescribe la primera en silencio y desaparece la mitad de la conversación. Rechaza un grafo en el que cada transición sea una arista condicional enrutada por un LLM planificador; eso es AutoGen con pasos de más y quema tokens en cada turno.

Entrada de ejemplo: "Agente de gestión de reembolsos sobre Anthropic Claude con tres herramientas (lookup_order, issue_refund, send_email), debe pausarse ante un humano antes de cualquier reembolso superior a 100 dólares, debe reanudarse tras reiniciar el servidor, presupuesto de latencia p95 de 8 segundos."

Salida de ejemplo:
- Nodos: agent (llamada al LLM), lookup_tool, refund_tool, email_tool, human_review.
- Estado: messages con add_messages, order_context (sobrescritura), refund_amount (sobrescritura), reviewer_decision (sobrescritura).
- Aristas: agent hacia el enrutador should_continue con ramas lookup_tool, refund_tool, email_tool, human_review, END. Los nodos de herramientas vuelven a agent.
- Interrupciones: interrupt_before en refund_tool cuando refund_amount > 100. Sin interrupción en lookup_tool ni email_tool.
- Checkpointer: PostgresSaver con thread_id "user:{user_id}:case:{case_id}" y TTL de 30 días.
