---
id: deep-learning-training
title: Training Neural Networks
code: TN
subtitle: Pick the optimizer, init, normalization, regularization and schedule. Then debug the run when the loss misbehaves.
hue: 270
sources: phases/03-deep-learning-core/03-backpropagation, phases/03-deep-learning-core/04-activation-functions, phases/03-deep-learning-core/06-optimizers, phases/03-deep-learning-core/07-regularization, phases/03-deep-learning-core/08-weight-initialization, phases/03-deep-learning-core/09-learning-rate-schedules, phases/03-deep-learning-core/13-debugging-neural-networks
source_hash: 1b7829256d417a05
---

## Un paso de AdamW
type: architecture
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

```arch
node | loss | 1,1 | Loss | salida de la propagación hacia adelante
node | bwd | 2,1 | loss.backward() | regla de la cadena llena los gradientes
node | clip | 3,1 | clip_grad_norm_ | max_norm=1.0
node | m | 1,2 | First moment m_t | media, beta1 0.9
node | v | 2,2 | Second moment v_t | varianza, beta2 0.999
node | hat | 3,2 | Bias correction | divide entre 1 - beta^t
node | upd | 2,3 | Adam update | lr · m̂ / (√v̂ + ε)
node | wd | 3,3 | Decoupled decay | menos lr · λ · w
edge | loss | bwd |
edge | bwd | clip |
edge | clip | m |
edge | clip | v |
edge | m | hat |
edge | v | hat |
edge | hat | upd |
edge | upd | wd | AdamW
```

## El paso de entrenamiento
type: flow
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

1. **zero_grad**: limpia los gradientes del último batch.
2. **Forward**: corre el modelo sobre el batch.
3. **Loss**: compara el output con los targets.
4. **backward**: calcula el gradiente de cada parámetro.
5. **Clip**: topa la norma global del gradiente. Este paso es opcional.
6. **step**: el optimizer actualiza los pesos.
7. **Schedule**: `scheduler.step()` viene después de `optimizer.step()`.

## Training loop con AdamW y cosine
type: annotated-code
lang: python
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md

```python
optimizer = optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)
scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=100)
for epoch in range(100):
    optimizer.zero_grad()                  # limpia los gradientes anteriores
    output = model(torch.randn(32, 784))   # propagación hacia adelante
    loss = torch.nn.functional.cross_entropy(output, torch.randint(0, 10, (32,)))
    loss.backward()                        # llena .grad con la regla de la cadena
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    optimizer.step()                       # actualiza los pesos
    scheduler.step()                       # después de optimizer.step()
# Warmup y luego cosine, de la biblioteca HuggingFace
scheduler = get_cosine_schedule_with_warmup(
    optimizer, num_warmup_steps=2000, num_training_steps=100000)
```

## Fórmulas clave
type: concepts
from: phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md

- **Chain rule**: $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$
- **Momentos de Adam**: $m_t = \beta_1 m_{t-1} + (1 - \beta_1) \cdot \text{gradient}$ y $v_t = \beta_2 v_{t-1} + (1 - \beta_2) \cdot \text{gradient}^2$
- **Bias correction**: $\hat{m} = \frac{m_t}{1 - \beta_1^t}$ y $\hat{v} = \frac{v_t}{1 - \beta_2^t}$
- **Update de AdamW**: $w = w - \text{lr} \cdot \frac{\hat{m}}{\sqrt{\hat{v}} + \epsilon} - \text{lr} \cdot \lambda w$
- **Decaimiento cosine**: $\text{lr}(t) = \text{lr}_{\min} + 0.5 \cdot (\text{lr}_{\max} - \text{lr}_{\min}) \cdot \left(1 + \cos\left(\frac{\pi t}{T}\right)\right)$
- **Warmup lineal**: $\text{lr}(t) = \text{lr}_{\max} \cdot \frac{t}{\text{warmup\_steps}} \quad \text{for } t < \text{warmup\_steps}$
- **Varianza de init**: Kaiming $\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}}}$, Xavier $\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}$
- **Inverted dropout**: $\text{output} = \text{activation}(z) \cdot \text{mask} / (1 - p)$ durante el training

## Elige por situación
type: command-table
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/docs/en.md

| Situación | Elección |
|---|---|
| Transformer o LLM | AdamW, lr=1e-4, wd=0.01-0.1 |
| CNN o ResNet | SGD + Momentum, lr=0.1, momentum=0.9 |
| GAN | Adam, lr=2e-4, beta1=0.5 |
| Fine-tuning | AdamW, lr=2e-5, wd=0.01 |
| Aún no sabes | AdamW, lr=3e-4, wd=0.01 |
| Capas sigmoid o tanh | Init Xavier |
| Capas ReLU, GELU o Swish | Init Kaiming |
| Capas residual de transformer | escala por 1/sqrt(2N), N capas |

## Init, norm y regularización en código
type: task-table
from: phases/03-deep-learning-core/08-weight-initialization/docs/en.md, phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

| Tarea | Código |
|---|---|
| Init Kaiming para ReLU | `nn.init.kaiming_normal_(layer.weight, nonlinearity='relu')` |
| Init Xavier | `nn.init.xavier_uniform_(layer.weight)` |
| BatchNorm tras un Linear | `nn.BatchNorm1d(256)` |
| LayerNorm en un transformer | `nn.LayerNorm(d_model)` |
| Dropout en un MLP | `nn.Dropout(0.3)` |
| Decaimiento cosine a un piso | `CosineAnnealingLR(optimizer, T_max=1000, eta_min=1e-5)` |
| Encuentra el primer NaN o Inf | `with torch.autograd.detect_anomaly():` |
| Mide la norma del gradiente | `torch.nn.utils.clip_grad_norm_(model.parameters(), float("inf"))` |

## Valores por defecto del optimizer
type: defaults
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| lr de Adam | 0.001 | cambia lr primero |
| beta1 | 0.9 | casi nunca se cambia |
| beta2 | 0.999 | cámbialo en segundo lugar si hace falta |
| epsilon | 1e-8 | casi nunca se cambia |
| weight_decay de AdamW | 0.01 | no escalado por la tasa adaptativa |
| momentum de SGD | 0.9 | sobre los últimos ~10 gradientes |
| weight_decay de SGD en CNNs | 1e-4 | con schedule de step o cosine |
| max_norm del clip de gradiente | 1.0 | clip por norma global |

## Valores por defecto de regularización y schedule
type: defaults
from: phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Dropout, transformers | 0.1 | modelos con LayerNorm |
| Dropout, MLPs | 0.5 | la mitad de las neuronas apagadas |
| momentum de BatchNorm | 0.1 | 90% viejo más 10% nuevo |
| eps de BatchNorm | 1e-5 | sumado a la varianza |
| Porción de warmup | 3-5% | de los steps totales |
| Piso eta_min de cosine | 1e-5 | lr más bajo |
| Factor de step decay | 0.1 | en epochs fijos |
| eps de clamp de log | 1e-7 | mantiene log(p) finito |

## Solución de problemas
type: troubleshooting
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Loss atascado en -log(1/num_classes) | el modelo predice una distribución uniforme | revisa el pipeline de datos y las labels |
| Loss NaN tras unos pocos pasos | learning rate muy alto | baja lr por 10x |
| Loss NaN de inmediato | log(0) o división por cero | clampea las predicciones a [eps, 1-eps] |
| El loss oscila | sin `optimizer.zero_grad()` | llámalo antes de `loss.backward()` |
| La accuracy de test varía entre runs | sin `model.eval()` | agrega `model.eval()` y `torch.no_grad()` |
| Acc de train alta, acc de test baja | overfitting | dropout, weight decay, más datos |
| Gradientes todos en cero | ReLUs muertas o graph desenchufado | LeakyReLU, revisa `.requires_grad` |
| Las capas tempranas dejan de aprender | la derivada de sigmoid es máximo 0.25 | ReLU o GELU con init Kaiming |

## Glosario
type: glossary
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

- **SGD**: descenso de gradiente estocástico sobre un mini-batch.
- **AdamW**: Adam con weight decay desacoplado.
- **BatchNorm**: normaliza cada feature a través del mini-batch.
- **LayerNorm**: normaliza cada muestra a través de sus features.
- **RMSNorm**: LayerNorm sin la sustracción de la media.
- **1cycle**: el lr sube, y luego baja, en un solo ciclo.
- **SGDR**: cosine annealing con reinicios.
- **LR range test**: sube lr durante un run corto y encuentra dónde diverge el loss.

## Preguntas
type: qa
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/docs/en.md

- **¿Por qué AdamW y no Adam más L2?** Adam escala el término L2 por su tasa adaptativa. AdamW encoge cada peso en la misma proporción.
- **¿Por qué warmup?** Los momentos de Adam arrancan en cero. Los pasos grandes tempranos siguen estadísticas malas.
- **¿Por qué bias correction?** En el paso 1 con beta1 0.9, m es 0.1 veces el gradiente.
- **¿Por qué LayerNorm en transformers?** No depende del batch size ni del largo de secuencia.
- **¿Por qué Kaiming para ReLU?** ReLU pone a cero la mitad de las activaciones, así que la varianza es 2/fan_in.

## Consejos
type: tips
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/03-deep-learning-core/06-optimizers/docs/en.md

- Corre primero el test de overfit-one-batch. El loss debe ir a casi cero.
- Prueba 3 learning rates separados por 10x antes de culpar a otra cosa.
- Si ajustas un solo hiperparámetro, ajusta el learning rate.
- Imprime las shapes de los tensors tras cada operación mientras depuras.
- Chequea que los tamaños de gradiente sean similares entre capas.
- Usa `.to(device)` en el modelo y en los datos.