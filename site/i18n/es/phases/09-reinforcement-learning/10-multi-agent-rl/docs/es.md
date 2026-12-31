# RL multiagente

> El RL de un solo agente asume que el entorno es estacionario. Pon dos agentes que aprenden en el mismo mundo y esa suposición se rompe: cada agente forma parte del entorno del otro, y ambos están cambiando. El RL multiagente es el conjunto de trucos que hacen converger el aprendizaje cuando el supuesto de Markov ya no se mantiene.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 9 · 04 (Q-learning), Fase 9 · 06 (REINFORCE), Fase 9 · 07 (Actor-Critic)
**Tiempo:** ~45 minutos

## El problema

Un robot que aprende a navegar una habitación es un problema de RL de un solo agente. Un equipo de fútbol no lo es. AlphaStar contra oponentes de StarCraft no lo es. Un mercado de agentes que pujan no lo es. Dos coches negociando el paso en un cruce de cuatro vías no lo es. Los problemas reales de muchos contra muchos no lo son.

En todo escenario multiagente, desde la perspectiva de cualquier agente individual, los demás agentes *son* parte del entorno. A medida que aprenden y cambian su comportamiento, el entorno se vuelve no estacionario. La propiedad de Markov — "el siguiente estado depende solo del estado actual y de mi acción" — se viola porque el siguiente estado también depende de lo que eligieron los *otros* agentes, y sus políticas son objetivos móviles.

Esto rompe las pruebas de convergencia tabulares (la garantía de Q-learning asume un entorno estacionario). También rompe el deep RL ingenuo: los agentes se persiguen en bucles y nunca convergen a una política estable. Necesitas técnicas específicas del multiagente: entrenamiento centralizado / ejecución descentralizada, líneas base contrafactuales, league play, self-play.

Aplicaciones en 2026: enjambres de robots, enrutamiento de tráfico, flotas de vehículos autónomos, simuladores de mercados, sistemas LLM multiagente (Fase 16) y cualquier juego con más de un jugador inteligente.

## El concepto

![Cuatro modalidades de aprendizaje multiagente: independiente, crítico centralizado, juego contra uno mismo y liga](../assets/marl.svg)

**Formalismo: juego de Markov.** Una generalización del MDP: estados $S$, una acción conjunta $a = (a_1, \ldots, a_n)$, transición $P(s' \mid s, a)$ y recompensas por agente $R_i(s, a, s')$. Cada agente $i$ maximiza su propio retorno bajo su propia política $\pi_i$. Si las recompensas son idénticas, es **totalmente cooperativo**. Si es de suma cero, es **adversarial**. Si es mixto, es de **suma general**.

**Desafíos principales:**

- **No estacionariedad.** $P(s' \mid s, a_i)$ desde el punto de vista del agente $i$ depende de $\pi_{-i}$, que está cambiando.
- **Asignación de crédito.** Con una recompensa compartida, ¿qué agente la causó?
- **Coordinación de la exploración.** Los agentes deben explorar estrategias complementarias, no explorar redundantly el mismo estado.
- **Escalabilidad.** El espacio de acciones conjuntas crece exponencialmente con $n$.
- **Observabilidad parcial.** Cada agente ve solo su propia observación; el estado global está oculto.

**Cuatro regímenes dominantes:**

**1. Q-learning independiente / PPO independiente (IQL, IPPO).** Cada agente aprende su propio Q o política, tratando a los demás como parte del entorno. Simple; a veces funciona (especialmente con experience replay, que actúa como un truco de suavizado y modelado de agentes). Convergencia teórica: ninguna. En la práctica: aceptable para tareas débilmente acopladas, malo para las fuertemente acopladas.

**2. Entrenamiento centralizado, ejecución descentralizada (CTDE).** El paradigma moderno más común. Cada agente tiene su propia *política* $\pi_i$ condicionada a la observación local $o_i$ — ejecución descentralizada estándar en el despliegue. Durante el *entrenamiento*, un crítico centralizado $Q(s, a_1, \ldots, a_n)$ se condiciona al estado global completo y a la acción conjunta. Ejemplos:
- **MADDPG** (Lowe et al. 2017): DDPG con un crítico centralizado por agente.
- **COMA** (Foerster et al. 2017): línea base contrafactual — preguntarse "¿cuál habría sido mi recompensa si hubiera tomado la acción $a'$ en su lugar?" — aísla mi contribución.
- **MAPPO** / **IPPO** con crítico compartido (Yu et al. 2022): PPO con una función de valor centralizada. Dominante en 2026 para MARL cooperativo.
- **QMIX** (Rashid et al. 2018): descomposición del valor — $Q_{\text{tot}}(s, a) = f(Q_1(s, a_1), \ldots, Q_n(s, a_n))$ con mezcla monótona.

**3. Self-play.** Dos copias del mismo agente juegan entre sí. La política del oponente *es* mi política de una instantánea pasada. AlphaGo / AlphaZero / MuZero. OpenAI Five. Funciona mejor en juegos de suma cero; la señal de entrenamiento es simétrica.

**4. League play.** Una extensión del self-play a entornos de suma general / adversariales: mantener una población de políticas pasadas y actuales, muestrear un oponente de la liga y entrenar contra él. Añade exploiters (especializados en vencer al mejor actual) y main exploiters (especializados en vencer a los exploiters). AlphaStar (StarCraft II). Necesario cuando el juego admite ciclos de estrategias tipo "piedra-papel-tijera".

**Comunicación.** Permitir que los agentes se envíen entre sí mensajes aprendidos $m_i$. Funciona en entornos cooperativos. Foerster et al. (2016) demostraron que la comunicación diferenciable entre agentes puede entrenarse de extremo a extremo. Los sistemas multiagente basados en LLM de hoy (Fase 16) esencialmente se comunican en lenguaje natural.

```figure
f3-marl-orbit
```

## Constrúyelo

Esta lección usa un GridWorld de 6×6 con dos agentes cooperativos. Comienzan en esquinas opuestas y deben alcanzar una meta compartida. Recompensa compartida: `-1` por paso mientras algún agente siga moviéndose, `+10` cuando ambos llegan. Ver `code/main.py`.

### Paso 1: el entorno multiagente

```python
class CoopGridWorld:
    def __init__(self):
        self.size = 6
        self.goal = (5, 5)

    def reset(self):
        return ((0, 0), (5, 0))  # two agents

    def step(self, state, actions):
        a1, a2 = state
        new1 = move(a1, actions[0])
        new2 = move(a2, actions[1])
        done = (new1 == self.goal) and (new2 == self.goal)
        reward = 10.0 if done else -1.0
        return (new1, new2), reward, done
```

El espacio de acciones *conjunto* es `|A|² = 16`. El estado global son dos posiciones.

### Paso 2: Q-learning independiente

Cada agente mantiene su propia tabla Q indexada por el estado conjunto. En cada paso: ambos eligen acciones ε-greedy, recopilan la transición conjunta y cada uno actualiza su Q con la recompensa compartida.

```python
def independent_q(env, episodes, alpha, gamma, epsilon):
    Q1, Q2 = defaultdict(default_q), defaultdict(default_q)
    for _ in range(episodes):
        s = env.reset()
        done = False
        while not done:
            a1 = epsilon_greedy(Q1, s, epsilon)
            a2 = epsilon_greedy(Q2, s, epsilon)
            s_next, r, done = env.step(s, (a1, a2))
            if done:
                Q1[s][a1] += alpha * (r - Q1[s][a1])
                Q2[s][a2] += alpha * (r - Q2[s][a2])
                break
            target1 = r + gamma * max(Q1[s_next].values())
            target2 = r + gamma * max(Q2[s_next].values())
            Q1[s][a1] += alpha * (target1 - Q1[s][a1])
            Q2[s][a2] += alpha * (target2 - Q2[s][a2])
            s = s_next
```

Funciona en esta tarea porque las recompensas son densas y alineadas. Falla en tareas fuertemente acopladas (p. ej., cuando un agente tiene que *esperar* al otro).

### Paso 3: Q centralizado con actualización de valor descompuesto

Usa un Q único sobre las acciones conjuntas $Q(s, a_1, a_2)$. Actualízalo a partir de la recompensa compartida. Descentraliza en la ejecución marginalizando: $\pi_i(s) = \arg\max_{a_i} \max_{a_{-i}} Q(s, a_1, a_2)$. Intercambia el espacio exponencial de acciones conjuntas por una vista global *correcta*.

### Paso 4: self-play simple (2 agentes adversariales)

El mismo agente, dos roles. Entrena al agente A contra el agente B; tras $K$ episodios, copia los pesos de A en B. Entrenamiento simétrico, progreso constante. La receta de AlphaZero en miniatura.

## Errores comunes

- **Replay no estacionario.** El experience replay con agentes independientes es peor que con un solo agente porque las transiciones antiguas fueron generadas por oponentes ahora obsoletos. Solución: reetiquetar o ponderar por recencia.
- **Ambigüedad en la asignación de crédito.** Recompensa compartida tras un episodio largo; no hay forma clara de señalar qué agente contribuyó. Solución: líneas base contrafactuales (COMA), o reward shaping por agente.
- **Deriva de la política / persecución.** La mejor respuesta de cada agente cambia con cada actualización de los demás. Solución: crítico centralizado, tasas de aprendizaje lentas, o congelar un agente a la vez.
- **Reward hacking vía coordinación.** Los agentes encuentran exploits coordinados que el diseñador no anticipó. Los agentes de subastas convergen a ofertar cero. Solución: diseño cuidadoso de las recompensas, restricciones de comportamiento.
- **Redundancia de exploración.** Ambos agentes exploran los mismos pares estado-acción. Solución: bonos de entropía por agente, o condicionamiento por rol.
- **Ciclos de liga.** El self-play puro puede quedar atrapado en un ciclo de dominancia. Solución: league play con oponentes diversos.
- **Explosión de muestras.** `n` agentes × espacio de estados × acciones conjuntas. Aproxima con aproximación de funciones; espacios de acciones factorizados (una cabeza de salida de política por agente).

## Úsalo

El mapa de aplicaciones MARL de 2026:

| Dominio | Método | Notas |
|--------|--------|-------|
| Navegación / manipulación cooperativa | MAPPO / QMIX | CTDE; crítico compartido + actores descentralizados. |
| Juegos de dos jugadores (ajedrez, Go, póker) | Self-play con MCTS (AlphaZero) | Suma cero; entrenamiento simétrico. |
| Multijugador complejo (Dota, StarCraft) | League play + preentrenamiento por imitación | OpenAI Five, AlphaStar. |
| Flotas de vehículos autónomos | CTDE MAPPO / PPO con atención | Observabilidad parcial; tamaños de equipo variables. |
| Mercados de subastas | Equilibrio de teoría de juegos + RL | RL de campo medio cuando `n` → ∞. |
| Sistemas LLM multiagente (Fase 16) | Comunicación en lenguaje natural + condicionamiento por rol | Bucle de RL en la capa de planificación del agente. |

En 2026, la mayor área de crecimiento del MARL es la basada en LLM: enjambres de agentes de modelos de lenguaje negociando, debatiendo, construyendo software. El RL aparece como optimización de preferencias sobre salidas a *nivel de trayectoria*, no a nivel de token (Fase 16 · 03).

## Entrégalo

Guarda como `outputs/skill-marl-architect.md`:

```markdown
---
name: marl-architect
description: Elige el régimen de RL multiagente adecuado (IPPO, CTDE, self-play, liga) para una tarea dada.
version: 1.0.0
phase: 9
lesson: 10
tags: [rl, multi-agent, marl, self-play]
---

Dada una tarea con `n` agentes, produce:

1. Clasificación del régimen. Cooperativo / adversarial / suma general. Justifica.
2. Algoritmo. IPPO / MAPPO / QMIX / self-play / liga. Motivo ligado a la rigidez del acoplamiento y a la estructura de la recompensa.
3. Acceso a la información. ¿Entrenamiento centralizado (qué información global llega al crítico)? ¿Ejecución descentralizada?
4. Asignación de crédito. Línea base contrafactual, descomposición del valor o modelado de la recompensa.
5. Plan de exploración. Entropía por agente, entrenamiento basado en poblaciones o liga.

Rechaza Q-learning independiente en tareas cooperativas de acoplamiento rígido. Rechaza recomendar self-play para suma general con riesgos de ciclos. Señala cualquier canalización MARL sin evaluación contra un oponente fijo (las cifras de self-play escogidas a conveniencia son comunes).
```

## Ejercicios

1. **Fácil.** Entrena Q-learning independiente en el GridWorld cooperativo de 2 agentes. ¿Cuántos episodios hasta que el retorno medio > 0? Grafica la curva de aprendizaje conjunta.
2. **Medio.** Añade una tarea de "coordinación": la meta se alcanza solo cuando ambos agentes pisan la misma casilla en el mismo turno. ¿Sigue convergiendo el Q independiente? ¿Qué se rompe?
3. **Difícil.** Implementa un crítico centralizado para entrenamiento al estilo MAPPO y compara la velocidad de convergencia con PPO independiente en la tarea de coordinación.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|-----------------------|
| Juego de Markov | "MDP multiagente" | $(S, A_1, \ldots, A_n, P, R_1, \ldots, R_n)$; cada agente tiene su propia recompensa. |
| CTDE | "Entrenamiento centralizado, ejecución descentralizada" | Crítico conjunto en el momento del entrenamiento; la política de cada agente usa solo observaciones locales. |
| IPPO | "PPO independiente" | Cada agente ejecuta PPO por separado. Baseline simple; a menudo subestimado. |
| MAPPO | "PPO multiagente" | PPO con una función de valor centralizada condicionada al estado global. |
| QMIX | "Descomposición monótona del valor" | $Q_{\text{tot}} = f_{\text{monótona}}(Q_1, \ldots, Q_n)$ permite un argmax descentralizado. |
| COMA | "Multiagente contrafactual" | Advantage = mi Q menos el Q esperado marginalizando sobre mi acción. |
| Self-play | "Agente vs. su yo del pasado" | Un solo agente, dos roles; estándar para juegos de suma cero. |
| League play | "Entrenamiento de población" | Guarda en caché políticas pasadas y muestrea oponentes del grupo; maneja ciclos de estrategias. |

## Lecturas recomendadas

- [Lowe et al. (2017). Multi-Agent Actor-Critic for Mixed Cooperative-Competitive Environments (MADDPG)](https://arxiv.org/abs/1706.02275) — CTDE con un crítico centralizado.
- [Foerster et al. (2017). Counterfactual Multi-Agent Policy Gradients (COMA)](https://arxiv.org/abs/1705.08926) — líneas base contrafactuales para la asignación de crédito.
- [Rashid et al. (2018). QMIX: Monotonic Value Function Factorisation](https://arxiv.org/abs/1803.11485) — descomposición del valor con monotonía.
- [Yu et al. (2022). The Surprising Effectiveness of PPO in Cooperative Multi-Agent Games (MAPPO)](https://arxiv.org/abs/2103.01955) — PPO es sorprendentemente fuerte para MARL.
- [Vinyals et al. (2019). Grandmaster level in StarCraft II using multi-agent reinforcement learning (AlphaStar)](https://www.nature.com/articles/s41586-019-1724-z) — league play a gran escala.
- [Silver et al. (2017). Mastering the game of Go without human knowledge (AlphaGo Zero)](https://www.nature.com/articles/nature24270) — self-play puro en juegos de suma cero.
- [Sutton & Barto (2018). Ch. 15 — Neuroscience & Ch. 17 — Frontiers](http://incompleteideas.net/book/RLbook2020.pdf) — incluye el tratamiento breve del libro sobre escenarios multiagente y el problema de la no estacionariedad que CTDE está diseñado para resolver.
- [Zhang, Yang & Başar (2021). Multi-Agent Reinforcement Learning: A Selective Overview](https://arxiv.org/abs/1911.10635) — encuesta que cubre el MARL cooperativo, competitivo y mixto, con resultados de convergencia.