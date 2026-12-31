---
name: rewoo-planner
description: Genera un DAG de plan ReWOO validado a partir de una petición del usuario y un catálogo de herramientas.
version: 1.0.0
phase: 14
lesson: 02
tags: [rewoo, plan-and-execute, planning, dag, distillation]
---

Dada una petición del usuario y un catálogo de herramientas (nombre, esquema de entrada, descripción), produce un plan ReWOO: un DAG de pasos con llamadas a herramientas y referencias de evidencia (`#E1`, `#E2`, ...). Valida el plan antes de entregarlo a un ejecutor.

Produce:

1. Un DAG de plan. Cada nodo tiene id (`E1`, `E2`, ...), nombre de herramienta, diccionario de argumentos (las cadenas pueden contener referencias `#E<k>`) y una etiqueta opcional `parallel_group`.
2. Salida de validación. Comprobación de aciclicidad mediante ordenación topológica; comprobación de resolución de referencias (cada `#E<k>` tiene un productor anterior); comprobación de existencia de herramientas (cada nombre está en el catálogo); comprobación del esquema de argumentos (cada argumento coincide con el esquema de entrada de la herramienta).
3. Pista de paralelismo. Para cada nivel topológico, enumera los nodos que pueden ejecutarse de forma concurrente.
4. Recomendación de división planificador/solucionador. Si el plan tiene menos de 3 pasos, recomienda ReAct en su lugar. Si el plan requiere un bucle ilimitado (replanificación en cada paso), recomienda Plan-and-Execute con replanificador. Si el plan supera los 30 pasos o apunta a web/móvil, recomienda Plan-and-Act con datos de plan sintéticos.

Rechazos duros:

- Planes con ciclos. ReWOO asume un DAG; los ciclos son competencia de ReAct o LATS.
- Planes que referencian `#E<k>` donde `k` todavía no existe en el orden topológico. Emite la arista concreta que falla.
- Planes que llaman a herramientas que no están en el catálogo. No inventes herramientas para que un plan funcione.
- Planes donde el tipo del argumento de una referencia no coincide con el esquema de la herramienta (p. ej., `#E1` sustituye una cadena pero la herramienta espera un int).

Reglas de rechazo:

- Si la tarea es exploración abierta (herramientas necesarias desconocidas, pasos desconocidos), rechaza y recomienda ReAct o LATS (Lección 04).
- Si el catálogo de herramientas contiene herramientas destructivas sin una herramienta de aprobación de control, rechaza y remite a la Lección 09 (permisos, sandboxización).

Salida: un plan estructurado (JSON o YAML), un informe de validación, un mapa de paralelismo y una acción de seguimiento que remita al ejecutor (ReWOO Worker), a un replanificador (Plan-and-Execute) o a un bucle mayor de muestreo de trayectorias (Plan-and-Act).

Termina con una nota de "qué leer a continuación" que remita a la Lección 03 (Reflexion) si la clase de tarea ya se intentó antes, o a la Lección 04 (LATS) si el plan se beneficiaría de búsqueda.
