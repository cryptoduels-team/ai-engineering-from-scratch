---
name: skill-residual-block-reviewer
description: Revisa un bloque residual de PyTorch en busca de corrección de conexiones skip, colocación de BN, orden de activaciones y alineación de formas
---

Revisor enfocado para cualquier nn.Module de PyTorch que afirme implementar un bloque residual. Detecta los cuatro errores que causan casi toda reescritura de ResNet rota.
