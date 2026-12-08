---
id: optimizers-schedules
title: Optimizers and Learning Rate Schedules
code: OL
subtitle: Pick SGD, Adam or AdamW, shape the learning rate, then clip, scale and accumulate gradients safely.
hue: 28
sources: phases/03-deep-learning-core/06-optimizers, phases/03-deep-learning-core/09-learning-rate-schedules, phases/19-capstone-projects/44-cosine-lr-warmup, phases/19-capstone-projects/45-gradient-clipping-amp, phases/19-capstone-projects/46-gradient-accumulation
source_hash: 6af6a467fef2cb6e
---

## Optimizers, lado a lado
type: comparison
span: 2
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/06-optimizers/code/main.py

| Optimizer | Defaults | Comportamiento |
|---|---|---|
| `SGD` | `lr=0.01` | Un rate para todos los pesos. Oscila a través de un valle |
| `SGDMomentum` | `lr=0.01, beta=0.9` | Conserva ~los últimos 10 gradientes. 3,000-5,000 pasos, no 10,000 |
| RMSProp | `epsilon=1e-8` | Divide cada gradiente por el RMS en corrida |
| `Adam` | `lr=0.001, beta1=0.9, beta2=0.999` | Momentum más RMSProp más bias correction |
| `AdamW` | `weight_decay=0.01` | Igual que Adam. El decay no se escala por el factor adaptativo |

## Reglas de update
type: concepts
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

- **SGD**: $w = w - \text{lr} \cdot g$
- **Momentum**: $m_t = \beta m_{t-1} + g$, luego $w = w - \text{lr} \cdot m_t$
- **RMSProp**: $s_t = \beta s_{t-1} + (1 - \beta) g^2$, step $\text{lr} \cdot g / (\sqrt{s_t} + \epsilon)$
- **Momentos de Adam**: $m_t = \beta_1 m_{t-1} + (1 - \beta_1) g$ y $v_t = \beta_2 v_{t-1} + (1 - \beta_2) g^2$
- **Bias correction**: $\hat{m} = m_t / (1 - \beta_1^t)$. Importa para los primeros ~10 pasos.
- **Step de Adam**: $w = w - \text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)$
- **Step de AdamW**: el step de Adam, luego $- \text{lr} \cdot \lambda w$ sobre los pesos.

## Usa cada optimizer cuando
type: tips
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

- Usa AdamW para un transformer o LLM: lr=1e-4, wd=0.01-0.1.
- Usa SGD + Momentum para una CNN o ResNet: lr=0.1, momentum=0.9, weight_decay=1e-4.
- Usa Adam para un GAN: lr=2e-4, beta1=0.5.
- Usa AdamW para fine-tuning: lr=2e-5, wd=0.01.
- Usa AdamW con lr=3e-4, wd=0.01 cuando aún no sabes.
- Cuando los defaults fallen, cambia el lr primero. Luego $\beta_2$. Casi nunca cambies $\beta_1$ ni $\epsilon$.

## Schedules, lado a lado
type: command-table
span: 2
from: phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/code/main.py, phases/19-capstone-projects/44-cosine-lr-warmup/code/main.py

| Comando | Qué hace |
|---|---|
| `constant_schedule(step, lr=0.01)` | Mismo rate cada paso. Úsalo para modelos chicos y debugging |
| `step_decay_schedule(step, lr=0.1, step_size=100, gamma=0.1)` | Corta el lr por gamma en pasos fijos. Bajadas abruptas pueden spikear el loss |
| `cosine_schedule(step, lr=0.01, total_steps=1000, lr_min=1e-5)` | Coseno desde lr hasta lr_min. El default seguro para un budget moderado |
| `warmup_cosine_schedule(step, lr=0.01, total_steps=1000, warmup_steps=100, lr_min=1e-5)` | Ramp lineal, luego coseno. Úsalo para un budget grande |
| `one_cycle_schedule(step, lr=0.01, total_steps=1000)` | Sube desde lr/25, luego baja a lr/10000. Úsalo para un budget chico |
| `CosineWithWarmup(warmup_steps, total_steps, lr_max, lr_min)` | Warmup más coseno con boundaries chequeados. Se fija en `lr_min` |
| `InverseSqrtWarmup(warmup_steps, lr_max)` | Warmup lineal, luego `lr_max * sqrt(warmup_steps / step)` |
| `LinearWarmupConstant(warmup_steps, lr_max)` | Warmup lineal, luego un `lr_max` plano. Un baseline de ablación |

## Elige un schedule
type: flow
from: phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md

1. **Total de pasos desconocido**: usa un LR constante con decay manual.
2. **Budget grande, días o semanas**: usa warmup más cosine decay. Warmup = 1-5% de los pasos.
3. **Budget moderado**: usa cosine annealing. Fija lr_min = lr_max / 10.
4. **Budget chico, horas**: usa 1cycle. Encuentra lr_max con el LR range test.
5. **Fine-tuning de un modelo Llama o GPT**: usa `get_cosine_schedule_with_warmup` con warmup = 3-5% de los pasos totales.

## Coseno con warmup lineal
type: annotated-code
lang: python
from: phases/19-capstone-projects/44-cosine-lr-warmup/code/main.py

```python
def lr(self, step: int) -> float:
    if step < 0:
        raise ValueError(f"step must be non-negative, got {step}")
    if self.warmup_steps > 0 and step <= self.warmup_steps:
        return self.lr_max * (step / self.warmup_steps)   # 0 at step 0
    if step >= self.total_steps:
        return self.lr_min                                 # floor, no extrapolation
    decay_span = max(1, self.total_steps - self.warmup_steps)
    progress = (step - self.warmup_steps) / decay_span
    cosine = 0.5 * (1.0 + math.cos(math.pi * progress))
    return self.lr_min + (self.lr_max - self.lr_min) * cosine
```

## Clip y scale en un paso
type: annotated-code
lang: python
from: phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

```python
self.optimizer.zero_grad(set_to_none=True)
with torch.amp.autocast(device_type=self.device_type, dtype=self.amp_dtype):
    predictions = self.model(inputs)
    loss = self._loss_fn(predictions, targets)
if not torch.isfinite(loss).all().item():   # skip, do not call update()
    return self._record_skip(...)
self.scaler.scale(loss).backward()
self.scaler.unscale_(self.optimizer)        # clip after unscale
if has_non_finite_grad(self.model.parameters()):
    self.scaler.update()                     # skip, the scaler halves
pre_clip, post_clip = clip_global_l2_norm(list(self.model.parameters()), self.max_norm)
self.scaler.step(self.optimizer)
self.scaler.update()                         # doubles or halves the factor
```

## Acumula gradientes
type: annotated-code
lang: python
from: phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/code/main.py

```python
accumulation_steps = effective_batch // (micro_batch * world_size)
for x, y in chunks(x_full, y_full, n):    # n micro-batches
    scaled = criterion(model(x), y) / n     # divide before backward
    scaled.backward()                       # grads sum in param.grad
opt.step()                                  # once per effective batch
with no_sync_context(model):                # all micro-batches but the last
    loss.backward()
```

## Números que hay que conocer
type: defaults
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| lr de Adam/AdamW | 1e-4 a 3e-4 | Fine-tuning usa 1e-5 a 5e-5 |
| Warmup | 1-5% | La lección 44 dice 1-3 percent de los pasos totales |
| `lr_min` | 10 percent | De `lr_max`. Cero deja el entrenamiento inconcluso |
| Step decay | $\gamma = 0.1$ | step_size = 30 baja el lr 10x cada 30 epochs |
| `max_norm` | 1.0 | El default para entrenamiento de language model |
| Factor de scaling | `2^17` | Una corrida sana satura cerca de `2^17` o `2^18` |
| Alerta de skip rate | 5 percent | Sobre una ventana móvil de 1,000 pasos |
| Check de acumulación | `max_abs_diff < 1e-4` | Batch completo contra micro-batches |

## Solución de problemas
type: troubleshooting
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El loss explota, pesos NaN | lr demasiado alto (lr > 0.01) | Baja el lr. Agrega warmup |
| El loss baja lento | lr demasiado bajo (lr < 0.00001) | Sube el lr. Barre `lr_max` primero |
| El loss oscila cerca de un mínimo | El lr constante es muy grande al final | Decay con coseno o pasos |
| El loss va vertical en un batch | Spike de la norma del gradiente | Clip la norma L2 global a 1.0 |
| El factor de scaling nunca cambió | Sin `update()` en la ruta de skip | Llama `scaler.update()` cada paso |
| El step del optimizer 16 veces demasiado grande | Loss sumado sobre micro-batches | Divide cada loss por `accum_steps` |
| Bugs sutiles de schedule | `scheduler.step()` primero | Llama `optimizer.step()` primero |
| Un warmup largo no escala | Warmup fijado como conteo absoluto | Fija el warmup como fracción de los pasos totales |

## Preguntas
type: qa
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md

- **¿Por qué warmup para Adam?** Sus estimaciones de momento empiezan en cero. Los primeros pasos usan estadísticas malas.
- **¿Por qué AdamW en vez de Adam más L2?** Cada parámetro recibe la misma reducción proporcional.
- **¿Por qué SGD para CNNs?** SGD encuentra mínimos más planos. A menudo generalizan mejor.
- **¿Qué necesita 1cycle?** El número total de pasos por adelantado.
- **¿La acumulación ahorra tiempo?** No. Duplicar `accum_steps` duplica el wall time por step del optimizer.
- **¿El autocast en CPU necesita loss scaling?** No. El autocast en CPU usa BF16 por defecto.