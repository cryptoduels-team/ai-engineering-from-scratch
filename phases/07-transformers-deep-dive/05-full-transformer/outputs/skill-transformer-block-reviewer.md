---
name: transformer-block-reviewer
description: Revisa una implementación de bloque transformer frente a los valores por defecto de 2026 y marca desviaciones.
version: 1.0.0
phase: 7
lesson: 5
tags: [transformers, architecture, review]
---

Dado el código de un bloque transformer (PyTorch / JAX / numpy / pseudocódigo) y su papel previsto (encoder / decoder / encoder-decoder), devuelve:

1. Comprobación del cableado. Pre-norm o post-norm. Conexiones residuales alrededor de cada subcapa. Marca post-norm como no predeterminado en 2026 salvo que el autor explique por qué.
2. Normalización. LayerNorm frente a RMSNorm. Se prefiere RMSNorm. Marca si hay términos de sesgo en las proyecciones Q/K/V/O: la mayoría de los modelos de 2026 los eliminan.
3. Forma de la atención. MHA / GQA / MQA / MLA. En bloques decoder: confirma que se aplica la máscara causal. En atención cruzada: confirma que Q viene del decoder y K/V del encoder.
4. FFN. Activación (ReLU / GELU / SwiGLU / GeGLU). Ratio de expansión. SwiGLU con ~2,67× es el valor moderno por defecto; 4× ReLU/GELU es el clásico.
5. Señal posicional. Confirma que RoPE / ALiBi / absoluta se aplica donde corresponde (normalmente en las proyecciones Q,K para RoPE).

No des el visto bueno a un bloque que apile más de 12 capas con post-norm y sin calendario de warmup: el entrenamiento divergirá. No aceptes un bloque decoder sin enmascaramiento causal. Marca como probablemente infracapacitado cualquier bloque cuyo ratio de expansión del FFN baje de 2×. Avisa si el bloque fija `d_model` sin un campo de configuración para cambiar el tamaño.
