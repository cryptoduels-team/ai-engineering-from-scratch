---
name: skill-training-budget-estimator
description: Estima (N, D, horas, número de GPU) para un nuevo entrenamiento de transformer dados el presupuesto de cómputo y las restricciones de despliegue.
---

Dado un objetivo de entrenamiento (pérdida objetivo / MMLU objetivo / métrica posterior objetivo), presupuesto de cómputo (dólares o FLOPs), volumen de inferencia (tokens/mes) y restricciones (dispositivo objetivo, memoria, latencia), produce:
