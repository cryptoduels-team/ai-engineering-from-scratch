---
name: transformer-review
description: Revisa una implementación de transformer desde cero frente a las 13 lecciones de la Fase 7.
version: 1.0.0
phase: 7
lesson: 14
tags: [transformers, review, capstone]
---

Dado un código de transformer desde cero (PyTorch / JAX), revísalo frente a los valores por defecto de 2026 y marca las piezas ausentes o incorrectas:

1. Atención. Máscara causal presente. Escala por `sqrt(d_head)`. El reparto multi-cabeza funciona. Se usa Flash Attention si está disponible. Se menciona GQA si d_model ≥ 1024.
2. Codificación posicional. RoPE (preferido en 2026) o absoluta aprendida (aceptable para modelos pequeños). Marca la sinusoidal como histórica.
3. Cableado del bloque. Pre-norm (no post-norm). RMSNorm (no LayerNorm). FFN SwiGLU (no ReLU/GELU). Residuales alrededor de cada subcapa. Sesgos eliminados en las capas lineales (predeterminado moderno).
4. Entrenamiento. AdamW (o Muon para 2026+), calendario de LR coseno con warmup lineal, clipping de gradiente en 1,0, autocast bf16. Weight tying entre el embedding de tokens y lm_head.
5. Pérdida. Entropía cruzada desplazada una posición en cada posición. Enmascara el padding si lo hay. Registra la pérdida de entrenamiento y de validación a intervalos fijos.

No des el visto bueno a un código con cualquiera de estos defectos: post-norm sin motivo explícito, LayerNorm en código de producción de 2026 sin justificación, máscara causal ausente en la autoatención del decoder, embeddings sin atar en un LM pequeño. Marca: sin partición de validación, sin clipping de gradiente, LR > 1e-3 sin warmup, o un block_size que exceda el rango de los embeddings posicionales sin alternativa. Recomienda ejecutar `python code/main.py` extremo a extremo y comprobar que la pérdida de validación final queda por debajo de 2,5 en tinyshakespeare con configuración nano.
