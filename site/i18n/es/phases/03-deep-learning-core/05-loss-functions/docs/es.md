# Funciones de pérdida

> Tu red hace una predicción. El ground truth dice lo contrario. ¿Cuánto se equivoca? Ese número es la pérdida. Si eliges la función de pérdida equivocada, tu modelo optimiza para algo completamente distinto.

**Type:** Build
**Languages:** Python
**Prerequisites:** Lección 03.04 (Funciones de activación)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar MSE, entropía cruzada binaria, entropía cruzada categórica y pérdida contrastiva (InfoNCE) desde cero, con sus gradientes
- Explicar por qué MSE falla en clasificación, demostrando el modo de falla de "predecir 0.5 para todo"
- Aplicar suavizado de etiquetas a la entropía cruzada y describir cómo evita las predicciones con exceso de confianza
- Elegir la función de pérdida correcta para tareas de regresión, clasificación binaria, clasificación multi-clase y aprendizaje de embeddings

## El problema

Un modelo que minimiza MSE en un problema de clasificación predecirá 0.5 para todo con total confianza. Está minimizando la pérdida. También es inútil.

La función de pérdida es lo único que tu modelo optimiza realmente. No la exactitud. No la puntuación F1. Ni la métrica que le reportes a tu gerente. El optimizador toma el gradiente de la función de pérdida y ajusta los pesos para hacer ese número más pequeño. Si la función de pérdida no captura lo que te importa, el modelo encontrará la forma matemáticamente más barata de satisfacerla, y esa forma casi nunca es la que querías.

Aquí un ejemplo concreto. Tienes una tarea de clasificación binaria. Dos clases, división 50/50. Usas MSE como pérdida. El modelo predice 0.5 para cada entrada. El MSE promedio es 0.25, que es el mínimo posible sin haber aprendido nada. El modelo no tiene ninguna capacidad discriminativa, pero técnicamente minimizó tu función de pérdida. Cambia a entropía cruzada y el mismo modelo se ve forzado a empujar las predicciones hacia 0 o 1, porque -log(0.5) = 0.693 es una pérdida terrible, mientras que -log(0.99) = 0.01 recompensa las predicciones correctas y confiadas. La elección de la función de pérdida es la diferencia entre un modelo que aprende y un modelo que engaña a la métrica.

La cosa empeora. En aprendizaje autosupervisado, ni siquiera tienes etiquetas. La pérdida contrastiva define por completo la señal de aprendizaje: qué cuenta como similar, qué cuenta como diferente y con cuánta fuerza debe separarlos el modelo. Si te equivocas con la pérdida contrastiva, tus embeddings colapsan en un solo punto -- cada entrada se mapea al mismo vector. Técnicamente, pérdida cero. Completamente inútil.

## El concepto

### Error cuadrático medio (MSE)

El valor por defecto en regresión. Calcula la diferencia al cuadrado entre predicción y objetivo, y promedia sobre todas las muestras.

```math
\text{MSE} = \frac{1}{n} \sum (y_{\text{pred}} - y_{\text{true}})^2
```

Por qué importa elevar al cuadrado: penaliza los errores grandes de forma cuadrática. Un error de 2 cuesta 4 veces más que un error de 1. Un error de 10 cuesta 100 veces más. Esto hace que MSE sea sensible a valores atípicos -- una única predicción muy equivocada domina la pérdida.

Números concretos: si tu modelo predice precios de vivienda y se equivoca por $10,000 on most houses but off by $200,000 en una mansión, MSE intentará corregir esa mansión de manera agresiva, con riesgo de perjudicar el rendimiento en las otras 99 casas.

El gradiente de MSE respecto a una predicción es:

```math
\frac{\partial \text{MSE}}{\partial y_{\text{pred}}} = \frac{2}{n} (y_{\text{pred}} - y_{\text{true}})
```

Lineal en el error. A errores mayores corresponden gradientes mayores. Esto es una ventaja en regresión (los errores grandes necesitan correcciones grandes) y un bug en clasificación (quieres penalizar de forma exponencial, no lineal, las respuestas incorrectas dadas con confianza).

### Pérdida de entropía cruzada

La función de pérdida para clasificación. Tiene sus raíces en la teoría de la información -- mide la divergencia entre la distribución de probabilidad predicha y la distribución verdadera.

**Entropía cruzada binaria (BCE):**

```math
\text{BCE} = -\left(y \log(p) + (1 - y) \log(1 - p)\right)
```

Donde $y$ es la etiqueta verdadera (0 o 1) y $p$ es la probabilidad predicha.

Por qué funciona $-\log(p)$: cuando la etiqueta verdadera es 1 y predices $p = 0.99$, la pérdida es $-\log(0.99) = 0.01$. Cuando predices $p = 0.01$, la pérdida es $-\log(0.01) = 4.6$. Esa diferencia de 460 veces es la razón por la que funciona la entropía cruzada: castiga brutalmente las predicciones incorrectas dadas con confianza y apenas penaliza las correctas dadas con confianza.

El gradiente cuenta la misma historia:

```math
\frac{\partial \text{BCE}}{\partial p} = -\frac{y}{p} + \frac{1-y}{1-p}
```

Cuando $y = 1$ y $p$ está cerca de cero, el gradiente es $-1/p$, que tiende a infinito negativo. El modelo recibe una señal enorme para corregir su error. Cuando $p$ está cerca de 1, el gradiente es minúsculo: ya es correcto, no hay nada que corregir.

**Entropía cruzada categórica:**

Para clasificación multi-clase con objetivos codificados one-hot.

```math
\text{CCE} = -\sum_i y_i \log(p_i)
```

Solo la clase verdadera contribuye a la pérdida (porque todos los demás $y_i$ son cero). Si hay 10 clases y la clase correcta recibe probabilidad 0.1 (adivinar al azar), la pérdida es $-\log(0.1) = 2.3$. Si la clase correcta recibe probabilidad 0.9, la pérdida es $-\log(0.9) = 0.105$. El modelo aprende a concentrar la masa de probabilidad en la respuesta correcta.

### Por qué MSE falla en clasificación

```mermaid
graph TD
    subgraph "MSE on Classification"
        P1["Predict 0.5 for class 1<br/>MSE = 0.25"]
        P2["Predict 0.9 for class 1<br/>MSE = 0.01"]
        P3["Predict 0.1 for class 1<br/>MSE = 0.81"]
    end
    subgraph "Cross-Entropy on Classification"
        C1["Predict 0.5 for class 1<br/>CE = 0.693"]
        C2["Predict 0.9 for class 1<br/>CE = 0.105"]
        C3["Predict 0.1 for class 1<br/>CE = 2.303"]
    end
    P3 -->|"MSE gradient<br/>flattens near<br/>saturation"| Slow["Slow correction"]
    C3 -->|"CE gradient<br/>explodes near<br/>wrong answer"| Fast["Fast correction"]
```

Los gradientes de MSE se aplanan cuando las predicciones están cerca de 0 o 1 (por la saturación de la sigmoide). Los gradientes de la entropía cruzada compensan esto -- el $-\log$ cancela las regiones planas de la sigmoide y produce gradientes fuertes exactamente donde más se necesitan.

### Suavizado de etiquetas

Las etiquetas one-hot estándar dicen "esto es 100% clase 3 y 0% todo lo demás". Es una afirmación fuerte. El suavizado de etiquetas la suaviza:

```math
\text{smooth\_label} = (1 - \alpha) \cdot \text{one\_hot} + \frac{\alpha}{\text{num\_classes}}
```

Con $\alpha = 0.1$ y 10 clases: en lugar de [0, 0, 1, 0, ...], el objetivo pasa a ser [0.01, 0.01, 0.91, 0.01, ...]. El modelo apunta a 0.91 en lugar de 1.0.

Por qué funciona: un modelo que intenta producir exactamente 1.0 a través de un softmax necesita empujar los logits al infinito. Esto produce exceso de confianza, perjudica la generalización y hace el modelo frágil ante cambios de distribución. El suavizado de etiquetas limita el objetivo a 0.9 (con $\alpha = 0.1$), manteniendo los logits en un rango razonable. GPT y la mayoría de los modelos modernos usan suavizado de etiquetas o su equivalente.

### Pérdida contrastiva

Sin etiquetas. Sin clases. Solo pares de entradas y la pregunta: ¿son similares o diferentes?

**Pérdida contrastiva estilo SimCLR (NT-Xent / InfoNCE):**

Toma una imagen. Crea dos vistas aumentadas de ella (recorte, rotación, jitter de color). Estas son el "par positivo" -- deberían tener embeddings similares. Cada otra imagen del lote forma un "par negativo" -- deberían tener embeddings diferentes.

```math
L = -\log \frac{\exp(\text{sim}(z_i, z_j) / \tau)}{\sum_k \exp(\text{sim}(z_i, z_k) / \tau)}
```

Donde $\text{sim}()$ es la similitud del coseno, $z_i$ y $z_j$ son el par positivo, la suma abarca todos los negativos, y $\tau$ (temperatura) controla qué tan concentrada queda la distribución. Temperatura más baja = negativos más difíciles = separación más agresiva.

Números concretos: un tamaño de lote de 256 significa 255 negativos por par positivo. Temperatura $\tau = 0.07$ (valor por defecto de SimCLR). La pérdida se ve como un softmax sobre similitudes -- quiere que la similitud del par positivo sea la más alta entre las 256 opciones.

**Pérdida triplet:**

Toma tres entradas: anchor, positivo (misma clase), negativo (clase diferente).

```math
L = \max\left(0, d(\text{anchor}, \text{positive}) - d(\text{anchor}, \text{negative}) + \text{margin}\right)
```

El margen (típicamente 0.2-1.0) impone una separación mínima entre las distancias al positivo y al negativo. Si el negativo ya está lo bastante lejos, la pérdida es cero -- sin gradiente, sin actualización. Esto vuelve el entrenamiento eficiente, pero exige minar tripletes con cuidado (elegir negativos difíciles que estén cerca del anchor).

### Focal Loss

Para conjuntos de datos desbalanceados. La entropía cruzada estándar trata por igual todos los ejemplos correctamente clasificados. Focal loss reduce el peso de los ejemplos fáciles:

```math
\text{FL} = -\alpha (1 - p_t)^\gamma \log(p_t)
```

Donde $p_t$ es la probabilidad predicha de la clase verdadera y $\gamma$ controla el enfoque. Con $\gamma = 0$, esto es entropía cruzada estándar. Con $\gamma = 2$ (el valor por defecto):

- Ejemplo fácil ($p_t = 0.9$): peso $= (0.1)^2 = 0.01$. Efectivamente ignorado.
- Ejemplo difícil ($p_t = 0.1$): peso $= (0.9)^2 = 0.81$. Señal de gradiente completa.

Focal loss fue introducida por Lin et al. para detección de objetos, donde el 99% de las regiones candidatas son fondo (negativos fáciles). Sin focal loss, el modelo se ahoga en ejemplos de fondo fáciles y nunca aprende a detectar objetos. Con ella, el modelo concentra su capacidad en los casos difíciles y ambiguos que importan.

### Árbol de decisión de la función de pérdida

```mermaid
flowchart TD
    Start["What is your task?"] --> Reg{"Regression?"}
    Start --> Cls{"Classification?"}
    Start --> Emb{"Learning embeddings?"}

    Reg -->|"Yes"| Outliers{"Outlier sensitive?"}
    Outliers -->|"Yes, penalize outliers"| MSE["Use MSE"]
    Outliers -->|"No, robust to outliers"| MAE["Use MAE / Huber"]

    Cls -->|"Binary"| BCE["Use Binary CE"]
    Cls -->|"Multi-class"| CCE["Use Categorical CE"]
    Cls -->|"Imbalanced"| FL["Use Focal Loss"]
    CCE -->|"Overconfident?"| LS["Add Label Smoothing"]

    Emb -->|"Paired data"| CL["Use Contrastive Loss"]
    Emb -->|"Triplets available"| TL["Use Triplet Loss"]
    Emb -->|"Large batch self-supervised"| NCE["Use InfoNCE"]
```

### Paisaje de pérdida

```mermaid
graph LR
    subgraph "Loss Surface Shape"
        MSE_S["MSE<br/>Smooth parabola<br/>Single minimum<br/>Easy to optimize"]
        CE_S["Cross-Entropy<br/>Steep near wrong answers<br/>Flat near correct answers<br/>Strong gradients where needed"]
        CL_S["Contrastive<br/>Many local minima<br/>Depends on batch composition<br/>Temperature controls sharpness"]
    end
    MSE_S -->|"Best for"| Reg2["Regression"]
    CE_S -->|"Best for"| Cls2["Classification"]
    CL_S -->|"Best for"| Emb2["Representation learning"]
```

```figure
cross-entropy-loss
```

## Constrúyelo

### Paso 1: MSE y su gradiente

```python
def mse(predictions, targets):
    n = len(predictions)
    total = 0.0
    for p, t in zip(predictions, targets):
        total += (p - t) ** 2
    return total / n

def mse_gradient(predictions, targets):
    n = len(predictions)
    grads = []
    for p, t in zip(predictions, targets):
        grads.append(2.0 * (p - t) / n)
    return grads
```

### Paso 2: Entropía cruzada binaria

El problema del log(0) es real. Si el modelo predice exactamente 0 para un ejemplo positivo, $\log(0) = -\infty$. El clipping evita esto.

```python
import math

def binary_cross_entropy(predictions, targets, eps=1e-15):
    n = len(predictions)
    total = 0.0
    for p, t in zip(predictions, targets):
        p_clipped = max(eps, min(1 - eps, p))
        total += -(t * math.log(p_clipped) + (1 - t) * math.log(1 - p_clipped))
    return total / n

def bce_gradient(predictions, targets, eps=1e-15):
    grads = []
    for p, t in zip(predictions, targets):
        p_clipped = max(eps, min(1 - eps, p))
        grads.append(-(t / p_clipped) + (1 - t) / (1 - p_clipped))
    return grads
```

### Paso 3: Entropía cruzada categórica con softmax

Softmax convierte logits crudos en probabilidades. Luego calculamos la entropía cruzada contra objetivos one-hot.

```python
def softmax(logits):
    max_val = max(logits)
    exps = [math.exp(x - max_val) for x in logits]
    total = sum(exps)
    return [e / total for e in exps]

def categorical_cross_entropy(logits, target_index, eps=1e-15):
    probs = softmax(logits)
    p = max(eps, probs[target_index])
    return -math.log(p)

def cce_gradient(logits, target_index):
    probs = softmax(logits)
    grads = list(probs)
    grads[target_index] -= 1.0
    return grads
```

El gradiente de softmax + entropía cruzada se simplifica de forma elegante: es simplemente (probabilidad predicha - 1) para la clase verdadera, y (probabilidad predicha) para todas las demás clases. Esta simplificación tan limpia no es una coincidencia -- es la razón por la que softmax y la entropía cruzada van en pareja.

### Paso 4: Suavizado de etiquetas

```python
def label_smoothed_cce(logits, target_index, num_classes, alpha=0.1, eps=1e-15):
    probs = softmax(logits)
    loss = 0.0
    for i in range(num_classes):
        if i == target_index:
            smooth_target = 1.0 - alpha + alpha / num_classes
        else:
            smooth_target = alpha / num_classes
        p = max(eps, probs[i])
        loss += -smooth_target * math.log(p)
    return loss
```

### Paso 5: Pérdida contrastiva (InfoNCE simplificado)

```python
def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a < 1e-10 or norm_b < 1e-10:
        return 0.0
    return dot / (norm_a * norm_b)

def contrastive_loss(anchor, positive, negatives, temperature=0.07):
    sim_pos = cosine_similarity(anchor, positive) / temperature
    sim_negs = [cosine_similarity(anchor, neg) / temperature for neg in negatives]

    max_sim = max(sim_pos, max(sim_negs)) if sim_negs else sim_pos
    exp_pos = math.exp(sim_pos - max_sim)
    exp_negs = [math.exp(s - max_sim) for s in sim_negs]
    total_exp = exp_pos + sum(exp_negs)

    return -math.log(max(1e-15, exp_pos / total_exp))
```

### Paso 6: MSE vs entropía cruzada en clasificación

Entrena la misma red de la lección 04 (conjunto de datos de círculos) con ambas funciones de pérdida. Observa cómo la entropía cruzada converge más rápido.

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


class LossComparisonNetwork:
    def __init__(self, loss_type="bce", hidden_size=8, lr=0.1):
        random.seed(0)
        self.loss_type = loss_type
        self.lr = lr
        self.hidden_size = hidden_size

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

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

    def backward(self, target):
        if self.loss_type == "mse":
            d_loss = 2.0 * (self.out - target)
        else:
            eps = 1e-15
            p = max(eps, min(1 - eps, self.out))
            d_loss = -(target / p) + (1 - target) / (1 - p)

        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            self.w2[i] -= self.lr * d_out * self.h[i]
            for j in range(2):
                self.w1[i][j] -= self.lr * d_h * self.x[j]
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def compute_loss(self, pred, target):
        if self.loss_type == "mse":
            return (pred - target) ** 2
        else:
            eps = 1e-15
            p = max(eps, min(1 - eps, pred))
            return -(target * math.log(p) + (1 - target) * math.log(1 - p))

    def train(self, data, epochs=200):
        losses = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                self.backward(y)
                total_loss += self.compute_loss(pred, y)
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append((avg_loss, accuracy))
            if epoch % 50 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses
```

## Úsalo

PyTorch ofrece todas las funciones de pérdida estándar con estabilidad numérica incorporada:

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

predictions = torch.tensor([0.9, 0.1, 0.7], requires_grad=True)
targets = torch.tensor([1.0, 0.0, 1.0])

mse_loss = F.mse_loss(predictions, targets)
bce_loss = F.binary_cross_entropy(predictions, targets)

logits = torch.randn(4, 10)
labels = torch.tensor([3, 7, 1, 9])
ce_loss = F.cross_entropy(logits, labels)
ce_smooth = F.cross_entropy(logits, labels, label_smoothing=0.1)
```

Usa `F.cross_entropy` (no `F.nll_loss` más softmax manual). Combina log-softmax y la log-verosimilitud negativa en una sola operación numéricamente estable. Aplicar softmax por separado y luego tomar el log es menos estable -- pierdes precisión al restar exponenciales grandes.

Para aprendizaje contrastivo, la mayoría de los equipos usan implementaciones propias o librerías como `lightly` o `pytorch-metric-learning`. El bucle central es siempre el mismo: calcular similitudes por pares, construir el softmax sobre positivos y negativos, propagar hacia atrás.

## Entrégalo

Esta lección produce:
- `outputs/prompt-loss-function-selector.md` -- un prompt reutilizable para elegir la función de pérdida correcta
- `outputs/prompt-loss-debugger.md` -- un prompt de diagnóstico para cuando tu curva de pérdida parece incorrecta

## Ejercicios

1. Implementa la pérdida de Huber (pérdida smooth L1), que es MSE para errores pequeños y MAE para errores grandes. Entrena una red de regresión que predice $y = \sin(x)$ con MSE vs Huber cuando el 5% de los objetivos de entrenamiento tienen ruido aleatorio añadido (valores atípicos). Compara el error final en prueba.

2. Añade focal loss al bucle de entrenamiento de clasificación binaria. Crea un conjunto de datos desbalanceado (90% clase 0, 10% clase 1). Compara BCE estándar vs focal loss ($\gamma = 2$) en el recall de la clase minoritaria tras 200 épocas.

3. Implementa la pérdida triplet con minado de negativos semi-hard. Genera datos de embeddings 2D para 5 clases. Para cada anchor, encuentra el negativo más difícil que siga estando más lejos que el positivo (semi-hard). Compara la convergencia con la selección aleatoria de tripletes.

4. Ejecuta la comparación de MSE vs entropía cruzada pero registra las magnitudes de gradiente en cada capa durante el entrenamiento. Grafica la norma promedio de gradiente por época. Verifica que la entropía cruzada produce gradientes mayores en las primeras épocas, cuando el modelo es más incierto.

5. Implementa la pérdida de divergencia KL y verifica que minimizar $\mathrm{KL}(\text{true} \Vert \text{predicted})$ da los mismos gradientes que la entropía cruzada cuando la distribución verdadera es one-hot. Luego prueba objetivos suaves (como la destilación de conocimiento), donde la distribución "verdadera" proviene de la salida softmax de un modelo profesor.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Función de pérdida | "Cuánto se equivoca el modelo" | Una función diferenciable que mapea predicciones y objetivos a un escalar que el optimizador minimiza |
| MSE | "Error cuadrático promedio" | Media de las diferencias al cuadrado entre predicciones y objetivos; penaliza los errores grandes de forma cuadrática |
| Entropía cruzada | "La pérdida de clasificación" | Mide la divergencia entre la distribución de probabilidad predicha y la distribución verdadera usando $-\log(p)$ |
| Entropía cruzada binaria | "BCE" | Entropía cruzada para dos clases: $-(y \log(p) + (1-y) \log(1-p))$ |
| Suavizado de etiquetas | "Suavizar los objetivos" | Reemplazar objetivos estrictos de 0/1 por valores suaves (p. ej., 0.1/0.9) para evitar el exceso de confianza y mejorar la generalización |
| Pérdida contrastiva | "Junta lo similar, separa lo distinto" | Una pérdida que aprende representaciones acercando los pares similares y alejando los disímiles en el espacio de embeddings |
| InfoNCE | "La pérdida de CLIP/SimCLR" | Entropía cruzada normalizada y escalada por temperatura sobre puntuaciones de similitud; trata el aprendizaje contrastivo como clasificación |
| Focal loss | "El arreglo para datos desbalanceados" | Entropía cruzada ponderada por $(1-p_t)^\gamma$ para reducir el peso de los ejemplos fáciles y enfocarse en los difíciles |
| Pérdida triplet | "Anchor-positivo-negativo" | Empuja al anchor más cerca del positivo que del negativo por al menos un margen en el espacio de embeddings |
| Temperatura | "Perilla de nitidez" | Un divisor escalar aplicado sobre logits/similitudes que controla qué tan concentrada queda la distribución resultante; más baja = más concentrada |

## Lecturas adicionales

- Lin et al., "Focal Loss for Dense Object Detection" (2017) -- introdujo focal loss para manejar el desbalance extremo de clases en la detección de objetos (RetinaNet)
- Chen et al., "A Simple Framework for Contrastive Learning of Visual Representations" (SimCLR, 2020) -- definió el pipeline moderno de aprendizaje contrastivo con la pérdida NT-Xent
- Szegedy et al., "Rethinking the Inception Architecture" (2016) -- introdujo el suavizado de etiquetas como técnica de regularización, hoy estándar en la mayoría de los modelos grandes
- Hinton et al., "Distilling the Knowledge in a Neural Network" (2015) -- destilación de conocimiento con objetivos suaves y divergencia KL, fundamental para la compresión de modelos