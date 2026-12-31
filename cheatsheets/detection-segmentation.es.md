---
id: detection-segmentation
title: Detection and Segmentation Compared
code: DC
subtitle: Compara cajas, puntos clave y máscaras de píxeles, de instancias y guiadas por texto. Pérdidas y métricas.
hue: 355
sources: phases/04-computer-vision/06-object-detection-yolo, phases/04-computer-vision/07-semantic-segmentation-unet, phases/04-computer-vision/08-instance-segmentation-mask-rcnn, phases/04-computer-vision/21-keypoint-pose, phases/04-computer-vision/24-sam3-open-vocab-segmentation
source_hash: e1f1a8ff6ce84643
---

## Lado a lado
type: comparison
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/docs/en.md, phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md

| Tarea | Salida | Métrica |
|---|---|---|
| Detección (YOLO) | `(N, H, W, num_anchors, 5 + C)` | mAP@0.5:0.95, AP@0.5 |
| Semántica (U-Net) | `(N, C, H, W)` | IoU por clase, mIoU, Dice |
| Instancia (Mask R-CNN) | `(N, 1, H, W)` | AP de máscaras y mAP de cajas |
| Pose (mapas de calor) | `(N, K, H, W)` | OKS, PCK |
| Vocabulario abierto (SAM 3) | cajas, etiquetas, puntuaciones, máscaras e ID | IoU de máscaras |

## Qué enfoque elegir
type: concepts
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/docs/en.md, phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md

- **YOLO**: predice cajas y clases en una sola pasada, en tiempo real.
- **U-Net semántica**: una clase por píxel. Dos coches contiguos forman una sola región.
- **Mask R-CNN**: una máscara por objeto, incluso si comparten clase.
- **Segmentación panóptica**: asigna una clase a cada píxel y un ID a cada instancia.
- **Pose descendente**: mayor exactitud. El costo aumenta con el número de personas.
- **Pose ascendente**: útil en multitudes. El tiempo apenas depende del número de personas.
- **SAM 3**: obtiene máscaras e ID de instancia a partir de una frase nominal en una pasada.
- **Grounded SAM 2 o YOLO-World**: alternativas de detector o licencia. YOLO-World predice cajas a alta velocidad.

## Mask R-CNN
type: architecture
from: phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

```arch
node | img | 1,1 | Entrada | tensor de imagen | client
node | bb | 2,1 | Red base ResNet | pasos de 4, 8, 16, 32 | model
node | fpn | 3,1 | FPN | descendente y lateral
node | rpn | 4,1 | RPN | ~1000 propuestas, NMS 0.7
node | ra | 4,2 | RoIAlign | bilineal, sin redondeo
node | bh | 3,2 | Cabeza de cajas | clasifica y ajusta
node | mh | 2,2 | Cabeza de máscaras | 28x28 por clase
node | out | 1,2 | Salida | cajas, clases y máscaras
edge | img | bb |
edge | bb | fpn |
edge | fpn | rpn |
edge | rpn | ra | K mejores
edge | ra | bh | 7x7
edge | ra | mh | 14x14
edge | bh | out | NMS
edge | mh | out |
```

## YOLO: posprocesamiento
type: flow
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/code/main.py

1. **Head**: una convolución 1x1 da `(N, H, W, num_anchors, 5 + C)`.
2. **Desglose**: cada ancla contiene `tx, ty, tw, th, obj` y C logits de clase.
3. **Puntuación**: multiplica `sigmoid(obj)` por la mayor salida sigmoide de clase.
4. **Umbral**: descarta las cajas con puntuación inferior a `conf_threshold`.
5. **Decodificación**: suma el desplazamiento sigmoide a la celda y multiplica por `stride`. Escala el ancla con `np.exp`.
6. **NMS**: `nms(boxes, scores, iou_threshold)` descarta cajas redundantes.
7. **Resultado**: `boxes[keep], scores[keep], classes[keep]`.

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Solo baja mAP@0.5:0.95 | Cajas imprecisas | Usa CIoU o DIoU como pérdida |
| Precisión alta, poca exhaustividad (recall) | Detector muy conservador | Baja el umbral |
| Varias cajas por objeto | Anclas solapadas | Aplica NMS a 0.45 |
| 99% por píxel, máscara vacía | Domina el fondo | Suma Dice a la entropía cruzada |
| mIoU aceptable | Oculta una clase al 15% | Desglosa la IoU por clase |
| Patrón de tablero | Convolución transpuesta | Ampliación bilineal y convolución 3x3 |
| Etiquetas desplazadas | `num_classes` excluye el fondo | 4 clases requieren `num_classes=5` |
| Sobreajuste con 500 imágenes | Se entrenan la red base y FPN | Congela `model.backbone` |

## Fórmulas
type: concepts
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/docs/en.md

- **Salida de YOLO**: $S \times S \times B(5 + C)$. VOC con S=13, B=2, C=20 da 50 por celda.
- **Decodificación**: $c_x = (\sigma(t_x) + \mathrm{cell}_x) \cdot \mathrm{stride}$, $w = a_w e^{t_w}$
- **IoU**: área de la intersección sobre el área de la unión. Un acierto requiere IoU >= 0.5.
- **mAP@0.5:0.95**: AP medio sobre IoU 0.5, 0.55, ..., 0.95. La métrica de COCO.
- **Dice**: $2 \sum p y / (\sum p + \sum y + \epsilon)$. La pérdida es 1 - Dice.
- **Dice desde IoU**: $\mathrm{Dice} = 2 \cdot \mathrm{IoU} / (1 + \mathrm{IoU})$
- **Pérdida de Mask R-CNN**: rpn_cls + rpn_box + box_cls + box_reg + mask.
- **Mapa de calor objetivo**: $\exp(-((x - c_x)^2 + (y - c_y)^2) / 2\sigma^2)$

## Supresión de no máximos
type: annotated-code
lang: python
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/code/main.py

```python
def nms(boxes, scores, iou_threshold=0.45):
    order = np.argsort(-scores)                  # mayor puntuación primero
    keep = []
    while len(order) > 0:
        i = order[0]
        keep.append(i)
        if len(order) == 1:
            break
        rest = order[1:]
        ious = box_iou(boxes[[i]], boxes[rest])[0]
        order = rest[ious <= iou_threshold]      # descarta solapamientos
    return np.array(keep, dtype=np.int64)
```

## Pérdidas de U-Net
type: annotated-code
lang: python
from: phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/code/main.py

```python
def dice_loss(logits, targets, num_classes, eps=1e-6):
    probs = F.softmax(logits, dim=1)
    targets_one_hot = F.one_hot(targets, num_classes).permute(0, 3, 1, 2).float()
    dims = (0, 2, 3)                                    # lote, H, W
    intersection = (probs * targets_one_hot).sum(dim=dims)
    denom = probs.sum(dim=dims) + targets_one_hot.sum(dim=dims)
    dice = (2 * intersection + eps) / (denom + eps)     # eps para clases ausentes
    return 1 - dice.mean()                              # macro Dice
def combined_loss(logits, targets, num_classes, lam=1.0):
    ce = F.cross_entropy(logits, targets)               # (N, C, H, W) y (N, H, W)
    dc = dice_loss(logits, targets, num_classes)
    return ce + lam * dc, {"ce": ce.item(), "dice": dc.item()}
```

## Ajuste fino de Mask R-CNN
type: annotated-code
lang: python
from: phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/code/main.py

```python
model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT)
in_features = model.roi_heads.box_predictor.cls_score.in_features
model.roi_heads.box_predictor = FastRCNNPredictor(in_features, num_classes)  # incluye el fondo
in_features_mask = model.roi_heads.mask_predictor.conv5_mask.in_channels
model.roi_heads.mask_predictor = MaskRCNNPredictor(in_features_mask, 256, num_classes)
for p in model.backbone.parameters():
    p.requires_grad = False                      # también congela la FPN
loss_dict = model(images, targets)               # entrenamiento: pérdidas por clave
losses = sum(loss for loss in loss_dict.values())
binary_masks = (p['masks'] > 0.5).squeeze(1)     # evaluación: (N, H, W)
```

## Tareas en código
type: task-table
from: phases/04-computer-vision/06-object-detection-yolo/code/main.py, phases/04-computer-vision/07-semantic-segmentation-unet/code/main.py, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/code/main.py, phases/04-computer-vision/21-keypoint-pose/code/main.py, phases/04-computer-vision/24-sam3-open-vocab-segmentation/code/main.py, phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md

| Tarea | Código |
|---|---|
| IoU por pares de cajas | `box_iou(boxes_a, boxes_b)` |
| Convierte predicciones en cajas | `postprocess(pred_tensor, anchors, stride)` |
| IoU por clase | `iou_per_class(logits, targets, num_classes)` |
| Extrae una región del mapa | `roi_align_single(feature, box)` |
| Mapas de calor a (x, y) | `heatmap_to_coords(heatmaps)` |
| Puntos clave con precisión subpíxel | `subpixel_refine(heatmaps)` |
| Divide una oración en conceptos | `split_concepts(sentence)` |
| Prompt de texto de SAM 3 | `processor.set_text_prompt(inputs, "<concept>")` |

## Valores por defecto
type: defaults
from: phases/04-computer-vision/06-object-detection-yolo/code/main.py, phases/04-computer-vision/07-semantic-segmentation-unet/code/main.py, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `iou_threshold` | 0.45 | NMS para detección de objetos |
| `conf_threshold` | 0.25 | Confianza de objeto por la de clase |
| `lambda_coord` | 5.0 | Peso de la pérdida de cajas en YOLOv1 |
| `lambda_noobj` | 0.5 | Las celdas vacías dominarían si no |
| IoU de NMS del RPN | 0.7 | Tras elegir las ~1,000 mejores cajas |
| Umbral de máscara | 0.5 | Convierte a máscara binaria |
| `sigma` del mapa de calor | 2.0 | Gaussiana por punto clave |
| Peso de Dice `lam` | 1.0 | Pérdida: ce más lam por dice |

## Preguntas
type: qa
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/docs/en.md, phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md

- **¿Por qué RoIAlign?** RoIPool redondea coordenadas. RoIAlign mejora la AP de máscaras en 3-4 puntos.
- **¿Por qué mapas de calor y no (x, y)?** El mapa convolucional conserva la estructura espacial.
- **¿Para qué sirven las anclas?** La red predice pequeños ajustes sobre cajas de referencia.
- **¿Por qué conexiones de salto en U-Net?** Aportan mapas de alta resolución y recuperan detalles de los bordes.
- **¿Por qué usar dimensiones múltiplos de 16?** El codificador reduce la resolución a la mitad cuatro veces.
- **¿SAM 3 supera en velocidad a Grounded SAM 2?** La diferencia es pequeña o nula.