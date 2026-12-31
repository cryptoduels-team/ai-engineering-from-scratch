---
id: reinforcement-learning
title: Reinforcement Learning
code: RL
subtitle: MDP, métodos de valor, gradientes de política, PPO, RLHF y GRPO. Fórmulas, actualizaciones y diagnóstico de la fase 9.
hue: 75
sources: phases/09-reinforcement-learning/01-mdps-states-actions-rewards, phases/09-reinforcement-learning/02-dynamic-programming, phases/09-reinforcement-learning/03-monte-carlo-methods, phases/09-reinforcement-learning/04-q-learning-sarsa, phases/09-reinforcement-learning/05-dqn, phases/09-reinforcement-learning/06-policy-gradients-reinforce, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c, phases/09-reinforcement-learning/08-ppo, phases/09-reinforcement-learning/09-reward-modeling-rlhf, phases/09-reinforcement-learning/12-rl-for-games
source_hash: a115ea75e61f42aa
---

## Bucle de entrenamiento PPO
type: architecture
from: phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/08-ppo/code/main.py, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md

```arch
node | envs | 1,1 | N entornos paralelos | T pasos cada uno
node | actor | 2,1 | Actor | política softmax
node | buf | 1,2 | Búfer de rollout | s, a, r, log_pi_old
node | critic | 2,2 | Crítico | v_old por estado
node | gae | 1,3 | GAE | ventajas, retornos
node | clip | 2,3 | Objetivo recortado | K épocas, minibatches
node | diag | 1,4 | Diagnóstico | KL medio, fracción de clipping
edge | actor | envs | acción
edge | envs | buf | transición
edge | critic | buf | valor
edge | buf | gae |
edge | gae | clip | ventaja
edge | clip | actor | actualización
edge | clip | diag |
```

## RLHF en tres etapas
type: flow
from: phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md

1. **SFT**: ajuste fino del modelo base con demostraciones humanas.
2. **Datos de preferencia**: recolecta filas de prompt, elegido y rechazado.
3. **Modelo de recompensa**: entrena una cabeza escalar sobre el modelo SFT con la pérdida de Bradley-Terry.
4. **Política y referencia**: inicia la política desde SFT. Congela una copia como referencia.
5. **Recompensa**: puntaje del RM menos $\beta$ veces la KL contra la referencia.
6. **PPO**: actualiza la política a nivel de token contra esa recompensa.
7. **Monitoriza**: vigila la KL media. Pasados unos 5 a 10, empieza la deriva o el reward hacking.

## Fórmulas de valor
type: concepts
from: phases/09-reinforcement-learning/01-mdps-states-actions-rewards/docs/en.md, phases/09-reinforcement-learning/02-dynamic-programming/docs/en.md, phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md

- **MDP**: la tupla $(S, A, P, R, \gamma)$ con la propiedad markoviana.
- **Retorno**: $G_t = r_t + \gamma r_{t+1} + \gamma^2 r_{t+2} + \ldots$
- **V de Bellman**: $V^\pi(s) = \sum_a \pi(a \mid s) \sum_{s', r} P(s', r \mid s, a) [r + \gamma V^\pi(s')]$
- **Iteración de valor**: $V(s) \leftarrow \max_a \sum_{s',r} P(s',r \mid s,a) [r + \gamma V(s')]$
- **TD(0)**: $V(s) \leftarrow V(s) + \alpha [r + \gamma V(s') - V(s)]$
- **Q-learning**: $Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma \max_{a'} Q(s', a') - Q(s, a)]$
- **SARSA**: $Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma Q(s', a') - Q(s, a)]$
- **Pérdida DQN**: $(r + \gamma \max_{a'} Q(s', a'; \theta^-) - Q(s, a; \theta))^2$ sobre muestras de replay.

## Fórmulas de política
type: concepts
from: phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/09-reinforcement-learning/12-rl-for-games/docs/en.md

- **Gradiente de política**: $\nabla J(\theta) = \mathbb{E}[ \sum_t G_t \cdot \nabla_\theta \log \pi_\theta(a_t \mid s_t) ]$
- **Advantage TD**: $\delta_t = r_{t+1} + \gamma V(s_{t+1}) - V(s_t)$
- **GAE**: $A_t^{\text{GAE}} = \sum_{l=0}^{\infty} (\gamma \lambda)^l \delta_{t+l}$
- **Ratio PPO**: $r_t(\theta) = \pi_\theta(a_t \mid s_t) / \pi_{\theta_{\text{old}}}(a_t \mid s_t)$
- **Recorte PPO**: $\mathbb{E}_t [ \min( r_t A_t, \mathop{\mathrm{clip}}(r_t, 1-\epsilon, 1+\epsilon) A_t ) ]$
- **Bradley-Terry**: $L(\phi) = -\mathbb{E}[ \log \sigma(R_\phi(x, y_+) - R_\phi(x, y_-)) ]$
- **Recompensa RLHF**: $R_\phi(x, y) - \beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{ref}})$
- **Advantage GRPO**: $A_i = (r_i - \text{mean}_r) / \text{std}_r$ sobre $G$ muestras de un prompt.

## Elegir un método
type: command-table
from: phases/09-reinforcement-learning/02-dynamic-programming/docs/en.md, phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/09-reinforcement-learning/12-rl-for-games/docs/en.md

| Situación | Método |
|---|---|
| MDP tabular pequeño, modelo conocido | iteración de valor o de política |
| MDP tabular pequeño, solo muestras | Q-learning |
| On-policy, crítico para seguridad | SARSA o Expected SARSA |
| Estado de alta dimensión, acciones discretas | DQN, con Double DQN en producción |
| Control continuo | PPO con política gaussiana, o SAC y TD3 |
| Alineación de LLM desde preferencias | DPO primero, RLHF-PPO con penalización KL |
| Razonamiento matemático y de código en LLM | GRPO con recompensa de un verificador |
| Juegos de tablero de dos jugadores | AlphaZero o MuZero |

## Líneas de actualización
type: task-table
from: phases/09-reinforcement-learning/03-monte-carlo-methods/docs/en.md, phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/09-reinforcement-learning/12-rl-for-games/docs/en.md

| Tarea | Código |
|---|---|
| Retorno, barrido inverso | `G = r + gamma * G` |
| Explorar con epsilon greedy | `if random() < epsilon: return choice(ACTIONS)` |
| Objetivo de Q-learning | `target = r + (gamma * max(Q[s_next].values()) if not done else 0.0)` |
| Objetivo de SARSA | `target = r + (gamma * Q[s_next][a_next] if not done else 0.0)` |
| Paso TD | `Q[s][a] += alpha * (target - Q[s][a])` |
| Sincronizar red objetivo DQN | `if steps % sync_every == 0: target = copy(online)` |
| Recompensa RLHF con KL | `reward = dot(w, bag([token])) - beta * kl(probs, probs_ref)` |
| Ventaja de grupo GRPO | `advs = [(r - mean_r) / std_r for r in rewards]` |

## Actualización con recorte de PPO
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/08-ppo/code/main.py

```python
for rec, adv in zip(mb, adv_norm):                 # ventajas normalizadas por minilote
    x = rec["x"]
    probs = softmax(logits(theta, x))              # política actual
    logp = math.log(max(probs[rec["a"]], 1e-12))
    ratio = math.exp(logp - rec["log_pi_old"])     # probabilidad nueva sobre vieja
    clipped = (adv > 0 and ratio > 1 + eps) or (adv < 0 and ratio < 1 - eps)
    pg_scale = 0.0 if clipped else ratio * adv     # recortado significa gradiente cero
    for action in range(N_ACTIONS):
        grad_logpi = (1.0 if action == rec["a"] else 0.0) - probs[action]
        for j in range(N_FEAT):
            theta[action][j] += lr_a * pg_scale * grad_logpi * x[j]
    err = rec["ret"] - value(w, x)                 # error del crítico
    for j in range(N_FEAT):
        w[j] += lr_v * err * x[j]                  # paso del crítico
```

## Valores por defecto y números
type: defaults
from: phases/09-reinforcement-learning/01-mdps-states-actions-rewards/docs/en.md, phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/09-reinforcement-learning/12-rl-for-games/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Descuento $\gamma$ | 0.99 | horizonte de unos $1 / (1 - \gamma)$, o sea 100 pasos |
| $\alpha$ y $\epsilon$ tabulares | 0.1 | Q-learning y SARSA en el GridWorld 4x4 |
| Recorte PPO $\epsilon$ | 0.2 | 0.1 es demasiado tímido, 0.3 y más es inestable |
| Coeficiente de valor $c_v$ | 0.5 | PPO y A2C |
| Coeficiente de entropía $c_e$ | 0.01 | PPO y A2C |
| GAE $\lambda$ | 0.95 | 0 es TD, 1 es MC |
| KL RLHF $\beta$ | 0.01-0.05 | mantiene la política cerca de SFT |
| Tamaño de grupo GRPO $G$ | 8 | de 8 a 64 es estándar, menos de 4 es ruidoso |

## Solución de problemas
type: troubleshooting
from: phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| KL media por encima de 0.1 | la política deriva lejos de la política vieja | reduce `K_EPOCHS` o `LR` |
| Fracción de recorte cerca de 0 | el recorte nunca se activa | sube `LR` o `K_EPOCHS` |
| Fracción de recorte 0.5 o más | sobreajuste al rollout | baja `LR` o `K_EPOCHS` |
| La recompensa sube, la evaluación humana baja | reward hacking del RM | para temprano, sube $\beta$, amplía los datos del RM |
| Las respuestas se alargan | el RM premia la longitud | recompensa normalizada por longitud |
| Valores Q demasiado altos | sesgo de máximo sobre Q ruidosa | Double DQN |
| DQN diverge | la tríada mortal | mantén la red objetivo y el replay buffer |
| La política deja de explorar | colapso de entropía | bonus de entropía con $c_e > 0$ |

## Abreviaturas
type: glossary
from: phases/09-reinforcement-learning/01-mdps-states-actions-rewards/docs/en.md, phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/09-reinforcement-learning/12-rl-for-games/docs/en.md

- **MDP**: Proceso de decisión de Markov. Estados, acciones, transiciones, recompensas, descuento.
- **TD**: Diferencia temporal. Actualización desde un objetivo de un paso.
- **DQN**: Deep Q-Network. Q-learning con replay, red objetivo y recorte de recompensa.
- **A2C**: Advantage Actor-Critic. Entornos paralelos en lote síncrono.
- **GAE**: Generalized Advantage Estimation. Suma ponderada de residuales TD.
- **PPO**: Proximal Policy Optimization. Ratio de importancia recortado, muchas épocas.
- **RLHF**: Reinforcement Learning from Human Feedback. SFT, luego RM, luego PPO.
- **GRPO**: Group Relative Policy Optimization. Variante de PPO sin crítico.

## Preguntas
type: qa
from: phases/09-reinforcement-learning/03-monte-carlo-methods/docs/en.md, phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md, phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/09-reinforcement-learning/12-rl-for-games/docs/en.md

- **¿On-policy u off-policy?** On-policy aprende de sus propios datos. Off-policy aprende de datos de otra política.
- **¿Q-learning o SARSA?** Q-learning hace bootstrap sobre el máximo. SARSA usa la acción siguiente que toma y es más cautelosa.
- **¿Por qué restar una línea base?** Mantiene el gradiente sin sesgo y recorta la varianza.
- **¿Por qué la KL en RLHF?** Mantiene la política cerca de los datos donde se entrenó el RM.
- **¿Por qué GRPO para razonamiento?** Sin red de valor, la mitad de memoria. La normalización por prompt encaja con recompensas dispersas.

## Consejos
type: tips
from: phases/09-reinforcement-learning/01-mdps-states-actions-rewards/docs/en.md, phases/09-reinforcement-learning/02-dynamic-programming/docs/en.md, phases/09-reinforcement-learning/05-dqn/docs/en.md, phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md, phases/09-reinforcement-learning/08-ppo/docs/en.md

- Escribe las cinco tuplas del MDP antes de escribir un bucle de entrenamiento.
- Comprueba un agente tabular contra el valor DP $V^{\ast}$.
- Decae $\epsilon$ de 1.0 a 0.01 durante el primer 10% del entrenamiento.
- Normaliza las ventajas por lote a media cero y desvío unitario.
- Calcula el ratio como exp(log_new menos log_old) por estabilidad numérica.
- Arranca PPO con $K = 10$ épocas y minibatches de 64.