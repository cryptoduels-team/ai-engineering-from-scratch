# Optimizadores

> El descenso de gradiente te dice en qué dirección moverte. No dice nada sobre qué tan lejos ni qué tan rápido. SGD es una brújula. Adam es un GPS con datos de tráfico.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Lección 03.05 (Funciones de pérdida)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar desde cero en Python los optimizadores SGD, SGD con momentum, Adam y AdamW
- Explicar cómo la corrección de sesgo de Adam compensa las estimaciones de momento inicializadas a cero en los primeros pasos de entrenamiento
- Demostrar por qué AdamW produce una mejor generalización que Adam con regularización L2 en la misma tarea
- Seleccionar el optimizador adecuado y los hiperparámetros por defecto para transformers, CNNs, GANs y ajuste fino

## El problema

Ya calculaste los gradientes. Sabes que el peso #4,721 debe disminuir 0.003 para reducir la pérdida. Pero ¿0.003 en qué unidades? ¿Escalado por qué? ¿Y deberías moverte la misma cantidad en el paso 1 que en el paso 1,000?

El descenso de gradiente básico aplica la misma tasa de aprendizaje a cada parámetro en cada paso: $w = w - \text{lr} \cdot \text{gradient}$. Esto crea tres problemas que hacen que el entrenamiento de redes neuronales sea doloroso en la práctica.

Primero, la oscilación. El paisaje de la pérdida rara vez tiene forma de un cuenco liso. Se parece más a un valle largo y estrecho. El gradiente apunta a través del valle (dirección empinada), no a lo largo de él (dirección suave). El descenso de gradiente rebota de un lado a otro en la dimensión estrecha mientras apenas avanza en la útil. Ya lo has visto: la pérdida baja rápido y luego se estanca, no porque el modelo haya convergido sino porque está oscilando.

Segundo, usar una sola tasa de aprendizaje para todos los parámetros es erróneo. Algunos pesos necesitan actualizaciones grandes (están en la etapa temprana de subajuste). Otros necesitan actualizaciones mínimas (están cerca de su valor óptimo). Una tasa de aprendizaje que funciona para los primeros destruye a los últimos, y viceversa.

Tercero, los puntos de silla. En dimensiones altas, el paisaje de la pérdida presenta vastas regiones planas donde el gradiente está cerca de cero. El SGD básico se arrastra por ellas a la velocidad del gradiente, que es efectivamente cero. El modelo parece atascado. No está atascado -- está en una región plana con un descenso útil al otro lado. Pero el SGD no tiene ningún mecanismo para empujar a través de ella.

Adam resuelve los tres. Mantiene dos medias móviles por parámetro -- el gradiente medio (momentum, se encarga de la oscilación) y el gradiente medio cuadrático (tasa adaptativa, se encarga de las diferentes escalas). Combinado con la corrección de sesgo para los primeros pasos, te da un único optimizador que funciona en el 80% de los problemas con sus hiperparámetros por defecto. Esta lección lo construye desde cero para que entiendas exactamente cuándo y por qué falla en el otro 20%.

## El concepto

### Descenso de gradiente estocástico (SGD)

El optimizador más simple. Calcula el gradiente en un mini-batch y da un paso en la dirección opuesta.

```math
w = w - \text{lr} \cdot \text{gradient}
```

Lo de "estocástico" significa que usas un subconjunto aleatorio (un mini-batch) de los datos para estimar el gradiente, en lugar del dataset completo. Este ruido es en realidad útil -- ayuda a escapar de los mínimos locales agudos. Pero el ruido también provoca oscilación.

La tasa de aprendizaje es el único control. Demasiado alta: la pérdida diverge. Demasiado baja: el entrenamiento tarda una eternidad. El valor óptimo depende de la arquitectura, de los datos, del tamaño de batch y de la etapa actual del entrenamiento. Para el SGD básico en redes modernas, los valores típicos van de 0.01 a 0.1. Pero incluso dentro de una única ejecución de entrenamiento, la tasa de aprendizaje ideal cambia.

### Momentum

La analogía de la bola que rueda cuesta abajo está muy gastada, pero es precisa. En lugar de dar un paso basado solo en el gradiente, mantienes una velocidad que acumula los gradientes pasados.

```math
\begin{aligned}
m_t &= \beta \, m_{t-1} + \text{gradient} \\
w &= w - \text{lr} \cdot m_t
\end{aligned}
```

Beta (típicamente 0.9) controla cuánta historia se conserva. Con $\beta = 0.9$, el momentum es aproximadamente el promedio de los últimos 10 gradientes ($1 / (1 - 0.9) = 10$).

Por qué esto corrige la oscilación: los gradientes que apuntan en la misma dirección se acumulan. Los gradientes que cambian de dirección se cancelan. En ese valle estrecho, la componente "transversal" cambia de signo en cada paso y se amortigua. La componente "longitudinal" se mantiene consistente y se amplifica. El resultado es una aceleración suave en la dirección útil.

Cifras reales: el SGD por sí solo, en un paisaje de pérdida mal condicionado, puede tardar 10,000 pasos. El SGD con momentum ($\beta = 0.9$) típicamente tarda 3,000-5,000 pasos en el mismo problema. La aceleración no es marginal.

### RMSProp

El primer método de tasa de aprendizaje adaptativa por parámetro que realmente funcionó. Propuesto por Hinton en una lección de Coursera (nunca publicado formalmente).

```math
\begin{aligned}
s_t &= \beta \, s_{t-1} + (1 - \beta) \cdot \text{gradient}^2 \\
w &= w - \text{lr} \cdot \frac{\text{gradient}}{\sqrt{s_t} + \epsilon}
\end{aligned}
```

$s_t$ registra la media móvil de los gradientes al cuadrado. Los parámetros con gradientes consistentemente grandes se dividen por un número grande (tasa de aprendizaje efectiva menor). Los parámetros con gradientes pequeños se dividen por un número pequeño (tasa de aprendizaje efectiva mayor).

Esto resuelve el problema de "una sola tasa de aprendizaje para todos los parámetros". Un peso que ya ha estado recibiendo actualizaciones grandes probablemente está cerca de su objetivo -- ralentízalo. Un peso que ha estado recibiendo actualizaciones muy pequeñas podría estar subentrenado -- aceléralo.

Epsilon (típicamente 1e-8) evita la división por cero cuando un parámetro no se ha actualizado.

### Adam: Momentum + RMSProp

Adam combina ambas ideas. Mantiene dos medias móviles exponenciales por parámetro:

```math
\begin{aligned}
m_t &= \beta_1 m_{t-1} + (1 - \beta_1) \cdot \text{gradient} && \text{(first moment: mean)} \\
v_t &= \beta_2 v_{t-1} + (1 - \beta_2) \cdot \text{gradient}^2 && \text{(second moment: variance)}
\end{aligned}
```

La **corrección de sesgo** es el detalle clave que la mayoría de las explicaciones omiten. En el paso 1, $m_1 = (1 - \beta_1) \cdot \text{gradient}$. Con $\beta_1 = 0.9$, eso es $0.1 \cdot \text{gradient}$ -- diez veces demasiado pequeño. La media móvil todavía no se ha calentado. La corrección de sesgo lo compensa:

```math
\begin{aligned}
\hat{m} &= \frac{m_t}{1 - \beta_1^t} \\
\hat{v} &= \frac{v_t}{1 - \beta_2^t}
\end{aligned}
```

En el paso 1 con $\beta_1 = 0.9$: $\hat{m} = m_1 / (1 - 0.9) = m_1 / 0.1 =$ el gradiente real. En el paso 100: $(1 - 0.9^{100})$ es aproximadamente 1.0, así que la corrección desaparece. La corrección de sesgo importa en los primeros ~10 pasos y es irrelevante después de ~50.

La actualización:

```math
w = w - \text{lr} \cdot \frac{\hat{m}}{\sqrt{\hat{v}} + \epsilon}
```

Los valores por defecto de Adam: $\text{lr} = 0.001$, $\beta_1 = 0.9$, $\beta_2 = 0.999$, $\epsilon = 10^{-8}$. Estos valores por defecto funcionan en el 80% de los problemas. Cuando no funcionan, cambia primero lr. Luego $\beta_2$. Casi nunca cambies $\beta_1$ ni $\epsilon$.

### AdamW: weight decay bien hecho

La regularización L2 añade $\lambda w^2$ a la pérdida. En el SGD básico, esto equivale al weight decay (restar $\lambda w$ del peso en cada paso). En Adam, esta equivalencia se rompe.

La intuición de Loshchilov y Hutter: cuando añades L2 a la pérdida y luego Adam procesa el gradiente, la tasa de aprendizaje adaptativa también escala el término de regularización. Los parámetros con gran varianza de gradiente reciben menos regularización. Los parámetros con poca varianza reciben más. Esto no es lo que quieres -- quieres una regularización uniforme independientemente de la estadística de los gradientes.

AdamW lo corrige aplicando el weight decay directamente a los pesos, después de la actualización de Adam:

```math
w = w - \text{lr} \cdot \frac{\hat{m}}{\sqrt{\hat{v}} + \epsilon} - \text{lr} \cdot \lambda w
```

El término de weight decay ($\text{lr} \cdot \lambda w$) no se escala por el factor adaptativo de Adam. Cada parámetro recibe la misma reducción proporcional.

Esto parece un detalle menor. No lo es. AdamW converge a mejores soluciones que Adam + regularización L2 en prácticamente todas las tareas. Es el optimizador por defecto en PyTorch para entrenar transformers, modelos de difusión y la mayoría de las arquitecturas modernas. BERT, GPT, LLaMA, Stable Diffusion -- todos entrenados con AdamW.

### La tasa de aprendizaje: el hiperparámetro más importante

```mermaid
graph TD
    LR["Learning Rate"] --> TooHigh["Too high (lr > 0.01)"]
    LR --> JustRight["Just right"]
    LR --> TooLow["Too low (lr < 0.00001)"]

    TooHigh --> Diverge["Loss explodes<br/>NaN weights<br/>Training crashes"]
    JustRight --> Converge["Loss decreases steadily<br/>Reaches good minimum<br/>Generalizes well"]
    TooLow --> Stall["Loss decreases slowly<br/>Gets stuck in suboptimal minimum<br/>Wastes compute"]

    JustRight --> Schedule["Usually needs scheduling"]
    Schedule --> Warmup["Warmup: ramp from 0 to max<br/>First 1-10% of training"]
    Schedule --> Decay["Decay: reduce over time<br/>Cosine or linear"]
```

Si vas a ajustar un solo hiperparámetro, ajusta la tasa de aprendizaje. Un cambio de 10x en la tasa de aprendizaje importa más que cualquier decisión de arquitectura que vayas a tomar. Valores por defecto habituales:

- SGD: lr = 0.01 a 0.1
- Adam/AdamW: lr = 1e-4 a 3e-4
- Ajuste fino de modelos preentrenados: lr = 1e-5 a 5e-5
- Warmup de la tasa de aprendizaje: rampa lineal durante el primer 1-10% de los pasos

### Comparación de optimizadores

```mermaid
flowchart LR
    subgraph "Optimization Path"
        SGD_P["SGD<br/>Oscillates across valley<br/>Slow but finds flat minima"]
        Mom_P["SGD + Momentum<br/>Smoother path<br/>3x faster than SGD"]
        Adam_P["Adam<br/>Adapts per-parameter<br/>Fast convergence"]
        AdamW_P["AdamW<br/>Adam + proper decay<br/>Best generalization"]
    end
    SGD_P --> Mom_P --> Adam_P --> AdamW_P
```

### Cuándo gana cada optimizador

```mermaid
flowchart TD
    Task["What are you training?"] --> Type{"Model type?"}

    Type -->|"Transformer / LLM"| AdamW["AdamW<br/>lr=1e-4, wd=0.01-0.1"]
    Type -->|"CNN / ResNet"| SGD_M["SGD + Momentum<br/>lr=0.1, momentum=0.9"]
    Type -->|"GAN"| Adam2["Adam<br/>lr=2e-4, beta1=0.5"]
    Type -->|"Fine-tuning"| AdamW2["AdamW<br/>lr=2e-5, wd=0.01"]
    Type -->|"Don't know yet"| Default["Start with AdamW<br/>lr=3e-4, wd=0.01"]
```

```figure
optimizer-trajectory
```

## Constrúyelo

### Paso 1: SGD básico

```python
class SGD:
    def __init__(self, lr=0.01):
        self.lr = lr

    def step(self, params, grads):
        for i in range(len(params)):
            params[i] -= self.lr * grads[i]
```

### Paso 2: SGD con momentum

```python
class SGDMomentum:
    def __init__(self, lr=0.01, beta=0.9):
        self.lr = lr
        self.beta = beta
        self.velocities = None

    def step(self, params, grads):
        if self.velocities is None:
            self.velocities = [0.0] * len(params)
        for i in range(len(params)):
            self.velocities[i] = self.beta * self.velocities[i] + grads[i]
            params[i] -= self.lr * self.velocities[i]
```

### Paso 3: Adam

```python
import math

class Adam:
    def __init__(self, lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8):
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.epsilon = epsilon
        self.m = None
        self.v = None
        self.t = 0

    def step(self, params, grads):
        if self.m is None:
            self.m = [0.0] * len(params)
            self.v = [0.0] * len(params)

        self.t += 1

        for i in range(len(params)):
            self.m[i] = self.beta1 * self.m[i] + (1 - self.beta1) * grads[i]
            self.v[i] = self.beta2 * self.v[i] + (1 - self.beta2) * grads[i] ** 2

            m_hat = self.m[i] / (1 - self.beta1 ** self.t)
            v_hat = self.v[i] / (1 - self.beta2 ** self.t)

            params[i] -= self.lr * m_hat / (math.sqrt(v_hat) + self.epsilon)
```

### Paso 4: AdamW

```python
class AdamW:
    def __init__(self, lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8, weight_decay=0.01):
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.epsilon = epsilon
        self.weight_decay = weight_decay
        self.m = None
        self.v = None
        self.t = 0

    def step(self, params, grads):
        if self.m is None:
            self.m = [0.0] * len(params)
            self.v = [0.0] * len(params)

        self.t += 1

        for i in range(len(params)):
            self.m[i] = self.beta1 * self.m[i] + (1 - self.beta1) * grads[i]
            self.v[i] = self.beta2 * self.v[i] + (1 - self.beta2) * grads[i] ** 2

            m_hat = self.m[i] / (1 - self.beta1 ** self.t)
            v_hat = self.v[i] / (1 - self.beta2 ** self.t)

            params[i] -= self.lr * m_hat / (math.sqrt(v_hat) + self.epsilon)
            params[i] -= self.lr * self.weight_decay * params[i]
```

### Paso 5: Comparación de entrenamiento

Entrena la misma red de dos capas en el dataset circular de la lección 05 con los cuatro optimizadores. Compara la convergencia.

```python
import random

def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))

def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


class OptimizerTestNetwork:
    def __init__(self, optimizer, hidden_size=8):
        random.seed(0)
        self.hidden_size = hidden_size
        self.optimizer = optimizer

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def get_params(self):
        params = []
        for row in self.w1:
            params.extend(row)
        params.extend(self.b1)
        params.extend(self.w2)
        params.append(self.b2)
        return params

    def set_params(self, params):
        idx = 0
        for i in range(self.hidden_size):
            for j in range(2):
                self.w1[i][j] = params[idx]
                idx += 1
        for i in range(self.hidden_size):
            self.b1[i] = params[idx]
            idx += 1
        for i in range(self.hidden_size):
            self.w2[i] = params[idx]
            idx += 1
        self.b2 = params[idx]

    def forward(self, x):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(max(0.0, z))

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def compute_grads(self, target):
        eps = 1e-15
        p = max(eps, min(1 - eps, self.out))
        d_loss = -(target / p) + (1 - target) / (1 - p)
        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        grads = [0.0] * (self.hidden_size * 2 + self.hidden_size + self.hidden_size + 1)
        idx = 0
        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            grads[idx] = d_h * self.x[0]
            grads[idx + 1] = d_h * self.x[1]
            idx += 2

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            grads[idx] = d_out * self.w2[i] * d_relu
            idx += 1

        for i in range(self.hidden_size):
            grads[idx] = d_out * self.h[i]
            idx += 1

        grads[idx] = d_out
        return grads

    def train(self, data, epochs=300):
        losses = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                grads = self.compute_grads(y)
                params = self.get_params()
                self.optimizer.step(params, grads)
                self.set_params(params)

                eps = 1e-15
                p = max(eps, min(1 - eps, pred))
                total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append((avg_loss, accuracy))
            if epoch % 75 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses
```

## Úsalo

Los optimizadores de PyTorch gestionan grupos de parámetros, recorte de gradientes y programación de la tasa de aprendizaje:

```python
import torch
import torch.optim as optim

model = torch.nn.Sequential(
    torch.nn.Linear(784, 256),
    torch.nn.ReLU(),
    torch.nn.Linear(256, 10),
)

optimizer = optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)

scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=100)

for epoch in range(100):
    optimizer.zero_grad()
    output = model(torch.randn(32, 784))
    loss = torch.nn.functional.cross_entropy(output, torch.randint(0, 10, (32,)))
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    optimizer.step()
    scheduler.step()
```

El patrón es siempre: zero_grad, forward, loss, backward, (clip), step, (schedule). Memoriza este orden. Equivocarse en el orden (p. ej., llamar a scheduler.step() antes de optimizer.step()) es una fuente habitual de errores sutiles.

Para las CNNs, muchos profesionales todavía prefieren SGD + momentum (lr=0.1, momentum=0.9, weight_decay=1e-4) con una programación de tipo step o coseno. El SGD encuentra mínimos más planos, que suelen generalizar mejor. Para transformers y LLMs, AdamW con warmup + decaimiento coseno es el valor por defecto universal. No vayas contra el consenso sin una razón basada en mediciones.

## Publícalo

Esta lección produce:
- `outputs/prompt-optimizer-selector.md` -- un prompt de decisión para elegir el optimizador y la tasa de aprendizaje adecuados para cualquier arquitectura

## Ejercicios

1. Implementa el momentum de Nesterov, en el que calculas el gradiente en la posición de "lookahead" ($w - \text{lr} \cdot \beta v$) en lugar de en la posición actual. Compara la convergencia con el momentum estándar en el dataset circular.

2. Implementa una programación de warmup para la tasa de aprendizaje: rampa lineal de 0 a max_lr durante el primer 10% de los pasos de entrenamiento y, después, decaimiento coseno hasta 0. Entrena con Adam + warmup frente a Adam sin warmup. Mide cuántas épocas tarda en alcanzar el 90% de precisión en el dataset circular.

3. Registra la tasa de aprendizaje efectiva de cada parámetro durante el entrenamiento con Adam. La tasa efectiva es $\text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)$. Grafica la distribución de las tasas efectivas tras 10, 50 y 200 pasos. ¿Se actualizan todos los parámetros a la misma velocidad?

4. Implementa el recorte de gradientes (recorte por norma global). Fija la norma máxima del gradiente en 1.0. Entrena con y sin recorte usando una tasa de aprendizaje alta (lr=0.01 para Adam). Cuenta cuántas ejecuciones divergen (la pérdida pasa a NaN) con y sin recorte a lo largo de 10 semillas aleatorias.

5. Compara Adam vs AdamW en una red con pesos grandes. Inicializa todos los pesos con valores aleatorios en [-5, 5] (mucho más grandes de lo normal). Entrena durante 200 épocas con weight_decay=0.1. Grafica la norma L2 de los pesos a lo largo del entrenamiento para ambos optimizadores. AdamW debería mostrar una contracción de los pesos más rápida.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Tasa de aprendizaje | "Tamaño del paso" | El escalar que multiplica la actualización del gradiente; el hiperparámetro con mayor impacto en el entrenamiento |
| SGD | "Descenso de gradiente básico" | Descenso de gradiente estocástico: actualizar los pesos restando $\text{lr} \cdot \text{gradient}$, calculado en un mini-batch |
| Momentum | "Analogía de la bola que rueda" | Media móvil exponencial de los gradientes pasados; amortigua la oscilación y acelera las direcciones consistentes |
| RMSProp | "Tasa de aprendizaje adaptativa" | Divide el gradiente de cada parámetro por la RMS móvil de sus gradientes recientes; equipara las tasas de aprendizaje |
| Adam | "El optimizador por defecto" | Combina momentum (primer momento) y RMSProp (segundo momento) con corrección de sesgo para los pasos iniciales |
| AdamW | "El Adam bien hecho" | Adam con weight decay desacoplado; aplica la regularización directamente a los pesos en lugar de a través del gradiente |
| Corrección de sesgo | "Warmup para las medias móviles" | Dividir por $(1 - \beta^t)$ para compensar la inicialización a cero de las estimaciones de momento de Adam |
| Weight decay | "Reducir los pesos" | Restar una fracción del valor del peso en cada paso; un regularizador que penaliza los pesos grandes |
| Programación de la tasa de aprendizaje | "Cambiar lr con el tiempo" | Una función que ajusta la tasa de aprendizaje durante el entrenamiento; warmup + decaimiento coseno es el estándar moderno |
| Recorte de gradientes | "Limitar la norma del gradiente" | Reducir la escala del vector de gradiente cuando su norma supera un umbral; evita actualizaciones explosivas del gradiente |

## Lecturas adicionales

- Kingma y Ba, "Adam: A Method for Stochastic Optimization" (2014) -- el artículo original de Adam, con análisis de convergencia y la derivación de la corrección de sesgo
- Loshchilov y Hutter, "Decoupled Weight Decay Regularization" (2017) -- demostraron que la regularización L2 y el weight decay no son equivalentes en Adam, y propusieron AdamW
- Smith, "Cyclical Learning Rates for Training Neural Networks" (2017) -- introdujo el LR range test y las programaciones cíclicas que eliminan la necesidad de ajustar una tasa de aprendizaje fija
- Ruder, "An Overview of Gradient Descent Optimization Algorithms" (2016) -- la mejor revisión en un solo texto de todas las variantes de optimizadores, con comparaciones e intuiciones claras