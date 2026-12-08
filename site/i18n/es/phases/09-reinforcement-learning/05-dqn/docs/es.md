# Deep Q-Networks (DQN)

> 2013: Mnih entrenó una única red Q-learning sobre píxeles crudos y superó a todos los agentes de RL clásicos en siete juegos de Atari. 2015: se extendió a 49 juegos, se publicó en Nature y desató la era del RL profundo. DQN es Q-learning más tres trucos que hacen estable la aproximación de funciones.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 3 · 03 (Retropropagación), Fase 9 · 04 (Q-learning, SARSA)
**Time:** ~75 minutos

## El problema

El Q-learning tabular necesita un valor Q distinto para cada par (estado, acción). Un tablero de ajedrez tiene ~10⁴³ estados. Un fotograma de Atari son 210×160×3 = 100.800 características. El RL tabular muere con miles de estados, y ya no hablemos de miles de millones.

La solución es obvia en retrospectiva: reemplazar la tabla Q por una red neuronal, $Q(s, a; \theta)$. Pero lo obvio-en-retrospectiva tardó décadas. La aproximación de funciones naive con Q-learning diverge bajo la "tríada mortal" — aproximación de funciones + bootstrapping + aprendizaje off-policy. Mnih et al. (2013, 2015) identificaron tres trucos de ingeniería que estabilizan el aprendizaje:

1. **Experience replay** descorrela las transiciones.
2. **Target network** congela el objetivo de bootstrap.
3. **Reward clipping** normaliza las magnitudes de los gradientes.

DQN en Atari fue la primera vez que una única arquitectura con un único conjunto de hiperparámetros resolvió docenas de problemas de control a partir de píxeles crudos. Todo lo construido después en "RL profundo" — DDQN, Rainbow, Dueling, Distributional, R2D2, Agent57 — se apila sobre esta base de tres trucos.

## El concepto

![DQN training loop: env, replay buffer, online net, target net, Bellman TD loss](../assets/dqn.svg)

**El objetivo.** DQN minimiza la pérdida TD de un paso sobre una función Q neuronal:

```math
L(\theta) = \mathbb{E}_{(s,a,r,s') \sim D}[ (r + \gamma \max_{a'} Q(s', a'; \theta^-) - Q(s, a; \theta))^2 ]
```

$\theta$ = red online, actualizada en cada paso por descenso de gradiente. $\theta^-$ = red target, copiada periódicamente desde $\theta$ (cada ~10.000 pasos). $D$ = buffer de replay de transiciones pasadas.

**Los tres trucos, por orden de importancia:**

**Experience replay.** Un buffer circular de `~10⁶` transiciones. Cada paso de entrenamiento muestrea un minibatch de forma uniforme al azar. Esto rompe la correlación temporal (los fotogramas sucesivos son casi idénticos), permite a la red aprender muchas veces de transiciones raras que dan recompensa, y descorrela las actualizaciones de gradiente consecutivas. Sin él, el TD on-policy con una red neuronal diverge en Atari.

**Target network.** Usar la misma red $Q(\cdot; \theta)$ en ambos lados de la ecuación de Bellman hace que el objetivo se mueva en cada actualización — "perseguir tu propia cola". La solución: mantener una segunda red $Q(\cdot; \theta^-)$ con pesos congelados. Cada $C$ pasos, copiar $\theta \to \theta^-$. Esto estabiliza el objetivo de la regresión durante miles de pasos de gradiente a la vez. Las actualizaciones suaves $\theta^- \leftarrow \tau \theta + (1-\tau) \theta^-$ (usadas en DDPG, SAC) son una variante más gradual.

**Reward clipping.** Las magnitudes de recompensa en Atari varían de 1 a más de 1000. Recortar a $\lbrace-1, 0, +1 \rbrace$ evita que un solo juego domine el gradiente. Incorrecto cuando la magnitud de la recompensa importa; aceptable en Atari, donde solo importa el signo.

**Double DQN.** Hasselt (2016) corrige el sesgo de maximización: usa la red online para *seleccionar* la acción y la red target para *evaluarla*.

```math
\text{target} = r + \gamma Q(s', \arg\max_{a'} Q(s', a'; \theta); \theta^-)
```

Reemplazo directo, consistentemente mejor. Úsalo por defecto.

**Otras mejoras (Rainbow, 2017):** prioritized replay (muestrear con más frecuencia las transiciones con error TD alto), arquitectura dueling (cabezas separadas de $V(s)$ y de ventaja), noisy networks (exploración aprendida), retornos n-step, Q distribucional (C51/QR-DQN), bootstrapping multipaso. Cada una aporta unos pocos por ciento; las ganancias son aproximadamente aditivas.

```figure
f3-dqn-stability
```

## Constrúyelo

El código aquí usa solo la stdlib y no usa numpy — empleamos un MLP hecho a mano con una sola capa oculta sobre un pequeño GridWorld continuo, así que cada paso de entrenamiento corre en microsegundos. El algoritmo es idéntico al de Atari DQN a escala.

### Paso 1: buffer de replay

```python
class ReplayBuffer:
    def __init__(self, capacity):
        self.buf = []
        self.capacity = capacity
    def push(self, s, a, r, s_next, done):
        if len(self.buf) == self.capacity:
            self.buf.pop(0)
        self.buf.append((s, a, r, s_next, done))
    def sample(self, batch, rng):
        return rng.sample(self.buf, batch)
```

Capacidad de ~10⁶ para Atari, como en el DQN original (recolecta 50.000 transiciones antes de que empiece el aprendizaje); 5.000 bastan para nuestro entorno de juguete.

### Paso 2: una red Q minúscula (MLP manual)

```python
class QNet:
    def __init__(self, n_in, n_hidden, n_actions, rng):
        self.W1 = [[rng.gauss(0, 0.3) for _ in range(n_in)] for _ in range(n_hidden)]
        self.b1 = [0.0] * n_hidden
        self.W2 = [[rng.gauss(0, 0.3) for _ in range(n_hidden)] for _ in range(n_actions)]
        self.b2 = [0.0] * n_actions
    def forward(self, x):
        h = [max(0.0, sum(w * xi for w, xi in zip(row, x)) + b) for row, b in zip(self.W1, self.b1)]
        q = [sum(w * hi for w, hi in zip(row, h)) + b for row, b in zip(self.W2, self.b2)]
        return q, h
```

Pase hacia adelante: lineal → ReLU → lineal. Esa es toda la red.

### Paso 3: la actualización DQN

```python
def train_step(online, target, batch, gamma, lr):
    grads = zeros_like(online)
    for s, a, r, s_next, done in batch:
        q, h = online.forward(s)
        if done:
            y = r
        else:
            q_next, _ = target.forward(s_next)
            y = r + gamma * max(q_next)
        td_error = q[a] - y
        accumulate_grads(grads, online, s, h, a, td_error)
    apply_sgd(online, grads, lr / len(batch))
```

La forma es el Q-learning de la Lección 04 con dos diferencias: (a) retropropagamos a través de un $Q(\cdot; \theta)$ diferenciable en lugar de indexar una tabla, (b) el objetivo usa $Q(\cdot; \theta^-)$.

### Paso 4: el bucle externo

Para cada episodio: actúa ε-greedy sobre $Q(\cdot; \theta)$, añade transiciones al buffer, muestrea un minibatch, da un paso de gradiente y sincroniza periódicamente $\theta^- \leftarrow \theta$. El patrón:

```python
for episode in range(N):
    s = env.reset()
    while not done:
        a = epsilon_greedy(online, s, epsilon)
        s_next, r, done = env.step(s, a)
        buffer.push(s, a, r, s_next, done)
        if len(buffer) >= batch:
            train_step(online, target, buffer.sample(batch), gamma, lr)
        if steps % sync_every == 0:
            target = copy(online)
        s = s_next
```

En nuestro pequeño GridWorld con un estado one-hot de 16 dimensiones, el agente aprende una política casi óptima en ~500 episodios. En Atari, escala esto a 200 millones de fotogramas y añade un extractor de características CNN.

## Errores comunes

- **Tríada mortal.** Aproximación de funciones + off-policy + bootstrapping puede diverger. DQN lo mitiga con target network + replay; no elimines ninguno de los dos.
- **Exploración.** ε debe decaer, típicamente de 1,0 a 0,01 durante el primer ~10% del entrenamiento. Sin suficiente exploración temprana, la red Q converge a una cuenca local.
- **Sobreestimación.** `max` sobre Q con ruido tiene sesgo hacia arriba. Usa siempre Double DQN en producción.
- **Escala de la recompensa.** Recorta o normaliza las recompensas; la magnitud del gradiente es proporcional a la magnitud de la recompensa.
- **Arranque en frío del buffer de replay.** No entrenes hasta que el buffer tenga unos miles de transiciones. Los primeros gradientes sobre ~20 muestras sobreajustan.
- **Frecuencia de sincronización del target.** Demasiado frecuente ≈ sin red target; demasiado infrecuente ≈ objetivos obsoletos. DQN en Atari usa 10.000 pasos de entorno. Regla práctica: sincronizar aproximadamente cada 1/100 del horizonte de entrenamiento.
- **Preprocesamiento de observaciones.** DQN en Atari apila 4 fotogramas para hacer el estado Markov. Cualquier entorno con información de velocidad necesita frame-stacking o estado recurrente.

## Úsalo

En 2026, DQN rara vez es el estado del arte, pero sigue siendo el algoritmo off-policy de referencia:

| Tarea | Método de elección | ¿Por qué no DQN? |
|------|------------------|--------------|
| Atari-like con acciones discretas | Rainbow DQN o Muesli | Mismo framework, más trucos. |
| Control continuo | SAC / TD3 (Fase 9 · 07) | DQN no tiene red de política. |
| On-policy / alto rendimiento | PPO (Fase 9 · 08) | Sin buffer de replay; más fácil de escalar. |
| RL offline | CQL / IQL / Decision Transformer | Objetivos Q conservadores, sin explosiones de bootstrapping. |
| Espacios grandes de acciones discretas (recomendadores) | DQN con embedding de acciones, o IMPALA | Funciona; los adornos importan. |
| RL para LLMs | PPO / GRPO | A nivel de secuencia, no de paso; otra pérdida. |

Las lecciones siguen siendo aplicables. El replay y las target networks aparecen en SAC, TD3, DDPG, SAC-X, el buffer de self-play de AlphaZero y todos los métodos de RL offline. El reward clipping pervive como normalización de la ventaja en PPO. La arquitectura es el plano.

## Publícalo

Guarda como `outputs/skill-dqn-trainer.md`:

```markdown
---
name: dqn-trainer
description: Produce a DQN training config (buffer, target sync, ε schedule, reward clipping) for a discrete-action RL task.
version: 1.0.0
phase: 9
lesson: 5
tags: [rl, dqn, deep-rl]
---

Given a discrete-action environment (observation shape, action count, horizon, reward scale), output:

1. Network. Architecture (MLP / CNN / Transformer), feature dim, depth.
2. Replay buffer. Capacity, minibatch size, warmup size.
3. Target network. Sync strategy (hard every C steps or soft τ).
4. Exploration. ε start / end / schedule length.
5. Loss. Huber vs MSE, gradient clip value, reward clipping rule.
6. Double DQN. On by default unless explicit reason to disable.

Refuse to ship a DQN with no target network, no replay buffer, or ε held at 1. Refuse continuous-action tasks (route to SAC / TD3). Flag any reward range > 10× per-step mean as needing clipping or scale normalization.
```

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Dibuja la curva de retorno por episodio. ¿Cuántos episodios tarda la media móvil en superar -10?
2. **Medio.** Desactiva la target network (usa la red online en ambos lados del objetivo de Bellman). Mide la inestabilidad del entrenamiento — ¿oscila el retorno o diverge?
3. **Difícil.** Añade Double DQN: usa la red online para elegir `argmax a'` y la red target para evaluar. Compara el sesgo de `Q(s_0, best_a)` frente al $V^{\ast}(s_0)$ verdadero tras 1.000 episodios, con y sin Double DQN, en un GridWorld con recompensa ruidosa.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| DQN | "Q-learning profundo" | Q-learning con una función Q neuronal, buffer de replay y target network. |
| Experience replay | "Transiciones barajadas" | Buffer circular muestreado uniformemente en cada paso de gradiente; descorrela los datos. |
| Target network | "Bootstrap congelado" | Copia periódica de Q usada en el objetivo de Bellman; estabiliza el entrenamiento. |
| Tríada mortal | "Por qué diverge el RL" | Aproximación de funciones + bootstrapping + off-policy = sin garantía de convergencia. |
| Double DQN | "Solución al sesgo de maximización" | La red online selecciona la acción, la red target la evalúa. |
| Dueling DQN | "Cabezas de V y A" | Descompone Q = V + A - mean(A); misma salida, mejor flujo de gradiente. |
| Rainbow | "Todos los trucos" | DDQN + PER + dueling + n-step + noisy + distribucional en uno. |
| PER | "Replay priorizado" | Muestrear transiciones proporcionalmente a la magnitud del error TD. |

## Lecturas adicionales

- [Mnih et al. (2013). Playing Atari with Deep Reinforcement Learning](https://arxiv.org/abs/1312.5602) — el paper del workshop de NeurIPS 2013 que dio inicio al RL profundo.
- [Mnih et al. (2015). Human-level control through deep reinforcement learning](https://www.nature.com/articles/nature14236) — el paper de Nature, DQN de 49 juegos.
- [Hasselt, Guez, Silver (2016). Deep Reinforcement Learning with Double Q-learning](https://arxiv.org/abs/1509.06461) — DDQN.
- [Wang et al. (2016). Dueling Network Architectures](https://arxiv.org/abs/1511.06581) — dueling DQN.
- [Hessel et al. (2018). Rainbow: Combining Improvements in Deep RL](https://arxiv.org/abs/1710.02298) — el paper de los trucos apilados.
- [Sutton & Barto (2018). Cap. 9 — On-policy Prediction with Approximation](http://incompleteideas.net/book/RLbook2020.pdf) — el tratamiento de manual de la "tríada mortal" (aproximación de funciones + bootstrapping + off-policy) que la target network y el replay buffer de DQN están diseñados para domar.
- [CleanRL DQN implementation](https://docs.cleanrl.dev/rl-algorithms/dqn/) — DQN de referencia en un solo archivo, usado en estudios de ablación; recomendable leer junto a la versión desde cero de esta lección.