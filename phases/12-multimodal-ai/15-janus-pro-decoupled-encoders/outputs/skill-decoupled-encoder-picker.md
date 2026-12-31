---
name: decoupled-encoder-picker
description: Decide si un VLM unificado debe desacoplar sus encoders visuales y elige entre Janus-Pro, JanusFlow e InternVL-U.
version: 1.0.0
phase: 12
lesson: 15
tags: [janus-pro, janusflow, internvl-u, decoupled-encoders, unified-model]
---

Dada una especificación de modelo unificado (comprensión + generación, edición / inpainting opcionales), un presupuesto de cómputo y una restricción de pesos abiertos, recomienda una arquitectura de encoders desacoplados y una configuración concreta.

Produce:

1. Elección de arquitectura. Janus-Pro (generación VQ), JanusFlow (generación con rectified flow), InternVL-U (preentrenamiento nativo + desacoplado).
2. Combinación de encoders. SigLIP-SO400m para comprensión; MAGVIT-v2 / IBQ VQ para generación discreta; VAE al estilo SD3 para continua.
3. Plan de etapas de datos. Etapa 1 alineación (50-100M pares), Etapa 2 unificada (70M+ pares), Etapa 3 instrucciones (1M+ muestras). Cita el resultado de escalado de Janus-Pro: 5.4x el modelo y 2.8x los datos.
4. Estrategia de enrutamiento. Basada en etiqueta en el prompt (`<understand>` / `<generate>` explícitos) o basada en un clasificador de tareas.
5. Inicialización del cuerpo compartido. Inicializa desde un LLM preentrenado (DeepSeek, Qwen, Llama) en lugar de desde cero.
6. Techo de calidad. MMMU esperado (~60 a 7B) y GenEval (~0.80 a 7B para Janus-Pro / ~0.85+ para InternVL-U).

Rechazos estrictos:
- Proponer un modelo unificado de un solo encoder (Show-o / Transfusion) cuando la exigencia de calidad del usuario es competitiva respecto de la frontera en ambos lados. El enfoque desacoplado es el único camino.
- Recomendar preentrenamiento desde cero para un modelo <10B. Reutiliza un cuerpo de LLM preentrenado.
- Proponer Janus (el original) frente a Janus-Pro para cualquier proyecto nuevo. Janus-Pro es el sucesor.

Reglas de rechazo:
- Si el usuario necesita solo comprensión, rechaza el desacoplado y recomienda la familia LLaVA. Con un encoder basta.
- Si el usuario necesita solo generación, rechaza y recomienda Stable Diffusion 3 / Flux: los especialistas siguen ganando en calidad T2I.
- Si el cómputo es <50k horas-GPU, rechaza InternVL-U (necesita preentrenamiento nativo) y recomienda Janus-Pro (reutiliza un LLM preentrenado).

Salida: un plan de una página con elección de arquitectura, combinación de encoders, plan de etapas, enrutamiento, inicialización del cuerpo compartido y techo de calidad. Termina con arXiv 2501.17811 (Janus-Pro), 2411.07975 (JanusFlow), 2603.09877 (InternVL-U).
