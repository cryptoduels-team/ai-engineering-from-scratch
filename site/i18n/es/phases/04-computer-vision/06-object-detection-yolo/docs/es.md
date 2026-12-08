# Detección de objetos — YOLO desde cero

> La detección es clasificación más regresión, ejecutada en cada posición de un mapa de características, y luego depurada con supresión de no máximos.

**Type:** Build
**Languages:** Python
**Prerequisites:** Fase 4 Lección 03 (CNNs), Fase 4 Lección 04 (Clasificación de imágenes), Fase 4 Lección 05 (Transferencia de aprendizaje)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Explicar el diseño de rejilla y anclas que convierte la detección en un problema de predicción densa y precisar qué significa cada número del tensor de salida
- Calcular la intersección sobre la unión (IoU) entre cajas e implementar la supresión de no máximos desde cero
- Construir una cabeza minimalista estilo YOLO sobre un backbone preentrenado, incluyendo las pérdidas de clasificación, objectness y regresión de caja
- Leer una fila de métricas de detección (precision@0.5, recall, mAP@0.5, mAP@0.5:0.95) y decidir qué ajustar a continuación

## El problema

La clasificación dice «esta imagen es un perro». La detección dice «hay un perro en los píxeles (112, 40, 280, 210), hay un gato en (400, 180, 560, 310) y nada más en el encuadre». Ese único cambio estructural —predecir un número variable de cajas etiquetadas en lugar de una etiqueta por imagen— es de lo que depende cada sistema autónomo, cada producto de vigilancia, cada analizador de diseño de documentos y cada línea de visión industrial.

La detección también es donde todos los compromisos de ingeniería de la visión aparecen a la vez. Quieres cajas precisas (cabeza de regresión), quieres la clase correcta para cada caja (cabeza de clasificación), quieres que el modelo sepa cuándo no hay nada que detectar (puntuación de objectness) y quieres exactamente una predicción por objeto real (supresión de no máximos). Si falla cualquiera de estos elementos, el pipeline se salta objetos, informa de cajas alucinadas o predice el mismo objeto quince veces en posiciones ligeramente distintas.

YOLO (You Only Look Once, Redmon et al. 2016) fue el diseño que hizo posible ejecutar todo esto en tiempo real con una única pasada hacia adelante de una red convolucional, y las mismas decisiones estructurales siguen siendo la base de los detectores modernos (YOLOv8, YOLOv9, YOLO-NAS, RT-DETR). Aprende el núcleo y cada variante se convierte en una reorganización de las mismas piezas.

## El concepto

### La detección como predicción densa

Un clasificador produce C números por imagen. Un detector estilo YOLO produce `(S x S x (5 + C))` números por imagen, donde S es el tamaño de la rejilla espacial.

```mermaid
flowchart LR
    IMG["Input 416x416 RGB"] --> BB["Backbone<br/>(ResNet, DarkNet, ...)"]
    BB --> FM["Feature map<br/>(C_feat, 13, 13)"]
    FM --> HEAD["Detection head<br/>(1x1 convs)"]
    HEAD --> OUT["Output tensor<br/>(13, 13, B * (5 + C))"]
    OUT --> DEC["Decode<br/>(grid + sigmoid + exp)"]
    DEC --> NMS["Non-max suppression"]
    NMS --> RESULT["Final boxes"]

    style IMG fill:#dbeafe,stroke:#2563eb
    style HEAD fill:#fef3c7,stroke:#d97706
    style NMS fill:#fecaca,stroke:#dc2626
    style RESULT fill:#dcfce7,stroke:#16a34a
```

Cada una de las `S * S` celdas de la rejilla predice `B` cajas. Para cada caja:

- 4 números describen la geometría: `tx, ty, tw, th`.
- 1 número es la puntuación de objectness: «¿hay un objeto centrado en esta celda?»
- C números son probabilidades de clase.

Total por celda: `B * (5 + C)`. Para VOC con `S=13, B=2, C=20`, eso son 50 números por celda.

### Por qué rejillas y anclas

Una regresión simple predeciría `(x, y, w, h)` para cada objeto como coordenada absoluta. Eso es difícil para una red convolucional porque trasladar la imagen no debería trasladar todas las predicciones en la misma cantidad —cada objeto está anclado espacialmente—. La rejilla lo resuelve asignando cada caja de ground truth a la celda de la rejilla en la que cae su centro; solo esa celda es responsable de ese objeto.

Las anclas abordan un segundo problema. Una conv 3x3 no puede regresar fácilmente una caja de 500 píxeles de ancho a partir de una celda de características con un campo receptivo de 16 píxeles. En su lugar, predefinimos `B` formas de caja previas (anclas) por celda y predecimos pequeñas deltas respecto a cada ancla. El modelo aprende a elegir la ancla correcta y a ajustarla, en lugar de regresar desde cero.

```
Anchor box priors (example for 416x416 input):

  small:   (30,  60)
  medium:  (75,  170)
  large:   (200, 380)

At each grid cell, every anchor emits (tx, ty, tw, th, obj, c_1, ..., c_C).
```

Los detectores modernos suelen usar FPN con distintos conjuntos de anclas por resolución —anclas pequeñas en mapas someros de alta resolución, anclas grandes en mapas profundos de baja resolución—. La misma idea, más escalas.

### Decodificación de las predicciones

Las `tx, ty, tw, th` crudas no son coordenadas de caja; son objetivos de regresión que deben transformarse antes de graficarlas:

```math
\begin{aligned}
\text{centre } x &= (\sigma(t_x) + \text{cell}_x) \cdot \text{stride} \\
\text{centre } y &= (\sigma(t_y) + \text{cell}_y) \cdot \text{stride} \\
\text{width} &= \text{anchor}_w \cdot \exp(t_w) \\
\text{height} &= \text{anchor}_h \cdot \exp(t_h)
\end{aligned}
```

`sigmoid` mantiene los desfases del centro dentro de la celda. `exp` permite que el ancho escale libremente respecto a la ancla sin cambio de signo. `stride` reescala las coordenadas de la rejilla a píxeles. Este paso de decodificación es el mismo en todas las versiones de YOLO desde la v2.

### IoU

La métrica universal de similitud en detección entre dos cajas:

```math
\mathrm{IoU}(A, B) = \frac{\mathop{\mathrm{area}}(A \cap B)}{\mathop{\mathrm{area}}(A \cup B)}
```

$\mathrm{IoU} = 1$ significa idénticas; $\mathrm{IoU} = 0$ significa sin solapamiento. La IoU entre la predicción y la caja de ground truth decide si una predicción cuenta como verdadero positivo (normalmente $\mathrm{IoU} \ge 0.5$). La IoU entre dos predicciones es lo que NMS usa para deduplicar.

### Supresión de no máximos

Una red convolucional entrenada con anclas adyacentes a menudo predecirá cajas solapadas para el mismo objeto. NMS conserva la predicción con mayor confianza y elimina cualquier otra predicción con una IoU por encima de un umbral.

```
NMS(boxes, scores, iou_threshold):
    sort boxes by score descending
    keep = []
    while boxes not empty:
        pick the top-scoring box, add to keep
        remove every box with IoU > iou_threshold to the picked box
    return keep
```

Umbral típico: 0.45 en detección de objetos. Los detectores recientes sustituyen el NMS estándar por `soft-NMS`, `DIoU-NMS`, o aprenden la supresión directamente (RT-DETR), pero el propósito estructural es el mismo.

### La pérdida

La pérdida de YOLO son tres pérdidas sumadas con pesos:

```math
\begin{aligned}
L = {} & \lambda_{\text{coord}} \cdot L_{\text{box}}(\text{pred}, \text{target}, \text{where obj}=1) \\
+ {} & \lambda_{\text{obj}} \cdot L_{\text{obj}}(\text{pred}, 1, \text{where obj}=1) \\
+ {} & \lambda_{\text{noobj}} \cdot L_{\text{obj}}(\text{pred}, 0, \text{where obj}=0) \\
+ {} & \lambda_{\text{cls}} \cdot L_{\text{cls}}(\text{pred}, \text{target}, \text{where obj}=1)
\end{aligned}
```

Solo las celdas que contienen un objeto contribuyen a las pérdidas de regresión de caja y de clasificación. Las celdas sin objetos contribuyen solo a la pérdida de objectness (enseñando al modelo a mantenerse en silencio). `lambda_noobj` suele ser pequeño (~0.5) porque la gran mayoría de las celdas están vacías y, de lo contrario, dominarían la pérdida total.

Las variantes modernas sustituyen la pérdida de caja MSE por CIoU / DIoU (que optimizan la IoU directamente), usan focal loss para el desequilibrio de clases y equilibran el objectness con quality focal loss. La estructura de tres componentes no cambia.

### Métricas de detección

La accuracy no se traslada a la detección. Cuatro números que sí:

- **Precision@IoU=0.5** — de las predicciones contadas como positivas, cuántas son realmente correctas.
- **Recall@IoU=0.5** — de los objetos reales, cuántos encontramos.
- **AP@0.5** — área de la curva precision-recall con umbral de IoU 0.5; un número por clase.
- **mAP@0.5:0.95** — promedio del AP sobre umbrales de IoU 0.5, 0.55, ..., 0.95. La métrica de COCO; la más estricta e informativa.

Reporta los cuatro. Un detector fuerte en mAP@0.5 pero débil en mAP@0.5:0.95 localiza de forma aproximada pero no ajustada; corrígelo con una mejor pérdida de regresión de caja. Un detector con precision alta y recall bajo es demasiado conservador; baja el umbral de confianza o aumenta el peso del objectness.

```figure
object-detection-nms
```

## Constrúyelo

### Paso 1: IoU

La pieza central de toda la lección. Opera sobre dos arrays de cajas en formato `(x1, y1, x2, y2)`.

```python
import numpy as np

def box_iou(boxes_a, boxes_b):
    ax1, ay1, ax2, ay2 = boxes_a[:, 0], boxes_a[:, 1], boxes_a[:, 2], boxes_a[:, 3]
    bx1, by1, bx2, by2 = boxes_b[:, 0], boxes_b[:, 1], boxes_b[:, 2], boxes_b[:, 3]

    inter_x1 = np.maximum(ax1[:, None], bx1[None, :])
    inter_y1 = np.maximum(ay1[:, None], by1[None, :])
    inter_x2 = np.minimum(ax2[:, None], bx2[None, :])
    inter_y2 = np.minimum(ay2[:, None], by2[None, :])

    inter_w = np.clip(inter_x2 - inter_x1, 0, None)
    inter_h = np.clip(inter_y2 - inter_y1, 0, None)
    inter = inter_w * inter_h

    area_a = (ax2 - ax1) * (ay2 - ay1)
    area_b = (bx2 - bx1) * (by2 - by1)
    union = area_a[:, None] + area_b[None, :] - inter
    return inter / np.clip(union, 1e-8, None)
```

Devuelve una matriz `(N_a, N_b)` de IoU por pares. Úsala contra una única caja de ground truth dándole a uno de los arrays forma `(1, 4)`.

### Paso 2: Supresión de no máximos

```python
def nms(boxes, scores, iou_threshold=0.45):
    order = np.argsort(-scores)
    keep = []
    while len(order) > 0:
        i = order[0]
        keep.append(i)
        if len(order) == 1:
            break
        rest = order[1:]
        ious = box_iou(boxes[[i]], boxes[rest])[0]
        order = rest[ious <= iou_threshold]
    return np.array(keep, dtype=np.int64)
```

Determinista, `O(N log N)` respecto a la ordenación, y coincide con el comportamiento de `torchvision.ops.nms` en entradas idénticas.

### Paso 3: Codificación y decodificación de cajas

Convierte entre coordenadas en píxeles y los objetivos `(tx, ty, tw, th)` que la red realmente regresa.

```python
def encode(box_xyxy, cell_x, cell_y, stride, anchor_wh):
    x1, y1, x2, y2 = box_xyxy
    cx = 0.5 * (x1 + x2)
    cy = 0.5 * (y1 + y2)
    w = x2 - x1
    h = y2 - y1
    off_x = np.clip(cx / stride - cell_x, 1e-6, 1 - 1e-6)
    off_y = np.clip(cy / stride - cell_y, 1e-6, 1 - 1e-6)
    tx = np.log(off_x / (1 - off_x))
    ty = np.log(off_y / (1 - off_y))
    tw = np.log(w / anchor_wh[0] + 1e-8)
    th = np.log(h / anchor_wh[1] + 1e-8)
    return np.array([tx, ty, tw, th])


def decode(tx_ty_tw_th, cell_x, cell_y, stride, anchor_wh):
    tx, ty, tw, th = tx_ty_tw_th
    cx = (sigmoid(tx) + cell_x) * stride
    cy = (sigmoid(ty) + cell_y) * stride
    w = anchor_wh[0] * np.exp(tw)
    h = anchor_wh[1] * np.exp(th)
    return np.array([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2])


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))
```

Prueba: codifica una caja cuyo centro esté estrictamente dentro de la celda, después decodifica, y deberías recuperar la caja original salvo por error de punto flotante. `encode` almacena el desfase del centro como un logit, el inverso del `sigmoid` en `decode`. El recorte mantiene el logit finito; un centro situado exactamente en un borde de celda se desplaza como máximo `1e-6` celdas. `assign_targets`, más abajo, almacena los mismos logits, de modo que la cabeza entrena en el espacio que `decode` espera.

### Paso 4: Una cabeza YOLO minimalista

Una conv 1x1 sobre un mapa de características, remodelada a `(B, S, S, num_anchors, 5 + C)`.

```python
import torch
import torch.nn as nn

class YOLOHead(nn.Module):
    def __init__(self, in_c, num_anchors, num_classes):
        super().__init__()
        self.num_anchors = num_anchors
        self.num_classes = num_classes
        self.conv = nn.Conv2d(in_c, num_anchors * (5 + num_classes), kernel_size=1)

    def forward(self, x):
        n, _, h, w = x.shape
        y = self.conv(x)
        y = y.view(n, self.num_anchors, 5 + self.num_classes, h, w)
        y = y.permute(0, 3, 4, 1, 2).contiguous()
        return y
```

Forma de la salida: `(N, H, W, num_anchors, 5 + C)`. La última dimensión contiene `[tx, ty, tw, th, obj, cls_0, ..., cls_{C-1}]`.

### Paso 5: Asignación de ground truth

Para cada caja de ground truth, decide qué `(cell, anchor)` es responsable.

```python
def assign_targets(boxes_xyxy, classes, anchors, stride, grid_size, num_classes):
    num_anchors = len(anchors)
    target = np.zeros((grid_size, grid_size, num_anchors, 5 + num_classes), dtype=np.float32)
    has_obj = np.zeros((grid_size, grid_size, num_anchors), dtype=bool)

    for box, cls in zip(boxes_xyxy, classes):
        x1, y1, x2, y2 = box
        cx, cy = 0.5 * (x1 + x2), 0.5 * (y1 + y2)
        gx, gy = int(cx / stride), int(cy / stride)
        bw, bh = x2 - x1, y2 - y1

        ious = np.array([
            (min(bw, aw) * min(bh, ah)) / (bw * bh + aw * ah - min(bw, aw) * min(bh, ah))
            for aw, ah in anchors
        ])
        best = int(np.argmax(ious))
        aw, ah = anchors[best]

        off_x = np.clip(cx / stride - gx, 1e-6, 1 - 1e-6)
        off_y = np.clip(cy / stride - gy, 1e-6, 1 - 1e-6)
        target[gy, gx, best, 0] = np.log(off_x / (1 - off_x))
        target[gy, gx, best, 1] = np.log(off_y / (1 - off_y))
        target[gy, gx, best, 2] = np.log(bw / aw + 1e-8)
        target[gy, gx, best, 3] = np.log(bh / ah + 1e-8)
        target[gy, gx, best, 4] = 1.0
        target[gy, gx, best, 5 + cls] = 1.0
        has_obj[gy, gx, best] = True
    return target, has_obj
```

La selección de la ancla es «la mayor IoU de forma con la ground truth» —un proxy barato que coincide con la asignación de YOLOv2/v3—. La v5 y versiones posteriores usan estrategias más sofisticadas (task-aligned matching, dynamic k) que refinan la misma idea.

### Paso 6: Las tres pérdidas

```python
def yolo_loss(pred, target, has_obj, lambda_coord=5.0, lambda_obj=1.0, lambda_noobj=0.5, lambda_cls=1.0):
    has_obj_t = torch.from_numpy(has_obj).bool()
    target_t = torch.from_numpy(target).float()

    # box-regression loss: only on cells with objects
    box_pred = pred[..., :4][has_obj_t]
    box_true = target_t[..., :4][has_obj_t]
    loss_box = torch.nn.functional.mse_loss(box_pred, box_true, reduction="sum")

    # objectness loss
    obj_pred = pred[..., 4]
    obj_true = target_t[..., 4]
    loss_obj_pos = torch.nn.functional.binary_cross_entropy_with_logits(
        obj_pred[has_obj_t], obj_true[has_obj_t], reduction="sum")
    loss_obj_neg = torch.nn.functional.binary_cross_entropy_with_logits(
        obj_pred[~has_obj_t], obj_true[~has_obj_t], reduction="sum")

    # classification loss on cells with objects
    cls_pred = pred[..., 5:][has_obj_t]
    cls_true = target_t[..., 5:][has_obj_t]
    loss_cls = torch.nn.functional.binary_cross_entropy_with_logits(
        cls_pred, cls_true, reduction="sum")

    total = (lambda_coord * loss_box
             + lambda_obj * loss_obj_pos
             + lambda_noobj * loss_obj_neg
             + lambda_cls * loss_cls)
    return total, {"box": loss_box.item(), "obj_pos": loss_obj_pos.item(),
                   "obj_neg": loss_obj_neg.item(), "cls": loss_cls.item()}
```

Cuatro pesos de pérdida que todo tutorial de YOLO o bien fija en el código o bien barre experimentalmente. Las proporciones importan: `lambda_coord=5, lambda_noobj=0.5` refleja el artículo original de YOLOv1 y sigue funcionando como un valor por defecto razonable.

### Paso 7: Pipeline de inferencia

Decodifica la salida cruda de la cabeza, aplica sigmoid/exp, umbraliza sobre el objectness y aplica NMS.

```python
def postprocess(pred_tensor, anchors, stride, img_size, conf_threshold=0.25, iou_threshold=0.45):
    pred = pred_tensor.detach().cpu().numpy()
    grid_h, grid_w = pred.shape[1], pred.shape[2]
    num_anchors = len(anchors)

    boxes, scores, classes = [], [], []
    for gy in range(grid_h):
        for gx in range(grid_w):
            for a in range(num_anchors):
                tx, ty, tw, th, obj, *cls = pred[0, gy, gx, a]
                score = sigmoid(obj) * sigmoid(np.array(cls)).max()
                if score < conf_threshold:
                    continue
                cls_idx = int(np.argmax(cls))
                cx = (sigmoid(tx) + gx) * stride
                cy = (sigmoid(ty) + gy) * stride
                w = anchors[a][0] * np.exp(tw)
                h = anchors[a][1] * np.exp(th)
                boxes.append([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2])
                scores.append(float(score))
                classes.append(cls_idx)

    if not boxes:
        return np.zeros((0, 4)), np.zeros((0,)), np.zeros((0,), dtype=int)
    boxes = np.array(boxes)
    scores = np.array(scores)
    classes = np.array(classes)
    keep = nms(boxes, scores, iou_threshold)
    return boxes[keep], scores[keep], classes[keep]
```

Ese es el camino de evaluación completo: cabeza -> decodificación -> umbralización -> NMS.

## Úsalo

`torchvision.models.detection` distribuye detectores de producción con la misma estructura conceptual. Cargar un modelo preentrenado toma tres líneas.

```python
import torch
from torchvision.models.detection import fasterrcnn_resnet50_fpn_v2

model = fasterrcnn_resnet50_fpn_v2(weights="DEFAULT")
model.eval()
with torch.no_grad():
    predictions = model([torch.randn(3, 400, 600)])
print(predictions[0].keys())
print(f"boxes:  {predictions[0]['boxes'].shape}")
print(f"scores: {predictions[0]['scores'].shape}")
print(f"labels: {predictions[0]['labels'].shape}")
```

Para pipelines de inferencia en tiempo real, `ultralytics` (YOLOv8/v9) es el estándar: `from ultralytics import YOLO; model = YOLO('yolov8n.pt'); model(img)`. El modelo maneja internamente la decodificación y la NMS y devuelve la misma tripleta `boxes / scores / labels` que construiste arriba.

## Entrega

Esta lección produce:

- `outputs/prompt-detection-metric-reader.md` — un prompt que convierte una fila `precision, recall, AP, mAP@0.5:0.95` en un diagnóstico de una línea y el siguiente experimento más útil.
- `outputs/skill-anchor-designer.md` — una skill que, dado un conjunto de datos de cajas de ground truth, ejecuta k-means sobre `(w, h)` y devuelve conjuntos de anclas por nivel FPN junto con las estadísticas de cobertura que necesitas para elegir el número correcto de anclas.

## Ejercicios

1. **(Fácil)** Implementa `box_iou` y compárala con `torchvision.ops.box_iou` en 1.000 pares de cajas aleatorios. Verifica que la diferencia absoluta máxima sea inferior a `1e-6`.
2. **(Media)** Porta `yolo_loss` a una versión que use la pérdida de caja `CIoU` en lugar de MSE. Demuestra en un conjunto de datos sintético de 100 imágenes que CIoU converge a un mAP@0.5:0.95 final mejor que MSE con el mismo número de épocas.
3. **(Difícil)** Implementa inferencia multiescala: pasa la misma imagen a tres resoluciones por el modelo, une las predicciones de cajas y ejecuta una única NMS al final. Mide la mejora de mAP frente a la inferencia a una sola escala en un conjunto de datos apartado.

## Términos clave

| Término | Lo que se dice | Qué significa realmente |
|------|----------------|----------------------|
| Ancla | «Prior de caja» | Forma de caja predefinida en cada celda de la rejilla a partir de la cual la red predice deltas en lugar de coordenadas absolutas |
| IoU | «Solapamiento» | Intersección sobre la unión de dos cajas; la medida universal de similitud en detección |
| NMS | «Deduplicar» | Algoritmo voraz que conserva las predicciones de mayor puntuación y elimina las solapadas por encima de un umbral |
| Objectness | «¿Hay algo aquí?» | Escalar por ancla y por celda que predice si un objeto está centrado en esa celda |
| Paso de rejilla | «Factor de submuestreo» | Píxeles por celda de rejilla; una entrada de 416 px con una cabeza de rejilla 13 tiene stride 32 |
| mAP | «Precisión media promedio» | Promedio del área bajo la curva precision-recall, promediado entre clases y (para COCO) entre umbrales de IoU |
| AP@0.5 | «PASCAL VOC AP» | Precisión media con umbral de IoU 0.5; la versión indulgente de la métrica |
| mAP@0.5:0.95 | «COCO AP» | Promedio sobre los umbrales de IoU 0.5..0.95 con paso de 0.05; la versión estricta y el estándar actual de la comunidad |

## Lecturas adicionales

- [YOLOv1: You Only Look Once (Redmon et al., 2016)](https://arxiv.org/abs/1506.02640) — el artículo fundacional; todo YOLO posterior es un refinamiento de esta estructura
- [YOLOv3 (Redmon & Farhadi, 2018)](https://arxiv.org/abs/1804.02767) — el artículo que introdujo las cabezas multiescala al estilo FPN; todavía el diagrama más claro
- [Documentación de Ultralytics YOLOv8](https://docs.ultralytics.com) — la referencia de producción actual; cubre formatos de conjuntos de datos, aumentaciones y recetas de entrenamiento
- [The Illustrated Guide to Object Detection (Jonathan Hui)](https://jonathan-hui.medium.com/object-detection-series-24d03a12f904) — la mejor guía llana en inglés del zoo completo de detectores; inestimable para entender cómo se relacionan DETR, RetinaNet, FCOS y YOLO