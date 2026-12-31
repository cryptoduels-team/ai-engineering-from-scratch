# Métodos de Monte Carlo — Aprender a partir de episodios completos

> La programación dinámica necesita un modelo. Monte Carlo no necesita nada más que episodios. Ejecuta la política, observa los retornos, promédialos. La idea más simple en RL — y la que desbloquea todo lo que viene después.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 9 · 01 (MDPs), Fase 9 · 02 (Programación Dinámica)
**Tiempo:** ~75 minutos

## El Problema

La programación dinámica es elegante, pero asume que puedes consultar $P(s' \mid s, a)$ para cada estado y acción. Casi nada en el mundo real funciona así. Un robot no puede calcular analíticamente la distribución sobre los píxeles de la cámara tras un par de torsión en una articulación. Un algoritmo de precios no puede integrar sobre cada posible reacción del cliente. Un LLM no puede enumerar todas las posibles continuaciones después de un token.

Necesitas un método que solo requiera la capacidad de *muestrear* del entorno. Ejecuta la política. Obtén una trayectoria `s_0, a_0, r_1, s_1, a_1, r_2, …, s_T`. Úsala para estimar valores. Eso es Monte Carlo.

El cambio de DP a MC es filosóficamente importante: pasamos de *modelo conocido + backup exacto* a *rollouts muestreados + retorno promediado*. La varianza se dispara, pero la aplicabilidad explota. Cada algoritmo de RL posterior a esta lección — TD, Q-learning, REINFORCE, PPO, GRPO — es en el fondo un estimador de Monte Carlo, a veces con bootstrapping superpuesto.

## El Concepto

![Monte Carlo: simulación, cálculo de retornos y promedio en la primera visita o en todas las visitas](../assets/monte-carlo.svg)

**La idea central, en una línea:** $V^\pi(s) = \mathbb E_\pi[G_t \mid s_t = s] \approx (1/N) \sum_i G^{(i)}(s)$ donde $G^{(i)}(s)$ son retornos observados tras las visitas a $s$ bajo la política $\pi$.

**MC de primera visita vs. MC de cada visita.** Dado un episodio que visita el estado $s$ múltiples veces, el MC de primera visita solo cuenta el retorno desde la primera visita; el MC de cada visita cuenta todas las visitas. El MC de primera visita es insesgado. El MC de cada visita puede estar ligeramente sesgado tras un número finito de episodios, porque promedia un número aleatorio de retornos por episodio y ese número puede correlacionarse con los retornos, pero ambos convergen a $V^\pi(s)$ cuando el número de visitas tiende a infinito. Primera visita es más simple de analizar (muestras iid). Cada visita usa más datos por episodio y normalmente converge más rápido en la práctica.

**Media incremental.** En lugar de almacenar todos los retornos, actualiza el promedio acumulado:

```math
V_n(s) = V_{n-1}(s) + (1/n) [G_n - V_{n-1}(s)]
```

Reorganiza: $V_{\text{new}} = V_{\text{old}} + \alpha \cdot (\text{target} - V_{\text{old}})$ con $\alpha = 1/n$. Sustituye $1/n$ por un tamaño de paso constante $\alpha \in (0, 1)$ y obtienes un estimador de MC no estacionario que sigue los cambios en $\pi$. Ese movimiento es todo el salto de MC a TD y a cada algoritmo moderno de RL.

**La exploración ahora es un problema.** DP tocaba cada estado mediante enumeración. MC solo ve los estados que la política visita. Si $\pi$ es determinista, regiones enteras del espacio de estados nunca se muestrean y sus estimaciones de valor permanecen en cero para siempre. Tres soluciones, en orden histórico:

1. **Exploring starts.** Comienza cada episodio desde un par (s, a) aleatorio. Garantiza cobertura; poco realista en la práctica (no puedes "resetear" un robot a un estado arbitrario).
2. **ε-greedy.** Actúa greedy con respecto al Q actual, pero con probabilidad $\epsilon$ elige una acción aleatoria. Todos los pares estado-acción se muestrean asintóticamente.
3. **MC off-policy.** Recopila datos bajo una política de comportamiento $\mu$ y aprende sobre la política objetivo $\pi$ mediante importance sampling. Varianza alta, pero es el puente hacia métodos con replay buffer como DQN.

**Monte Carlo Control.** Evaluar → mejorar → evaluar, igual que la iteración de políticas, pero la evaluación se basa en muestreo:

1. Ejecuta $\pi$, obtén un episodio.
2. Actualiza $Q(s, a)$ a partir de los retornos observados.
3. Haz que $\pi$ sea ε-greedy con respecto a $Q$.
4. Repite.

Converge a $Q^{\ast}$ y $\pi^{\ast}$ con probabilidad 1 bajo condiciones razonables (cada par visitado infinitas veces, $\alpha$ satisface Robbins-Monro).

```figure
epsilon-greedy
```

## Constrúyelo

### Paso 1: rollout → lista de (s, a, r)

```python
def rollout(env, policy, max_steps=200):
    trajectory = []
    s = env.reset()
    for _ in range(max_steps):
        a = policy(s)
        s_next, r, done = env.step(s, a)
        trajectory.append((s, a, r))
        s = s_next
        if done:
            break
    return trajectory
```

Sin modelo, solo `env.reset()` y `env.step(s, a)`. La misma interfaz que un entorno de gym, pero simplificada.

### Paso 2: calcular los retornos (barrido inverso)

```python
def returns_from(trajectory, gamma):
    returns = []
    G = 0.0
    for _, _, r in reversed(trajectory):
        G = r + gamma * G
        returns.append(G)
    return list(reversed(returns))
```

Una sola pasada, $O(T)$. La recurrencia hacia atrás $G_t = r_{t+1} + \gamma G_{t+1}$ evita volver a sumar.

### Paso 3: evaluación MC de primera visita

```python
def mc_policy_evaluation(env, policy, episodes, gamma=0.99):
    V = defaultdict(float)
    counts = defaultdict(int)
    for _ in range(episodes):
        trajectory = rollout(env, policy)
        returns = returns_from(trajectory, gamma)
        seen = set()
        for t, ((s, _, _), G) in enumerate(zip(trajectory, returns)):
            if s in seen:
                continue
            seen.add(s)
            counts[s] += 1
            V[s] += (G - V[s]) / counts[s]
    return V
```

Tres líneas hacen el trabajo: marcar el estado como visto en la primera visita, incrementar el contador y actualizar la media acumulada.

### Paso 4: control MC ε-greedy (on-policy)

```python
def mc_control(env, episodes, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})
    counts = defaultdict(lambda: {a: 0 for a in ACTIONS})

    def policy(s):
        if random() < epsilon:
            return choice(ACTIONS)
        return max(Q[s], key=Q[s].get)

    for _ in range(episodes):
        trajectory = rollout(env, policy)
        returns = returns_from(trajectory, gamma)
        seen = set()
        for (s, a, _), G in zip(trajectory, returns):
            if (s, a) in seen:
                continue
            seen.add((s, a))
            counts[s][a] += 1
            Q[s][a] += (G - Q[s][a]) / counts[s][a]
    return Q, policy
```

### Paso 5: comparar con el estándar de oro de DP

Tu estimación MC de $V^\pi$ debería coincidir con el resultado de DP de la Lección 02 cuando los episodios → ∞. En la práctica: 50.000 episodios en GridWorld 4×4 te dejan dentro de `~0.1` de la respuesta de DP.

## Errores comunes

- **Episodios infinitos.** MC requiere que los episodios *terminen*. Si tu política puede entrar en un bucle infinito, pon un límite a `max_steps` y trata ese límite como un fallo implícito. GridWorld con una política aleatoria agota el tiempo de espera con frecuencia — eso es normal; solo asegúrate de contarlo correctamente.
- **Varianza.** MC usa retornos completos. En episodios largos, la varianza es enorme — una recompensa desafortunada al final desplaza $V(s_0)$ en la misma cantidad. Los métodos TD (Lección 04) reducen esto mediante bootstrapping.
- **Cobertura de estados.** El MC greedy sobre un Q recién inicializado, con empates, solo probará una acción. *Debes* explorar (ε-greedy, exploring starts, UCB).
- **Políticas no estacionarias.** Si $\pi$ cambia (como en MC control), los retornos antiguos provienen de una política distinta. El MC con α constante lo maneja; el MC con promedio de muestras no.
- **Importance sampling off-policy.** Los pesos $\pi(a \mid s)/\mu(a \mid s)$ se multiplican a lo largo de una trayectoria. La varianza explota con el horizonte. Limita con IS ponderado por decisión o cambia a TD.

## Úsalo

El papel de los métodos de Monte Carlo en 2026:

| Caso de uso | Por qué MC |
|----------|--------|
| Juegos de horizonte corto (blackjack, poker) | Los episodios terminan naturalmente; los retornos son limpios. |
| Evaluación offline de una política registrada | Promedia los retornos descontados sobre trayectorias almacenadas. |
| Monte Carlo Tree Search (AlphaZero) | Los rollouts de MC desde las hojas del árbol guían la selección. |
| Evaluación de RL en LLMs | Calcular la recompensa promedio sobre completaciones muestreadas para una política dada. |
| Estimación del baseline en PPO | El objetivo de ventaja $A_t = G_t - V(s_t)$ usa un $G_t$ por MC. |
| Enseñar RL | El algoritmo más simple que de verdad funciona — quita el bootstrapping para ver el núcleo. |

Los algoritmos modernos de deep RL (PPO, SAC) interpolan entre MC puro (retornos completos) y TD puro (bootstrap de un paso) mediante retornos de $n$ pasos o GAE. Ambos extremos son instancias del mismo estimador.

## Envíalo

Guarda como `outputs/skill-mc-evaluator.md`:

```markdown
---
name: mc-evaluator
description: Evalúa una política mediante rollouts de Monte Carlo y produce un informe de convergencia con comparación frente a DP si está disponible.
version: 1.0.0
phase: 9
lesson: 3
tags: [rl, monte-carlo, evaluation]
---

Dado un entorno (episódico, con API reset+step) y una política, produce:

1. Método. MC de primera visita frente a MC de todas las visitas. Motivo.
2. Presupuesto de episodios. Número objetivo, diagnóstico de varianza, error estándar esperado.
3. Plan de exploración. Calendario de ε (si hace falta) o inicios exploradores.
4. Comparación con el estándar de oro. V* óptimo de DP si es tabular; en otro caso, una cota de una línea base de Q-learning / PPO.
5. Comprobación de terminación. Tope de pasos máximos, tiempos de espera, manejo de trayectorias que no terminan.

Rechaza ejecutar MC en tareas no episódicas sin un tope de horizonte finito. Rechaza informar estimaciones de V^π con menos de 100 episodios por estado en tareas tabulares. Señala cualquier política con acciones de varianza cero como riesgo de exploración.
```

## Ejercicios

1. **Fácil.** Implementa la evaluación MC de primera visita de la política uniforme-aleatoria en GridWorld 4×4. Ejecuta 10.000 episodios. Grafica $V(0,0)$ en función del número de episodios frente a la respuesta de DP.
2. **Medio.** Implementa el control MC ε-greedy con $\epsilon \in \lbrace 0.01, 0.1, 0.3 \rbrace$. Compara el retorno medio tras 20.000 episodios. ¿Qué forma tiene la curva? ¿Dónde vive el compromiso entre sesgo y varianza?
3. **Difícil.** Implementa MC *off-policy* con importance sampling: recopila datos bajo la política uniforme-aleatoria $\mu$ y estima $V^\pi$ para la política óptima determinista $\pi$. Compara IS simple vs. IS por decisión vs. IS ponderado. ¿Cuál tiene la menor varianza?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Monte Carlo | "Muestreo aleatorio" | Estimar esperanzas promediando sobre muestras iid de la distribución. |
| Retorno $G_t$ | "Recompensa futura" | Suma de recompensas descontadas desde el paso $t$ hasta el final del episodio: $\sum_{k\ge 0} \gamma^k r_{t+k+1}$. |
| MC de primera visita | "Contar cada estado una vez" | Solo la primera visita en un episodio contribuye a la estimación de valor. |
| MC de cada visita | "Usar todas las visitas" | Cada visita contribuye; ligeramente sesgado con muestras finitas, consistente en el límite, y más eficiente en muestras. |
| ε-greedy | "Ruido de exploración" | Elegir la acción greedy con prob $1-\epsilon$; una acción aleatoria con prob $\epsilon$. |
| Importance sampling | "Corregir el muestreo desde la distribución equivocada" | Reponderar los retornos con productos $\pi(a \mid s)/\mu(a \mid s)$ para estimar $V^\pi$ a partir de datos $\mu$. |
| On-policy | "Aprender de mis propios datos" | Política objetivo = política de comportamiento. MC vanilla, PPO, SARSA. |
| Off-policy | "Aprender de los datos de otro" | Política objetivo ≠ política de comportamiento. MC con importance sampling, Q-learning, DQN. |

## Lecturas adicionales

- [Sutton & Barto (2018). Cap. 5 — Monte Carlo Methods](http://incompleteideas.net/book/RLbook2020.pdf) — el tratamiento canónico.
- [Singh & Sutton (1996). Reinforcement Learning with Replacing Eligibility Traces](https://link.springer.com/article/10.1007/BF00114726) — análisis de primera visita vs. cada visita.
- [Precup, Sutton, Singh (2000). Eligibility Traces for Off-Policy Policy Evaluation](http://incompleteideas.net/papers/PSS-00.pdf) — MC off-policy y control de la varianza.
- [Mahmood et al. (2014). Weighted Importance Sampling for Off-Policy Learning](https://arxiv.org/abs/1404.6362) — estimadores de IS modernos de baja varianza.
- [Tesauro (1995). TD-Gammon, A Self-Teaching Backgammon Program](https://dl.acm.org/doi/10.1145/203330.203343) — la primera demostración empírica a gran escala de self-play con MC/TD que converge a juego sobrehumano; precursor conceptual de cada lección de la segunda mitad de esta fase.