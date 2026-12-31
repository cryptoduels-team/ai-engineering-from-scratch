# Clasificación de imágenes

> Un clasificador es una función que va de los píxeles a una distribución de probabilidad sobre las clases. Todo lo demás es fontanería.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 2 Lección 09 (Evaluación de modelos), Fase 3 Lección 10 (Mini Framework), Fase 4 Lección 03 (CNNs)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Construir un pipeline de clasificación de imágenes de extremo a extremo sobre CIFAR-10: dataset, aumento de datos, modelo, bucle de entrenamiento, evaluación
- Explicar el papel de cada componente (dataloader, pérdida, optimizador, scheduler, aumento de datos) y predecir cómo se manifiesta en la curva de pérdida romper cualquiera de ellos
- Implementar mixup, cutout y label smoothing desde cero, y justificar cuándo vale la pena añadir cada uno
- Leer una matriz de confusión y una tabla de precisión/recall por clase para diagnosticar fallos del dataset y del modelo más allá de la exactitud agregada

## El problema

Toda tarea de visión que llega a producción se reduce, en algún nivel, a clasificación de imágenes. La detección clasifica regiones. La segmentación clasifica píxeles. El retrieval ordena por similitud con los centroides de clase. Hacer bien la clasificación — el bucle del dataset, la política de aumento de datos, la pérdida, la evaluación — es la habilidad que se transfiere a todas las demás tareas de la fase.

La mayoría de los bugs de clasificación no están en el modelo. Viven en el pipeline: una normalización rota, un conjunto de entrenamiento sin barajar, un aumento de datos que distorsiona las etiquetas, una partición de validación contaminada con datos de entrenamiento, una tasa de aprendizaje que diverge silenciosamente después de la época 30. Una CNN que alcanzaría un 93% en CIFAR-10 con una configuración correcta suele obtener un 70-75% con una rota, y la curva de pérdida parece plausible todo el tiempo.

Esta lección cablea el pipeline completo a mano para que cada parte sea inspeccionable. No usarás nada de `torchvision.datasets` que pueda ocultar un bug.

## El concepto

### El pipeline de clasificación

```mermaid
flowchart LR
    A["Conjunto de datos<br/>(imágenes + etiquetas)"] --> B["Aumento<br/>(transformaciones aleatorias)"]
    B --> C["Normalizar<br/>(media/std)"]
    C --> D["DataLoader<br/>(lote + shuffle)"]
    D --> E["Modelo<br/>(CNN)"]
    E --> F["Logits<br/>(N, C)"]
    F --> G["Pérdida de entropía cruzada"]
    F --> H["Argmax<br/>en evaluación"]
    G --> I["Retropropagación"]
    I --> J["Paso del optimizador"]
    J --> K["Paso del scheduler"]
    K --> E

    style A fill:#dbeafe,stroke:#2563eb
    style E fill:#fef3c7,stroke:#d97706
    style G fill:#fecaca,stroke:#dc2626
    style H fill:#dcfce7,stroke:#16a34a
```

Cada línea de este bucle es un lugar donde puede vivir un bug. La entropía cruzada toma logits en bruto, no salidas de softmax, así que cualquier `model(x).softmax()` antes de la pérdida computa en silencio el gradiente equivocado. Las aumentaciones se aplican solo a las entradas, no a las etiquetas — excepto mixup, que mezcla ambas. `optimizer.zero_grad()` debe ocurrir una vez por paso; omitirlo acumula gradientes y parece una tasa de aprendizaje salvajemente inestable. Cada uno de esos bugs aplana la curva de aprendizaje sin lanzar un error.

### Entropía cruzada, logits y softmax

Un clasificador produce `C` números por imagen, llamados logits. Aplicar softmax los convierte en una distribución de probabilidad:

```math
\mathop{\mathrm{softmax}}(z)_i = \frac{\exp(z_i)}{\sum_j \exp(z_j)}
```

La entropía cruzada mide la probabilidad logarítmica negativa de la clase correcta:

```math
\begin{aligned}
\mathrm{CE}(z, y) &= -\log\left( \mathop{\mathrm{softmax}}(z)_y \right) \\
&= -z_y + \log\left( \sum_j \exp(z_j) \right)
\end{aligned}
```

La forma de la derecha es la numéricamente estable (log-sum-exp). `nn.CrossEntropyLoss`, en PyTorch, fusiona softmax + NLL en una sola operación y toma logits en bruto directamente. Aplicar softmax tú mismo antes es casi siempre un bug — calculas $\log(\mathop{\mathrm{softmax}}(\mathop{\mathrm{softmax}}(z)))$, una cantidad sin sentido.

### Por qué funciona el aumento de datos

Una CNN tiene sesgo inductivo frente a la traslación (por la compartición de pesos), pero ninguna invariancia incorporada a recortes, volteos, jitter de color u oclusión. La única forma de enseñarle esas invariancias es mostrarle píxeles que las ejerciten. Cada transformación aleatoria durante el entrenamiento es una forma de decir: "estas dos imágenes tienen la misma etiqueta; aprende las características que ignoran la diferencia."

```
Recorte original:  "perro mirando a la izquierda"
Volteo:            "perro mirando a la derecha"   <- misma etiqueta, píxeles distintos
Rotación(+15):     "perro, ligera inclinación"
Jitter de color:   "perro en luz más cálida"
RandomErasing:     "perro con un parche faltante"
```

La regla: el aumento debe preservar la etiqueta. Cutout y la rotación aplicadas a un dígito pueden convertir un "6" en un "9"; para ese dataset se usan rangos de rotación más pequeños y se eligen aumentos que respeten las invariancias específicas de los dígitos.

### Mixup y cutmix

El aumento ordinario transforma píxeles pero mantiene las etiquetas one-hot. **Mixup** y **cutmix** rompen eso al interpolar ambos.

```
Mixup:
  lambda ~ Beta(a, a)
  x = lambda * x_i + (1 - lambda) * x_j
  y = lambda * y_i + (1 - lambda) * y_j

Cutmix:
  pegar un rectángulo aleatorio de x_j en x_i
  y = mezcla ponderada por área de y_i e y_j
```

Por qué ayuda: el modelo deja de memorizar objetivos one-hot abruptos y aprende a interpolar entre clases. La pérdida de entrenamiento sube, la exactitud de test sube. Es la mejora de robustez más barata que existe para cualquier clasificador.

### Label smoothing

Un primo de mixup. En lugar de entrenar contra `[0, 0, 1, 0, 0]`, se entrena contra `[eps/C, eps/C, 1-eps+eps/C, eps/C, eps/C]` con una `eps` pequeña como 0.1 (el objetivo one-hot mezclado con una distribución uniforme, de modo que siga sumando 1). Evita que el modelo produzca logits arbitrariamente afilados y mejora la calibración a un coste casi nulo. Incorporado en `nn.CrossEntropyLoss(label_smoothing=0.1)` desde PyTorch 1.10.

### Evaluación más allá de la exactitud

La exactitud agregada oculta el desequilibrio. Un clasificador binario 90-10 que siempre predice la clase mayoritaria obtiene un 90%. Las herramientas que de verdad te dicen qué está pasando:

- **Exactitud por clase** — un número por clase; pone en evidencia al instante las categorías con bajo rendimiento.
- **Matriz de confusión** — una cuadrícula $C \times C$ donde la fila $i$, columna $j$ = el conteo de la clase verdadera $i$ predicha como la clase $j$; la diagonal es lo correcto, lo que está fuera de la diagonal es donde vive tu modelo.
- **Top-1 / Top-5** — si la clase correcta está entre la mejor o las 5 mejores predicciones; Top-5 importa en ImageNet porque clases como "Norwich terrier" frente a "Norfolk terrier" son genuinamente ambiguas.
- **Calibración (ECE)** — ¿una predicción con confianza 0.8 acierta el 80% de las veces? Las redes modernas son sistemáticamente sobreconfiadas; se corrige con escalado de temperatura o label smoothing.

```figure
receptive-field
```

## Constrúyelo

### Paso 1: Un dataset sintético determinista

CIFAR-10 vive en disco. Para hacer esta lección reproducible y rápida construimos un dataset sintético que se parece a CIFAR — imágenes RGB de 32x32 con una estructura específica por clase que el modelo debe aprender. Exactamente el mismo pipeline funciona sin cambios sobre el CIFAR-10 real.

```python
import numpy as np
import torch
from torch.utils.data import Dataset


def synthetic_cifar(num_per_class=1000, num_classes=10, seed=0):
    rng = np.random.default_rng(seed)
    X = []
    Y = []
    for c in range(num_classes):
        centre = rng.uniform(0, 1, (3,))
        freq = 2 + c
        for _ in range(num_per_class):
            yy, xx = np.meshgrid(np.linspace(0, 1, 32), np.linspace(0, 1, 32), indexing="ij")
            r = np.sin(xx * freq) * 0.5 + centre[0]
            g = np.cos(yy * freq) * 0.5 + centre[1]
            b = (xx + yy) * 0.5 * centre[2]
            img = np.stack([r, g, b], axis=-1)
            img += rng.normal(0, 0.08, img.shape)
            img = np.clip(img, 0, 1)
            X.append(img.astype(np.float32))
            Y.append(c)
    X = np.stack(X)
    Y = np.array(Y)
    idx = rng.permutation(len(X))
    return X[idx], Y[idx]


class ArrayDataset(Dataset):
    def __init__(self, X, Y, transform=None):
        self.X = X
        self.Y = Y
        self.transform = transform

    def __len__(self):
        return len(self.X)

    def __getitem__(self, i):
        img = self.X[i]
        if self.transform is not None:
            img = self.transform(img)
        img = torch.from_numpy(img).permute(2, 0, 1)
        return img, int(self.Y[i])
```

Cada clase tiene su propia paleta de colores y patrón de frecuencias, más ruido gaussiano para obligar al modelo a aprender la señal en lugar de memorizar píxeles. Diez clases, mil imágenes cada una, permutadas.

### Paso 2: Normalización y aumento de datos

Las dos transformaciones que tiene todo pipeline de visión.

```python
def standardize(mean, std):
    mean = np.array(mean, dtype=np.float32)
    std = np.array(std, dtype=np.float32)
    def _fn(img):
        return (img - mean) / std
    return _fn


def random_hflip(p=0.5):
    def _fn(img):
        if np.random.random() < p:
            return img[:, ::-1, :].copy()
        return img
    return _fn


def random_crop(pad=4):
    def _fn(img):
        h, w = img.shape[:2]
        padded = np.pad(img, ((pad, pad), (pad, pad), (0, 0)), mode="reflect")
        y = np.random.randint(0, 2 * pad)
        x = np.random.randint(0, 2 * pad)
        return padded[y:y + h, x:x + w, :]
    return _fn


def compose(*fns):
    def _fn(img):
        for fn in fns:
            img = fn(img)
        return img
    return _fn
```

Padding de reflexión antes del recorte, no padding con ceros, porque los bordes negros son una señal que el modelo aprendería a ignorar de una forma poco útil.

### Paso 3: Mixup

Mezcla dos imágenes y dos etiquetas dentro del paso de entrenamiento. Se implementa como una transformación de batch para que viva junto al pase hacia adelante y no dentro del dataset.

```python
def mixup_batch(x, y, num_classes, alpha=0.2):
    if alpha <= 0:
        return x, torch.nn.functional.one_hot(y, num_classes).float()
    lam = float(np.random.beta(alpha, alpha))
    idx = torch.randperm(x.size(0), device=x.device)
    x_mixed = lam * x + (1 - lam) * x[idx]
    y_onehot = torch.nn.functional.one_hot(y, num_classes).float()
    y_mixed = lam * y_onehot + (1 - lam) * y_onehot[idx]
    return x_mixed, y_mixed


def soft_cross_entropy(logits, soft_targets):
    log_probs = torch.log_softmax(logits, dim=-1)
    return -(soft_targets * log_probs).sum(dim=-1).mean()
```

`soft_cross_entropy` es entropía cruzada frente a una distribución de etiquetas suaves. Se reduce al caso one-hot habitual cuando el objetivo es exactamente one-hot.

### Paso 4: El bucle de entrenamiento

La receta completa: un pase por los datos, gradientes una vez por batch, scheduler avanzado una vez por época.

```python
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torch.optim import SGD
from torch.optim.lr_scheduler import CosineAnnealingLR

def train_one_epoch(model, loader, optimizer, device, num_classes, use_mixup=True):
    model.train()
    total, correct, loss_sum = 0, 0, 0.0
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        if use_mixup:
            x_m, y_soft = mixup_batch(x, y, num_classes)
            logits = model(x_m)
            loss = soft_cross_entropy(logits, y_soft)
        else:
            logits = model(x)
            loss = nn.functional.cross_entropy(logits, y, label_smoothing=0.1)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        # Training accuracy vs the un-mixed labels `y` is only an approximation
        # when mixup is on (the model saw soft targets, not y). Treat it as a
        # indica el avance aproximado; evalúa el rendimiento real con la exactitud de validación.
        with torch.no_grad():
            pred = logits.argmax(dim=-1)
            correct += (pred == y).sum().item()
    return loss_sum / total, correct / total


@torch.no_grad()
def evaluate(model, loader, device, num_classes):
    model.eval()
    total, correct = 0, 0
    loss_sum = 0.0
    cm = torch.zeros(num_classes, num_classes, dtype=torch.long)
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        logits = model(x)
        loss = nn.functional.cross_entropy(logits, y)
        pred = logits.argmax(dim=-1)
        for t, p in zip(y.cpu(), pred.cpu()):
            cm[t, p] += 1
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        correct += (pred == y).sum().item()
    return loss_sum / total, correct / total, cm
```

Cinco invariantes que compruebas cada vez que escribes un bucle de entrenamiento:

1. `model.train()` antes del entrenamiento, `model.eval()` antes de la evaluación — alterna el comportamiento de dropout y batchnorm.
2. `.zero_grad()` antes de `.backward()`.
3. `.item()` al acumular métricas para que nada mantenga vivo el grafo computacional.
4. `@torch.no_grad()` durante la evaluación — ahorra memoria y tiempo, y evita accidentes sutiles.
5. Argmax sobre logits en bruto, no sobre softmax — el mismo resultado, una operación menos.

### Paso 5: Juntarlo todo

Usa `TinyResNet` de la lección anterior, entrena durante unas pocas épocas y evalúa.

```python
from main import synthetic_cifar, ArrayDataset
from main import standardize, random_hflip, random_crop, compose
from main import mixup_batch, soft_cross_entropy
from main import train_one_epoch, evaluate
# TinyResNet procede de la lección anterior (03-cnns-lenet-to-resnet).
# Ajusta la ruta de importación según dónde hayas guardado el código de la lección anterior.
from cnns_lenet_to_resnet import TinyResNet  # marcador de ejemplo

X, Y = synthetic_cifar(num_per_class=500)
split = int(0.9 * len(X))
X_train, Y_train = X[:split], Y[:split]
X_val, Y_val = X[split:], Y[split:]

mean = [0.5, 0.5, 0.5]
std = [0.25, 0.25, 0.25]
train_tf = compose(random_hflip(), random_crop(pad=4), standardize(mean, std))
eval_tf = standardize(mean, std)

train_ds = ArrayDataset(X_train, Y_train, transform=train_tf)
val_ds = ArrayDataset(X_val, Y_val, transform=eval_tf)

train_loader = DataLoader(train_ds, batch_size=128, shuffle=True, num_workers=0)
val_loader = DataLoader(val_ds, batch_size=256, shuffle=False, num_workers=0)

device = "cuda" if torch.cuda.is_available() else "cpu"
model = TinyResNet(num_classes=10).to(device)
optimizer = SGD(model.parameters(), lr=0.1, momentum=0.9, weight_decay=5e-4, nesterov=True)
scheduler = CosineAnnealingLR(optimizer, T_max=10)

for epoch in range(10):
    tr_loss, tr_acc = train_one_epoch(model, train_loader, optimizer, device, 10, use_mixup=True)
    va_loss, va_acc, _ = evaluate(model, val_loader, device, 10)
    scheduler.step()
    print(f"epoch {epoch:2d}  lr {scheduler.get_last_lr()[0]:.4f}  "
          f"train {tr_loss:.3f}/{tr_acc:.3f}  val {va_loss:.3f}/{va_acc:.3f}")
```

En el dataset sintético, esto alcanza una exactitud de validación casi perfecta en cinco épocas o menos, y ese es justamente el punto: el pipeline es correcto, el modelo puede aprender lo que es aprendible. Cambia el dataset por el CIFAR-10 real y el mismo bucle entrena hasta ~90% sin cambios.

### Paso 6: Leer la matriz de confusión

La exactitud por sí sola nunca te dice dónde está fallando el modelo. La matriz de confusión sí.

```python
def print_confusion(cm, labels=None):
    c = cm.shape[0]
    labels = labels or [str(i) for i in range(c)]
    print(f"{'':>6}" + "".join(f"{l:>5}" for l in labels))
    for i in range(c):
        row = cm[i].tolist()
        print(f"{labels[i]:>6}" + "".join(f"{v:>5}" for v in row))
    print()
    tp = cm.diag().float()
    fp = cm.sum(dim=0).float() - tp
    fn = cm.sum(dim=1).float() - tp
    prec = tp / (tp + fp).clamp_min(1)
    rec = tp / (tp + fn).clamp_min(1)
    f1 = 2 * prec * rec / (prec + rec).clamp_min(1e-9)
    for i in range(c):
        print(f"{labels[i]:>6}  prec {prec[i]:.3f}  rec {rec[i]:.3f}  f1 {f1[i]:.3f}")

_, _, cm = evaluate(model, val_loader, device, 10)
print_confusion(cm)
```

Las filas son las clases verdaderas, las columnas las predicciones. Un grupo de conteos fuera de la diagonal entre las clases 3 y 5 significa que el modelo confunde esas dos, y te da un punto de partida para una recolección de datos dirigida o un aumento específico de clase.

## Úsalo

`torchvision` envuelve todo lo anterior en componentes idiomáticos. Para el CIFAR-10 real, el pipeline completo son cuatro líneas más un bucle de entrenamiento.

```python
from torchvision.datasets import CIFAR10
from torchvision.transforms import Compose, RandomCrop, RandomHorizontalFlip, ToTensor, Normalize

mean = (0.4914, 0.4822, 0.4465)
std = (0.2470, 0.2435, 0.2616)
train_tf = Compose([
    RandomCrop(32, padding=4, padding_mode="reflect"),
    RandomHorizontalFlip(),
    ToTensor(),
    Normalize(mean, std),
])
eval_tf = Compose([ToTensor(), Normalize(mean, std)])

train_ds = CIFAR10(root="./data", train=True,  download=True, transform=train_tf)
val_ds   = CIFAR10(root="./data", train=False, download=True, transform=eval_tf)
```

Dos cosas a notar: la media/std son **específicas del dataset** — calculadas sobre el conjunto de entrenamiento de CIFAR-10, no de ImageNet — y el padding de reflexión es la política de recorte por defecto de la comunidad. Copiar y pegar aquí las estadísticas de ImageNet es una fuga de ~1% de exactitud que nadie detecta hasta que alguien perfila el modelo.

## Ponlo en producción

Esta lección produce:

- `outputs/prompt-classifier-pipeline-auditor.md` — un prompt que audita un script de entrenamiento respecto a las cinco invariantes anteriores y revela la primera violación.
- `outputs/skill-classification-diagnostics.md` — una skill que, dada una matriz de confusión y una lista de nombres de clases, resume los fallos por clase y propone el arreglo de mayor impacto.

## Ejercicios

1. **(Fácil)** Entrena el mismo modelo con y sin mixup durante cinco épocas en el dataset sintético. Grafica la pérdida de entrenamiento y de validación para ambos. Explica por qué la pérdida de entrenamiento con mixup es mayor y, aun así, la exactitud de validación es similar o mejor.
2. **(Medio)** Implementa Cutout — poner a cero un cuadrado aleatorio de 8x8 en cada imagen de entrenamiento — y ejecuta una ablación frente a: sin aumento, hflip+crop, hflip+crop+cutout, hflip+crop+mixup. Indica la exactitud de validación de cada caso.
3. **(Difícil)** Construye un pipeline de CIFAR-100 (100 clases, mismo tamaño de entrada) y reproduce una ejecución de entrenamiento de ResNet-34 dentro del 1% de la exactitud publicada. Extras: haz un barrido de tres tasas de aprendizaje y dos valores de weight decay, registra en un CSV local y genera la tabla final de las principales confusiones de la matriz de confusión.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Logits | "Salidas en bruto" | El vector pre-softmax de C números por imagen; la entropía cruzada espera estos valores, no valores ya pasados por softmax |
| Entropía cruzada | "La pérdida" | La probabilidad logarítmica negativa de la clase correcta; combina log-softmax y NLL en una sola operación estable |
| DataLoader | "El batcher" | Envuelve un dataset con barajado, batching y (opcional) carga con varios workers; se le culpa de la mitad de los bugs de entrenamiento |
| Aumento de datos | "Transformaciones aleatorias" | Cualquier transformación a nivel de píxel en tiempo de entrenamiento que preserva la etiqueta; enseña invariancias que la CNN no tiene de forma nativa |
| Mixup / Cutmix | "Mezclar dos imágenes" | Mezcla tanto las entradas como las etiquetas para que el clasificador aprenda interpolaciones suaves en lugar de fronteras duras |
| Label smoothing | "Objetivos más suaves" | Sustituye el one-hot por (1-eps+eps/C, eps/C, ...); mejora la calibración y aumenta ligeramente la exactitud |
| Exactitud top-k | "Top-5" | La clase correcta está entre las k predicciones de mayor probabilidad; se usa en datasets con clases genuinamente ambiguas |
| Matriz de confusión | "Dónde viven los errores" | Tabla C x C donde la entrada (i, j) cuenta las imágenes de la clase verdadera i predichas como j; la diagonal es lo correcto, lo que está fuera de la diagonal te dice qué corregir |

## Lecturas adicionales

- [CS231n: Training Neural Networks](https://cs231n.github.io/neural-networks-3/) — sigue siendo el recorrido más claro del pipeline de entrenamiento en una sola página
- [Bag of Tricks for Image Classification (He et al., 2019)](https://arxiv.org/abs/1812.01187) — todos los trucos pequeños que, juntos, añaden un 3-4% a la exactitud de ResNet en ImageNet
- [mixup: Beyond Empirical Risk Minimization (Zhang et al., 2017)](https://arxiv.org/abs/1710.09412) — el paper original de mixup; tres páginas de teoría más experimentos convincentes
- [Why temperature scaling matters (Guo et al., 2017)](https://arxiv.org/abs/1706.04599) — el paper que demostró que las redes modernas están mal calibradas y lo arregló con un único parámetro escalar