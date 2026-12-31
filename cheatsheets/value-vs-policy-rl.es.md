---
id: value-vs-policy-rl
title: Value Methods against Policy Methods
code: VM
subtitle: Compara Q-learning, SARSA, DQN, REINFORCE, A2C y PPO. Objetivos, parámetros, diagnóstico y soluciones.
hue: 150
sources: phases/09-reinforcement-learning/04-q-learning-sarsa, phases/09-reinforcement-learning/05-dqn, phases/09-reinforcement-learning/06-policy-gradients-reinforce, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c, phases/09-reinforcement-learning/08-ppo
source_hash: 7bd8a51529d66de6
---

## Qué opción elegir
type: tips
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

- Q-learning: entornos tabulares pequeños. Aprende la política óptima directamente.
- SARSA o Expected SARSA: tareas en política donde la seguridad es crítica. Se quedan conservadoras durante la exploración.
- DQN: estado de alta dimensión con acciones discretas. Es el algoritmo fuera de política de referencia.
- REINFORCE: léelo, ejecútalo rara vez. `loss = -advantage * log_prob` es REINFORCE con línea base.
- A2C: entornos paralelos por lotes sobre una GPU. El A2C en GPU supera al A3C en 2026.
- PPO: la opción por defecto para MuJoCo, Atari y RLHF en LLM.
- SAC o TD3: control continuo. DQN no tiene red de política.
- GRPO: LLM de razonamiento. Es una variante de PPO sin crítico.

## Cuatro métodos lado a lado
type: comparison
span: 2
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

| Factor | Q-learning, SARSA | DQN | REINFORCE | A2C, PPO |
|---|---|---|---|---|
| Aprende | Tabla Q | $Q(s, a; \theta)$ neuronal | Política $\pi_\theta(a \mid s)$ | Actor $\pi_\theta$ más crítico $V_\phi(s)$ |
| Elige acciones | ε-voraz sobre Q | ε-voraz sobre Q | Muestrea de $\pi_\theta$ | Muestrea de $\pi_\theta$ |
| Datos | Q-learning fuera de política, SARSA en política | Fuera de política, memoria de repetición | En política, una actualización | A2C una actualización, PPO K épocas |
| Objetivo | $r + \gamma \max_{a'} Q(s', a')$ | Igual, desde la red objetivo $\theta^-$ | Retorno $G_t$ | Ventaja GAE |
| Sesgo y varianza | Sesgo de arranque, varianza baja | El máximo sesga hacia arriba | Insesgado, varianza alta | Sesgo del crítico, varianza mucho menor |
| Acciones continuas | No | No; usa SAC o TD3 | Sí, política gaussiana | Sí, política gaussiana |
| GridWorld de juguete | ~2 000 episodios | ~500 episodios | ~500 episodios con línea base | PPO con ε 0.2, K 4 |

## Bucle de entrenamiento de DQN
type: architecture
from: phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/05-dqn/code/main.py

```arch
node | env | 1,1 | Entorno | GridWorld 4x4 | client
node | buf | 2,1 | Memoria de repetición | capacidad 2000 | store
node | online | 3,1 | Red activa | pesos theta | model
node | target | 3,2 | Red objetivo | copia fija | model
node | loss | 4,1 | train_step | error TD al cuadrado | process
edge | env | buf | transiciones
edge | buf | online | minilote 32
edge | online | env | acción ε-voraz
edge | target | loss | y = r + γ max
edge | online | loss | q[a]
edge | online | target | copia cada 200 pasos
```

## Bucle de entrenamiento de PPO
type: flow
from: phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/08-ppo/code/main.py

1. **Recogida**: recoge N veces T transiciones en N entornos paralelos.
2. **Instantánea**: guarda `log_pi_old` para cada acción en el momento de la recogida.
3. **GAE**: calcula ventajas, congélalas y normaliza por lote.
4. **Épocas**: durante K épocas, revuelve el búfer en minilotes.
5. **Cociente**: `ratio = exp(logp - rec["log_pi_old"])`.
6. **Recorte**: una muestra que pase 1 ± ε en el lado beneficioso recibe gradiente cero.
7. **Pérdidas**: añade el MSE del valor y el bono de entropía. Da el paso de gradiente.
8. **Descartar**: suelta la recogida y toma una nueva.

## Métodos de valor: objetivos TD
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/04-q-learning-sarsa/code/main.py

```python
a = epsilon_greedy(Q, s, rng, epsilon)     # acción de comportamiento
s_next, r, done = step(s, a)
best_next = max(Q[s_next].values())        # Q-learning: máximo voraz
target = r + gamma * best_next
a_next = epsilon_greedy(Q, s_next, rng, epsilon)
target = r + gamma * Q[s_next][a_next]     # SARSA: la siguiente acción tomada
Q[s][a] += alpha * (target - Q[s][a])      # la misma actualización TD para ambos
Q[s][a] += alpha * (r - Q[s][a])           # paso terminal, sin arranque
```

## Métodos de política: gradiente, GAE y recorte
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/06-policy-gradients-reinforce/code/main.py, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/code/main.py, phases/09-reinforcement-learning/08-ppo/code/main.py

```python
G = r + gamma * G                           # retorno acumulado, hacia atrás
grad = (1.0 if i == a else 0.0) - probs[i]  # one-hot menos probabilidades
theta[i][j] += lr * adv * grad * x[j]       # ascenso REINFORCE
delta = traj[t]["r"] + gamma * next_v - traj[t]["v"]  # residuo TD
gae = delta + gamma * lam * gae             # GAE con lam=0.95
ratio = math.exp(logp - rec["log_pi_old"])  # cociente de importancia PPO
clipped = (adv > 0 and ratio > 1 + eps) or (adv < 0 and ratio < 1 - eps)
pg_scale = 0.0                              # muestra recortada, sin gradiente
```

## Tareas en código
type: task-table
from: phases/09-reinforcement-learning/04-q-learning-sarsa/code/main.py, phases/09-reinforcement-learning/05-dqn/code/main.py, phases/09-reinforcement-learning/06-policy-gradients-reinforce/code/main.py, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/code/main.py, phases/09-reinforcement-learning/08-ppo/code/main.py

| Tarea | Código |
|---|---|
| SARSA tabular | `sarsa(episodes, alpha=0.1, gamma=0.99)` |
| Q-learning tabular | `q_learning(episodes, alpha=0.1, gamma=0.99)` |
| Un paso de gradiente DQN | `train_step(online, target, mb, gamma, lr)` |
| Sincronizar la red objetivo | `target = clone(online)` |
| REINFORCE con línea base | `reinforce(episodes, use_baseline=True)` |
| Ventajas GAE | `gae_advantages(traj, gamma=0.99, lam=0.95)` |
| Entrenar A2C | `actor_critic(episodes, lam=0.95)` |
| Actualización PPO con diagnósticos | `mean_kl, clip_frac = ppo_update(...)` |

## Fórmulas clave
type: concepts
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

- **Error TD**: $\delta = r + \gamma V(s') - V(s)$. El error de la diferencia temporal.
- **Objetivo SARSA**: $r + \gamma Q(s', a')$ con la acción tomada a continuación.
- **Pérdida DQN**: $(r + \gamma \max_{a'} Q(s', a'; \theta^-) - Q(s, a; \theta))^2$
- **Double DQN**: $r + \gamma Q(s', \arg\max_{a'} Q(s', a'; \theta); \theta^-)$
- **Gradiente de política**: $\nabla J = \mathbb{E}[G_t \nabla_\theta \log \pi_\theta(a_t \mid s_t)]$
- **Ventaja**: $A = G - \hat{V}(s)$. Misma expectativa, varianza menor.
- **GAE**: $A_t = \sum_l (\gamma \lambda)^l \delta_{t+l}$. λ 0 es TD, λ 1 es MC.
- **Recorte PPO**: $\min(r_t A_t, \mathrm{clip}(r_t, 1-\epsilon, 1+\epsilon) A_t)$

## Solución de problemas
type: troubleshooting
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Los valores Q sobreestiman | El `max` sobre Q ruidoso sesga hacia arriba | Double DQN o Double Q-learning |
| DQN diverge | Tríada letal | Mantén la red objetivo y la memoria de repetición |
| DQN cae en sobreajuste temprano | Gradientes sobre ~20 muestras | Espera unos cuantos miles de transiciones |
| La política deja de explorar | Colapso de entropía | Bono de entropía, `c_e` por encima de 0 |
| El gradiente de política explota | Retornos enormes | Normaliza G a ~N(0, 1) por lote |
| El actor aprende ruido | El crítico aún es aleatorio | Calienta el crítico, baja el LR del actor |
| KL medio de PPO pasa 0.1 | Demasiadas épocas o LR alto | Baja `K_EPOCHS` o `LR` |
| Fracción recortada cerca de 0 | El recorte nunca se dispara | Sube `LR` o `K_EPOCHS` |

## Abreviaturas
type: glossary
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

- **TD**: diferencia temporal. Actualización tras cada paso desde un objetivo de arranque.
- **SARSA**: la terna (s, a, r, s', a'). TD en política.
- **GLIE**: voraz en el límite con exploración infinita. La condición ε.
- **DQN**: Q-learning con una Q neuronal, memoria de repetición y red objetivo.
- **GAE**: estimación generalizada de ventaja. Suma ponderada de ventajas de n pasos.
- **A2C, A3C**: actor-crítico en lote síncrono o con hilos asíncronos.
- **TRPO**: optimización de política por región de confianza. Restricción KL, gradientes conjugados.
- **PPO**: optimización proximal de política. Cociente de importancia con recorte.

## Valores por defecto
type: defaults
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| α y ε tabulares | 0.1 | Fija α en [0.05, 0.3] |
| Descuento γ | 0.99 | Valor por defecto en el código de la lección |
| Sincronía del objetivo DQN | 10,000 | Pasos del entorno Atari |
| λ de GAE | 0.95 | El valor por defecto de 2026 |
| Peso del valor `c_v` | 0.5 | A2C y PPO |
| Peso de entropía `c_e` | 0.01 | A2C y PPO |
| Recorte ε de PPO | 0.2 | 0.1 es tímido, 0.3+ es inestable |
| Épocas PPO K | 10 | Minilotes de 64 |

## Preguntas
type: qa
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md

- **¿Por qué Q-learning es fuera de política?** El `max` asume la política voraz, sea la acción que tome el agente.
- **¿Por qué SARSA es más seguro en el precipicio?** Mete el ruido de exploración en sus valores Q.
- **¿Por qué los métodos de valor flojean en acciones continuas?** El `argmax` sobre un par de 10 dimensiones es difícil.
- **¿Por qué una línea base es insesgada?** La línea base esperada por el gradiente del logaritmo de la política es 0.
- **¿Por qué PPO puede reutilizar una recogida?** El recorte detiene la actualización cuando la política deriva demasiado.
- **¿El error de PPO más común?** Un signo invertido. Minimiza el negativo del sustituto con recorte.