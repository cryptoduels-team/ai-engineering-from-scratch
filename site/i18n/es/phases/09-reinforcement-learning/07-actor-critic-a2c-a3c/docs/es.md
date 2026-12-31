# Actor-Critic — A2C y A3C

> REINFORCE es ruidoso. Añade un crítico que aprenda $\hat{V}(s)$, réstalo del retorno, y obtienes una ventaja con el mismo valor esperado pero una varianza mucho menor. Eso es actor-critic. A2C lo ejecuta de forma síncrona; A3C lo ejecuta entre varios hilos. Ambos son el modelo mental de todo método moderno de deep RL.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 9 · 04 (TD Learning), Fase 9 · 06 (REINFORCE)
**Tiempo:** ~75 minutos

## El problema

El REINFORCE básico funciona, pero su varianza es terrible. Los retornos de Monte Carlo $G_t$ pueden oscilar en un factor de 10 entre episodios. Multiplicar ese ruido por $\nabla \log \pi$ y promediar produce un estimador del gradiente que tarda miles de episodios en mover la política la misma distancia que podrías moverla con muchas menos actualizaciones de DQN.

La varianza proviene de usar retornos crudos. Si restas un baseline $b(s_t)$ — cualquier función del estado, incluido un valor aprendido — el valor esperado no cambia y la varianza baja. El mejor baseline tratable es $\hat{V}(s_t)$. Ahora la cantidad que multiplica a $\nabla \log \pi$ es la *ventaja*:

```math
A(s, a) = G - \hat{V}(s)
```

Una acción es buena si produjo un retorno por encima del promedio; mala si queda por debajo. REINFORCE con un crítico aprendido es *actor-critic*. El crítico le da al actor un maestro de baja varianza. Así es todo método de política profunda posterior a 2015 (A2C, A3C, PPO, SAC, IMPALA).

## El concepto

![Actor y crítico: redes de política y valor con el residuo de diferencia temporal como estimación de la ventaja](../assets/actor-critic.svg)

**Dos redes, una pérdida compartida:**

- **Actor** $\pi_\theta(a \mid s)$: la política. Se muestrea para actuar. Se entrena con gradiente de política.
- **Crítico** $V_\phi(s)$: estima el retorno esperado a partir del estado. Se entrena para minimizar $(V_\phi(s) - \text{target})^2$.

**La ventaja.** Dos formas estándar:

- *Ventaja MC:* $A_t = G_t - V_\phi(s_t)$. Sin sesgo, mayor varianza.
- *Ventaja TD:* $A_t = r_{t+1} + \gamma V_\phi(s_{t+1}) - V_\phi(s_t)$. Sesgada (usa $V_\phi$), varianza mucho menor. También llamada *residuo TD* $\delta_t$.

**Ventaja de n pasos.** Interpola entre ambas:

```math
A_t^{(n)} = r_{t+1} + \gamma r_{t+2} + \ldots + \gamma^{n-1} r_{t+n} + \gamma^n V_\phi(s_{t+n}) - V_\phi(s_t)
```

$n = 1$ es TD puro. $n = \infty$ es MC. La mayoría de las implementaciones usan $n = 5$ para Atari y $n = 2048$ para PPO en MuJoCo.

**Generalized Advantage Estimation (GAE).** Schulman et al. (2016) propusieron un promedio ponderado exponencialmente sobre todas las ventajas de n pasos:

```math
A_t^{\text{GAE}} = \sum_{l=0}^{\infty} (\gamma \lambda)^l \delta_{t+l}
```

con $\lambda \in [0, 1]$. $\lambda = 0$ es TD (varianza baja, sesgo alto). $\lambda = 1$ es MC (varianza alta, sin sesgo). $\lambda = 0.95$ es el valor por defecto en 2026 — ajusta hasta que el dial de sesgo/varianza esté donde quieras.

**A2C: synchronous advantage actor-critic.** Recoge $T$ pasos en $N$ entornos paralelos. Calcula las ventajas de cada paso. Actualiza actor y crítico con el batch combinado. Repite. El hermano más simple y escalable de A3C.

**A3C: asynchronous advantage actor-critic.** Mnih et al. (2016). Lanza $N$ hilos trabajadores, cada uno ejecutando su propio entorno. Cada trabajador calcula gradientes localmente sobre su propio rollout y luego los aplica de forma asíncrona a un servidor de parámetros compartido. No hace falta replay buffer — los trabajadores se descorrelacionan al ejecutar trayectorias distintas. A3C demostró que se podía entrenar en CPUs a escala. En 2026, el A2C basado en GPU (entornos paralelos en batch) domina porque las GPUs quieren batches grandes.

**La pérdida combinada.**

```math
L(\theta, \phi) = -\mathbb{E}[ A_t \cdot \log \pi_\theta(a_t \mid s_t) ] + c_v \cdot \mathbb{E}[(V_\phi(s_t) - G_t)^2] - c_e \cdot \mathbb{E}[H(\pi_\theta(\cdot \mid s_t))]
```

Tres términos: pérdida de gradiente de política, regresión de valor y bonus de entropía. `c_v ~ 0.5`, `c_e ~ 0.01` son puntos de partida canónicos.

```figure
actor-critic
```

## Constrúyelo

### Paso 1: un crítico

Crítico lineal $V_\phi(s) = w \cdot \text{features}(s)$ actualizado con MSE:

```python
def critic_update(w, x, target, lr):
    v_hat = dot(w, x)
    err = target - v_hat
    for j in range(len(w)):
        w[j] += lr * err * x[j]
    return v_hat
```

En un entorno tabular, el crítico converge en unos cientos de episodios. En Atari, reemplaza el crítico lineal por un tronco CNN compartido + una cabeza de valor.

### Paso 2: ventaja de n pasos

Dado un rollout de longitud $T$ y un $V(s_T)$ final calculado por bootstrapping:

```python
def compute_advantages(rewards, values, gamma=0.99, lam=0.95, last_value=0.0):
    advantages = [0.0] * len(rewards)
    gae = 0.0
    for t in reversed(range(len(rewards))):
        next_v = values[t + 1] if t + 1 < len(values) else last_value
        delta = rewards[t] + gamma * next_v - values[t]
        gae = delta + gamma * lam * gae
        advantages[t] = gae
    returns = [a + v for a, v in zip(advantages, values)]
    return advantages, returns
```

`returns` es el objetivo del crítico. `advantages` es lo que multiplica a $\nabla \log \pi$.

### Paso 3: actualización combinada

```python
for step_i, (x, a, _r, probs) in enumerate(traj):
    adv = advantages[step_i]
    target_v = returns[step_i]

    # critic
    critic_update(w, x, target_v, lr_v)

    # actor
    for i in range(N_ACTIONS):
        grad_logpi = (1.0 if i == a else 0.0) - probs[i]
        for j in range(N_FEAT):
            theta[i][j] += lr_a * adv * grad_logpi * x[j]
```

On-policy, un rollout por actualización, tasas de aprendizaje separadas para actor y crítico.

### Paso 4: paralelización (A3C vs A2C)

- **A3C:** lanza $N$ hilos. Cada uno ejecuta su propio entorno y su propio forward pass. Periódicamente envían actualizaciones de gradiente a un maestro compartido. Sin locks en el maestro — las condiciones de carrera están bien, solo añaden ruido.
- **A2C:** ejecuta $N$ instancias de entorno en un solo proceso, apila las observaciones en un batch `[N, obs_dim]`, forward pass en batch, backward pass en batch. Mayor utilización de GPU, determinista, más fácil de razonar. La opción por defecto en 2026.

Nuestro código de juguete es de un solo hilo por claridad; reescribirlo como A2C en batch son tres líneas de numpy.

## Errores comunes

- **Sesgo del crítico antes del gradiente del actor.** Si el crítico es aleatorio, su baseline no aporta información y estás entrenando con ruido puro. Calienta el crítico unos cientos de pasos antes de activar el gradiente de política, o usa una tasa de aprendizaje lenta para el actor.
- **Normalización de la ventaja.** Normaliza las ventajas a media cero/desviación estándar unitaria por batch. Estabiliza el entrenamiento enormemente a un costo casi nulo.
- **Tronco compartido.** Usa un extractor de características compartido para actor y crítico con entradas de imagen. Cabezas separadas. Las características compartidas se benefician de ambas pérdidas.
- **Contrato on-policy.** A2C reutiliza los datos exactamente para una actualización. Si usas más, tu gradiente queda sesgado (la corrección de importance sampling es lo que añade PPO).
- **Colapso de entropía.** Sin $c_e > 0$, la política se vuelve casi determinista en unos cientos de actualizaciones y deja de explorar.
- **Escala de la recompensa.** Las magnitudes de la ventaja dependen de la escala de la recompensa. Normaliza las recompensas (p. ej., dividiendo por una desviación estándar móvil) para tener magnitudes de gradiente consistentes entre tareas.

## Úsalo

A2C/A3C rara vez son la elección final en 2026, pero son la arquitectura que todo lo posterior refina:

| Método | Relación con A2C |
|--------|----------------|
| PPO | A2C + ratio de importancia recortado para actualizaciones de múltiples épocas |
| IMPALA | A3C + corrección off-policy con V-trace |
| SAC (Fase 9 · 07) | A2C off-policy con un crítico de valor suave (lección siguiente) |
| GRPO (Fase 9 · 12) | A2C sin el crítico — ventaja relativa al grupo |
| DPO | A2C colapsado en una pérdida de ranking de preferencias, sin muestreo |
| AlphaStar / OpenAI Five | A2C con entrenamiento de liga + preentrenamiento por imitación |

Si ves «ventaja» en un paper de 2026, piensa en actor-critic.

## A producción

Guarda como `outputs/skill-actor-critic-trainer.md`:

```markdown
---
name: actor-critic-trainer
description: Produce una configuración A2C / A3C / GAE para un entorno dado, con la estimación de ventajas y los pesos de pérdida especificados.
version: 1.0.0
phase: 9
lesson: 7
tags: [rl, actor-critic, gae]
---

Dados un entorno y un presupuesto de cómputo, produce:

1. Paralelismo. A2C (por lotes en GPU) frente a A3C (asíncrono en CPU) y el número de trabajadores.
2. Longitud del rollout T. Pasos por entorno y por actualización.
3. Estimador de ventaja. n pasos o GAE(λ); especifica λ.
4. Pesos de pérdida. `c_v` (valor), `c_e` (entropía), recorte de gradientes.
5. Tasas de aprendizaje. Actor y crítico (separadas si se usan).

Rechaza A2C con un solo trabajador en entornos con horizonte > 1000 (demasiado on-policy, demasiado lento). Rechaza entregar sin normalización de ventajas. Señala cualquier ejecución con `c_e = 0` y entropía observada < 0.1 como colapsada en entropía.
```

## Ejercicios

1. **Fácil.** Entrena actor-critic con ventaja MC $(G_t - V(s_t))$ en un GridWorld de 4×4. Compara la eficiencia muestral con el REINFORCE-con-baseline-de-media-móvil de la Lección 06.
2. **Medio.** Cambia a la ventaja de residuo TD $(r + \gamma V(s') - V(s))$. Mide la varianza de los batches de ventajas. ¿Cuánto baja?
3. **Difícil.** Implementa GAE(λ). Haz un barrido de $\lambda \in \lbrace 0, 0.5, 0.9, 0.95, 1.0 \rbrace$. Grafica el retorno final vs la eficiencia muestral. ¿Dónde está el punto óptimo de sesgo/varianza para esta tarea?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Actor | «La red de política» | $\pi_\theta(a \mid s)$, actualizada por gradiente de política. |
| Crítico | «La red de valor» | $V_\phi(s)$, actualizada por regresión MSE a retornos / objetivos TD. |
| Ventaja | «Cuánto mejor que el promedio» | $A(s, a) = Q(s, a) - V(s)$ o sus estimadores. Multiplicador de $\nabla \log \pi$. |
| Residuo TD | «δ» | $\delta_t = r + \gamma V(s') - V(s)$; estimación de la ventaja a un paso. |
| GAE | «La perilla de interpolación» | Suma ponderada exponencialmente de ventajas de n pasos, parametrizada por $\lambda$. |
| A2C | «Actor-critic síncrono» | En batch entre entornos; un paso de gradiente por rollout. |
| A3C | «Actor-critic asíncrono» | Hilos trabajadores que envían gradientes a un servidor de parámetros compartido. El paper original; menos común en 2026. |
| Bootstrap | «Usar V en el horizonte» | Trunca el rollout y añade $\gamma^n V(s_{t+n})$ para cerrar la suma. |

## Lecturas adicionales

- [Mnih et al. (2016). Asynchronous Methods for Deep Reinforcement Learning](https://arxiv.org/abs/1602.01783) — A3C, el paper original de actor-critic asíncrono.
- [Schulman et al. (2016). High-Dimensional Continuous Control Using Generalized Advantage Estimation](https://arxiv.org/abs/1506.02438) — GAE.
- [Sutton & Barto (2018). Cap. 13 — Actor-Critic Methods](http://incompleteideas.net/book/RLbook2020.pdf) — fundamentos; combínalo con el Cap. 9 sobre aproximación de funciones cuando el crítico sea una red neuronal.
- [Espeholt et al. (2018). IMPALA](https://arxiv.org/abs/1802.01561) — actor-critic distribuido escalable con corrección off-policy V-trace.
- [OpenAI Baselines / Stable-Baselines3](https://stable-baselines3.readthedocs.io/) — implementaciones de A2C/PPO de producción que vale la pena leer.
- [Konda & Tsitsiklis (2000). Actor-Critic Algorithms](https://papers.nips.cc/paper/1786-actor-critic-algorithms) — el resultado de convergencia fundacional para la descomposición actor-critic de dos escalas temporales.