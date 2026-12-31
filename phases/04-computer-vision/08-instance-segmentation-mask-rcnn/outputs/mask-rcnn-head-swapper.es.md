---
name: skill-mask-rcnn-head-swapper
description: Genera el código exacto para intercambiar las cabezas de cajas y máscaras en un Mask R-CNN de torchvision para un num_classes personalizado
version: 1.0.0
phase: 4
lesson: 8
tags: [computer-vision, mask-rcnn, fine-tuning, torchvision]
---

# Intercambiador de cabezas de Mask R-CNN

Produce el código repetitivo de intercambio de cabezas específicamente para Mask R-CNN. La plantilla de abajo asume `model.roi_heads.box_predictor` y `model.roi_heads.mask_predictor`, que existen solo en `maskrcnn_resnet50_fpn` y `maskrcnn_resnet50_fpn_v2`. Faster R-CNN tiene un predictor de cajas pero no un predictor de máscaras; RetinaNet usa `RetinaNetHead` y no tiene `roi_heads` en absoluto: ambos requieren skills distintas.

## Cuándo usarlo

- Ajustar finamente `maskrcnn_resnet50_fpn` o `maskrcnn_resnet50_fpn_v2` sobre un conjunto de clases personalizado.
- Portar un checkpoint de Mask R-CNN entrenado en COCO a un número de clases distinto de COCO.
- Depurar una ejecución de entrenamiento de Mask R-CNN que falla por `cls_score.out_features` o por un desajuste en `mask_predictor`.

## Fuera de alcance

- `fasterrcnn_*`: no tiene mask_predictor. Intercambia solo `box_predictor`; usa una receta de intercambio de cabezas propia de Faster R-CNN.
- `retinanet_*`: no tiene `roi_heads`; las cabezas de clasificación y regresión viven en `model.head.classification_head` y `model.head.regression_head`. Usa una skill específica de RetinaNet.
- `keypointrcnn_*`: usa `keypoint_predictor` en lugar de `mask_predictor`.

## Entradas

- `model_name`: constructor del modelo de detección de torchvision, por ejemplo `maskrcnn_resnet50_fpn_v2`.
- `num_classes`: incluyendo el fondo. Un conjunto de datos con 4 clases de objeto implica `num_classes=5`.
- `freeze`: uno de `backbone`, `backbone_fpn`, `none`.

## Pasos

1. Importa el constructor del modelo y las dos clases de predictor (`FastRCNNPredictor`, `MaskRCNNPredictor`).
2. Carga el modelo preentrenado con los pesos por defecto.
3. Sustituye `model.roi_heads.box_predictor` por un nuevo `FastRCNNPredictor(in_features, num_classes)`.
4. Sustituye `model.roi_heads.mask_predictor` por un nuevo `MaskRCNNPredictor(in_features_mask, hidden_layer=256, num_classes)`.
5. Aplica la política de congelación solicitada.
6. Imprime un bloque de confirmación con los parámetros entrenables por módulo.

## Plantilla de código de salida

```python
from torchvision.models.detection import {MODEL_NAME}, {MODEL_WEIGHTS}
from torchvision.models.detection.faster_rcnn import FastRCNNPredictor
from torchvision.models.detection.mask_rcnn import MaskRCNNPredictor

def build_model(num_classes={NUM_CLASSES}):
    model = {MODEL_NAME}(weights={MODEL_WEIGHTS}.DEFAULT)
    in_features = model.roi_heads.box_predictor.cls_score.in_features
    model.roi_heads.box_predictor = FastRCNNPredictor(in_features, num_classes)
    in_features_mask = model.roi_heads.mask_predictor.conv5_mask.in_channels
    model.roi_heads.mask_predictor = MaskRCNNPredictor(in_features_mask, 256, num_classes)

    {FREEZE_BLOCK}

    return model
```

Donde `{FREEZE_BLOCK}` es:

- `none` -> vacío
- `backbone` ->
  ```python
  for p in model.backbone.parameters():
      p.requires_grad = False
  ```
- `backbone_fpn` ->
  ```python
  for p in model.backbone.parameters():
      p.requires_grad = False
  # FPN parameters live inside backbone.fpn
  ```

## Informe

```
[head-swap]
  model:         <MODEL_NAME>
  num_classes:   <N>  (includes background)
  freeze policy: <choice>
  trainable:     <N>
  total:         <N>
```

## Reglas

- Nunca recomiendes `num_classes` sin incluir el fondo; recuérdaselo siempre al usuario.
- Usa siempre las variantes `_v2` de los modelos de detección de torchvision cuando existan; tienen mejores pesos preentrenados que las heredadas.
- No instancies el modelo dentro de esta skill: produce el bloque de código y deja que el usuario lo ejecute.
- Si el usuario pide `freeze backbone` sobre un conjunto de más de 10 000 imágenes, sugiérele que considere ajustar también el backbone.
