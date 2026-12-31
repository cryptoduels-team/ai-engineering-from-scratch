---
name: skill-lora-training-setup
description: Escribe una configuración completa de entrenamiento LoRA para un conjunto de datos propio, incluidas leyendas, rango, tamaño de lote y tasa de aprendizaje
version: 1.0.0
phase: 4
lesson: 11
tags: [computer-vision, stable-diffusion, lora, fine-tuning]
---

# Configuración de entrenamiento LoRA

Convierte una descripción del intento de ajuste en una configuración de entrenamiento concreta lista para pasar a `diffusers` o `kohya_ss`.

## Cuándo usarlo

- Entrenar una LoRA para un sujeto (persona, objeto, personaje), un estilo (artista, marca) o un concepto (pose, iluminación).
- Ampliar una LoRA existente con más datos.
- Depurar una ejecución de LoRA cuya salida se queda corta o se sobreajusta a las imágenes de entrenamiento.

## Entradas

- `purpose`: subject | style | concept
- `num_images`: cuántas imágenes de entrenamiento hay disponibles
- `base_model`: SD 1.5 | SDXL | SD3 | FLUX
- `gpu_vram_gb`: 8 | 12 | 16 | 24 | 48+
- `caption_source`: manual | BLIP2-generated | dataset-native

## Selector de rango

| Purpose | Rank | Alpha |
|---------|------|-------|
| Subject | 8-16 | rank |
| Style | 16-32 | rank * 2 |
| Concept | 32-64 | rank |

Un rango mayor = más capacidad y más riesgo de sobreajuste en conjuntos pequeños. Alpha escala la fuerza del efecto de la LoRA; `alpha == rank` es el valor por defecto seguro. Los estilos son la excepción documentada: `alpha == rank * 2` da un empuje de estilo más fuerte a cambio de hornear el estilo demasiado: úsalo solo cuando la fidelidad al sujeto no sea el objetivo.

## Objetivo de pasos de entrenamiento

- `subject` con 5-20 imágenes: 500-1500 pasos.
- `style` con 30-100 imágenes: 1500-4000 pasos.
- `concept` con 100+ imágenes: 4000-10000 pasos.

Pasarse es bajo tu riesgo: una LoRA que ha memorizado sus imágenes de entrenamiento no puede generalizar.

## Tasa de aprendizaje

- LoRA del codificador de texto: `1e-4` para SD 1.5, `5e-5` para SDXL.
- LoRA de la U-Net: `1e-4` para SD 1.5, `1e-4` para SDXL.
- FLUX / SD3: `5e-5` para el transformer, codificadores de texto normalmente congelados.
- Reduce a la mitad la LR cuando `num_images < 15` (subject) o cuando entrenes más de 3000 pasos; tanto los conjuntos diminutos como las ejecuciones largas se benefician de una actualización más suave.

## Planificador

- `cosine_with_warmup` (por defecto): calentamiento durante el primer 5-10 % de los pasos, luego decaimiento coseno. Úsalo cuando `steps >= 1000`; la cola de decaimiento da muestras finales más nítidas.
- `constant`: úsalo solo en ejecuciones muy cortas (`steps < 500`) o al reanudar una LoRA anterior en la que quieras conservar las características ya aprendidas sin volver a recalentar.

## Formato de leyendas

- Subject: antepone un token activador único ("mipersona") a cada leyenda. Mantén el token activador raro para que no sobrescriba conceptos existentes. Evita palabras reales y nombres comunes.
- Style: añade una etiqueta de estilo única al final de cada leyenda ("...in mystyle style"). Trata la etiqueta misma como un token activador raro: `mystyle`, no `impressionism`, que ya mapea a un concepto real.
- Concept: describe el concepto en cada leyenda; sin token activador. El propio concepto (p. ej., "plano en contrapicado") es el ancla.

## Configuración de salida

```yaml
model:
  base: <base_model HF id>
  precision: fp16 | bf16

lora:
  rank: <int>
  alpha: <int>
  targets: unet.cross_attention  # and/or unet.to_q, to_k, to_v, to_out

training:
  steps:          <int>
  batch_size:     <int, tuned to gpu_vram_gb>
  grad_accum:     <int, usually 1 on >=16 GB, 4 on <=12 GB>
  learning_rate:  <float>
  optimizer:      AdamW8bit | AdamW
  scheduler:      cosine_with_warmup | constant
  warmup_steps:   <int>
  save_every:     <int>

data:
  images_dir:     <path>
  caption_source: <manual | BLIP2 | native>
  trigger_token:   <string if purpose==subject>
  resolution:      <512 for SD 1.5, 1024 for SDXL>
  aspect_ratio_bucketing: true
  augmentation:
    flip:          true
    color_jitter:  false

validation:
  prompts:
    - "<trigger> ...test prompt..."
    - "<trigger> in a different scene"
  every_steps: 250
```

## Informe

```
[lora setup]
  purpose:   <subject|style|concept>
  base:      <model>
  rank:      <int>
  steps:     <int>
  batch:     <int>   grad_accum: <int>
  lr:        <float>
  vram est.: <float> GB
```

## Reglas

- Nunca recomiendes `rank > 64`; por encima de eso la LoRA se convierte en un ajuste fino en miniatura y pierde su naturaleza de "adaptador".
- Para `num_images < 5`, avisa con firmeza: las LoRA de identidad con 1-3 imágenes se sobreajustan siempre.
- Para `gpu_vram_gb < 12`, exige AdamW8bit y checkpointing de gradiente.
- Si `base_model == FLUX` y `gpu_vram_gb < 24`, dirige a la variante `schnell` y anota que el entrenamiento es más lento.
- Nunca omitas los prompts de validación; una LoRA sin rejillas de muestras es imposible de evaluar.
