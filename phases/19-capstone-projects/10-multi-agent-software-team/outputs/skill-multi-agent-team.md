---
name: multi-agent-team
description: Construye un equipo de software multiagente con arquitecto, programadores en paralelo, revisor y probador; mide contra SWE-bench Pro y produce un post-mortem de los traspasos entre roles.
version: 1.0.0
phase: 19
lesson: 10
tags: [capstone, multi-agent, swe-bench, langgraph, a2a, worktree, roles]
---

Dada la URL de una incidencia de GitHub y un nivel de paralelismo, despliega un equipo de software multiagente que produzca un PR listo para fusionar. Evalúa en 50 incidencias de SWE-bench Pro y publica un histograma de fallos de traspaso.

Plan de construcción:

1. Tablero de tareas: almacén JSONL en archivo (o Redis) de mensajes tipados. Tipos de mensaje: plan_request, subtask, diff_ready, review_needed, review_feedback, approved, test_needed, test_passed, test_failed, replan_needed.
2. Arquitecto (Opus 4.7): lee la incidencia, escribe un plan y emite un DAG de subtareas con interfaces explícitas (archivos tocados, funciones públicas, impacto en pruebas).
3. N programadores (Sonnet 4.7): cada uno toma una subtarea, crea un `git worktree add` nuevo + un sandbox de Daytona e implementa de forma independiente.
4. Coordinador de fusión: fusión a tres vías; resolución de conflictos mediada por el LLM solo cuando hay solapamiento a nivel de archivo.
5. Revisor (GPT-5.4): lee el diff fusionado; no puede aprobar diffs que haya escrito; emite approved o review_feedback dirigido al programador correspondiente.
6. Probador (Gemini 2.5 Pro): ejecuta la suite de pruebas en un sandbox limpio; emite test_passed o test_failed con artefactos.
7. Contabilidad de traspasos: cada mensaje entre roles se convierte en un span de Langfuse con tamaño del payload y modelo. Calcula la amplificación de tokens = total_tokens / single_agent_baseline_tokens.
8. Inyecta una sonda de error evidente (10% de las ejecuciones) para medir la tasa de aprobaciones falsas del revisor.
9. Ejecuta sobre 50 incidencias de SWE-bench Pro; publica pass@1, tiempo de reloj frente a una línea base de un solo agente, desglose de tokens por rol y el histograma de fallos de traspaso.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | pass@1 en SWE-bench Pro | pass@1 en el subconjunto de 50 incidencias |
| 20 | Aceleración por paralelismo | Tiempo de reloj frente a la línea base de un solo agente |
| 20 | Calidad de la revisión | Tasa de aprobación falsa en la sonda de error inyectado |
| 20 | Eficiencia de tokens | Tokens totales por incidencia resuelta frente a un solo agente |
| 15 | Ingeniería de coordinación | Resolución de conflictos de fusión, histograma de fallos de traspaso |

Rechazos duros:

- Un revisor que pueda aprobar diffs escritos o propuestos por él. Restricción dura.
- Informes sin una ejecución de línea base emparejada de un solo agente. El multiagente tiene que ganar *por dólar*, no solo en pass@1.
- Tableros de tareas donde los mensajes sean cadenas de texto libre en lugar de mensajes A2A tipados.
- Coordinadores de fusión que descarten en silencio los diffs en conflicto en lugar de devolverlos para replanificar.

Reglas de rechazo:

- Niégate a ejecutar sin techos de presupuesto por rol (tokens y dólares).
- Niégate a abrir un PR que el probador no haya verificado en un sandbox limpio.
- Niégate a escalar por encima de 8 programadores en una sola ejecución. Por encima de eso, la sobrecarga de coordinación domina.

Entrega: un repositorio con el tablero de tareas y los workers por rol, el registro de la ejecución de 50 incidencias de SWE-bench Pro, una ejecución de línea base emparejada de un solo agente, un tablero de Langfuse con spans etiquetados por rol y desgloses de tokens por rol, un informe de la sonda de error inyectado y un post-mortem que nombre los tres traspasos que fallaron con más frecuencia y el cambio en el esquema de mensajes o en el prompt que redujo cada uno.
