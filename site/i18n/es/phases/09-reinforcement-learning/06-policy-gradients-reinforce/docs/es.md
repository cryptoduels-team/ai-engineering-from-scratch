# Gradiente de política — REINFORCE desde cero

> Deja de estimar valor. Parametriza la política directamente, calcula el gradiente del retorno esperado y da pasos cuesta arriba. Williams (1992) lo escribió en un solo teorema. Es la razón por la que existen PPO, GRPO y todos los bucles de RL para LLM.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 3 · 03 (Retropropagación), Fase 9 · 03 (Monte Carlo), Fase 9 · 04 (Aprendizaje TD)
**Tiempo:** ~75 minutos

## El problema

Q-learning y DQN parametrizan la función de *valor*. Eliges acciones mediante `argmax Q`. Eso vale para acciones discretas y estados discretos. Se rompe cuando las acciones son continuas (¿qué significaría `argmax` sobre un torque de 10 dimensiones?) o cuando quieres una política estocástica (`argmax` es determinista por construcción).

Los gradientes de política parametrizan la *política* en su lugar. $\pi_\theta(a \mid s)$ es una red neuronal que produce una distribución sobre las acciones. Muestrea de ella para actuar. Calcula el gradiente del retorno esperado respecto de $\theta$. Da pasos cuesta arriba. Sin `argmax`. Sin recursión de Bellman. Solo ascenso por gradiente sobre $J(\theta) = \mathbb E_{\pi_\theta}[G]$.

El teorema de REINFORCE (Williams 1992) te dice que este gradiente es computable: $\nabla J(\theta) = \mathbb E_\pi[ G \cdot \nabla_\theta \log \pi_\theta(a \mid s) ]$. Ejecuta un episodio. Calcula el retorno. Multiplica por $\nabla \log \pi_\theta(a \mid s)$ en cada paso. Promedia. Ascenso por gradiente. Listo.

Todos los algoritmos de RL para LLM en 2026 — PPO, DPO, GRPO — son un refinamiento de REINFORCE. Entenderlo hasta tenerlo en la punta de los dedos es el prerrequisito para el resto de esta fase, y para la Fase 10 · 07 (implementación de RLHF) y la Fase 10 · 08 (DPO).

## El concepto

![Gradiente de política: política softmax, gradiente de log π y actualización ponderada por el retorno](../assets/policy-gradient.svg)

**El teorema del gradiente de política.** Para cualquier política $\pi_\theta$ parametrizada por $\theta$:

```math
\nabla J(\theta) = \mathbb{E}_{\tau \sim \pi_\theta}[ \sum_{t=0}^{T} G_t \cdot \nabla_\theta \log \pi_\theta(a_t \mid s_t) ]
```

donde $G_t = \sum_{k=t}^{T} \gamma^{k-t} r_{k+1}$ es el retorno descontado desde el paso $t$. La esperanza se toma sobre trayectorias completas $\tau$ muestreadas de $\pi_\theta$.

**La demostración es corta.** Deriva $J(\theta) = \sum_\tau P(\tau; \theta) G(\tau)$ bajo la esperanza. Usa $\nabla P(\tau; \theta) = P(\tau; \theta) \nabla \log P(\tau; \theta)$ (el truco de la derivada logarítmica). Factoriza $\log P(\tau; \theta) = \sum \log \pi_\theta(a_t \mid s_t) + \text{términos del entorno independientes de } \theta$. Los términos del entorno desaparecen. Dos líneas de álgebra te dan el teorema.

**Trucos de reducción de varianza.** El REINFORCE vanilla tiene una varianza asesina — los retornos son ruidosos, $\nabla \log \pi$ es ruidoso, y su producto es muy ruidoso. Dos soluciones estándar:

1. **Resta del baseline.** Sustituye $G_t$ por $G_t - b(s_t)$ para cualquier baseline $b(s_t)$ que no dependa de $a_t$. Sin sesgo porque $\mathbb{E}[b(s_t) \cdot \nabla \log \pi(a_t \mid s_t)] = 0$. Elección típica: $b(s_t) = \hat{V}(s_t)$ aprendido por un crítico → actor-critic (Lección 07).
2. **Reward-to-go.** Sustituye $\sum_t G_t \cdot \nabla \log \pi_\theta(a_t \mid s_t)$ por $\sum_t G_t^{\text{desde } t} \cdot \nabla \log \pi_\theta(a_t \mid s_t)$. Solo importan los retornos futuros para una acción dada — las recompensas pasadas aportan ruido de media cero.

Combinando ambos, obtienes:

```math
\nabla J \approx (1/N) \sum_{i=1}^{N} \sum_{t=0}^{T_i} [ G_t^{(i)} - \hat{V}(s_t^{(i)}) ] \cdot \nabla_\theta \log \pi_\theta(a_t^{(i)} \mid s_t^{(i)})
```

que es REINFORCE con baseline — el ancestro directo de A2C (Lección 07) y PPO (Lección 08).

**Parametrización softmax de la política.** Para acciones discretas, la elección estándar:

```math
\pi_\theta(a \mid s) = \exp(f_\theta(s, a)) / \sum_{a'} \exp(f_\theta(s, a'))
```

donde $f_\theta$ es cualquier red neuronal que produce un score por acción. El gradiente tiene una forma limpia:

```math
\nabla_\theta \log \pi_\theta(a \mid s) = \nabla_\theta f_\theta(s, a) - \sum_{a'} \pi_\theta(a' \mid s) \nabla_\theta f_\theta(s, a')
```

es decir, el score de la acción tomada menos su valor esperado bajo la política.

**Política gaussiana para acciones continuas.** $\pi_\theta(a \mid s) = N(\mu_\theta(s), \sigma_\theta(s))$. $\nabla \log N(a; \mu, \sigma)$ tiene forma cerrada. Eso es todo lo que el SAC de la Fase 9 · 07 necesita.

```figure
policy-gradient-landscape
```

## Constrúyelo

### Paso 1: red de política softmax

```python
def policy_logits(theta, state_features):
    return [dot(theta[a], state_features) for a in range(N_ACTIONS)]

def softmax(logits):
    m = max(logits)
    exps = [exp(l - m) for l in logits]
    Z = sum(exps)
    return [e / Z for e in exps]
```

Usa una política lineal (un vector de pesos por acción) para un entorno tabular. Para Atari, sustitúyela por una CNN y conserva la cabeza softmax.

### Paso 2: muestreo y log-probabilidad

```python
def sample_action(probs, rng):
    x = rng.random()
    cum = 0
    for a, p in enumerate(probs):
        cum += p
        if x <= cum:
            return a
    return len(probs) - 1

def log_prob(probs, a):
    return log(probs[a] + 1e-12)
```

### Paso 3: rollout con los log-probs capturados

```python
def rollout(theta, env, rng, gamma):
    trajectory = []
    s = env.reset()
    while not done:
        logits = policy_logits(theta, s)
        probs = softmax(logits)
        a = sample_action(probs, rng)
        s_next, r, done = env.step(s, a)
        trajectory.append((s, a, r, probs))
        s = s_next
    return trajectory
```

### Paso 4: actualización REINFORCE

```python
def reinforce_step(theta, trajectory, gamma, lr, baseline=0.0):
    returns = compute_returns(trajectory, gamma)
    for (s, a, _, probs), G in zip(trajectory, returns):
        advantage = G - baseline
        grad_log_pi_a = [-p for p in probs]
        grad_log_pi_a[a] += 1.0
        for i in range(N_ACTIONS):
            for j in range(len(s)):
                theta[i][j] += lr * advantage * grad_log_pi_a[i] * s[j]
```

El gradiente $\nabla \log \pi(a \mid s) = e_a - \pi(\cdot \mid s)$ (onehot de $a$ menos las probabilidades) es el corazón de los gradientes de política softmax. Grábatelo en la memoria muscular.

### Paso 5: baselines

Una media móvil de $G$ sobre los episodios recientes es reducción de varianza suficiente para poner en marcha un GridWorld de 4×4; tarda ~500 episodios en converger. Mejora el baseline a un $\hat{V}(s)$ aprendido y obtienes actor-critic.

## Errores comunes

- **Gradientes explosivos.** Los retornos pueden ser enormes. Normaliza siempre $G$ a `~N(0, 1)` en todo el batch antes de multiplicar por $\nabla \log \pi$.
- **Colapso de la entropía.** La política converge demasiado pronto a una acción casi determinista, deja de explorar y se atasca. Solución: añade un bonus de entropía $\beta \cdot H(\pi(\cdot \mid s))$ al objetivo.
- **Varianza alta.** El REINFORCE vanilla necesita miles de episodios. Un baseline de crítico (Lección 07) o la región de confianza de TRPO/PPO (Lección 08) es la solución estándar.
- **Ineficiencia muestral.** On-policy significa que descartas cada transición tras una actualización. Las correcciones off-policy vía muestreo por importancia recuperan datos, a costa de varianza (el ratio de PPO es un peso de IS recortado).
- **Gradientes no estacionarios.** El mismo gradiente de hace 100 episodios usa un $\pi$ antiguo. Los métodos on-policy se actualizan cada pocos rollouts por esta razón.
- **Asignación de crédito.** Sin reward-to-go, las recompensas pasadas aportan ruido. Usa siempre reward-to-go.

## Úsalo

En 2026, REINFORCE rara vez se ejecuta directamente, pero su fórmula de gradiente está en todas partes:

| Caso de uso | Método derivado |
|----------|---------------|
| Control continuo | PPO / SAC con política gaussiana |
| RLHF de LLM | PPO con penalización KL, aplicado sobre una política a nivel de token |
| Razonamiento de LLM (DeepSeek) | GRPO — REINFORCE con baseline relativo al grupo, sin crítico |
| Multiagente | REINFORCE con crítico centralizado (MADDPG, COMA) |
| Robótica con acciones discretas | A2C, A3C, PPO |
| Escenarios solo con preferencias | DPO — REINFORCE reescrito como una pérdida de verosimilitud de preferencias, sin muestreo |

Cuando leas `loss = -advantage * log_prob` en un script de entrenamiento de 2026, eso es REINFORCE con baseline. Artículos enteros (DPO, GRPO, RLOO) son trucos de reducción de varianza construidos sobre esta única línea.

## Publícalo

Guarda como `outputs/skill-policy-gradient-trainer.md`:

```markdown
---
name: policy-gradient-trainer
description: Produce una configuración de entrenamiento REINFORCE / actor-critic / PPO para una tarea dada y diagnostica problemas de varianza.
version: 1.0.0
phase: 9
lesson: 6
tags: [rl, policy-gradient, reinforce]
---

Dado un entorno (acciones discretas / continuas, horizonte, estadísticas de recompensa), produce:

1. Cabeza de política. Softmax (discreta) o gaussiana (continua) con recuento de parámetros.
2. Línea base. Ninguna (vanilla), media móvil, `V̂(s)` aprendido o crítico A2C.
3. Controles de varianza. Recompensa restante activada por defecto, normalización del retorno, valor de recorte de gradientes.
4. Bonificación de entropía. Coeficiente β y calendario de decaimiento.
5. Tamaño de lote. Episodios por actualización; contrato de frescura de los datos on-policy.

Rechaza REINFORCE sin línea base en horizontes > 500 pasos. Rechaza el control de acciones continuas con una cabeza softmax. Señala cualquier ejecución con `β = 0` y entropía observada de la política < 0.1 como colapsada en entropía.
```

## Ejercicios

1. **Fácil.** Implementa REINFORCE en un GridWorld de 4×4 con una política softmax lineal. Entrena durante 1.000 episodios sin baseline. Traza la curva de aprendizaje; mide la varianza (desviación estándar de los retornos).
2. **Medio.** Añade un baseline de media móvil. Entrena de nuevo. Compara la eficiencia muestral y la varianza con la ejecución vanilla. ¿En cuánto reduce el baseline los pasos hasta la convergencia?
3. **Difícil.** Añade un bonus de entropía $\beta \cdot H(\pi)$. Haz un barrido de $\beta \in \lbrace 0, 0.01, 0.1, 1.0 \rbrace$. Traza el retorno final y la entropía de la política. ¿Dónde está el punto óptimo en esta tarea?

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Gradiente de política | «Entrena la política directamente» | $\nabla J(\theta) = \mathbb{E}[G \cdot \nabla \log \pi_\theta(a \mid s)]$; se deriva del truco de la derivada logarítmica |
| REINFORCE | «El algoritmo PG original» | Williams (1992); retornos de Monte Carlo multiplicados por el gradiente del logaritmo de la política |
| Truco de la derivada logarítmica | «Estimador de la función score» | $\nabla P(\tau;\theta) = P(\tau;\theta) \cdot \nabla \log P(\tau;\theta)$; hace tratables los gradientes de esperanzas |
| Baseline | «Reducción de varianza» | Cualquier $b(s)$ restado de $G$; sin sesgo porque $\mathbb{E}[b \cdot \nabla \log \pi] = 0$ |
| Reward-to-go | «Solo cuentan los retornos futuros» | $G_t^{\text{desde } t}$ en lugar del $G_0$ completo; correcto y con menor varianza |
| Bonus de entropía | «Fomenta la exploración» | El término $+\beta \cdot H(\pi(\cdot \mid s))$ impide que la política colapse |
| On-policy | «Entrena con lo que acabas de ver» | La esperanza del gradiente es respecto a la política actual — no se pueden reutilizar los datos antiguos directamente |
| Ventaja (advantage) | «Cuánto mejor que el promedio» | $A(s, a) = G(s, a) - V(s)$; la cantidad con signo que REINFORCE con baseline multiplica |

## Lecturas adicionales

- [Williams (1992). Simple Statistical Gradient-Following Algorithms for Connectionist Reinforcement Learning](https://link.springer.com/article/10.1007/BF00992696) — el artículo original de REINFORCE.
- [Sutton et al. (2000). Policy Gradient Methods for Reinforcement Learning with Function Approximation](https://papers.nips.cc/paper_files/paper/1999/hash/464d828b85b0bed98e80ade0a5c43b0f-Abstract.html) — el teorema moderno del gradiente de política con aproximación de funciones.
- [Sutton & Barto (2018). Ch. 13 — Policy Gradient Methods](http://incompleteideas.net/book/RLbook2020.pdf) — la presentación del libro de texto.
- [OpenAI Spinning Up — VPG / REINFORCE](https://spinningup.openai.com/en/latest/algorithms/vpg.html) — una exposición pedagógica clara, con código en PyTorch.
- [Peters & Schaal (2008). Reinforcement Learning of Motor Skills with Policy Gradients](https://homes.cs.washington.edu/~todorov/courses/amath579/reading/PolicyGradient.pdf) — reducción de varianza y la perspectiva del gradiente natural que conecta REINFORCE con la familia de región de confianza (TRPO, PPO).