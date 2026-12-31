# Aprendizaje por diferencias temporales: Q-learning y SARSA

> Monte Carlo espera hasta que el episodio termina. TD actualiza después de cada paso haciendo bootstrapping de la siguiente estimación de valor. Q-learning es off-policy y optimista; SARSA es on-policy y prudente. Ambos son una línea de código. Ambos sustentan todos los métodos de deep-RL de esta fase.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 9 · 01 (MDPs), Fase 9 · 02 (Programación Dinámica), Fase 9 · 03 (Monte Carlo)
**Tiempo:** ~75 minutos

## El problema

Monte Carlo funciona, pero tiene dos exigencias costosas. Necesita episodios que terminen, y solo actualiza tras recibir el retorno final. Si tu episodio es de 1.000 pasos, MC espera 1.000 pasos para actualizar algo. Es de alta varianza, bajo sesgo y lento en la práctica.

La programación dinámica tiene el perfil opuesto — backups con bootstrapping de varianza cero — pero requiere un modelo conocido.

El aprendizaje por diferencia temporal (TD) divide la diferencia. A partir de una única transición $(s, a, r, s')$, forma un objetivo de un paso $r + \gamma V(s')$ y empuja $V(s)$ hacia él. Sin modelo. Sin episodios completos. Sesgo por usar un $V$ aproximado en el miembro derecho, pero una varianza dramáticamente menor que MC y actualizaciones online desde el primer paso.

Este es el pivote sobre el que gira todo el RL moderno — DQN, A2C, PPO, SAC. El resto de la Fase 9 son capas de aproximación de funciones y trucos construidos encima de la actualización TD de un paso que escribirás en esta lección.

## El concepto

![Q-learning y SARSA: máximo fuera de la política frente a Q(s', a') con la política actual](../assets/td.svg)

**La actualización TD(0) para V:**

```math
V(s) \leftarrow V(s) + \alpha [r + \gamma V(s') - V(s)]
```

La cantidad entre corchetes es el error TD $\delta = r + \gamma V(s') - V(s)$. Es el equivalente online de $G_t - V(s_t)$ en MC. La convergencia requiere que $\alpha$ satisfaga Robbins-Monro ($\sum \alpha = \infty$, $\sum \alpha^2 < \infty$) y que todos los estados se visiten infinitas veces.

**Q-learning.** Un método TD off-policy para control:

```math
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma \max_{a'} Q(s', a') - Q(s, a)]
```

El `max` asume que la política *greedy* se seguirá a partir de $s'$, sin importar qué acción tome realmente el agente. Ese desacoplamiento hace que Q-learning aprenda $Q^{\ast}$ mientras el agente explora vía ε-greedy. Mnih et al. (2015) convirtieron esto en deep Q-learning sobre Atari (Lección 05).

**SARSA.** Un método TD on-policy:

```math
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma Q(s', a') - Q(s, a)]
```

El nombre es la tupla $(s, a, r, s', a')$. SARSA usa la acción $a'$ que el agente *realmente* toma a continuación, no el greedy `argmax`. Converge a $Q^\pi$ para cualquier ε-greedy $\pi$ que esté corriendo, que en el límite $\epsilon \to 0$ se convierte en $Q^{\ast}$.

**La diferencia del cliff-walking.** En la tarea clásica de cliff-walking (caer del acantilado = recompensa -100), Q-learning aprende el camino óptimo a lo largo del borde del acantilado pero ocasionalmente incurre en la penalización durante la exploración. SARSA aprende un camino más seguro, a un paso del acantilado, porque incorpora el ruido de exploración en su valor Q. Con entrenamiento, ambos alcanzan el óptimo en $\epsilon \to 0$. En la práctica esto importa: cuando la exploración realmente ocurre durante el despliegue, el comportamiento de SARSA es más conservador.

**Expected SARSA.** Reemplaza $Q(s', a')$ por su valor esperado bajo $\pi$:

```math
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma \sum_{a'} \pi(a' \mid s') Q(s', a') - Q(s, a)]
```

Menor varianza que SARSA (sin muestra de $a'$), mismo objetivo on-policy. A menudo es el predeterminado en los libros de texto modernos.

**n-step TD y TD(λ).** Interpola entre TD(0) y MC esperando $n$ pasos antes de hacer bootstrapping. $n=1$ es TD, $n=\infty$ es MC. TD(λ) promedia sobre todos los $n$ con pesos geométricos $(1-\lambda)\lambda^{n-1}$. La mayoría del deep-RL usa $n$ entre 3 y 20.

```figure
qlearning-gridworld
```

## Constrúyelo

### Paso 1: SARSA sobre política ε-greedy

```python
def sarsa(env, episodes, alpha=0.1, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})

    def choose(s):
        if random() < epsilon:
            return choice(ACTIONS)
        return max(Q[s], key=Q[s].get)

    for _ in range(episodes):
        s = env.reset()
        a = choose(s)
        while True:
            s_next, r, done = env.step(s, a)
            a_next = choose(s_next) if not done else None
            target = r + (gamma * Q[s_next][a_next] if not done else 0.0)
            Q[s][a] += alpha * (target - Q[s][a])
            if done:
                break
            s, a = s_next, a_next
    return Q
```

Ocho líneas. La *única* diferencia respecto a Q-learning es la línea del objetivo.

### Paso 2: Q-learning

```python
def q_learning(env, episodes, alpha=0.1, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})
    for _ in range(episodes):
        s = env.reset()
        while True:
            a = choose(s, Q, epsilon)
            s_next, r, done = env.step(s, a)
            target = r + (gamma * max(Q[s_next].values()) if not done else 0.0)
            Q[s][a] += alpha * (target - Q[s][a])
            if done:
                break
            s = s_next
    return Q
```

El `max` desacopla el objetivo del comportamiento. Ese único símbolo es la diferencia entre on-policy y off-policy.

### Paso 3: curvas de aprendizaje

Registra el retorno medio por cada 100 episodios. Q-learning converge más rápido en un GridWorld determinista sencillo; SARSA es más conservador en cliff-walking. En el GridWorld 4×4 de `code/main.py`, ambos están cerca del óptimo tras ~2.000 episodios con $\alpha=0.1, \epsilon=0.1$.

### Paso 4: comparar con la referencia exacta de DP

Ejecuta iteración de valor (Lección 02) para obtener $Q^{\ast}$. Comprueba $\max_{s,a} \lvert Q_{\text{aprendido}}(s,a) - Q^{\ast}(s,a) \rvert$. Un agente TD tabular sano queda dentro de `~0.5` en el GridWorld 4×4 tras 10.000 episodios.

## Errores comunes

- **Los valores iniciales de Q importan.** Una inicialización optimista ($Q = 0$ para una tarea de recompensa negativa) fomenta la exploración. Una inicialización pesimista puede atrapar a una política greedy para siempre.
- **Programación de α.** Un $\alpha$ constante está bien para problemas no estacionarios. Un $\alpha_n = 1/n$ decreciente da convergencia en teoría pero es demasiado lento en la práctica — fija $\alpha$ en `[0.05, 0.3]` y monitoriza la curva de aprendizaje.
- **Programación de ε.** Empieza alto ($\epsilon=1.0$) y decrece hasta $\epsilon=0.05$. "GLIE" (greedy en el límite con exploración infinita) es la condición de convergencia.
- **Sesgo de maximización en Q-learning.** El operador `max` está sesgado al alza cuando hay ruido en $Q$. Conduce a la sobreestimación — el Double Q-learning de Hasselt (usado por DDQN en la Lección 05) corrige esto con dos tablas Q.
- **Episodios que no terminan.** TD puede aprender sin estados terminales, pero necesitas limitar los pasos o manejar correctamente el bootstrapping en ese límite. Estándar: trata el límite como no terminal y sigue haciendo bootstrapping.
- **Hashing de estados.** Si los estados son tuplas/tensores, usa una clave hashable (tupla, no lista; tupla de floats redondeados, no en bruto).

## Úsalo

El panorama TD de 2026:

| Tarea | Método | Razón |
|------|--------|--------|
| Entornos tabulares pequeños | Q-learning | Aprende la política óptima directamente. |
| On-policy de seguridad crítica | SARSA / Expected SARSA | Conservador durante la exploración. |
| Estado de alta dimensión | DQN (Fase 9 · 05) | Q-función en red neuronal con replay y target net. |
| Acciones continuas | SAC / TD3 (Fase 9 · 07) | Actualización TD sobre una Q-network; la red de política emite acciones. |
| RL de LLM (basado en reward model) | PPO / GRPO (Fase 9 · 08, 12) | Actor-critic con ventaja estilo TD vía GAE. |
| RL offline | CQL / IQL (Fase 9 · 08) | Q-learning con regularización conservadora. |

El noventa por ciento del "RL" que se lee en los papers de 2026 es alguna elaboración de Q-learning o SARSA. Ten la actualización tabular en la punta de los dedos antes de profundizar más en la lectura.

## Entrega

Guarda como `outputs/skill-td-agent.md`:

```markdown
---
name: td-agent
description: Elige entre Q-learning, SARSA y Expected SARSA para una tarea de RL tabular o de características pequeñas.
version: 1.0.0
phase: 9
lesson: 4
tags: [rl, td-learning, q-learning, sarsa]
---

Dado un entorno tabular o de características pequeñas, produce:

1. Algoritmo. Q-learning / SARSA / Expected SARSA / variante de n pasos. Motivo en una frase ligado a on-policy frente a off-policy y a la varianza.
2. Hiperparámetros. α, γ, ε, calendario de decaimiento.
3. Inicialización. Valor Q_0 (optimista frente a cero) y justificación.
4. Diagnóstico de convergencia. Curva de aprendizaje objetivo, comprobación de `|Q - Q*|` si DP es posible.
5. Advertencia de despliegue. ¿Cómo se comportará la exploración en inferencia? ¿Hace falta el conservadurismo de SARSA?

Rechaza aplicar TD tabular a espacios de estados > 10⁶. Rechaza entregar un agente Q-learning sin una advertencia sobre el sesgo máximo. Señala cualquier agente entrenado con ε mantenido en 1.0 de principio a fin (sin fase de explotación).
```

## Ejercicios

1. **Fácil.** Implementa Q-learning y SARSA en el GridWorld 4×4. Dibuja las curvas de aprendizaje (retorno medio por cada 100 episodios) para 2.000 episodios. ¿Quién converge más rápido?
2. **Medio.** Construye un entorno de cliff-walking (4×12, la última fila es el acantilado con recompensa -100 y reinicio al punto de partida). Compara las políticas finales de Q-learning y SARSA. Toma capturas de los caminos que recorre cada uno. ¿Cuál está más cerca del acantilado?
3. **Difícil.** Implementa Double Q-learning. En un GridWorld con recompensa ruidosa (ruido gaussiano $\sigma=5$ añadido a la recompensa por paso), demuestra que Q-learning sobreestima $V^{\ast}(0,0)$ por un margen significativo mientras que Double Q-learning no lo hace.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| TD error | "La señal de actualización" | $\delta = r + \gamma V(s') - V(s)$, el residuo del bootstrapping. |
| TD(0) | "TD de un paso" | Actualización tras cada transición usando solo la estimación del siguiente estado. |
| Q-learning | "RL off-policy 101" | Actualización TD con `max` sobre las acciones del siguiente estado; aprende $Q^{\ast}$ sin importar la política de comportamiento. |
| SARSA | "Q-learning on-policy" | Actualización TD usando la siguiente acción real; aprende $Q^\pi$ para el π ε-greedy actual. |
| Expected SARSA | "El SARSA de baja varianza" | Reemplaza la muestra de $a'$ por su esperanza bajo π. |
| GLIE | "Programa de exploración correcto" | Greedy en el Límite con Exploración Infinita; necesario para la convergencia de Q-learning. |
| Bootstrapping | "Usar la estimación actual en el objetivo" | Lo que distingue a TD de MC. Fuente de sesgo, pero enorme reducción de varianza. |
| Sesgo de maximización | "Q-learning sobreestima" | `max` sobre estimaciones ruidosas está sesgado al alza; lo corrige Double Q-learning. |

## Lecturas adicionales

- [Watkins & Dayan (1992). Q-learning](https://link.springer.com/article/10.1007/BF00992698) — el paper original y la prueba de convergencia.
- [Sutton & Barto (2018). Cap. 6 — Temporal-Difference Learning](http://incompleteideas.net/book/RLbook2020.pdf) — TD(0), SARSA, Q-learning, Expected SARSA.
- [Hasselt (2010). Double Q-learning](https://papers.nips.cc/paper_files/paper/2010/hash/091d584fced301b442654dd8c23b3fc9-Abstract.html) — la corrección al sesgo de maximización.
- [Seijen, Hasselt, Whiteson, Wiering (2009). A Theoretical and Empirical Analysis of Expected SARSA](https://ieeexplore.ieee.org/document/4927542) — la motivación del expected SARSA.
- [Rummery & Niranjan (1994). On-line Q-learning using connectionist systems](https://www.researchgate.net/publication/2500611_On-Line_Q-Learning_Using_Connectionist_Systems) — el paper que acuñó SARSA (entonces llamado "modified connectionist Q-learning").
- [Sutton & Barto (2018). Cap. 7 — n-step Bootstrapping](http://incompleteideas.net/book/RLbook2020.pdf) — generaliza TD(0) a TD(n), el camino de Q-learning a las eligibility traces y, más tarde, GAE en PPO.