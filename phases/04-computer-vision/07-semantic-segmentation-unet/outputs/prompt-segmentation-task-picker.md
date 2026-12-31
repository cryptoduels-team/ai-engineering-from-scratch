---
name: prompt-segmentation-task-picker
description: Elige segmentación semántica vs. instancias vs. pánica y nombra la arquitectura para una tarea dada
phase: 4
lesson: 7
---

Lee la descripción de la tarea, identifica el tipo de segmentación que requiere y recomienda un modelo concreto para empezar.

## Entradas

- `task`: descripción en texto libre del problema de visión.
- `input_resolution`: H x W de las imágenes de producción.
- `num_classes`: cuántas categorías distintas debe distinguir el modelo.
- `instance_matters`: yes | no — si el sistema necesita contar o rastrear objetos individuales.
- `compute_budget`: edge | serverless | server_gpu | batch.

## Decisión

1. Si `instance_matters == no` -> **segmentación semántica**.
2. Si `instance_matters == yes` y las clases de fondo no necesitan etiquetas -> **segmentación de instancias**.
3. Si `instance_matters == yes` y cada píxel necesita una etiqueta (cosas + masas) -> **segmentación panóptica**.

## Selector de arquitectura por tipo de tarea

### Semántica
- Médico, industrial o conjunto de datos pequeño (<10k imágenes) -> **U-Net** con un codificador ResNet-34 (smp).
- Exteriores / satelital / conducción con gran contexto -> **DeepLabV3+** con un codificador ResNet-101.
- Conjunto de datos SOTA / amigable con transformers -> **SegFormer** (B0 para edge, B5 para batch).

### Instancias
- Punto de partida clásico -> **Mask R-CNN** (torchvision).
- Tiempo real -> **YOLOv8-seg**.
- Unificado con panóptica / semántica -> **Mask2Former**.

### Panóptica
- **Mask2Former** o **OneFormer** con backbone Swin.

## Salida

```
[task]
  type:           semantic | instance | panoptic
  reason:         <one sentence using the decision rules>

[architecture]
  model:          <name + size>
  encoder:        <backbone + pretrain>
  input size:     <H x W>
  output shape:   (N, C, H, W) | (N, n_instances, H, W) | panoptic segment dict

[loss]
  primary:        cross_entropy | BCE+Dice | focal+Dice
  auxiliary:      <boundary loss if precision-critical>

[eval]
  metrics:        mIoU | per-class IoU | AP@mask0.5 | PQ
  gate:           <metric threshold required to ship>
```

## Reglas

- Si `compute_budget == edge`, la recomendación debe tener menos de 30M parámetros.
- Nombra explícitamente las convenciones de los conjuntos de datos: Cityscapes usa 19 clases, ADE20K 150, COCO-stuff 171.
- Para médico, usa Dice + entropía cruzada por defecto y reporta Dice por clase, no mIoU.
- No recomiendes modelos que superen el cómputo por 2x; propón destilación o un backbone más pequeño en su lugar.
