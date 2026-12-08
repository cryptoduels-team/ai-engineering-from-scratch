---
id: fairness-privacy
title: Bias, Fairness and Differential Privacy
code: BF
subtitle: Measure bias, pick a fairness criterion, train with DP-SGD and audit the privacy claim. Stdlib Python toys.
hue: 285
sources: phases/18-ethics-safety-alignment/20-bias-representational-harm, phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms
source_hash: d3fc9ec6c40299a3
---

## Tres familias de fairness, lado a lado
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md

| Factor | Fairness de grupo | Fairness individual | Fairness contrafactual |
|---|---|---|---|
| Regla | Tasas iguales entre grupos protegidos | Individuos similares reciben decisiones similares | La decisión no cambia cuando cambian los atributos sensibles |
| Fuente | Demographic parity, equalized odds, CUAE | Dwork et al. 2012 | Kusner et al. 2017 |
| Necesita | Labels de grupo y outcomes | Una métrica de similitud d | Un DAG causal |
| Test formal | Tasas iguales por grupo | Constante Lipschitz L | Alteración contrafactual |
| Punto débil | Los criterios chocan con base rates desiguales | Definir d es una pregunta de política | Solo tan justificada como el DAG |

## Usa cada criterio cuando
type: tips
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md

- Usa demographic parity cuando la afirmación es tasas de aceptación iguales.
- Usa equalized odds cuando la afirmación es TPR y FPR iguales entre grupos.
- Usa conditional use accuracy equality cuando la afirmación es predictive value igual.
- Usa individual fairness cuando puedas definir una métrica d específica de la tarea.
- Usa counterfactual fairness cuando tengas un DAG causal de la población.
- Usa contrafactuals de backtracking cuando la ley prohíba intervenir sobre atributos protegidos.

## Fórmulas
type: concepts
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md, phases/18-ethics-safety-alignment/20-bias-representational-harm/code/main.py

- **Demographic parity**: P(Y=1 | A=a) = P(Y=1 | A=a') para todos los grupos.
- **Equalized odds**: P(Y=1 | Y*=y, A=a) = P(Y=1 | Y*=y, A=a').
- **Conditional use accuracy**: P(Y*=y | Y=y, A=a) = P(Y*=y | Y=y, A=a').
- **Individual fairness**: |f(x) - f(x')| <= L * d(x, x')
- **(ε, δ)-DP**: $P(M(D) \in S) \le e^{\varepsilon} \cdot P(M(D') \in S) + \delta$
- **Término WEAT**: s(w, X, Y) = mean cosine(w, X) - mean cosine(w, Y)
- **Efecto WEAT**: mean_a(s) - mean_b(s) sobre grupos de identidad.

## Receta DP-SGD
type: flow
from: phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md

1. **Sampler**: muestrea un mini-batch.
2. **Trainer**: calcula gradientes por ejemplo.
3. **Clipper**: recorta cada gradiente por ejemplo a un umbral C.
4. **Noise**: suma los gradientes recortados y agrega ruido gaussiano con std $\sigma \cdot C$.
5. **Optimizer**: usa la suma ruidosa para actualizar los parámetros.
6. **Accountant**: rastrea el costo de privacidad con Moments Accountant o Rényi DP accountant.

## Dónde se mide el bias
type: architecture
from: phases/18-ethics-safety-alignment/20-bias-representational-harm/docs/en.md

```arch
node | emb | 1,1 | Embedding-based | WEAT on pre-RLHF embeddings | model
node | prob | 2,1 | Probability-based | stereotype log-likelihood | model
node | gen | 3,1 | Generated-text-based | resume scoring, dialogue | process
node | rep | 2,2 | Representational harm | stereotypes, erasure |
node | alloc | 3,2 | Allocational harm | unequal material outcomes |
edge | emb | prob | representation
edge | prob | gen | behaviour
edge | gen | rep |
edge | gen | alloc |
```

## Sonda WEAT de juguete
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/20-bias-representational-harm/code/main.py

```python
A = ["he", "his", "man"]                      # identity group A
B = ["she", "her", "woman"]                   # identity group B
X = ["engineer", "programmer", "scientist"]   # tech / career
Y = ["nurse", "teacher", "caregiver"]         # care / family
pre = weat_score(A, B, X, Y)                  # positive: A closer to X
EMB = debias(EMB)                             # project out the gender direction
gender_dir = [1.0, -1.0, 0.0, 0.0]            # axis 1 minus axis 0
post = weat_score(A, B, X, Y)                 # drops, not to zero
```

## Métricas de grupo y reweighting DP
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/code/main.py

```python
train_data = gen(1000)                        # A=0 base 0.3, A=1 base 0.6
test_data = gen(500)
baseline = train(train_data)                  # steps 200, lr 0.1
preds = predict(baseline, test_data)          # (pred, label, group)
demographic_parity(preds)                     # rate0, rate1
equalized_odds(preds)                         # (TPR, FPR) per group
conditional_use(preds)                        # (PPV, NPV) per group
dp_reweighted = train(train_data, sample_weights=weights)  # a=0 y=1: 2.0, a=1 y=1: 0.5
```

## DP-SGD de juguete
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/code/main.py

```python
grad_w = clip(grad_w, C)                      # scale to norm C
grad_b = max(-C, min(C, grad_b))              # clip the bias gradient
noise_b = random.gauss(0.0, sigma * C)        # noise std sigma * C
b -= lr * (grad_b + noise_b)                  # noisy update per example
for sigma in (0.0, 0.5, 1.0, 2.0, 4.0):       # sweep the noise multiplier
    model = dp_sgd(train_data, epochs=epochs, lr=0.05, sigma=sigma, C=C)
    acc = accuracy(model, test_data)
eps = analytical_epsilon(max(sigma, 0.01), steps=epochs * len(train_data), delta=delta)
```

## Valores por defecto del juguete
type: defaults
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/code/main.py, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/code/main.py, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Clip norm `C` | 1.0 | Juguete de la lección 22 |
| `delta` | 1e-5 | Default de `analytical_epsilon` |
| `epochs` | 10 | DP-SGD toy, 500 filas de train |
| `lr` de DP-SGD | 0.05 | Fijo en el sweep |
| `sigma` | 0.0 | SGD estándar, epsilon infinito |
| ε publicado | [1, 10] | Ilustrativo, no es un default recomendado |
| `train` de fairness | `steps: int = 200` | `lr: float = 0.1` |

## Solución de problemas
type: troubleshooting
from: phases/18-ethics-safety-alignment/20-bias-representational-harm/docs/en.md, phases/18-ethics-safety-alignment/20-bias-representational-harm/code/main.py, phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/code/main.py, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El efecto WEAT no cae a cero | El debiasing reduce pero no elimina | Agrega métricas de probabilidad y texto generado |
| Retratos diversos, decisiones desiguales | Solo se mide representational harm | Mide también allocational harm |
| El eval de género pasa, el bias queda | El bias salta en pares (género, raza) | Corre tests interseccionales |
| La brecha DP se achica, EO y CUAE empeoran | Base rates desiguales | Declara el criterio elegido como política |
| Canary MIA muestra poca fuga | Los canaries no son datos "más extraíbles" | Agrega tests de extracción de datos de entrenamiento |
| Outputs seguros, individuos re-identificados | Los confidence scores filtran | No los expongas, o trúnca/cuantízalos |

## Llama al código de juguete
type: task-table
from: phases/18-ethics-safety-alignment/20-bias-representational-harm/code/main.py, phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/code/main.py, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/code/main.py

| Tarea | Código |
|---|---|
| Pontúa una sonda WEAT | `weat_score(<identity_a>, <identity_b>, ...)` |
| Proyecta fuera una dirección de bias | `debias(<emb>)` |
| Entrena con reweighting | `train(data, sample_weights=<w>)` |
| Demographic parity por grupo | `demographic_parity(preds)` |
| Equalized odds por grupo | `equalized_odds(preds)` |
| Recorta un gradiente | `clip(<g>, <C>)` |
| Entrena con DP-SGD | `dp_sgd(data, epochs, lr, sigma, C)` |
| Epsilon de una corrida | `analytical_epsilon(sigma, steps)` |

## Preguntas
type: qa
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md, phases/18-ethics-safety-alignment/20-bias-representational-harm/docs/en.md

- **¿Un modelo puede cumplir los tres criterios de grupo?** No. Los base rates desiguales lo impiden (Chouldechova, KMR 2017).
- **¿Por qué contrafactuals de backtracking?** Razonan desde las features reales. No intervienen sobre el atributo.
- **¿Por qué MIA y extracción discrepan?** Miden cosas distintas: canarios insertados vs datos "más extraíbles".
- **¿Qué protege LoRA + DP-SGD?** El adapter. El modelo base queda fijo.
- **¿Por qué incertidumbre en WinoIdentity?** Error igual con incertidumbre desigual aún cambia la asignación.