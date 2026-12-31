---
id: image-generation-compared
title: GANs, Diffusion and Flow Compared
code: GD
subtitle: GAN, DDPM, difusión latente, DiT con flujo rectificado, emparejamiento de flujo y VAR. Objetivos, pasos y código.
hue: 315
sources: phases/04-computer-vision/09-image-generation-gans, phases/04-computer-vision/10-image-generation-diffusion, phases/04-computer-vision/11-stable-diffusion, phases/04-computer-vision/23-diffusion-transformers-rectified-flow, phases/08-generative-ai/13-flow-matching-rectified-flows, phases/08-generative-ai/19-visual-autoregressive-var
source_hash: 45fc3bd2c684c3f5
---

## Costo de muestreo, lado a lado
type: comparison
from: phases/04-computer-vision/10-image-generation-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md

| Familia | Pasadas | Nota |
|---|---|---|
| GAN | una pasada | Rápido. Difícil de entrenar |
| DDPM | 1000 | Calendario beta lineal |
| DDIM | 50 | Determinista. Igual que DDPM |
| DPM-Solver++ 2M Karras | 20-30 | Valor por defecto en SD |
| Rectified flow (Euler) | 20-30 | SD3, FLUX, Z-Image |
| Schnell, Turbo, LCM | 1-4 | Destilado de uno de muchos pasos |
| VAR, K = 10 escalas | 10 pasadas | DiT necesita 28-50 en 256x256 |

## Objetivo de entrenamiento, lado a lado
type: comparison
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/10-image-generation-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md

| Familia | Objetivo | Pérdida |
|---|---|---|
| Discriminador GAN | P(real) | Entropía cruzada binaria entre datos reales y sintéticos |
| Generador GAN | `D(G(z))` | Alto es bueno. Forma no-saturante |
| DDPM | `epsilon_theta(x_t, t)` | MSE sobre el ruido verdadero |
| Rectified flow (4.23) | `epsilon - x0` | MSE sobre la velocidad |
| Flow matching (8.13) | `x1 - x0` | Aquí x1 es ruido, x0 son datos |
| VAR | Entropía cruzada | Códigos VQ de la siguiente escala |

## Usa X cuando
type: tips
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md

- **GAN**: tiempo real bajo 10 ms, transferencia de estilo, Pix2Pix o CycleGAN.
- **Difusión latente con SD 1.5**: ajuste fino de modelos abiertos con LoRA.
- **DiT + rectified flow**: lo más avanzado en texto a imagen; FLUX.1-schnell es el valor por defecto de código abierto.
- **Flow destilado (LCM-LoRA, schnell)**: bajo 1s, 1-4 pasos.
- **Flow matching**: audio, video y ciencia además de imágenes.
- **VAR**: ImageNet condicional a clase; menos pasadas, escalado estilo GPT.

## Tareas en el código
type: task-table
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/10-image-generation-diffusion/code/main.py, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/code/main.py, phases/08-generative-ai/19-visual-autoregressive-var/code/main.py

| Tarea | Código |
|---|---|
| GAN con spectral norm | `build_sn_discriminator()` |
| Calendario beta lineal | `linear_beta_schedule(T=1000)` |
| Muestreo DDPM | `sample_ddpm(model, schedule, shape)` |
| Muestreo DDIM | `sample_ddim(..., steps=50, eta=0.0)` |
| Paso rectified flow | `rectified_flow_train_step(model, x0, ...)` |
| Muestreo Euler | `rectified_flow_sample(model, shape, steps=20)` |
| Tokens VQ multi-escala | `tokenize_multiscale(img, codebooks)` |

## Llamadas a diffusers
type: task-table
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md

| Tarea | Código |
|---|---|
| SD texto a imagen | `guidance_scale=7.5, num_inference_steps=25` |
| Cambia el planificador | `DPMSolverMultistepScheduler.from_config(...)` |
| Imagen a imagen | `img2img(..., image=init_image, strength=0.6)` |
| Inpaint área blanca | `inpaint(..., mask_image=mask)` |
| Fusiona un LoRA | `pipe.fuse_lora(lora_scale=0.8)` |
| FLUX.1-schnell | `guidance_scale=0.0, num_inference_steps=4` |
| SD 3.5 Large | `guidance_scale=3.5, num_inference_steps=28` |

## DDPM contra rectified flow
type: annotated-code
lang: python
from: phases/04-computer-vision/10-image-generation-diffusion/code/main.py, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/code/main.py

```python
t = torch.randint(0, T, (bs,), device=device)   # DDPM: paso entero
x_t = q_sample(x0, t, noise, schedule)          # salto con fórmula cerrada
loss = F.mse_loss(pred, noise)                  # predice el ruido
t = torch.rand(n, device=device)                # RF: t en [0, 1]
x_t = (1 - t[:, None, None, None]) * x0 + t[:, None, None, None] * epsilon
target_v = epsilon - x0                         # velocidad, de los datos al ruido
loss = F.mse_loss(pred_v, target_v)
dt = 1.0 / steps                                # Euler, steps=20
for _ in range(steps):
    v = model(x, t)
    x = x - dt * v                              # avanza del ruido a los datos
    t = t - dt
```

## Un paso de entrenamiento de GAN
type: annotated-code
lang: python
from: phases/04-computer-vision/09-image-generation-gans/code/main.py, phases/04-computer-vision/09-image-generation-gans/docs/en.md

```python
opt_d.zero_grad()
d_real = D(real)
d_fake = D(G(z).detach())                    # sin gradiente hacia G
loss_d = (F.binary_cross_entropy_with_logits(d_real, torch.ones_like(d_real))
          + F.binary_cross_entropy_with_logits(d_fake, torch.zeros_like(d_fake)))
loss_d.backward()
opt_d.step()
opt_g.zero_grad()
d_fake = D(G(z))
loss_g = F.binary_cross_entropy_with_logits(d_fake, torch.ones_like(d_fake))  # no saturante
loss_g.backward()
opt_g.step()
opt_g = torch.optim.Adam(G.parameters(), lr=2e-4, betas=(0.5, 0.999))  # valor inicial de DCGAN
```

## Pipeline de Stable Diffusion
type: architecture
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md

```arch
node | txt | 1,1 | Prompt de texto | | client
node | te | 2,1 | Codificador de texto | CLIP-L o T5 | model
node | noise | 1,2 | Ruido | 4x64x64 | store
node | unet | 3,1 | UNet | cross-attention al texto | gpu
node | sched | 3,2 | Scheduler | DPM-Solver++, Euler | process
node | lat | 2,2 | Latente limpio | 4x64x64 | store
node | vae | 2,3 | Decodificador VAE | | model
node | img | 3,3 | Imagen | 512x512 RGB | client
edge | txt | te |
edge | te | unet | embedding
edge | noise | unet |
edge | unet | sched |
edge | sched | lat |
edge | lat | vae |
edge | vae | img |
```

## Fórmulas clave
type: concepts
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/10-image-generation-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md

- **Juego GAN**: $\min_G \max_D \; \mathbb{E}_x[\log D(x)] + \mathbb{E}_z[\log(1 - D(G(z)))]$
- **Salto DDPM**: $x_t = \sqrt{\bar{\alpha}_t} \, x_0 + \sqrt{1 - \bar{\alpha}_t} \, \epsilon$, con $\bar{\alpha}_t = \prod_{s=1}^{t} \alpha_s$
- **CFG**: $\epsilon = \epsilon_{\text{uncond}} + w \cdot (\epsilon_{\text{cond}} - \epsilon_{\text{uncond}})$
- **Rectified flow**: $x_t = (1 - t) \, x_0 + t \, \epsilon$ para $t \in [0, 1]$
- **CFG con velocidad**: $v_{\text{cfg}} = (1+w) v_{\text{cond}} - w v_{\text{uncond}}$
- **Ahorro latente**: (3*512*512)/(4*64*64) = 48x menos cómputo.

## Generación por siguiente escala de VAR
type: flow
from: phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/code/main.py

1. **Tokenizador**: VQ residual multi-escala. Entrena una vez y congélalo.
2. **Escala 1**: muestrea z_1 (1 token).
3. **Escala 2**: muestrea 4 tokens en paralelo, dado z_1.
4. **Escala 3**: muestrea 16 tokens en paralelo, dado z_1 y z_2.
5. **Decodificación**: suma los embeddings de cada escala tras ampliar su resolución. El decodificador del VAE genera la imagen.
6. **Corrida toy**: `SCALES = (1, 2, 4, 8)`, `CODEBOOK = 16`. 4 pasadas.

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/code/main.py, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Cae la variedad de muestras | Colapso de modos | Spectral norm o condicionamiento por etiqueta |
| D acierta ~100% | D domina y G pierde el gradiente | Reduce el tamaño y la tasa de aprendizaje de D |
| Ambas pérdidas oscilan, sin tendencia | G y D se alternan victorias | TTUR: D aprende 2-4x más rápido |
| Las muestras varían con el lote | BN usa estadísticas del lote | Llama a `G.eval()` antes de generar muestras |
| Artefactos pesados | Escala de guía demasiado alta | SD 7.5. Rectified flow 3.5-5 |

## Preguntas
type: qa
from: phases/04-computer-vision/10-image-generation-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md

- **¿Por qué la difusión es fácil de entrenar?** La pérdida es MSE; no hay juego adversarial.
- **¿Por qué rectified flow necesita menos pasos?** El camino está cerca de una línea recta.
- **¿Por qué VAR es rápido?** Una pasada hace todos los tokens de una escala; la longitud crece con el log de la escala.
- **¿Por qué FLUX.1-schnell usa guidance 0.0?** Fue entrenado sin CFG.
