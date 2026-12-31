---
id: rlhf-dpo
title: RLHF, DPO and Preference Tuning
code: RD
subtitle: Compara PPO con modelo de recompensa y la familia DPO. Pérdidas, ajustes de beta y KL, fallos y soluciones.
hue: 20
sources: phases/09-reinforcement-learning/09-reward-modeling-rlhf, phases/10-llms-from-scratch/07-rlhf, phases/10-llms-from-scratch/08-dpo, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family, phases/19-capstone-projects/40-dpo-from-scratch
source_hash: 72f1a1b5224c3ea9
---

## RLHF contra DPO
type: comparison
from: phases/10-llms-from-scratch/08-dpo/docs/en.md

| Factor | RLHF (PPO) | DPO |
|---|---|---|
| Modelos a entrenar | 3: SFT, recompensa, política | 1: solo política |
| Bucles de entrenamiento | 3: SFT, RM, PPO | 2: SFT, DPO |
| Hiperparámetros | lr, coef. KL, ratio de recorte, lr del RM, épocas | lr, beta, épocas |
| Modelo de recompensa | Entrenamiento separado | Implícito en las probabilidades del modelo |
| Algoritmo | PPO, complejo e inestable | Aprendizaje supervisado, estable |
| Modelos en memoria | 3-4 durante PPO | 2: actual y referencia |
| Cómputo | Tres bucles | Alrededor de un tercio de RLHF |
| Datos | Bucle online con nuevas valoraciones | Conjunto de preferencias fijo |

## Cuándo usar X
type: tips
from: phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md

- DPO: 5 000-20 000 pares, cómputo limitado, o muchos experimentos con el conjunto de datos.
- RLHF: gran escala, recompensas multi-objetivo, o un bucle iterativo online de valoraciones.
- SimPO: el sesgo de longitud es evidente. Además elimina el modelo de referencia.
- KTO: solo tienes etiquetas buenas o malas sin emparejar.
- ORPO: quieres una sola etapa desde el modelo base, sin checkpoint de SFT.
- BPO: los logs de DPO muestran log-probs del elegido degradadas.
- IPO: las intensidades de preferencia varían mucho y DPO se satura.

## Pipeline RLHF
type: architecture
from: phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md

```arch
node | sft | 1,1 | Modelo SFT | etapa 1 | model
node | pairs | 1,2 | Pares de preferencia | prompt, chosen, rejected | store
node | policy | 2,1 | Política | inicializada desde SFT | model
node | rm | 2,2 | Modelo de recompensa | cabeza escalar, Bradley-Terry | model
node | ref | 3,1 | Referencia | copia SFT congelada | model
node | ppo | 3,2 | Actualización PPO | recompensa menos beta KL | process
edge | sft | policy | inicializar
edge | sft | ref | congelar
edge | pairs | rm | entrenamiento
edge | policy | rm | respuesta
edge | rm | ppo | recompensa
edge | ref | ppo | penalización KL
edge | ppo | policy | actualización
```

## Una época de DPO (capstone)
type: flow
from: phases/19-capstone-projects/40-dpo-from-scratch/code/main.py, phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md

1. **Referencia**: bajo `torch.no_grad()`, guarda una vez los log-probs del elegido y del rechazado.
2. **Política**: `sequence_log_prob` suma los logaritmos de las probabilidades de los tokens de la respuesta. Excluye el prompt.
3. **Margin**: `diff_w - diff_l`, el log-ratio del elegido menos el del rechazado.
4. **Pérdida**: `-F.logsigmoid(beta * margin)` por cada trío.
5. **Paso**: `opt.zero_grad()`, `loss.backward()`, `opt.step()` sobre Adam.
6. **Comprobación**: `run_demo` devuelve 1 cuando el margin no sube o la loss no baja.

## Pérdida de DPO y congelación de la referencia
type: annotated-code
lang: python
from: phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

```python
diff_w = logp_w_pol - logp_w_ref            # log-ratio del elegido
diff_l = logp_l_pol - logp_l_ref            # log-ratio del rechazado
margin = diff_w - diff_l                    # brecha de recompensa implícita sobre beta
z = beta * margin
loss = -F.logsigmoid(z)                     # -log sigmoide estable
policy.load_state_dict(reference.state_dict())  # empieza con pesos iguales
for p in reference.parameters():
    p.requires_grad = False                 # la referencia nunca se mueve
target = 1.0 / (2.0 * beta) if beta > 0 else 0.0
loss = (margin - target) ** 2               # variante IPO
```

## Modelo de recompensa y recompensa KL (toy)
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/09-reward-modeling-rlhf/code/main.py

```python
p = sigmoid(r_pos - r_neg)                  # Bradley-Terry P(gana el elegido)
grad_scale = 1 - p
w[t] += lr * grad_scale * c                 # sube tokens elegidos, baja rechazados
kl_term = kl(probs_new, probs_ref)
reward = rm_score - beta * kl_term          # recompensa penalizada por KL
advs = [(r - mean_r) / sd_r for r in rewards]  # ventajas normalizadas
ratio = math.exp(logp - log_pi_old)
clipped = (adv > 0 and ratio > 1 + eps) or (adv < 0 and ratio < 1 - eps)
```

## Tareas en código
type: task-table
from: phases/09-reinforcement-learning/09-reward-modeling-rlhf/code/main.py, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/code/main.py, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/code/main.py, phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

| Tarea | Código |
|---|---|
| Entrenar un RM de Bradley-Terry | `train_rm(n_pairs=500, lr=0.1)` |
| Bucle PPO-RLHF toy | `rlhf_loop(w, updates=300, beta=0.1)` |
| PPO de TRL con KL adaptativa | `PPOConfig(init_kl_coef=0.05, target_kl=6.0)` |
| Entrenar DPO, lección 10.08 | `dpo_train(..., lr=5e-6, beta=0.1)` |
| Barrer beta | `betas=[0.01, 0.1, 0.3, 1.0]` |
| Log-prob de la respuesta | `sequence_log_prob(policy, prompt, chosen)` |
| Comparar seis pérdidas | `python3 code/main.py` |
| Capstone de punta a punta | `sys.exit(run_demo())` |

## Pérdidas
type: concepts
from: phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md

- **Pérdida del RM**: $-\log \sigma(R_\phi(x, y_+) - R_\phi(x, y_-))$, la logística por pares de Bradley-Terry.
- **Recompensa implícita**: $r = \beta \log \frac{\pi^*(y \mid x)}{\pi_{\text{ref}}(y \mid x)} + \beta \log Z(x)$. $Z(x)$ se cancela.
- **DPO**: $-\log \sigma(\beta (\log \frac{\pi(y_w)}{\pi_{\text{ref}}(y_w)} - \log \frac{\pi(y_l)}{\pi_{\text{ref}}(y_l)}))$
- **IPO**: error cuadrático del gap de log-ratio contra $\frac{1}{2\beta}$. El gap queda acotado.
- **SimPO**: $\frac{\beta}{|y|} \log \pi(y \mid x)$ normalizado por longitud con un margen $\gamma$. Sin referencia.
- **Signo del gradiente**: $\partial L / \partial \log \pi_\theta(y_w) = -\beta (1 - \sigma(z))$. El elegido sube.

## Valores por defecto
type: defaults
from: phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| KL β de RLHF | 0.01-0.05 | Rango típico |
| KL β de InstructGPT | 0.02 | lr=1.5e-5, 4 épocas de PPO |
| Recorte ε de PPO | 0.2 | Ratio recortado a 1 ± ε |
| `init_kl_coef` de TRL | 0.05 | Con `target_kl=6.0` |
| β de DPO, lección 10.08 | 0.1 | Punto óptimo 0.1 a 0.3 |
| lr de DPO, lección 10.08 | 5e-6 | 5 épocas |
| beta de `DPOConfig` del capstone | 0.2 | lr 1e-3, 30 épocas |
| `warmup_epochs` del capstone | 8 | Preentrenamiento de la referencia primero |

## Solución de problemas
type: troubleshooting
from: phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La recompensa sube, la evaluación humana plana | Reward hacking | Para temprano, sube β, amplía los datos del RM |
| Las respuestas se alargan | Length hacking | Recompensa normalizada por longitud, o SimPO |
| KL media por encima de ~5-10 | La política derivó de SFT | β adaptativa que apunte a una KL fija |
| La política apenas cambia | β demasiado alto | Baja β |
| La log-prob del elegido cae en DPO | Respuesta elegida degradada | Penalización BPO sobre la respuesta elegida |
| El gap de DPO explota | El gap de recompensa implícita es ilimitado | IPO, gap acotado en 1/(2 beta) |
| Puntajes del RM poco fiables | RM más pequeño que la política | RM al menos tan grande como la política |
| ~30% de etiquetas ruidosas | Preferencias ambiguas | Datos filtrados por acuerdo, temperatura BT |

## Preguntas
type: qa
from: phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md

- **¿Por qué comparar pares?** Es más fácil elegir entre dos respuestas que asignar una puntuación absoluta a cada una.
- **¿Por qué el término KL?** Mantiene la política cerca de los datos donde se entrenó el RM.
- **¿Por qué el RM lee el último token?** La máscara causal le deja ver toda la secuencia.
- **¿Cuántos forward passes por par de DPO?** Cuatro: dos modelos por dos respuestas.
- **¿Se escapan los DAA de la sobreoptimización?** No. Sobreoptimizan el ratio de referencia en su lugar.