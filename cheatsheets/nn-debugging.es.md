---
id: nn-debugging
title: Debugging Neural Network Training
code: DN
subtitle: Detecta errores silenciosos en el entrenamiento. Umbrales, inicialización, recorte, AMP y análisis de rendimiento.
hue: 12
sources: phases/03-deep-learning-core/08-weight-initialization, phases/03-deep-learning-core/13-debugging-neural-networks, phases/00-setup-and-tooling/12-debugging-and-profiling, phases/19-capstone-projects/45-gradient-clipping-amp
source_hash: af3f0a481904da40
---

## Síntoma, causa, primer arreglo
type: troubleshooting
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pérdida pegada en -log(1/num_classes) | El modelo predice una distribución uniforme | Revisa el pipeline de datos y las etiquetas |
| Pérdida NaN tras unos pasos | Tasa de aprendizaje demasiado alta | Reduce el LR 10x |
| Pérdida NaN de inmediato | log(0) o división por cero | Agrega épsilon al log y a la división |
| La pérdida oscila salvajemente | LR muy alto o lote muy chico | Reduce LR, sube el tamaño del lote |
| La pérdida baja, luego se aplana | LR muy alto para la fase de ajuste fino | Agrega un calendario de decaimiento coseno o por pasos |
| Exactitud de entrenamiento alta, de prueba baja | Sobreajuste | Agrega dropout, weight decay, más datos |
| Exactitud de entrenamiento = prueba = azar | El modelo no aprende nada | Corre la prueba de sobreajuste en un solo lote |
| Todos los gradientes en cero | ReLUs muertos o un grafo desconectado | Cambia a LeakyReLU, revisa `.requires_grad` |

## Un paso de entrenamiento AMP
type: annotated-code
lang: python
from: phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

```python
self.optimizer.zero_grad(set_to_none=True)
with torch.amp.autocast(device_type=self.device_type, dtype=self.amp_dtype):
    loss = self._loss_fn(self.model(inputs), targets)
if not torch.isfinite(loss).all().item():   # salta, sin scaler.update()
    ...
self.scaler.scale(loss).backward()
self.scaler.unscale_(self.optimizer)        # antes del recorte
if has_non_finite_grad(self.model.parameters()):
    self.scaler.update()                    # reduce a la mitad el scale
pre_clip, post_clip = clip_global_l2_norm(list(self.model.parameters()), self.max_norm)
self.scaler.step(self.optimizer)
self.scaler.update()                        # cada paso
scale = self.scaler.get_scale()             # regístralo junto a lr y la norma
```

## Funciones de diagnóstico
type: task-table
from: phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py, phases/03-deep-learning-core/13-debugging-neural-networks/code/debug_neural_nets.py

| Tarea | Código |
|---|---|
| Forma, dtype, device, NaN de un tensor | `debug_print(name, tensor)` |
| Mapea la forma de cada capa | `check_shapes(model, sample_input)` |
| Encuentra gradientes NaN o Inf | `detect_nan(model, loss, step)` |
| Encuentra tensores en otro device | `check_devices(model, *tensors)` |
| Norma total, gradientes grandes o en cero | `check_gradient_health(model)` |
| Prueba que el bucle pueda aprender | `overfit_one_batch(model, x_batch, y_batch, criterion)` |
| Barrer la tasa de aprendizaje | `find_learning_rate(model, x_data, y_data, criterion)` |
| Compara retropropagación contra diferencias finitas | `gradient_check(model, x, y, criterion, eps=1e-4)` |

## Conecta un depurador a un modelo
type: annotated-code
lang: python
from: phases/03-deep-learning-core/13-debugging-neural-networks/code/debug_neural_nets.py, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

```python
debugger1 = NetworkDebugger(model1)        # engancha Linear, Conv2d, ReLU, LeakyReLU
debugger1.record_loss(loss.item())          # llama una vez por paso
debugger1.print_report()                    # pérdida, activación, chequeos de gradiente
debugger1.remove_hooks()
with torch.autograd.detect_anomaly():       # detección integrada de NaN e Inf
    loss.backward()
```

## Umbrales que usan las comprobaciones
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
| `final_loss` del sobreajuste | > 0.1 | FALLO: el modelo o el bucle están rotos |
| `start_lr` | 1e-7 | El LR finder barre hasta `end_lr=10` |

## Inicialización por activación
type: concepts
from: phases/03-deep-learning-core/08-weight-initialization/docs/en.md, phases/03-deep-learning-core/08-weight-initialization/code/main.py

- **Inicialización en cero**: todas las neuronas quedan idénticas. Una neurona efectiva para cualquier ancho.
- **Regla de varianza**: $\mathrm{Var}(z) = \text{fan}_{\text{in}} \cdot \mathrm{Var}(w) \cdot \mathrm{Var}(x)$
- **Xavier**: $\mathrm{Var}(w) = 2/(\text{fan}_{\text{in}} + \text{fan}_{\text{out}})$ para sigmoid y tanh.
- **Kaiming**: $\mathrm{Var}(w) = 2/\text{fan}_{\text{in}}$ para ReLU, Leaky ReLU, GELU y Swish.
- **Escalado residual**: escala capas residuales por $1/\sqrt{2N}$ para $N$ capas.
- **Aleatorio N(0,1)**: explota en la capa 5. **N(0,0.01)**: se desvanece en la capa 10.
- **Chequeo**: las magnitudes de activación quedan entre 0.5 y 2.0 por todas las capas.
- **PyTorch**: `nn.Linear(512, 256)` usa por defecto Kaiming uniform.

## Bugs comunes de PyTorch
type: troubleshooting
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La pérdida oscila, los gradientes acumulan | Sin `optimizer.zero_grad()` | Llámalo antes de `loss.backward()` |
| La exactitud de prueba varía entre corridas | Sin `model.eval()` al evaluar | Agrega `model.eval()` y `torch.no_grad()` |
| Resultados incorrectos, sin error | Difusión silenciosa de formas | Imprime las formas tras cada operación |
| `RuntimeError: expected CUDA tensor` | Desajuste de CPU y GPU | Usa `.to(device)` en el modelo Y en los datos |
| El grafo crece para siempre, OOM | Tensores sin separar | Usa `.detach()` o `with torch.no_grad()` |
| `RuntimeError: modified by in-place operation` | Una operación in-place rompe autograd | Reemplaza `x += 1` por `x = x + 1` |
| La pérdida se queda en el nivel del azar | Entradas sin normalizar | Normaliza las entradas a mean=0, std=1 |
| Cross-entropy espera `Long`, llegó `Float` | Las etiquetas tienen el dtype equivocado | Convierte las etiquetas: `labels.long()` |

## Orden de recorte y escalado
type: architecture
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

```arch
node | fwd | 1,1 | Pasada directa en autocast | pérdida en FP32 | process
node | fin | 2,1 | ¿pérdida finita? | no: saltar paso | process
node | bwd | 3,1 | scale(loss).backward | gradientes FP16 | gpu
node | uns | 4,1 | unscale_ del optimizador | gradientes reales | process
node | nan | 4,2 | ¿Grad NaN o Inf? | sí: saltar, el update se reduce a la mitad | process
node | clip | 3,2 | clip_grad_norm_ | max_norm 1.0 | process
node | step | 2,2 | scaler.step | paso del optimizador | process
node | upd | 1,2 | scaler.update | duplica o reduce | store
edge | fwd | fin |
edge | fin | bwd | finita
edge | bwd | uns |
edge | uns | nan |
edge | nan | clip | limpio
edge | clip | step |
edge | step | upd |
```

## La pérdida no baja: verifica en este orden
type: flow
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

1. **Tasa de aprendizaje**: demasiado alta, la pérdida oscila o explota. Demasiado baja, la pérdida apenas se mueve.
2. **Tasa de aprendizaje**: prueba 3 tasas 10x apartadas, por ejemplo 1e-2, 1e-3, 1e-4.
3. **Gradientes**: todos en cero significa ReLUs muertos o gradientes que se desvanecen.
4. **Gradientes**: NaN o Inf significa gradientes que explotan.
5. **Pipeline de datos**: etiquetas desordenadas dan exactitud de azar.
6. **Pipeline de datos**: un bug de preprocesamiento hace que el modelo aprenda ruido.
7. **Arquitectura**: muy chica hace subajuste. Muy profunda es difícil de optimizar.

## Perfila e inspecciona
type: command-table
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

| Comando | Qué hace |
|---|---|
| `python -m cProfile -s cumtime train.py` | Cada llamada de función, ordenado por tiempo acumulado |
| `kernprof -l -v train.py` | Tiempo línea por línea para funciones `@profile` |
| `python -m memory_profiler your_script.py` | Uso de memoria línea por línea |
| `tracemalloc.take_snapshot()` | Memoria CPU por línea tras `tracemalloc.start()` |
| `torch.cuda.memory_summary()` | Memoria GPU asignada y en caché |
| `tensorboard --logdir=runs` | Curvas de pérdida, histogramas de pesos y gradientes |
| `breakpoint()` | Para en pdb. `p outputs.shape`, `c` continúa, `q` sale |
| `python3 code/main.py` | Demo de recorte y AMP. Al menos una fila es un `SKIP` |

## Números a vigilar
type: qa
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

- **¿Qué hace un GradScaler sano?** Sube en potencias de dos hasta ~`2^17` o `2^18`.
- **¿Cuándo la tasa de saltos alerta?** Sobre 5 por ciento en ventana móvil de 1,000 pasos.
- **¿El factor de escala nunca cambia?** La ruta de salto olvida `scaler.update()`.
- **¿La carga de datos toma 60% del tiempo?** Pon `num_workers > 0` en el DataLoader.
- **¿Sin memoria?** Reduce el lote primero. Luego usa `torch.cuda.empty_cache()`.
- **¿Exactitud de prueba 99%?** Busca fuga de datos. Divide y luego preprocesa.
- **¿La pérdida baja en entrenamiento y sube en validación?** El modelo hace sobreajuste.

## Lista de verificación antes del entrenamiento completo
type: tips
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

- Corre la prueba de sobreajuste en un solo lote. Si falla, para.
- Imprime el resumen del modelo y verifica los parámetros.
- Corre una pasada directa con datos aleatorios. Verifica la forma de salida.
- Entrena 5 épocas. Verifica que la pérdida disminuya.
- Verifica activaciones y gradientes.
- Imprime 5 muestras con etiquetas.
- Registra pérdida, LR y normas de gradiente.
