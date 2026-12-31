---
id: optimizers-schedules
title: Optimizers and Learning Rate Schedules
code: OL
subtitle: Elige SGD, Adam o AdamW, programa la tasa de aprendizaje y recorta, escala y acumula gradientes de forma segura.
hue: 28
sources: phases/03-deep-learning-core/06-optimizers, phases/03-deep-learning-core/09-learning-rate-schedules, phases/19-capstone-projects/44-cosine-lr-warmup, phases/19-capstone-projects/45-gradient-clipping-amp, phases/19-capstone-projects/46-gradient-accumulation
source_hash: 6af6a467fef2cb6e
---

## Comparación de optimizadores
type: comparison
span: 2
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/06-optimizers/code/main.py

| Optimizador | Valores por defecto | Comportamiento |
|---|---|---|
| `SGD` | `lr=0.01` | Misma tasa para todos los pesos. Oscila al cruzar un valle |
| `SGDMomentum` | `lr=0.01, beta=0.9` | Recuerda unos 10 gradientes. Requiere 3,000-5,000 pasos en vez de 10,000 |
| RMSProp | `epsilon=1e-8` | Divide el gradiente por su media cuadrática móvil |
| `Adam` | `lr=0.001, beta1=0.9, beta2=0.999` | Combina momento, RMSProp y corrección de sesgo |
| `AdamW` | `weight_decay=0.01` | Como Adam, pero el factor adaptativo no afecta al decaimiento de los pesos |

## Reglas de actualización
type: concepts
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

- **SGD**: $w = w - \text{lr} \cdot g$
- **Momentum**: $m_t = \beta m_{t-1} + g$, luego $w = w - \text{lr} \cdot m_t$
- **RMSProp**: $s_t = \beta s_{t-1} + (1 - \beta) g^2$, paso $\text{lr} \cdot g / (\sqrt{s_t} + \epsilon)$
- **Momentos de Adam**: $m_t = \beta_1 m_{t-1} + (1 - \beta_1) g$ y $v_t = \beta_2 v_{t-1} + (1 - \beta_2) g^2$
- **Corrección de sesgo**: $\hat{m} = m_t / (1 - \beta_1^t)$. Importa para los primeros ~10 pasos.
- **Paso de Adam**: $w = w - \text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)$
- **Paso de AdamW**: el paso de Adam, luego $- \text{lr} \cdot \lambda w$ sobre los pesos.

## Cuándo usar cada optimizador
type: tips
from: phases/03-deep-learning-core/06-optimizers/docs/en.md

- Usa AdamW para un transformer o LLM: lr=1e-4, wd=0.01-0.1.
- Usa SGD + Momentum para una CNN o ResNet: lr=0.1, momentum=0.9, weight_decay=1e-4.
- Usa Adam para una GAN: lr=2e-4, beta1=0.5.
- Usa AdamW para ajuste fino: lr=2e-5, wd=0.01.
- Si tienes dudas, empieza con AdamW, lr=3e-4 y wd=0.01.
- Si la configuración inicial falla, ajusta primero la tasa de aprendizaje y después $\beta_2$. Rara vez necesitas cambiar $\beta_1$ o $\epsilon$.

## Programación de la tasa de aprendizaje
type: command-table
span: 2
from: phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/code/main.py, phases/19-capstone-projects/44-cosine-lr-warmup/code/main.py

| Comando | Qué hace |
|---|---|
| `constant_schedule(step, lr=0.01)` | Tasa constante para modelos pequeños y depuración |
| `step_decay_schedule(step, lr=0.1, step_size=100, gamma=0.1)` | Multiplica la tasa por gamma a intervalos fijos. Una caída brusca puede disparar la pérdida |
| `cosine_schedule(step, lr=0.01, total_steps=1000, lr_min=1e-5)` | Descenso cosenoidal de lr a lr_min para presupuestos moderados |
| `warmup_cosine_schedule(step, lr=0.01, total_steps=1000, warmup_steps=100, lr_min=1e-5)` | Aumento lineal y descenso cosenoidal para presupuestos amplios |
| `one_cycle_schedule(step, lr=0.01, total_steps=1000)` | Sube desde lr/25 y baja a lr/10000. Ideal si hay poco tiempo |
| `CosineWithWarmup(warmup_steps, total_steps, lr_max, lr_min)` | Calentamiento y descenso cosenoidal con límites verificados. Se detiene en `lr_min` |
| `InverseSqrtWarmup(warmup_steps, lr_max)` | Calentamiento lineal y luego `lr_max * sqrt(warmup_steps / step)` |
| `LinearWarmupConstant(warmup_steps, lr_max)` | Calentamiento lineal y `lr_max` constante como referencia para la ablación |

## Cómo elegir el programa
type: flow
from: phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md

1. **Total de pasos desconocido**: usa una tasa constante y redúcela manualmente.
2. **Días o semanas**: dedica un 1-5% de los pasos al calentamiento y aplica un descenso cosenoidal.
3. **Presupuesto moderado**: usa descenso cosenoidal con lr_min = lr_max / 10.
4. **Pocas horas**: usa 1cycle. Prueba varias tasas para determinar lr_max.
5. **Ajuste fino de Llama o GPT**: usa `get_cosine_schedule_with_warmup` y dedica el 3-5% de los pasos al calentamiento.

## Calentamiento lineal y descenso cosenoidal
type: annotated-code
lang: python
from: phases/19-capstone-projects/44-cosine-lr-warmup/code/main.py

```python
def lr(self, step: int) -> float:
    if step < 0:
        raise ValueError(f"step must be non-negative, got {step}")
    if self.warmup_steps > 0 and step <= self.warmup_steps:
        return self.lr_max * (step / self.warmup_steps)   # 0 en el paso 0
    if step >= self.total_steps:
        return self.lr_min                                 # límite inferior, sin extrapolar
    decay_span = max(1, self.total_steps - self.warmup_steps)
    progress = (step - self.warmup_steps) / decay_span
    cosine = 0.5 * (1.0 + math.cos(math.pi * progress))
    return self.lr_min + (self.lr_max - self.lr_min) * cosine
```

## Recorte y escalado en un paso
type: annotated-code
lang: python
from: phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

```python
self.optimizer.zero_grad(set_to_none=True)
with torch.amp.autocast(device_type=self.device_type, dtype=self.amp_dtype):
    predictions = self.model(inputs)
    loss = self._loss_fn(predictions, targets)
if not torch.isfinite(loss).all().item():   # omite el paso sin llamar a update()
    return self._record_skip(...)
self.scaler.scale(loss).backward()
self.scaler.unscale_(self.optimizer)        # recorta tras deshacer el escalado
if has_non_finite_grad(self.model.parameters()):
    self.scaler.update()                     # omite el paso y reduce el factor a la mitad
pre_clip, post_clip = clip_global_l2_norm(list(self.model.parameters()), self.max_norm)
self.scaler.step(self.optimizer)
self.scaler.update()                         # duplica el factor o lo reduce a la mitad
```

## Valores de referencia
type: defaults
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| lr de Adam/AdamW | 1e-4 a 3e-4 | El ajuste fino usa 1e-5 a 5e-5 |
| Calentamiento | 1-5% | La lección 44 indica del 1 al 3 por ciento de los pasos |
| `lr_min` | 10 por ciento | De `lr_max`. Cero deja el entrenamiento inconcluso |
| Descenso escalonado | $\gamma = 0.1$ | Con step_size = 30 la tasa se divide entre 10 cada 30 épocas |
| `max_norm` | 1.0 | El valor por defecto para entrenamiento de modelos de lenguaje |
| Factor de escalado | `2^17` | Suele estabilizarse cerca de `2^17` o `2^18` |
| Alerta de tasa de saltos | 5 por ciento | Sobre una ventana móvil de 1,000 pasos |
| Prueba de acumulación | `max_abs_diff < 1e-4` | Compara el lote completo con los microlotes |

## Solución de problemas
type: troubleshooting
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La pérdida se dispara y hay pesos NaN | Tasa alta (lr > 0.01) | Reduce la tasa y añade calentamiento |
| La pérdida baja despacio | Tasa baja (lr < 0.00001) | Auméntala. Prueba primero `lr_max` |
| La pérdida oscila cerca del mínimo | Tasa final elevada | Aplica descenso cosenoidal o escalonado |
| Salto de pérdida en un lote | Pico en la norma del gradiente | Limita la norma L2 global a 1.0 |
| El factor de escalado nunca cambió | Sin `update()` en la ruta de salto | Llama `scaler.update()` cada paso |
| Paso 16 veces mayor de lo previsto | Se suman pérdidas de microlotes | Divide cada pérdida por `accum_steps` |
| Errores de programación de la tasa | `scheduler.step()` se ejecuta primero | Llama primero a `optimizer.step()` |
| El calentamiento no se adapta | Cantidad fija de pasos | Usa una fracción del total |

## Acumula gradientes
type: annotated-code
lang: python
from: phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/code/main.py

```python
accumulation_steps = effective_batch // (micro_batch * world_size)
for x, y in chunks(x_full, y_full, n):    # n microlotes
    scaled = criterion(model(x), y) / n     # divide antes de retropropagar
    scaled.backward()                       # suma los gradientes en param.grad
opt.step()                                  # una vez por lote efectivo
with no_sync_context(model):                # todos los microlotes menos el último
    loss.backward()
```

## Preguntas
type: qa
from: phases/03-deep-learning-core/06-optimizers/docs/en.md, phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md

- **¿Por qué necesita calentamiento Adam?** Los momentos parten de cero y las primeras estimaciones son poco fiables.
- **¿Por qué AdamW en vez de Adam más L2?** Cada parámetro recibe la misma reducción proporcional.
- **¿Por qué SGD para CNNs?** SGD encuentra mínimos más planos. A menudo generalizan mejor.
- **¿Qué necesita 1cycle?** El número total de pasos por adelantado.
- **¿Acumular ahorra tiempo?** No. Duplicar `accum_steps` duplica el tiempo real por paso del optimizador.
- **¿El autocast en CPU necesita escalado de pérdida?** No. El autocast en CPU usa BF16 por defecto.