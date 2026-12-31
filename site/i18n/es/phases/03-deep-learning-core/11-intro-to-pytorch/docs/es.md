# Introducción a PyTorch

> Construiste el motor con pistones y cigüeñales. Ahora aprende el que todo el mundo conduce de verdad.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lección 03.10 (Construye tu propio mini framework)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Construir y entrenar redes neuronales usando nn.Module, nn.Sequential y autograd de PyTorch
- Usar tensores de PyTorch, aceleración por GPU y el bucle de entrenamiento estándar (zero_grad, forward, loss, backward, step)
- Convertir los componentes de tu mini framework hecho desde cero a sus equivalentes en PyTorch
- Hacer profiling y comparar la velocidad de entrenamiento entre tu framework en Python puro y PyTorch en la misma tarea

## El problema

Tienes un mini framework que funciona. Capas lineales, ReLU, dropout, batch norm, Adam, un DataLoader, un bucle de entrenamiento. Entrena una red de 4 capas en un problema de clasificación de círculos en Python puro.

También es 500 veces más lento que PyTorch en el mismo problema.

Tu mini framework procesa una muestra a la vez con bucles de Python anidados. PyTorch envía las mismas operaciones a kernels C++/CUDA optimizados que se ejecutan en GPU. En una sola NVIDIA A100, PyTorch entrena una ResNet-50 (25,6 millones de parámetros) en ImageNet (1,28 millones de imágenes) en unas 6 horas. Tu framework tardaría unas 3.000 horas en la misma tarea -- si no se quedara sin memoria antes.

La velocidad no es la única carencia. Tu framework no tiene soporte para GPU. Sin diferenciación automática -- escribiste a mano backward() para cada módulo. Sin serialización. Sin entrenamiento distribuido. Sin precisión mixta. Sin forma de depurar el flujo de gradientes sin sentencias print.

PyTorch cubre todas esas carencias. Y lo hace manteniendo exactamente el mismo modelo mental que ya construiste: Module, forward(), parameters(), backward(), optimizer.step(). Los conceptos se trasladan uno a uno. La sintaxis es casi idéntica. La diferencia es que PyTorch esconde una década de ingeniería de sistemas detrás de la misma interfaz que tú diseñaste desde cero.

## El concepto

### Por qué ganó PyTorch

En 2015, TensorFlow te obligaba a definir un grafo de computación estático antes de ejecutar nada. Construías el grafo, lo compilabas y luego le pasabas datos. Depurar significaba quedarte mirando visualizaciones del grafo. Cambiar la arquitectura significaba reconstruir el grafo desde cero.

PyTorch se lanzó en 2017 con una filosofía distinta: la ejecución ansiosa (eager execution). Escribes Python. Se ejecuta inmediatamente. `y = model(x)` realmente calcula y ahora mismo, no "añade un nodo a un grafo que calculará y más tarde". Esto significaba que las herramientas estándar de depuración de Python funcionaban. print() funcionaba. pdb funcionaba. if/else en tu pase hacia adelante funcionaba.

Para 2020, el mercado ya había hablado. La cuota de PyTorch en los artículos de investigación de ML pasó del 7% (2017) a más del 75% (2022). Meta, Google DeepMind, OpenAI, Anthropic y Hugging Face usan todos PyTorch como su framework principal. TensorFlow 2.x adoptó la ejecución ansiosa en respuesta -- una admisión tácita de que el diseño de PyTorch era correcto.

La lección: la experiencia del desarrollador se acumula. Un framework 10% más lento pero 50% más rápido de depurar gana siempre.

### Tensores

Un tensor es un arreglo multidimensional con tres propiedades críticas: shape, dtype y device.

```python
import torch

x = torch.zeros(3, 4)           # forma: (3, 4), tipo de datos: float32, dispositivo: cpu
x = torch.randn(2, 3, 224, 224) # lote de 2 imágenes RGB de 224x224
x = torch.tensor([1, 2, 3])     # a partir de una lista de Python
```

**Shape** es la dimensionalidad. Un escalar tiene shape (), un vector (n,), una matriz (m, n), y un lote de imágenes (batch, channels, height, width).

**Dtype** controla la precisión y la memoria.

| dtype | Bits | Rango | Caso de uso |
|-------|------|-------|----------|
| float32 | 32 | ~7 dígitos decimales | Entrenamiento por defecto |
| float16 | 16 | ~3.3 dígitos decimales | Precisión mixta |
| bfloat16 | 16 | Mismo rango que float32, menos precisión | Entrenamiento de LLMs |
| int8 | 8 | -128 a 127 | Inferencia cuantizada |

**Device** determina dónde ocurre el cómputo.

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
x = torch.randn(3, 4, device=device)
x = x.to("cuda")
x = x.cpu()
```

Cada operación requiere que todos los tensores estén en el mismo device. Este es el error #1 de PyTorch con el que tropiezan los principiantes: `RuntimeError: Expected all tensors to be on the same device`. Arréglalo moviendo todo al mismo device antes del cómputo.

**Reshaping** es de tiempo constante -- cambia los metadatos, no los datos.

```python
x = torch.randn(2, 3, 4)
x.view(2, 12)      # cambia la forma a (2, 12); los datos deben ser contiguos
x.reshape(6, 4)    # cambia la forma a (6, 4); funciona en ambos casos
x.permute(2, 0, 1) # reorder dimensions
x.unsqueeze(0)     # añade una dimensión: (1, 2, 3, 4)
x.squeeze()        # remove size-1 dimensions
```

### Autograd

Tu mini framework exigía que implementaras backward() para cada módulo. PyTorch no lo exige. Registra cada operación sobre tensores en un grafo acíclico dirigido (el grafo de computación) y luego recorre ese grafo en sentido inverso para calcular los gradientes automáticamente.

```mermaid
graph LR
    x["x (hoja)"] --> mul["*"]
    w["w (hoja, requires_grad)"] --> mul
    mul --> add["+"]
    b["b (hoja, requires_grad)"] --> add
    add --> loss["pérdida"]
    loss --> |".backward()"| add
    add --> |"grad"| b
    add --> |"grad"| mul
    mul --> |"grad"| w
```

La diferencia clave respecto a tu framework: PyTorch usa autodiff basado en cinta. Cada operación se añade a una "cinta" durante el pase hacia adelante. Llamar a `.backward()` reproduce la cinta en sentido inverso.

```python
x = torch.randn(3, requires_grad=True)
y = x ** 2 + 3 * x
z = y.sum()
z.backward()
print(x.grad)  # dz/dx = 2x + 3
```

Tres reglas de autograd:

1. Solo los tensores hoja con `requires_grad=True` acumulan gradientes
2. Los gradientes se acumulan por defecto -- llama a `optimizer.zero_grad()` antes de cada pase hacia atrás
3. `torch.no_grad()` desactiva el seguimiento de gradientes (úsalo durante la evaluación)

### nn.Module

`nn.Module` es la clase base de todos los componentes de redes neuronales en PyTorch. Ya construiste esta abstracción en la Lección 10. La versión de PyTorch añade registro automático de parámetros, descubrimiento recursivo de módulos, gestión de devices y serialización de state dict.

```python
import torch.nn as nn

class MLP(nn.Module):
    def __init__(self, input_dim, hidden_dim, output_dim):
        super().__init__()
        self.layer1 = nn.Linear(input_dim, hidden_dim)
        self.relu = nn.ReLU()
        self.layer2 = nn.Linear(hidden_dim, output_dim)

    def forward(self, x):
        x = self.layer1(x)
        x = self.relu(x)
        x = self.layer2(x)
        return x
```

Cuando asignas un `nn.Module` o `nn.Parameter` como atributo en `__init__`, PyTorch lo registra automáticamente. `model.parameters()` recolecta recursivamente cada parámetro registrado. Por eso nunca tienes que reunir los pesos manualmente como hacías en el mini framework.

Bloques de construcción clave:

| Módulo | Qué hace | Parámetros |
|--------|-------------|------------|
| nn.Linear(in, out) | $Wx + b$ | in*out + out |
| nn.Conv2d(in_ch, out_ch, k) | Convolución 2D | in_ch*out_ch*k*k + out_ch |
| nn.BatchNorm1d(features) | Normaliza activaciones | 2 * features |
| nn.Dropout(p) | Puesta a cero aleatoria | 0 |
| nn.ReLU() | $\max(0, x)$ | 0 |
| nn.GELU() | Unidad lineal de error gaussiano | 0 |
| nn.Embedding(vocab, dim) | Tabla de búsqueda | vocab * dim |
| nn.LayerNorm(dim) | Normalización por muestra | 2 * dim |

### Funciones de pérdida y optimizadores

PyTorch incluye versiones listas para producción de todo lo que construiste.

**Funciones de pérdida** (de `torch.nn`):

| Pérdida | Tarea | Entrada |
|------|------|-------|
| nn.MSELoss() | Regresión | Cualquier shape |
| nn.CrossEntropyLoss() | Clasificación multiclase | Logits (no softmax) |
| nn.BCEWithLogitsLoss() | Clasificación binaria | Logits (no sigmoid) |
| nn.L1Loss() | Regresión (robusta) | Cualquier shape |
| nn.CTCLoss() | Alineamiento de secuencias | Log probabilidades |

Nota: `CrossEntropyLoss` combina `LogSoftmax` + `NLLLoss` internamente. Pásale logits crudos, no salidas de softmax. Este es un error común que produce gradientes incorrectos de forma silenciosa.

**Optimizadores** (de `torch.optim`):

| Optimizador | Cuándo usarlo | LR típico |
|-----------|-------------|-----------|
| SGD(params, lr, momentum) | CNNs, pipelines bien afinados | 0.01--0.1 |
| Adam(params, lr) | Punto de partida por defecto | 1e-3 |
| AdamW(params, lr, weight_decay) | Transformers, ajuste fino | 1e-4--1e-3 |
| LBFGS(params) | Escala pequeña, segundo orden | 1.0 |

### El bucle de entrenamiento

Todo bucle de entrenamiento de PyTorch sigue el mismo patrón de 5 pasos. Ya lo conoces de la Lección 10.

```mermaid
sequenceDiagram
    participant D as DataLoader
    participant M as Modelo
    participant L as Función de pérdida
    participant O as Optimizador

    loop Each Epoch
        D->>M: batch = next(dataloader)
        M->>L: predictions = model(batch)
        L->>L: loss = criterion(predictions, targets)
        L->>M: loss.backward()
        O->>M: optimizer.step()
        O->>O: optimizer.zero_grad()
    end
```

El patrón canónico:

```python
for epoch in range(num_epochs):
    model.train()
    for inputs, targets in train_loader:
        inputs, targets = inputs.to(device), targets.to(device)
        optimizer.zero_grad()
        outputs = model(inputs)
        loss = criterion(outputs, targets)
        loss.backward()
        optimizer.step()
```

Cinco líneas dentro del bucle de lotes. Cinco líneas que entrenaron GPT-4, Stable Diffusion y LLaMA. La arquitectura cambia. Los datos cambian. Esas cinco líneas no.

### Dataset y DataLoader

El `Dataset` de PyTorch es una clase abstracta con dos métodos: `__len__` y `__getitem__`. `DataLoader` lo envuelve con formación de lotes, barajado y carga de datos multiproceso.

```python
from torch.utils.data import Dataset, DataLoader

class MNISTDataset(Dataset):
    def __init__(self, images, labels):
        self.images = images
        self.labels = labels

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, idx):
        return self.images[idx], self.labels[idx]

loader = DataLoader(dataset, batch_size=64, shuffle=True, num_workers=4)
```

`num_workers=4` lanza 4 procesos para cargar datos en paralelo mientras la GPU entrena sobre el lote actual. En cargas de trabajo limitadas por el disco (imágenes grandes, audio), esto por sí solo puede duplicar la velocidad de entrenamiento.

### Entrenamiento en GPU

Mover un modelo a GPU:

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = model.to(device)
```

Esto mueve recursivamente cada parámetro y buffer a la GPU. Luego mueve cada lote durante el entrenamiento:

```python
inputs, targets = inputs.to(device), targets.to(device)
```

**La precisión mixta** reduce a la mitad el uso de memoria y duplica el rendimiento en GPUs modernas (A100, H100, RTX 4090) al ejecutar forward/backward en float16 mientras se mantienen los pesos maestros en float32:

```python
from torch.amp import autocast, GradScaler

scaler = GradScaler()
for inputs, targets in loader:
    with autocast(device_type="cuda"):
        outputs = model(inputs)
        loss = criterion(outputs, targets)
    scaler.scale(loss).backward()
    scaler.step(optimizer)
    scaler.update()
    optimizer.zero_grad()
```

### Comparación: Mini Framework vs PyTorch vs JAX

| Característica | Mini Framework (L10) | PyTorch | JAX |
|---------|---------------------|---------|-----|
| Autodiff | backward() manual | Autograd basado en cinta | Transformaciones funcionales |
| Ejecución | Ansiosa (bucles de Python) | Ansiosa (kernels C++) | Trazada + compilada con JIT |
| Soporte de GPU | No | Sí (CUDA, ROCm, MPS) | Sí (CUDA, TPU) |
| Velocidad (MLP MNIST) | ~300s/época | ~0.5s/época | ~0.3s/época |
| Sistema de módulos | Clase Module propia | nn.Module | Funciones sin estado (Flax/Equinox) |
| Depuración | print() | print(), pdb, breakpoint() | Más difícil (el tracing de JIT rompe print) |
| Ecosistema | Ninguno | Hugging Face, Lightning, timm | Flax, Optax, Orbax |
| Curva de aprendizaje | La construiste tú | Moderada | Empinada (paradigma funcional) |
| Uso en producción | Problemas de juguete | Meta, OpenAI, Anthropic, HF | Google DeepMind, Midjourney |

```figure
dropout-mask
```

## Constrúyelo

Un MLP de 3 capas entrenado en MNIST usando solo primitivas de PyTorch. Sin envoltorios de alto nivel. Sin `torchvision.datasets`. Descargamos y parseamos los datos crudos nosotros mismos.

### Paso 1: Cargar MNIST desde archivos crudos

MNIST se distribuye como 4 archivos comprimidos con gzip: imágenes de entrenamiento (60.000 x 28 x 28), etiquetas de entrenamiento, imágenes de prueba (10.000 x 28 x 28) y etiquetas de prueba. Los descargamos y parseamos el formato binario.

```python
import torch
import torch.nn as nn
import struct
import gzip
import urllib.request
import os

def download_mnist(path="./mnist_data"):
    base_url = "https://storage.googleapis.com/cvdf-datasets/mnist/"
    files = [
        "train-images-idx3-ubyte.gz",
        "train-labels-idx1-ubyte.gz",
        "t10k-images-idx3-ubyte.gz",
        "t10k-labels-idx1-ubyte.gz",
    ]
    os.makedirs(path, exist_ok=True)
    for f in files:
        filepath = os.path.join(path, f)
        if not os.path.exists(filepath):
            urllib.request.urlretrieve(base_url + f, filepath)

def load_images(filepath):
    with gzip.open(filepath, "rb") as f:
        magic, num, rows, cols = struct.unpack(">IIII", f.read(16))
        data = f.read()
        images = torch.frombuffer(bytearray(data), dtype=torch.uint8)
        images = images.reshape(num, rows * cols).float() / 255.0
    return images

def load_labels(filepath):
    with gzip.open(filepath, "rb") as f:
        magic, num = struct.unpack(">II", f.read(8))
        data = f.read()
        labels = torch.frombuffer(bytearray(data), dtype=torch.uint8).long()
    return labels
```

### Paso 2: Definir el modelo

Un MLP de 3 capas: 784 -> 256 -> 128 -> 10. Activaciones ReLU. Dropout para regularización. Sin batch norm para mantenerlo simple.

```python
class MNISTModel(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(784, 256),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(256, 128),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(128, 10),
        )

    def forward(self, x):
        return self.net(x)
```

La capa de salida produce 10 logits crudos (uno por dígito). Sin softmax -- `CrossEntropyLoss` se encarga de eso internamente.

Conteo de parámetros: $784 \cdot 256 + 256 + 256 \cdot 128 + 128 + 128 \cdot 10 + 10 = 235{,}146$. Minúsculo para los estándares actuales. GPT-2 small tiene 124M. Esto se entrena en segundos.

### Paso 3: Bucle de entrenamiento

El patrón canónico forward-loss-backward-step.

```python
def train_one_epoch(model, loader, criterion, optimizer, device):
    model.train()
    total_loss = 0
    correct = 0
    total = 0
    for images, labels in loader:
        images, labels = images.to(device), labels.to(device)
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        total_loss += loss.item() * images.size(0)
        _, predicted = outputs.max(1)
        correct += predicted.eq(labels).sum().item()
        total += labels.size(0)
    return total_loss / total, correct / total


def evaluate(model, loader, criterion, device):
    model.eval()
    total_loss = 0
    correct = 0
    total = 0
    with torch.no_grad():
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)
            outputs = model(images)
            loss = criterion(outputs, labels)
            total_loss += loss.item() * images.size(0)
            _, predicted = outputs.max(1)
            correct += predicted.eq(labels).sum().item()
            total += labels.size(0)
    return total_loss / total, correct / total
```

Observa `torch.no_grad()` durante la evaluación. Esto desactiva autograd, lo que reduce el uso de memoria y acelera la inferencia. Sin ello, PyTorch construye un grafo de computación que nunca usas.

### Paso 4: Conectarlo todo

```python
def main():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    download_mnist()
    train_images = load_images("./mnist_data/train-images-idx3-ubyte.gz")
    train_labels = load_labels("./mnist_data/train-labels-idx1-ubyte.gz")
    test_images = load_images("./mnist_data/t10k-images-idx3-ubyte.gz")
    test_labels = load_labels("./mnist_data/t10k-labels-idx1-ubyte.gz")

    train_dataset = torch.utils.data.TensorDataset(train_images, train_labels)
    test_dataset = torch.utils.data.TensorDataset(test_images, test_labels)
    train_loader = torch.utils.data.DataLoader(
        train_dataset, batch_size=64, shuffle=True
    )
    test_loader = torch.utils.data.DataLoader(
        test_dataset, batch_size=256, shuffle=False
    )

    model = MNISTModel().to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)

    num_params = sum(p.numel() for p in model.parameters())
    print(f"Device: {device}")
    print(f"Parameters: {num_params:,}")
    print(f"Train samples: {len(train_dataset):,}")
    print(f"Test samples: {len(test_dataset):,}")
    print()

    for epoch in range(10):
        train_loss, train_acc = train_one_epoch(
            model, train_loader, criterion, optimizer, device
        )
        test_loss, test_acc = evaluate(
            model, test_loader, criterion, device
        )
        print(
            f"Epoch {epoch+1:2d} | "
            f"Train Loss: {train_loss:.4f} | Train Acc: {train_acc:.4f} | "
            f"Test Loss: {test_loss:.4f} | Test Acc: {test_acc:.4f}"
        )

    torch.save(model.state_dict(), "mnist_mlp.pt")
    print(f"\nModel saved to mnist_mlp.pt")
    print(f"Final test accuracy: {test_acc:.4f}")
```

Salida esperada tras 10 épocas: ~97,8% de precisión en el conjunto de prueba. Tiempo de entrenamiento en CPU: ~30 segundos. En GPU: ~5 segundos. En tu mini framework con la misma arquitectura: ~45 minutos.

## Úsalo

### Comparación rápida: Mini Framework vs PyTorch

| Mini Framework (Lección 10) | PyTorch |
|---------------------------|---------|
| `model = Sequential(Linear(784, 256), ReLU(), ...)` | `model = nn.Sequential(nn.Linear(784, 256), nn.ReLU(), ...)` |
| `pred = model.forward(x)` | `pred = model(x)` |
| `optimizer.zero_grad()` | `optimizer.zero_grad()` |
| `grad = criterion.backward()` luego `model.backward(grad)` | `loss.backward()` |
| `optimizer.step()` | `optimizer.step()` |
| Sin GPU | `model.to("cuda")` |
| backward manual para cada módulo | Autograd se encarga de todo |

La interfaz es casi idéntica. La diferencia está en todo lo que hay debajo del capó.

### Guardar y cargar modelos

```python
torch.save(model.state_dict(), "model.pt")

model = MNISTModel()
model.load_state_dict(torch.load("model.pt", weights_only=True))
model.eval()
```

Guarda siempre `state_dict()` (el diccionario de parámetros), no el objeto del modelo. Guardar el objeto del modelo usa pickle, que se rompe cuando refactorizas el código. Los state dicts son portables.

### Planificación de la tasa de aprendizaje

```python
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
    optimizer, T_max=10
)
for epoch in range(10):
    train_one_epoch(model, train_loader, criterion, optimizer, device)
    scheduler.step()
```

PyTorch incluye más de 15 schedulers: StepLR, ExponentialLR, CosineAnnealingLR, OneCycleLR, ReduceLROnPlateau. Todos se conectan a la misma interfaz de optimizador.

## Envíalo

Esta lección produce dos artefactos:

- `outputs/prompt-pytorch-debugger.md` -- un prompt para diagnosticar fallos comunes de entrenamiento en PyTorch
- `outputs/skill-pytorch-patterns.md` -- una referencia de habilidades para patrones de entrenamiento en PyTorch

## Ejercicios

1. **Añade batch normalization.** Inserta `nn.BatchNorm1d` después de cada capa lineal (antes de la activación). Compara la precisión en el conjunto de prueba y la velocidad de entrenamiento frente a la versión solo con dropout. Batch norm debería alcanzar más del 98% en menos épocas.

2. **Implementa un buscador de learning rate.** Entrena durante una época con un learning rate que crece exponencialmente (de 1e-7 a 1.0). Grafica la pérdida frente al LR. El LR óptimo está justo antes de que la pérdida empiece a subir. Usa esto para elegir un mejor LR para el modelo MNIST.

3. **Migra a GPU con precisión mixta.** Añade `torch.amp.autocast` y `GradScaler` al bucle de entrenamiento. Mide el rendimiento (muestras/segundo) con y sin precisión mixta en GPU. En una A100, espera una aceleración de ~2x.

4. **Construye un Dataset personalizado.** Descarga Fashion-MNIST (mismo formato que MNIST pero con prendas de ropa). Implementa una clase `FashionMNISTDataset(Dataset)` con `__getitem__` y `__len__`. Entrena el mismo MLP y compara la precisión. Fashion-MNIST es más difícil -- espera ~88% frente a ~98%.

5. **Reemplaza Adam con SGD + momentum.** Entrena con `SGD(params, lr=0.01, momentum=0.9)`. Compara las curvas de convergencia. Luego añade un scheduler `CosineAnnealingLR` y comprueba si SGD alcanza a Adam en la época 10.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Tensor | "Un arreglo multidimensional" | Un arreglo tipado y ligado a un device con soporte de diferenciación automática integrado en cada operación |
| Autograd | "Backprop automático" | Un sistema basado en cinta que registra las operaciones durante el pase hacia adelante y luego las reproduce en sentido inverso para calcular gradientes exactos |
| nn.Module | "Una capa" | La clase base de cualquier bloque de cómputo diferenciable -- registra parámetros, admite anidamiento y gestiona los modos train/eval |
| state_dict | "Los pesos del modelo" | Un OrderedDict que mapea nombres de parámetros a tensores -- la representación portable y serializable de un modelo entrenado |
| .backward() | "Calcular gradientes" | Recorrer el grafo de computación en sentido inverso, calculando y acumulando gradientes para cada tensor hoja con requires_grad=True |
| .to(device) | "Mover a GPU" | Transferir recursivamente todos los parámetros y buffers al device especificado (CPU, CUDA, MPS) |
| DataLoader | "El pipeline de datos" | Un iterador que forma lotes, baraja y opcionalmente paraleliza la carga de datos desde un Dataset |
| Precisión mixta | "Usar float16" | Entrenar con forward/backward en float16 por velocidad mientras se mantienen los pesos maestros en float32 por estabilidad numérica |
| Ejecución ansiosa | "Ejecutarlo ahora" | Las operaciones se ejecutan inmediatamente al llamarlas, sin diferirse a un paso posterior de compilación -- la decisión de diseño central que diferencia a PyTorch de TF 1.x |
| zero_grad | "Reiniciar gradientes" | Poner a cero todos los gradientes de los parámetros antes del siguiente pase hacia atrás, ya que PyTorch acumula gradientes por defecto |

## Lecturas adicionales

- Paszke et al., "PyTorch: An Imperative Style, High-Performance Deep Learning Library" (2019) -- el artículo original que explica los compromisos de diseño de PyTorch
- Tutoriales de PyTorch: "Learning PyTorch with Examples" (https://pytorch.org/tutorials/beginner/pytorch_with_examples.html) -- el recorrido oficial desde los tensores hasta nn.Module
- PyTorch Performance Tuning Guide (https://pytorch.org/tutorials/recipes/recipes/tuning_guide.html) -- precisión mixta, workers del DataLoader, memoria anclada (pinned memory) y otras optimizaciones de producción
- Horace He, "Making Deep Learning Go Brrrr" (https://horace.io/brrr_intro.html) -- por qué el entrenamiento en GPU es rápido, con estrategias de optimización específicas de PyTorch