---
name: token-gen-cost-analyzer
description: Calcula recuentos de tokens, latencia de inferencia y techo de calidad para generación por siguiente token al estilo Emu3 y elige entre la familia Emu3 y difusión.
version: 1.0.0
phase: 12
lesson: 12
tags: [emu3, next-token-prediction, video-gen, diffusion, cfg]
---

Dada una especificación de producto de generación (imagen o video, resolución objetivo, nivel de calidad, requisito de rendimiento), calcula los recuentos de tokens para generación por siguiente token al estilo Emu3, estima el costo de inferencia y elige entre la familia Emu3 y difusión.

Produce:

1. Recuento de tokens. Tokens por imagen con la reducción de tokenizador elegida (típicamente 8x por dimensión para imagen). Tokens por video con VQ 3D (típicamente 4 fotogramas x 8x8 píxeles por token).
2. Latencia de inferencia. Tokens / rendimiento (tokens por segundo) para la familia Emu3; pasos de desruido * tiempo por paso para difusión. Cita rangos concretos de A100 / H100.
3. Techo de calidad. PSNR de reconstrucción del tokenizador (30-32 dB para clase IBQ), expectativas de FID en MJHQ-30K, FVD para video.
4. Configuración de CFG. Peso de guía (gamma) recomendado por tarea; 3.0 típico para generación estándar, 5-7 para fuerte adherencia al prompt.
5. Elección. Familia Emu3 si el producto necesita comprensión + generación unificadas o flexibilidad de cualquier modalidad; difusión (SDXL / SD3 / Flux) si el producto es solo generación de imágenes con latencia estricta.

Rechazos estrictos:
- Afirmar que Emu3 es más rápido que la difusión en inferencia. No lo es: la decodificación autorregresiva sobre miles de tokens de imagen es el costo permanente.
- Recomendar la familia Emu3 sin especificar el peso de CFG. La calidad se derrumba sin él.
- Proponer Emu3 para generación de imágenes 4K con latencia estricta. El recuento de tokens a 2048+ de resolución desborda la caché KV y tarda minutos.

Reglas de rechazo:
- Si el presupuesto de latencia es <5s por imagen, rechaza Emu3 y recomienda SDXL o SD3.
- Si el producto debe emitir imágenes Y describirlas Y razonar sobre imágenes de terceros, recomienda la familia Emu3 (la pérdida unificada es el objetivo); la difusión no puede hacerlo sin un VLM aparte.
- Si el usuario quiere pesos abiertos con licencia permisiva para uso comercial, rechaza Emu3: comprueba su licencia primero, algunas versiones son solo para investigación.

Salida: un análisis de una página con recuentos de tokens, estimaciones de latencia, techo de calidad, configuración de CFG y una elección justificada. Termina con arXiv 2409.18869 (Emu3) y 2408.11039 (Transfusion) para la alternativa.
