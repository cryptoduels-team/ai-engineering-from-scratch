---
id: deep-learning-training
title: Training Neural Networks
code: TN
subtitle: Elige cómo inicializar, normalizar, regularizar y optimizar el modelo. Investiga anomalías en la pérdida.
hue: 270
sources: phases/03-deep-learning-core/03-backpropagation, phases/03-deep-learning-core/04-activation-functions, phases/03-deep-learning-core/06-optimizers, phases/03-deep-learning-core/07-regularization, phases/03-deep-learning-core/08-weight-initialization, phases/03-deep-learning-core/09-learning-rate-schedules, phases/03-deep-learning-core/13-debugging-neural-networks
source_hash: 1b7829256d417a05
---

## Un paso de AdamW
type: architecture
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

```arch
node | loss | 1,1 | Pérdida | resultado del paso hacia delante
node | bwd | 2,1 | loss.backward() | calcula gradientes con la regla de la cadena
node | clip | 3,1 | clip_grad_norm_ | max_norm=1.0
node | m | 1,2 | Momento 1, m_t | media, beta1 0.9
node | v | 2,2 | Momento 2, v_t | media de cuadrados, beta2 0.999
node | hat | 3,2 | Corrección del sesgo | divide entre 1 - beta^t
node | upd | 2,3 | Paso de Adam | lr · m̂ / (√v̂ + ε)
node | wd | 3,3 | Decaimiento desacoplado | resta lr · λ · w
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

1. **zero_grad**: limpia los gradientes del último lote.
2. **Paso hacia delante**: procesa el lote.
3. **Pérdida**: compara la salida con los valores objetivo.
4. **backward**: calcula el gradiente de cada parámetro.
5. **Recorte**: limita la norma global del gradiente (opcional).
6. **step**: el optimizador actualiza los pesos.
7. **Planificación**: `scheduler.step()` viene después de `optimizer.step()`.

## Entrenamiento con AdamW y descenso cosenoidal
type: annotated-code
lang: python
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md

```python
optimizer = optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)
scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=100)
for epoch in range(100):
    optimizer.zero_grad()
    output = model(torch.randn(32, 784))
    loss = torch.nn.functional.cross_entropy(output, torch.randint(0, 10, (32,)))
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    optimizer.step()
    scheduler.step()   # después de optimizer.step()
# Warmup y luego cosine, de HuggingFace
scheduler = get_cosine_schedule_with_warmup(
    optimizer, num_warmup_steps=2000, num_training_steps=100000)
```

## Fórmulas clave
type: concepts
from: phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md

- **Regla de la cadena**: $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$
- **Momentos de Adam**: $m_t = \beta_1 m_{t-1} + (1 - \beta_1) \cdot \text{gradient}$ y $v_t = \beta_2 v_{t-1} + (1 - \beta_2) \cdot \text{gradient}^2$
- **Corrección de sesgo**: $\hat{m} = \frac{m_t}{1 - \beta_1^t}$ y $\hat{v} = \frac{v_t}{1 - \beta_2^t}$
- **Actualización de AdamW**: $w = w - \text{lr} \cdot \frac{\hat{m}}{\sqrt{\hat{v}} + \epsilon} - \text{lr} \cdot \lambda w$
- **Descenso cosenoidal**: $\text{lr}(t) = \text{lr}_{\min} + 0.5 \cdot (\text{lr}_{\max} - \text{lr}_{\min}) \cdot \left(1 + \cos\left(\frac{\pi t}{T}\right)\right)$
- **Calentamiento lineal**: $\text{lr}(t) = \text{lr}_{\max} \cdot \frac{t}{\text{warmup\_steps}} \quad \text{para } t < \text{warmup\_steps}$
- **Varianza de inicialización**: Kaiming $\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}}}$, Xavier $\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}$
- **Dropout invertido**: $\text{output} = \text{activation}(z) \cdot \text{mask} / (1 - p)$ durante el entrenamiento

## Elige por situación
type: command-table
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/docs/en.md

| Situación | Elección |
|---|---|
| Transformer o LLM | AdamW, lr=1e-4, wd=0.01-0.1 |
| CNN o ResNet | SGD + Momentum, lr=0.1, momentum=0.9 |
| GAN | Adam, lr=2e-4, beta1=0.5 |
| Ajuste fino | AdamW, lr=2e-5, wd=0.01 |
| Aún no sabes | AdamW, lr=3e-4, wd=0.01 |
| Capas con sigmoide o tanh | Inicialización de Xavier |
| Capas ReLU, GELU o Swish | Inicialización de Kaiming |
| Capas residuales del transformer | escala por 1/sqrt(2N), N capas |

## Inicialización, normalización y regularización
type: task-table
from: phases/03-deep-learning-core/08-weight-initialization/docs/en.md, phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

| Tarea | Código |
|---|---|
| Inicialización de Kaiming para ReLU | `nn.init.kaiming_normal_(layer.weight, nonlinearity='relu')` |
| Inicialización de Xavier | `nn.init.xavier_uniform_(layer.weight)` |
| BatchNorm tras una capa lineal | `nn.BatchNorm1d(256)` |
| LayerNorm en un transformer | `nn.LayerNorm(d_model)` |
| Dropout en un MLP | `nn.Dropout(0.3)` |
| Descenso cosenoidal con mínimo | `CosineAnnealingLR(optimizer, T_max=1000, eta_min=1e-5)` |
| Halla el primer NaN o Inf | `with torch.autograd.detect_anomaly():` |
| Mide la norma del gradiente | `torch.nn.utils.clip_grad_norm_(model.parameters(), float("inf"))` |

## Valores por defecto del optimizador
type: defaults
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| lr de Adam | 0.001 | cambia lr primero |
| beta1 | 0.9 | casi nunca se cambia |
| beta2 | 0.999 | cámbialo en segundo lugar si hace falta |
| epsilon | 1e-8 | casi nunca se cambia |
| weight_decay de AdamW | 0.01 | independiente de la tasa adaptativa |
| momentum de SGD | 0.9 | sobre los últimos ~10 gradientes |
| weight_decay de SGD en CNNs | 1e-4 | descenso escalonado o cosenoidal |
| max_norm del gradiente | 1.0 | recorte por norma global |

## Regularización y tasa de aprendizaje
type: defaults
from: phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Dropout, transformers | 0.1 | modelos con LayerNorm |
| Dropout, MLPs | 0.5 | la mitad de las neuronas apagadas |
| momentum de BatchNorm | 0.1 | 90% anterior y 10% nuevo |
| eps de BatchNorm | 1e-5 | sumado a la varianza |
| Calentamiento | 3-5% | de los pasos totales |
| Mínimo eta_min | 1e-5 | tasa mínima |
| Factor de reducción | 0.1 | en épocas fijadas |
| eps para acotar log | 1e-7 | mantiene log(p) finito |

## Solución de problemas
type: troubleshooting
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pérdida de -log(1/num_classes) | predicción uniforme | revisa datos y etiquetas |
| Pérdida NaN tras varios pasos | tasa de aprendizaje alta | reduce la tasa 10x |
| Pérdida NaN inicial | log(0) o div. por cero | acota a [eps, 1-eps] |
| La pérdida oscila | `optimizer.zero_grad()` falta | antes de `loss.backward()` |
| Prueba inestable | falta `model.eval()` | `model.eval()` y `torch.no_grad()` |
| Acierta al entrenar, falla en pruebas | sobreajuste | dropout, regularización, más datos |
| Gradientes en cero | ReLUs muertas, grafo roto | LeakyReLU, `.requires_grad` |
| Capas tempranas estancadas | sigmoide: derivada máxima 0.25 | ReLU o GELU, Kaiming |

## Glosario
type: glossary
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

- **SGD**: descenso de gradiente estocástico sobre un minilote.
- **AdamW**: Adam con decaimiento de pesos desacoplado.
- **BatchNorm**: normaliza cada característica a través del minilote.
- **LayerNorm**: normaliza cada muestra a través de sus características.
- **RMSNorm**: LayerNorm sin restar la media.
- **1cycle**: la tasa sube y luego baja en un solo ciclo.
- **SGDR**: descenso cosenoidal con reinicios.
- **Prueba de tasas**: sube la tasa en una prueba breve hasta que la pérdida diverja.

## Preguntas
type: qa
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/07-regularization/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/docs/en.md

- **¿Por qué AdamW y no Adam más L2?** Adam escala el término L2 por su tasa adaptativa. AdamW encoge cada peso en la misma proporción.
- **¿Para qué sirve el calentamiento?** Los momentos de Adam parten de cero y las primeras estimaciones son poco fiables.
- **¿Por qué corrección de sesgo?** En el paso 1 con beta1 0.9, m es 0.1 veces el gradiente.
- **¿Por qué LayerNorm en transformers?** No depende del lote ni de la longitud de la secuencia.
- **¿Por qué Kaiming para ReLU?** ReLU anula la mitad de las activaciones, así que la varianza es 2/fan_in.

## Consejos
type: tips
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/03-deep-learning-core/06-optimizers/docs/en.md

- Intenta sobreajustar un solo lote. La pérdida debería acercarse a cero.
- Prueba 3 tasas de aprendizaje separadas por un factor de 10.
- Si solo ajustas un hiperparámetro, elige la tasa de aprendizaje.
- Al depurar, imprime las dimensiones tras cada operación.
- Verifica que los gradientes tengan tamaño similar entre capas.
- Usa `.to(device)` en el modelo y en los datos.