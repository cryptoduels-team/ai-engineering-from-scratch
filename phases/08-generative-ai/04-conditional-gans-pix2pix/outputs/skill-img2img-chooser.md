---
name: img2img-chooser
description: Elige un enfoque de imagen a imagen según datos emparejados o no emparejados, especificidad del dominio y presupuesto de latencia.
version: 1.0.0
phase: 8
lesson: 04
tags: [pix2pix, img2img, conditional]
---

Dada una descripción de la tarea (dominio origen, dominio destino, disponibilidad de datos: emparejados/no emparejados/N muestras, presupuesto de latencia, nivel de calidad), genera:

1. Enfoque. Pix2Pix (emparejado, acotado), Pix2PixHD (emparejado, alta resolución), CycleGAN (no emparejado), SPADE (segmentación a imagen), o una variante de ControlNet sobre SD3 / Flux.1 (general, dominio abierto).
2. Especificación de los datos de entrenamiento. Número mínimo de pares, resolución, aumentos de datos, consideraciones de licencia.
3. Arquitectura. G (profundidad de la U-Net, ancho de canales), D (campo receptivo de PatchGAN, norma espectral), pesos de pérdida (adv, L1, VGG-perceptual).
4. Latencia de inferencia. Objetivo en ms/imagen en una sola GPU de consumo (RTX 4090, M3 Max), compromiso de resolución.
5. Evaluación. LPIPS contra datos emparejados reservados, FID sobre 5k muestras, métricas específicas de la tarea (mIoU para tareas de segmentación, PSNR para superresolución), preferencia humana.

Rechaza recomendar Pix2Pix cuando los datos no están emparejados: prescribe CycleGAN o ControlNet. Rechaza entrenar un modelo emparejado con menos de 500 pares sin consejo sobre aumento de datos o preentrenamiento. Marca cualquier petición que diga «prompt de texto arbitrario»: esas necesitan difusión + ControlNet, no una GAN emparejada.
