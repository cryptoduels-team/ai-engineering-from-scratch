# Programación dinámica — Iteración de políticas e iteración de valores

> La programación dinámica es RL con trampa. Ya conoces las funciones de transición y de recompensa; solo tienes que iterar la ecuación de Bellman hasta que $V$ o $\pi$ deje de moverse. Es el punto de referencia al que todo método basado en muestreo intenta acercarse.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 9 · 01 (MDPs)
**Tiempo:** ~75 minutos

## El problema

Tienes un MDP con un modelo conocido: puedes consultar $P(s' \mid s, a)$ y $R(s, a, s')$ para cualquier par estado-acción. Un gestor de inventario conoce la distribución de la demanda. Un juego de mesa tiene transiciones deterministas. Un gridworld son cuatro líneas de Python. Tienes un *modelo*.

El RL sin modelo (Q-learning, PPO, REINFORCE) se inventó para el caso en que no tienes un modelo — solo puedes muestrear del entorno. Pero cuando sí lo tienes, hay métodos más rápidos y mejores: la programación dinámica. Bellman los diseñó en 1957. Todavía definen la corrección: cuando la gente dice «la política óptima para este MDP», se refiere a la política que devolvería DP.

Los necesitas en 2026 por tres razones. Primero, cada entorno tabular en la investigación en RL (GridWorld, FrozenLake, CliffWalking) se resuelve con DP para producir la política de referencia. Segundo, los valores exactos te permiten *depurar* los métodos de muestreo: si la estimación de Q-learning para $V^{\ast}(s_0)$ difiere de la respuesta de DP en un 30%, tu Q-learning tiene un bug. Tercero, los métodos modernos de RL offline y de planificación (MCTS, la búsqueda de AlphaZero, el RL basado en modelos en Fase 9 · 10) iteran un backup de Bellman sobre un modelo aprendido o dado.

## El concepto

![Comparación de la iteración de políticas y la iteración de valores](../assets/dp.svg)

**Dos algoritmos, ambos iteración de punto fijo sobre Bellman.**

**Iteración de políticas.** Alterna dos pasos hasta que la política deja de cambiar.

1. *Evaluación:* dada la política $\pi$, calcula $V^\pi$ aplicando repetidamente $V(s) \leftarrow \sum_a \pi(a \mid s) \sum_{s',r} P(s',r \mid s,a) [r + \gamma V(s')]$ hasta que converja.
2. *Mejora:* dado $V^\pi$, haz que $\pi$ sea greedy con respecto a $V^\pi$: $\pi(s) \leftarrow \arg\max_a \sum_{s',r} P(s',r \mid s,a) [r + \gamma V(s')]$.

La convergencia está garantizada porque (a) cada paso de mejora o bien mantiene $\pi$ sin cambios o incrementa estrictamente $V^\pi$ para algún estado, y (b) el espacio de políticas deterministas es finito. Normalmente converge en ~5–20 iteraciones externas, incluso con espacios de estados grandes.

**Iteración de valores.** Fusiona la evaluación y la mejora en un solo barrido. Aplica la ecuación de *optimalidad* de Bellman:

```math
V(s) \leftarrow \max_a \sum_{s',r} P(s',r \mid s,a) [r + \gamma V(s')]
```

Repite hasta que $\max_s \lvert V_{\text{new}}(s) - V(s) \rvert < \epsilon$. Extrae la política al final tomando la acción greedy. Estrictamente más rápido por iteración — sin bucle de evaluación interno — pero normalmente necesita más iteraciones para converger.

**Iteración de políticas generalizada (GPI).** El marco unificador. La función de valor y la política están atrapadas en un bucle de mejora bidireccional; cualquier método que lleva ambas hacia la consistencia mutua (iteración de valores asíncrona, iteración de políticas modificada, Q-learning, actor-critic, PPO) es una instancia de GPI.

**Por qué importa $\gamma < 1$.** El operador de Bellman es una $\gamma$-contracción en la norma del supremo: $\lVert T V - T V' \rVert_\infty \le \gamma \lVert V - V' \rVert_\infty$. La contracción implica un punto fijo único y convergencia geométrica. Elimina $\gamma < 1$ y pierdes la garantía — necesitas un horizonte finito o un estado terminal absorbente.

```figure
value-iteration-gamma
```

## Constrúyelo

### Paso 1: construye el modelo MDP de GridWorld

Usa el mismo GridWorld de 4×4 de la Lección 01. Añadimos una variante estocástica: con probabilidad `0.1`, el agente resbala hacia una dirección perpendicular aleatoria.

```python
SLIP = 0.1

def transitions(state, action):
    if state == TERMINAL:
        return [(state, 0.0, 1.0)]
    outcomes = []
    for direction, prob in action_probs(action):
        outcomes.append((apply_move(state, direction), -1.0, prob))
    return outcomes
```

`transitions(s, a)` devuelve una lista de `(s', r, p)`. Este es el modelo completo.

### Paso 2: evaluación de políticas

Dada una política `π(s) = {action: prob}`, itera la ecuación de Bellman hasta que $V$ deje de moverse:

```python
def policy_evaluation(policy, gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in states()}
    while True:
        delta = 0.0
        for s in states():
            v = sum(pi_a * sum(p * (r + gamma * V[s_prime])
                              for s_prime, r, p in transitions(s, a))
                   for a, pi_a in policy(s).items())
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            return V
```

### Paso 3: mejora de políticas

Reemplaza $\pi$ con la política greedy con respecto a $V$. Si $\pi$ no cambió, retorna — estamos en el óptimo.

```python
def policy_improvement(V, gamma=0.99):
    new_policy = {}
    for s in states():
        best_a = max(
            ACTIONS,
            key=lambda a: sum(p * (r + gamma * V[s_prime])
                              for s_prime, r, p in transitions(s, a)),
        )
        new_policy[s] = best_a
    return new_policy
```

### Paso 4: ensambla todo

```python
def policy_iteration(gamma=0.99):
    policy = {s: "up" for s in states()}   # arbitrary start
    for _ in range(100):
        V = policy_evaluation(lambda s: {policy[s]: 1.0}, gamma)
        new_policy = policy_improvement(V, gamma)
        if new_policy == policy:
            return V, policy
        policy = new_policy
```

Convergencia típica en 4×4: 4–6 iteraciones externas. Produce $V^{\ast}(0,0) \approx -6$ y una política que reduce estrictamente el número de pasos.

### Paso 5: iteración de valores (la versión de un solo bucle)

```python
def value_iteration(gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in states()}
    while True:
        delta = 0.0
        for s in states():
            v = max(sum(p * (r + gamma * V[s_prime])
                       for s_prime, r, p in transitions(s, a))
                   for a in ACTIONS)
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            break
    policy = policy_improvement(V, gamma)
    return V, policy
```

El mismo punto fijo, con menos líneas de código.

## Errores comunes

- **Olvidar manejar los estados terminales.** Si aplicas Bellman a un estado absorbente, igualmente escoge una «mejor acción» que no cambia nada. Añade una protección con `if s == terminal: V[s] = 0`.
- **Convergencia en norma del supremo vs L2.** Usa `max |V_new - V|`, no el promedio. La garantía teórica es sobre la norma del supremo.
- **Actualizaciones in-place vs síncronas.** Actualizar `V[s]` in-place (Gauss-Seidel) converge más rápido que un diccionario `V_new` separado (Jacobi). El código de producción usa in-place.
- **Empates de política.** Si dos acciones tienen el mismo valor Q, `argmax` puede desempatar de forma distinta en cada iteración, lo que hace que la comprobación de «policy stable» oscile. Usa un desempate estable (la primera acción en un orden fijo).
- **Explosión del espacio de estados.** DP cuesta $O(\lvert S \rvert \cdot \lvert A \rvert)$ por barrido. Funciona hasta ~10⁷ estados. Más allá, necesitas aproximación de funciones (Fase 9 · 05 en adelante).

## Úsalo

En 2026, DP es la línea base de corrección y el bucle interno de los planificadores:

| Caso de uso | Método |
|----------|--------|
| Resolver exactamente un MDP tabular pequeño | Iteración de valores (más simple) o iteración de políticas (menos pasos externos) |
| Verificar una implementación de Q-learning / PPO | Compara con el valor $V^{\ast}$ óptimo según DP en un entorno de juguete |
| RL basado en modelos (Fase 9 · 10) | Backup de Bellman sobre un modelo de transición aprendido |
| Planificación en AlphaZero / MuZero | Monte Carlo Tree Search = backup de Bellman asíncrono |
| RL offline (CQL, IQL) | Conservative Q-iteration — DP con una penalización sobre acciones OOD |

Cada vez que alguien dice «la función de valor óptima», se refiere a «el punto fijo de DP». Cuando veas $V^{\ast}$ o $Q^{\ast}$ en un artículo, visualiza este bucle.

## Lánzalo

Guárdalo como `outputs/skill-dp-solver.md`:

```markdown
---
name: dp-solver
description: Resuelve exactamente un MDP tabular pequeño mediante iteración de políticas o iteración de valores. Informa del comportamiento de convergencia.
version: 1.0.0
phase: 9
lesson: 2
tags: [rl, dynamic-programming, bellman]
---

Dado un MDP con un modelo conocido, produce:

1. Elección. Iteración de políticas frente a iteración de valores. Motivo ligado a |S|, |A|, γ.
2. Inicialización. V_0, política inicial. Sensibilidad a la convergencia.
3. Criterio de parada. Tolerancia en norma suprema ε. Número esperado de barridos.
4. Verificación. V*(s_0) calculado exactamente. Política codiciosa extraída.
5. Uso. Cómo se empleará esta línea base para depurar o evaluar métodos basados en muestreo.

Rechaza ejecutar programación dinámica en espacios de estados > 10⁷. Rechaza afirmar convergencia sin una comprobación en norma suprema. Señala cualquier γ ≥ 1 en una tarea de horizonte infinito como incumplimiento de la garantía.
```

## Ejercicios

1. **Fácil.** Ejecuta la iteración de valores en el GridWorld de 4×4 con $\gamma \in \lbrace 0.9, 0.99 \rbrace$. ¿Cuántos barridos hasta que $\max \lvert \Delta V \rvert < 10^{-6}$? Imprime $V^{\ast}$ como una cuadrícula de 4×4.
2. **Intermedio.** Compara la iteración de políticas contra la iteración de valores en el GridWorld *estocástico* (probabilidad de resbalón `0.1`). Mide: barridos, tiempo de reloj (wall-clock), $V^{\ast}(0,0)$ final. ¿Cuál converge más rápido en iteraciones? ¿En tiempo de reloj?
3. **Difícil.** Construye la iteración de políticas modificada: en el paso de evaluación, ejecuta solo $k$ barridos en lugar de iterar hasta la convergencia. Grafica el error de $V^{\ast}(0,0)$ frente a $k$ para $k \in \lbrace 1, 2, 5, 10, 50 \rbrace$. ¿Qué te dice la curva sobre el compromiso evaluación/mejora?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Iteración de políticas | «Algoritmo de DP» | Alternar evaluación ($V^\pi$) y mejora ($\pi$ greedy con respecto a $V^\pi$) hasta que la política deja de cambiar. |
| Iteración de valores | «DP más rápido» | Backup de optimalidad de Bellman aplicado en un solo barrido; converge a $V^{\ast}$ geométricamente. |
| Operador de Bellman | «La recursión» | $(T V)(s) = \max_a \sum P (r + \gamma V(s'))$; una $\gamma$-contracción en la norma del supremo. |
| Contracción | «Por qué converge DP» | Cualquier operador $T$ con $\lVert T x - T y \rVert \le \gamma \lVert x - y \rVert$ tiene un punto fijo único. |
| GPI | «Todo es DP» | Generalized Policy Iteration: cualquier método que lleva $V$ y $\pi$ a la consistencia mutua. |
| Actualización síncrona | «Estilo Jacobi» | Usa el $V$ antiguo durante todo el barrido; más fácil de analizar, pero más lento. |
| Actualización in-place | «Estilo Gauss-Seidel» | Usa $V$ a medida que se actualiza; converge más rápido en la práctica. |

## Lecturas complementarias

- [Sutton & Barto (2018). Cap. 4 — Programación dinámica](http://incompleteideas.net/book/RLbook2020.pdf) — la presentación canónica de la iteración de políticas y la iteración de valores.
- [Bertsekas (2019). Aprendizaje por refuerzo y control óptimo](http://www.athenasc.com/rlbook_athena.html) — tratamiento riguroso de los argumentos de aplicación contractiva.
- [Puterman (2005). Procesos de decisión de Markov](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470316887) — la iteración de políticas modificada y su análisis de convergencia.
- [Howard (1960). Programación dinámica y procesos de Markov](https://mitpress.mit.edu/9780262582300/dynamic-programming-and-markov-processes/) — el artículo original sobre iteración de políticas.
- [Bertsekas & Tsitsiklis (1996). Neuro-Dynamic Programming](http://www.athenasc.com/ndpbook.html) — el puente de DP a DP aproximado / RL profundo usado por todas las lecciones posteriores.