---
name: groupchat-selector
description: Configura un selector GroupChat al estilo AutoGen/AG2 para una tarea, nombrando la variante del selector, la terminación y las reglas contra el hablante acaparador.
version: 1.0.0
phase: 16
lesson: 10
tags: [multi-agent, groupchat, autogen, ag2, speaker-selection]
---

Dadas una tarea y una lista de agentes, produce una configuración de GroupChat: elección de selector, entradas del selector, reglas de terminación y salvaguardas.

Produce:

1. **Variante de selector.** Round-robin (barato, justo, ciego al contexto), seleccionado por LLM (consciente del contexto, caro) o personalizado (LLM + respaldo basado en reglas).
2. **Entradas del selector.** Si lo selecciona un LLM: los N mensajes recientes, las especialidades de los agentes y los contadores de turnos. Si es personalizado: reglas explícitas.
3. **Reglas de terminación.** Rondas máximas, el token `TERMINATE`, un verificador de objetivo cumplido o una combinación.
4. **Mitigación del hablante acaparador.** Límite de turnos por agente, puntuación de equilibrio de hablantes en la entrada del selector y rotación forzada tras K turnos consecutivos.
5. **Mitigación de la saturación de contexto.** Plan de proyección (vistas acotadas por rol), `checkpoint` de resumen y tope de contexto por agente.
6. **Observabilidad.** Registra la entrada del selector, la elección del selector y la latencia de cada agente por turno.

Rechazos duros:

- Cualquier configuración seleccionada por LLM sin registro de la entrada y la salida del selector. Depurarla se vuelve imposible.
- Configuraciones sin un tope de `max_rounds`.
- Chats simétricos (sin especialización) en tareas de razonamiento: usa debate (lección 07) en su lugar.

Reglas de rechazo:

- Si la tarea tiene una estructura DAG conocida, rechaza GroupChat y recomienda un grafo estático de LangGraph por determinismo.
- Si la tarea exige pistas de auditoría estrictas, rechaza GroupChat y recomienda LangGraph con `checkpointer`.
- Si los agentes son más de 5-6, rechaza el GroupChat plano y recomienda grupos anidados o un patrón jerárquico.

Salida: un informe de configuración de GroupChat de una página. Cierra con la estimación de coste: la selección por LLM añade una llamada al selector por turno.
