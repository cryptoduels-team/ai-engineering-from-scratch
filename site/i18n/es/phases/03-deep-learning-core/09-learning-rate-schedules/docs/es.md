# Programaciones de la tasa de aprendizaje y warmup

> La tasa de aprendizaje es el hiperparámetro más importante, con diferencia. No la arquitectura. No el tamaño del dataset. No la función de activación. La tasa de aprendizaje. Si no vas a ajustar nada más, ajusta esta.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Lección 03.06 (Optimizadores), Lección 03.08 (Inicialización de pesos)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar desde cero las programaciones de tasa de aprendizaje constantes, de decaimiento por pasos, de annealing coseno, de warmup + coseno y de 1cycle
- Demostrar los tres modos de fallo al elegir la tasa de aprendizaje: divergencia (demasiado alta), estancamiento (demasiado baja) y oscilación (sin decaimiento)
- Explicar por qué el warmup es necesario para los optimizadores basados en Adam y cómo estabiliza el entrenamiento al principio
- Comparar la velocidad de convergencia de las cinco programaciones en la misma tarea y seleccionar la apropiada para un presupuesto de entrenamiento dado

## El problema

Establece la tasa de aprendizaje en 0.1. El entrenamiento diverge -- la pérdida salta a infinito en 3 pasos. Establécela en 0.0001. El entrenamiento se arrastra -- tras 100 épocas, el modelo apenas se ha movido desde la inicialización aleatoria. Establécela en 0.01. El entrenamiento funciona durante 50 épocas y luego la pérdida oscila alrededor de un mínimo que nunca puede alcanzar porque los pasos son demasiado grandes.

La tasa de aprendizaje óptima no es una constante. Cambia durante el entrenamiento. Al principio quieres pasos grandes para cubrir terreno rápido. Al final del entrenamiento quieres pasos diminutos para asentarte en un mínimo agudo. La diferencia entre un modelo con 90% de precisión y uno con 95% a menudo es solo la programación.

Cada modelo importante publicado en los últimos tres años usa una programación de tasa de aprendizaje. Llama 3 usó un lr pico de 3e-4 con 2000 pasos de warmup y decaimiento coseno hasta 3e-5. GPT-3 usó lr=6e-4 con warmup a lo largo de 375 millones de tokens. No son decisiones arbitrarias. Son el resultado de barridos extensivos de hiperparámetros que costaron millones de dólares.

Necesitas entender las programaciones porque los valores por defecto no funcionarán para tu problema. Cuando haces fine-tuning de un modelo preentrenado, la programación correcta es distinta a la de entrenar desde cero. Cuando aumentas el tamaño de batch, el período de warmup tiene que cambiar. Cuando el entrenamiento se rompe en el paso 10.000, necesitas saber si es un problema de programación o de otra cosa.

## El concepto

### Tasa de aprendizaje constante

El enfoque más sencillo. Eliges un número y lo usas en cada paso.

```math
\text{lr}(t) = \text{lr}_0
```

Rara vez es óptima. O es demasiado alta para el final del entrenamiento (oscilación alrededor del mínimo) o demasiado baja para el principio (cómputo desperdiciado en pasos diminutos). Funciona bien para modelos pequeños y para depuración. Una pésima elección para cualquier cosa que entrene más de una hora.

### Decaimiento por pasos

El enfoque de la vieja escuela, de la época de ResNet. Reduce la tasa de aprendizaje por un factor (normalmente 10x) en épocas fijas.

```math
\text{lr}(t) = \text{lr}_0 \cdot \gamma^{\lfloor \text{epoch} / \text{step\_size} \rfloor}
```

Donde $\gamma = 0.1$ y step_size = 30 significa: el lr cae 10x cada 30 épocas. ResNet-50 usaba esto -- lr=0.1, con reducción de 10x en las épocas 30, 60 y 90.

El problema: los puntos óptimos de decaimiento dependen del dataset y de la arquitectura. Cambias a un problema distinto y tienes que reajustar cuándo reducir. Las transiciones son abruptas -- la pérdida puede dispararse cuando la tasa cambia de repente.

### Annealing coseno

Decaimiento suave desde la tasa de aprendizaje máxima hasta un mínimo, siguiendo una curva de coseno:

```math
\text{lr}(t) = \text{lr}_{\min} + 0.5 \cdot (\text{lr}_{\max} - \text{lr}_{\min}) \cdot \left(1 + \cos\left(\frac{\pi t}{T}\right)\right)
```

Donde $t$ es el paso actual y $T$ es el número total de pasos.

En $t=0$, el término coseno es 1, así que $\text{lr} = \text{lr} _{\max}$. En $t=T$, el término coseno es -1, así que $\text{lr} = \text{lr} _{\min}$. El decaimiento es suave al principio, se acelera en la parte media y vuelve a suavizarse cerca del final.

Es el valor por defecto para la mayoría de los entrenamientos modernos. No hay hiperparámetros que ajustar más allá de $\text{lr} _{\max}$ y $\text{lr} _{\min}$. La forma del coseno coincide con la observación empírica de que la mayor parte del aprendizaje ocurre en la mitad del entrenamiento -- quieres tamaños de paso razonables durante ese período crítico.

### Warmup: por qué empezar con un valor pequeño

Adam y otros optimizadores adaptativos mantienen estimaciones móviles de la media y la varianza del gradiente. En el paso 0, estas estimaciones se inicializan a cero. Las primeras actualizaciones del gradiente se basan en estadísticas basura. Si tu tasa de aprendizaje es grande durante este período, el modelo da pasos enormes y mal dirigidos.

El warmup corrige esto. Empieza con una tasa de aprendizaje diminuta (a menudo lr_max / warmup_steps o incluso cero) y auméntala linealmente hasta $\text{lr}_{\max}$ durante los primeros $N$ pasos. Para cuando alcanzas la tasa de aprendizaje completa, las estadísticas de Adam ya se han estabilizado.

```math
\text{lr}(t) = \text{lr}_{\max} \cdot \frac{t}{\text{warmup\_steps}} \quad \text{for } t < \text{warmup\_steps}
```

Warmup típico: 1-5% del total de pasos de entrenamiento. Llama 3 entrenó con ~1.8 billones de tokens y hizo warmup durante 2000 pasos. GPT-3 hizo warmup a lo largo de 375 millones de tokens.

### Warmup lineal + decaimiento coseno

El estándar moderno. Sube linealmente y luego decae con coseno:

```
if t < warmup_steps:
    lr(t) = lr_max * (t / warmup_steps)
else:
    progress = (t - warmup_steps) / (total_steps - warmup_steps)
    lr(t) = lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))
```

Esto es lo que usan Llama, GPT, PaLM y la mayoría de los transformers modernos. El warmup evita la inestabilidad temprana. El decaimiento coseno asienta el modelo en un buen mínimo.

### Política 1cycle

El descubrimiento de Leslie Smith (2018): subir la tasa de aprendizaje desde un valor bajo hasta uno alto en la primera mitad del entrenamiento y luego bajarla de nuevo en la segunda mitad. Contraintuitivo -- ¿por qué *aumentarías* la tasa de aprendizaje a mitad del proceso?

La teoría: una tasa de aprendizaje alta actúa como regularización al añadir ruido a la trayectoria de optimización. El modelo explora más del paisaje de pérdidas durante la fase de subida y encuentra mejores cuencas. La fase de bajada refina después la solución dentro de la mejor cuenca encontrada.

```
Phase 1 (0 to T/2):    lr ramps from lr_max/25 to lr_max
Phase 2 (T/2 to T):    lr ramps from lr_max to lr_max/10000
```

1cycle suele entrenar más rápido que el annealing coseno con un presupuesto de cómputo fijo. La contrapartida: debes conocer de antemano el número total de pasos.

### Formas de las programaciones

```mermaid
graph LR
    subgraph "Constant"
        C1["lr"] --- C2["lr"] --- C3["lr"]
    end

    subgraph "Step Decay"
        S1["0.1"] --- S2["0.1"] --- S3["0.01"] --- S4["0.001"]
    end

    subgraph "Cosine Annealing"
        CS1["lr_max"] --> CS2["gradual"] --> CS3["steep"] --> CS4["lr_min"]
    end

    subgraph "Warmup + Cosine"
        WC1["0"] --> WC2["lr_max"] --> WC3["cosine"] --> WC4["lr_min"]
    end
```

### Diagrama de flujo de decisión

```mermaid
flowchart TD
    Start["Choosing a LR schedule"] --> Know{"Know total<br/>training steps?"}

    Know -->|"Yes"| Budget{"Compute budget?"}
    Know -->|"No"| Constant["Use constant LR<br/>with manual decay"]

    Budget -->|"Large (days/weeks)"| WarmCos["Warmup + Cosine Decay<br/>(Llama/GPT default)"]
    Budget -->|"Small (hours)"| OneCycle["1cycle Policy<br/>(fastest convergence)"]
    Budget -->|"Moderate"| Cosine["Cosine Annealing<br/>(safe default)"]

    WarmCos --> Warmup["Warmup = 1-5% of steps"]
    OneCycle --> FindLR["Find lr_max with LR range test"]
    Cosine --> MinLR["Set lr_min = lr_max / 10"]
```

### Números reales de modelos publicados

```mermaid
graph TD
    subgraph "Published LR Configs"
        L3["Llama 3 (405B)<br/>Peak: 3e-4<br/>Warmup: 2000 steps<br/>Schedule: Cosine to 3e-5"]
        G3["GPT-3 (175B)<br/>Peak: 6e-4<br/>Warmup: 375M tokens<br/>Schedule: Cosine to 0"]
        R50["ResNet-50<br/>Peak: 0.1<br/>Warmup: none<br/>Schedule: Step decay x0.1 at 30,60,90"]
        B["BERT (340M)<br/>Peak: 1e-4<br/>Warmup: 10K steps<br/>Schedule: Linear decay"]
    end
```

```figure
lr-schedule
```

## Constrúyelo

### Paso 1: Funciones de programación

Cada función recibe el paso actual y devuelve la tasa de aprendizaje en ese paso.

```python
import math


def constant_schedule(step, lr=0.01, **kwargs):
    return lr


def step_decay_schedule(step, lr=0.1, step_size=100, gamma=0.1, **kwargs):
    return lr * (gamma ** (step // step_size))


def cosine_schedule(step, lr=0.01, total_steps=1000, lr_min=1e-5, **kwargs):
    if step >= total_steps:
        return lr_min
    return lr_min + 0.5 * (lr - lr_min) * (1 + math.cos(math.pi * step / total_steps))


def warmup_cosine_schedule(step, lr=0.01, total_steps=1000, warmup_steps=100, lr_min=1e-5, **kwargs):
    if total_steps <= warmup_steps:
        return lr * (step / max(warmup_steps, 1))
    if step < warmup_steps:
        return lr * step / warmup_steps
    progress = (step - warmup_steps) / (total_steps - warmup_steps)
    return lr_min + 0.5 * (lr - lr_min) * (1 + math.cos(math.pi * progress))


def one_cycle_schedule(step, lr=0.01, total_steps=1000, **kwargs):
    mid = max(total_steps // 2, 1)
    if step < mid:
        return (lr / 25) + (lr - lr / 25) * step / mid
    else:
        progress = (step - mid) / max(total_steps - mid, 1)
        return lr * (1 - progress) + (lr / 10000) * progress
```

### Paso 2: Visualizar todas las programaciones

Imprime un gráfico basado en texto que muestre cómo evoluciona cada programación durante el entrenamiento.

```python
def visualize_schedule(name, schedule_fn, total_steps=500, **kwargs):
    steps = list(range(0, total_steps, total_steps // 20))
    if total_steps - 1 not in steps:
        steps.append(total_steps - 1)

    lrs = [schedule_fn(s, total_steps=total_steps, **kwargs) for s in steps]
    max_lr = max(lrs) if max(lrs) > 0 else 1.0

    print(f"\n{name}:")
    for s, lr_val in zip(steps, lrs):
        bar_len = int(lr_val / max_lr * 40)
        bar = "#" * bar_len
        print(f"  Step {s:4d}: lr={lr_val:.6f} {bar}")
```

### Paso 3: Red de entrenamiento

Una red sencilla de dos capas sobre el dataset circle, igual que en las lecciones anteriores, pero ahora variamos la programación.

```python
import random


def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))


def relu(x):
    return max(0.0, x)


def relu_deriv(x):
    return 1.0 if x > 0 else 0.0


def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


def train_with_schedule(schedule_fn, schedule_name, data, epochs=300, base_lr=0.05, **kwargs):
    random.seed(0)
    hidden_size = 8
    total_steps = epochs * len(data)

    std = math.sqrt(2.0 / 2)
    w1 = [[random.gauss(0, std) for _ in range(2)] for _ in range(hidden_size)]
    b1 = [0.0] * hidden_size
    w2 = [random.gauss(0, std) for _ in range(hidden_size)]
    b2 = 0.0

    step = 0
    epoch_losses = []

    for epoch in range(epochs):
        total_loss = 0
        correct = 0

        for x, target in data:
            lr = schedule_fn(step, lr=base_lr, total_steps=total_steps, **kwargs)

            z1 = []
            h = []
            for i in range(hidden_size):
                z = w1[i][0] * x[0] + w1[i][1] * x[1] + b1[i]
                z1.append(z)
                h.append(relu(z))

            z2 = sum(w2[i] * h[i] for i in range(hidden_size)) + b2
            out = sigmoid(z2)

            error = out - target
            d_out = error * out * (1 - out)

            for i in range(hidden_size):
                d_h = d_out * w2[i] * relu_deriv(z1[i])
                w2[i] -= lr * d_out * h[i]
                for j in range(2):
                    w1[i][j] -= lr * d_h * x[j]
                b1[i] -= lr * d_h
            b2 -= lr * d_out

            total_loss += (out - target) ** 2
            if (out >= 0.5) == (target >= 0.5):
                correct += 1
            step += 1

        avg_loss = total_loss / len(data)
        accuracy = correct / len(data) * 100
        epoch_losses.append(avg_loss)

    return epoch_losses
```

### Paso 4: Comparar todas las programaciones

Entrena la misma red con cada programación y compara la pérdida final y el comportamiento de convergencia.

```python
def compare_schedules(data):
    configs = [
        ("Constant", constant_schedule, {}),
        ("Step Decay", step_decay_schedule, {"step_size": 15000, "gamma": 0.1}),
        ("Cosine", cosine_schedule, {"lr_min": 1e-5}),
        ("Warmup+Cosine", warmup_cosine_schedule, {"warmup_steps": 3000, "lr_min": 1e-5}),
        ("1cycle", one_cycle_schedule, {}),
    ]

    print(f"\n{'Schedule':<20} {'Start Loss':>12} {'Mid Loss':>12} {'End Loss':>12} {'Best Loss':>12}")
    print("-" * 70)

    for name, schedule_fn, extra_kwargs in configs:
        losses = train_with_schedule(schedule_fn, name, data, epochs=300, base_lr=0.05, **extra_kwargs)
        mid_idx = len(losses) // 2
        best = min(losses)
        print(f"{name:<20} {losses[0]:>12.6f} {losses[mid_idx]:>12.6f} {losses[-1]:>12.6f} {best:>12.6f}")
```

### Paso 5: LR demasiado alta vs demasiado baja

Demuestra los tres modos de fallo: demasiado alta (divergencia), demasiado baja (avance a rastras) y el punto justo.

```python
def lr_sensitivity(data):
    learning_rates = [1.0, 0.1, 0.01, 0.001, 0.0001]

    print("\nLR Sensitivity (constant schedule, 100 epochs):")
    print(f"  {'LR':>10} {'Start Loss':>12} {'End Loss':>12} {'Status':>15}")
    print("  " + "-" * 52)

    for lr in learning_rates:
        losses = train_with_schedule(constant_schedule, f"lr={lr}", data, epochs=100, base_lr=lr)
        start = losses[0]
        end = losses[-1]

        if end > start or math.isnan(end) or end > 1.0:
            status = "DIVERGED"
        elif end > start * 0.9:
            status = "BARELY MOVED"
        elif end < 0.15:
            status = "CONVERGED"
        else:
            status = "LEARNING"

        end_str = f"{end:.6f}" if not math.isnan(end) else "NaN"
        print(f"  {lr:>10.4f} {start:>12.6f} {end_str:>12} {status:>15}")
```

## Úsalo

PyTorch proporciona schedulers en `torch.optim.lr_scheduler`:

```python
import torch
import torch.optim as optim
from torch.optim.lr_scheduler import CosineAnnealingLR, OneCycleLR, StepLR

model = nn.Sequential(nn.Linear(10, 64), nn.ReLU(), nn.Linear(64, 1))
optimizer = optim.Adam(model.parameters(), lr=3e-4)

scheduler = CosineAnnealingLR(optimizer, T_max=1000, eta_min=1e-5)

for step in range(1000):
    loss = train_step(model, optimizer)
    scheduler.step()
```

Para warmup + coseno, usa un scheduler lambda o el `get_cosine_schedule_with_warmup` de HuggingFace:

```python
from transformers import get_cosine_schedule_with_warmup

scheduler = get_cosine_schedule_with_warmup(
    optimizer,
    num_warmup_steps=2000,
    num_training_steps=100000,
)
```

La función de HuggingFace es la que usan la mayoría de los scripts de fine-tuning de Llama y GPT. Ante la duda, usa warmup + coseno con warmup = 3-5% del total de pasos. Funciona para casi todo.

## Publícalo

Esta lección produce:
- `outputs/prompt-lr-schedule-advisor.md` -- un prompt que recomienda la programación de tasa de aprendizaje y los hiperparámetros adecuados para tu configuración de entrenamiento

## Ejercicios

1. Implementa el decaimiento exponencial: $\text{lr}(t) = \text{lr}_0 \cdot \gamma^t$ donde $\gamma = 0.999$. Compáralo con el annealing coseno en el dataset circle.

2. Implementa el learning rate range test (Leslie Smith): entrena durante unos cientos de pasos mientras aumentas el LR exponencialmente desde 1e-7 hasta 1. Grafica la pérdida frente al LR. El LR máximo óptimo está justo antes de que la pérdida empiece a aumentar.

3. Entrena con warmup + coseno pero varía la duración del warmup: 0%, 1%, 5%, 10%, 20% del total de pasos. Encuentra el punto ideal donde el entrenamiento es más estable.

4. Implementa el annealing coseno con reinicios cálidos (SGDR): restablece la tasa de aprendizaje a $\text{lr}_{\max}$ cada $T$ pasos y vuelve a reducirla. Compáralo con el coseno estándar en un entrenamiento más largo.

5. Construye un "cirujano de programaciones" que supervise la pérdida de entrenamiento y cambie automáticamente del warmup al coseno cuando la pérdida se estabilice, y reduzca el lr si la pérdida se estanca durante demasiado tiempo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Tasa de aprendizaje | "A qué velocidad aprende el modelo" | El escalar que multiplica el gradiente para determinar el tamaño de la actualización de los parámetros |
| Programación | "Cambiar el LR con el tiempo" | Una función que mapea el paso de entrenamiento a la tasa de aprendizaje, diseñada para optimizar la convergencia |
| Warmup | "Empezar con un LR pequeño" | Aumentar linealmente el LR desde casi cero hasta el valor objetivo durante los primeros $N$ pasos para estabilizar las estadísticas del optimizador |
| Annealing coseno | "Decaimiento suave del LR" | Reducir el LR siguiendo una curva de coseno desde $\text{lr} _{\max}$ hasta $\text{lr} _{\min}$ durante el entrenamiento |
| Decaimiento por pasos | "Reducir el LR en hitos" | Multiplicar el LR por un factor (normalmente 0.1) en intervalos de épocas fijos |
| Política 1cycle | "Subir y luego bajar" | El método de Leslie Smith de subir el LR y luego bajarlo en un solo ciclo para conseguir una convergencia más rápida |
| LR range test | "Encontrar la mejor tasa de aprendizaje" | Entrenar brevemente mientras se aumenta el LR para encontrar el valor en el que la pérdida empieza a divergir |
| Coseno con reinicios cálidos | "Reiniciar y repetir" | Restablecer periódicamente el LR a $\text{lr} _{\max}$ y volver a reducirlo (SGDR) |
| Eta min | "El suelo del LR" | La tasa de aprendizaje mínima a la que decae la programación |
| Tasa de aprendizaje pico | "El LR máximo" | El LR más alto alcanzado durante el entrenamiento, normalmente después del warmup |

## Lecturas adicionales

- Loshchilov & Hutter, "SGDR: Stochastic Gradient Descent with Warm Restarts" (2017) -- introdujo el annealing coseno y los reinicios cálidos
- Smith, "Super-Convergence: Very Fast Training of Neural Networks Using Large Learning Rates" (2018) -- el artículo de la política 1cycle
- Touvron et al., "Llama 2: Open Foundation and Fine-Tuned Chat Models" (2023) -- documenta la programación warmup + coseno usada a gran escala
- Goyal et al., "Accurate, Large Minibatch SGD: Training ImageNet in 1 Hour" (2017) -- regla de escalado lineal y warmup para entrenamiento con batches grandes