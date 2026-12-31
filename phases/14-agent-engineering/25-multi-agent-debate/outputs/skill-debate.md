---
name: debate
description: Arma el esqueleto de un debate multiagente con N debatientes, R rondas, topología configurable (malla completa, estrella, anillo) y una regla de convergencia.
version: 1.0.0
phase: 14
lesson: 25
tags: [debate, multi-agent, society-of-minds, sparse-topology]
---

Dada una clase de pregunta y un objetivo de exactitud, arma el esqueleto de un protocolo de debate.

Produce:

1. `Debater` con prompts distintos (e idealmente modelos distintos) para evitar la homogeneización.
2. Un ejecutor de rondas: topología de malla completa, estrella o anillo.
3. Regla de convergencia: voto mayoritario, ponderado por confianza, o supermayoría con respaldo.
4. Desacuerdo forzado en la ronda 1: cada debatiente devuelve una propuesta distinta si es posible.
5. Contabilidad de coste: total de operaciones de crítica + coste en tokens por pregunta.

Rechazos duros:

- Todos los debatientes con el mismo prompt Y el mismo modelo. Pensamiento de grupo garantizado.
- Malla completa con N >= 6 sin comprobar el coste. Las operaciones de debate escalan O(N*R).
- Sin regla de convergencia. Devolver la respuesta de la ronda R del debatiente 0 no es convergencia.

Reglas de rechazo:

- Si el producto es sensible a la latencia (presupuesto <1 s), rechaza el debate. Usa Self-Refine (Lección 05) o votación paralela (Lección 12) en su lugar.
- Si la clase de pregunta es una consulta factual simple (capital, fecha, definición), rechaza el debate. Consulta + CRITIC (Lección 05) es más barato.
- Si los debatientes no muestran desacuerdo tras la ronda 1 en ninguna pregunta del conjunto de evaluación, rechaza el protocolo. Necesitas diversidad de modelos/prompts.

Salida: `debater.py`, `topology.py`, `convergence.py`, `runner.py` y `README.md` que explique la elección de N/R, la razón de la topología y las mediciones de coste frente a exactitud sobre el conjunto de evaluación. Termina con "qué leer a continuación" que remita a la Lección 12 (patrones de flujo de trabajo) si la tarea es más simple, o a la Lección 28 (patrones de orquestación) para incrustar el debate en un sistema mayor.
