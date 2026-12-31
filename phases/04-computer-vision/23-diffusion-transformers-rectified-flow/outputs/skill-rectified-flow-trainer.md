---
name: skill-rectified-flow-trainer
description: Escribe un bucle completo de entrenamiento de flujo rectificado con DiT AdaLN y muestreo Euler
version: 1.0.0
phase: 4
lesson: 23
tags: [diffusion, rectified-flow, DiT, training]
---

# Entrenador de flujo rectificado

Produce un bucle de entrenamiento limpio y mínimo que entrenaría con éxito un DiT pequeño con flujo rectificado sobre cualquier conjunto de datos de tensores de imagen.

## Cuándo usarlo

- Reproducir el objetivo de entrenamiento de SD3 / FLUX a pequeña escala.
- Comparar flujo rectificado frente a DDPM sobre los mismos datos.
- Construir un modelo de flujo rectificado propio para un dominio no estándar (médico, satélite).

## Entradas

- `model`: un `nn.Module` que recibe `(x, t)` y devuelve una velocidad predicha.
- `dataset`: un iterable de imágenes limpias en el dominio del modelo.
- `optimizer`: AdamW con `lr=1e-4`, `weight_decay=0.01`, `betas=(0.9, 0.99)`.
- `scheduler`: coseno con calentamiento, 1000 pasos de calentamiento por defecto.

## Paso de entrenamiento

```python
def rectified_flow_train_step(model, x0, optimizer, device):
    model.train()
    x0 = x0.to(device)
    n = x0.size(0)
    t = torch.rand(n, device=device)                     # uniform in [0, 1]
    epsilon = torch.randn_like(x0)
    x_t = (1 - t[:, None, None, None]) * x0 + t[:, None, None, None] * epsilon
    target_v = epsilon - x0                              # velocity target
    pred_v = model(x_t, t)
    loss = F.mse_loss(pred_v, target_v)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
    return loss.item()
```

## Muestreo (Euler)

```python
@torch.no_grad()
def sample(model, shape, steps=20, device="cpu"):
    model.eval()
    x = torch.randn(shape, device=device)
    dt = 1.0 / steps
    t = torch.ones(shape[0], device=device)
    for _ in range(steps):
        v = model(x, t)
        x = x - dt * v
        t = t - dt
    return x
```

## Consejos

- Usa `t` uniforme con `torch.rand`; el muestreo ponderado tipo logit-normal o de estilo SD3 de `t` ayuda un poco pero no es necesario para empezar.
- La EMA de los pesos del modelo es práctica estándar; mantén `ema_model` con decaimiento 0.9999.
- Guía libre de clasificador para modelos condicionales: con probabilidad del 10 % sustituye el condicionamiento por una incrustación vacía/nula durante el entrenamiento; en inferencia mezcla `v_uncond + w * (v_cond - v_uncond)` con `w` en torno a 3-5.
- Para entrenamiento estilo LDM (FLUX, SD3), todo el bucle corre en el espacio latente de un VAE; el `x0` limpio de arriba es en realidad `VAE.encode(image)`.
- Convergencia típica en un conjunto de juguete de 32x32: 2000-5000 pasos. En entrenamiento latente real de SD3: cientos de miles.

## Informe

```
[rectified flow training]
  steps:        <int>
  final loss:   <float>
  ema decay:    <float>
  vae?:         yes | no
  cfg dropout:  <fraction>

[sampling]
  default steps: 20
  schnell / turbo target: 4
  full quality reference: 50+ (for comparison only)
```

## Reglas

- Nunca entrenes flujo rectificado con un objetivo de velocidad en espacio de imagen sobre datos RGB `uint8`; normaliza primero a media cero y varianza unitaria.
- Registra siempre la pérdida de entrenamiento por cubos de paso temporal; si los pasos tempranos (cerca de 0) tienen pérdida mayor que los tardíos (cerca de 1), probablemente la parametrización de la velocidad está mal cableada.
- No mezcles el objetivo de velocidad del flujo rectificado con el objetivo de ruido de DDPM en el mismo bucle de entrenamiento; elige uno.
- Usa entrenamiento bfloat16 en GPU Ampere+; float16 a veces produce gradientes NaN en flujo rectificado por la magnitud de la velocidad.
