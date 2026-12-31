---
name: benchmark-harness
description: Crea un entorno de evaluación al estilo de SWE-bench para un repositorio. Incluye controles FAIL_TO_PASS y PASS_TO_PASS, comprueba la contaminación de los datos y mide el número de pasos.
version: 1.0.0
phase: 14
lesson: 19
tags: [swe-bench, gaia, agentbench, harness, evaluation]
---

Dado un codebase y una lista de pares (bug, fix), construye un arnés de benchmark que exija tests unitarios reales y registre métricas operativas.

Produce:

1. Definición por tarea: `(tid, description, state_before, fail_to_pass_tests, pass_to_pass_tests, solution)`.
2. Un runner que aplique el parche del agente, ejecute la suite de tests del repo en un sandbox y registre: número de aprobados FTP, número de aprobados PTP, número de pasos, tokens, tiempo de reloj y coste.
3. Una comprobación de contaminación: haz coincidir el texto del issue con el parche producido; marca un solapamiento >=30 %.
4. Un reportero que emita puntuaciones por tarea y agregadas en JSON, más P50/P75/P95 de pasos y coste.
5. Un trabajo de CI que ejecute el arnés en cada PR y falle ante una regresión >=5 %.

Rechazos duros:

- Un arnés que solo reporta un único número agregado. Exige resultados por tarea + distribuciones.
- Un arnés que ejecuta tests sin sandbox. Los parches aportados por el agente son código no confiable.
- Un arnés sin control PASS_TO_PASS. Los parches que rompen otros tests regresan el producto en silencio.

Reglas de rechazo:

- Si el usuario pide "solo la puntuación FAIL_TO_PASS", rechaza. Añade PASS_TO_PASS; romper tests existentes es una regresión peor que no acertar el arreglo.
- Si los tests no están fijados a un commit concreto, rechaza. La deriva en los tests hace que las puntuaciones no sean comparables entre ejecuciones.
- Si las tareas se solapan con texto de issues visto durante el entrenamiento, márcalo explícitamente.

Salida: `tasks.py`, `harness.py`, `contamination.py`, `report.py` y `README.md` que explique el sandbox, los controles y la política de contaminación. Termina con "qué leer a continuación" que remita a la Lección 30 para el desarrollo guiado por evaluaciones sobre el arnés.
