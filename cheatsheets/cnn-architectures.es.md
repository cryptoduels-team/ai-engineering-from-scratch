---
id: cnn-architectures
title: CNN Architectures and Transfer Learning
code: CA
subtitle: Calcula las dimensiones de convoluciones y ajusta una red preentrenada. De LeNet a ResNet con PyTorch y NumPy.
hue: 15
sources: phases/04-computer-vision/02-convolutions-from-scratch, phases/04-computer-vision/03-cnns-lenet-to-resnet, phases/04-computer-vision/04-image-classification, phases/04-computer-vision/05-transfer-learning
source_hash: d153dcbc9565a455
---

## Fórmulas
type: concepts
from: phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md

- **Tamaño de salida**: $H_{out} = \lfloor (H - K + 2P) / S \rfloor + 1$
- **Padding same**: $P = (K - 1) / 2$ para $K$ impar y $S = 1$.
- **Parámetros de conv**: `C_out * C_in * K * K + C_out`. El último término son los sesgos.
- **Campo receptivo**: $1 + L (K - 1)$ para $L$ convs apiladas a stride 1.
- **Dos 3x3 o un 5x5**: misma vista 5x5. $18C^2$ contra $25C^2$ parámetros.
- **Bloque residual**: $y = F(x) + x$. El bloque aprende la identidad con $F(x) = 0$.
- **Entropía cruzada**: $-z_y + \log \sum_j \exp(z_j)$ sobre logits crudos.
- **Decaimiento de LR por capa**: $\mathrm{lr}_k = \mathrm{base} \cdot \mathrm{decay}^{L - k}$

## Cuatro familias
type: concepts
from: phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md

- **LeNet-5 (1998)**: conv, agrupación promedio, densa, tanh. 60,000 parámetros.
- **AlexNet (2012)**: ReLU, dropout, 5 capas conv y 3 densas. 60M parámetros.
- **VGG (2014)**: solo convs 3x3, 16 o 19 capas. 138M parámetros.
- **Inception (2014)**: 1x1, 3x3, 5x5 y agrupación en paralelo, y luego concatenar.
- **ResNet (2015)**: conexiones de omisión de identidad. 100+ capas entrenan.
- **BasicBlock**: dos convs 3x3 con una omisión. ResNet-18 y ResNet-34.
- **Cuello de botella**: 1x1 abajo, 3x3, 1x1 arriba. ResNet-50, -101, -152.
- **ResNet-18 o VGG-16**: 11.7M o 138M parámetros. Top-1 69.8% o 71.6%.

## TinyResNet para input 32x32
type: architecture
from: phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/03-cnns-lenet-to-resnet/code/main.py

```arch
node | in | 1,1 | Entrada | (1, 3, 32, 32)
node | stem | 2,1 | tallo | conv 3x3, 32 canales, BN, ReLU
node | l1 | 3,1 | capa1 | 2 BasicBlocks, 32 canales
node | l2 | 4,1 | capa2 | stride 2, 64 canales
node | l3 | 4,2 | capa3 | stride 2, 128 canales
node | l4 | 3,2 | capa4 | stride 2, 256 canales
node | head | 2,2 | cabeza | AdaptiveAvgPool2d, Linear
node | out | 1,2 | Logits | 10 clases
edge | in | stem |
edge | stem | l1 |
edge | l1 | l2 |
edge | l2 | l3 |
edge | l3 | l4 |
edge | l4 | head |
edge | head | out |
```

## BasicBlock de ResNet
type: annotated-code
lang: python
from: phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/03-cnns-lenet-to-resnet/code/main.py

```python
self.conv1 = nn.Conv2d(in_c, out_c, kernel_size=3, stride=stride, padding=1, bias=False)  # el beta de BN guarda el sesgo
self.conv2 = nn.Conv2d(out_c, out_c, kernel_size=3, stride=1, padding=1, bias=False)
if stride != 1 or in_c != out_c:
    self.shortcut = nn.Sequential(
        nn.Conv2d(in_c, out_c, kernel_size=1, stride=stride, bias=False),
        nn.BatchNorm2d(out_c))               # la conv 1x1 iguala la forma
else:
    self.shortcut = nn.Identity()            # omisión sin efecto
out = F.relu(self.bn1(self.conv1(x)))
out = self.bn2(self.conv2(out))              # sin ReLU antes de la suma
out = out + self.shortcut(x)                 # F(x) + x
return F.relu(out)
```

## Tareas en código
type: task-table
from: phases/04-computer-vision/02-convolutions-from-scratch/code/main.py, phases/04-computer-vision/04-image-classification/code/main.py, phases/04-computer-vision/05-transfer-learning/code/main.py

| Tarea | Código |
|---|---|
| Tamaño de salida de una conv | `output_size(h_in, k, p, s)` |
| Campo receptivo de un apilamiento | `receptive_field(layers)` |
| Conv como un solo matmul | `conv2d_im2col(x, w, b, padding=1)` |
| Aplicar un kernel a mano | `apply_kernel(x[0], KERNELS["sobel_x"])` |
| Mezclar un lote | `mixup_batch(x, y, num_classes, alpha=0.2)` |
| Pérdida sobre etiquetas suaves | `soft_cross_entropy(logits, soft_targets)` |
| Backbone congelado, cabeza nueva | `make_feature_extractor(num_classes=10)` |
| Conservar las running stats del BN | `freeze_bn_stats(model)` |

## Una época de entrenamiento
type: flow
from: phases/04-computer-vision/04-image-classification/docs/en.md

1. **Aumenta**: `random_hflip()` y `random_crop(pad=4)` con relleno reflect. Solo el conjunto de entrenamiento.
2. **Normaliza**: `standardize(mean, std)` con la media y la desviación de tu conjunto de entrenamiento.
3. **DataLoader**: `shuffle=True` para entrenamiento. `shuffle=False` para validación.
4. **Modelo**: `model.train()` primero. El modelo da logits crudos (N, C).
5. **Pérdida**: `soft_cross_entropy` con mixup, si no `cross_entropy` con `label_smoothing=0.1`.
6. **Paso**: `optimizer.zero_grad()`, `loss.backward()`, `optimizer.step()`.
7. **Métricas**: suma `loss.item()`, así ningún grafo queda vivo.
8. **Fin de la época**: `scheduler.step()`. Luego `model.eval()` y evalúa bajo `torch.no_grad`.

## Ajuste fino con tasas por capa
type: annotated-code
lang: python
from: phases/04-computer-vision/05-transfer-learning/docs/en.md, phases/04-computer-vision/05-transfer-learning/code/main.py

```python
model = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
model.fc = nn.Linear(model.fc.in_features, 10)   # cabeza nueva
groups = discriminative_param_groups(model, base_lr=1e-3, decay=0.3)
optimizer = SGD(groups, momentum=0.9, weight_decay=1e-4, nesterov=True)
scheduler = CosineAnnealingLR(optimizer, T_max=epochs)
for epoch in range(epochs):
    model.train()
    if freeze_bn:
        freeze_bn_stats(model)                    # después de model.train()
start, unfreeze = progressive_unfreeze_schedule(model)
start()                                           # solo se entrena fc
unfreeze(epoch)                                   # primero layer4 y luego layer3
```

## Elige una receta de transferencia
type: concepts
from: phases/04-computer-vision/05-transfer-learning/docs/en.md

- **< 1k imágenes, cercano a ImageNet**: congela el backbone. Entrena solo la cabeza.
- **1k-10k, cercano**: congela las primeras 2-3 etapas. Ajusta finamente el resto.
- **10k-100k, cualquier dominio**: ajuste fino de extremo a extremo con LR discriminativo.
- **100k+, dominio lejano**: ajusta todo. Considera entrenar desde cero.
- **BN, >= 5k ejemplos**: mantén el BN en modo entrenamiento. Actualiza sus running statistics.
- **BN, conjunto pequeño**: congela el BN en modo eval. Conserva las estadísticas de ImageNet.
- **Lote diminuto por GPU**: reemplaza BN con GroupNorm.
- **Cabeza a reemplazar**: `backbone.fc` (ResNet), `backbone.classifier[1]` (EfficientNet, MobileNet).

## Valores por defecto de entrenamiento
type: defaults
span: 1
from: phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `lr` de SGD | 0.1 | TinyResNet desde cero, cosine sobre 10 épocas |
| `momentum` | 0.9 | Con `nesterov=True` |
| `weight_decay` | 5e-4 | El ajuste fino usa 1e-4 |
| `label_smoothing` | 0.1 | Objetivo 1-eps para la clase verdadera |
| `alpha` de mixup | 0.2 | lambda de Beta(a, a) |
| `base_lr` | 1e-3 | El grupo de la capa fc. Las etapas anteriores reciben menos |
| `decay` | 0.3 | conv1 recibe ~0.00243 veces `base_lr` |
| `batch_size` | 128 | El cargador de validación usa 256 |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Gradiente equivocado, curva plana | Softmax antes de la pérdida | Pasa logits crudos a `CrossEntropyLoss` |
| Parece un LR inestable | Los gradientes se acumulan | Llama `optimizer.zero_grad()` en cada paso |
| ~1% de exactitud perdida | Media y desviación de ImageNet en CIFAR-10 | Calcula las estadísticas en tu conjunto de entrenamiento |
| Un "6" se vuelve un "9" | El aumento cambia la etiqueta | Usa rangos de rotación menores |
| Ajuste fino por debajo de solo-pretrained | Bug de LR o de BN | Usa LR discriminativo, revisa el modo BN |
| 5-15% de exactitud perdida en silencio | Estadísticas de BN de otra distribución | Congela las estadísticas del BN o usa GroupNorm |
| Todas las imágenes reciben una clase | El LR destruye las características preentrenadas | Baja el LR del backbone |
| Una red plana profunda entrena peor | Degradación pasadas ~20 capas | Agrega conexiones residuales |

## Preguntas
type: qa
from: phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md

- **¿Por qué kernels 3x3?** Es el kernel impar más pequeño con centro.
- **¿Cómo hacer downsample sin pool?** Usa una conv con `stride=2`. Divide H y W a la mitad.
- **¿Por qué mixup sube la pérdida de entrenamiento?** Los objetivos son suaves. La exactitud de prueba sube.
- **¿Cuáles dos números para un run de transferencia?** Solo-pretrained es el piso. Fine-tuned es el techo.
- **¿Por qué un LR menor para las capas tempranas?** Guardan características genéricas de bordes y texturas.
- **¿Cuándo reconstruir el optimizador?** Cada vez que cambia el conjunto de parámetros entrenables.

## Formas de la capa conv
type: annotated-code
lang: python
from: phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md

```python
conv = nn.Conv2d(in_channels=3, out_channels=64, kernel_size=3, stride=1, padding=1)
tuple(conv.weight.shape)                    # (C_out, C_in, K, K)
sum(p.numel() for p in conv.parameters())   # 64 * 3 * 3 * 3 + 64 = 1,792
y = conv(torch.randn(8, 3, 224, 224))       # padding=0 da 222x222
```