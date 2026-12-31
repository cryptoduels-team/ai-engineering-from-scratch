---
name: mc-evaluator
description: Evalúa una política mediante rollouts de Monte Carlo y produce un informe de convergencia con comparación frente a DP si está disponible.
version: 1.0.0
phase: 9
lesson: 3
tags: [rl, monte-carlo, evaluation]
---

Dado un entorno (episódico, con API reset+step) y una política, genera:

1. Método. MC de primera visita frente a MC de cada visita. Motivo.
2. Presupuesto de episodios. Número objetivo, diagnóstico de varianza, error estándar esperado.
3. Plan de exploración. Esquema de ε (si hace falta) o inicios exploratorios.
4. Comparación con el patrón de oro. V* óptimo por DP si es tabular; si no, una cota a partir de una línea base de Q-learning / PPO.
5. Comprobación de terminación. Tope de pasos máximos, tiempos de espera, manejo de trayectorias que no terminan.

Rechaza ejecutar MC en tareas no episódicas sin un tope de horizonte finito. Rechaza informar estimaciones de V^π con menos de 100 episodios por estado en tareas tabulares. Marca cualquier política con acciones de varianza cero como riesgo de exploración.
