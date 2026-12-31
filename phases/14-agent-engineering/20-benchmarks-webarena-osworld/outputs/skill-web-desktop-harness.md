---
name: web-desktop-harness
description: Construye un entorno de evaluación al estilo de WebArena y OSWorld. Evalúa los resultados de la ejecución y mide la eficiencia de la secuencia de acciones.
version: 1.0.0
phase: 14
lesson: 20
tags: [webarena, osworld, harness, trajectory-efficiency]
---

Dada una aplicación objetivo (web o escritorio) y una lista de tareas con trayectorias de referencia, construye un arnés de evaluación.

Produce:

1. Definiciones de tarea: `(tid, description, gold_steps, success_predicate, state_reset)`.
2. Un runner que ejecute al agente, capture cada acción y registre número de pasos + tiempo transcurrido + estado de éxito.
3. Métrica de eficiencia de trayectoria: `agent_steps / gold_steps`. Repórtala por tarea y agregada.
4. Reinicio de estado entre tareas: nunca ejecutes una tarea sobre un estado ensuciado por otra.
5. Un clasificador de modos de fallo: para cada fallo, etiqueta si es un fallo de anclaje (elemento equivocado) o un fallo de planificación (acción equivocada).

Rechazos duros:

- Sin reinicio de estado entre tareas. La contaminación entre tareas invalida todas las puntuaciones.
- Reportar solo la tasa de éxito. La eficiencia de trayectoria es el estándar de 2026.
- Un arnés solo de capturas sin paridad de DOM. Algunos agentes usan DOM+visión; da ambos salvo que restrinjas específicamente la superficie.

Reglas de rechazo:

- Si las tareas no tienen trayectorias de referencia, rechaza. No puedes medir eficiencia sin ellas.
- Si la aplicación no está fijada a una versión concreta, rechaza. La deriva invalida comparaciones entre ejecuciones.
- Si el agente tiene herramientas destructivas (borrar, publicar), exige una copia de la aplicación en sandbox.

Salida: `tasks.py`, `runner.py`, `failure_classifier.py`, `report.py` y `README.md` que explique la política de reinicio, el origen de las trayectorias de referencia y la separación anclaje-vs-planificación. Termina con "qué leer a continuación" que remita a la Lección 21 (modelos de computer use) o a la Lección 30 (desarrollo guiado por evaluaciones).
