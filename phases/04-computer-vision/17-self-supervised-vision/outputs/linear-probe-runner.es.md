---
name: skill-linear-probe-runner
description: Escribe la evaluación completa de linear-probe para cualquier codificador congelado y conjunto de datos etiquetado
version: 1.0.0
phase: 4
lesson: 17
tags: [self-supervised, evaluation, linear-probe, pytorch]
---

# Ejecutor de linear-probe

Evalúa las características de un codificador congelado entrenando un único clasificador lineal encima. La evaluación estándar de todo paper autosupervisado.

## Cuándo usarlo

- Comparar checkpoints autosupervisados.
- Seguir la calidad de las características a lo largo de las épocas de preentrenamiento.
- Decidir si un codificador preentrenado basta para una tarea posterior sin ajuste fino.

## Entradas

- `encoder`: `nn.Module` congelado que devuelve una característica de dimensión fija por imagen.
- `feature_dim`: dimensión de la salida del codificador.
- `train_dataset`: conjunto etiquetado (imagen, class_id).
- `val_dataset`: conjunto reservado.
- `num_classes`: clases de la tarea.
- `epochs`: normalmente 100 para escala ImageNet, 50 para conjuntos más pequeños.

## Pasos

1. Pon el codificador en modo eval y `requires_grad=False` en todos sus parámetros.
2. Extrae características una sola vez de los conjuntos de entrenamiento y de validación. Guárdalas como arrays de numpy o un archivo mapeado en memoria.
3. Entrena un `nn.Linear(feature_dim, num_classes)` sobre las características cacheadas con SGD + planificador coseno.
4. Hiperparámetros estándar: `lr=0.1`, `momentum=0.9`, `weight_decay=0`, `batch_size=1024`. El linear-probe es sorprendentemente sensible a `lr`: barre valores si la exactitud es pobre.
5. Informa de la exactitud top-1 en validación al final del entrenamiento.

## Plantilla de salida

```python
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader
from torch.optim import SGD
from torch.optim.lr_scheduler import CosineAnnealingLR

def extract(encoder, loader, device="cpu"):
    encoder.eval()
    feats, labels = [], []
    with torch.no_grad():
        for x, y in loader:
            f = encoder(x.to(device)).cpu()
            feats.append(f)
            labels.append(y)
    return torch.cat(feats), torch.cat(labels)


def linear_probe(encoder, feature_dim, train_loader, val_loader,
                 num_classes, epochs=50, lr=0.1, device="cpu"):
    for p in encoder.parameters():
        p.requires_grad = False

    f_train, y_train = extract(encoder, train_loader, device)
    f_val, y_val = extract(encoder, val_loader, device)

    head = nn.Linear(feature_dim, num_classes).to(device)
    opt = SGD(head.parameters(), lr=lr, momentum=0.9, weight_decay=0)
    sched = CosineAnnealingLR(opt, T_max=epochs)

    ds = torch.utils.data.TensorDataset(f_train, y_train)
    train_iter = DataLoader(ds, batch_size=1024, shuffle=True)

    best_val = 0.0
    for ep in range(epochs):
        head.train()
        for x, y in train_iter:
            x, y = x.to(device), y.to(device)
            loss = F.cross_entropy(head(x), y)
            opt.zero_grad(); loss.backward(); opt.step()
        sched.step()

        head.eval()
        with torch.no_grad():
            acc = (head(f_val.to(device)).argmax(-1).cpu() == y_val).float().mean().item()
        best_val = max(best_val, acc)
    return best_val
```

## Informe

```
[linear probe]
  encoder:     <name + pretrain checkpoint>
  feature_dim: <int>
  epochs:      <int>
  best_val_top1: <float>
```

## Reglas

- Nunca actualices los pesos del codificador durante el linear-probe; eso sería un ajuste fino, no un probe.
- Precalcula las características una vez; reentrenar el codificador en cada época desperdicia 100x cómputo.
- Usa SGD con planificador coseno y sin decaimiento de pesos; Adam a veces rinde peor aquí.
- Barre las tasas de aprendizaje al menos una vez por familia de codificadores; el óptimo varía entre métodos de SSL.
