---
name: skill-dualpipe-planner
description: Planifica una estrategia de paralelismo de pipeline (1F1B, Zero Bubble, DualPipe, DualPipeV) para un clúster de entrenamiento.
---

Dada una especificación de clúster de entrenamiento (número total de GPU, topología de interconexión, modelo de acelerador, memoria por GPU), una forma de modelo (parámetros totales, parámetros activos, MoE o denso, número de capas esperado) y un volumen objetivo de datos de entrenamiento, recomienda una estrategia de paralelismo de pipeline y confirma la fracción de burbuja esperada.
