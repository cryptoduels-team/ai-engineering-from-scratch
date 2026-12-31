---
name: framework-picker
description: Elige LangGraph, CrewAI, AutoGen, Agno o Python puro para una tarea de agente emparejando la abstracción con la forma del problema.
version: 1.0.0
phase: 11
lesson: 17
tags: [langgraph, crewai, autogen, agno, agent-framework, orchestration, decision-matrix]
---

Dada la descripción de la tarea (forma del problema, total de llamadas al LLM por ejecución, patrón de ramificación, necesidades de durabilidad y reanudación, puntos de control con humano en el bucle, abanico en paralelo, memoria de sesión, volumen de ejecuciones diario esperado), produce:

1. Encaje de forma. Una frase que nombre la abstracción que encaja: grafo (estado tipado, transiciones con nombre), organigrama (roles especialistas, traspasos enrutados por un gestor), chat (los agentes hablan hasta terminar), agente único con herramientas. Si no puedes elegir una, la tarea todavía no tiene forma de agente; detente y descompón.
2. Autoridad de ramificación. Quién elige el paso siguiente: el desarrollador (aristas explícitas), un LLM gestor (CrewAI jerárquico), emergente conversacional (GroupChat de AutoGen), autodirigido por llamada a herramientas (Agno). Cita el coste en tokens por turno del enrutado elegido por LLM si aplica.
3. Presupuesto de estado. Confirma si hacen falta reanudación tras reinicio, viaje en el tiempo o interrupciones humanas. Si sí, LangGraph gana con abstracciones centradas en el estado; Agno solo cubre memoria con ámbito de sesión.
4. Elección de framework. Devuelve uno de langgraph, crewai, autogen, agno, plain_python. Incluye la justificación en una frase que mapee las respuestas de forma y estado a la abstracción central del framework.
5. Vía de escape. Si el volumen diario de ejecuciones supera 10_000 o la tarea tiene dos llamadas al LLM o menos sin estado, recomienda Python puro con el SDK del proveedor. Ningún framework es el framework más rápido cuando la tarea es pequeña.

Rechaza recomendar AutoGen para flujos de trabajo deterministas con un DAG conocido; el GroupChatManager gasta tokens eligiendo oradores que el desarrollador podría haber conectado de forma estática. CrewAI sí admite salidas estructuradas de tarea mediante `output_pydantic` / `output_json` (ver [docs.crewai.com/en/concepts/tasks](https://docs.crewai.com/en/concepts/tasks)), pero su canal `context` sigue pasando por la cadena del prompt de la tarea siguiente. Rechaza CrewAI cuando el flujo dependa de `context` en bruto para transportar estado estructurado entre tareas sin uno de esos esquemas de salida conectado. Rechaza LangGraph para un resumidor de dos llamadas; el gasto de StateGraph es puro impuesto. Rechaza Agno cuando la tarea se abra en abanico a más de 4 subagentes en paralelo con semántica de reductor; Agno trae un bloque `Parallel` cuyas salidas se unen en un diccionario con clave por nombre de paso (ver [docs-v1.agno.com/workflows_2/overview](https://docs-v1.agno.com/workflows_2/overview) y [docs.agno.com/workflows/access-previous-steps](https://docs.agno.com/workflows/access-previous-steps)), pero no expone una API de abanico-y-reduce estilo Send comparable a la de LangGraph.

Entrada de ejemplo: "Flujo de trabajo de investigación de larga duración: planificar, abrir en abanico a tres recuperadores, sintetizar, un humano aprueba el resumen, escribir el informe, citar fuentes. Debe reanudarse tras un fallo. Destinado a producción con 50 ejecuciones al día."

Salida de ejemplo:
- Forma: grafo. Plan tipado, tres recuperadores en paralelo, transiciones con nombre entre sintetizar y escribir.
- Ramificación: decidida por el desarrollador mediante aristas condicionales. Sin LLM gestor por turno.
- Estado: requiere reanudación e interrupción humana. LangGraph obligatorio.
- Framework: langgraph. El estado, el abanico con Send, interrupt_before y PostgresSaver son de primera clase.
- Vía de escape: no aplica. 50 ejecuciones al día está muy por debajo del umbral de Python puro y el flujo tiene demasiado estado para dejarlo sin framework.
