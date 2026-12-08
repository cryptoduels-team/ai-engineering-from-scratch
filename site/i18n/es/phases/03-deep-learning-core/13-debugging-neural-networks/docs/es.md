# Depuración de redes neuronales

> Tu red compiló. Se ejecutó. Produjo un número. El número está mal y nada falló. Bienvenido al tipo más difícil de depuración -- el tipo donde no hay mensaje de error.

**Type:** Build
**Languages:** Python, PyTorch
**Prerequisites:** Fase 03 Lecciones 01-10 (especialmente retropropagación, funciones de pérdida y optimizadores)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Diagnosticar fallos comunes de redes neuronales (pérdida NaN, curva de pérdida plana, sobreajuste, oscilación) usando estrategias sistemáticas de depuración
- Aplicar la técnica "overfit one batch" (sobreajustar un solo batch) para verificar que tu arquitectura de modelo y tu bucle de entrenamiento son correctos
- Inspeccionar magnitudes de gradientes, distribuciones de activaciones y normas de los pesos para identificar problemas de gradientes que se desvanecen o explotan
- Construir una lista de comprobación de depuración que cubra el pipeline de datos, la arquitectura del modelo, la función de pérdida, el optimizador y la tasa de aprendizaje

## El problema

El software tradicional falla cuando está roto. Un puntero nulo lanza una excepción. Un error de tipos falla en tiempo de compilación. Un error off-by-one produce una salida claramente incorrecta.

Las redes neuronales no te dan ese lujo.

Una red neuronal rota se ejecuta hasta el final, imprime un valor de pérdida y produce predicciones. La pérdida puede disminuir. Las predicciones pueden parecer plausibles. Pero el modelo está mal de forma silenciosa -- aprende atajos, memoriza ruido o converge a un mínimo local inútil. Investigadores de Google estimaron que el 60-70% del tiempo de depuración de ML se dedica a errores "silenciosos" que no producen mensajes de error pero degradan la calidad del modelo.

La diferencia entre un modelo que funciona y uno roto suele ser una sola línea mal colocada: un `zero_grad()` faltante, una dimensión transpuesta, una tasa de aprendizaje desviada 10x. El célebre "Recipe for Training Neural Networks" (2019) abre con esto: "Los errores más comunes en redes neuronales son bugs que no provocan fallos."

Esta lección te enseña a encontrar esos bugs.

## El concepto

### La mentalidad de depuración

Olvídate de depurar imprimiendo y rezando. La depuración de redes neuronales requiere un enfoque sistemático porque el ciclo de retroalimentación es lento (de minutos a horas por cada ejecución de entrenamiento) y los síntomas son ambiguos (una mala pérdida puede significar 20 cosas distintas).

La regla de oro: **empieza simple, añade complejidad de una pieza a la vez y verifica cada pieza de forma independiente.**

```mermaid
flowchart TD
    A["Loss not decreasing"] --> B{"Check learning rate"}
    B -->|"Too high"| C["Loss oscillates or explodes"]
    B -->|"Too low"| D["Loss barely moves"]
    B -->|"Reasonable"| E{"Check gradients"}
    E -->|"All zeros"| F["Dead ReLUs or vanishing gradients"]
    E -->|"NaN/Inf"| G["Exploding gradients"]
    E -->|"Normal"| H{"Check data pipeline"}
    H -->|"Labels shuffled"| I["Random-chance accuracy"]
    H -->|"Preprocessing bug"| J["Model learns noise"]
    H -->|"Data is fine"| K{"Check architecture"}
    K -->|"Too small"| L["Underfitting"]
    K -->|"Too deep"| M["Optimization difficulty"]
```

### Síntoma 1: la pérdida no disminuye

Esta es la queja más común. El bucle de entrenamiento se ejecuta, las épocas avanzan una tras otra, y la pérdida se mantiene plana u oscila salvajemente.

**Tasa de aprendizaje incorrecta.** Demasiado alta: la pérdida oscila o salta a NaN. Demasiado baja: la pérdida disminuye tan lentamente que parece plana. Para Adam, empieza en 1e-3. Para SGD, empieza en 1e-1 o 1e-2. Prueba siempre 3 tasas de aprendizaje separadas 10x entre sí (p. ej., 1e-2, 1e-3, 1e-4) antes de concluir que otra cosa está mal.

**ReLU muertas.** Si una neurona ReLU recibe una entrada negativa grande, produce 0 y su gradiente es 0. Nunca vuelve a activarse. Si mueren suficientes neuronas, la red no puede aprender. Comprobación: imprime la fracción de activaciones que son exactamente 0 tras cada capa ReLU. Si más del 50% están muertas, cambia a LeakyReLU o reduce la tasa de aprendizaje.

**Gradientes que se desvanecen.** En redes profundas con activaciones sigmoid o tanh, los gradientes se reducen exponencialmente al propagarse hacia atrás. Para cuando llegan a la primera capa, son ~0. Las primeras capas dejan de aprender. Solución: usa ReLU/GELU, añade conexiones residuales o usa batch normalization.

**Gradientes que explotan.** El problema contrario -- los gradientes crecen exponencialmente. Común en RNNs y en redes muy profundas. La pérdida salta a NaN. Solución: recorte de gradientes (`torch.nn.utils.clip_grad_norm_`), una tasa de aprendizaje más baja o añadir normalización.

### Síntoma 2: la pérdida disminuye pero el modelo es malo

La pérdida baja. La exactitud de entrenamiento llega al 99%. Pero la exactitud de test es del 55%. O el modelo produce salidas sin sentido con datos reales.

**Sobreajuste.** El modelo memoriza los datos de entrenamiento en lugar de aprender patrones. La brecha entre la pérdida de entrenamiento y la de validación crece con el tiempo. Solución: más datos, dropout, weight decay, early stopping, aumento de datos.

**Fuga de datos.** Datos de test se filtraron al entrenamiento. La exactitud es sospechosamente alta. Causas comunes: barajar antes de dividir, preprocesar con estadísticas de todo el conjunto de datos, muestras duplicadas entre las diferentes divisiones. Solución: dividir primero, preprocesar después, comprobar duplicados.

**Errores de etiquetas.** El 5-10% de las etiquetas en la mayoría de los conjuntos de datos reales están mal (Northcutt et al., 2021 -- "Pervasive Label Errors in Test Sets"). El modelo aprende el ruido. Solución: usar confident learning para encontrar y corregir ejemplos mal etiquetados, o usar truncamiento de la pérdida para ignorar las muestras con mayor pérdida.

### Síntoma 3: NaN o Inf en la pérdida

El valor de la pérdida se convierte en `nan` o `inf`. El entrenamiento está muerto.

**Tasa de aprendizaje demasiado alta.** Las actualizaciones del gradiente sobrepasan tanto que los pesos explotan. Solución: reducir 10x.

**log(0) o log(negativo).** La pérdida de entropía cruzada calcula `log(p)`. Si tu modelo produce exactamente 0 o una probabilidad negativa, el log explota. Solución: limitar (clamp) las predicciones a `[eps, 1-eps]` donde `eps=1e-7`.

**División por cero.** Batch normalization divide por la desviación estándar. Un batch con valores constantes tiene std=0. Solución: añadir epsilon al denominador (PyTorch lo hace por defecto, pero las implementaciones personalizadas podrían no hacerlo).

**Desbordamiento numérico.** Activaciones grandes que entran en `exp()` producen Inf. Softmax es especialmente propenso. Solución: restar el máximo antes de exponenciar (el truco log-sum-exp).

### Técnica 1: comprobación de gradientes

Compara tus gradientes analíticos (de la retropropagación) con los gradientes numéricos (de diferencias finitas). Si no coinciden, tu pase hacia atrás tiene un bug.

Gradiente numérico para el parámetro `w`:

```math
\text{grad\_numerical} = \frac{\text{loss}(w + \text{eps}) - \text{loss}(w - \text{eps})}{2 \cdot \text{eps}}
```

Métrica de concordancia (diferencia relativa):

```math
\text{rel\_diff} = \frac{\lvert \text{grad\_analytical} - \text{grad\_numerical} \rvert}{\max(\lvert \text{grad\_analytical} \rvert, \lvert \text{grad\_numerical} \rvert, 10^{-8})}
```

Si `rel_diff < 1e-5`: correcto. Si `rel_diff > 1e-3`: casi con seguridad hay un bug.

```mermaid
flowchart LR
    A["Parameter w"] --> B["w + eps"]
    A --> C["w - eps"]
    B --> D["Forward pass"]
    C --> E["Forward pass"]
    D --> F["loss+"]
    E --> G["loss-"]
    F --> H["(loss+ - loss-) / 2eps"]
    G --> H
    H --> I["Compare to backprop gradient"]
```

### Técnica 2: estadísticas de activaciones

Monitoriza la media y la desviación estándar de las activaciones después de cada capa durante el entrenamiento. Las redes sanas mantienen activaciones con media cercana a 0 y std cercana a 1 (tras la normalización) o al menos acotadas.

| Indicador de salud | Media | Std | Diagnóstico |
|-----------------|------|-----|-----------|
| Saludable | ~0 | ~1 | La red aprende con normalidad |
| Saturada | >>0 o <<0 | ~0 | Activaciones estancadas en valores extremos |
| Muerta | 0 | 0 | Las neuronas están muertas (todo ceros) |
| Explotando | >>10 | >>10 | Activaciones creciendo sin límite |

### Técnica 3: visualización del flujo de gradientes

Grafica la magnitud media del gradiente por capa. En una red sana, las magnitudes de los gradientes deberían ser aproximadamente similares entre capas. Si las capas tempranas tienen gradientes 1000x más pequeños que las capas posteriores, tienes gradientes que se desvanecen.

```mermaid
graph LR
    subgraph "Healthy Gradient Flow"
        L1["Layer 1<br/>grad: 0.05"] --- L2["Layer 2<br/>grad: 0.04"] --- L3["Layer 3<br/>grad: 0.06"] --- L4["Layer 4<br/>grad: 0.05"]
    end
```

```mermaid
graph LR
    subgraph "Vanishing Gradient Flow"
        V1["Layer 1<br/>grad: 0.0001"] --- V2["Layer 2<br/>grad: 0.003"] --- V3["Layer 3<br/>grad: 0.02"] --- V4["Layer 4<br/>grad: 0.08"]
    end
```

### Técnica 4: el test de overfit-one-batch

La técnica de depuración más importante de todo el deep learning.

Toma un batch pequeño (8-32 muestras). Entrena sobre él durante más de 100 iteraciones. La pérdida debería bajar casi a cero y la exactitud de entrenamiento debería llegar al 100%. Si no es así, tu modelo o tu bucle de entrenamiento tienen un bug fundamental -- no pases al entrenamiento completo.

Este test detecta:
- Funciones de pérdida rotas
- Pases hacia atrás rotos
- Una arquitectura demasiado pequeña para representar los datos
- Un optimizador no conectado a los parámetros del modelo
- Datos y etiquetas desalineados

Esto toma 30 segundos en ejecutarse y ahorra horas de depurar entrenamientos completos.

### Técnica 5: el buscador de tasa de aprendizaje

Leslie Smith (2017) propuso barrer la tasa de aprendizaje desde un valor muy pequeño (1e-7) hasta uno muy grande (10) a lo largo de una época, registrando la pérdida. Grafica la pérdida frente a la tasa de aprendizaje. La tasa de aprendizaje óptima es aproximadamente 10x más pequeña que la tasa en la que la pérdida empieza a descender más rápido.

```mermaid
graph TD
    subgraph "LR Finder Plot"
        direction LR
        A["1e-7: loss=2.3"] --> B["1e-5: loss=2.3"]
        B --> C["1e-3: loss=1.8"]
        C --> D["1e-2: loss=0.9 -- steepest"]
        D --> E["1e-1: loss=0.5"]
        E --> F["1.0: loss=NaN -- too high"]
    end
```

Mejor LR en este ejemplo: ~1e-3 (un orden de magnitud antes del punto de mayor pendiente).

### Bugs comunes en PyTorch

Estos son los bugs que consumen más horas colectivas en la comunidad de PyTorch:

| Bug | Síntoma | Solución |
|-----|---------|-----|
| Olvidar `optimizer.zero_grad()` | Los gradientes se acumulan entre batches, la pérdida oscila | Añadir `optimizer.zero_grad()` antes de `loss.backward()` |
| Olvidar `model.eval()` en tiempo de test | Dropout y batch norm se comportan de forma distinta, la exactitud de test varía entre ejecuciones | Añadir `model.eval()` y `torch.no_grad()` |
| Formas de tensor incorrectas | El broadcasting silencioso produce resultados incorrectos, sin error | Imprimir las formas tras cada operación durante la depuración |
| Desajuste CPU/GPU | `RuntimeError: expected CUDA tensor` | Usar `.to(device)` en el modelo Y en los datos |
| No hacer detach de los tensores | El grafo de cómputo crece indefinidamente, OOM | Usar `.detach()` o `with torch.no_grad()` |
| Operaciones in-place que rompen autograd | `RuntimeError: modified by in-place operation` | Reemplazar `x += 1` por `x = x + 1` |
| Datos sin normalizar | Pérdida estancada en el nivel de azar | Normalizar las entradas a media=0, std=1 |
| Etiquetas con dtype incorrecto | La entropía cruzada espera `Long`, recibió `Float` | Convertir el tipo de las etiquetas: `labels.long()` |

### La tabla maestra de depuración

| Síntoma | Causa probable | Qué probar primero |
|---------|-------------|-------------------|
| Pérdida estancada en -log(1/num_classes) | El modelo predice una distribución uniforme | Revisa el pipeline de datos, verifica que las etiquetas coincidan con las entradas |
| Pérdida NaN tras unos pasos | Tasa de aprendizaje demasiado alta | Reduce la LR 10x |
| Pérdida NaN de inmediato | log(0) o división por cero | Añade epsilon a las operaciones de log/división |
| Pérdida oscilando salvajemente | LR demasiado alta o batch demasiado pequeño | Reduce la LR, aumenta el tamaño del batch |
| La pérdida disminuye y luego se estanca | LR demasiado alta para la fase de fine-tuning | Añade una programación de LR (decaimiento coseno o por pasos) |
| Exactitud de entrenamiento alta, de test baja | Sobreajuste | Añade dropout, weight decay, más datos |
| Exactitud de entrenamiento = exactitud de test = azar | El modelo no aprende nada | Ejecuta el test de overfit-one-batch |
| Exactitud de entrenamiento = exactitud de test pero ambas bajas | Subajuste | Modelo más grande, más capas, más características |
| Gradientes todos en cero | ReLUs muertas o grafo de cómputo desconectado | Cambia a LeakyReLU, revisa `.requires_grad` |
| Sin memoria durante el entrenamiento | Batch demasiado grande o grafo no liberado | Reduce el tamaño del batch, usa `torch.no_grad()` para evaluación |

```figure
learning-curves
```

## Constrúyelo

Un kit de herramientas de diagnóstico que monitoriza activaciones, gradientes y curvas de pérdida. Romperás deliberadamente una red y usarás el kit para diagnosticar cada problema.

### Paso 1: la clase NetworkDebugger

Se engancha a un modelo de PyTorch para registrar estadísticas de activaciones y gradientes por capa.

```python
import torch
import torch.nn as nn
import math


class NetworkDebugger:
    def __init__(self, model):
        self.model = model
        self.activation_stats = {}
        self.gradient_stats = {}
        self.loss_history = []
        self.lr_losses = []
        self.hooks = []
        self._register_hooks()

    def _register_hooks(self):
        for name, module in self.model.named_modules():
            if isinstance(module, (nn.Linear, nn.Conv2d, nn.ReLU, nn.LeakyReLU)):
                hook = module.register_forward_hook(self._make_activation_hook(name))
                self.hooks.append(hook)
                hook = module.register_full_backward_hook(self._make_gradient_hook(name))
                self.hooks.append(hook)

    def _make_activation_hook(self, name):
        def hook(module, input, output):
            with torch.no_grad():
                out = output.detach().float()
                self.activation_stats[name] = {
                    "mean": out.mean().item(),
                    "std": out.std().item(),
                    "fraction_zero": (out == 0).float().mean().item(),
                    "min": out.min().item(),
                    "max": out.max().item(),
                }
        return hook

    def _make_gradient_hook(self, name):
        def hook(module, grad_input, grad_output):
            if grad_output[0] is not None:
                with torch.no_grad():
                    grad = grad_output[0].detach().float()
                    self.gradient_stats[name] = {
                        "mean": grad.mean().item(),
                        "std": grad.std().item(),
                        "abs_mean": grad.abs().mean().item(),
                        "max": grad.abs().max().item(),
                    }
        return hook

    def record_loss(self, loss_value):
        self.loss_history.append(loss_value)

    def check_loss_health(self):
        if len(self.loss_history) < 2:
            return "NOT_ENOUGH_DATA"
        recent = self.loss_history[-10:]
        if any(math.isnan(v) or math.isinf(v) for v in recent):
            return "NAN_OR_INF"
        if len(self.loss_history) >= 20:
            first_half = sum(self.loss_history[:10]) / 10
            second_half = sum(self.loss_history[-10:]) / 10
            if second_half >= first_half * 0.99:
                return "NOT_DECREASING"
        if len(recent) >= 5:
            diffs = [recent[i+1] - recent[i] for i in range(len(recent)-1)]
            if max(diffs) - min(diffs) > 2 * abs(sum(diffs) / len(diffs)):
                return "OSCILLATING"
        return "HEALTHY"

    def check_activations(self):
        issues = []
        for name, stats in self.activation_stats.items():
            if stats["fraction_zero"] > 0.5:
                issues.append(f"DEAD_NEURONS: {name} has {stats['fraction_zero']:.0%} zero activations")
            if abs(stats["mean"]) > 10:
                issues.append(f"EXPLODING_ACTIVATIONS: {name} mean={stats['mean']:.2f}")
            if stats["std"] < 1e-6:
                issues.append(f"COLLAPSED_ACTIVATIONS: {name} std={stats['std']:.2e}")
        return issues if issues else ["HEALTHY"]

    def check_gradients(self):
        issues = []
        grad_magnitudes = []
        for name, stats in self.gradient_stats.items():
            grad_magnitudes.append((name, stats["abs_mean"]))
            if stats["abs_mean"] < 1e-7:
                issues.append(f"VANISHING_GRADIENT: {name} abs_mean={stats['abs_mean']:.2e}")
            if stats["abs_mean"] > 100:
                issues.append(f"EXPLODING_GRADIENT: {name} abs_mean={stats['abs_mean']:.2e}")
        if len(grad_magnitudes) >= 2:
            first_mag = grad_magnitudes[0][1]
            last_mag = grad_magnitudes[-1][1]
            if last_mag > 0 and first_mag / last_mag > 100:
                issues.append(f"GRADIENT_RATIO: first/last = {first_mag/last_mag:.0f}x (vanishing)")
        return issues if issues else ["HEALTHY"]

    def print_report(self):
        print("\n=== NETWORK DEBUGGER REPORT ===")
        print(f"\nLoss health: {self.check_loss_health()}")
        if self.loss_history:
            print(f"  Last 5 losses: {[f'{v:.4f}' for v in self.loss_history[-5:]]}")
        print("\nActivation diagnostics:")
        for item in self.check_activations():
            print(f"  {item}")
        print("\nGradient diagnostics:")
        for item in self.check_gradients():
            print(f"  {item}")
        print("\nPer-layer activation stats:")
        for name, stats in self.activation_stats.items():
            print(f"  {name}: mean={stats['mean']:.4f} std={stats['std']:.4f} zero={stats['fraction_zero']:.1%}")
        print("\nPer-layer gradient stats:")
        for name, stats in self.gradient_stats.items():
            print(f"  {name}: abs_mean={stats['abs_mean']:.2e} max={stats['max']:.2e}")

    def remove_hooks(self):
        for hook in self.hooks:
            hook.remove()
        self.hooks.clear()
```

### Paso 2: el test de overfit-one-batch

```python
def overfit_one_batch(model, x_batch, y_batch, criterion, lr=0.01, steps=200):
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)
    model.train()
    print("\n=== OVERFIT ONE BATCH TEST ===")
    print(f"Batch size: {x_batch.shape[0]}, Steps: {steps}")

    for step in range(steps):
        optimizer.zero_grad()
        output = model(x_batch)
        loss = criterion(output, y_batch)
        loss.backward()
        optimizer.step()

        if step % 50 == 0 or step == steps - 1:
            with torch.no_grad():
                preds = (output > 0).float() if output.shape[-1] == 1 else output.argmax(dim=1)
                targets = y_batch if y_batch.dim() == 1 else y_batch.squeeze()
                acc = (preds.squeeze() == targets).float().mean().item()
            print(f"  Step {step:3d} | Loss: {loss.item():.6f} | Accuracy: {acc:.1%}")

    final_loss = loss.item()
    if final_loss > 0.1:
        print(f"\n  FAIL: Loss did not converge ({final_loss:.4f}). Model or training loop is broken.")
        return False
    print(f"\n  PASS: Loss converged to {final_loss:.6f}")
    return True
```

### Paso 3: el buscador de tasa de aprendizaje

```python
def find_learning_rate(model, x_data, y_data, criterion, start_lr=1e-7, end_lr=10, steps=100):
    import copy
    original_state = copy.deepcopy(model.state_dict())
    optimizer = torch.optim.SGD(model.parameters(), lr=start_lr)
    lr_mult = (end_lr / start_lr) ** (1 / steps)

    model.train()
    results = []
    best_loss = float("inf")
    current_lr = start_lr

    print("\n=== LEARNING RATE FINDER ===")

    for step in range(steps):
        optimizer.zero_grad()
        output = model(x_data)
        loss = criterion(output, y_data)

        if math.isnan(loss.item()) or loss.item() > best_loss * 10:
            break

        best_loss = min(best_loss, loss.item())
        results.append((current_lr, loss.item()))

        loss.backward()
        optimizer.step()

        current_lr *= lr_mult
        for param_group in optimizer.param_groups:
            param_group["lr"] = current_lr

    model.load_state_dict(original_state)

    if len(results) < 10:
        print("  Could not complete LR sweep -- loss diverged too quickly")
        return results

    min_loss_idx = min(range(len(results)), key=lambda i: results[i][1])
    suggested_lr = results[max(0, min_loss_idx - 10)][0]

    print(f"  Swept {len(results)} steps from {start_lr:.0e} to {results[-1][0]:.0e}")
    print(f"  Minimum loss {results[min_loss_idx][1]:.4f} at lr={results[min_loss_idx][0]:.2e}")
    print(f"  Suggested learning rate: {suggested_lr:.2e}")

    return results
```

### Paso 4: el comprobador de gradientes

```python
def _flat_to_multi_index(flat_idx, shape):
    multi_idx = []
    remaining = flat_idx
    for dim in reversed(shape):
        multi_idx.insert(0, remaining % dim)
        remaining //= dim
    return tuple(multi_idx)


def gradient_check(model, x, y, criterion, eps=1e-4):
    model.train()
    x_double = x.double()
    y_double = y.double()
    model_double = model.double()

    print("\n=== GRADIENT CHECK ===")
    overall_max_diff = 0
    checked = 0

    for name, param in model_double.named_parameters():
        if not param.requires_grad:
            continue

        layer_max_diff = 0

        model_double.zero_grad()
        output = model_double(x_double)
        loss = criterion(output, y_double)
        loss.backward()
        analytical_grad = param.grad.clone()

        num_checks = min(5, param.numel())
        for i in range(num_checks):
            idx = _flat_to_multi_index(i, param.shape)
            original = param.data[idx].item()

            param.data[idx] = original + eps
            with torch.no_grad():
                loss_plus = criterion(model_double(x_double), y_double).item()

            param.data[idx] = original - eps
            with torch.no_grad():
                loss_minus = criterion(model_double(x_double), y_double).item()

            param.data[idx] = original

            numerical = (loss_plus - loss_minus) / (2 * eps)
            analytical = analytical_grad[idx].item()

            denom = max(abs(numerical), abs(analytical), 1e-8)
            rel_diff = abs(numerical - analytical) / denom

            layer_max_diff = max(layer_max_diff, rel_diff)
            checked += 1

        overall_max_diff = max(overall_max_diff, layer_max_diff)
        status = "OK" if layer_max_diff < 1e-5 else "MISMATCH"
        print(f"  {name}: max_rel_diff={layer_max_diff:.2e} [{status}]")

    model.float()

    print(f"\n  Checked {checked} parameters")
    if overall_max_diff < 1e-5:
        print("  PASS: Gradients match (rel_diff < 1e-5)")
    elif overall_max_diff < 1e-3:
        print("  WARN: Small differences (1e-5 < rel_diff < 1e-3)")
    else:
        print("  FAIL: Gradient mismatch detected (rel_diff > 1e-3)")
    return overall_max_diff
```

### Paso 5: redes deliberadamente rotas

Ahora aplica el kit a redes rotas y diagnostica cada una.

```python
def demo_broken_networks():
    torch.manual_seed(42)
    x = torch.randn(64, 10)
    y = (x[:, 0] > 0).long()

    print("\n" + "=" * 60)
    print("BUG 1: Learning rate too high (lr=10)")
    print("=" * 60)
    model1 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger1 = NetworkDebugger(model1)
    optimizer1 = torch.optim.SGD(model1.parameters(), lr=10.0)
    criterion = nn.CrossEntropyLoss()
    for step in range(20):
        optimizer1.zero_grad()
        out = model1(x)
        loss = criterion(out, y)
        debugger1.record_loss(loss.item())
        loss.backward()
        optimizer1.step()
    debugger1.print_report()
    debugger1.remove_hooks()

    print("\n" + "=" * 60)
    print("BUG 2: Dead ReLUs from bad initialization")
    print("=" * 60)
    model2 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 32), nn.ReLU(), nn.Linear(32, 2))
    with torch.no_grad():
        for m in model2.modules():
            if isinstance(m, nn.Linear):
                m.weight.fill_(-1.0)
                m.bias.fill_(-5.0)
    debugger2 = NetworkDebugger(model2)
    optimizer2 = torch.optim.Adam(model2.parameters(), lr=1e-3)
    for step in range(50):
        optimizer2.zero_grad()
        out = model2(x)
        loss = criterion(out, y)
        debugger2.record_loss(loss.item())
        loss.backward()
        optimizer2.step()
    debugger2.print_report()
    debugger2.remove_hooks()

    print("\n" + "=" * 60)
    print("BUG 3: Missing zero_grad (gradients accumulate)")
    print("=" * 60)
    model3 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger3 = NetworkDebugger(model3)
    optimizer3 = torch.optim.SGD(model3.parameters(), lr=0.01)
    for step in range(50):
        out = model3(x)
        loss = criterion(out, y)
        debugger3.record_loss(loss.item())
        loss.backward()
        optimizer3.step()
    debugger3.print_report()
    debugger3.remove_hooks()

    print("\n" + "=" * 60)
    print("HEALTHY NETWORK: Correct setup for comparison")
    print("=" * 60)
    model_good = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger_good = NetworkDebugger(model_good)
    optimizer_good = torch.optim.Adam(model_good.parameters(), lr=1e-3)
    for step in range(50):
        optimizer_good.zero_grad()
        out = model_good(x)
        loss = criterion(out, y)
        debugger_good.record_loss(loss.item())
        loss.backward()
        optimizer_good.step()
    debugger_good.print_report()
    debugger_good.remove_hooks()

    print("\n" + "=" * 60)
    print("OVERFIT-ONE-BATCH TEST (healthy model)")
    print("=" * 60)
    model_test = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    overfit_one_batch(model_test, x[:8], y[:8], criterion)

    print("\n" + "=" * 60)
    print("LEARNING RATE FINDER")
    print("=" * 60)
    model_lr = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    find_learning_rate(model_lr, x, y, criterion)

    print("\n" + "=" * 60)
    print("GRADIENT CHECK")
    print("=" * 60)
    model_grad = nn.Sequential(nn.Linear(10, 8), nn.ReLU(), nn.Linear(8, 2))
    gradient_check(model_grad, x[:4], y[:4], criterion)
```

## Úsalo

### Herramientas integradas de PyTorch

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(768, 256),
    nn.ReLU(),
    nn.Linear(256, 10),
)

with torch.autograd.detect_anomaly():
    output = model(input_tensor)
    loss = criterion(output, target)
    loss.backward()

for name, param in model.named_parameters():
    if param.grad is not None:
        print(f"{name}: grad_mean={param.grad.abs().mean():.2e}")
```

### Integración con Weights & Biases

```python
import wandb

wandb.init(project="debug-training")

for epoch in range(100):
    loss = train_one_epoch()
    wandb.log({
        "loss": loss,
        "lr": optimizer.param_groups[0]["lr"],
        "grad_norm": torch.nn.utils.clip_grad_norm_(model.parameters(), float("inf")),
    })

    for name, param in model.named_parameters():
        if param.grad is not None:
            wandb.log({f"grad/{name}": wandb.Histogram(param.grad.cpu().numpy())})
```

### TensorBoard

```python
from torch.utils.tensorboard import SummaryWriter

writer = SummaryWriter("runs/debug_experiment")

for epoch in range(100):
    loss = train_one_epoch()
    writer.add_scalar("Loss/train", loss, epoch)

    for name, param in model.named_parameters():
        writer.add_histogram(f"weights/{name}", param, epoch)
        if param.grad is not None:
            writer.add_histogram(f"gradients/{name}", param.grad, epoch)
```

### La lista de comprobación de depuración (antes del entrenamiento completo)

1. Ejecuta el test de overfit-one-batch. Si falla, detente.
2. Imprime un resumen del modelo -- verifica que el número de parámetros sea razonable.
3. Ejecuta un único pase hacia adelante con datos aleatorios -- comprueba la forma de la salida.
4. Entrena 5 épocas -- verifica que la pérdida disminuye.
5. Revisa las estadísticas de activaciones -- sin capas muertas, sin explosiones.
6. Revisa el flujo de gradientes -- sin desvanecimiento, sin explosión.
7. Verifica el pipeline de datos -- imprime 5 muestras aleatorias con sus etiquetas.

## Publícalo

Esta lección produce:
- `outputs/prompt-nn-debugger.md` -- un prompt para diagnosticar fallos en el entrenamiento de redes neuronales
- `outputs/skill-debug-checklist.md` -- una lista de comprobación en forma de árbol de decisión para depurar problemas de entrenamiento

Patrones clave de despliegue para la depuración:
- Añade hooks de monitorización a los scripts de entrenamiento en producción
- Registra estadísticas de activaciones y gradientes en W&B o TensorBoard cada N pasos
- Implementa alertas automáticas para pérdida NaN, neuronas muertas (>80% en cero) o explosión de gradientes
- Ejecuta siempre el test de overfit-one-batch al cambiar arquitecturas o pipelines de datos

## Ejercicios

1. **Añade un detector de gradientes que explotan.** Modifica `NetworkDebugger` para detectar cuándo los gradientes superan un umbral y sugerir automáticamente un valor de recorte de gradientes. Pruébalo en una red de 20 capas sin normalización.

2. **Construye un resucitador de neuronas muertas.** Escribe una función que identifique neuronas ReLU muertas (que siempre producen 0) y reinicialice sus pesos entrantes con inicialización Kaiming. Demuestra que esto recupera una red en la que más del 70% de las neuronas están muertas.

3. **Implementa el buscador de tasa de aprendizaje con gráficas.** Extiende `find_learning_rate` para guardar los resultados en un CSV y escribe un script aparte que lea el CSV y muestre la curva de LR frente a pérdida usando matplotlib. Identifica la LR óptima para ResNet-18 en CIFAR-10.

4. **Crea un validador de pipeline de datos.** Escribe una función que compruebe: muestras duplicadas entre los splits de train/test, desequilibrio en la distribución de etiquetas (proporción >10:1), normalización de las entradas (media cercana a 0, std cercana a 1) y valores NaN/Inf en los datos. Ejecútalo sobre un conjunto de datos deliberadamente corrupto.

5. **Depura un fallo real.** Toma el mini-framework de la Lección 10, introduce un bug sutil (p. ej., transponer la matriz de pesos en el pase hacia atrás) y usa la comprobación de gradientes para localizar exactamente qué parámetro tiene gradientes incorrectos. Documenta el proceso de depuración.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Bug silencioso | "Se ejecuta pero da malos resultados" | Un bug que no produce ningún error pero degrada la calidad del modelo -- el modo de fallo dominante en ML |
| ReLU muerta | "Las neuronas murieron" | Una neurona ReLU cuya entrada es siempre negativa, por lo que produce 0 y recibe gradiente 0 de forma permanente |
| Gradientes que se desvanecen | "Las capas tempranas dejan de aprender" | Los gradientes se reducen exponencialmente a través de las capas, dejando los pesos de las capas tempranas efectivamente congelados |
| Gradientes que explotan | "La pérdida se fue a NaN" | Los gradientes crecen exponencialmente a través de las capas, provocando actualizaciones de pesos tan grandes que desbordan |
| Comprobación de gradientes | "Verifica que la retropropagación es correcta" | Comparar los gradientes analíticos de la retropropagación con los gradientes numéricos de diferencias finitas |
| Overfit-one-batch | "El test de depuración más importante" | Entrenar sobre un único batch pequeño para verificar que el modelo PUEDE aprender -- si no puede, algo está fundamentalmente roto |
| LR finder | "Barrer para encontrar la tasa de aprendizaje adecuada" | Aumentar exponencialmente la tasa de aprendizaje a lo largo de una época y elegir la tasa justo antes de que la pérdida diverja |
| Fuga de datos | "Los datos de test se filtraron al entrenamiento" | Cuando información del conjunto de test contamina el entrenamiento, produciendo una exactitud artificialmente alta |
| Estadísticas de activaciones | "Monitoriza la salud de las capas" | Registrar la media, la std y la fracción de ceros de la salida de cada capa para detectar neuronas muertas, saturadas o explotando |
| Recorte de gradientes | "Limitar la magnitud del gradiente" | Reducir la escala de los gradientes cuando su norma supera un umbral, evitando actualizaciones de gradiente explosivas |

## Lecturas recomendadas

- Smith, "Cyclical Learning Rates for Training Neural Networks" (2017) -- el artículo que introduce el learning rate range test (LR finder)
- Northcutt et al., "Pervasive Label Errors in Test Sets Destabilize Machine Learning Benchmarks" (2021) -- demuestra que el 3-6% de las etiquetas en ImageNet, CIFAR-10 y otros benchmarks importantes están mal
- Zhang et al., "Understanding Deep Learning Requires Rethinking Generalization" (2017) -- el artículo que muestra que las redes neuronales pueden memorizar etiquetas aleatorias, razón por la cual el test de overfit-one-batch funciona
- Documentación de PyTorch sobre `torch.autograd.detect_anomaly` y `torch.autograd.set_detect_anomaly` para la detección integrada de NaN/Inf