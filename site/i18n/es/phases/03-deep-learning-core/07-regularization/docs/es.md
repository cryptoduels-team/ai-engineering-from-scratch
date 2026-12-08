# Regularización

> Tu modelo obtiene 99% en los datos de entrenamiento y 60% en los datos de prueba. Memorizó en lugar de aprender. La regularización es el impuesto que impones a la complejidad para forzar la generalización.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Lección 03.06 (Optimizadores)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar dropout con escalado invertido, weight decay L2, batch normalization, layer normalization y RMSNorm desde cero
- Medir la brecha de precisión entre entrenamiento y prueba y diagnosticar el sobreajuste mediante experimentos de regularización
- Explicar por qué los transformers usan LayerNorm en lugar de BatchNorm y por qué los LLMs modernos prefieren RMSNorm
- Aplicar la combinación correcta de técnicas de regularización según la severidad del sobreajuste

## El problema

Una red neuronal con suficientes parámetros puede memorizar cualquier conjunto de datos. Esto no es una hipótesis -- Zhang et al. (2017) lo demostraron entrenando redes estándar en ImageNet con etiquetas aleatorias. Las redes alcanzaron una pérdida de entrenamiento cercana a cero con asignaciones de etiquetas completamente aleatorias. Memorizaron un millón de pares entrada-salida aleatorios sin ningún patrón que aprender. La pérdida de entrenamiento fue perfecta. La precisión de prueba fue cero.

Este es el problema del sobreajuste, y empeora a medida que los modelos crecen. GPT-3 tiene 175 mil millones de parámetros. El conjunto de entrenamiento tiene unos 500 mil millones de tokens. Con esa cantidad de parámetros, el modelo tiene capacidad suficiente para memorizar fragmentos significativos de los datos de entrenamiento literalmente. Sin regularización, simplemente reproduciría ejemplos de entrenamiento en lugar de aprender patrones generalizables.

La brecha entre el rendimiento en entrenamiento y el rendimiento en prueba es la brecha de sobreajuste. Cada técnica de esta lección ataca esa brecha desde un ángulo distinto. Dropout obliga a la red a no depender de ninguna neurona individual. Weight decay impide que ningún peso individual crezca demasiado. Batch normalization suaviza el paisaje de la pérdida para que el optimizador encuentre mínimos más planos y más generalizables. Layer normalization hace lo mismo pero funciona donde la batch normalization falla (lotes pequeños, secuencias de longitud variable). RMSNorm lo hace un 10% más rápido al eliminar el cálculo de la media. Cada técnica es simple. Juntas son la diferencia entre un modelo que memoriza y uno que generaliza.

## El concepto

### El espectro del sobreajuste

Todo modelo se sitúa en algún punto de un espectro que va del subajuste (demasiado simple para capturar el patrón) al sobreajuste (tan complejo que captura el ruido). El punto óptimo está en medio, y la regularización empuja los modelos hacia él desde el lado del sobreajuste.

```mermaid
graph LR
    Under["Underfitting<br/>Train: 60%<br/>Test: 58%<br/>Model too simple"] --> Good["Good Fit<br/>Train: 95%<br/>Test: 92%<br/>Generalizes well"]
    Good --> Over["Overfitting<br/>Train: 99.9%<br/>Test: 65%<br/>Memorized noise"]

    Dropout["Dropout"] -->|"Pushes left"| Over
    WD["Weight Decay"] -->|"Pushes left"| Over
    BN["BatchNorm"] -->|"Pushes left"| Over
    Aug["Data Augmentation"] -->|"Pushes left"| Over
```

### Dropout

La técnica de regularización más simple, con la interpretación más elegante. Durante el entrenamiento, se pone a cero aleatoriamente la salida de cada neurona con probabilidad $p$.

```math
\text{output} = \text{activation}(z) \cdot \text{mask} \quad \text{where }\text{mask}[i] \sim \text{Bernoulli}(1 - p)
```

Con $p = 0.5$, la mitad de las neuronas se ponen a cero en cada pasada hacia adelante. La red debe aprender representaciones redundantes porque no puede predecir qué neuronas estarán disponibles. Esto evita la co-adaptación -- neuronas que aprenden a depender de que otras neuronas específicas estén presentes.

La interpretación de ensemble: una red con $N$ neuronas y dropout crea $2^N$ subredes posibles (cada combinación de qué neuronas están activadas o desactivadas). El entrenamiento con dropout entrena aproximadamente todas las $2^N$ subredes simultáneamente, cada una en mini-lotes diferentes. En el momento de la prueba, se usan todas las neuronas (sin dropout) y se escalan las salidas por $(1 - p)$ para igualar el valor esperado durante el entrenamiento. Esto es equivalente a promediar las predicciones de $2^N$ subredes -- un ensemble masivo a partir de un solo modelo.

En la práctica, el escalado se aplica durante el entrenamiento en lugar de durante la prueba (dropout invertido):

```math
\begin{aligned}
\text{During training:} \quad & \text{output} = \text{activation}(z) \cdot \text{mask} / (1 - p) \\
\text{During testing:} \quad & \text{output} = \text{activation}(z) \quad \text{(no change needed)}
\end{aligned}
```

Esto es más limpio porque el código de prueba no necesita saber nada sobre dropout.

Tasas por defecto: p = 0.1 para transformers, p = 0.5 para MLPs, p = 0.2-0.3 para CNNs. Mayor dropout = regularización más fuerte = más riesgo de subajuste.

### Weight Decay (Regularización L2)

Añade la magnitud al cuadrado de todos los pesos a la pérdida:

```math
\text{total\_loss} = \text{task\_loss} + \frac{\lambda}{2} \sum_i w_i^2
```

El gradiente del término de regularización es $\lambda w$. Esto significa que en cada paso, cada peso se reduce hacia cero en una fracción proporcional a su magnitud. Los pesos grandes se penalizan más. El modelo se empuja hacia soluciones donde ningún peso individual domina.

Por qué esto ayuda a la generalización: los modelos con sobreajuste tienden a tener pesos grandes que amplifican el ruido en los datos de entrenamiento. Weight decay mantiene los pesos pequeños, lo que limita la capacidad efectiva del modelo y lo obliga a basarse en características robustas y generalizables en lugar de peculiaridades memorizadas.

El hiperparámetro $\lambda$ controla la intensidad. Valores típicos:

- 0.01 para AdamW en transformers
- 1e-4 para SGD en CNNs
- 0.1 para modelos con mucho sobreajuste

Como se discutió en la lección 06: weight decay y la regularización L2 son equivalentes en SGD pero no en Adam. Usa siempre AdamW (weight decay desacoplado) cuando entrenes con Adam.

### Batch Normalization

Normaliza la salida de cada capa a lo largo del mini-lote antes de pasarla a la siguiente capa.

Para un mini-lote de activaciones en una capa cualquiera:

```math
\begin{aligned}
\mu &= \frac{1}{B} \sum_i x_i && \text{(batch mean)} \\
\sigma^2 &= \frac{1}{B} \sum_i (x_i - \mu)^2 && \text{(batch variance)} \\
\hat{x} &= \frac{x_i - \mu}{\sqrt{\sigma^2 + \epsilon}} && \text{(normalize)} \\
y &= \gamma \hat{x} + \beta && \text{(scale and shift)}
\end{aligned}
```

Gamma y beta son parámetros aprendibles que permiten a la red deshacer la normalización si eso resulta óptimo. Sin ellos, forzarías la salida de cada capa a tener media cero y varianza uno, lo que podría no ser lo que la red quiere.

**División entre entrenamiento e inferencia:** Durante el entrenamiento, $\mu$ y $\sigma$ provienen del mini-lote actual. Durante la inferencia, se usan promedios acumulados durante el entrenamiento (media móvil exponencial con momentum = 0.1, es decir, 90% antiguo + 10% nuevo).

Por qué BatchNorm funciona sigue siendo debatido. El artículo original afirmaba que reduce el "internal covariate shift" (el cambio en la distribución de las entradas de las capas a medida que las capas anteriores se actualizan). Santurkar et al. (2018) mostraron que esta explicación es incorrecta. La razón real: BatchNorm hace más suave el paisaje de la pérdida. Los gradientes son más predecibles, las constantes de Lipschitz son más pequeñas y el optimizador puede dar pasos más grandes de forma segura. Por eso BatchNorm permite usar tasas de aprendizaje más altas y converger más rápido.

BatchNorm tiene una limitación fundamental: depende de las estadísticas del lote. Con un tamaño de lote de 1, la media y la varianza carecen de sentido. Con lotes pequeños (< 32), las estadísticas son ruidosas y perjudican el rendimiento. Esto importa para tareas como la detección de objetos (donde la memoria limita el tamaño del lote) y el modelado del lenguaje (donde las longitudes de las secuencias varían).

### Layer Normalization

Normaliza a lo largo de las características en lugar de a lo largo del lote. Para una única muestra:

```math
\begin{aligned}
\mu &= \frac{1}{D} \sum_j x_j && \text{(feature mean)} \\
\sigma^2 &= \frac{1}{D} \sum_j (x_j - \mu)^2 && \text{(feature variance)} \\
\hat{x} &= \frac{x_j - \mu}{\sqrt{\sigma^2 + \epsilon}} \\
y &= \gamma \hat{x} + \beta
\end{aligned}
```

$D$ es la dimensión de características. Cada muestra se normaliza de forma independiente -- sin dependencia del tamaño de lote. Por eso los transformers usan LayerNorm en lugar de BatchNorm. Las secuencias tienen longitudes variables, los tamaños de lote suelen ser pequeños (o 1 durante la generación) y el cálculo es idéntico entre entrenamiento e inferencia.

LayerNorm en los transformers se aplica después de cada bloque de self-attention y de cada bloque feed-forward (Post-LN), o antes de ellos (Pre-LN, que es más estable para el entrenamiento).

### RMSNorm

LayerNorm sin la resta de la media. Propuesto por Zhang & Sennrich (2019).

```math
\begin{aligned}
\text{rms} &= \sqrt{\frac{1}{D} \sum_j x_j^2} \\
y &= \gamma \cdot \frac{x}{\text{rms}}
\end{aligned}
```

Eso es todo. Sin cálculo de la media, sin parámetro beta. La observación: el recentrado (resta de la media) en LayerNorm contribuye muy poco al rendimiento del modelo, pero cuesta cómputo. Eliminarlo da la misma precisión con cerca de un 10% menos de sobrecoste.

LLaMA, LLaMA 2, LLaMA 3, Mistral y la mayoría de los LLMs modernos usan RMSNorm en lugar de LayerNorm. A la escala de miles de millones de parámetros y billones de tokens, ese ahorro del 10% es significativo.

### Comparación de normalizaciones

```mermaid
graph TD
    subgraph "Batch Normalization"
        BN_D["Normalize across BATCH<br/>for each feature"]
        BN_S["Batch: [x1, x2, x3, x4]<br/>Feature 1: normalize [x1f1, x2f1, x3f1, x4f1]"]
        BN_P["Needs batch > 32<br/>Different train vs eval<br/>Used in CNNs"]
    end
    subgraph "Layer Normalization"
        LN_D["Normalize across FEATURES<br/>for each sample"]
        LN_S["Sample x1: normalize [f1, f2, f3, f4]"]
        LN_P["Batch-independent<br/>Same train vs eval<br/>Used in Transformers"]
    end
    subgraph "RMS Normalization"
        RN_D["Like LayerNorm<br/>but skip mean subtraction"]
        RN_S["Just divide by RMS<br/>No centering"]
        RN_P["10% faster than LayerNorm<br/>Same accuracy<br/>Used in LLaMA, Mistral"]
    end
```

### Aumento de datos como regularización

No es una modificación del modelo sino una modificación de los datos. Transforma las entradas de entrenamiento preservando las etiquetas:

- Imágenes: recorte aleatorio, volteo, rotación, jitter de color, cutout
- Texto: reemplazo por sinónimos, retrotraducción, eliminación aleatoria
- Audio: estiramiento temporal, desplazamiento de tono, adición de ruido

El efecto es idéntico al de la regularización: aumenta el tamaño efectivo del conjunto de entrenamiento, haciendo más difícil que el modelo memorice ejemplos específicos. Un modelo que solo ve cada imagen una vez en su forma original puede memorizarla. Un modelo que ve 50 versiones aumentadas de cada imagen se ve obligado a aprender la estructura invariante.

### Early Stopping

El regularizador más simple: detener el entrenamiento cuando la pérdida de validación empieza a aumentar. En ese punto el modelo todavía no ha sobreajustado. En la práctica, se monitorea la pérdida de validación en cada época, se guarda el mejor modelo y se continúa el entrenamiento durante una ventana de "patience" (típicamente 5-20 épocas). Si la pérdida de validación no mejora dentro de la ventana de patience, se detiene y se carga el mejor modelo guardado.

### Cuándo aplicar qué

```mermaid
flowchart TD
    Gap{"Train-test<br/>accuracy gap?"} -->|"> 10%"| Heavy["Heavy regularization"]
    Gap -->|"5-10%"| Medium["Moderate regularization"]
    Gap -->|"< 5%"| Light["Light regularization"]

    Heavy --> D5["Dropout p=0.3-0.5"]
    Heavy --> WD2["Weight decay 0.01-0.1"]
    Heavy --> Aug["Aggressive data augmentation"]
    Heavy --> ES["Early stopping"]

    Medium --> D3["Dropout p=0.1-0.2"]
    Medium --> WD1["Weight decay 0.001-0.01"]
    Medium --> Norm["BatchNorm or LayerNorm"]

    Light --> D1["Dropout p=0.05-0.1"]
    Light --> WD0["Weight decay 1e-4"]
```

```figure
l2-regularization
```

## Constrúyelo

### Paso 1: Dropout (Modos train y eval)

```python
import random
import math


class Dropout:
    def __init__(self, p=0.5):
        self.p = p
        self.training = True
        self.mask = None

    def forward(self, x):
        if not self.training:
            return list(x)
        self.mask = []
        output = []
        for val in x:
            if random.random() < self.p:
                self.mask.append(0)
                output.append(0.0)
            else:
                self.mask.append(1)
                output.append(val / (1 - self.p))
        return output

    def backward(self, grad_output):
        grads = []
        for g, m in zip(grad_output, self.mask):
            if m == 0:
                grads.append(0.0)
            else:
                grads.append(g / (1 - self.p))
        return grads
```

### Paso 2: Weight Decay L2

```python
def l2_regularization(weights, lambda_reg):
    penalty = 0.0
    for w in weights:
        penalty += w * w
    return lambda_reg * 0.5 * penalty

def l2_gradient(weights, lambda_reg):
    return [lambda_reg * w for w in weights]
```

### Paso 3: Batch Normalization

```python
class BatchNorm:
    def __init__(self, num_features, momentum=0.1, eps=1e-5):
        self.gamma = [1.0] * num_features
        self.beta = [0.0] * num_features
        self.eps = eps
        self.momentum = momentum
        self.running_mean = [0.0] * num_features
        self.running_var = [1.0] * num_features
        self.training = True
        self.num_features = num_features

    def forward(self, batch):
        batch_size = len(batch)
        if self.training:
            mean = [0.0] * self.num_features
            for sample in batch:
                for j in range(self.num_features):
                    mean[j] += sample[j]
            mean = [m / batch_size for m in mean]

            var = [0.0] * self.num_features
            for sample in batch:
                for j in range(self.num_features):
                    var[j] += (sample[j] - mean[j]) ** 2
            var = [v / batch_size for v in var]

            for j in range(self.num_features):
                self.running_mean[j] = (1 - self.momentum) * self.running_mean[j] + self.momentum * mean[j]
                self.running_var[j] = (1 - self.momentum) * self.running_var[j] + self.momentum * var[j]
        else:
            mean = list(self.running_mean)
            var = list(self.running_var)

        self.x_hat = []
        output = []
        for sample in batch:
            normalized = []
            out_sample = []
            for j in range(self.num_features):
                x_h = (sample[j] - mean[j]) / math.sqrt(var[j] + self.eps)
                normalized.append(x_h)
                out_sample.append(self.gamma[j] * x_h + self.beta[j])
            self.x_hat.append(normalized)
            output.append(out_sample)
        return output
```

### Paso 4: Layer Normalization

```python
class LayerNorm:
    def __init__(self, num_features, eps=1e-5):
        self.gamma = [1.0] * num_features
        self.beta = [0.0] * num_features
        self.eps = eps
        self.num_features = num_features

    def forward(self, x):
        mean = sum(x) / len(x)
        var = sum((xi - mean) ** 2 for xi in x) / len(x)

        self.x_hat = []
        output = []
        for j in range(self.num_features):
            x_h = (x[j] - mean) / math.sqrt(var + self.eps)
            self.x_hat.append(x_h)
            output.append(self.gamma[j] * x_h + self.beta[j])
        return output
```

### Paso 5: RMSNorm

```python
class RMSNorm:
    def __init__(self, num_features, eps=1e-6):
        self.gamma = [1.0] * num_features
        self.eps = eps
        self.num_features = num_features

    def forward(self, x):
        rms = math.sqrt(sum(xi * xi for xi in x) / len(x) + self.eps)
        output = []
        for j in range(self.num_features):
            output.append(self.gamma[j] * x[j] / rms)
        return output
```

### Paso 6: Entrenamiento con y sin regularización

```python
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


class RegularizedNetwork:
    def __init__(self, hidden_size=16, lr=0.05, dropout_p=0.0, weight_decay=0.0):
        random.seed(0)
        self.hidden_size = hidden_size
        self.lr = lr
        self.dropout_p = dropout_p
        self.weight_decay = weight_decay
        self.dropout = Dropout(p=dropout_p) if dropout_p > 0 else None

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def forward(self, x, training=True):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(max(0.0, z))

        if self.dropout and training:
            self.dropout.training = True
            self.h = self.dropout.forward(self.h)
        elif self.dropout:
            self.dropout.training = False
            self.h = self.dropout.forward(self.h)

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def backward(self, target):
        eps = 1e-15
        p = max(eps, min(1 - eps, self.out))
        d_loss = -(target / p) + (1 - target) / (1 - p)
        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            self.w2[i] -= self.lr * (d_out * self.h[i] + self.weight_decay * self.w2[i])
            for j in range(2):
                self.w1[i][j] -= self.lr * (d_h * self.x[j] + self.weight_decay * self.w1[i][j])
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def evaluate(self, data):
        correct = 0
        total_loss = 0.0
        for x, y in data:
            pred = self.forward(x, training=False)
            eps = 1e-15
            p = max(eps, min(1 - eps, pred))
            total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
            if (pred >= 0.5) == (y >= 0.5):
                correct += 1
        return total_loss / len(data), correct / len(data) * 100

    def train_model(self, train_data, test_data, epochs=300):
        history = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in train_data:
                pred = self.forward(x, training=True)
                self.backward(y)
                eps = 1e-15
                p = max(eps, min(1 - eps, pred))
                total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            train_loss = total_loss / len(train_data)
            train_acc = correct / len(train_data) * 100
            test_loss, test_acc = self.evaluate(test_data)
            history.append((train_loss, train_acc, test_loss, test_acc))
            if epoch % 75 == 0 or epoch == epochs - 1:
                gap = train_acc - test_acc
                print(f"    Epoch {epoch:3d}: train_acc={train_acc:.1f}%, test_acc={test_acc:.1f}%, gap={gap:.1f}%")
        return history
```

## Úsalo

PyTorch proporciona toda la normalización y la regularización como módulos:

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(784, 256),
    nn.BatchNorm1d(256),
    nn.ReLU(),
    nn.Dropout(0.3),
    nn.Linear(256, 128),
    nn.BatchNorm1d(128),
    nn.ReLU(),
    nn.Dropout(0.3),
    nn.Linear(128, 10),
)

model.train()
out_train = model(torch.randn(32, 784))

model.eval()
out_test = model(torch.randn(1, 784))
```

El interruptor `model.train()` / `model.eval()` es crítico. Alterna el dropout entre activado y desactivado y le indica a BatchNorm si debe usar estadísticas del lote o estadísticas acumuladas. Olvidar `model.eval()` antes de la inferencia es uno de los bugs más comunes en deep learning. Tu precisión de prueba fluctuará aleatoriamente porque el dropout sigue activo y BatchNorm está usando estadísticas del mini-lote.

Para los transformers, el patrón es diferente:

```python
class TransformerBlock(nn.Module):
    def __init__(self, d_model=512, nhead=8, dropout=0.1):
        super().__init__()
        self.attention = nn.MultiheadAttention(d_model, nhead, dropout=dropout)
        self.norm1 = nn.LayerNorm(d_model)
        self.ff = nn.Sequential(
            nn.Linear(d_model, d_model * 4),
            nn.GELU(),
            nn.Linear(d_model * 4, d_model),
            nn.Dropout(dropout),
        )
        self.norm2 = nn.LayerNorm(d_model)
        self.dropout = nn.Dropout(dropout)

    def forward(self, x):
        attended, _ = self.attention(x, x, x)
        x = self.norm1(x + self.dropout(attended))
        x = self.norm2(x + self.ff(x))
        return x
```

LayerNorm, no BatchNorm. Dropout p=0.1, no p=0.5. Estos son los valores por defecto de los transformers.

## Publícalo

Esta lección produce:
- `outputs/prompt-regularization-advisor.md` -- un prompt que diagnostica el sobreajuste y recomienda la estrategia de regularización adecuada

## Ejercicios

1. Implementa dropout espacial para datos 2D: en lugar de eliminar neuronas individuales, elimina canales de características completos. Simúlalo tratando grupos de características consecutivas como canales y eliminando grupos enteros. Compara la brecha entrenamiento-prueba con la del dropout estándar en el dataset del círculo con hidden_size=32.

2. Implementa label smoothing de la lección 05 combinado con el dropout de esta lección. Entrena con cuatro configuraciones: ninguna, solo dropout, solo label smoothing, y ambas. Mide la brecha final de precisión entrenamiento-prueba para cada una. ¿Qué combinación da la brecha más pequeña?

3. Añade una capa de BatchNorm entre la capa oculta y la activación en tu red del dataset del círculo. Entrena con y sin BatchNorm con tasas de aprendizaje 0.01, 0.05 y 0.1. BatchNorm debería permitir un entrenamiento estable a tasas de aprendizaje más altas donde la red vanilla diverge.

4. Implementa early stopping: registra la pérdida de prueba en cada época, guarda los mejores pesos y detente si la pérdida de prueba no ha mejorado durante 20 épocas. Ejecuta la red regularizada durante 1000 épocas. Reporta qué época tuvo la mejor precisión de prueba y cuántas épocas de cómputo ahorraste.

5. Compara LayerNorm vs RMSNorm en una red de 4 capas (no solo 2). Inicializa ambas con los mismos pesos. Entrena durante 200 épocas y compara la precisión final, la velocidad de entrenamiento (tiempo por época) y las magnitudes de los gradientes en la primera capa. Verifica que RMSNorm es más rápido con la misma precisión.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Sobreajuste | "El modelo memorizó los datos" | Cuando el rendimiento de un modelo en entrenamiento supera significativamente su rendimiento en prueba, lo que indica que aprendió ruido en lugar de señal |
| Regularización | "Prevenir el sobreajuste" | Cualquier técnica que restringe la complejidad del modelo para mejorar la generalización: dropout, weight decay, normalización, aumento de datos |
| Dropout | "Eliminación aleatoria de neuronas" | Poner a cero neuronas aleatorias durante el entrenamiento con probabilidad $p$, forzando representaciones redundantes; equivalente a entrenar un ensemble |
| Weight decay | "Penalización L2" | Reducir todos los pesos hacia cero restando $\lambda w$ en cada paso; penaliza la complejidad a través de la magnitud de los pesos |
| Batch normalization | "Normalizar por lote" | Normalizar las salidas de las capas a lo largo de la dimensión del lote, usando estadísticas del lote durante el entrenamiento y promedios acumulados durante la inferencia |
| Layer normalization | "Normalizar por muestra" | Normalizar a lo largo de las características dentro de cada muestra; independiente del lote, se usa en transformers donde el tamaño de lote varía |
| RMSNorm | "LayerNorm sin la media" | Normalización de raíz cuadrática media; elimina la resta de la media de LayerNorm para una aceleración del 10% con igual precisión |
| Early stopping | "Detener antes del sobreajuste" | Detener el entrenamiento cuando la pérdida de validación deja de mejorar; el regularizador más simple, a menudo usado junto con otros |
| Aumento de datos | "Más datos a partir de menos" | Transformar las entradas de entrenamiento (volteo, recorte, ruido) para aumentar el tamaño efectivo del dataset y forzar el aprendizaje de invarianzas |
| Brecha de generalización | "División entrenamiento-prueba" | La diferencia entre el rendimiento en entrenamiento y en prueba; la regularización busca minimizar esta brecha |

## Lecturas adicionales

- Srivastava et al., "Dropout: A Simple Way to Prevent Neural Networks from Overfitting" (2014) -- el artículo original de dropout con la interpretación de ensemble y experimentos extensivos
- Ioffe & Szegedy, "Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift" (2015) -- introdujo BatchNorm y su procedimiento de entrenamiento, uno de los artículos de deep learning más citados
- Zhang & Sennrich, "Root Mean Square Layer Normalization" (2019) -- mostró que RMSNorm iguala la precisión de LayerNorm con cómputo reducido; adoptado por LLaMA y Mistral
- Zhang et al., "Understanding Deep Learning Requires Rethinking Generalization" (2017) -- el artículo seminal que muestra que las redes neuronales pueden memorizar etiquetas aleatorias, desafiando las visiones tradicionales de la generalización