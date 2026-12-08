---
id: alignment-training
title: Alignment Training: Instructions, DPO Family, RLAIF
code: AI
subtitle: Pick and tune RLHF, DPO, IPO, KTO, SimPO, ORPO, BPO and Constitutional AI. Losses, defaults and failures.
hue: 290
sources: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif, phases/10-llms-from-scratch/07-rlhf, phases/10-llms-from-scratch/08-dpo
source_hash: b28964c127b9549a
---

## RLHF vs RLAIF vs DPO
type: comparison
span: 2
from: phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md

| Factor | RLHF (PPO) | RLAIF (CAI) | DPO |
|---|---|---|---|
| Señal de preferencia | Anotadores humanos rankean pares | Un feedback model lee principios |Prefs de humanos o IA |
| Reward model | Requerido (entrenamiento aparte) | Entrenado con preferencias de IA | Implícito en las probabilidades del modelo |
| Algoritmo RL | PPO (complejo, inestable) | PPO contra el RM | Aprendizaje supervisado (estable) |
| Modelos a entrenar | 3 (SFT + reward + policy) | Igual que RLHF | 1 (solo policy) |
| Modelos en memoria | 3-4 | Igual que RLHF | 2 (actual + reference) |
| Hiperparámetros | lr, coef KL, clip ratio, lr del RM, epochs x3 | Igual que RLHF | lr, beta, epochs |
| Loop online | Sí, reentrena el RM con ratings nuevos | Sí, usa el loop iterativo | No, dataset fijo de pares |
| Fallo principal | Reward hacking | Goodhart persiste, baja la sycophancy | Sobre-optimiza el ratio contra la reference |

## Losses de la familia DPO
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/code/main.py, phases/10-llms-from-scratch/08-dpo/docs/en.md

| Factor | IPO | KTO | SimPO | ORPO |
|---|---|---|---|---|
| Datos | Pares | Etiquetas good o bad sin pares | Pares | Pares |
| Policy de referencia | Sí | Sí | No | No |
| Arregla en DPO | Reward gap sin cota | Necesita datos pareados | Sesgo de longitud | Etapa SFT separada |
| Forma del loss | Error cuadrático, target 1/(2 beta) | Prospect theory, aversión a la pérdida | log-prob normalizada por longitud, margin gamma | NLL más lambda por odds ratio |
| Función de juguete | `train_dpo(pairs, variant="ipo")` | `train_kto(labels)` | `train_simpo(pairs)` | `train_orpo(pairs)` |
| Defaults de juguete | `beta: float = 0.1` | `beta: float = 0.1` | `beta: float = 1.5`, `gamma: float = 0.5` | `lam: float = 0.1` |

## Cuándo usar X
type: tips
from: phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md

- DPO: tienes 5,000-20,000 pares o compute limitado. Necesita ~un tercio del compute de RLHF.
- SimPO: el sesgo de longitud es evidente en DPO.
- KTO: tienes feedback binario sin pares.
- ORPO: quieres un pipeline de una sola etapa desde un modelo base.
- BPO: los logs de DPO muestran log-probs de chosen degradadas.
- IPO: las intensidades de preferencia varían mucho y DPO se satura.
- RLHF: "mejor" tiene muchas dimensiones, o pontúas muestras nuevas en un loop online.
- RLAIF: reemplazas al anotador humano con un modelo que lee principios explícitos.

## Pipeline de InstructGPT
type: architecture
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md

```arch
node | base | 1,1 | Base model | completes text | model
node | sft | 2,1 | SFT model | cross-entropy on pairs | model
node | prefs | 3,1 | Preference pairs | prompt, winner, loser | store
node | rm | 4,1 | Reward model | scalar head, Bradley-Terry | model
node | ref | 1,2 | Reference model | frozen SFT | model
node | pol | 2,2 | Policy model | being optimized | model
node | ppo | 3,2 | PPO update | reward - beta * KL | process
node | lab | 4,2 | Human annotators | rank K completions | client
edge | base | sft | SFT
edge | sft | prefs | generate
edge | lab | prefs | rank
edge | prefs | rm | train
edge | sft | ref | freeze
edge | sft | pol | init
edge | pol | rm | response
edge | rm | ppo | reward
edge | ref | ppo | KL penalty
edge | ppo | pol | update
```

## Pipeline de Constitutional AI
type: flow
from: phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md

1. **Modelo SFT**: útil pero aún no inofensivo. Responde un prompt de red team.
2. **Modelo de crítica**: lee un principio muestreado y critica la respuesta.
3. **Paso de revisión**: revisa la respuesta. La respuesta revisada es el target de SFT.
4. **Feedback model**: rankea pares de completions contra principios muestreados.
5. **Reward model**: entrena con las preferencias generadas por IA.
6. **PPO**: optimiza la policy contra el RM, como en InstructGPT.
7. **Constitutional Classifier**: gatea los outputs. v1 tenía 23.7% de overhead de compute, v2 ~1%.

## Fórmulas de loss
type: concepts
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md

- **RM Bradley-Terry**: $L_{\text{RM}} = -\log \sigma(r(x, y_w) - r(x, y_l))$
- **Objetivo RLHF**: $\mathbb{E}[r(x, y)] - \beta \, \mathrm{KL}(\pi \,\|\, \pi_{\text{SFT}})$
- **PPO-ptx**: $J(\pi) + \gamma \, \mathbb{E}_{x \sim D_{\text{pretrain}}}[\log \pi(x)]$
- **Reward implícita**: $\beta \log \frac{\pi(y \mid x)}{\pi_{\text{ref}}(y \mid x)}$
- **DPO**: $-\log \sigma(\beta (\log \frac{\pi(y_w)}{\pi_{\text{ref}}(y_w)} - \log \frac{\pi(y_l)}{\pi_{\text{ref}}(y_l)}))$
- **IPO**: cuadrado de (gap del log-ratio $- \frac{1}{2\beta}$). El margin queda acotado.
- **SimPO**: $-\log \sigma(\frac{\beta}{|y_w|} \log \pi(y_w) - \frac{\beta}{|y_l|} \log \pi(y_l) - \gamma)$
- **ORPO**: $L_{\text{NLL}}(y_w) + \lambda L_{\text{OR}}$, sin policy de referencia.

## Dos losses pairwise en código
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/07-rlhf/code/main.py, phases/10-llms-from-scratch/08-dpo/code/main.py

```python
def bradley_terry_loss(reward_preferred, reward_rejected):
    diff = reward_preferred - reward_rejected        # RM score gap
    loss = -np.log(sigmoid(diff) + 1e-8)             # stage 2 RM loss

def dpo_loss(policy_logprob_preferred, policy_logprob_rejected,
             ref_logprob_preferred, ref_logprob_rejected, beta=0.1):
    preferred_ratio = policy_logprob_preferred - ref_logprob_preferred
    rejected_ratio = policy_logprob_rejected - ref_logprob_rejected
    logit = beta * (preferred_ratio - rejected_ratio)  # 4 log-probs in
    loss = -np.log(sigmoid(logit) + 1e-8)            # no reward model
    preferred_reward = beta * preferred_ratio        # implicit reward
    rejected_reward = beta * rejected_ratio
    "reward_margin": float(preferred_reward - rejected_reward)  # must grow
```

## Pipelines de juguete en código
type: task-table
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/code/main.py, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/code/main.py, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/code/main.py, phases/10-llms-from-scratch/07-rlhf/code/main.py, phases/10-llms-from-scratch/08-dpo/code/main.py

| Tarea | Código |
|---|---|
| Correr una demo de lección | `python3 code/main.py` |
| RLHF estándar de juguete | `stage3_ppo(sft, rm, beta=0.1)` |
| Mostrar reward hacking | `stage3_ppo(sft, rm, beta=0.0)` |
| Inyectar un bug en el reward model | `stage2_reward_model(bias=[0.5, 0.0, 0.0])` |
| Entrenar DPO, IPO o BPO | `train_dpo(pairs, variant="bpo")` |
| Construir el corpus SFT de CAI | `build_cai_sft_corpus(500)` |
| El labeler de IA rankea un par | `ai_feedback_rank(a, b)` |
| Barrer el beta de DPO | `betas=[0.01, 0.1, 0.3, 1.0]` |

## Solución de problemas
type: troubleshooting
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La reward sube, los outputs degeneran | beta muy bajo, puntos ciegos del RM | Sube la penalización KL |
| Sin ganancia sobre el SFT | beta muy alto | Baja beta |
| Los benchmarks caen tras RLHF | Impuesto de alineación | PPO-ptx: mezcla gradientes de pretraining |
| Respuestas cada vez más largas | El RM puntúa la longitud | Datos adversariales para el RM, o SimPO |
| El modelo coincide con todo | Sycophancy de los anotadores | Varios reward models, datos adversariales |
| La log-prob de chosen cae en DPO | Chosen Response degradado | Cambia a BPO |
| El reward gap de DPO explota | El gap implícito no está acotado | Usa IPO, gap topado en 1/(2 beta) |
| La reward gold alcanza pico y colapsa | Los DAAs sobre-optimizan igual | Mejores datos, ensembles, early stopping |

## Valores por defecto
type: defaults
span: 1
from: phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/10-llms-from-scratch/07-rlhf/code/main.py, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/10-llms-from-scratch/08-dpo/code/main.py, phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/code/main.py, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `kl_coeff` de PPO | 0.02 | InstructGPT. Llama 2 Chat usó 0.01 |
| `lr` de PPO | 1.5e-5 | InstructGPT: 256K episodios, 4 epochs de PPO por batch |
| Épsilon de clip de PPO | 0.2 | Valor típico |
| `beta` de DPO | 0.1 | Punto dulce 0.1 a 0.3 |
| `lr` de DPO | 5e-6 | `num_epochs=5` en `dpo_train` |
| `lr` del RM | 1e-4 | `num_epochs=10` en `train_reward_model` |
| `stage3_ppo` de juguete | `steps: int = 300` | `batch: int = 32`, `lr: float = 0.1` |
| Aversión a la pérdida de KTO | 2.0 | Peso de juguete en etiquetas bad. La lección 08 dice 1.5x |

## Preguntas
type: qa
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md

- **¿Por qué InstructGPT 1.3B superó a GPT-3 175B?** Los anotadores lo prefirieron ~70% del tiempo. La alineación es un eje distinto de la capacidad.
- **¿Puede RLHF agregar hechos?** No. El modelo base fija el piso de capacidad.
- **¿Por qué etiquetas pairwise?** Los humanos comparan bien dos respuestas. Asignan scores absolutos mal.
- **¿Qué accuracy de RM es buena?** ~72% en pares held-out. El acuerdo inter-anotador era ~73%.
- **¿RLAIF es solo un RLHF más barato?** No. La señal es legible: lees el principio, la crítica y la revisión.
- **¿Los DAAs escapan de Goodhart?** No. La sobre-optimización se muda al ratio contra la policy de referencia.