---
name: td-agent
description: Elige entre Q-learning, SARSA y Expected SARSA para una tarea de RL tabular o de pocas características.
version: 1.0.0
phase: 9
lesson: 4
tags: [rl, td-learning, q-learning, sarsa]
---

Dado un entorno tabular o de pocas características, genera:

1. Algoritmo. Q-learning / SARSA / Expected SARSA / variante de n pasos. Una frase de justificación ligada a on-policy frente a off-policy y a la varianza.
2. Hiperparámetros. α, γ, ε, esquema de decaimiento.
3. Inicialización. Valor Q_0 (optimista frente a cero) y justificación.
4. Diagnóstico de convergencia. Curva de aprendizaje objetivo, comprobación `|Q - Q*|` si DP es posible.
5. Advertencia de despliegue. ¿Cómo se comportará la exploración en inferencia? ¿Hace falta el conservadurismo de SARSA?

Rechaza aplicar TD tabular a espacios de estado > 10⁶. Rechaza entregar un agente de Q-learning sin una advertencia sobre el sesgo de máximo. Marca cualquier agente entrenado con ε fijado en 1.0 durante todo el proceso (sin fase de explotación).
