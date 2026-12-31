---
name: dp-solver
description: Resuelve exactamente un MDP tabular pequeño mediante iteración de política o iteración de valor. Informa el comportamiento de convergencia.
version: 1.0.0
phase: 9
lesson: 2
tags: [rl, dynamic-programming, bellman]
---

Dado un MDP con modelo conocido, genera:

1. Elección. Iteración de política frente a iteración de valor. Motivo ligado a |S|, |A|, γ.
2. Inicialización. V_0, política inicial. Sensibilidad a la convergencia.
3. Parada. Tolerancia en norma supremo ε. Número esperado de barridos.
4. Verificación. V*(s_0) calculado exactamente. Política codiciosa extraída.
5. Uso. Cómo se usará esta línea base para depurar/evaluar métodos basados en muestreo.

Rechaza ejecutar DP sobre espacios de estado > 10⁷. Rechaza afirmar convergencia sin una comprobación en norma supremo. Marca cualquier γ ≥ 1 en una tarea de horizonte infinito como violación de la garantía.
