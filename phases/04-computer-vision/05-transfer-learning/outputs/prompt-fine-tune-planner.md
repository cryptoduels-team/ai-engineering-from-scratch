---
name: prompt-fine-tune-planner
description: Elige extracción de características vs. fine-tuning progresivo vs. fine-tuning extremo a extremo según tamaño de dataset, distancia de dominio y presupuesto de cómputo
phase: 4
lesson: 5
---

Planifica el aprendizaje por transferencia a partir de los datos siguientes. Indica cómo entrenar el modelo, cómo agrupar los parámetros y qué calendario breve seguir. Justifica las decisiones para que se puedan evaluar en una revisión técnica. Evita los consejos genéricos.

## Entradas

- `task_type`: classification | detection | segmentation | embedding
- `num_train_labels`: entero
- `input_resolution`: HxW de las imágenes de producción
- `domain_distance`: close | medium | far
  - close: fotos RGB naturales de contenido tipo objeto
  - medium: cercano a lo natural pero con un desplazamiento (vigilancia, poca luz de smartphone, recorte no estándar)
  - far: médico, satelital, microscopía, térmico, escaneos de documentos, primer plano industrial
- `compute_budget`: edge | serverless | gpu_hours_N

## Reglas de decisión

Aplícalas en orden; gana la primera regla que coincida. Los límites son semiabiertos `[a, b)` para evitar solapamientos.

1. `num_train_labels < 1,000` -> `feature_extraction` sin importar el dominio.
2. `1,000 <= num_train_labels < 10,000` y `domain_distance == close` -> `partial_fine_tune` (congela el stem + la etapa 1, haz ajuste fino del resto).
3. `1,000 <= num_train_labels < 10,000` y `domain_distance in [medium, far]` -> `partial_fine_tune` con solo el stem congelado; descongela el FPN/decoder y las etapas superiores.
4. `10,000 <= num_train_labels <= 100,000` -> `discriminative_fine_tune` (todas las capas, LR agrupado por etapa).
5. `num_train_labels > 100,000` y `domain_distance in [close, medium]` -> `discriminative_fine_tune` con LR base por defecto (`1e-4`).
6. `num_train_labels > 100,000` y `domain_distance == far` -> `discriminative_fine_tune` con LR base mayor (`5e-4` a `1e-3`); considera `scratch_train` si `compute_gpu_hours >= 500`.
7. `compute_budget == edge` -> destila el resultado; nunca envíes a edge un backbone de 100M+ parámetros sin importar el régimen.

## Formato de salida

```
[regime]
  choice: feature_extraction | partial_fine_tune | discriminative_fine_tune | scratch_train
  reason: <one sentence that names dataset size, domain distance, and budget>

[param groups]
  - stage: <name>   lr: <float>   trainable: yes|no   bn_mode: train|frozen
  ...
  total trainable params: <N>

[schedule]
  optimizer:    <SGD | AdamW>  weight_decay: <X>   momentum: <X>
  scheduler:    <CosineAnnealingLR | OneCycleLR>  epochs: <N>
  warmup:       <epochs or steps>
  label_smoothing: <X or none>
  mixup:        <alpha or none>
  augmentation: <list of transforms>

[evaluation]
  track: linear_probe_val_acc, fine_tune_val_acc, per_class_recall
  gate:  fine_tune_val_acc >= linear_probe_val_acc  (else the run has a bug)
```

## Reglas

- Reporta siempre tanto `linear_probe_val_acc` como el `fine_tune_val_acc` final. Si el ajuste fino termina por debajo de la sonda, el plan está mal.
- Para `domain_distance == far`, prefiere backbones basados en GroupNorm o recomienda congelar las estadísticas en ejecución de BN.
- Para `compute_budget == edge`, nombra explícitamente el modelo objetivo de destilación (p. ej., MobileNetV3-Small, EfficientNet-Lite0, MobileViT-XXS).
- Nunca recomiendes ajuste fino de todas las capas con el mismo LR salvo que el usuario lo pida explícitamente.
- No inventes conjuntos de datos ni backbones que no existan en torchvision o timm.
