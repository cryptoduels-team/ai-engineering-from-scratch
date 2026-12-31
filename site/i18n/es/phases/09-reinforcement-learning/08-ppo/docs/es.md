# Proximal Policy Optimization (PPO)

> A2C descarta cada rollout después de una sola actualización. PPO envuelve el gradiente de política en una razón de importancia recortada para que puedas hacer 10+ épocas sobre los mismos datos sin que la política explote. Schulman et al. (2017). Sigue siendo el algoritmo de gradiente de política por defecto en 2026.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 9 · 06 (REINFORCE), Fase 9 · 07 (Actor-Critic)
**Tiempo:** ~75 minutos

## El problema

A2C (Lección 07) es on-policy: el gradiente $\mathbb E_{\pi_\theta}[A \cdot \nabla \log \pi_\theta]$ requiere datos muestreados de la *actual* $\pi_\theta$. Das una actualización y $\pi_\theta$ cambia; los datos que usaste ahora son off-policy. Reutilízalos y tu gradiente queda sesgado.

Los rollouts son caros. En Atari, un rollout a través de 8 entornos × 128 pasos = 1024 transiciones y una docena de segundos de tiempo de entorno. Tirar eso a la basura tras un solo paso de gradiente es un desperdicio.

Trust Region Policy Optimization (TRPO, Schulman 2015) fue la primera solución: restringir cada actualización de modo que la divergencia KL entre la política vieja y la nueva se mantenga por debajo de $\delta$. Limpio en teoría, pero requiere resolver un problema por gradiente conjugado en cada actualización. Nadie ejecuta TRPO en 2026.

PPO (Schulman et al. 2017) reemplaza la restricción dura de región de confianza con un objetivo recortado sencillo. Una línea de código extra. Diez épocas por rollout. Sin gradientes conjugados. Garantías teóricas suficientemente buenas. Nueve años después sigue siendo el algoritmo de gradiente de política por defecto para todo, desde MuJoCo hasta RLHF.

## El concepto

![Objetivo sustituto de PPO con recorte del cociente en 1 ± ε](../assets/ppo.svg)

**La razón de importancia.**

```math
r_t(\theta) = \frac{\pi_\theta(a_t \mid s_t)}{\pi_{\theta_{\text{old}}}(a_t \mid s_t)}
```

Este es el cociente de verosimilitud de la política nueva frente a la política que recolectó los datos. $r_t = 1$ significa ningún cambio. $r_t = 2$ significa que la política nueva tiene el doble de probabilidad de tomar $a_t$ que la vieja.

**El surrogate recortado.**

```math
L^{\text{CLIP}}(\theta) = \mathbb{E}_t \left[ \min\left( r_t(\theta) A_t, \mathop{\mathrm{clip}}(r_t(\theta), 1-\epsilon, 1+\epsilon) A_t \right) \right]
```

Dos términos:

- Si la ventaja $A_t > 0$ y el ratio intenta crecer más allá de $1 + \epsilon$, el clip aplana el gradiente — no empujes una acción buena más de $+\epsilon$ por encima de la probabilidad vieja.
- Si la ventaja $A_t < 0$ y el ratio intenta caer por debajo de $1 - \epsilon$ (es decir, haríamos una acción mala mucho menos probable de lo que la política vieja la hacía), el clip aplana el gradiente: no empujes una acción mala más de $-\epsilon$ por debajo de la probabilidad vieja.

El `min` cubre la otra dirección: si el ratio se ha movido en la dirección *beneficiosa*, sigues teniendo el gradiente (sin clipping en el lado que te perjudicaría).

Típico: $\epsilon = 0.2$. Grafica el objetivo como función de $r_t$: una función lineal por tramos con un techo plano en el "lado bueno" y un piso plano en el "lado malo".

**La pérdida completa de PPO.**

```math
L(\theta, \phi) = L^{\text{CLIP}}(\theta) - c_v \cdot (V_\phi(s_t) - V_t^{\text{target}})^2 + c_e \cdot H(\pi_\theta(\cdot \mid s_t))
```

La misma estructura actor-crítico que A2C. Tres coeficientes, normalmente $c_v = 0.5$, $c_e = 0.01$, $\epsilon = 0.2$.

**El bucle de entrenamiento.**

1. Recolecta $N \times T$ transiciones a través de $N$ entornos paralelos durante $T$ pasos cada uno.
2. Calcula las ventajas (GAE) y congélalas como constantes.
3. Congela $\pi_{\theta_{\text{old}}}$ como instantánea del $\pi_\theta$ actual.
4. Durante $K$ épocas, para cada minibatch de `(s, a, A, V_target, log π_old(a|s))`:
   - Calcula $r_t(\theta) = \exp(\log \pi_\theta(a \mid s) - \log \pi_{\text{old}}(a \mid s))$.
   - Aplica $L^{\text{CLIP}}$ + pérdida de valor + entropía.
   - Paso de gradiente.
5. Descarta el rollout. Vuelve al paso 1.

$K = 10$ y minibatches de 64 es un conjunto estándar de hiperparámetros. PPO es robusto: los números exactos rara vez importan dentro de un ±50%.

**Variante con penalización KL.** El artículo original propuso una alternativa usando una penalización KL adaptativa: $L = L^{\text{PG}} - \beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{old}})$ con $\beta$ ajustado según el KL observado. La versión con clipping terminó dominando; la variante KL sobrevive en RLHF (donde el KL respecto a la política de referencia es una restricción separada que, de todos modos, siempre quieres).

```figure
ppo-clip
```

## Constrúyelo

### Paso 1: captura `log π_old(a | s)` en el momento del rollout

```python
for step in range(T):
    probs = softmax(logits(theta, state_features(s)))
    a = sample(probs, rng)
    s_next, r, done = env.step(s, a)
    buffer.append({
        "s": s, "a": a, "r": r, "done": done,
        "v_old": value(w, state_features(s)),
        "log_pi_old": log(probs[a] + 1e-12),
    })
    s = s_next
```

La instantánea se toma una sola vez, en el momento del rollout. No cambia durante las épocas de actualización.

### Paso 2: calcula las ventajas con GAE (Lección 07)

Igual que A2C. Normaliza sobre el batch.

### Paso 3: actualización con el surrogate recortado

```python
for _ in range(K_EPOCHS):
    for mb in minibatches(buffer, size=64):
        for rec in mb:
            x = state_features(rec["s"])
            probs = softmax(logits(theta, x))
            logp = log(probs[rec["a"]] + 1e-12)
            ratio = exp(logp - rec["log_pi_old"])
            adv = rec["advantage"]
            surrogate = min(
                ratio * adv,
                clamp(ratio, 1 - EPS, 1 + EPS) * adv,
            )
            # aplica la retropropagación al negativo del objetivo sustituto, suma la pérdida de valor y resta la entropía
            grad_logpi = onehot(rec["a"]) - probs
            if (adv > 0 and ratio >= 1 + EPS) or (adv < 0 and ratio <= 1 - EPS):
                pg_grad = 0.0  # clipped
            else:
                pg_grad = ratio * adv
            for i in range(N_ACTIONS):
                for j in range(N_FEAT):
                    theta[i][j] += LR * pg_grad * grad_logpi[i] * x[j]
```

El patrón "clipped → gradiente cero" es el corazón de PPO. Si la política nueva ya se desvió demasiado en la dirección beneficiosa, la actualización se detiene.

### Paso 4: valor y entropía

Añade el MSE estándar al objetivo del crítico y un bono de entropía en el actor, igual que en A2C.

### Paso 5: diagnósticos

Tres cosas que vigilar en cada actualización:

- **KL medio** $\mathbb{E}[\log \pi_{\text{old}} - \log \pi_\theta]$. Debería mantenerse en `[0, 0.02]`. Si se dispara más allá de `0.1`, reduce `K_EPOCHS` o `LR`.
- **Fracción de clip** — la fracción de muestras cuyo ratio queda fuera de $[1-\epsilon, 1+\epsilon]$. Debería ser `~0.1-0.3`. Si `~0`, el clip nunca se activa → sube `LR` o `K_EPOCHS`. Si `~0.5+`, estás sobreajustando el rollout → bájalos.
- **Varianza explicada** $1 - \text{Var}(V_{\text{target}} - V_{\text{pred}}) / \text{Var}(V_{\text{target}})$. Métrica de calidad del crítico. Debería subir hacia 1 a medida que el crítico aprende.

## Errores comunes

- **Coeficiente de clip mal ajustado.** $\epsilon = 0.2$ es el estándar de facto. Pasar a `0.1` hace las actualizaciones demasiado tímidas; `0.3+` invita a la inestabilidad.
- **Demasiadas épocas.** $K > 20$ desestabiliza con frecuencia porque la política se aleja mucho de $\pi_{\text{old}}$. Limita las épocas, especialmente con redes grandes.
- **Sin normalización de recompensas.** Las escalas de recompensa grandes se comen el rango del clip. Normaliza las recompensas (std móvil) antes de calcular las ventajas.
- **Olvidar la normalización de las ventajas.** La normalización por batch (media cero, desviación estándar uno) es lo estándar. Omitirla arruina PPO en la mayoría de los benchmarks.
- **Tasa de aprendizaje sin decaimiento.** PPO se beneficia de un decaimiento lineal del LR hasta cero. Un LR constante suele ser peor.
- **Errores en el cálculo de la razón de importancia.** Siempre `exp(log_new - log_old)` por estabilidad numérica, no `new / old`.
- **Signo del gradiente equivocado.** Maximizar el surrogate = *minimizar* $-L^{\text{CLIP}}$. Un signo invertido es el bug más común de PPO.

## Úsalo

PPO es el algoritmo de RL por defecto en 2026 en un número sorprendente de dominios:

| Caso de uso | Variante de PPO |
|----------|-------------|
| MuJoCo / control de robótica | PPO con política gaussiana, GAE(0.95) |
| Atari / juegos discretos | PPO con política categórica, rollouts deslizantes de 128 pasos |
| RLHF para LLMs | PPO con penalización KL al modelo de referencia, recompensa del RM al final de la respuesta |
| Agentes de juego a gran escala | IMPALA + PPO (AlphaStar, OpenAI Five) |
| LLMs de razonamiento | GRPO (Lección 12) — variante de PPO sin crítico |
| Datos solo de preferencias | DPO — colapso en forma cerrada de PPO+KL, sin muestreo en línea |

La *forma de la pérdida* de PPO — surrogate recortado + valor + entropía — es el andamiaje de DPO, GRPO y casi todos los pipelines de RLHF.

## Envíalo a producción

Guarda como `outputs/skill-ppo-trainer.md`:

```markdown
---
name: ppo-trainer
description: Produce una configuración de entrenamiento PPO y un plan de diagnóstico para un entorno dado.
version: 1.0.0
phase: 9
lesson: 8
tags: [rl, ppo, policy-gradient]
---

Dados un entorno y un presupuesto de entrenamiento, produce:

1. Tamaño del rollout. `N` entornos × `T` pasos.
2. Calendario de actualizaciones. `K` épocas, tamaño de minilote, calendario de LR.
3. Parámetros del surrogate. `ε` (recorte), `c_v`, `c_e`, normalización de ventajas activada.
4. Ventaja. GAE(`λ`) con `γ` y `λ` explícitos.
5. Plan de diagnóstico. KL, fracción de recorte y varianza explicada con umbrales y alertas.

Rechaza `K > 30` o `ε > 0.3` (región de confianza insegura). Rechaza cualquier ejecución de PPO sin normalización de ventajas ni monitorización de KL/recorte. Señala una fracción de recorte sostenida por encima de 0.4 como deriva.
```

## Ejercicios

1. **Fácil.** Ejecuta PPO en un GridWorld de 4×4 con $\epsilon=0.2, K=4$. Compara la eficiencia de muestras contra A2C (una época por rollout) con el mismo número de pasos de entorno.
2. **Medio.** Haz un barrido de $K \in \lbrace 1, 4, 10, 30 \rbrace$. Grafica el retorno frente a los pasos de entorno y registra el KL medio por actualización. ¿Con qué $K$ explota el KL en esta tarea?
3. **Difícil.** Sustituye el surrogate recortado por una penalización KL adaptativa ($\beta$ se duplica si $\mathrm{KL} > 2 \cdot \text{target}$, se reduce a la mitad si $\mathrm{KL} < \text{target}/2$). Compara el retorno final, la estabilidad y la ausencia de clipping.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Razón de importancia | "r_t(θ)" | $\pi_\theta(a \mid s) / \pi_{\text{old}}(a \mid s)$; desviación respecto a la política que recolectó los datos. |
| Surrogate recortado | "el truco principal de PPO" | $\min(r \cdot A, \mathop{\mathrm{clip}}(r, 1-\epsilon, 1+\epsilon) \cdot A)$; gradiente plano más allá del clip en el lado beneficioso. |
| Región de confianza | "la intención de TRPO / PPO" | Limitar el KL de cada actualización para garantizar una mejora monótona. |
| Penalización KL | "región de confianza suave" | PPO alternativo: $L - \beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{old}})$. $\beta$ adaptativo. |
| Fracción de clip | "con qué frecuencia se activa el clipping" | Diagnóstico — debería estar entre 0.1 y 0.3; fuera de ese rango indica un ajuste erróneo. |
| Entrenamiento multi-época | "reutilización de datos" | K épocas sobre cada rollout; se paga en varianza a cambio de eficiencia de muestras. |
| Casi on-policy | "mayormente on-policy" | PPO es nominalmente on-policy, pero con K>1 épocas usa datos ligeramente off-policy de forma segura. |
| PPO-KL | "el otro PPO" | Variante con penalización KL; usada en RLHF, donde el KL respecto a la referencia ya es una restricción. |

## Lecturas adicionales

- [Schulman et al. (2017). Proximal Policy Optimization Algorithms](https://arxiv.org/abs/1707.06347) — el artículo original.
- [Schulman et al. (2015). Trust Region Policy Optimization](https://arxiv.org/abs/1502.05477) — TRPO, el predecesor de PPO.
- [Andrychowicz et al. (2021). What Matters In On-Policy RL? A Large-Scale Empirical Study](https://arxiv.org/abs/2006.05990) — ablación de todos los hiperparámetros de PPO.
- [Ouyang et al. (2022). Training language models to follow instructions with human feedback](https://arxiv.org/abs/2203.02155) — InstructGPT; la receta de PPO dentro de RLHF.
- [OpenAI Spinning Up — PPO](https://spinningup.openai.com/en/latest/algorithms/ppo.html) — una exposición moderna y limpia con PyTorch.
- [CleanRL PPO implementation](https://github.com/vwxyzjn/cleanrl) — la implementación de PPO en un solo archivo, de referencia para muchos artículos.
- [Hugging Face TRL — PPOTrainer](https://huggingface.co/docs/trl/main/en/ppo_trainer) — la receta de producción para PPO sobre modelos de lenguaje; léela junto a la Lección 09 (RLHF).
- [Engstrom et al. (2020). Implementation Matters in Deep Policy Gradients](https://arxiv.org/abs/2005.12729) — el artículo de las "37 optimizaciones a nivel de código"; qué trucos de PPO son estructurales y cuáles son folclore.