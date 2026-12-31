---
name: skill-dcgan-scaffold
description: Implementa una DCGAN a partir de z_dim, image_size y num_channels. Incluye el bucle de entrenamiento y el código para guardar muestras.
version: 1.0.0
phase: 4
lesson: 9
tags: [computer-vision, gan, dcgan, scaffolding]
---

# Andamiaje DCGAN

Dados tres parámetros, emite un esqueleto de proyecto DCGAN ejecutable con la arquitectura dimensionada correctamente para la resolución de imagen objetivo.

## Cuándo usarlo

- Empezar un experimento generativo nuevo sobre un conjunto de datos pequeño.
- Enseñar los fundamentos de DCGAN con un ejemplo mínimo funcional.
- Prototipar GAN condicionales (la inyección de etiquetas ocurre en el mismo andamiaje).

## Entradas

- `image_size`: uno de 32, 64, 128 (debe ser una potencia de dos).
- `num_channels`: 1 (escala de grises) o 3 (RGB).
- `z_dim`: normalmente 64 o 128.
- `with_spectral_norm`: sí | no; por defecto sí.

## Dimensionamiento de la arquitectura

El número de bloques convolucionales transpuestos en G y de bloques convolucionales con stride en D depende de `image_size`:

| image_size | bloques G | bloques D |
|------------|----------|----------|
| 32         | 4        | 4        |
| 64         | 5        | 5        |
| 128        | 6        | 6        |

Cada bloque adicional duplica (G) o reduce a la mitad (D) la dimensión espacial. El recuento de características empieza en 32 y escala con `feat_base * 2^block_index`.

## Archivos de salida

- `model.py`: clases Generator + Discriminator
- `train.py`: bucle de entrenamiento, pérdida, configuración del optimizador
- `sample.py`: guardador de la rejilla de muestras
- `config.json`: hiperparámetros
- `README.md`: inicio rápido de 10 líneas

## Informe

```
[scaffold]
  image_size:       <int>
  num_channels:     <int>
  z_dim:            <int>
  spectral_norm:    yes | no

[arch]
  G blocks:         <N>, channels: [list]
  D blocks:         <N>, channels: [list]
  G params (est):   <N>
  D params (est):   <N>

[training defaults]
  optimizer:   Adam(lr=2e-4, betas=(0.5, 0.999))
  batch_size:  64
  epochs:      50
  sample_every: 1 epoch

[files written]
  - model.py
  - train.py
  - sample.py
  - config.json
  - README.md
```

## Reglas

- Usa siempre `nn.Tanh()` en la salida de G y escala los datos a [-1, 1] durante el entrenamiento.
- Usa siempre `LeakyReLU(0.2)` en D.
- Cuando `with_spectral_norm == sí`, envuelve cada convolución de D con `spectral_norm()` y quita BatchNorm de D. Mantén BatchNorm en G.
- Nunca emitas un andamiaje para image_size > 128: DCGAN se vuelve inestable por encima de eso; señala al usuario StyleGAN o un modelo de difusión.
