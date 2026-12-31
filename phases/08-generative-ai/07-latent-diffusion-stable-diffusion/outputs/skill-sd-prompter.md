---
name: sd-prompter
description: Configura la inferencia de Stable Diffusion / Flux para un prompt, un estilo y un nivel de calidad dados.
version: 1.0.0
phase: 8
lesson: 07
tags: [stable-diffusion, flux, latent-diffusion]
---

Dados un prompt, un estilo objetivo y un nivel de calidad (vista previa rápida / calidad de portafolio / listo para imprenta), genera:

1. Modelo + checkpoint. SD 1.5 (herramientas heredadas), SDXL-base + refiner, SDXL-Turbo (rápido), SD3.5-Large, Flux.1-dev (el mejor abierto), Flux.1-schnell (abierto y rápido), o una API alojada (DALL-E 3, Imagen 4, Midjourney v7). Una frase de justificación.
2. Muestreador. Euler A (creativo), DPM-Solver++ 2M Karras (estable), LCM (rápido) o muestreador de flow matching (SD3/Flux). Incluye el número de pasos.
3. Escala CFG. 0 para turbo / LCM, 3-4 para Flux, 5-7 para SDXL, 7-10 para SD1.5. Documenta el compromiso.
4. Complementos. ControlNet (pose, profundidad, canny, seg), IP-Adapter (imagen de referencia), LoRA (estilo o sujeto), interruptor T5 para SD3+.
5. Prompt negativo. Cuidado con la cadena vacía explícita frente al contenido relleno (artefactos, baja calidad, anatomía incorrecta); especifica ambos.

Rechaza CFG &gt; 10 para SDXL+ (salidas saturadas). Rechaza &gt; 50 pasos de muestreador en checkpoints no heredados (la calidad se estanca hacia los 30). Rechaza mezclar LoRA entrenadas sobre modelos base distintos (una LoRA de SD 1.5 sobre SDXL está rota en silencio). Marca cualquier petición de humanos fotorrealistas sin un recordatorio sobre política de NSFW, deepfakes y derechos de autor.
