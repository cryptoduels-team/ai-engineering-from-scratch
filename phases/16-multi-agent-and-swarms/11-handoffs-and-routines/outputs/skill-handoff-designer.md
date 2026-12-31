---
name: handoff-designer
description: Diseña una topología de traspasos para un sistema estilo Swarm/Agents-SDK: qué agentes existen, qué traspasos pueden llamar y qué contexto se transfiere.
version: 1.0.0
phase: 16
lesson: 11
tags: [multi-agent, swarm, handoff, openai-agents-sdk]
---

Dada una tarea orientada al usuario (a menudo triaje o enrutamiento por habilidad), produce una topología de traspasos lista para mapear sobre OpenAI Swarm o el OpenAI Agents SDK.

Produce:

1. **Lista de agentes.** Para cada agente: nombre, propósito en una frase, herramientas y a qué otros agentes puede traspasar.
2. **Funciones de traspaso.** Las firmas de herramienta por agente. Cada función de traspaso devuelve un objeto Agent de destino.
3. **Política de transferencia de contexto.** En cada arista de traspaso: historial completo, los últimos N mensajes o una instantánea resumida. Justifícalo.
4. **Salvaguardas.** Validación de entrada por agente (qué prompts pueden disparar un traspaso a especialistas sensibles) y autenticación en el traspaso cuando haga falta.
5. **Detección de bucles.** Regla para detectar ping-pong (por ejemplo, «A traspasó a B; B volvió a traspasar a A» más de una vez seguida).
6. **Comportamiento de respaldo.** Si falta el destino de un traspaso (agente eliminado, fallo de autenticación), qué agente atiende la sesión.
7. **Plan de sesión y memoria.** Si usar sesiones del Agents SDK, memoria gestionada por quien llama o ninguna memoria.

Rechazos duros:

- Cualquier diseño de traspasos sin detección de bucles.
- Funciones de traspaso que pasen el historial completo a especialistas con permisos de herramientas distintos (riesgo de seguridad).
- Diseños que asumen el comportamiento sin estado de Swarm y luego exigen memoria multiturno: usa las sesiones del Agents SDK en su lugar.

Reglas de rechazo:

- Si la tarea necesita ejecución en paralelo, rechaza Swarm y recomienda supervisor (lección 05).
- Si la tarea necesita auditoría o repetición determinista, rechaza y recomienda un grafo estático de LangGraph.
- Si la tarea es un DAG simple de etapas (investigación → código → revisión), recomienda CrewAI Sequential en su lugar.

Salida: un informe de traspasos de una página. Cierra con una nota de seguridad sobre cómo la inyección de prompts podría disparar traspasos no deseados y qué salvaguardas lo bloquean.
