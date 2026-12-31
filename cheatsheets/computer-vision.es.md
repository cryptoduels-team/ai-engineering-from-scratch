---
id: computer-vision
title: Computer Vision
code: CV
subtitle: Prepara, clasifica y divide imágenes en parches. Convolución, ajuste fino, detección y segmentación con PyTorch y NumPy.
hue: 5
sources: phases/04-computer-vision/01-image-fundamentals, phases/04-computer-vision/02-convolutions-from-scratch, phases/04-computer-vision/03-cnns-lenet-to-resnet, phases/04-computer-vision/04-image-classification, phases/04-computer-vision/05-transfer-learning, phases/04-computer-vision/06-object-detection-yolo, phases/04-computer-vision/07-semantic-segmentation-unet, phases/04-computer-vision/08-instance-segmentation-mask-rcnn, phases/04-computer-vision/14-vision-transformers
source_hash: 39d79137b3c784bf
---

## Pipeline de Mask R-CNN
type: architecture
from: phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

```arch
node | img | 1,1 | Imagen de entrada | lista de (3, H, W)
node | bb | 2,1 | ResNet backbone | strides 4, 8, 16, 32
node | fpn | 3,1 | FPN | de arriba abajo + lateral
node | rpn | 4,1 | RPN | unas 1000 propuestas
node | roi | 3,2 | RoIAlign | bilineal, sin redondeo
node | box | 2,2 | Cabeza de caja | clase + refinamiento
node | mask | 4,2 | Cabeza de máscara | 28x28 por clase
node | nms | 1,2 | NMS | cajas, etiquetas, máscaras
edge | img | bb |
edge | bb | fpn |
edge | fpn | rpn |
edge | fpn | roi | features
edge | rpn | roi | top K
edge | roi | box |
edge | roi | mask |
edge | box | nms |
```

## Preprocesamiento para un modelo preentrenado
type: flow
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md

1. **Decodifica**: el archivo se vuelve HWC `uint8` en `[0, 255]`.
2. **Color**: convierte a RGB. Una entrada BGR cuesta unos diez puntos.
3. **Float y diseño**: divide entre 255, y luego HWC a NCHW.
4. **Redimensiona**: el lado menor a 256, bilineal.
5. **Recorta**: recorte central a 224x224.
6. **Normaliza**: resta la media de ImageNet, divide por la desviación.
7. **Modelo**: ahora la entrada coincide con la entrada de entrenamiento.

## Fórmulas clave
type: concepts
from: phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md

- **Tamaño de salida**: $H_{\text{out}} = \left\lfloor \frac{H - K + 2P}{S} \right\rfloor + 1$
- **Padding same**: $P = (K - 1) / 2$ para $K$ impar y $S = 1$
- **Parámetros de conv**: $C_{\text{out}} \cdot C_{\text{in}} \cdot K \cdot K + C_{\text{out}}$
- **Campo receptivo**: $1 + L \cdot (K - 1)$ para $L$ convs apiladas, stride 1
- **Residual**: $y = F(x) + x$
- **IoU**: $\mathrm{IoU}(A, B) = \frac{\mathop{\mathrm{area}}(A \cap B)}{\mathop{\mathrm{area}}(A \cup B)}$
- **Dice**: $\frac{2 \sum (p \cdot y)}{\sum p + \sum y + \epsilon}$, y $\text{Dice} = 2 \cdot \text{IoU} / (1 + \text{IoU})$
- **Decodificación de YOLO**: $x = (\sigma(t_x) + \text{cell}_x) \cdot \text{stride}$, $w = \text{anchor}_w \cdot \exp(t_w)$

## Tareas en código
type: task-table
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md, phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

| Tarea | Código |
|---|---|
| HWC a CHW | `img_hwc.permute(2, 0, 1)` |
| Conv 3x3 same size | `nn.Conv2d(in_channels=3, out_channels=64, kernel_size=3, stride=1, padding=1)` |
| Pérdida con label smoothing | `nn.CrossEntropyLoss(label_smoothing=0.1)` |
| Reemplaza una cabeza de ResNet | `model.fc = nn.Linear(model.fc.in_features, num_classes)` |
| Backbone preentrenado, cualquier familia | `timm.create_model("resnet50", pretrained=True, num_classes=10)` |
| Deduplica cajas | `nms(boxes, scores, iou_threshold=0.45)` |
| U-Net con codificador preentrenado | `smp.Unet(encoder_name="resnet34", encoder_weights="imagenet", in_channels=3, classes=3)` |
| ViT preentrenado | `timm.create_model("vit_base_patch16_224", pretrained=True, num_classes=10)` |

## Pasada hacia adelante de ViT
type: annotated-code
lang: python
from: phases/04-computer-vision/14-vision-transformers/code/main.py, phases/04-computer-vision/14-vision-transformers/docs/en.md

```python
self.proj = nn.Conv2d(in_channels, dim, kernel_size=patch_size, stride=patch_size)
self.cls_token = nn.Parameter(torch.zeros(1, 1, dim))  # un token aprendido
self.pos_embed = nn.Parameter(torch.zeros(1, num_patches + 1, dim))  # aprendido
x = self.proj(x)                                 # (N, dim, 14, 14) a 224 px
x = x.flatten(2).transpose(1, 2)                 # (N, 196, dim) tokens
cls = self.cls_token.expand(x.size(0), -1, -1)
x = torch.cat([cls, x], dim=1)                   # (N, 197, dim)
x = x + self.pos_embed                           # suma posición
normed = self.ln1(x)                             # pre-LN
a, _ = self.attn(normed, normed, normed, need_weights=False)
x = x + a                                        # residual
x = x + self.mlp(self.ln2(x))                    # D a 4D a D, GELU
return self.head(self.ln(x[:, 0]))               # clasifica desde [CLS]
```

## Dimensiones
type: command-table
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md, phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

| Tensor | Forma |
|---|---|
| Imagen decodificada | `(H, W, 3)`, uint8 |
| Entrada del modelo | `(N, 3, 224, 224)`, float32 |
| Peso de conv | `(C_out, C_in, K, K)` |
| Salida de la cabeza de YOLO | `(N, H, W, num_anchors, 5 + C)` |
| Logits de segmentación | `(N, C, H, W)`, objetivo `(N, H, W)` |
| Máscaras de Mask R-CNN | `(N, 1, H, W)` en [0, 1] |
| Tokens de ViT a 224 px | `(197, 768)` con [CLS] |

## Valores por defecto y números
type: defaults
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Media de ImageNet | 0.485, 0.456, 0.406 | sobre píxeles en [0, 1] |
| Desviación de ImageNet | 0.229, 0.224, 0.225 | por canal |
| iou_threshold de NMS | 0.45 | El RPN usa 0.7 |
| conf_threshold | 0.25 | objectness por puntaje de clase |
| lambda_noobj | 0.5 | lambda_coord es 5.0, ratios de YOLOv1 |
| alpha de mixup | 0.2 | lam de Beta(alpha, alpha) |
| Tamaño de parche de ViT | 16 | 196 tokens a 224 px |
| Máscara de MAE | 75% | El codificador ve 25% |

## Redes base
type: command-table
from: phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

| Modelo | Tamaño e idea |
|---|---|
| LeNet-5 | 61,706 parámetros. Conv, agrupación, densa |
| AlexNet | 60M. ReLU, dropout, profundidad |
| VGG-16 | 138M. Solo convs 3x3 |
| ResNet-18 | 11.7M. Omisiones de identidad, 69.8% top-1 |
| ViT-B/16 | 86M. 12 bloques, 12 cabezas, dim 768 |
| Mask R-CNN R50 FPN | 46M. 91 clases de COCO |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Salida basura, sin error | uint8 crudo directo al modelo | divide entre 255, y luego normaliza |
| La primera conv ve el alto como canales | Entrada HWC | `permute(2, 0, 1)` a CHW |
| Gradiente equivocado, sin error | softmax antes de la entropía cruzada | pasa logits crudos |
| Pérdida inestable | sin `zero_grad()` en cada paso | llámalo antes de `backward()` |
| Ajuste fino peor que sonda lineal | Bug de LR o de BN | LR discriminativo, `freeze_bn_stats` |
| 99% de exactitud de píxel, máscaras inútiles | desbalance de clases | agrega Dice a la pérdida |
| Artefactos de tablero de ajedrez | conv transpuesta | upsample bilineal + conv 3x3 |
| La cabeza tiene una clase de menos | el fondo no se cuenta | `num_classes` = clases + 1 |

## Abreviaciones
type: glossary
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

- **IoU**: intersección sobre unión. Solapamiento de dos cajas o máscaras.
- **NMS**: supresión de no máximos. Conserva la caja superior, descarta los solapes.
- **mAP@0.5:0.95**: AP de COCO. Media sobre IoU 0.5 a 0.95, paso 0.05.
- **mIoU**: IoU medio sobre las clases. La métrica de segmentación.
- **FPN**: red piramidal de características. Características semánticas en cada stride.
- **RPN**: red de propuestas de región. Objeto o no objeto por ancla.
- **ViT**: Vision Transformer. Parches como tokens.
- **MAE**: autoencoder enmascarado. Enmascara 75% de los parches, reconstruye.

## Preguntas
type: qa
from: phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

- **¿Por qué 3x3 en todas partes?** Dos convs 3x3 ven 5x5 con $18C^2$ params, no $25C^2$.
- **¿Por qué residuales?** Un bloque puede aprender la identidad, así que la profundidad deja de doler.
- **¿Por qué RoIAlign sobre RoIPool?** Sin redondeo. Agrega 3 a 4 puntos de AP de máscara en COCO.
- **¿Por qué anclas?** La cabeza predice deltas pequeños desde una caja previa.
- **¿Por qué pre-LN en ViT?** Entrena apilamientos profundos sin warmup.

## Consejos
type: tips
from: phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/01-image-fundamentals/docs/en.md

- Calcula la media y la desviación en tu propio conjunto de entrenamiento.
- Usa escalado nearest para máscaras y mapas de etiquetas.
- Imprime la exactitud de sonda lineal y de ajuste fino en cada run de transferencia.
- Reconstruye el optimizador cuando cambia el conjunto de parámetros entrenables.
- Reporta el IoU por clase, no solo el mIoU.
- Reporta precisión, exhaustividad, AP@0.5 y mAP@0.5:0.95 juntos.