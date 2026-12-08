# CNNs — de LeNet a ResNet

> Todas las grandes CNN de los últimos treinta años son la misma receta conv–no linealidad–downsample con una única idea nueva añadida. Aprende esas ideas en orden.

**Type:** Learn + Build
**Languages:** Python
**Prerequisites:** Fase 3, Lección 11 (PyTorch), Fase 4, Lección 01 (Fundamentos de imagen), Fase 4, Lección 02 (Convoluciones desde cero)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Trazar el linaje arquitectónico LeNet-5 -> AlexNet -> VGG -> Inception -> ResNet y enunciar la única idea nueva que aportó cada familia
- Implementar en PyTorch LeNet-5, un bloque estilo VGG y un BasicBlock de ResNet, cada uno en menos de 40 líneas
- Explicar por qué las conexiones residuales convierten una red de 1.000 capas de no entrenable en estado del arte
- Leer un backbone moderno (ResNet-18, ResNet-50) y predecir su forma de salida, campo receptivo y número de parámetros antes de mirar el código fuente

## El problema

En 2011, el mejor clasificador de ImageNet alcanzaba en torno al 74% de precisión top-5. En 2012, AlexNet llegó al 85%. En 2015, ResNet llegó al 96%. Sin datos nuevos. Sin nueva generación de GPUs. Las ganancias vinieron de ideas de arquitectura. Un ingeniero de visión en activo tiene que saber qué idea salió de qué paper, porque todo backbone que lleves a producción en 2026 es una recombinación de esas mismas piezas — y porque las ideas siguen transfiriéndose: las convoluciones agrupadas pasaron de las CNN a los transformers, las conexiones residuales pasaron de ResNet a todos los LLM existentes, y la normalización por lotes (batch norm) vive en los modelos de difusión.

Estudiar estas redes en orden también te inmuniza contra un error común: ir a por el modelo más grande disponible cuando una red del tamaño de LeNet resolvería el problema. MNIST no necesita un ResNet. Conocer la curva de escalado de cada familia te dice dónde situarte en ella.

## El concepto

### Las cuatro ideas que cambiaron la visión

```mermaid
timeline
    title Four ideas, four families
    1998 : LeNet-5 : Conv + pool + FC for digits, trained on CPU, 60k params
    2012 : AlexNet : Deeper + ReLU + dropout + two GPUs, won ImageNet by 10 points
    2014 : VGG / Inception : 3x3 stacks (VGG), parallel filter sizes (Inception)
    2015 : ResNet : Identity skip connections unlock 100+ layer training
```

En la visión clásica, nada importó tanto como estos cuatro saltos.

### LeNet-5 (1998)

El reconocedor de dígitos de Yann LeCun. 60.000 parámetros. Dos bloques conv-pool, dos capas totalmente conectadas, activaciones tanh. Definió la plantilla que hereda toda CNN:

```
input (1, 32, 32)
  conv 5x5 -> (6, 28, 28)
  avg pool 2x2 -> (6, 14, 14)
  conv 5x5 -> (16, 10, 10)
  avg pool 2x2 -> (16, 5, 5)
  flatten -> 400
  dense -> 120
  dense -> 84
  dense -> 10
```

Todo lo que el mundo moderno llama CNN — convoluciones y downsampling alternados que alimentan una pequeña cabeza de clasificación — es LeNet con más capas, más canales y mejores activaciones.

### AlexNet (2012)

Tres cambios que, juntos, rompieron ImageNet:

1. **ReLU** en lugar de tanh. Los gradientes dejan de desvanecerse. El entrenamiento se acelera en un factor de seis.
2. **Dropout** en la cabeza totalmente conectada. La regularización se convierte en una capa, no en un truco.
3. **Profundidad y anchura**. Cinco capas conv, tres capas densas, 60M de parámetros, entrenado en dos GPUs con el modelo dividido entre ellas.

La Figura 2 del paper todavía muestra el reparto de GPU como dos flujos en paralelo. Ese paralelismo era una solución de hardware, no una idea arquitectónica — pero las tres ideas anteriores siguen presentes en cada modelo que uses.

### VGG (2014)

VGG se preguntó: ¿qué pasa si solo usas convoluciones de 3x3 y aumentas la profundidad?

```
stack:   conv 3x3 -> conv 3x3 -> pool 2x2
repeat:  16 or 19 conv layers
```

Dos convs de 3x3 ven la misma área de entrada de 5x5 que una conv de 5x5, pero con menos parámetros ($2 \cdot 9 \cdot C^2 = 18C^2$ frente a $25 \cdot C^2$) y un ReLU extra en medio. VGG convirtió esta observación en toda una arquitectura. Esa simplicidad — un solo tipo de bloque, repetido — la convirtió en el punto de referencia de todo lo que vino después.

Coste: 138M de parámetros, lento de entrenar, caro en inferencia.

### Inception (2014, el mismo año)

La respuesta de Google a "¿qué tamaño de kernel debo usar?" fue: todos, en paralelo.

```mermaid
flowchart LR
    IN["Input feature map"] --> A["1x1 conv"]
    IN --> B["3x3 conv"]
    IN --> C["5x5 conv"]
    IN --> D["3x3 max pool"]
    A --> CAT["Concatenate<br/>along channel axis"]
    B --> CAT
    C --> CAT
    D --> CAT
    CAT --> OUT["Next block"]

    style IN fill:#dbeafe,stroke:#2563eb
    style CAT fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

Cada rama se especializa — 1x1 para mezclar canales, 3x3 para textura local, 5x5 para patrones más grandes, pooling para características invariantes al desplazamiento — y la concatenación permite que la capa siguiente escoja la rama que le resulte útil. Inception v1 usaba convoluciones de 1x1 dentro de cada rama como cuello de botella para mantener recuentos de parámetros razonables.

### El problema de la degradación

Hacia 2015, VGG-19 funcionaba y VGG-32 no. Se suponía que la profundidad ayudaría, pero a partir de ~20 capas la pérdida de entrenamiento y la de test empeoraban. Eso no es sobreajuste. Es el optimizador que no consigue encontrar pesos útiles porque los gradientes se reducen multiplicativamente a través de cada capa.

```
Plain deep network:
  y = f_L( f_{L-1}( ... f_1(x) ... ) )

Gradient wrt early layer:
  dL/dW_1 = dL/dy * df_L/df_{L-1} * ... * df_2/df_1 * df_1/dW_1

Each multiplicative term has magnitude roughly (weight magnitude) * (activation gain).
Stack 100 of them with gains < 1 and the gradient is effectively zero.
```

VGG funcionó con 19 capas porque la batch norm (publicada simultáneamente) mantenía las activaciones bien escaladas. Pero ni siquiera la batch norm podía rescatar profundidades mayores de unas 30 capas.

### ResNet (2015)

He, Zhang, Ren y Sun propusieron un único cambio que lo arregló todo:

```math
\begin{aligned}
\text{standard block:} \quad & y = F(x) \\
\text{residual block:} \quad & y = F(x) + x
\end{aligned}
```

La expresión `+ x` significa que la capa siempre puede elegir no hacer nada llevando `F(x)` a cero. Una ResNet de 1.000 capas es ahora, como mucho, tan mala como una red de 1 capa, porque cada bloque extra tiene una salida de escape trivial. Con esa garantía, el optimizador está dispuesto a hacer que cada bloque sea *ligeramente* útil — y lo ligeramente útil, apilado 100 veces, es estado del arte.

```mermaid
flowchart LR
    X["Input x"] --> F["F(x)<br/>conv + BN + ReLU<br/>conv + BN"]
    X -.->|identity skip| PLUS(["+"])
    F --> PLUS
    PLUS --> RELU["ReLU"]
    RELU --> OUT["y"]

    style X fill:#dbeafe,stroke:#2563eb
    style PLUS fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

Dos variantes del bloque aparecen por todas partes:

- **BasicBlock** (ResNet-18, ResNet-34): dos convs de 3x3, atajo alrededor de ambas.
- **Bottleneck** (ResNet-50, -101, -152): 1x1 abajo, 3x3 en medio, 1x1 arriba, atajo alrededor del trío. Más barato cuando el número de canales es alto.

Cuando el atajo tiene que cruzar un downsample (stride=2), el camino de identidad se sustituye por una conv de 1x1 con stride=2 para igualar las formas.

### Por qué importan las residuales más allá de la visión

La idea realmente no iba de clasificación de imágenes. Iba de convertir las redes profundas de "cruzar los dedos y esperar que los gradientes sobrevivan" en una herramienta de ingeniería fiable y escalable. Cada transformer del que leerás en la siguiente fase tiene exactamente la misma conexión de atajo en cada bloque. Sin ResNet, no hay GPT.

```figure
pooling
```

## Constrúyelo

### Paso 1: LeNet-5

Un LeNet mínimo y fiel. Activaciones tanh, average pooling. La única concesión a la modernidad es que usamos `nn.CrossEntropyLoss` aguas abajo en lugar de las conexiones gaussianas originales.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

class LeNet5(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.conv1 = nn.Conv2d(1, 6, kernel_size=5)
        self.conv2 = nn.Conv2d(6, 16, kernel_size=5)
        self.pool = nn.AvgPool2d(2)
        self.fc1 = nn.Linear(16 * 5 * 5, 120)
        self.fc2 = nn.Linear(120, 84)
        self.fc3 = nn.Linear(84, num_classes)

    def forward(self, x):
        x = self.pool(torch.tanh(self.conv1(x)))
        x = self.pool(torch.tanh(self.conv2(x)))
        x = torch.flatten(x, 1)
        x = torch.tanh(self.fc1(x))
        x = torch.tanh(self.fc2(x))
        return self.fc3(x)

net = LeNet5()
x = torch.randn(1, 1, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Salida esperada: `output: torch.Size([1, 10])`, `params: 61,706`. Ese es el clasificador de dígitos completo con el que empezó la visión moderna.

### Paso 2: Un bloque VGG

Un bloque reutilizable: dos convs de 3x3, ReLU, batch norm, max pool.

```python
class VGGBlock(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.conv1 = nn.Conv2d(in_c, out_c, kernel_size=3, padding=1)
        self.bn1 = nn.BatchNorm2d(out_c)
        self.conv2 = nn.Conv2d(out_c, out_c, kernel_size=3, padding=1)
        self.bn2 = nn.BatchNorm2d(out_c)
        self.pool = nn.MaxPool2d(2)

    def forward(self, x):
        x = F.relu(self.bn1(self.conv1(x)))
        x = F.relu(self.bn2(self.conv2(x)))
        return self.pool(x)

class MiniVGG(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.stack = nn.Sequential(
            VGGBlock(3, 32),
            VGGBlock(32, 64),
            VGGBlock(64, 128),
        )
        self.head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(128, num_classes),
        )

    def forward(self, x):
        return self.head(self.stack(x))

net = MiniVGG()
x = torch.randn(1, 3, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Tres bloques VGG sobre una entrada de tamaño CIFAR, un adaptive pool, una capa lineal. ~290k parámetros. De sobra para CIFAR-10.

### Paso 3: Un BasicBlock de ResNet

El bloque de construcción central de ResNet-18 y ResNet-34.

```python
class BasicBlock(nn.Module):
    def __init__(self, in_c, out_c, stride=1):
        super().__init__()
        self.conv1 = nn.Conv2d(in_c, out_c, kernel_size=3, stride=stride, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(out_c)
        self.conv2 = nn.Conv2d(out_c, out_c, kernel_size=3, stride=1, padding=1, bias=False)
        self.bn2 = nn.BatchNorm2d(out_c)
        if stride != 1 or in_c != out_c:
            self.shortcut = nn.Sequential(
                nn.Conv2d(in_c, out_c, kernel_size=1, stride=stride, bias=False),
                nn.BatchNorm2d(out_c),
            )
        else:
            self.shortcut = nn.Identity()

    def forward(self, x):
        out = F.relu(self.bn1(self.conv1(x)))
        out = self.bn2(self.conv2(out))
        out = out + self.shortcut(x)
        return F.relu(out)
```

`bias=False` en las capas de conv es una convención de la batch norm — el parámetro beta de la BN ya se encarga del sesgo, así que llevar además el sesgo de la conv es un desperdicio. El `shortcut` solo necesita una conv real cuando cambia el stride o el número de canales; si no, es una identidad no-op.

### Paso 4: Una ResNet diminuta

Apila cuatro grupos de BasicBlocks para obtener una ResNet funcional para entradas de tamaño CIFAR.

```python
class TinyResNet(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv2d(3, 32, kernel_size=3, stride=1, padding=1, bias=False),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
        )
        self.layer1 = self._make_group(32, 32, num_blocks=2, stride=1)
        self.layer2 = self._make_group(32, 64, num_blocks=2, stride=2)
        self.layer3 = self._make_group(64, 128, num_blocks=2, stride=2)
        self.layer4 = self._make_group(128, 256, num_blocks=2, stride=2)
        self.head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(256, num_classes),
        )

    def _make_group(self, in_c, out_c, num_blocks, stride):
        blocks = [BasicBlock(in_c, out_c, stride=stride)]
        for _ in range(num_blocks - 1):
            blocks.append(BasicBlock(out_c, out_c, stride=1))
        return nn.Sequential(*blocks)

    def forward(self, x):
        x = self.stem(x)
        x = self.layer1(x)
        x = self.layer2(x)
        x = self.layer3(x)
        x = self.layer4(x)
        return self.head(x)

net = TinyResNet()
x = torch.randn(1, 3, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Cuatro grupos de dos bloques cada uno. Stride 2 al inicio de los grupos 2, 3, 4. El número de canales se duplica en cada downsample. Aproximadamente 2,8M de parámetros. Esa es la receta estándar que escala limpiamente hasta ResNet-152.

### Paso 5: Compara la eficiencia de parámetros por característica

Pasa la misma entrada por las tres redes y compara el número de parámetros.

```python
def summary(name, net, x):
    y = net(x)
    params = sum(p.numel() for p in net.parameters())
    print(f"{name:12s}  input {tuple(x.shape)} -> output {tuple(y.shape)}  params {params:>10,}")

x = torch.randn(1, 3, 32, 32)
summary("LeNet5",     LeNet5(),       torch.randn(1, 1, 32, 32))
summary("MiniVGG",    MiniVGG(),      x)
summary("TinyResNet", TinyResNet(),   x)
```

Tres modelos, tres eras, tres órdenes de magnitud en número de parámetros. En precisión de CIFAR-10, se necesita aproximadamente: LeNet 60%, MiniVGG 89%, TinyResNet 93% tras unas pocas épocas de entrenamiento.

## Utilízalo

`torchvision.models` te da versiones preentrenadas de todo lo anterior. La firma de llamada es idéntica entre familias, que es exactamente el propósito de la abstracción de backbone.

```python
from torchvision.models import resnet18, ResNet18_Weights, vgg16, VGG16_Weights

r18 = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
r18.eval()

print(f"ResNet-18 params: {sum(p.numel() for p in r18.parameters()):,}")
print(r18.layer1[0])
print()

v16 = vgg16(weights=VGG16_Weights.IMAGENET1K_V1)
v16.eval()
print(f"VGG-16   params: {sum(p.numel() for p in v16.parameters()):,}")
```

ResNet-18 tiene 11,7M de parámetros. VGG-16 tiene 138M. Precisión top-1 de ImageNet similar (69,8% frente a 71,6%). Las conexiones residuales te dan una ventaja de eficiencia de parámetros de 12x. Por eso las variantes de ResNet dominaron desde 2016 hasta que llegó ViT en 2021 — y siguen dominando los despliegues reales donde el cómputo es la restricción.

Para transfer learning, la receta es siempre la misma: cargar pesos preentrenados, congelar el backbone, reemplazar la cabeza de clasificación.

```python
for p in r18.parameters():
    p.requires_grad = False
r18.fc = nn.Linear(r18.fc.in_features, 10)
```

Tres líneas. Ahora tienes un clasificador CIFAR de 10 clases que hereda las representaciones que ImageNet ya pagó.

## Publícalo

Esta lección produce:

- `outputs/prompt-backbone-selector.md` — un prompt que elige la familia de CNN adecuada (LeNet/VGG/ResNet/MobileNet/ConvNeXt) según la tarea, el tamaño del dataset y el presupuesto de cómputo.
- `outputs/skill-residual-block-reviewer.md` — una skill que lee un módulo de PyTorch y señala errores en las conexiones de atajo (atajo ausente al cambiar el stride, orden de activación del atajo, colocación de la BN respecto a la suma).

## Ejercicios

1. **(Fácil)** Cuenta a mano los parámetros de `TinyResNet` capa por capa. Compáralos con `sum(p.numel() for p in net.parameters())`. ¿A dónde va la mayor parte del presupuesto de parámetros — a las convs, a la BN o a la cabeza de clasificación?
2. **(Media)** Implementa el bloque Bottleneck (1x1 -> 3x3 -> 1x1 con atajo) y úsalo para construir una red estilo ResNet-50 para CIFAR. Compara los parámetros con `TinyResNet`.
3. **(Difícil)** Elimina la conexión de atajo de `BasicBlock`, entrena en CIFAR-10 una red "plain" de 34 bloques y una ResNet de 34 bloques durante 10 épocas cada una. Grafica la pérdida de entrenamiento frente a la época para ambas. Reproduce el resultado de la Figura 1 de He et al., donde la red profunda "plain" converge a una pérdida mayor que su gemela menos profunda.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Backbone | "El modelo" | La pila de bloques convolucionales que produce el mapa de características que alimenta a la cabeza de la tarea |
| Conexión residual | "Skip connection" | `y = F(x) + x`; permite al optimizador aprender la identidad fijando F a cero, lo que hace entrenable una profundidad arbitraria |
| BasicBlock | "Dos convs de 3x3 con un atajo" | El bloque de construcción de ResNet-18/34: conv-BN-ReLU-conv-BN-add-ReLU |
| Bottleneck | "1x1 abajo, 3x3, 1x1 arriba" | El bloque de ResNet-50/101/152; barato con muchos canales porque el 3x3 se ejecuta sobre una anchura reducida |
| Problema de degradación | "Más profundo es peor" | A partir de ~20 capas convolucionales simples, tanto el error de entrenamiento como el de test aumentan; se resuelve con conexiones residuales, no con más datos |
| Stem | "La primera capa" | La conv inicial que convierte la entrada de 3 canales en la anchura base de características; normalmente 7x7 con stride 2 para ImageNet, 3x3 con stride 1 para CIFAR |
| Head | "El clasificador" | Las capas después del último bloque del backbone: adaptive pool, flatten, capa(s) lineal(es) |
| Transfer learning | "Pesos preentrenados" | Cargar un backbone entrenado en ImageNet y hacer fine-tuning solo de la cabeza en tu tarea |

## Lecturas adicionales

- [Deep Residual Learning for Image Recognition (He et al., 2015)](https://arxiv.org/abs/1512.03385) — el paper de ResNet; vale la pena estudiar cada figura
- [Very Deep Convolutional Networks (Simonyan & Zisserman, 2014)](https://arxiv.org/abs/1409.1556) — el paper de VGG; sigue siendo la mejor referencia sobre el "por qué del 3x3"
- [ImageNet Classification with Deep CNNs (Krizhevsky et al., 2012)](https://papers.nips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html) — AlexNet; el paper que puso fin a la era de las características hechas a mano
- [Going Deeper with Convolutions (Szegedy et al., 2014)](https://arxiv.org/abs/1409.4842) — Inception v1; la idea de filtros en paralelo que todavía aparece en los vision transformers