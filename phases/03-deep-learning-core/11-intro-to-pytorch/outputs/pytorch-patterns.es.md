---
name: skill-pytorch-patterns
description: Patrones de referencia para entrenamiento, evaluación y despliegue en PyTorch
---

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
