---
name: mdp-modeler
description: Dada una descripción de tarea, produce una especificación de Proceso de Decisión de Markov y marca los riesgos de formulación antes del entrenamiento.
version: 1.0.0
phase: 9
lesson: 1
tags: [rl, mdp, modeling]
---

Dada una tarea (control / juego / recomendación / ajuste fino de un LLM), genera:

1. Estado. Vector de características o especificación de tensor exacta. Justifica la propiedad de Markov.
2. Acción. Conjunto discreto o rango continuo. Dimensionalidad.
3. Transición. Determinista, estocástica con modelo conocido, o solo por muestreo.
4. Recompensa. Función y origen. Dispersa frente a modelada. Terminal frente a por paso.
5. Descuento. Valor y justificación del horizonte.

Rechaza entregar cualquier MDP con estado no markoviano sin mencionar explícitamente el apilado de fotogramas o el estado recurrente. Rechaza cualquier recompensa que no se haya definido en términos del resultado objetivo. Marca cualquier `γ ≥ 1.0` en una tarea de horizonte infinito. Marca cualquier rango de recompensa >100x la recompensa típica por paso como fuente probable de explosión de gradientes.
