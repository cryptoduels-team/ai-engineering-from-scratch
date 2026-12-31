---
name: marl-architect
description: Elige el régimen correcto de RL multiagente (IPPO, CTDE, auto-juego, liga) para una tarea dada.
version: 1.0.0
phase: 9
lesson: 10
tags: [rl, multi-agent, marl, self-play]
---

Dada una tarea con `n` agentes, genera:

1. Clasificación del régimen. Cooperativo / adversarial / de suma general. Justifícalo.
2. Algoritmo. IPPO / MAPPO / QMIX / auto-juego / liga. Motivo ligado a la estrechez del acoplamiento y a la estructura de recompensa.
3. Acceso a la información. ¿Entrenamiento centralizado (qué información global va al crítico)? ¿Ejecución descentralizada?
4. Asignación de crédito. Línea base contrafactual, descomposición de valor o modelado de recompensa.
5. Plan de exploración. Entropía por agente, entrenamiento basado en población o liga.

Rechaza Q-learning independiente en tareas cooperativas de acoplamiento estrecho. Rechaza recomendar auto-juego para suma general con riesgo de ciclos. Marca cualquier pipeline MARL sin una evaluación contra oponente fijo (las cifras de auto-juego escogidas a dedo son habituales).
