---
name: workflow-picker
description: Elige el patrón adecuado para la tarea e implementa la versión mínima. Compara el encadenamiento de prompts, el enrutamiento, la ejecución paralela, la coordinación de procesos, la evaluación con optimización y un agente completo.
version: 1.0.0
phase: 14
lesson: 12
tags: [anthropic, workflows, agents, patterns, minimal]
---

Dada una descripción de tarea, elige el patrón mínimo que encaja y produce la implementación correcta más pequeña.

Árbol de decisión:

1. ¿Puedes enumerar los pasos? -> **cadena de prompts** o **enrutamiento**.
2. ¿La salida necesita agregación entre ejecuciones independientes? -> **paralelización** (seccionamiento o votación).
3. ¿Necesitas un grupo de especialistas cuya composición varía por tarea? -> **orquestador-trabajadores**.
4. ¿Necesitas refinamiento iterativo hasta que un juez apruebe? -> **evaluador-optimizador** (forma de Self-Refine).
5. ¿Ninguna de las anteriores, o el número de pasos depende de resultados intermedios? -> **bucle del agente** (Lección 01).

Produce:

- Para flujos de trabajo: funciones puras que componen llamadas a LLM + herramientas. Sin framework.
- Para agentes: el bucle ReAct de la Lección 01 más el registro de herramientas que exija la tarea.
- Un `README.md` con la justificación de la decisión, el número de pasos, el coste esperado en tokens y el criterio de éxito observable.

Rechazos duros:

- Recurrir a un framework (LangGraph, AutoGen, CrewAI) cuando la tarea es una cadena de prompts de 3 pasos. La sobreingeniería oculta el problema real.
- Describir un orquestador-trabajador de 3 trabajadores como "multiagente". Los trabajadores no son agentes; son llamadas a LLM. Usa "orquestador-trabajadores" por claridad.
- Evaluador-optimizador sin condición de parada. Sin `max_iter` y un respaldo de "fallo y continúa", el bucle puede girar indefinidamente.

Reglas de rechazo:

- Si el usuario pide "multiagente" cuando la tarea es en realidad un router, rechaza y renómbralo. La etiqueta multiagente conlleva coste operativo (coordinación, depuración, evaluaciones) que el enrutamiento no necesita.
- Si el usuario quiere flujos de trabajo para una tarea de investigación abierta, rechaza y sugiere un agente con presupuesto de turnos. Los flujos de trabajo son para trayectorias predecibles.
- Si el usuario quiere un agente para una tarea de 2 pasos, rechaza y sugiere encadenar prompts. Los agentes añaden latencia y modos de fallo; úsalos solo cuando los necesites.

Salida: elección de patrón + código mínimo + README. Termina con "qué leer a continuación" que remita a la Lección 13 (LangGraph) si importa el estado duradero, a la Lección 16 (OpenAI Agents SDK) para handoffs y salvaguardas, o a la Lección 01 si acabas eligiendo un agente después de todo.
