---
id: nn-debugging
title: Debugging Neural Network Training
code: DN
subtitle: Find silent training bugs from the symptom. Checks, thresholds, init rules, clipping and AMP order, profilers.
hue: 12
sources: phases/03-deep-learning-core/08-weight-initialization, phases/03-deep-learning-core/13-debugging-neural-networks, phases/00-setup-and-tooling/12-debugging-and-profiling, phases/19-capstone-projects/45-gradient-clipping-amp
source_hash: af3f0a481904da40
---

## Síntoma, causa, primer arreglo
type: troubleshooting
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Loss pegado en -log(1/num_classes) | El modelo predice una distribución uniforme | Revisa el pipeline de datos y los labels |
| Loss NaN tras unos pasos | Learning rate demasiado alto | Reduce el LR 10x |
| Loss NaN de inmediato | log(0) o división por cero | Agrega epsilon a log y división |
| El loss oscila salvajemente | LR muy alto o batch muy chico | Reduce LR, sube el batch size |
| El loss baja, luego se aplana | LR muy alto para la fase de fine-tuning | Agrega un schedule de decay coseno o por pasos |
| Train acc alta, test acc baja | Overfitting | Agrega dropout, weight decay, más datos |
| Train acc = test acc = azar | El modelo no aprende nada | Corre el test de overfit-one-batch |
| Todos los gradientes en cero | ReLUs muertos o un grafo detached | Cambia a LeakyReLU, revisa `.requires_grad` |

## Bugs comunes de PyTorch
type: troubleshooting
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El loss oscila, los gradientes acumulan | Sin `optimizer.zero_grad()` | Llámalo antes de `loss.backward()` |
| La test accuracy varía entre corridas | Sin `model.eval()` al testear | Agrega `model.eval()` y `torch.no_grad()` |
| Resultados incorrectos, sin error | Broadcasting silencioso de shapes | Imprime shapes tras cada operación |
| `RuntimeError: expected CUDA tensor` | Mismatch de CPU y GPU | Usa `.to(device)` en el modelo Y en los datos |
| El grafo crece para siempre, OOM | Tensors sin detach | Usa `.detach()` o `with torch.no_grad()` |
| `RuntimeError: modified by in-place operation` | Una operación in-place rompe autograd | Reemplaza `x += 1` por `x = x + 1` |
| El loss se queda en el nivel del azar | Inputs sin normalizar | Normaliza inputs a mean=0, std=1 |
| Cross-entropy espera `Long`, llegó `Float` | Los labels tienen el dtype equivocado | Castéa labels: `labels.long()` |

## El loss no baja: chequea en este orden
type: flow
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

1. **Learning rate**: demasiado alto, el loss oscila o explota. Demasiado bajo, el loss apenas se mueve.
2. **Learning rate**: prueba 3 rates 10x apartados, por ejemplo 1e-2, 1e-3, 1e-4.
3. **Gradientes**: todos en cero significa ReLUs muertos o gradientes que se desvanecen.
4. **Gradientes**: NaN o Inf significa gradientes que explotan.
5. **Pipeline de datos**: labels shufflados dan accuracy de azar.
6. **Pipeline de datos**: un bug de preprocessing hace que el modelo aprenda ruido.
7. **Arquitectura**: muy chica hace underfit. Muy profunda es difícil de optimizar.

## Funciones de diagnóstico
type: task-table
from: phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py, phases/03-deep-learning-core/13-debugging-neural-networks/code/debug_neural_nets.py

| Tarea | Código |
|---|---|
| Shape, dtype, device, NaN de un tensor | `debug_print(name, tensor)` |
| Mapea el shape de cada capa | `check_shapes(model, sample_input)` |
| Encuentra gradientes NaN o Inf | `detect_nan(model, loss, step)` |
| Encuentra tensors en otro device | `check_devices(model, *tensors)` |
| Norma total, gradientes grandes o en cero | `check_gradient_health(model)` |
| Prueba que el loop pueda aprender | `overfit_one_batch(model, x_batch, y_batch, criterion)` |
| Barrer el learning rate | `find_learning_rate(model, x_data, y_data, criterion)` |
| Compara backprop contra diferencias finitas | `gradient_check(model, x, y, criterion, eps=1e-4)` |

## Conecta un debugger a un modelo
type: annotated-code
lang: python
from: phases/03-deep-learning-core/13-debugging-neural-networks/code/debug_neural_nets.py, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

```python
debugger1 = NetworkDebugger(model1)        # hooks Linear, Conv2d, ReLU, LeakyReLU
debugger1.record_loss(loss.item())          # call once per step
debugger1.print_report()                    # loss, activation, gradient checks
debugger1.remove_hooks()
with torch.autograd.detect_anomaly():       # built-in NaN and Inf detection
    loss.backward()
```

## Umbrales que usan los checks
type: defaults
from: phases/03-deep-learning-core/13-debugging-neural-networks/code/debug_neural_nets.py, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `fraction_zero` | > 0.5 | Neuronas muertas. Usa LeakyReLU o un LR más bajo |
| `std` de la activación | < 1e-6 | Activaciones colapsadas |
| `abs_mean` del gradiente | < 1e-7 | Gradiente que se desvanece en esa capa |
| `abs_mean` del gradiente | > 100 | Gradiente que explota en esa capa |
| Ratio primer / último gradiente | > 100 | Gradientes que se desvanecen por profundidad |
| `rel_diff` | < 1e-5 | El gradient check pasa. > 1e-3 es un bug |
| `final_loss` del overfit | > 0.1 | FAIL: el modelo o el loop están rotos |
| `start_lr` | 1e-7 | El LR finder barre hasta `end_lr=10` |

## Inicialización por activación
type: concepts
from: phases/03-deep-learning-core/08-weight-initialization/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/code/main.py

- **Init en cero**: todas las neuronas quedan idénticas. Una neurona efectiva para cualquier ancho.
- **Regla de varianza**: $\mathrm{Var}(z) = \text{fan}_{\text{in}} \cdot \mathrm{Var}(w) \cdot \mathrm{Var}(x)$
- **Xavier**: $\mathrm{Var}(w) = 2/(\text{fan}_{\text{in}} + \text{fan}_{\text{out}})$ para sigmoid y tanh.
- **Kaiming**: $\mathrm{Var}(w) = 2/\text{fan}_{\text{in}}$ para ReLU, Leaky ReLU, GELU y Swish.
- **Scaling residual**: escala capas residuales por $1/\sqrt{2N}$ para $N$ capas.
- **Random N(0,1)**: explota en la capa 5. **N(0,0.01)**: se desvanece en la capa 10.
- **Chequeo**: las magnitudes de activación quedan entre 0.5 y 2.0 por todas las capas.
- **PyTorch**: `nn.Linear(512, 256)` usa por defecto Kaiming uniform.

## Orden de clip y scale
type: architecture
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

```arch
node | fwd | 1,1 | Forward in autocast | loss in FP32 | process
node | fin | 2,1 | isfinite loss? | no: skip step | process
node | bwd | 3,1 | scale(loss).backward | FP16 grads | gpu
node | uns | 4,1 | unscale_ optimizer | true gradients | process
node | nan | 4,2 | NaN or Inf grad? | yes: skip, update halves | process
node | clip | 3,2 | clip_grad_norm_ | max_norm 1.0 | process
node | step | 2,2 | scaler.step | optimizer step | process
node | upd | 1,2 | scaler.update | doubles or halves | store
edge | fwd | fin |
edge | fin | bwd | finite
edge | bwd | uns |
edge | uns | nan |
edge | nan | clip | clean
edge | clip | step |
edge | step | upd |
```

## Un paso de entrenamiento AMP
type: annotated-code
lang: python
from: phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

```python
self.optimizer.zero_grad(set_to_none=True)
with torch.amp.autocast(device_type=self.device_type, dtype=self.amp_dtype):
    loss = self._loss_fn(self.model(inputs), targets)
if not torch.isfinite(loss).all().item():   # skip, no scaler.update()
    ...
self.scaler.scale(loss).backward()
self.scaler.unscale_(self.optimizer)        # before the clip
if has_non_finite_grad(self.model.parameters()):
    self.scaler.update()                    # halves the scale
pre_clip, post_clip = clip_global_l2_norm(list(self.model.parameters()), self.max_norm)
self.scaler.step(self.optimizer)
self.scaler.update()                        # every step
scale = self.scaler.get_scale()             # log next to lr and norm
```

## Perfila e inspecciona
type: command-table
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

| Comando | Qué hace |
|---|---|
| `python -m cProfile -s cumtime train.py` | Cada llamada de función, ordenado por tiempo acumulado |
| `kernprof -l -v train.py` | Tiempo línea por línea para funciones `@profile` |
| `python -m memory_profiler your_script.py` | Uso de memoria línea por línea |
| `tracemalloc.take_snapshot()` | Memoria CPU por línea tras `tracemalloc.start()` |
| `torch.cuda.memory_summary()` | Memoria GPU asignada y cacheada |
| `tensorboard --logdir=runs` | Curvas de loss, histogramas de pesos y gradientes |
| `breakpoint()` | Para en pdb. `p outputs.shape`, `c` continúa, `q` sale |
| `python3 code/main.py` | Demo de clip y AMP. Al menos una fila es un `SKIP` |

## Números a vigilar
type: qa
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

- **¿Qué hace un scale de GradScaler sano?** Sube en potencias de dos hasta cerca de `2^17` o `2^18`.
- **¿Cuándo el skip rate es una alerta?** Sobre 5 percent en una ventana móvil de 1,000 pasos.
- **¿El scale nunca cambia?** La ruta de skip olvida `scaler.update()`.
- **¿La carga de datos toma 60% del tiempo?** Pon `num_workers > 0` en el DataLoader.
- **¿Out of memory?** Reduce el batch size primero. Luego usa `torch.cuda.empty_cache()`.
- **¿La test accuracy es 99%?** Busca fuga de datos. Split primero, preprocessing después.
- **¿El train loss baja y el val loss sube?** El modelo hace overfit.

## Checklist antes del entrenamiento completo
type: tips
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

- Corre el test de overfit-one-batch. Si falla, para.
- Imprime el summary del modelo. Verifica el conteo de parámetros.
- Corre un forward pass con datos random. Checa el shape del output.
- Entrena 5 epochs. Verifica que el loss disminuya.
- Checa estadísticas de activación y flujo de gradientes.
- Imprime 5 muestras random con labels.
- Loggea loss, learning rate y normas de gradiente durante el entrenamiento.