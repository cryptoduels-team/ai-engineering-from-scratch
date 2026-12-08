# Segmentación semántica — U-Net

> La segmentación es clasificación en cada píxel. U-Net lo consigue emparejando un encoder de downsampling con un decoder de upsampling y tendiendo skip connections entre ambos.

**Type:** Build
**Languages:** Python
**Prerequisites:** Fase 4 Lección 03 (CNNs), Fase 4 Lección 04 (Clasificación de imágenes)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Distinguir la segmentación semántica, por instancias y panóptica, y elegir la tarea adecuada para un problema dado
- Construir una U-Net desde cero en PyTorch con bloques de encoder, un bottleneck, un decoder con convoluciones transpuestas y skip connections
- Implementar la entropía cruzada por píxel, la pérdida Dice y la pérdida combinada, que es el estándar por defecto actual para segmentación médica e industrial
- Leer las métricas de IoU y Dice por clase y diagnosticar si una puntuación mala procede del recall de objetos pequeños, de la precisión de los bordes o del desequilibrio de clases

## El problema

La clasificación produce una etiqueta por imagen. La detección produce un puñado de cajas por imagen. La segmentación produce una etiqueta por píxel. Para una entrada de tamaño `H x W`, la salida es un tensor de forma `H x W` (semántica) o `H x W x N_instances` (instancias). Eso son millones de predicciones por imagen, no una.

La estructura de la segmentación es la razón por la que sustenta casi todos los productos de visión de predicción densa: imagen médica (máscaras de tumores), conducción autónoma (carretera, carril, obstáculo), satélite (huellas de edificios, límites de cultivos), análisis de documentos (zonas de maquetación), robótica (regiones agarrables). Ninguna de esas tareas se resuelve poniendo una caja alrededor del objeto; necesitan la silueta exacta.

El problema arquitectónico es sencillo de plantear y no sencillo de resolver: necesitas que la red vea a la vez el contexto global de una imagen (qué tipo de escena es) y el detalle local de píxel (exactamente qué píxel es carretera y cuál acera). Una CNN estándar comprime espacialmente para ganar contexto, y eso descarta el detalle. U-Net fue el diseño que logró ambas cosas.

## El concepto

### Semántica vs instancias vs panóptica

```mermaid
flowchart LR
    IN["Input image"] --> SEM["Semantic<br/>(pixel → class)"]
    IN --> INS["Instance<br/>(pixel → object id,<br/>only foreground classes)"]
    IN --> PAN["Panoptic<br/>(every pixel → class + id)"]

    style SEM fill:#dbeafe,stroke:#2563eb
    style INS fill:#fef3c7,stroke:#d97706
    style PAN fill:#dcfce7,stroke:#16a34a
```

- **Semántica** dice "este píxel es carretera, ese píxel es coche". Dos coches uno junto al otro colapsan en una única mancha.
- **Instancias** dice "este píxel es el coche #3, ese píxel es el coche #5". Ignora el fondo ("stuff" = cielo, carretera, hierba).
- **Panóptica** unifica ambas: cada píxel recibe una etiqueta de clase, cada instancia recibe un id único, y se segmentan tanto el stuff como las things.

Esta lección cubre la segmentación semántica. La siguiente lección (Mask R-CNN) cubre la segmentación por instancias.

### La forma de la U-Net

```mermaid
flowchart LR
    subgraph ENC["Encoder (contracting)"]
        E1["64<br/>H x W"] --> E2["128<br/>H/2 x W/2"]
        E2 --> E3["256<br/>H/4 x W/4"]
        E3 --> E4["512<br/>H/8 x W/8"]
    end
    subgraph BOT["Bottleneck"]
        B1["1024<br/>H/16 x W/16"]
    end
    subgraph DEC["Decoder (expanding)"]
        D4["512<br/>H/8 x W/8"] --> D3["256<br/>H/4 x W/4"]
        D3 --> D2["128<br/>H/2 x W/2"]
        D2 --> D1["64<br/>H x W"]
    end
    E4 --> B1 --> D4
    E1 -. skip .-> D1
    E2 -. skip .-> D2
    E3 -. skip .-> D3
    E4 -. skip .-> D4
    D1 --> OUT["1x1 conv<br/>classes"]

    style ENC fill:#dbeafe,stroke:#2563eb
    style BOT fill:#fef3c7,stroke:#d97706
    style DEC fill:#dcfce7,stroke:#16a34a
```

El encoder reduce a la mitad la resolución espacial cuatro veces y duplica los canales. El decoder hace lo inverso: duplica la resolución espacial cuatro veces y reduce a la mitad los canales. Las skip connections concatenan las características del encoder correspondientes con las del decoder en cada resolución. La conv final de 1x1 mapea `64 -> num_classes` a resolución completa.

Por qué hacen falta las skip connections: para cuando el decoder intenta emitir predicciones a nivel de píxel, solo ha visto mapas de características pequeños. Sin las skips no puede localizar los bordes con precisión, porque esa información se comprimió y se perdió en el encoder. Las skip connections le entregan los mapas de características de alta resolución que el encoder calculó durante el camino de bajada.

### Upsampling transpuesto vs bilineal

El decoder tiene que expandir las dimensiones espaciales. Dos opciones:

- **Convolución transpuesta** (`nn.ConvTranspose2d`) — upsampling aprendible. La opción histórica por defecto de U-Net. Puede producir artefactos de tablero de ajedrez si el stride y el tamaño del kernel no se dividen de forma exacta.
- **Upsampling bilineal + conv 3x3** — upsampling suave seguido de una conv. Menos artefactos, menos parámetros; hoy es el estándar moderno.

Ambas aparecen en la práctica. Para una primera U-Net, la bilineal es más segura.

### Entropía cruzada en una rejilla de píxeles

Para segmentación semántica con $C$ clases, la salida del modelo es `(N, C, H, W)`. El objetivo es `(N, H, W)` con identificadores de clase enteros. La entropía cruzada es idéntica al caso de clasificación, solo que aplicada en todas las posiciones espaciales:

```math
\text{Loss} = \mathop{\mathrm{mean}}\limits_{(n, h, w)} \left[ -\log\left( \mathop{\mathrm{softmax}}(\text{logits}[n, :, h, w])[\text{target}[n, h, w]] \right) \right]
```

`F.cross_entropy` en PyTorch gestiona esta forma de manera nativa. No hace falta hacer reshape.

### Pérdida Dice y por qué la necesitas

La entropía cruzada trata todos los píxeles por igual. Eso está mal cuando una clase domina el encuadre (imagen médica: 99% fondo, 1% tumor). La red puede lograr un 99% de acierto prediciendo fondo en todas partes y seguir siendo inútil.

La pérdida Dice lo resuelve optimizando directamente el solapamiento entre la máscara predicha y la real:

```math
\begin{aligned}
\mathop{\mathrm{Dice}}(p, y) &= \frac{2 \sum (p \cdot y)}{\sum p + \sum y + \epsilon} \\
\text{Dice}_{\text{loss}} &= 1 - \text{Dice}
\end{aligned}
```

donde `p` es el mapa de probabilidades sigmoide/softmax de una clase y `y` es la máscara binaria ground truth. La pérdida vale cero solo cuando el solapamiento es perfecto. Al estar basada en un cociente, el desequilibrio de clases le es irrelevante.

En la práctica, usa la **pérdida combinada**:

```math
L = L_{\text{cross\_entropy}} + \lambda \cdot L_{\text{dice}} \qquad (\lambda \approx 1)
```

La entropía cruzada aporta gradientes estables al principio del entrenamiento; Dice focaliza el tramo final del entrenamiento en ajustar de verdad la forma de la máscara. Esta combinación es el estándar por defecto en imagen médica y es difícil de superar en cualquier dataset con desequilibrio de clases.

### Métricas de evaluación

- **Precisión por píxel** — porcentaje de píxeles predichos correctamente. Barata. Falla con datos desequilibrados por la misma razón que el accuracy en clasificación.
- **IoU por clase** — intersección sobre unión de la máscara de cada clase; el promedio entre clases es el mIoU.
- **Dice (F1 sobre píxeles)** — similar a IoU; $\text{Dice} = 2 \cdot \text{IoU} / (1 + \text{IoU})$. La imagen médica prefiere Dice; la comunidad de conducción autónoma prefiere IoU; están monotónicamente relacionadas.
- **Boundary F1** — mide la cercanía de los bordes predichos a los bordes ground truth, penalizando incluso desplazamientos pequeños. Importante para tareas de alta precisión como la inspección de semiconductores.

Reporta la IoU por clase, no solo el mIoU. El IoU medio esconde una clase al 15% cuando las otras nueve están al 85%.

### El compromiso de la resolución de entrada

El encoder de la U-Net reduce la resolución a la mitad cuatro veces, así que las skip connections solo se alinean exactamente cuando la entrada es divisible por 16. Otros tamaños necesitan padding o el resize del bloque de subida (Paso 2). Las imágenes médicas suelen ser de 512x512 o 1024x1024. Los recortes de conducción autónoma son de 2048x1024. El coste de memoria de U-Net escala con `H * W * C_max`, y a 1024x1024 con 1024 canales en el bottleneck el pase hacia adelante ya consume gigabytes de VRAM.

Dos soluciones estándar:
1. Teselar la entrada — procesar teselas de 256x256 con solapamiento y unirlas.
2. Sustituir el bottleneck por convoluciones dilatadas que mantienen una resolución espacial mayor pero amplían el campo receptivo (la familia DeepLab).

Para un primer modelo, una entrada de 256x256 con una U-Net de base 64 canales entrena con comodidad en 8 GB de VRAM.

```figure
segmentation-flood
```

## Constrúyelo

### Paso 1: bloque del encoder

Dos convs de 3x3 con batch norm y ReLU. La primera conv cambia el número de canales; la segunda lo mantiene.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

class DoubleConv(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(in_c, out_c, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_c),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_c, out_c, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_c),
            nn.ReLU(inplace=True),
        )

    def forward(self, x):
        return self.net(x)
```

Este bloque se reutiliza en todo el modelo. `bias=False` porque el beta de BN se encarga del sesgo.

### Paso 2: bloques de bajada y subida

```python
class Down(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.net = nn.Sequential(
            nn.MaxPool2d(2),
            DoubleConv(in_c, out_c),
        )

    def forward(self, x):
        return self.net(x)


class Up(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.up = nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False)
        self.conv = DoubleConv(in_c, out_c)

    def forward(self, x, skip):
        x = self.up(x)
        if x.shape[-2:] != skip.shape[-2:]:
            x = F.interpolate(x, size=skip.shape[-2:], mode="bilinear", align_corners=False)
        x = torch.cat([skip, x], dim=1)
        return self.conv(x)
```

La comprobación de forma limitada a las dimensiones espaciales (`shape[-2:]`) maneja entradas cuyas dimensiones no son divisibles por 16; un `F.interpolate` seguro alinea el tensor antes del concat. Comparar la forma completa también se activaría ante diferencias en el número de canales, que deberían ser un error evidente, no un interpolate silencioso.

### Paso 3: la U-Net

```python
class UNet(nn.Module):
    def __init__(self, in_channels=3, num_classes=2, base=64):
        super().__init__()
        self.inc = DoubleConv(in_channels, base)
        self.d1 = Down(base, base * 2)
        self.d2 = Down(base * 2, base * 4)
        self.d3 = Down(base * 4, base * 8)
        self.d4 = Down(base * 8, base * 16)
        self.u1 = Up(base * 16 + base * 8, base * 8)
        self.u2 = Up(base * 8 + base * 4, base * 4)
        self.u3 = Up(base * 4 + base * 2, base * 2)
        self.u4 = Up(base * 2 + base, base)
        self.outc = nn.Conv2d(base, num_classes, kernel_size=1)

    def forward(self, x):
        x1 = self.inc(x)
        x2 = self.d1(x1)
        x3 = self.d2(x2)
        x4 = self.d3(x3)
        x5 = self.d4(x4)
        x = self.u1(x5, x4)
        x = self.u2(x, x3)
        x = self.u3(x, x2)
        x = self.u4(x, x1)
        return self.outc(x)

net = UNet(in_channels=3, num_classes=2, base=32)
x = torch.randn(1, 3, 256, 256)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Forma de salida `(1, 2, 256, 256)` — mismo tamaño espacial que la entrada, `num_classes` canales. Unos 7,7 M de parámetros con `base=32`.

### Paso 4: pérdidas

```python
def dice_loss(logits, targets, num_classes, eps=1e-6):
    probs = F.softmax(logits, dim=1)
    targets_one_hot = F.one_hot(targets, num_classes).permute(0, 3, 1, 2).float()
    dims = (0, 2, 3)
    intersection = (probs * targets_one_hot).sum(dim=dims)
    denom = probs.sum(dim=dims) + targets_one_hot.sum(dim=dims)
    dice = (2 * intersection + eps) / (denom + eps)
    return 1 - dice.mean()


def combined_loss(logits, targets, num_classes, lam=1.0):
    ce = F.cross_entropy(logits, targets)
    dc = dice_loss(logits, targets, num_classes)
    return ce + lam * dc, {"ce": ce.item(), "dice": dc.item()}
```

Dice se calcula por clase y luego se promedia (macro Dice). El `eps` evita la división por cero en clases ausentes del batch.

### Paso 5: métrica de IoU

```python
@torch.no_grad()
def iou_per_class(logits, targets, num_classes):
    preds = logits.argmax(dim=1)
    ious = torch.zeros(num_classes)
    for c in range(num_classes):
        pred_c = (preds == c)
        true_c = (targets == c)
        inter = (pred_c & true_c).sum().float()
        union = (pred_c | true_c).sum().float()
        ious[c] = (inter / union) if union > 0 else torch.tensor(float("nan"))
    return ious
```

Devuelve un vector de longitud C. `nan` marca las clases ausentes del batch — no las incluyas en el promedio al calcular el mIoU.

### Paso 6: dataset sintético para verificación de extremo a extremo

Genera formas sobre fondos de colores para que la red tenga que aprender la forma, y no el color del píxel.

```python
import numpy as np
from torch.utils.data import Dataset, DataLoader

def synthetic_segmentation(num_samples=200, size=64, seed=0):
    rng = np.random.default_rng(seed)
    images = np.zeros((num_samples, size, size, 3), dtype=np.float32)
    masks = np.zeros((num_samples, size, size), dtype=np.int64)
    for i in range(num_samples):
        bg = rng.uniform(0, 1, (3,))
        images[i] = bg
        masks[i] = 0
        num_shapes = rng.integers(1, 4)
        for _ in range(num_shapes):
            cls = int(rng.integers(1, 3))
            color = rng.uniform(0, 1, (3,))
            cx, cy = rng.integers(10, size - 10, size=2)
            r = int(rng.integers(4, 12))
            yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
            if cls == 1:
                mask = (xx - cx) ** 2 + (yy - cy) ** 2 < r ** 2
            else:
                mask = (np.abs(xx - cx) < r) & (np.abs(yy - cy) < r)
            images[i][mask] = color
            masks[i][mask] = cls
        images[i] += rng.normal(0, 0.02, images[i].shape)
        images[i] = np.clip(images[i], 0, 1)
    return images, masks


class SegDataset(Dataset):
    def __init__(self, images, masks):
        self.images = images
        self.masks = masks

    def __len__(self):
        return len(self.images)

    def __getitem__(self, i):
        img = torch.from_numpy(self.images[i]).permute(2, 0, 1).float()
        mask = torch.from_numpy(self.masks[i]).long()
        return img, mask
```

Tres clases: fondo (0), círculos (1), cuadrados (2). La red debe aprender a distinguir la forma.

### Paso 7: bucle de entrenamiento

```python
def train_one_epoch(model, loader, optimizer, device, num_classes):
    model.train()
    loss_sum, total = 0.0, 0
    iou_sum = torch.zeros(num_classes)
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        logits = model(x)
        loss, _ = combined_loss(logits, y, num_classes)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        iou_sum += iou_per_class(logits, y, num_classes).nan_to_num(0)
    return loss_sum / total, iou_sum / len(loader)
```

Ejecuta esto durante 10-30 épocas en el dataset sintético y observa cómo el mIoU supera 0.9 en las clases de formas. Ten en cuenta que `nan_to_num(0)` trata las clases ausentes de un batch como cero; para una IoU por clase precisa, aplica una máscara según la presencia y usa `torch.nanmean` entre batches en el momento de la evaluación en lugar de promediar aquí.

## Úsalo

Para producción, `segmentation_models_pytorch` ("smp") envuelve todas las arquitecturas de segmentación estándar con cualquier backbone de torchvision o timm. Son tres líneas:

```python
import segmentation_models_pytorch as smp

model = smp.Unet(
    encoder_name="resnet34",
    encoder_weights="imagenet",
    in_channels=3,
    classes=3,
)
```

También conviene conocer para el trabajo real:
- **DeepLabV3+** sustituye el downsampling basado en max-pool por convs dilatadas, de modo que el bottleneck conserva la resolución; bordes más rápidos en datos de satélite y de conducción autónoma.
- **SegFormer** cambia el encoder de convs por un transformer jerárquico; el SOTA actual en muchos benchmarks.
- **Mask2Former** / **OneFormer** unifican la segmentación semántica, por instancias y panóptica en una única arquitectura.

Las tres son reemplazos directos en `smp` o `transformers` con el mismo data loader.

## Entrégalo

Esta lección produce:

- `outputs/prompt-segmentation-task-picker.md` — un prompt que elige entre segmentación semántica, por instancias y panóptica, y nombra la arquitectura para una tarea dada.
- `outputs/skill-segmentation-mask-inspector.md` — una skill que reporta la distribución de clases, estadísticas de las máscaras predichas y las clases que se subpredicen o que salen borrosas en los bordes.

## Ejercicios

1. **(Fácil)** Implementa `bce_dice_loss` para una tarea de segmentación binaria (primer plano vs fondo). Verifica, en un dataset sintético de dos clases, que la pérdida combinada converge más rápido que BCE sola cuando el primer plano es el 5% de los píxeles.
2. **(Intermedio)** Sustituye el bloque de subida `nn.Upsample + conv` por un bloque de subida `nn.ConvTranspose2d`. Entrena ambos en el dataset sintético y compara el mIoU. Observa dónde aparecen los artefactos de tablero de ajedrez en la versión con conv transpuesta.
3. **(Difícil)** Toma un dataset real de segmentación (Oxford-IIIT Pets, el split mini de Cityscapes o un subconjunto médico) y entrena la U-Net hasta quedar a 2 puntos de IoU o menos de la referencia `smp.Unet`. Reporta la IoU por clase e identifica qué clases se benefician más de añadir Dice a la pérdida.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------------|---------------------------|
| Segmentación semántica | "Etiqueta cada píxel" | Clasificación por píxel en C clases; las instancias de la misma clase se fusionan |
| Segmentación de instancias | "Etiqueta cada objeto" | Separa instancias distintas de la misma clase; solo el primer plano |
| Segmentación panóptica | "Semántica + instancias" | Cada píxel recibe una clase; cada instancia de thing recibe además un id único |
| Skip connection | "Puente de la U-Net" | Concatenación de características del encoder en las características del decoder de resolución correspondiente; preserva el detalle de alta frecuencia |
| Convolución transpuesta | "Deconvolución" | Upsampling aprendible; puede producir artefactos de tablero de ajedrez |
| Pérdida Dice | "Pérdida de solapamiento" | 1 - 2|A ∩ B| / (|A| + |B|); optimiza directamente el solapamiento de la máscara y es robusta al desequilibrio de clases |
| mIoU | "Intersección sobre unión media" | IoU promediada entre clases; la métrica estándar de la comunidad para segmentación |
| Boundary F1 | "Precisión de bordes" | Puntuación F1 calculada solo sobre píxeles de borde; importa en tareas donde la precisión es crítica |

## Lecturas adicionales

- [U-Net: Convolutional Networks for Biomedical Image Segmentation (Ronneberger et al., 2015)](https://arxiv.org/abs/1505.04597) — el artículo original; la figura que todos copian está en la página 2
- [Fully Convolutional Networks (Long et al., 2015)](https://arxiv.org/abs/1411.4038) — el artículo que convirtió por primera vez la segmentación en un problema de convs de extremo a extremo
- [segmentation_models_pytorch](https://github.com/qubvel/segmentation_models.pytorch) — la referencia para segmentación en producción; todas las arquitecturas estándar más todas las pérdidas estándar
- [iafoss, submission de Unet34 con TTA (notebook de Kaggle)](https://www.kaggle.com/code/iafoss/unet34-submission-tta-0-699-new-public-lb) — test-time augmentation para una U-Net en una competición real de segmentación