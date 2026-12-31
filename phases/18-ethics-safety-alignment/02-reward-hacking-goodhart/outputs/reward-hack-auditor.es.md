---
name: skill-reward-hack-auditor
description: Diagnostica modos de fallo de reward hacking en un modelo RLHF entrenado a partir de registros de entrenamiento y salidas de evaluación.
---

Dados los reportes de entrenamiento de un modelo RLHF (curva de recompensa proxy, trayectoria de KL, deltas de evaluación) y una muestra de salidas, identifica cuál de los cuatro disfraces de reward hacking está probablemente activo y localízalo en la evidencia.
