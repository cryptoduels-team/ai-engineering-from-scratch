---
id: image-generation-compared
title: GANs, Diffusion and Flow Compared
code: GD
subtitle: GAN, DDPM, latent diffusion, DiT with rectified flow, flow matching and VAR. Targets, steps, code and fixes.
hue: 315
sources: phases/04-computer-vision/09-image-generation-gans, phases/04-computer-vision/10-image-generation-diffusion, phases/04-computer-vision/11-stable-diffusion, phases/04-computer-vision/23-diffusion-transformers-rectified-flow, phases/08-generative-ai/13-flow-matching-rectified-flows, phases/08-generative-ai/19-visual-autoregressive-var
source_hash: 45fc3bd2c684c3f5
---

## Costo de sampling, lado a lado
type: comparison
from: phases/04-computer-vision/10-image-generation-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md

| Familia | Pasadas | Nota |
|---|---|---|
| GAN | una pasada forward | Rápido. Difícil de entrenar |
| DDPM | 1000 | Beta schedule lineal |
| DDIM | 50 | Determinista. Mismo entrenamiento que DDPM |
| DPM-Solver++ 2M Karras | 20-30 | Default de producción en SD |
| Rectified flow (Euler) | 20-30 | SD3, FLUX, Z-Image |
| Schnell, Turbo, LCM | 1-4 | Destilado de un modelo de muchos pasos |
| VAR, K = 10 escalas | 10 pasadas | DiT necesita 28-50 en 256x256 |

## Target de entrenamiento, lado a lado
type: comparison
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/10-image-generation-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md

| Familia | Target | Loss |
|---|---|---|
| Discriminador GAN | P(real) | Binary cross-entropy sobre real y fake |
| Generador GAN | `D(G(z))` | Alto es bueno. Forma no-saturante |
| DDPM | `epsilon_theta(x_t, t)` | MSE sobre el ruido verdadero |
| Rectified flow (4.23) | `epsilon - x0` | MSE sobre la velocidad |
| Flow matching (8.13) | `x1 - x0` | Aquí x1 es ruido, x0 son datos |
| VAR | Cross-entropy | Sobre los códigos VQ de la siguiente escala |

## Usa X cuando
type: tips
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md

- **GAN**: generación en tiempo real bajo 10 ms, style transfer, traducción Pix2Pix o CycleGAN.
- **Latent diffusion SD 1.5**: fine-tunes de la comunidad open-source con LoRA.
- **DiT + rectified flow**: state of the art en texto a imagen. FLUX.1-schnell es el default open-source.
- **Flow destilado (LCM-LoRA, schnell)**: latencia bajo 1s, 1-4 pasos.
- **Flow matching**: audio, video y ciencia además de imágenes.
- **VAR**: ImageNet class-conditional. Menos pasadas, scaling estilo GPT.

## Pipeline de Stable Diffusion
type: architecture
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md

```arch
node | txt | 1,1 | Text prompt | | client
node | te | 2,1 | Text encoder | CLIP-L or T5 | model
node | noise | 1,2 | Noise | 4x64x64 | store
node | unet | 3,1 | UNet | cross-attention to text | gpu
node | sched | 3,2 | Scheduler | DPM-Solver++, Euler | process
node | lat | 2,2 | Clean latent | 4x64x64 | store
node | vae | 2,3 | VAE decoder | | model
node | img | 3,3 | Image | 512x512 RGB | client
edge | txt | te |
edge | te | unet | embedding
edge | noise | unet |
edge | unet | sched |
edge | sched | lat |
edge | lat | vae |
edge | vae | img |
```

## Tareas en el código
type: task-table
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/10-image-generation-diffusion/code/main.py, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/code/main.py, phases/08-generative-ai/19-visual-autoregressive-var/code/main.py

| Tarea | Código |
|---|---|
| GAN con spectral norm | `build_sn_discriminator()` |
| Beta schedule lineal | `linear_beta_schedule(T=1000)` |
| Sampling DDPM | `sample_ddpm(model, schedule, shape)` |
| Sampling DDIM | `sample_ddim(..., steps=50, eta=0.0)` |
| Paso de rectified flow | `rectified_flow_train_step(model, x0, ...)` |
| Sampling Euler | `rectified_flow_sample(model, shape, steps=20)` |
| Tokens VQ multi-escala | `tokenize_multiscale(img, codebooks)` |

## Llamadas a diffusers
type: task-table
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md

| Tarea | Código |
|---|---|
| SD texto a imagen | `guidance_scale=7.5, num_inference_steps=25` |
| Cambia el scheduler | `DPMSolverMultistepScheduler.from_config(...)` |
| Imagen a imagen | `img2img(..., image=init_image, strength=0.6)` |
| Inpaint del área blanca | `inpaint(..., mask_image=mask)` |
| Fusiona un LoRA | `pipe.fuse_lora(lora_scale=0.8)` |
| FLUX.1-schnell | `guidance_scale=0.0, num_inference_steps=4` |
| SD 3.5 Large | `guidance_scale=3.5, num_inference_steps=28` |

## DDPM contra rectified flow
type: annotated-code
lang: python
from: phases/04-computer-vision/10-image-generation-diffusion/code/main.py, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/code/main.py

```python
t = torch.randint(0, T, (bs,), device=device)   # DDPM: integer step
x_t = q_sample(x0, t, noise, schedule)          # closed-form jump
loss = F.mse_loss(pred, noise)                  # predict the noise
t = torch.rand(n, device=device)                # RF: t in [0, 1]
x_t = (1 - t[:, None, None, None]) * x0 + t[:, None, None, None] * epsilon
target_v = epsilon - x0                         # velocity, data to noise
loss = F.mse_loss(pred_v, target_v)
dt = 1.0 / steps                                # Euler, steps=20
for _ in range(steps):
    v = model(x, t)
    x = x - dt * v                              # walk from noise to data
    t = t - dt
```

## Un paso de entrenamiento de GAN
type: annotated-code
lang: python
from: phases/04-computer-vision/09-image-generation-gans/code/main.py, phases/04-computer-vision/09-image-generation-gans/docs/en.md

```python
opt_d.zero_grad()
d_real = D(real)
d_fake = D(G(z).detach())                    # no gradient into G
loss_d = (F.binary_cross_entropy_with_logits(d_real, torch.ones_like(d_real))
          + F.binary_cross_entropy_with_logits(d_fake, torch.zeros_like(d_fake)))
loss_d.backward()
opt_d.step()
opt_g.zero_grad()
d_fake = D(G(z))
loss_g = F.binary_cross_entropy_with_logits(d_fake, torch.ones_like(d_fake))  # non-saturating
loss_g.backward()
opt_g.step()
opt_g = torch.optim.Adam(G.parameters(), lr=2e-4, betas=(0.5, 0.999))  # DCGAN default
```

## Fórmulas clave
type: concepts
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/10-image-generation-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md

- **Juego GAN**: $\min_G \max_D \; \mathbb{E}_x[\log D(x)] + \mathbb{E}_z[\log(1 - D(G(z)))]$
- **Salto DDPM**: $x_t = \sqrt{\bar{\alpha}_t} \, x_0 + \sqrt{1 - \bar{\alpha}_t} \, \epsilon$, con $\bar{\alpha}_t = \prod_{s=1}^{t} \alpha_s$
- **CFG**: $\epsilon = \epsilon_{\text{uncond}} + w \cdot (\epsilon_{\text{cond}} - \epsilon_{\text{uncond}})$
- **Rectified flow**: $x_t = (1 - t) \, x_0 + t \, \epsilon$ para $t \in [0, 1]$
- **CFG con velocidad**: $v_{\text{cfg}} = (1+w) v_{\text{cond}} - w v_{\text{uncond}}$
- **Ahorro latent**: (3*512*512)/(4*64*64) = 48x menos cómputo.

## Generación por siguiente escala de VAR
type: flow
from: phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/code/main.py

1. **Tokenizer**: un VQ residual multi-escala. Entrena una vez, luego congélalo.
2. **Escala 1**: muestrea z_1. Este es 1 token.
3. **Escala 2**: muestrea 4 tokens en paralelo, dado z_1.
4. **Escala 3**: muestrea 16 tokens en paralelo, dado z_1 y z_2.
5. **Decodifica**: suma los embeddings upsampled de todas las escalas. El decoder VAE hace la imagen.
6. **Corrida toy**: `SCALES = (1, 2, 4, 8)`, `CODEBOOK = 16`. 4 pasadas en total.

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/code/main.py, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Cae la variedad de muestras | Mode collapse | Spectral norm o conditioning por label |
| Accuracy de D ~100% | D gana, los gradientes de G se desvanecen | D más chico, learning rate de D más bajo |
| Ambos losses oscilan, sin tendencia | G y D se alternan victorias | TTUR: D aprende 2-4x más rápido |
| Las muestras dependen del batch | BN usa stats del batch | Llama `G.eval()` antes de muestrear |
| Artefactos pesados | Guidance scale demasiado alto | SD 7.5. Rectified flow 3.5-5 |

## Preguntas
type: qa
from: phases/04-computer-vision/10-image-generation-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md

- **¿Por qué la difusión es fácil de entrenar?** El loss es MSE. No hay juego adversarial.
- **¿Por qué rectified flow necesita menos pasos?** El camino está cerca de una línea recta.
- **¿Por qué VAR es rápido?** Una pasada hace todos los tokens de una escala. La longitud crece con log de la escala.
- **¿Por qué FLUX.1-schnell usa guidance 0.0?** Fue entrenado sin CFG.