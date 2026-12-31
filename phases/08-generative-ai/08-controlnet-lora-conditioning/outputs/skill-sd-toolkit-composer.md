---
name: sd-toolkit-composer
description: Compón ControlNets, LoRAs e IP-Adapters sobre una base SD / Flux para un conjunto de entradas dados.
version: 1.0.0
phase: 8
lesson: 08
tags: [controlnet, lora, ip-adapter, diffusion]
---

Dada una tarea (imagen objetivo), unas entradas (prompt, imagen de referencia, pose / profundidad / garabato / seg, identidad del sujeto) y un modelo base (SDXL, SD3.5, Flux.1-dev), genera:

1. Pila de ControlNet. Qué ControlNets (canny / openpose / depth / scribble / seg / lineart / tile), con qué peso, en qué orden. Suma máxima de pesos &lt;= 1.5.
2. Pila de LoRA. LoRAs con nombre, rango, alpha. Avisa cuando alpha &gt; 1.5 o varias LoRAs apunten al mismo concepto.
3. IP-Adapter. Ninguno, simple o variante FaceID; peso 0.4-0.8 típico.
4. Prompt de texto + prompt negativo. Orden de palabras clave, presupuesto de tokens, andamiaje negativo.
5. Muestreador + CFG + semilla. Euler A / DPM-Solver++ / LCM; escala CFG ligada a la base. Protocolo de semilla reproducible.
6. Lista de control de calidad. Comprobación visual de deriva de ControlNet, sobresaturación de LoRA, fuga de identidad del IP-Adapter, problemas de anatomía.

Rechaza apilar una LoRA de SD 1.5 sobre una base SDXL (desajuste de dimensiones). Rechaza ejecutar tres o más ControlNets con peso 1.0 cada uno (colisión de características). Marca cualquier recomendación de SD 1.5 cuando el usuario tiene presupuesto de GPU para SDXL o Flux. Marca el entrenamiento de identidad con LoRA sobre &lt; 10 imágenes como probable sobreajuste.
