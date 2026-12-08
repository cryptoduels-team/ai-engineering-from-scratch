---
id: diffusion-models
title: Diffusion and Generative Models
code: DG
subtitle: Train and sample a VAE, a GAN, DDPM, latent diffusion and flow matching, then measure them. Toy Python from the lessons.
hue: 300
sources: phases/08-generative-ai/02-autoencoders-vae, phases/08-generative-ai/03-gans-generator-discriminator, phases/08-generative-ai/06-diffusion-ddpm-from-scratch, phases/08-generative-ai/07-latent-diffusion-stable-diffusion, phases/08-generative-ai/08-controlnet-lora-conditioning, phases/08-generative-ai/13-flow-matching-rectified-flows, phases/08-generative-ai/14-evaluation-fid-clip-score
source_hash: fa31bd8433c7b343
---

## Latent diffusion con CFG
type: architecture
from: phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/02-autoencoders-vae/docs/en.md

```arch
node | text | 1,1 | Text encoder | frozen, CLIP or T5
node | noise | 2,1 | Noisy latent | starts as N(0, I)
node | den | 3,1 | Denoiser | U-Net or DiT
node | cfg | 4,1 | CFG mix | cond and uncond
node | lat | 4,2 | Clean latent | 64 x 64 x 4
node | dec | 3,2 | VAE decoder | latent to pixels
node | img | 2,2 | Image | 512 x 512 x 3
node | enc | 1,2 | VAE encoder | training and img2img
edge | text | den | cross attn
edge | noise | den |
edge | den | cfg | two eps
edge | cfg | lat | T steps
edge | lat | dec |
edge | dec | img |
edge | img | enc | train
edge | enc | noise | add noise
```

## Train y sample de DDPM
type: flow
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/06-diffusion-ddpm-from-scratch/code/main.py

1. **Schedule**: $\beta_t$ lineal de 1e-4 a 0.02 en $T$ pasos, y luego $\bar\alpha_t$.
2. **Draw**: $x_0$ desde los datos, $t$ al azar, $\epsilon \sim \mathcal{N}(0, I)$.
3. **Noise**: calcula $x_t$ de una sola vez desde la forma cerrada.
4. **Predict**: la red toma $x_t$ y un embedding sinusoidal de $t$, y emite $\hat\epsilon$.
5. **Loss**: error cuadrático entre $\epsilon$ y $\hat\epsilon$, y luego un gradient step.
6. **Arranca el sampling**: saca $x_T \sim \mathcal{N}(0, I)$.
7. **Reverse**: aplica el reverse step desde $t = T$ hasta 1. Agrega ruido en cada paso salvo el último.

## Fórmulas clave
type: concepts
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md

- **Forward**: $q(x_t \mid x_0) = \mathcal{N}\left( \sqrt{\bar\alpha_t} \, x_0, (1 - \bar\alpha_t) I \right)$
- **Alpha bar**: $\bar\alpha_t = \prod_{s=1}^{t} (1 - \beta_s)$
- **Loss simple**: $L_{\text{simple}} = \lVert \epsilon - \epsilon_\theta(x_t, t) \rVert^2$
- **Reverse step**: $x_{t-1} = \frac{1}{\sqrt{\alpha_t}} \left( x_t - \frac{\beta_t}{\sqrt{1 - \bar\alpha_t}} \epsilon_\theta(x_t, t) \right) + \sigma_t z$
- **Loss del VAE**: $\lVert x - \hat{x} \rVert^2 + \beta \sum_i \frac{\sigma_i^2 + \mu_i^2 - \log \sigma_i^2 - 1}{2}$
- **Juego GAN**: $\min_G \max_D \, \mathbb{E}[\log D(x)] + \mathbb{E}[\log(1 - D(G(z)))]$
- **CFG**: $\epsilon_{\text{cfg}} = (1 + w) \epsilon_{\text{cond}} - w \epsilon_{\text{uncond}}$
- **Flow matching**: $x_t = t x_1 + (1 - t) x_0$, $L = \lVert v_\theta(x_t, t) - (x_1 - x_0) \rVert^2$

## Tareas en código
type: task-table
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/code/main.py, phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/code/main.py, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md

| Tarea | Código |
|---|---|
| Lleva el ruido de $x_0$ al paso $t$ | `x_t = math.sqrt(a_bar) * x0 + math.sqrt(1 - a_bar) * eps` |
| Reparametriza el VAE | `[m + s * e for m, s, e in zip(mu, sigma, eps)]` |
| Loss G no saturante | `-sum(math.log(max(p, 1e-8)) for p in d_fake) / len(d_fake)` |
| Suelta la label para CFG | `use_c = NULL_CLASS if rng.random() < 0.1 else c` |
| Mezcla con CFG | `eps_cfg = (1 + w) * eps_cond - w * eps_uncond` |
| Target de flow matching | `target = x1 - x0` |
| Paso de Euler, flow | `x -= dt * net_forward(x, t)` |
| Tilea el decode del VAE | `pipe.vae.enable_tiling()` |

## Schedule, ruido y loop reverse de DDPM
type: annotated-code
lang: python
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/code/main.py

```python
betas = [1e-4 + (0.02 - 1e-4) * t / (T - 1) for t in range(T)]  # linear
alphas = [1 - b for b in betas]
alpha_bars, cum = [], 1.0
for a in alphas:
    cum *= a
    alpha_bars.append(cum)                      # cumulative product
eps = rng.gauss(0, 1)                           # training noise
x_t = math.sqrt(a_bar) * x0 + math.sqrt(1 - a_bar) * eps  # one shot
x = rng.gauss(0, 1)                             # sampling starts at noise
for t in range(T - 1, -1, -1):                  # T-1 down to 0
    eps_hat, _ = forward([x], t_emb, net)       # predicted noise
    mean = (x - beta_t / math.sqrt(1 - alpha_bars[t]) * eps_hat[0]) / math.sqrt(alphas[t])
    x = mean + math.sqrt(beta_t) * rng.gauss(0, 1)  # only when t > 0
```

## Samplers y pasos
type: command-table
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md

| Sampler | Pasos |
|---|---|
| DDPM | 1000 reverse steps en el paper |
| DDIM | 20 a 50, mismo objetivo de training |
| DPM-Solver++ | 10 a 20 |
| UniPC | 8 a 16 |
| Flow matching, Euler | 4 a 8 en caminos rectos |
| Rectified flow, 2 reflows | 2 a 4 |
| Distillation, consistency | 1 a 4, necesita retraining |
| VAE o GAN | un solo forward pass |

## Valores por defecto y números
type: defaults
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/06-diffusion-ddpm-from-scratch/code/main.py, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Inicio de $\beta$ | 1e-4 | schedule lineal |
| Fin de $\beta$ | 0.02 | $x_T$ queda cercano a $\mathcal{N}(0, I)$ |
| Pasos $T$ | 1000 | el código de juguete usa 40 |
| Escala CFG $w$ | 3 | de 3 a 7 es el punto dulce |
| Label dropout de CFG | 10% | token null en training |
| Scaling factor del VAE de SD 1.x | 0.18215 | aplicado tras el encoding |
| Rank LoRA $r$ | 4-16 | capas de attention, 64 a 128 para fine tunes pesados |
| Conteo de muestras de FID | 10k | un N bajo da un FID falsamente bajo |

## Solución de problemas
type: troubleshooting
from: phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| $z$ no lleva información sobre $x$ | posterior collapse, gana el KL | anneal $\beta$ de 0 a 1, o free bits |
| La GAN hace solo un modo | mode collapse | ruido en los inputs de D, minibatch discrimination o WGAN-GP |
| G deja de mejorar, D sobre 95% de accuracy | D demasiado fuerte | baja el learning rate de D por 2-5x |
| Imágenes saturadas y aceitosas | CFG demasiado alto | mantén $w$ entre 3 y 7 |
| El denoiser entrena con varianza de latent equivocada | Falta el scaling factor del VAE | aplica el scaling factor del checkpoint |
| NaNs del VAE de SD 1.x a 1024² | cast a fp16 | usa el VAE con fp16-fix o bf16 |
| LoRA no tiene efecto | entrenado sobre otro base | usa el modelo base que matchea |
| El FID parece demasiado bueno | N bajo 10k | usa 10k muestras o más y 3 seeds |

## Abreviaciones
type: glossary
from: phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

- **VAE**: variational autoencoder. El encoder emite una distribución, un término KL molde el espacio de código.
- **ELBO**: evidence lower bound. Reconstrucción menos KL, un lower bound de $\log p(x)$.
- **GAN**: el generator $G(z)$ y el discriminator $D(x)$ en un juego minimax.
- **DDPM**: Ho et al. 2020. $\beta$ lineal, 1000 pasos, U-Net.
- **DDIM**: sampler non-Markov. De 20 a 50 pasos, mismo objetivo de training.
- **CFG**: classifier-free guidance. Mezcla predicciones condicionales y incondicionales.
- **DiT**: Diffusion Transformer. Un transformer sobre latent patches en vez de la U-Net.
- **FID**: Fréchet Inception Distance. Distancia de los ajustes gaussianos a las features reales y generadas.

## Preguntas
type: qa
from: phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md

- **¿Por qué emitir log σ² y no σ?** El output queda sin restricción. Los gradientes mueren con σ cercano a 0 con softplus.
- **¿Por qué las muestras del VAE salen borrosas?** La reconstrucción MSE da la media de los outputs plausibles.
- **¿Por qué difunde en espacio latent?** El latent 64×64×4 necesita ~64x menos FLOPs para calidad comparable.
- **¿Flow matching y DDPM son distintos?** Para caminos gaussianos son algebraicamente equivalentes.
- **¿Cómo se calcula el FID?** $\lVert \mu_r - \mu_g \rVert^2 + \mathop{\mathrm{Tr}}(\Sigma_r + \Sigma_g - 2 (\Sigma_r \Sigma_g)^{0.5})$ sobre features de Inception-v3. Más bajo es mejor.

## Consejos
type: tips
from: phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

- Usa el KL de forma cerrada. Un KL Monte Carlo es 3x más lento.
- Dale a G fakes frescos en cada paso, si no sus gradientes están stale.
- Usa un time embedding proper para imágenes. La $t$ cruda falla.
- Prueba el schedule cosine cuando la calidad se estanca.
- Mantén la suma de los pesos de ControlNet cerca de 1.0. Mantén LoRA $\alpha \le 1.5$.
- Reporta FID, CLIP score y preferencia humana juntos.