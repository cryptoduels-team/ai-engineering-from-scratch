---
name: swarm-fit
description: Decide si una tarea encaja con una arquitectura de enjambre (descentralizada) o con un supervisor (centralizado).
version: 1.0.0
phase: 16
lesson: 09
tags: [multi-agent, swarm, decentralized, langgraph, matrix]
---

Dada una tarea y sus requisitos de rendimiento y determinismo, recomienda enjambre o supervisor y enumera las elecciones concretas de cola y salvaguardas.

Produce:

1. **Comprobación de independencia.** ¿Las subtareas son independientes o dependen unas de otras? El enjambre solo encaja cuando la independencia es alta.
2. **Distribución de duraciones.** Uniforme o variable. El enjambre gana sobre todo con cargas de duración variable.
3. **Requisito de orden.** Estricto, relajado o ninguno. El enjambre no conserva el orden; el supervisor sí.
4. **Necesidad de depurabilidad.** Alta (finanzas, medicina) → supervisor. Media → enjambre con identificadores de traza por tarea.
5. **Elección de cola.** En memoria (`queue.Queue`) para demostraciones; Kafka, Redis Streams, NATS o una base de datos duradera para producción.
6. **Requisitos de diseño del trabajador.** Debe ser idempotente, emitir una traza por tarea y soportar contrapresión.
7. **Plan contra la inanición.** Envejecimiento de prioridades, especialización de trabajadores, cola acotada.
8. **Plan de observabilidad.** Identificadores por tarea, eventos de inicio y fin, esquema del pool de resultados.

Rechazos duros:

- Recomendar enjambre para tareas con requisitos estrictos de orden.
- Enjambre sin trabajadores idempotentes.
- Enjambre sin cola duradera en producción.

Reglas de rechazo:

- Si la tarea tiene menos de 10 unidades independientes por segundo, rechaza el enjambre y recomienda supervisor. La sobrecarga del enjambre no se justifica con poco rendimiento.
- Si la observabilidad exige una traza única y coherente (auditoría, cumplimiento), rechaza el enjambre y recomienda un grafo determinista de LangGraph.

Salida: un informe de arquitectura de una página. Ábrelo con el veredicto de encaje y ciérralo con la recomendación concreta de broker de mensajes para el rendimiento objetivo.
