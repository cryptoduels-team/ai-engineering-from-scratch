# Segmentación de instancias — Mask R-CNN

> Añade una pequeña rama de máscaras a un detector Faster R-CNN y tienes segmentación de instancias. La parte difícil es RoIAlign, y es más difícil de lo que parece.

**Type:** Build + Learn
**Languages:** Python
**Prerequisites:** Fase 4 Lección 06 (YOLO), Fase 4 Lección 07 (U-Net)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Recorrer la arquitectura de Mask R-CNN de extremo a extremo: backbone, FPN, RPN, RoIAlign, cabeza de cajas, cabeza de máscaras
- Implementar RoIAlign desde cero y explicar por qué RoIPool ya no se usa
- Usar el modelo preentrenado `maskrcnn_resnet50_fpn_v2` de torchvision para máscaras de instancias con calidad de producción y leer correctamente su formato de salida
- Hacer fine-tuning de Mask R-CNN en un pequeño dataset propio reemplazando las cabezas de cajas y de máscaras y manteniendo el backbone congelado

## El problema

La segmentación semántica da una máscara por clase. La segmentación de instancias da una máscara por objeto, incluso cuando dos objetos comparten clase. Contar individuos, hacer seguimiento entre fotogramas y medir cosas (el bounding box de cada ladrillo en una pared, cada célula en una imagen de microscopio) exigen segmentación de instancias.

Mask R-CNN (He et al., 2017) lo resolvió reformulando la segmentación de instancias como detección-más-una-máscara. El diseño fue tan limpio que durante los cinco años siguientes casi todos los artículos de segmentación de instancias fueron variantes de Mask R-CNN, y la implementación de torchvision sigue siendo la opción por defecto en producción para datasets pequeños y medianos.

El problema de ingeniería difícil es el muestreo: ¿cómo recortas una región de características de tamaño fijo a partir de una caja de propuesta cuyas esquinas no coinciden con los límites de píxel? Hacerlo mal cuesta décimas de punto de mAP en todas partes. RoIAlign es la respuesta.

## El concepto

### La arquitectura

```mermaid
flowchart LR
    IMG["Input"] --> BB["ResNet<br/>backbone"]
    BB --> FPN["Feature<br/>Pyramid Network"]
    FPN --> RPN["Region<br/>Proposal<br/>Network"]
    FPN --> RA["RoIAlign"]
    RPN -->|"top-K proposals"| RA
    RA --> BH["Box head<br/>(class + refine)"]
    RA --> MH["Mask head<br/>(14x14 conv)"]
    BH --> NMS["NMS"]
    MH --> NMS
    NMS --> OUT["boxes +<br/>classes + masks"]

    style BB fill:#dbeafe,stroke:#2563eb
    style FPN fill:#fef3c7,stroke:#d97706
    style RPN fill:#fecaca,stroke:#dc2626
    style OUT fill:#dcfce7,stroke:#16a34a
```

Cinco piezas que comprender:

1. **Backbone** — ResNet-50 o ResNet-101 entrenado en ImageNet. Produce una jerarquía de mapas de características con strides 4, 8, 16, 32.
2. **FPN (Feature Pyramid Network)** — conexiones top-down + laterales que dan a cada nivel C canales de características semánticamente ricas. La detección consulta el nivel de la FPN que corresponde al tamaño del objeto.
3. **RPN (Region Proposal Network)** — una pequeña cabeza convolucional que, en cada posición de ancla, predice "¿hay un objeto aquí?" y "¿cómo ajusto la caja?". Genera ~1000 propuestas por imagen.
4. **RoIAlign** — muestrea un parche de características de tamaño fijo (p. ej. 7x7) desde cualquier caja en cualquier nivel de la FPN. Muestreo bilineal, sin cuantización.
5. **Cabezas** — una cabeza de cajas de dos capas que refina la caja y elige una clase, más una pequeña cabeza convolucional que genera una máscara binaria de `28x28` para cada propuesta.

### Por qué RoIAlign y no RoIPool

El Fast R-CNN original usaba RoIPool, que divide la caja de propuesta en una rejilla, toma la característica máxima de cada celda y redondea todas las coordenadas a enteros. Ese redondeo desalinea el mapa de características respecto a las coordenadas de píxel de la entrada hasta en un píxel completo del mapa de características — poco en una imagen de 224x224, catastrófico cuando el mapa tiene stride 32.

```
RoIPool:
  box (34.7, 51.3, 98.2, 142.9)
  round -> (34, 51, 98, 142)
  split grid -> round each cell boundary
  misalignment accumulates at every step

RoIAlign:
  box (34.7, 51.3, 98.2, 142.9)
  sample at exact float coordinates using bilinear interpolation
  no rounding anywhere
```

RoIAlign sube el AP de máscaras 3-4 puntos en COCO gratis. Todo detector que se preocupa por la localización lo usa hoy — YOLOv7 seg, RT-DETR y Mask2Former incluidos.

### La RPN en un párrafo

En cada posición de un mapa de características, coloca K cajas ancla de distintos tamaños y formas. Predice una puntuación de objectness para cada ancla y un offset de regresión para convertir la ancla en una caja que se ajuste mejor. Conserva las ~1000 mejores cajas por puntuación, aplica NMS con IoU 0.7 y pasa las supervivientes a las cabezas. La RPN se entrena con su propia mini-pérdida — la misma estructura que la pérdida YOLO de la Lección 6, solo que con dos clases (objeto / no objeto).

### La cabeza de máscaras

Para cada propuesta (tras RoIAlign) la cabeza de máscaras es una FCN diminuta: cuatro convs de 3x3, una deconv de 2x y una conv final de 1x1 que produce `num_classes` canales de salida a resolución `28x28`. Solo se conserva el canal correspondiente a la clase predicha; los demás se ignoran. Esto desacopla la predicción de máscaras de la clasificación.

Haz upsampling de la máscara de 28x28 al tamaño original en píxeles de la propuesta para producir la máscara binaria final.

### Pérdidas

Mask R-CNN suma cinco pérdidas:

```math
L = L_{\text{rpn\_cls}} + L_{\text{rpn\_box}} + L_{\text{box\_cls}} + L_{\text{box\_reg}} + L_{\text{mask}}
```

- `L_rpn_cls`, `L_rpn_box` — objectness + regresión de cajas para las propuestas de la RPN.
- `L_box_cls` — entropía cruzada sobre (C+1) clases (incluyendo el fondo) en el clasificador de la cabeza.
- `L_box_reg` — smooth L1 en el refinado de cajas de la cabeza.
- `L_mask` — entropía cruzada binaria por píxel sobre la salida de máscara de 28x28.

Cada pérdida tiene su propio peso por defecto; la implementación de torchvision los expone como argumentos del constructor.

### Formato de salida

`torchvision.models.detection.maskrcnn_resnet50_fpn_v2` devuelve una lista de dicts, uno por imagen:

```
{
    "boxes":  (N, 4) in (x1, y1, x2, y2) pixel coordinates,
    "labels": (N,) class IDs, 0 = background so indices are 1-based,
    "scores": (N,) confidence scores,
    "masks":  (N, 1, H, W) float masks in [0, 1] — threshold at 0.5 for binary,
}
```

La máscara ya está a la resolución completa de la imagen. La salida de 28x28 de la cabeza se ha hecho upsampling internamente.

```figure
cv3-roialign-sampling
```

## Constrúyelo

### Paso 1: RoIAlign desde cero

Este es el único componente de Mask R-CNN que resulta más sencillo entender como código que como texto.

```python
import torch
import torch.nn.functional as F

def roi_align_single(feature, box, output_size=7, spatial_scale=1 / 16.0):
    """
    feature: (C, H, W) single-image feature map
    box: (x1, y1, x2, y2) in original image pixel coordinates
    output_size: side of the output grid (7 for box head, 14 for mask head)
    spatial_scale: reciprocal of the feature map stride
    """
    C, H, W = feature.shape
    x1, y1, x2, y2 = [c * spatial_scale - 0.5 for c in box]
    bin_w = (x2 - x1) / output_size
    bin_h = (y2 - y1) / output_size

    grid_y = torch.linspace(y1 + bin_h / 2, y2 - bin_h / 2, output_size)
    grid_x = torch.linspace(x1 + bin_w / 2, x2 - bin_w / 2, output_size)
    yy, xx = torch.meshgrid(grid_y, grid_x, indexing="ij")

    gx = 2 * (xx + 0.5) / W - 1
    gy = 2 * (yy + 0.5) / H - 1
    grid = torch.stack([gx, gy], dim=-1).unsqueeze(0)
    sampled = F.grid_sample(feature.unsqueeze(0), grid, mode="bilinear",
                            align_corners=False)
    return sampled.squeeze(0)
```

Cada número está en una posición muestreada bilinealmente. Sin redondeo, sin cuantización, sin gradientes descartados.

### Paso 2: Comparar con el RoIAlign de torchvision

```python
from torchvision.ops import roi_align

feature = torch.randn(1, 16, 50, 50)
boxes = torch.tensor([[0, 10, 20, 100, 90]], dtype=torch.float32)  # (batch_idx, x1, y1, x2, y2)

ours = roi_align_single(feature[0], boxes[0, 1:].tolist(), output_size=7, spatial_scale=1/4)
theirs = roi_align(feature, boxes, output_size=(7, 7), spatial_scale=1/4, sampling_ratio=1, aligned=True)[0]

print(f"shape ours:   {tuple(ours.shape)}")
print(f"shape theirs: {tuple(theirs.shape)}")
print(f"max|diff|:    {(ours - theirs).abs().max().item():.3e}")
```

Con `sampling_ratio=1` y `aligned=True`, ambos coinciden dentro de `1e-5`.

### Paso 3: Cargar un Mask R-CNN preentrenado

```python
import torch
from torchvision.models.detection import maskrcnn_resnet50_fpn_v2, MaskRCNN_ResNet50_FPN_V2_Weights

model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT)
model.eval()
print(f"params: {sum(p.numel() for p in model.parameters()):,}")
print(f"classes (including background): {len(model.roi_heads.box_predictor.cls_score.out_features * [0])}")
```

46M de parámetros, 91 clases (COCO). La primera clase (id 0) es el fondo; todo lo que el modelo realmente detecta empieza en el id 1.

### Paso 4: Ejecutar inferencia

```python
with torch.no_grad():
    x = torch.randn(3, 400, 600)
    predictions = model([x])
p = predictions[0]
print(f"boxes:  {tuple(p['boxes'].shape)}")
print(f"labels: {tuple(p['labels'].shape)}")
print(f"scores: {tuple(p['scores'].shape)}")
print(f"masks:  {tuple(p['masks'].shape)}")
```

El tensor de máscaras tiene forma `(N, 1, H, W)`. Umbraliza en 0.5 para obtener una máscara binaria por objeto:

```python
binary_masks = (p['masks'] > 0.5).squeeze(1)  # (N, H, W) boolean
```

### Paso 5: Cambiar las cabezas para un número de clases propio

La receta habitual de fine-tuning: reutilizar el backbone, la FPN y la RPN; reemplazar las dos cabezas clasificadoras.

```python
from torchvision.models.detection.faster_rcnn import FastRCNNPredictor
from torchvision.models.detection.mask_rcnn import MaskRCNNPredictor

def build_custom_maskrcnn(num_classes):
    model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT)
    in_features = model.roi_heads.box_predictor.cls_score.in_features
    model.roi_heads.box_predictor = FastRCNNPredictor(in_features, num_classes)
    in_features_mask = model.roi_heads.mask_predictor.conv5_mask.in_channels
    hidden_layer = 256
    model.roi_heads.mask_predictor = MaskRCNNPredictor(in_features_mask, hidden_layer, num_classes)
    return model

custom = build_custom_maskrcnn(num_classes=5)
print(f"custom cls_score.out_features: {custom.roi_heads.box_predictor.cls_score.out_features}")
```

`num_classes` debe incluir la clase de fondo, así que un dataset con 4 clases de objetos usa `num_classes=5`.

### Paso 6: Congelar lo que no necesita entrenamiento

En datasets pequeños, congela el backbone y la FPN. Solo aprenden el objectness + regresión de la RPN y las dos cabezas.

```python
def freeze_backbone_and_fpn(model):
    # torchvision Mask R-CNN packs the FPN inside `model.backbone` (as
    # `model.backbone.fpn`), so iterating `model.backbone.parameters()` covers
    # both the ResNet feature layers and the FPN lateral/output convs.
    for p in model.backbone.parameters():
        p.requires_grad = False
    return model

custom = freeze_backbone_and_fpn(custom)
trainable = sum(p.numel() for p in custom.parameters() if p.requires_grad)
print(f"trainable after freeze: {trainable:,}")
```

En datasets de 500 imágenes, esta es la diferencia entre converger y sobreajustar.

## Úsalo

El bucle de entrenamiento completo para Mask R-CNN en torchvision son 40 líneas y no cambia de forma significativa entre tareas — cambia de dataset y listo.

```python
def train_step(model, images, targets, optimizer):
    model.train()
    loss_dict = model(images, targets)
    losses = sum(loss for loss in loss_dict.values())
    optimizer.zero_grad()
    losses.backward()
    optimizer.step()
    return {k: v.item() for k, v in loss_dict.items()}
```

La lista `targets` debe contener dicts por imagen con `boxes`, `labels` y `masks` (como tensores binarios `(num_instances, H, W)`). El modelo devuelve un dict con cinco pérdidas durante el entrenamiento y una lista de predicciones durante eval, según `model.training`.

El evaluador `pycocotools` produce mAP@IoU=0.5:0.95 tanto para cajas como para máscaras; necesitas ambos números para saber si el cuello de botella es la cabeza de cajas o la de máscaras.

## Envíalo

Esta lección produce:

- `outputs/prompt-instance-vs-semantic-router.md` — un prompt que hace tres preguntas y elige instancia vs semántica vs panóptica, además del modelo exacto con el que empezar.
- `outputs/skill-mask-rcnn-head-swapper.md` — una skill que genera las 10 líneas de código para cambiar las cabezas en cualquier modelo de detección de torchvision, dado el nuevo `num_classes`.

## Ejercicios

1. **(Fácil)** Verifica tu RoIAlign contra `torchvision.ops.roi_align` en 100 cajas aleatorias. Reporta la diferencia absoluta máxima. Ejecuta también RoIPool (comportamiento pre-2017) y muestra que diverge en ~1-2 píxeles del mapa de características en cajas cercanas al borde.
2. **(Medio)** Haz fine-tuning de `maskrcnn_resnet50_fpn_v2` en un dataset propio de 50 imágenes (dos clases cualesquiera: globos, peces, baches, logotipos). Congela el backbone, entrena 20 epochs y reporta el mask AP@0.5.
3. **(Difícil)** Reemplaza la cabeza de máscaras de Mask R-CNN por una que prediga a 56x56 en lugar de 28x28. Mide el mAP@IoU=0.75 antes y después. Explica por qué la ganancia (o su ausencia) coincide con el compromiso esperado entre precisión de bordes y memoria.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| Mask R-CNN | "Detección más máscaras" | Faster R-CNN + una pequeña cabeza FCN que predice una máscara de 28x28 por clase para cada propuesta |
| FPN | "Pirámide de características" | Conexiones top-down + laterales que dan a cada nivel de stride C canales de características semánticamente ricas |
| RPN | "Proponedor de regiones" | Una pequeña cabeza convolucional que produce ~1000 propuestas objeto/no-objeto por imagen |
| RoIAlign | "Recorte sin redondeo" | Muestrea bilinealmente una rejilla de características de tamaño fijo desde cualquier caja con coordenadas de punto flotante |
| RoIPool | "Recorte pre-2017" | Mismo propósito que RoIAlign pero redondea las coordenadas de la caja; obsoleto |
| Mask AP | "mAP de instancias" | Precisión media calculada con IoU de máscaras en lugar de IoU de cajas; la métrica de segmentación de instancias de COCO |
| Cabeza de máscara binaria | "Máscara por clase" | Predice una máscara binaria por clase para cada propuesta; solo se conserva el canal de la clase predicha |
| Clase de fondo | "Clase 0" | La clase "no objeto" genérica; los índices de las clases reales empiezan en 1 |

## Lecturas adicionales

- [Mask R-CNN (He et al., 2017)](https://arxiv.org/abs/1703.06870) — el artículo; la sección 3 sobre RoIAlign es la lectura clave
- [FPN: Feature Pyramid Networks (Lin et al., 2017)](https://arxiv.org/abs/1612.03144) — el artículo de la FPN; todo detector moderno la usa
- [Tutorial de Mask R-CNN de torchvision](https://pytorch.org/tutorials/intermediate/torchvision_tutorial.html) — la referencia para el bucle de fine-tuning
- [Model zoo de Detectron2](https://github.com/facebookresearch/detectron2/blob/main/MODEL_ZOO.md) — implementaciones de producción con pesos entrenados para casi todas las variantes de detección y segmentación