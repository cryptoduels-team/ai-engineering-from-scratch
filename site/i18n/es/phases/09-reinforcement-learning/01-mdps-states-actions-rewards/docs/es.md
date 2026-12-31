# MDPs, estados, acciones y recompensas

> Un proceso de decisión de Markov es cinco cosas: estados, acciones, transiciones, recompensas y un descuento. Todo en RL — Q-learning, PPO, DPO, GRPO — optimiza sobre esta forma. Apréndelo una vez y lee gratis el resto del aprendizaje por refuerzo.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 1 · 06 (Probabilidad y distribuciones), Fase 2 · 01 (Taxonomía de ML)
**Tiempo:** ~45 minutos

## El problema

Estás escribiendo un bot de ajedrez. O un planificador de inventario. O un agente de trading. O el bucle de PPO que entrena un modelo de razonamiento. Cuatro dominios distintos, un hecho sorprendente: los cuatro se reducen al mismo objeto matemático.

El aprendizaje supervisado te da `(x, y)` pares y te pide ajustar una función. El aprendizaje por refuerzo no te da etiquetas — solo un flujo de estados, las acciones que tomaste y una recompensa escalar. ¿La jugada ganó la partida? ¿La decisión de reabastecer ahorró dinero? ¿La operación dio ganancia? ¿El token que el LLM acaba de producir llevó a una recompensa mayor del juez?

No puedes aprender de este flujo hasta formalizarlo. “Lo que vi”, “lo que hice”, “qué pasó después”, “qué tan bueno fue” — cada uno tiene que convertirse en un objeto sobre el que puedas razonar. Esa formalización es un proceso de decisión de Markov. Cada algoritmo de RL en esta fase, incluidos los bucles de RLHF y GRPO del final, optimiza sobre esta forma.

## El concepto

![Proceso de decisión de Markov: estados, acciones, transiciones, recompensas y descuento](../assets/mdp.svg)

**Los cinco objetos.**

- **Estados** $S$. Todo lo que el agente necesita para decidir. En GridWorld, la celda. En ajedrez, el tablero. En un LLM, la ventana de contexto más cualquier memoria.
- **Acciones** $A$. Las opciones. Mover arriba/abajo/izquierda/derecha. Jugar una jugada. Emitir un token.
- **Transiciones** $P(s' \mid s, a)$. Dado el estado $s$ y la acción $a$, la distribución sobre el siguiente estado. Determinista en ajedrez, estocástica en inventario, casi determinista en la decodificación de un LLM.
- **Recompensas** $R(s, a, s')$. La señal escalar. Victoria = +1, derrota = -1. Ingresos menos costos. El término de razón de log-verosimilitudes en GRPO.
- **Descuento** $\gamma \in [0, 1)$. Cuánto pesa la recompensa futura frente a la presente. $\gamma = 0.99$ compra un horizonte de ~100 pasos; $\gamma = 0.9$ compra ~10.

**La propiedad de Markov** $P(s_{t+1} \mid s_t, a_t) = P(s_{t+1} \mid s_0, a_0, \ldots, s_t, a_t)$. El futuro depende solo del estado presente. Si no es así, la representación del estado está incompleta — no es un fallo del método, es un fallo del estado.

**Políticas y retornos.** Una política $\pi(a \mid s)$ mapea estados a distribuciones de acción. El retorno $G_t = r_t + \gamma r_{t+1} + \gamma^2 r_{t+2} + \ldots$ es la suma descontada de las recompensas futuras. El valor $V^\pi(s) = \mathbb{E}[G_t \mid s_t = s]$ es el retorno esperado partiendo de $s$ bajo la política $\pi$. El Q-valor $Q^\pi(s, a) = \mathbb{E}[G_t \mid s_t = s, a_t = a]$ es el retorno esperado partiendo de una acción específica. Cada algoritmo de RL estima uno de estos dos y luego mejora $\pi$ en consecuencia.

**Las ecuaciones de Bellman.** Las ecuaciones de punto fijo que todo en esta fase usa:

```math
\begin{aligned}
V^\pi(s) &= \sum_a \pi(a \mid s) \sum_{s', r} P(s', r \mid s, a) [r + \gamma V^\pi(s')] \\
Q^\pi(s, a) &= \sum_{s', r} P(s', r \mid s, a) [r + \gamma \sum_{a'} \pi(a' \mid s') Q^\pi(s', a')]
\end{aligned}
```

Estas dividen el retorno esperado en “la recompensa de este paso” más “el valor descontado del estado al que llegas”. Recursivas. Cada algoritmo de la Fase 9 itera esta ecuación hasta la convergencia (programación dinámica), muestrea a partir de ella (Monte Carlo) o hace bootstrap un paso (diferencia temporal).

```figure
discount-horizon
```

## Constrúyelo

### Paso 1: un MDP determinista diminuto

Un GridWorld de 4×4. El agente empieza arriba a la izquierda, estado terminal abajo a la derecha, recompensa de -1 por paso, acciones `{up, down, left, right}`. Véase `code/main.py`.

```python
GRID = 4
TERMINAL = (3, 3)
ACTIONS = {"up": (-1, 0), "down": (1, 0), "left": (0, -1), "right": (0, 1)}

def step(state, action):
    if state == TERMINAL:
        return state, 0.0, True
    dr, dc = ACTIONS[action]
    r, c = state
    nr = min(max(r + dr, 0), GRID - 1)
    nc = min(max(c + dc, 0), GRID - 1)
    return (nr, nc), -1.0, (nr, nc) == TERMINAL
```

Cinco líneas. Ese es todo el entorno. Transiciones deterministas, penalización de paso constante, estado terminal absorbente.

### Paso 2: desplegar una política

Una política es una función del estado a una distribución de acciones. La más simple: aleatoria uniforme.

```python
def uniform_policy(state):
    return {a: 0.25 for a in ACTIONS}

def rollout(policy, max_steps=200):
    s, total, steps = (0, 0), 0.0, 0
    for _ in range(max_steps):
        a = sample(policy(s))
        s, r, done = step(s, a)
        total += r
        steps += 1
        if done:
            break
    return total, steps
```

Ejecuta la política aleatoria 1000 veces. El retorno promedio ronda los -60 a -80 en este tablero de 4×4. El retorno óptimo es -6 (camino en línea recta hacia abajo a la derecha). Cerrar esa brecha es todo en la Fase 9.

### Paso 3: calcular `V^π` exactamente mediante la ecuación de Bellman

Para MDPs pequeños, la ecuación de Bellman es un sistema lineal. Enumera los estados, aplica la esperanza, itera hasta que los valores dejan de cambiar.

```python
def policy_evaluation(policy, gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in all_states()}
    while True:
        delta = 0.0
        for s in all_states():
            if s == TERMINAL:
                continue
            v = 0.0
            for a, pi_a in policy(s).items():
                s_next, r, _ = step(s, a)
                v += pi_a * (r + gamma * V[s_next])
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            return V
```

Esto es la evaluación iterativa de políticas. Es el primer algoritmo de Sutton & Barto y la base teórica de todo método de RL que sigue.

### Paso 4: `γ` es un hiperparámetro con significado físico

El horizonte efectivo es aproximadamente $1 / (1 - \gamma)$. $\gamma = 0.9$ → 10 pasos. $\gamma = 0.99$ → 100 pasos. $\gamma = 0.999$ → 1000 pasos.

Demasiado bajo y el agente actúa de forma miope. Demasiado alto y la asignación de crédito se vuelve ruidosa, porque muchos pasos tempranos comparten la responsabilidad de recompensas muy lejanas en el futuro. El RLHF para LLMs típicamente usa $\gamma = 1$ porque los episodios son cortos y acotados. Las tareas de control usan `0.95–0.99`. Los juegos de estrategia de horizonte largo usan `0.999`.

## Errores comunes

- **Estado no markoviano.** Si necesitas las últimas tres observaciones para decidir, el “estado” no es solo la observación actual. Solución: apila frames (DQN en Atari apila 4) o usa un estado recurrente (LSTM/GRU sobre las observaciones).
- **Recompensas dispersas.** Las recompensas que solo premian ganar hacen el aprendizaje casi imposible en espacios de estados grandes. Moldea las recompensas (señal intermedia) o haz bootstrap con imitación (Fase 9 · 09).
- **Hackeo de recompensas.** Optimizar una recompensa proxy suele producir comportamiento patológico. El agente de carreras de botes de OpenAI giraba en círculos recolectando powerups para siempre en lugar de terminar la carrera. Define siempre la recompensa a partir del resultado objetivo, no de la proxy.
- **Mala especificación del descuento.** $\gamma = 1$ en una tarea de horizonte infinito vuelve infinitos todos los valores. Acota siempre con un horizonte finito o con $\gamma < 1$.
- **Escala de la recompensa.** Recompensas de {+100, -100} frente a {+1, -1} producen políticas óptimas idénticas pero magnitudes de gradiente muy diferentes. Normaliza a un valor del orden de `[-1, 1]` antes de introducirlo en PPO/DQN.

## Úsalo

La stack de 2026 reduce cada pipeline de RL a un MDP antes de tocar código:

| Situación | Estado | Acción | Recompensa | γ |
|-----------|-------|--------|--------|---|
| Control (locomoción, manipulación) | Ángulos articulares + velocidades | Pares de torsión continuos | Moldeada según la tarea | 0.99 |
| Juegos (ajedrez, Go, póker) | Tablero + historial | Jugada legal | Victoria=+1 / derrota=-1 | 1.0 (finito) |
| Inventario / precios | Existencias + demanda | Cantidad de pedido | Ingresos - costos | 0.95 |
| RLHF para LLMs | Tokens de contexto | Siguiente token | Puntuación del modelo de recompensa al final | 1.0 (episodio de ~200 tokens) |
| GRPO para razonamiento | Prompt + respuesta parcial | Siguiente token | Verificador 0/1 al final | 1.0 |

Escribe las cinco tuplas antes de escribir cualquier bucle de entrenamiento. La mayoría de los reportes de bugs de “el RL no funciona” se remontan a una formulación de MDP que ya estaba rota en papel.

## Publícalo

Guarda como `outputs/skill-mdp-modeler.md`:

```markdown
---
name: mdp-modeler
description: Dada la descripción de una tarea, produce una especificación de proceso de decisión de Markov y señala los riesgos de formulación antes del entrenamiento.
version: 1.0.0
phase: 9
lesson: 1
tags: [rl, mdp, modeling]
---

Dada una tarea (control / juego / recomendación / ajuste fino de un LLM), produce:

1. Estado. Vector de características o especificación exacta del tensor. Justifica la propiedad de Markov.
2. Acción. Conjunto discreto o rango continuo. Dimensiones.
3. Transición. Determinista, estocástica con modelo conocido o solo con muestras.
4. Recompensa. Función y fuente. Dispersa frente a modelada. Terminal frente a por paso.
5. Descuento. Valor y justificación del horizonte.

Rechaza entregar cualquier MDP en el que el estado no sea markoviano sin mención explícita de apilamiento de fotogramas o estado recurrente. Rechaza cualquier recompensa que no se haya definido en términos del resultado objetivo. Señala cualquier `γ ≥ 1.0` en una tarea de horizonte infinito. Señala cualquier rango de recompensa >100x la recompensa típica por paso como probable fuente de explosión de gradientes.
```

## Ejercicios

1. **Fácil.** Implementa el GridWorld de 4×4 y el despliegue de la política aleatoria en `code/main.py`. Ejecuta 10.000 episodios. Reporta la media y la desviación estándar del retorno. Compáralo con el retorno óptimo (-6).
2. **Intermedio.** Ejecuta `policy_evaluation` con $\gamma \in \lbrace 0.5, 0.9, 0.99 \rbrace$ para la política aleatoria uniforme. Imprime `V` como una cuadrícula de 4×4 para cada uno. Explica por qué los valores de estado cercanos al terminal crecen más rápido con un $\gamma$ más grande.
3. **Difícil.** Haz el GridWorld estocástico: cada acción resbala a una dirección adyacente con probabilidad $p = 0.1$. Reevalúa la política uniforme. ¿Mejora o empeora `V[start]`? ¿Por qué?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| MDP | “Configuración de aprendizaje por refuerzo” | Tupla $(S, A, P, R, \gamma)$ que satisface la propiedad de Markov. |
| Estado | “Lo que ve el agente” | Estadística suficiente de la dinámica futura bajo la clase de política elegida. |
| Política | “El comportamiento del agente” | Distribución condicional $\pi(a \mid s)$ o mapa determinista $s \to a$. |
| Retorno | “Recompensa total” | Suma descontada $\sum \gamma^t r_t$ desde el paso actual. |
| Valor | “Qué tan bueno es un estado” | Retorno esperado bajo $\pi$ partiendo de $s$. |
| Q-valor | “Qué tan buena es una acción” | Retorno esperado bajo $\pi$ partiendo de $s$ con primera acción $a$. |
| Ecuación de Bellman | “Recursión de programación dinámica” | Descomposición de punto fijo de valor / Q en recompensa de un paso más valor descontado del sucesor. |
| Descuento $\gamma$ | “Futuro frente a presente” | Peso geométrico sobre la recompensa lejana; horizonte efectivo $\approx 1/(1-\gamma)$. |

## Lecturas adicionales

- [Sutton & Barto (2018). Reinforcement Learning: An Introduction, 2nd ed.](http://incompleteideas.net/book/RLbook2020.pdf) — el libro de texto. El cap. 3 cubre los MDPs y las ecuaciones de Bellman; el cap. 1 motiva la hipótesis de la recompensa que subyace en cada lección posterior.
- [Bellman (1957). Dynamic Programming](https://press.princeton.edu/books/paperback/9780691146683/dynamic-programming) — el origen de la ecuación de Bellman.
- [OpenAI Spinning Up — Part 1: Key Concepts](https://spinningup.openai.com/en/latest/spinningup/rl_intro.html) — una introducción concisa a los MDPs desde un ángulo de RL profundo.
- [Puterman (2005). Markov Decision Processes](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470316887) — la referencia de investigación de operaciones sobre MDPs y métodos de solución exactos.
- [Littman (1996). Algorithms for Sequential Decision Making (tesis doctoral)](https://cs.brown.edu/media/filer_public/d1/a6/d1a6f66a-289a-4b81-9596-417114843489/littman.pdf) — la derivación más limpia de los MDPs como especialización de la programación dinámica.