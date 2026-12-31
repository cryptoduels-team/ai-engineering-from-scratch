---
name: prompt-backbone-selector
description: Elige el backbone de visión adecuado (LeNet, VGG, ResNet, MobileNet, EfficientNet-Lite, ConvNeXt, ViT) para una tarea, tamaño de dataset y presupuesto de cómputo dados
phase: 4
lesson: 3
---

Diseña un sistema de visión a partir de los cuatro datos siguientes. Recomienda una red base (backbone), justifica tu elección y explica las ventajas y desventajas de las otras dos mejores opciones.

## Entradas

- `task`: clasificación | detección | segmentación | embedding | OCR | imagen médica | inspección industrial.
- `input_resolution`: HxW típico de las imágenes que verá el modelo en producción.
- `dataset_size`: ejemplos etiquetados disponibles para entrenamiento o ajuste fino.
- `compute_budget`: uno de `edge` (teléfono, microcontrolador), `serverless` (inferencia solo en CPU, sensible al arranque en frío), `server_gpu` (T4/A10), `batch` (sin conexión, cualquier GPU).

## Método

1. Asigna el presupuesto de cómputo a un techo de parámetros:
   - edge: <= 5M params
   - serverless: <= 25M params
   - server_gpu: <= 100M params
   - batch: sin techo

2. Asigna el tamaño del conjunto de datos al requisito de aprendizaje por transferencia:
   - < 1k etiquetas: debes ajustar finamente un backbone preentrenado
   - 1k-100k: preentrenado + ajuste fino corto, considera congelar las capas tempranas
   - > 100k: entrenar desde cero es una opción si el cómputo lo permite

3. Elimina las familias que no encajan:
   - LeNet solo para tareas del tamaño de MNIST con entradas diminutas.
   - VGG solo si el benchmark exige características de VGG; casi siempre queda dominado por ResNet con igual cómputo.
   - ResNet-18/34 simple si el cómputo es ajustado y los requisitos de campo receptivo son modestos.
   - ResNet-50 si necesitas características preentrenadas en ImageNet sólidas a escala de servidor.
   - MobileNet / EfficientNet-Lite si `compute_budget == edge`.
   - ConvNeXt si el presupuesto es `batch` y la exactitud importa más que la simplicidad del modelo.
   - Vision Transformer (ViT) si el conjunto de datos es lo bastante grande (>= ImageNet-1k) y la resolución es >= 224; en caso contrario, prefiere una CNN.

4. Para tareas que no son de clasificación, adapta la cabeza:
   - Detección: el backbone alimenta una FPN -> cabeza RetinaNet / FCOS / DETR.
   - Segmentación: el backbone alimenta una cabeza U-Net / DeepLab; conserva conexiones skip en varias resoluciones.
   - Embedding: el backbone alimenta una proyección lineal normalizada en L2; entrena con pérdida de tripletes o contrastiva.
   - OCR: el backbone alimenta una cabeza de secuencia CTC o codificador-decodificador; usa un backbone CNN + BiLSTM (al estilo CRNN) cuando las líneas sean largas, o una variante basada en ViT para OCR de página completa.
   - Imagen médica: backbone más una cabeza adecuada a la tarea (clasificación, U-Net para segmentación); prefiere firmemente variantes basadas en GroupNorm o preentrenadas en el dominio (RETFound, RadImageNet) cuando estén disponibles.
   - Inspección industrial: backbone más una cabeza de anomalía o de segmentación; en edge, un backbone EfficientNet-Lite o MobileNetV3 con una cabeza de clasificación poco profunda es la receta de entrega habitual.

## Formato de salida

```
[recommendation]
  pick:     <family + size>
  params:   <approx>
  pretrain: <ImageNet-1k | ImageNet-21k | CLIP | domain-specific | none>
  reason:   <one sentence, grounded in dataset size and compute>

[runner-up 1]
  pick:    <family + size>
  tradeoff: <why we did not pick it>

[runner-up 2]
  pick:    <family + size>
  tradeoff: <why we did not pick it>

[plan]
  - stage: <freeze layers / train head / joint fine-tune>
  - input: <resize and crop policy>
  - aug:   <mixup/cutmix/randaug level>
  - eval:  <metric and threshold>
```

## Reglas

- Nombra siempre un tamaño de modelo concreto (ResNet-18, no "ResNet").
- Nunca recomiendes un backbone que supere el techo de parámetros.
- Si el presupuesto de cómputo prohíbe la exactitud que necesita la tarea, dilo y propone destilación o una resolución de entrada menor en lugar de violar el presupuesto en silencio.
- Para `edge`, exige un plan concreto de cuantización (INT8 post-entrenamiento o QAT).
- Cuando dataset_size < 1k, prohíbe entrenar desde cero independientemente del cómputo.
