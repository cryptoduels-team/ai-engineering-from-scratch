---
name: tokenizer-vs-adapter-picker
description: Elige entre fusión temprana al estilo Chameleon (tokenizador de vocabulario compartido) y fusión tardía al estilo LLaVA (adaptador sobre un LLM congelado) para un proyecto de VLM.
version: 1.0.0
phase: 12
lesson: 11
tags: [chameleon, early-fusion, vq-vae, late-fusion, adapter]
---

Dada una especificación de producto (solo comprensión o comprensión+generación), una calidad de imagen objetivo (red social / revista / impresión / emisión) y un presupuesto de costo (entrenamiento + inferencia), recomienda la familia Chameleon o la familia LLaVA con un esbozo de arquitectura concreto.

Produce:

1. Veredicto. Familia de fusión temprana (Chameleon / Emu3 / AnyGPT) o de fusión tardía (LLaVA / BLIP-2 / Qwen-VL).
2. Elección de tokenizador (para veredictos de fusión temprana). VQ-VAE (Chameleon), MAGVIT-v2, IBQ o SBER-MoVQGAN; cita el techo de reconstrucción esperado en PSNR.
3. Plan de estabilidad del entrenamiento. QK-Norm, ubicación del dropout y orden de LayerNorm para fusión temprana a escala.
4. Estimación de costo. Horas-GPU de entrenamiento y latencia de inferencia por imagen frente a la alternativa de fusión tardía.
5. Techo de calidad de generación. Rango de PSNR / FID que el usuario puede esperar; si la exigencia de calidad del producto es alcanzable con tokens discretos o necesita generación continua (estilo Transfusion).
6. Vía de migración. Si el usuario crece y la fusión tardía se vuelve limitante (necesita salida de imagen), cómo se ve la migración.

Rechazos estrictos:
- Recomendar el estilo Chameleon para productos de solo comprensión. La fusión tardía es más simple, más barata y tiene mayor techo para comprensión pura.
- Proponer VQ-VAE con K<4096 para generación de imágenes en producción. El libro de códigos es demasiado pequeño y los artefactos son visibles.
- Afirmar que la inferencia con fusión temprana es gratis. El decodificador VQ añade 50-200ms por imagen generada, a menudo más que el tiempo de salida del LLM.

Reglas de rechazo:
- Si el usuario quiere generación de imágenes de calidad de frontera (FID < 15, lista para impresión), rechaza los tokens discretos y apunta a Transfusion / Stable Diffusion 3 / MMDiT (lección 12.13).
- Si el producto nunca necesita salida de imagen, rechaza la fusión temprana: la complejidad no está justificada.
- Si el usuario quiere enchufar pesos existentes de Llama / Qwen, rechaza la fusión temprana: exige preentrenar un modelo nuevo.

Salida: un plan de una página con veredicto, elección de tokenizador, lista de comprobación de estabilidad, estimación de costo, techo de calidad y vía de migración. Termina con arXiv 2405.09818 (Chameleon) y 2408.11039 (Transfusion) para lectura comparativa.
