---
id: value-vs-policy-rl
title: Value Methods against Policy Methods
code: VM
subtitle: Q-learning, SARSA, DQN, REINFORCE, A2C and PPO side by side. Targets, defaults, diagnostics and fixes.
hue: 150
sources: phases/09-reinforcement-learning/04-q-learning-sarsa, phases/09-reinforcement-learning/05-dqn, phases/09-reinforcement-learning/06-policy-gradients-reinforce, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c, phases/09-reinforcement-learning/08-ppo
source_hash: 7bd8a51529d66de6
---

## Cuatro métodos lado a lado
type: comparison
span: 2
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

| Factor | Q-learning, SARSA | DQN | REINFORCE | A2C, PPO |
|---|---|---|---|---|
| Aprende | Tabla Q | $Q(s, a; \theta)$ neuronal | Política $\pi_\theta(a \mid s)$ | Actor $\pi_\theta$ más critic $V_\phi(s)$ |
| Elige acciones | ε-greedy sobre Q | ε-greedy sobre Q | Muestrea de $\pi_\theta$ | Muestrea de $\pi_\theta$ |
| Datos | Q-learning off-policy, SARSA on-policy | Off-policy, replay buffer | On-policy, un update | A2C un update, PPO K epochs |
| Target | $r + \gamma \max_{a'} Q(s', a')$ | Igualmente, desde la red target $\theta^-$ | Return $G_t$ | Ventaja GAE |
| Sesgo y varianza | Sesgo de bootstrap, varianza baja | El max sesga hacia arriba | Insesgado, varianza alta | Sesgo del critic, varianza mucho menor |
| Acciones continuas | No | No, vete a SAC o TD3 | Sí, política gaussiana | Sí, política gaussiana |
| GridWorld de juguete | ~2 000 episodios | ~500 episodios | ~500 episodios con baseline | PPO con ε 0.2, K 4 |

## Cuándo usar X
type: tips
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

- Q-learning: entornos tabulares pequeños. Aprende la política óptima directamente.
- SARSA o Expected SARSA: tareas on-policy críticas para la seguridad. Se quedan conservadoras durante la exploración.
- DQN: estado de alta dimensión con acciones discretas. Es el algoritmo off-policy de referencia.
- REINFORCE: léelo, ejecútalo rara vez. `loss = -advantage * log_prob` es REINFORCE con baseline.
- A2C: entornos paralelos en batch sobre una GPU. El A2C en GPU domina al A3C en 2026.
- PPO: el default para MuJoCo, Atari y RLHF en LLMs.
- SAC o TD3: control continuo. DQN no tiene red de política.
- GRPO: LLMs de razonamiento. Es una variante de PPO sin critic.

## Loop de entrenamiento DQN
type: architecture
from: phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/05-dqn/code/main.py

```arch
node | env | 1,1 | Environment | 4x4 GridWorld | client
node | buf | 2,1 | Replay buffer | capacity 2000 | store
node | online | 3,1 | Online net | weights theta | model
node | target | 3,2 | Target net | frozen copy | model
node | loss | 4,1 | train_step | squared TD error | process
edge | env | buf | transitions
edge | buf | online | minibatch 32
edge | online | env | ε-greedy action
edge | target | loss | y = r + γ max
edge | online | loss | q[a]
edge | online | target | clone every 200 steps
```

## Loop de entrenamiento PPO
type: flow
from: phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/08-ppo/code/main.py

1. **Rollout**: recoge N veces T transiciones en N entornos paralelos.
2. **Snapshot**: guarda `log_pi_old` para cada acción en el momento del rollout.
3. **GAE**: calcula ventajas, congélalas, normaliza por batch.
4. **Epochs**: por K epochs, revuelve el buffer en minibatches.
5. **Ratio**: `ratio = exp(logp - rec["log_pi_old"])`.
6. **Clip**: una muestra que pase 1 ± ε en el lado beneficioso recibe gradiente cero.
7. **Losses**: añade el MSE del valor y el bono de entropía. Da el paso de gradiente.
8. **Descartar**: suelta el rollout y recoge uno nuevo.

## Lado de valor: targets TD
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/04-q-learning-sarsa/code/main.py

```python
a = epsilon_greedy(Q, s, rng, epsilon)     # behaviour action
s_next, r, done = step(s, a)
best_next = max(Q[s_next].values())        # Q-learning: greedy max
target = r + gamma * best_next
a_next = epsilon_greedy(Q, s_next, rng, epsilon)
target = r + gamma * Q[s_next][a_next]     # SARSA: the next action taken
Q[s][a] += alpha * (target - Q[s][a])      # same TD update for both
Q[s][a] += alpha * (r - Q[s][a])           # terminal step, no bootstrap
```

## Lado de política: gradiente, GAE, clip
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/06-policy-gradients-reinforce/code/main.py, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/code/main.py, phases/09-reinforcement-learning/08-ppo/code/main.py

```python
G = r + gamma * G                           # reward-to-go, walked backwards
grad = (1.0 if i == a else 0.0) - probs[i]  # onehot minus probs
theta[i][j] += lr * adv * grad * x[j]       # REINFORCE ascent
delta = traj[t]["r"] + gamma * next_v - traj[t]["v"]  # TD residual
gae = delta + gamma * lam * gae             # GAE with lam=0.95
ratio = math.exp(logp - rec["log_pi_old"])  # PPO importance ratio
clipped = (adv > 0 and ratio > 1 + eps) or (adv < 0 and ratio < 1 - eps)
pg_scale = 0.0                              # clipped sample, no gradient
```

## Tareas en código
type: task-table
from: phases/09-reinforcement-learning/04-q-learning-sarsa/code/main.py, phases/09-reinforcement-learning/05-dqn/code/main.py, phases/09-reinforcement-learning/06-policy-gradients-reinforce/code/main.py, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/code/main.py, phases/09-reinforcement-learning/08-ppo/code/main.py

| Tarea | Código |
|---|---|
| SARSA tabular | `sarsa(episodes, alpha=0.1, gamma=0.99)` |
| Q-learning tabular | `q_learning(episodes, alpha=0.1, gamma=0.99)` |
| Un paso de gradiente DQN | `train_step(online, target, mb, gamma, lr)` |
| Sincronizar la red target | `target = clone(online)` |
| REINFORCE con baseline | `reinforce(episodes, use_baseline=True)` |
| Ventajas GAE | `gae_advantages(traj, gamma=0.99, lam=0.95)` |
| Entrenar A2C | `actor_critic(episodes, lam=0.95)` |
| Update PPO con diagnósticos | `mean_kl, clip_frac = ppo_update(...)` |

## Fórmulas clave
type: concepts
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

- **Error TD**: $\delta = r + \gamma V(s') - V(s)$
- **Target SARSA**: $r + \gamma Q(s', a')$ con la acción tomada a continuación.
- **Loss DQN**: $(r + \gamma \max_{a'} Q(s', a'; \theta^-) - Q(s, a; \theta))^2$
- **Double DQN**: $r + \gamma Q(s', \arg\max_{a'} Q(s', a'; \theta); \theta^-)$
- **Policy gradient**: $\nabla J = \mathbb{E}[G_t \nabla_\theta \log \pi_\theta(a_t \mid s_t)]$
- **Ventaja**: $A = G - \hat{V}(s)$. Misma expectativa, varianza menor.
- **GAE**: $A_t = \sum_l (\gamma \lambda)^l \delta_{t+l}$. λ 0 es TD, λ 1 es MC.
- **Clip PPO**: $\min(r_t A_t, \mathrm{clip}(r_t, 1-\epsilon, 1+\epsilon) A_t)$

## Valores por defecto
type: defaults
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| α y ε tabulares | 0.1 | Fija α en [0.05, 0.3] |
| Descuento γ | 0.99 | Default en el código de la lección |
| Sync del target DQN | 10,000 | Pasos del entorno Atari |
| λ de GAE | 0.95 | El default de 2026 |
| Peso del valor `c_v` | 0.5 | A2C y PPO |
| Peso de entropía `c_e` | 0.01 | A2C y PPO |
| Clip ε de PPO | 0.2 | 0.1 es tímido, 0.3+ es inestable |
| Epochs PPO K | 10 | Minibatches de 64 |

## Solución de problemas
type: troubleshooting
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Los valores Q sobreestiman | El `max` sobre Q ruidoso sesga hacia arriba | Double DQN o Double Q-learning |
| DQN diverge | Tríada letal | Mantén la red target y el replay buffer |
| DQN hace overfit temprano | Gradientes sobre ~20 muestras | Espera unas cuantas miles de transiciones |
| La política deja de explorar | Colapso de entropía | Bono de entropía, `c_e` por encima de 0 |
| El policy gradient explota | Returns enormes | Normaliza G a ~N(0, 1) por batch |
| El actor aprende ruido | El critic aún es aleatorio | Calienta el critic, baja el LR del actor |
| KL medio de PPO pasa 0.1 | Demasiados epochs o LR alto | Baja `K_EPOCHS` o `LR` |
| Clip fraction cerca de 0 | El clip nunca dispara | Sube `LR` o `K_EPOCHS` |

## Abreviaturas
type: glossary
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

- **TD**: temporal difference. Update tras cada paso desde un target bootstrap.
- **SARSA**: la terna (s, a, r, s', a'). TD on-policy.
- **GLIE**: Greedy in the Limit with Infinite Exploration. La condición ε.
- **DQN**: Q-learning con una Q neuronal, replay buffer y red target.
- **GAE**: Generalized Advantage Estimation. Suma ponderada de ventajas n-step.
- **A2C, A3C**: actor-critic en batch síncrono, o threaded asíncrono.
- **TRPO**: Trust Region Policy Optimization. Restricción KL, gradientes conjugados.
- **PPO**: Proximal Policy Optimization. Importance ratio con clip.

## Preguntas
type: qa
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md

- **¿Por qué Q-learning es off-policy?** El `max` asume la política greedy, sea la acción que tome el agente.
- **¿Por qué SARSA es más seguro en el precipicio?** Mete el ruido de exploración en sus valores Q.
- **¿Por qué los métodos de valor flojean en acciones continuas?** El `argmax` sobre un par de 10 dimensiones es difícil.
- **¿Por qué un baseline es insesgado?** El baseline esperado por el gradiente del log-policy es 0.
- **¿Por qué PPO puede reusar un rollout?** El clip detiene el update cuando la política deriva demasiado.
- **¿El bug de PPO más común?** Un signo invertido. Minimiza el negativo del surrogate con clip.