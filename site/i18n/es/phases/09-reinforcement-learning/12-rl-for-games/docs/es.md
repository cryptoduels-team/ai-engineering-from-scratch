# RL para juegos — AlphaZero, MuZero y la era del razonamiento con LLMs

> 1992: TD-Gammon derrotó a los campeones humanos de backgammon con TD puro. 2016: AlphaGo venció a Lee Sedol. 2017: AlphaZero dominó el ajedrez, el shogi y el Go desde cero. 2025: DeepSeek-R1 demostró que la misma receta, con GRPO reemplazando a PPO, funciona en razonamiento. Los juegos son el benchmark que impulsa cada avance de esta fase.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 9 · 05 (DQN), Fase 9 · 08 (PPO), Fase 9 · 09 (RLHF), Fase 9 · 10 (MARL)
**Tiempo:** ~120 minutos

## El problema

Los juegos tienen todo lo que RL quiere. Recompensa limpia (ganar/perder). Episodios infinitos (el self-play se reinicia). Simulación perfecta (el juego *es* el simulador). Espacios de acciones discretos o continuos pequeños. Estructura multiagente que fuerza robustez adversarial.

Y es en juegos donde se probó cada gran avance de RL. TD-Gammon (backgammon, 1992). Atari-DQN (2013). AlphaGo (2016). AlphaZero (2017). OpenAI Five (Dota 2, 2019). AlphaStar (StarCraft II, 2019). MuZero (modelo aprendido, 2019). AlphaTensor (multiplicación de matrices, 2022). AlphaDev (algoritmos de ordenamiento, 2023). DeepSeek-R1 (razonamiento matemático, 2025) — la demostración más reciente de que las técnicas de RL de juegos funcionan sobre texto.

Este proyecto final recorre las tres arquitecturas emblemáticas — AlphaZero, MuZero y GRPO — a través de una única lente unificadora: **self-play + búsqueda + mejora de política**. Cada una generaliza a la anterior; GRPO en particular es la receta de AlphaZero aplicada al razonamiento de LLMs, con los tokens como acciones y la verificación matemática como señal de victoria.

## El concepto

![AlphaZero, MuZero y GRPO: el mismo bucle en entornos distintos](../assets/rl-games.svg)

**El bucle unificador.**

```
while True:
    trajectory = self_play(current_policy, search)     # play game against self
    policy_target = search.improved_policy(trajectory) # search improves raw policy
    policy_net.update(policy_target, value_target)     # aprendizaje supervisado con los resultados de la búsqueda
```

**AlphaZero (2017).** Silver et al. Dado un juego (ajedrez, shogi, Go) con reglas conocidas:

- Red política-valor: una torre $f_\theta(s) \to (p, v)$. $p$ es un prior sobre los movimientos legales. $v$ es el resultado esperado de la partida.
- Monte Carlo Tree Search (MCTS): en cada jugada, expandir un árbol de continuaciones posibles. Usar $(p, v)$ como prior + bootstrap. Seleccionar nodos con UCB (PUCT): $a^{\ast} = \arg\max_a Q(s, a) + c \cdot p(a \mid s) \cdot \sqrt{N(s)} / (1 + N(s, a))$.
- Self-play: jugar partidas de agente contra agente. En la jugada $t$, la distribución de visitas de MCTS $\pi_t$ se convierte en el objetivo de entrenamiento de la política.
- Pérdida: $L = (v - z)^2 - \pi \cdot \log p + c \cdot \lVert \theta \rVert^2$. $z$ es el resultado de la partida (+1 / 0 / -1).

Cero conocimiento humano. Cero heurísticas hechas a mano. Una única receta que dominó el ajedrez, el shogi y el Go tras unas pocas decenas de millones de partidas de self-play en cada uno.

**MuZero (2019).** Schrittwieser et al. Elimina el requisito de que las reglas sean conocidas.

- En lugar de un entorno fijo, aprende un *modelo de dinámicas latente* $(h, g, f)$:
  - $h(s)$: codifica la observación en un estado latente.
  - $g(s_{\text{latent}}, a)$: predice el siguiente estado latente + recompensa.
  - $f(s_{\text{latent}})$: predice el prior de política + valor.
- MCTS corre en el *espacio latente aprendido*. Misma búsqueda, mismo bucle de entrenamiento.
- Funciona en Go, ajedrez, shogi *y* Atari — un algoritmo, sin conocimiento de las reglas.

**Stochastic MuZero (2022).** Añade dinámicas estocásticas y nodos de azar; se extiende a juegos tipo backgammon.

**Muesli, Gumbel MuZero (2022-2024).** Mejoras en eficiencia de muestras y búsqueda determinista.

**GRPO (2024-2025).** Receta de DeepSeek-R1. El mismo bucle con la forma de AlphaZero, aplicado al razonamiento de modelos de lenguaje:

- "Juego": responder un problema de matemáticas / programación / razonamiento. "Ganar" = el verificador (el caso de prueba pasa, la respuesta numérica coincide) devuelve 1.
- Política: el LLM. Acciones: tokens. Estado: prompt + respuesta hasta el momento.
- Sin critic (al estilo PPO $V_\phi$). En su lugar, para cada prompt, muestrear $G$ completaciones de la política. Calcular la recompensa de cada una. Usar la **ventaja relativa al grupo** $A_i = (r_i - \text{mean}_r) / \text{std}_r$ como señal para la actualización al estilo REINFORCE.
- Penalización KL respecto a la política de referencia para evitar la deriva (como en RLHF).
- Pérdida completa:

  $L_{\text{GRPO}}(\theta) = -\mathbb E_{q, \lbrace o_i \rbrace} \left[ \frac{1}{G} \sum_i A_i \cdot \log \pi_\theta(o_i \mid q) \right] + \beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{ref}})$

Sin modelo de recompensa aprendido, sin critic, sin MCTS. Un verificador basado en reglas provee la recompensa, la línea base relativa al grupo reemplaza al critic, y el paso de búsqueda se elimina. Iguala o supera la calidad de PPO-RLHF en benchmarks de razonamiento a una fracción del cómputo.

**La receta R1 completa.** DeepSeek-R1 (DeepSeek 2025) son dos modelos en el mismo artículo:

- **R1-Zero.** Parte del modelo base DeepSeek-V3. Sin SFT. Aplica GRPO directamente con dos componentes de recompensa: *recompensa de precisión* (basada en reglas — si la respuesta final parsea al número correcto / si el código pasa las pruebas unitarias) y *recompensa de formato* (si la completación envuelve su cadena de razonamiento en etiquetas `<think>…</think>`). A lo largo de miles de pasos, la longitud media de respuesta crece de ~100 a ~10,000 tokens y las puntuaciones en benchmarks de matemáticas suben hasta niveles cercanos a o1-preview. El modelo aprende a razonar desde cero. El inconveniente: sus cadenas de razonamiento suelen ser ilegibles, mezclan idiomas y carecen de pulido estilístico.
- **R1.** Corrige los problemas de legibilidad de R1-Zero con un pipeline de cuatro etapas:
  1. **SFT de arranque en frío.** Recopilar unos miles de demostraciones de long-CoT con formato limpio. Hacer un ajuste fino supervisado del modelo base con ellas. Esto da un punto de partida legible.
  2. **GRPO orientado al razonamiento.** Aplicar GRPO con las recompensas de precisión+formato más una recompensa de *consistencia de idioma* para evitar el code-switching.
  3. **Muestreo por rechazo + segunda ronda de SFT.** Muestrear ~600K trayectorias de razonamiento del checkpoint de RL, conservar solo las de respuestas finales correctas y CoT legible, y combinarlas con ~200K ejemplos de SFT sin razonamiento (escritura, QA, autoconocimiento). Ajustar de nuevo el modelo base.
  4. **GRPO de espectro completo.** Una ronda más de RL que cubre tanto el razonamiento (recompensas basadas en reglas) como la alineación general (recompensas basadas en preferencias de utilidad/inocuidad).

El resultado iguala a o1 en AIME y MATH-500 con pesos abiertos, y es lo bastante pequeño para destilarlo. El mismo artículo también publica seis modelos densos destilados (de Qwen-1.5B a Llama-70B) mediante SFT sobre las trazas de razonamiento de R1 — sin RL en el estudiante. La destilación de un profesor RL fuerte supera de forma consistente al RL desde cero a la escala del estudiante.

**Por qué GRPO en vez de PPO para razonamiento.** Tres razones en el artículo de DeepSeekMath (febrero de 2024): (1) no hay red de valor que entrenar, lo que reduce la memoria a la mitad; (2) la línea base de grupo maneja de forma natural la recompensa escasa de fin de trayectoria que producen las tareas de razonamiento; (3) la normalización por prompt hace que las ventajas sean comparables entre problemas de dificultad radicalmente distinta, algo que el critic único de PPO no puede hacer.

**Sin búsqueda vs. con búsqueda.** El RL de juegos se ha bifurcado:

- *Juegos de información perfecta con horizontes largos* (Go, ajedrez): siguen basados en búsqueda. AlphaZero / MuZero dominan.
- *Razonamiento de LLMs*: todavía sin MCTS en producción; GRPO sobre rollouts completos, best-of-N como cómputo de inferencia. Los modelos de recompensa de proceso (PRMs) apuntan a que la búsqueda a nivel de paso volverá a incorporarse.

```figure
f3-selfplay-ladder
```

## Constrúyelo

El código en `code/main.py` implementa **GRPO en miniatura**: un bandido con múltiples grupos de muestras. El algoritmo es el mismo que en un LLM; solo la política y el entorno son más simples. Enseña la *pérdida* y la *ventaja relativa al grupo*, la innovación de 2024 proveniente de DeepSeekMath.

### Paso 1: un entorno verificador mínimo

```python
QUESTIONS = [
    {"prompt": "q1", "correct": 3},
    {"prompt": "q2", "correct": 1},
]

def verify(prompt_idx, answer_token):
    return 1.0 if answer_token == QUESTIONS[prompt_idx]["correct"] else 0.0
```

En GRPO real, el verificador ejecuta pruebas unitarias o comprueba igualdades matemáticas.

### Paso 2: política: softmax sobre K tokens de respuesta por prompt

```python
def policy_probs(theta, p_idx):
    return softmax(theta[p_idx])
```

Equivale a la salida de la última capa de un LLM condicionado a un prompt.

### Paso 3: muestreo por grupos y ventaja relativa al grupo

```python
def grpo_step(theta, p_idx, G=8, beta=0.01, lr=0.1, rng=None):
    probs = policy_probs(theta, p_idx)
    samples = [sample(probs, rng) for _ in range(G)]
    rewards = [verify(p_idx, s) for s in samples]
    mean_r = sum(rewards) / G
    std_r = stddev(rewards) + 1e-8
    advs = [(r - mean_r) / std_r for r in rewards]

    for a, A in zip(samples, advs):
        grad = onehot(a) - probs
        for i in range(len(probs)):
            theta[p_idx][i] += lr * A * grad[i]
    # KL penalty: pull theta toward reference
    for i in range(len(probs)):
        theta[p_idx][i] -= beta * (theta[p_idx][i] - reference[p_idx][i])
```

La ventaja relativa al grupo es el truco de DeepSeek de 2024. No se necesita critic. La "línea base" es la media del grupo, y la normalización usa la desviación estándar del grupo.

### Paso 4: comparación con la línea base REINFORCE (sin función de valor)

Misma configuración, mismo cómputo, REINFORCE puro. GRPO converge más rápido y de forma más estable.

### Paso 5: observar entropía y KL

Los mismos diagnósticos que en RLHF: KL media respecto a la referencia, entropía de la política, recompensa a lo largo del tiempo. Cuando estas se estabilizan, el entrenamiento ha terminado.

## Problemas frecuentes

- **Reward hacking vía manipulación del verificador.** GRPO hereda el riesgo de RLHF: si el verificador es incorrecto o explotable, el LLM encontrará el exploit. Los verificadores robustos (múltiples casos de prueba, pruebas formales) son importantes.
- **Tamaño de grupo demasiado pequeño.** La varianza de la línea base de media de grupo escala como $1/G$ (su error estándar como $1/\sqrt{G}$). Por debajo de $G = 4$, la señal de ventaja es ruidosa; la elección estándar es de $G = 8$ a 64.
- **Sesgo de longitud.** Las completaciones de LLM de distinta longitud tienen distintas log-probabilidades. Normalizar por número de tokens, o usar la log-probabilidad a nivel de secuencia, o truncar a la longitud máxima.
- **Ciclos de self-play puro.** El entrenamiento al estilo AlphaZero puede quedarse atrapado en bucles de dominancia en juegos de suma general. Se mitiga con conjuntos de oponentes diversos (juego en liga, Lección 10).
- **Desajuste entre búsqueda y política.** AlphaZero entrena la política para imitar la salida de la búsqueda. Si la red de política es demasiado pequeña para representar la distribución de la búsqueda, el entrenamiento se estanca.
- **Piso de cómputo.** MuZero / AlphaZero necesitan cómputo masivo. Una sola ablación suele costar cientos de horas de GPU. Existen demos en miniatura (p. ej., AlphaZero en Conecta 4) para aprender.
- **Cobertura del verificador.** Las pruebas unitarias que pasan para una solución con bugs refuerzan el bug. Diseñar verificadores que detecten casos límite.

## Úsalo

El panorama del RL para juegos en 2026, por dominio:

| Dominio | Método dominante |
|--------|-----------------|
| Juegos de tablero de suma cero a dos jugadores (Go, ajedrez, shogi) | AlphaZero / MuZero / KataGo |
| Juegos de cartas con información imperfecta (póker) | CFR + aprendizaje profundo (DeepStack, Libratus, Pluribus) |
| Atari / juegos de píxeles | Muesli / MuZero / IMPALA-PPO |
| Estrategia multijugador a gran escala (Dota, StarCraft) | PPO + self-play + liga (OpenAI Five, AlphaStar) |
| Razonamiento matemático/de código con LLMs | GRPO (DeepSeek-R1, Qwen-RL, replicaciones abiertas) |
| Alineación de LLMs | DPO / RLHF-PPO (no GRPO; el verificador es de preferencia, no verificable) |
| Robótica | PPO + DR (no es RL de juegos, pero usa las mismas herramientas de gradiente de política) |
| Problemas combinatorios | Variantes de AlphaZero (AlphaTensor, AlphaDev) |

La *receta* — self-play, mejora aumentada con búsqueda, destilación de políticas — abarca texto, píxeles y control físico. GRPO es la instancia más reciente; vendrán más.

## Lánzalo

Guardar como `outputs/skill-game-rl-designer.md`:

```markdown
---
name: game-rl-designer
description: Diseña una canalización de entrenamiento de RL para juegos o razonamiento (AlphaZero / MuZero / GRPO) para un dominio dado.
version: 1.0.0
phase: 9
lesson: 12
tags: [rl, alphazero, muzero, grpo, self-play]
---

Dado un objetivo (juego de información perfecta / información imperfecta / Atari / razonamiento con LLM / combinatorio), produce:

1. Encaje del entorno. ¿Reglas conocidas? ¿Markoviano? ¿Estocástico? ¿Multiagente? Determina AlphaZero frente a MuZero frente a GRPO.
2. Estrategia de búsqueda. MCTS (PUCT con prior aprendido), muestreo de Gumbel, best-of-N o ninguna.
3. Plan de self-play. Self-play simétrico / liga / datos offline / generados por verificador.
4. Señal objetivo. Resultado de la partida / recompensa del verificador / preferencia / modelo aprendido. Incluye un plan de robustez.
5. Diagnósticos. Tasa de victorias frente a la línea base, curva ELO, tasa de aprobación del verificador, KL respecto a la referencia.

Rechaza AlphaZero en juegos de información imperfecta (derívalos a CFR). Rechaza GRPO sin un verificador de confianza. Rechaza cualquier canalización de RL para juegos sin un conjunto fijo de oponentes de referencia (si no, el ELO de self-play no está calibrado).
```

## Ejercicios

1. **Fácil.** Implementa el bandido de GRPO en `code/main.py`. Entrena con 2 prompts × 4 tokens de respuesta cada uno. Converge en < 1,000 actualizaciones con $G=8$.
2. **Medio.** Conecta PPO (con clipping) y REINFORCE vanilla. Compara la eficiencia de muestras y la varianza de la recompensa con GRPO en el mismo bandido.
3. **Difícil.** Extiéndelo a una "cadena de razonamiento" de longitud 2: el agente emite dos tokens y el verificador recompensa el par. Mide cómo maneja GRPO la asignación de crédito en secuencias de dos pasos. (Pista: calcula la ventaja de grupo por *secuencia completa* y propágala a ambas posiciones de token.)

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|-----------------|-----------------------|
| MCTS | "Búsqueda en árbol con red aprendida" | Monte Carlo Tree Search; selección UCB1/PUCT con priors $(p, v)$ aprendidos. |
| AlphaZero | "Self-play + MCTS" | Red política-valor entrenada para igualar las visitas de MCTS y el resultado de la partida. |
| MuZero | "AlphaZero con modelo aprendido" | El mismo bucle, pero en espacio latente mediante dinámicas aprendidas. |
| GRPO | "PPO sin critic" | Group Relative Policy Optimization; REINFORCE con línea base de media de grupo + KL. |
| PUCT | "El UCB de AlphaZero" | $Q + c \cdot p \cdot \sqrt{N} / (1 + N_a)$ — equilibra la estimación de valor con el prior. |
| Self-play | "Agente contra su yo pasado" | Estándar en suma cero; señal de entrenamiento simétrica. |
| Juego en liga | "Self-play basado en poblaciones" | Agentes pasados + actuales + explotadores muestreados como oponentes. |
| Recompensa del verificador | "RL verificable" | La recompensa proviene de un comprobador determinista (las pruebas pasan, la respuesta coincide). |
| Recompensa de proceso | "PRM" | Puntúa cada paso de razonamiento, no solo la respuesta final. |

## Lecturas adicionales

- [Silver et al. (2017). Mastering the game of Go without human knowledge (AlphaGo Zero)](https://www.nature.com/articles/nature24270).
- [Silver et al. (2018). A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play (AlphaZero)](https://www.science.org/doi/10.1126/science.aar6404).
- [Schrittwieser et al. (2020). Mastering Atari, Go, chess and shogi by planning with a learned model (MuZero)](https://www.nature.com/articles/s41586-020-03051-4).
- [Vinyals et al. (2019). Grandmaster level in StarCraft II (AlphaStar)](https://www.nature.com/articles/s41586-019-1724-z).
- [DeepSeek-AI (2024). DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models (GRPO)](https://arxiv.org/abs/2402.03300) — el artículo que introdujo GRPO y la línea base relativa al grupo.
- [DeepSeek-AI (2025). DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning](https://arxiv.org/abs/2501.12948) — la receta R1 completa de cuatro etapas más la ablación de R1-Zero.
- [Brown et al. (2019). Superhuman AI for multiplayer poker (Pluribus)](https://www.science.org/doi/10.1126/science.aay2400) — CFR + aprendizaje profundo a escala.
- [Tesauro (1995). Temporal Difference Learning and TD-Gammon](https://dl.acm.org/doi/10.1145/203330.203343) — el artículo que inició todo.
- [Hugging Face TRL — GRPOTrainer](https://huggingface.co/docs/trl/main/en/grpo_trainer) — la referencia de producción para aplicar GRPO con funciones de recompensa personalizadas.
- [Qwen Team (2024). Qwen2.5-Math — GRPO replication](https://github.com/QwenLM/Qwen2.5-Math) — replicación abierta de la receta R1 a múltiples escalas.
- [Sutton & Barto (2018). Ch. 17 — Frontiers of Reinforcement Learning](http://incompleteideas.net/book/RLbook2020.pdf) — el encuadre del libro de texto para self-play, búsqueda y "recompensa diseñada" que R1 materializa a escala de LLM.