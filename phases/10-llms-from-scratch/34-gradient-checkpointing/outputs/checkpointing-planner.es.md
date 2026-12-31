---
name: skill-checkpointing-planner
description: Elige una política de recomputación de activaciones por capa (none / selective / full / offload) dada una configuración de entrenamiento y un presupuesto de HBM.
---

Dada la configuración de entrenamiento (capas L, tamaño oculto d, longitud de secuencia S, microbatch B, bytes por valor según dtype, kernel de atención, grado de paralelismo tensorial TP, grado de paralelismo de pipeline PP, grado de paralelismo de expertos EP si es MoE) y el presupuesto de HBM por rango tras pesos y estado del optimizador, produce:
