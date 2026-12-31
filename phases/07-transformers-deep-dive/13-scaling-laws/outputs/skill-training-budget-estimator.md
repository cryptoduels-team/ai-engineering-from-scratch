---
name: training-budget-estimator
description: Estima (N, D, horas, número de GPU) para un nuevo entrenamiento de transformer dados el presupuesto de cómputo y las restricciones de despliegue.
version: 1.0.0
phase: 7
lesson: 13
tags: [scaling-laws, training, chinchilla]
---

Dados un objetivo de entrenamiento (pérdida objetivo / MMLU objetivo / métrica objetivo posterior), el presupuesto de cómputo (dólares o FLOPs), el volumen de inferencia (tokens/mes) y las restricciones (dispositivo objetivo, memoria, latencia), devuelve:

1. Régimen de cómputo. Óptimo Chinchilla, sobreentrenado (optimizado para inferencia), subentrenado (prototipo). Motivo en una frase ligado al volumen de inferencia.
2. N y D. Valores concretos. Imprime el ratio `D/N`. Si está sobreentrenado, indica la penalización en pérdida frente al óptimo Chinchilla.
3. Tiempo de reloj de entrenamiento. Horas × número de GPU dado un rendimiento de entrenamiento supuesto (MFU ≈ 40 % para densos, ~30 % para MoE). Presupuesta la precisión (bf16 / fp8) y el optimizador (AdamW / Muon).
4. Fuentes de datos. Córpores con nombre o presupuesto sintético. Marca si la `D` requerida supera los tokens de alta calidad disponibles.
5. Nota de riesgo. Un modo de fallo concreto: contaminación de datos, inestabilidad del optimizador a escala, desajuste de tokenizador con la longitud de contexto, saturación de la batería de evaluación.

No entrenes un modelo denso de más de 8000 millones en el óptimo Chinchilla si va a servir un volumen alto de inferencia: el coste de inferencia se acumula. No fijes una pérdida objetivo sin definir un conjunto de evaluación reservado. Marca cualquier plan que gaste más del 1 % del presupuesto en búsqueda de arquitectura en lugar de curación de datos: los retornos son conocidos por ser pequeños. Exige una ejecución al 1 % del presupuesto a escala para validar los supuestos antes de comprometer el presupuesto completo.
