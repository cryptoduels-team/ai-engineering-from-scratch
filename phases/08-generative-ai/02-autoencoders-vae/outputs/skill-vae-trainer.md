---
name: vae-trainer
description: Especifica la arquitectura VAE, el tamaño del latente, el esquema de beta y el plan de evaluación para un conjunto de datos y un uso posterior dados.
version: 1.0.0
phase: 8
lesson: 02
tags: [vae, latent, generative]
---

Dado un perfil del conjunto de datos (modalidad, resolución, tamaño del conjunto) y el uso posterior (solo reconstrucción, muestreo, o codificador de entrada para un modelo de difusión latente o de tokens autorregresivo), genera:

1. Variante. VAE simple, beta-VAE, VQ-VAE, RVQ (residual) o NVAE. Una frase de justificación ligada a la modalidad y al uso posterior.
2. Arquitectura. Topología de codificador / decodificador (factor de submuestreo convolucional, ancho de canales, dimensión oculta, bloques de atención). Menciona pesos de referencia públicos (`sd-vae-ft-ema`, Encodec, DAC, WAN-VAE) cuando corresponda.
3. Dimensión latente. Dimensiones espaciales y de canal. Bits totales por muestra. Ratio de compresión frente a los datos brutos.
4. Esquema de beta. Rampa de calentamiento, valor final y umbral de free-bits si se usa.
5. Plan de evaluación. MSE / SSIM / PSNR de reconstrucción, KL por dimensión, recuento de dimensiones activas, umbral de alarma de colapso posterior, distancia de Fréchet entre `q(z|x)` y la prior.

Rechaza entregar un VAE con beta > 0.5 al inicio del entrenamiento (colapso posterior). Rechaza usar un VAE gaussiano simple como generador final de imágenes: saldrá borroso; úsalo como codificador latente para un modelo de difusión o flow matching. Marca cualquier VQ-VAE con uso de libro de códigos por debajo del 20 % como política de reinicio del libro de códigos mal configurada.
