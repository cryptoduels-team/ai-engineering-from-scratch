---
id: alignment-training
title: Alignment Training: Instructions, DPO Family, RLAIF
code: AI
subtitle: Elige y ajusta RLHF, DPO, IPO, KTO, SimPO, ORPO, BPO y Constitutional AI. Pérdidas, valores por defecto y fallos.
hue: 290
sources: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif, phases/10-llms-from-scratch/07-rlhf, phases/10-llms-from-scratch/08-dpo
source_hash: b28964c127b9549a
---

## Comparación de RLHF, RLAIF y DPO
type: comparison
span: 2
from: phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md

| Factor | RLHF (PPO) | RLAIF (CAI) | DPO |
|---|---|---|---|
| Preferencias | Personas comparan pares | Una IA aplica principios | Humanas o de IA |
| Modelo de recompensa | Se entrena aparte | Aprende de la IA | Implícito en las probabilidades |
| Algoritmo | PPO, complejo e inestable | PPO con el modelo de recompensa | Aprendizaje supervisado estable |
| Modelos entrenados | 3 (SFT, recompensa, política) | Igual que RLHF | 1 (política) |
| Modelos en memoria | 3-4 | Igual que RLHF | 2 (actual y referencia) |
| Hiperparámetros | lr, coeficiente KL, recorte, lr del RM, épocas x3 | Igual que RLHF | lr, beta, épocas |
| Actualización en línea | Sí, con nuevas valoraciones | Sí, iterativa | No, pares fijos |
| Fallo principal | Manipulación de la recompensa | Menos complacencia, persiste Goodhart | Optimización excesiva respecto a la referencia |

## Pipeline de Constitutional AI
type: flow
from: phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md

1. **Modelo SFT**: responde a un prompt de prueba adversarial. Es útil, pero aún puede causar daño.
2. **Crítica**: evalúa la respuesta con un principio elegido al azar.
3. **Revisión**: corrige la respuesta y úsala como objetivo del ajuste fino supervisado (SFT).
4. **Evaluación**: ordena pares de respuestas según los principios seleccionados.
5. **Modelo de recompensa (RM)**: aprende de las preferencias de la IA.
6. **PPO**: optimiza la política según el RM, como en InstructGPT.
7. **Constitutional Classifier**: filtra las respuestas. El costo adicional bajó del 23.7% en v1 a ~1% en v2.

## Funciones de pérdida de la familia DPO
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/code/main.py, phases/10-llms-from-scratch/08-dpo/docs/en.md

| Factor | IPO | KTO | SimPO | ORPO |
|---|---|---|---|---|
| Datos | Pares | Etiquetas binarias sin pares | Pares | Pares |
| Política de referencia | Sí | Sí | No | No |
| Problema de DPO | Diferencia sin límite | Requiere pares | Sesgo de longitud | SFT por separado |
| Pérdida | Error cuadrático con objetivo 1/(2 beta) | Teoría prospectiva y aversión a la pérdida | Logaritmo normalizado por longitud y margen gamma | NLL más lambda por razón de momios |
| Función de ejemplo | `train_dpo(pairs, variant="ipo")` | `train_kto(labels)` | `train_simpo(pairs)` | `train_orpo(pairs)` |
| Ajustes del ejemplo | `beta: float = 0.1` | `beta: float = 0.1` | `beta: float = 1.5`, `gamma: float = 0.5` | `lam: float = 0.1` |

## Elección del método
type: tips
from: phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md

- DPO: tienes 5,000-20,000 pares o recursos limitados. Requiere cerca de un tercio del cómputo de RLHF.
- SimPO: el sesgo de longitud es evidente en DPO.
- KTO: tienes valoraciones binarias sin pares.
- ORPO: quieres un pipeline de una sola etapa desde un modelo base.
- BPO: en DPO cae la probabilidad logarítmica de las respuestas preferidas.
- IPO: las intensidades de preferencia varían mucho y DPO se satura.
- RLHF: evalúas varias dimensiones de calidad o puntúas muestras nuevas en línea.
- RLAIF: reemplazas al anotador humano con un modelo que lee principios explícitos.

## Pipeline de InstructGPT
type: architecture
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md

```arch
node | base | 1,1 | Modelo base | completa texto | model
node | sft | 2,1 | Modelo SFT | entropía cruzada sobre pares | model
node | prefs | 3,1 | Pares de preferencia | prompt, ganador, perdedor | store
node | rm | 4,1 | Modelo de recompensa | cabeza escalar, Bradley-Terry | model
node | ref | 1,2 | Modelo de referencia | SFT congelado | model
node | pol | 2,2 | Modelo de política | en optimización | model
node | ppo | 3,2 | PPO update | reward - beta * KL | process
node | lab | 4,2 | Anotadores humanos | ordenan K completaciones | client
edge | base | sft | SFT
edge | sft | prefs | generar
edge | lab | prefs | ordenar
edge | prefs | rm | entrenar
edge | sft | ref | freeze
edge | sft | pol | init
edge | pol | rm | response
edge | rm | ppo | reward
edge | ref | ppo | KL penalty
edge | ppo | pol | actualizar
```

## Fórmulas de pérdida
type: concepts
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md

- **RM Bradley-Terry**: $L_{\text{RM}} = -\log \sigma(r(x, y_w) - r(x, y_l))$
- **Objetivo RLHF**: $\mathbb{E}[r(x, y)] - \beta \, \mathrm{KL}(\pi \,\|\, \pi_{\text{SFT}})$
- **PPO-ptx**: $J(\pi) + \gamma \, \mathbb{E}_{x \sim D_{\text{pretrain}}}[\log \pi(x)]$
- **Recompensa implícita**: $\beta \log \frac{\pi(y \mid x)}{\pi_{\text{ref}}(y \mid x)}$
- **DPO**: $-\log \sigma(\beta (\log \frac{\pi(y_w)}{\pi_{\text{ref}}(y_w)} - \log \frac{\pi(y_l)}{\pi_{\text{ref}}(y_l)}))$
- **IPO**: eleva al cuadrado la diferencia entre logaritmos de cocientes $- \frac{1}{2\beta}$. Limita el margen.
- **SimPO**: $-\log \sigma(\frac{\beta}{|y_w|} \log \pi(y_w) - \frac{\beta}{|y_l|} \log \pi(y_l) - \gamma)$
- **ORPO**: $L_{\text{NLL}}(y_w) + \lambda L_{\text{OR}}$, sin política de referencia.

## Dos pérdidas por pares
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/07-rlhf/code/main.py, phases/10-llms-from-scratch/08-dpo/code/main.py

```python
def bradley_terry_loss(reward_preferred, reward_rejected):
    diff = reward_preferred - reward_rejected        # diferencia de puntuación del modelo de recompensa
    loss = -np.log(sigmoid(diff) + 1e-8)             # pérdida del modelo de recompensa en la etapa 2

def dpo_loss(policy_logprob_preferred, policy_logprob_rejected,
             ref_logprob_preferred, ref_logprob_rejected, beta=0.1):
    preferred_ratio = policy_logprob_preferred - ref_logprob_preferred
    rejected_ratio = policy_logprob_rejected - ref_logprob_rejected
    logit = beta * (preferred_ratio - rejected_ratio)  # recibe 4 logaritmos de probabilidad
    loss = -np.log(sigmoid(logit) + 1e-8)            # sin modelo de recompensa
    preferred_reward = beta * preferred_ratio        # recompensa implícita
    rejected_reward = beta * rejected_ratio
    "reward_margin": float(preferred_reward - rejected_reward)  # debe aumentar
```

## Ejemplos de entrenamiento
type: task-table
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/code/main.py, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/code/main.py, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/code/main.py, phases/10-llms-from-scratch/07-rlhf/code/main.py, phases/10-llms-from-scratch/08-dpo/code/main.py

| Tarea | Código |
|---|---|
| Ejecuta el ejemplo de la lección | `python3 code/main.py` |
| Prueba el RLHF básico | `stage3_ppo(sft, rm, beta=0.1)` |
| Muestra cómo se manipula la recompensa | `stage3_ppo(sft, rm, beta=0.0)` |
| Introduce un fallo en el RM | `stage2_reward_model(bias=[0.5, 0.0, 0.0])` |
| Entrenar DPO, IPO o BPO | `train_dpo(pairs, variant="bpo")` |
| Construir el corpus SFT de CAI | `build_cai_sft_corpus(500)` |
| Ordena un par mediante IA | `ai_feedback_rank(a, b)` |
| Prueba varios valores de beta en DPO | `betas=[0.01, 0.1, 0.3, 1.0]` |

## Solución de problemas
type: troubleshooting
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Sube la recompensa, empeora la respuesta | Beta baja o fallos del RM | Aumenta la penalización KL |
| Sin ganancia sobre el SFT | beta muy alto | Baja beta |
| Peores resultados tras RLHF | Costo de alineación | PPO-ptx: combina gradientes de preentrenamiento |
| Respuestas cada vez más largas | El RM puntúa la longitud | Datos adversariales para el RM, o SimPO |
| El modelo siempre asiente | Complacencia de los anotadores | Usa varios RM y datos adversariales |
| DPO reduce la probabilidad de la respuesta preferida | Degradación de esa respuesta | Usa BPO |
| Se dispara la diferencia de recompensas en DPO | No hay límite implícito | IPO fija el objetivo en 1/(2 beta) |
| Cae la recompensa de referencia tras un pico | Optimización excesiva en DAA | Mejora los datos, combina modelos o detén antes el entrenamiento |

## Valores por defecto
type: defaults
span: 1
from: phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/10-llms-from-scratch/07-rlhf/code/main.py, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/10-llms-from-scratch/08-dpo/code/main.py, phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/code/main.py, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `kl_coeff` de PPO | 0.02 | InstructGPT. Llama 2 Chat usó 0.01 |
| `lr` de PPO | 1.5e-5 | InstructGPT: 256K episodios, 4 épocas de PPO por lote |
| Épsilon de recorte de PPO | 0.2 | Valor típico |
| `beta` de DPO | 0.1 | Intervalo recomendado: 0.1 a 0.3 |
| `lr` de DPO | 5e-6 | `num_epochs=5` en `dpo_train` |
| `lr` del RM | 1e-4 | `num_epochs=10` en `train_reward_model` |
| `stage3_ppo` del ejemplo | `steps: int = 300` | `batch: int = 32`, `lr: float = 0.1` |
| Aversión a la pérdida de KTO | 2.0 | Peso de las etiquetas bad en el ejemplo. La lección 08 indica 1.5x |

## Preguntas
type: qa
from: phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md, phases/10-llms-from-scratch/07-rlhf/docs/en.md, phases/10-llms-from-scratch/08-dpo/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md

- **¿Por qué InstructGPT 1.3B superó a GPT-3 175B?** Los anotadores lo prefirieron ~70% del tiempo. La alineación es un eje distinto de la capacidad.
- **¿Añade conocimientos RLHF?** Su objetivo es ajustar preferencias, no enseñar hechos al modelo base.
- **¿Por qué comparar pares?** Es más fácil elegir entre dos respuestas que asignar una puntuación absoluta.
- **¿Qué exactitud logra el RM?** ~72% en pares reservados, frente al ~73% de acuerdo entre anotadores.
- **¿RLAIF es solo un RLHF más barato?** No. La señal es legible: lees el principio, la crítica y la revisión.
- **¿Evitan los DAA la ley de Goodhart?** No. Se optimiza en exceso el cociente respecto a la política de referencia.