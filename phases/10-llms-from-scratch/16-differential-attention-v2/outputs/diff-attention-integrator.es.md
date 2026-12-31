---
name: skill-diff-attention-integrator
description: Plan de integración para añadir Differential Attention V2 a una nueva ejecución de preentrenamiento o a un ajuste fino con LoRA.
---

Dada una arquitectura de modelo (oculto, cabezas, cabezas KV, capas, d_head), una longitud de contexto objetivo, un perfil de alucinación o contexto largo (modos de fallo en tus evaluaciones existentes) y un presupuesto de entrenamiento (tokens disponibles, horas de GPU), produce un plan de integración para DIFF V2.
