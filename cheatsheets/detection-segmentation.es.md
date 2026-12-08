---
id: detection-segmentation
title: Detection and Segmentation Compared
code: DC
subtitle: Boxes, pixel masks, instance masks, keypoints and text-prompted masks. Outputs, losses, metrics and fixes side by side.
hue: 355
sources: phases/04-computer-vision/06-object-detection-yolo, phases/04-computer-vision/07-semantic-segmentation-unet, phases/04-computer-vision/08-instance-segmentation-mask-rcnn, phases/04-computer-vision/21-keypoint-pose, phases/04-computer-vision/24-sam3-open-vocab-segmentation
source_hash: e1f1a8ff6ce84643
---

## Lado a lado
type: comparison
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/docs/en.md, phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md

| Tarea | Output | Métrica |
|---|---|---|
| Detection (YOLO) | `(N, H, W, num_anchors, 5 + C)` | mAP@0.5:0.95, AP@0.5 |
| Semantic (U-Net) | `(N, C, H, W)` | IoU por clase, mIoU, Dice |
| Instance (Mask R-CNN) | `(N, 1, H, W)` | Mask AP y box mAP |
| Pose (heatmaps) | `(N, K, H, W)` | OKS, PCK |
| Open vocab (SAM 3) | boxes + labels + scores + masks + IDs | Mask IoU |

## Cuándo usar X
type: concepts
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/docs/en.md, phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md

- **Detector estilo YOLO**: boxes y clases en un solo forward pass, en tiempo real.
- **Semantic U-Net**: una clase por píxel. Dos autos pegados se vuelven un solo blob.
- **Instance Mask R-CNN**: una máscara por objeto, también cuando los objetos comparten clase.
- **Panoptic**: cada píxel recibe una clase. Cada instancia recibe un id único.
- **Pose top-down**: mayor accuracy. El costo crece con el número de personas.
- **Pose bottom-up**: multitudes. Tiempo constante para cualquier tamaño de multitud.
- **SAM 3**: máscaras e instance IDs para una frase nominal en un solo forward pass.
- **Grounded SAM 2 o YOLO-World**: un swap de detector u otra licencia. YOLO-World para boxes a fps alto.

## Mask R-CNN
type: architecture
from: phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

```arch
node | img | 1,1 | Input | image tensor | client
node | bb | 2,1 | ResNet backbone | strides 4, 8, 16, 32 | model
node | fpn | 3,1 | FPN | top-down + lateral
node | rpn | 4,1 | RPN | ~1000 proposals, NMS 0.7
node | ra | 4,2 | RoIAlign | bilinear, no rounding
node | bh | 3,2 | Box head | class + refine
node | mh | 2,2 | Mask head | 28x28 per class
node | out | 1,2 | Output | boxes + classes + masks
edge | img | bb |
edge | bb | fpn |
edge | fpn | rpn |
edge | rpn | ra | top-K proposals
edge | ra | bh | 7x7
edge | ra | mh | 14x14
edge | bh | out | NMS
edge | mh | out |
```

## Inference de YOLO: postprocess
type: flow
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/code/main.py

1. **Head**: una conv 1x1 da `(N, H, W, num_anchors, 5 + C)`.
2. **Unpack**: cada anchor sostiene `tx, ty, tw, th, obj` y C logits de clase.
3. **Score**: `sigmoid(obj)` por el mejor sigmoid de clase.
4. **Threshold**: descarta el box cuando el score está bajo `conf_threshold`.
5. **Decode**: el centro es el offset sigmoid más la celda, por `stride`. El tamaño es el anchor por `np.exp`.
6. **NMS**: `nms(boxes, scores, iou_threshold)` conserva un box por objeto.
7. **Return**: `boxes[keep], scores[keep], classes[keep]`.

## Fórmulas
type: concepts
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/docs/en.md

- **Output de YOLO**: $S \times S \times B(5 + C)$. VOC con S=13, B=2, C=20 da 50 por celda.
- **Decode**: $c_x = (\sigma(t_x) + \mathrm{cell}_x) \cdot \mathrm{stride}$, $w = a_w e^{t_w}$
- **IoU**: área de la intersección sobre el área de la unión. Un hit necesita IoU >= 0.5.
- **mAP@0.5:0.95**: AP medio sobre IoU 0.5, 0.55, ..., 0.95. La métrica de COCO.
- **Dice**: $2 \sum p y / (\sum p + \sum y + \epsilon)$. El loss es 1 - Dice.
- **Dice desde IoU**: $\mathrm{Dice} = 2 \cdot \mathrm{IoU} / (1 + \mathrm{IoU})$
- **Loss de Mask R-CNN**: rpn_cls + rpn_box + box_cls + box_reg + mask.
- **Target de heatmap**: $\exp(-((x - c_x)^2 + (y - c_y)^2) / 2\sigma^2)$

## Non-max suppression
type: annotated-code
lang: python
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/06-object-detection-yolo/code/main.py

```python
def nms(boxes, scores, iou_threshold=0.45):
    order = np.argsort(-scores)                  # best score first
    keep = []
    while len(order) > 0:
        i = order[0]
        keep.append(i)
        if len(order) == 1:
            break
        rest = order[1:]
        ious = box_iou(boxes[[i]], boxes[rest])[0]
        order = rest[ious <= iou_threshold]      # drop the overlaps
    return np.array(keep, dtype=np.int64)
```

## Losses de U-Net
type: annotated-code
lang: python
from: phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/code/main.py

```python
def dice_loss(logits, targets, num_classes, eps=1e-6):
    probs = F.softmax(logits, dim=1)
    targets_one_hot = F.one_hot(targets, num_classes).permute(0, 3, 1, 2).float()
    dims = (0, 2, 3)                                    # batch, H, W
    intersection = (probs * targets_one_hot).sum(dim=dims)
    denom = probs.sum(dim=dims) + targets_one_hot.sum(dim=dims)
    dice = (2 * intersection + eps) / (denom + eps)     # eps for absent classes
    return 1 - dice.mean()                              # macro Dice
def combined_loss(logits, targets, num_classes, lam=1.0):
    ce = F.cross_entropy(logits, targets)               # (N, C, H, W) and (N, H, W)
    dc = dice_loss(logits, targets, num_classes)
    return ce + lam * dc, {"ce": ce.item(), "dice": dc.item()}
```

## Fine-tune de Mask R-CNN
type: annotated-code
lang: python
from: phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/code/main.py

```python
model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT)
in_features = model.roi_heads.box_predictor.cls_score.in_features
model.roi_heads.box_predictor = FastRCNNPredictor(in_features, num_classes)  # counts background
in_features_mask = model.roi_heads.mask_predictor.conv5_mask.in_channels
model.roi_heads.mask_predictor = MaskRCNNPredictor(in_features_mask, 256, num_classes)
for p in model.backbone.parameters():
    p.requires_grad = False                      # freezes the FPN too
loss_dict = model(images, targets)               # train mode: dict of losses
losses = sum(loss for loss in loss_dict.values())
binary_masks = (p['masks'] > 0.5).squeeze(1)     # eval mode: (N, H, W)
```

## Tareas en código
type: task-table
from: phases/04-computer-vision/06-object-detection-yolo/code/main.py, phases/04-computer-vision/07-semantic-segmentation-unet/code/main.py, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/code/main.py, phases/04-computer-vision/21-keypoint-pose/code/main.py, phases/04-computer-vision/24-sam3-open-vocab-segmentation/code/main.py, phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md

| Tarea | Código |
|---|---|
| IoU de boxes pairwise | `box_iou(boxes_a, boxes_b)` |
| Output del head a boxes | `postprocess(pred_tensor, anchors, stride)` |
| IoU por clase | `iou_per_class(logits, targets, num_classes)` |
| Corta un box de un feature map | `roi_align_single(feature, box)` |
| Heatmaps a (x, y) | `heatmap_to_coords(heatmaps)` |
| Keypoints sub-pixel | `subpixel_refine(heatmaps)` |
| Divide una oración en conceptos | `split_concepts(sentence)` |
| Prompt de texto de SAM 3 | `processor.set_text_prompt(inputs, "<concept>")` |

## Valores por defecto
type: defaults
from: phases/04-computer-vision/06-object-detection-yolo/code/main.py, phases/04-computer-vision/07-semantic-segmentation-unet/code/main.py, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `iou_threshold` | 0.45 | NMS para object detection |
| `conf_threshold` | 0.25 | Objectness por la mejor clase |
| `lambda_coord` | 5.0 | Peso del box loss, ratio de YOLOv1 |
| `lambda_noobj` | 0.5 | Las celdas vacías dominarían si no |
| IoU de NMS del RPN | 0.7 | Tras los ~1,000 boxes top |
| Umbral de máscara | 0.5 | De máscara float a máscara binaria |
| `sigma` del heatmap | 2.0 | Blob gaussiano por keypoint |
| Peso de Dice `lam` | 1.0 | El loss es ce más lam por dice |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Solo mAP@0.5:0.95 débil | Localización de box tosca | Mejor box loss, CIoU o DIoU |
| Precision alta, recall bajo | Detector demasiado conservador | Baja el umbral de confianza |
| Un objeto, muchos boxes | Anchors adyacentes solapan | Corre NMS a 0.45 |
| 99% de acc de píxel, máscara vacía | El background domina | Agrega Dice al cross-entropy |
| El mIoU parece bien | Una clase al 15% se esconde | Reporta IoU por clase |
| Artefactos de tablero | Conv transpuesta | Upsample bilineal + conv 3x3 |
| Las labels se shifts de a uno | `num_classes` sin background | 4 clases usan `num_classes=5` |
| Overfit con 500 imágenes | Backbone y FPN entrenan | Congela `model.backbone` |

## Preguntas
type: qa
from: phases/04-computer-vision/06-object-detection-yolo/docs/en.md, phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md, phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md, phases/04-computer-vision/21-keypoint-pose/docs/en.md, phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md

- **¿Por qué RoIAlign, y no RoIPool?** RoIPool redondea coordenadas. RoIAlign sube el mask AP en 3-4 puntos.
- **¿Por qué heatmaps, y no (x, y) directo?** El conv map se alinea con el output espacial.
- **¿Por qué anchors?** El head predice deltas pequeños desde formas de box prior.
- **¿Por qué skips en U-Net?** El encoder pierde detalle de borde. Los skips devuelven maps de alta resolución.
- **¿Por qué el input de U-Net debe dividir por 16?** El encoder reduce la resolución a la mitad cuatro veces.
- **¿SAM 3 es más rápido que Grounded SAM 2?** Usualmente neutral en red o un speedup leve.