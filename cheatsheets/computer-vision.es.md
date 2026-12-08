---
id: computer-vision
title: Computer Vision
code: CV
subtitle: Preprocess, convolve, classify, fine-tune, detect, segment and patchify images. PyTorch and NumPy from the lessons.
hue: 5
sources: phases/04-computer-vision/01-image-fundamentals, phases/04-computer-vision/02-convolutions-from-scratch, phases/04-computer-vision/03-cnns-lenet-to-resnet, phases/04-computer-vision/04-image-classification, phases/04-computer-vision/05-transfer-learning, phases/04-computer-vision/06-object-detection-yolo, phases/04-computer-vision/07-semantic-segmentation-unet, phases/04-computer-vision/08-instance-segmentation-mask-rcnn, phases/04-computer-vision/14-vision-transformers
source_hash: 39d79137b3c784bf
---

## Pipeline de Mask R-CNN
type: architecture
from: phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

```arch
node | img | 1,1 | Input image | list of (3, H, W)
node | bb | 2,1 | ResNet backbone | strides 4, 8, 16, 32
node | fpn | 3,1 | FPN | top down + lateral
node | rpn | 4,1 | RPN | about 1000 proposals
node | roi | 3,2 | RoIAlign | bilinear, no rounding
node | box | 2,2 | Box head | class + refine
node | mask | 4,2 | Mask head | 28x28 per class
node | nms | 1,2 | NMS | boxes, labels, masks
edge | img | bb |
edge | bb | fpn |
edge | fpn | rpn |
edge | fpn | roi | features
edge | rpn | roi | top K
edge | roi | box |
edge | roi | mask |
edge | box | nms |
```

## Preprocessing para un modelo pretrained
type: flow
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md

1. **Decode**: el archivo se vuelve HWC `uint8` en `[0, 255]`.
2. **Colour**: convierte a RGB. Un input BGR cuesta unos diez puntos.
3. **Float y layout**: divide entre 255, y luego HWC a NCHW.
4. **Resize**: el lado menor a 256, bilineal.
5. **Crop**: center crop a 224x224.
6. **Standardize**: resta la media de ImageNet, divide por el std.
7. **Model**: ahora el input coincide con el input de entrenamiento.

## Fórmulas clave
type: concepts
from: phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md

- **Tamaño de output**: $H_{\text{out}} = \left\lfloor \frac{H - K + 2P}{S} \right\rfloor + 1$
- **Padding same**: $P = (K - 1) / 2$ para $K$ impar y $S = 1$
- **Params de conv**: $C_{\text{out}} \cdot C_{\text{in}} \cdot K \cdot K + C_{\text{out}}$
- **Receptive field**: $1 + L \cdot (K - 1)$ para $L$ convs apiladas, stride 1
- **Residual**: $y = F(x) + x$
- **IoU**: $\mathrm{IoU}(A, B) = \frac{\mathop{\mathrm{area}}(A \cap B)}{\mathop{\mathrm{area}}(A \cup B)}$
- **Dice**: $\frac{2 \sum (p \cdot y)}{\sum p + \sum y + \epsilon}$, y $\text{Dice} = 2 \cdot \text{IoU} / (1 + \text{IoU})$
- **Decode de YOLO**: $x = (\sigma(t_x) + \text{cell}_x) \cdot \text{stride}$, $w = \text{anchor}_w \cdot \exp(t_w)$

## Tareas en código
type: task-table
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md, phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

| Tarea | Código |
|---|---|
| HWC a CHW | `img_hwc.permute(2, 0, 1)` |
| Conv 3x3 same size | `nn.Conv2d(in_channels=3, out_channels=64, kernel_size=3, stride=1, padding=1)` |
| Loss con label smoothing | `nn.CrossEntropyLoss(label_smoothing=0.1)` |
| Reemplaza un head de ResNet | `model.fc = nn.Linear(model.fc.in_features, num_classes)` |
| Backbone pretrained, cualquier familia | `timm.create_model("resnet50", pretrained=True, num_classes=10)` |
| Deduplica boxes | `nms(boxes, scores, iou_threshold=0.45)` |
| U-Net con encoder pretrained | `smp.Unet(encoder_name="resnet34", encoder_weights="imagenet", in_channels=3, classes=3)` |
| ViT pretrained | `timm.create_model("vit_base_patch16_224", pretrained=True, num_classes=10)` |

## Forward de ViT
type: annotated-code
lang: python
from: phases/04-computer-vision/14-vision-transformers/code/main.py, phases/04-computer-vision/14-vision-transformers/docs/en.md

```python
self.proj = nn.Conv2d(in_channels, dim, kernel_size=patch_size, stride=patch_size)
self.cls_token = nn.Parameter(torch.zeros(1, 1, dim))  # one learned token
self.pos_embed = nn.Parameter(torch.zeros(1, num_patches + 1, dim))  # learned
x = self.proj(x)                                 # (N, dim, 14, 14) at 224 px
x = x.flatten(2).transpose(1, 2)                 # (N, 196, dim) tokens
cls = self.cls_token.expand(x.size(0), -1, -1)
x = torch.cat([cls, x], dim=1)                   # (N, 197, dim)
x = x + self.pos_embed                           # add position
normed = self.ln1(x)                             # pre-LN
a, _ = self.attn(normed, normed, normed, need_weights=False)
x = x + a                                        # residual
x = x + self.mlp(self.ln2(x))                    # D to 4D to D, GELU
return self.head(self.ln(x[:, 0]))               # classify from [CLS]
```

## Shapes
type: command-table
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md, phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

| Tensor | Shape |
|---|---|
| Imagen decodificada | `(H, W, 3)`, uint8 |
| Input del modelo | `(N, 3, 224, 224)`, float32 |
| Peso de conv | `(C_out, C_in, K, K)` |
| Output del head de YOLO | `(N, H, W, num_anchors, 5 + C)` |
| Logits de segmentación | `(N, C, H, W)`, target `(N, H, W)` |
| Máscaras de Mask R-CNN | `(N, 1, H, W)` en [0, 1] |
| Tokens de ViT a 224 px | `(197, 768)` con [CLS] |

## Valores por defecto y números
type: defaults
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Media de ImageNet | 0.485, 0.456, 0.406 | sobre píxeles en [0, 1] |
| Std de ImageNet | 0.229, 0.224, 0.225 | por canal |
| iou_threshold de NMS | 0.45 | El RPN usa 0.7 |
| conf_threshold | 0.25 | objectness por score de clase |
| lambda_noobj | 0.5 | lambda_coord es 5.0, ratios de YOLOv1 |
| alpha de mixup | 0.2 | lam de Beta(alpha, alpha) |
| Tamaño de patch de ViT | 16 | 196 tokens a 224 px |
| Máscara de MAE | 75% | El encoder ve 25% |

## Backbones
type: command-table
from: phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

| Modelo | Tamaño e idea |
|---|---|
| LeNet-5 | 61,706 params. Conv, pool, dense |
| AlexNet | 60M. ReLU, dropout, profundidad |
| VGG-16 | 138M. Solo convs 3x3 |
| ResNet-18 | 11.7M. Skips de identidad, 69.8% top-1 |
| ViT-B/16 | 86M. 12 blocks, 12 heads, dim 768 |
| Mask R-CNN R50 FPN | 46M. 91 clases de COCO |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/01-image-fundamentals/docs/en.md, phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Output basura, sin error | uint8 crudo directo al modelo | divide entre 255, y luego standardize |
| La primera conv ve el alto como canales | Input HWC | `permute(2, 0, 1)` a CHW |
| Gradiente equivocado, sin error | softmax antes de cross-entropy | pasa logits crudos |
| Loss inestable | sin `zero_grad()` en cada paso | llámalo antes de `backward()` |
| Fine-tune peor que linear probe | Bug de LR o de BN | LR discriminativo, `freeze_bn_stats` |
| 99% de accuracy de píxel, máscaras inútiles | desbalance de clases | agrega Dice al loss |
| Artefactos de tablero de ajedrez | conv transpuesta | upsample bilineal + conv 3x3 |
| El head tiene una clase de menos | el background no se cuenta | `num_classes` = clases + 1 |

## Abreviaciones
type: glossary
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

- **IoU**: Intersection over Union. Solapamiento de dos boxes o máscaras.
- **NMS**: Non-maximum suppression. Conserva el box top, descarta los solapes.
- **mAP@0.5:0.95**: AP de COCO. Media sobre IoU 0.5 a 0.95, paso 0.05.
- **mIoU**: IoU medio sobre las clases. La métrica de segmentación.
- **FPN**: Feature Pyramid Network. Features semánticas en cada stride.
- **RPN**: Region Proposal Network. Objeto o no objeto por anchor.
- **ViT**: Vision Transformer. Patches como tokens.
- **MAE**: Masked Autoencoder. Enmascara 75% de los patches, reconstruye.

## Preguntas
type: qa
from: phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md, phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

- **¿Por qué 3x3 en todas partes?** Dos convs 3x3 ven 5x5 con $18C^2$ params, no $25C^2$.
- **¿Por qué residuales?** Un block puede aprender identidad, así que la profundidad deja de doler.
- **¿Por qué RoIAlign sobre RoIPool?** Sin redondeo. Agrega 3 a 4 puntos de mask AP en COCO.
- **¿Por qué anchors?** El head predice deltas pequeños desde un box prior.
- **¿Por qué pre-LN en ViT?** Entrena stacks profundos sin warmup.

## Consejos
type: tips
from: phases/04-computer-vision/04-image-classification/docs/en.md, phases/04-computer-vision/05-transfer-learning/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/01-image-fundamentals/docs/en.md

- Calcula la media y el std en tu propio training set.
- Usa resize nearest para máscaras y label maps.
- Imprime la accuracy de linear probe y de fine-tune en cada run de transferencia.
- Reconstruye el optimizer cuando cambia el set de parámetros entrenables.
- Reporta el IoU por clase, no solo el mIoU.
- Reporta precision, recall, AP@0.5 y mAP@0.5:0.95 juntos.