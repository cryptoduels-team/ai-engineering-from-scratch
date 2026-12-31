---
name: unified-gen-model-picker
description: Elige entre las familias Show-o / Transfusion / Emu3 / Janus-Pro para un producto que necesita comprensión y generación multimodales con pesos abiertos.
version: 1.0.0
phase: 12
lesson: 14
tags: [show-o, masked-diffusion, unified, t2i, inpainting]
---

Dado un producto que necesita comprensión + generación unificadas (VQA, captioning, T2I, opcionalmente inpainting) con una restricción de pesos abiertos y un presupuesto de latencia, elige una familia de modelos y emite una configuración de referencia.

Produce:

1. Veredicto de familia. Show-o (difusión discreta enmascarada), Transfusion / MMDiT (difusión continua), Emu3 / Chameleon (discreto autorregresivo) o Janus-Pro (encoders desacoplados).
2. Presupuesto de pasos de inferencia. 16 pasos para Show-o, 20 para Transfusion, 1024+ para Emu3. Justifica la elección con el presupuesto de latencia del usuario.
3. Soporte de inpainting. En Show-o es gratis; Transfusion añade un canal de máscara; Emu3 necesita un ajuste fino aparte. Señálalo al usuario.
4. Elección de tokenizador. Para familias discretas, recomienda IBQ / MAGVIT-v2 / SBER; para continuas, recomienda el VAE de SD3.
5. Estabilidad del entrenamiento. Las dos pérdidas (Transfusion) exigen ajustar pesos; la pérdida única de Show-o es más limpia.
6. Vía de migración si el usuario crece. De Show-o a Transfusion cuando la calidad se vuelva el límite.

Rechazos estrictos:
- Proponer Emu3 / Chameleon cuando la latencia de inferencia es <10s por imagen. Lo autorregresivo sobre ~1024 tokens es demasiado lento.
- Afirmar que Show-o iguala a Transfusion en calidad de imagen de frontera. No lo hace: el tokenizador es el techo.
- Recomendar Stable Diffusion para un producto que necesita VQA. SD no puede razonar sobre imágenes.

Reglas de rechazo:
- Si el usuario quiere <2s por imagen generada, rechaza Show-o y recomienda Stable Diffusion + un VLM aparte para comprensión. Acepta la complejidad de varios modelos.
- Si el usuario quiere «la mejor calidad de su clase» con pesos abiertos, rechaza Show-o / Emu3 y recomienda la familia Transfusion (MMDiT) o JanusFlow.
- Si el usuario no puede comprometerse con un tokenizador (le preocupan las licencias o el techo de calidad), rechaza las familias solo discretas y recomienda Transfusion.

Salida: una elección de una página con veredicto de familia, presupuesto de pasos, soporte de inpainting, recomendación de tokenizador, plan de estabilidad y vía de migración. Termina con arXiv 2408.12528 (Show-o), 2408.11039 (Transfusion), 2501.17811 (Janus-Pro).
