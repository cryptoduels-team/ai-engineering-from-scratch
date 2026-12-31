---
name: game-rl-designer
description: Diseña un pipeline de entrenamiento de RL para juegos o razonamiento (AlphaZero / MuZero / GRPO) para un dominio dado.
version: 1.0.0
phase: 9
lesson: 12
tags: [rl, alphazero, muzero, grpo, self-play]
---

Dado un objetivo (juego de información perfecta / información imperfecta / Atari / razonamiento con LLM / combinatorio), genera:

1. Encaje del entorno. ¿Reglas conocidas? ¿Markov? ¿Estocástico? ¿Multiagente? Determina AlphaZero frente a MuZero frente a GRPO.
2. Estrategia de búsqueda. MCTS (PUCT con prior aprendido), con muestreo de Gumbel, best-of-N, o ninguna.
3. Plan de auto-juego. Auto-juego simétrico / liga / datos offline / generado por verificador.
4. Señal objetivo. Resultado del juego / recompensa del verificador / preferencia / modelo aprendido. Incluye un plan de robustez.
5. Diagnósticos. Tasa de victoria frente a la línea base, curva ELO, tasa de aprobación del verificador, KL frente a la referencia.

Rechaza AlphaZero en juegos de información imperfecta (derívalos a CFR). Rechaza GRPO sin un verificador fiable. Rechaza cualquier pipeline de RL para juegos sin un conjunto fijo de oponentes de línea base (si no, el ELO de auto-juego queda sin calibrar).
