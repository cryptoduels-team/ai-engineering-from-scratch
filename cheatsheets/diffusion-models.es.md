---
id: diffusion-models
title: Diffusion and Generative Models
code: DG
subtitle: Entrena, muestrea y evalúa un VAE, una GAN, DDPM, difusión latente y emparejamiento de flujo en Python.
hue: 300
sources: phases/08-generative-ai/02-autoencoders-vae, phases/08-generative-ai/03-gans-generator-discriminator, phases/08-generative-ai/06-diffusion-ddpm-from-scratch, phases/08-generative-ai/07-latent-diffusion-stable-diffusion, phases/08-generative-ai/08-controlnet-lora-conditioning, phases/08-generative-ai/13-flow-matching-rectified-flows, phases/08-generative-ai/14-evaluation-fid-clip-score
source_hash: fa31bd8433c7b343
---

## Difusión latente con CFG
type: architecture
from: phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/02-autoencoders-vae/docs/en.md

```arch
node | text | 1,1 | Codificador de texto | CLIP o T5 congelado
node | noise | 2,1 | Latente con ruido | parte de N(0, I)
node | den | 3,1 | Red de eliminación de ruido | U-Net o DiT
node | cfg | 4,1 | Mezcla CFG | con y sin condición
node | lat | 4,2 | Latente limpio | 64 x 64 x 4
node | dec | 3,2 | Decodificador VAE | de latente a píxeles
node | img | 2,2 | Imagen | 512 x 512 x 3
node | enc | 1,2 | Codificador VAE | entrenamiento e img2img
edge | text | den | atención cruzada
edge | noise | den |
edge | den | cfg | dos ε
edge | cfg | lat | T pasos
edge | lat | dec |
edge | dec | img |
edge | img | enc | entrena
edge | enc | noise | añade ruido
```

## Entrenamiento y muestreo de DDPM
type: flow
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/06-diffusion-ddpm-from-scratch/code/main.py

1. **Programa**: aumenta $\beta_t$ de 1e-4 a 0.02 en $T$ pasos lineales y calcula $\bar\alpha_t$.
2. **Muestreo**: toma $x_0$ de los datos, elige $t$ al azar y genera $\epsilon \sim \mathcal{N}(0, I)$.
3. **Ruido**: calcula $x_t$ directamente con la fórmula cerrada.
4. **Predicción**: la red toma $x_t$ y un embedding sinusoidal de $t$, y emite $\hat\epsilon$.
5. **Pérdida**: calcula el error cuadrático entre $\epsilon$ y $\hat\epsilon$ y da un paso de gradiente.
6. **Generación**: parte de $x_T \sim \mathcal{N}(0, I)$.
7. **Proceso inverso**: recorre los pasos de $t = T$ a 1. Añade ruido en todos salvo el último.

## Fórmulas clave
type: concepts
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md

- **Proceso directo**: $q(x_t \mid x_0) = \mathcal{N}\left( \sqrt{\bar\alpha_t} \, x_0, (1 - \bar\alpha_t) I \right)$
- **Alfa acumulada**: $\bar\alpha_t = \prod_{s=1}^{t} (1 - \beta_s)$
- **Pérdida simple**: $L_{\text{simple}} = \lVert \epsilon - \epsilon_\theta(x_t, t) \rVert^2$
- **Paso inverso**: $x_{t-1} = \frac{1}{\sqrt{\alpha_t}} \left( x_t - \frac{\beta_t}{\sqrt{1 - \bar\alpha_t}} \epsilon_\theta(x_t, t) \right) + \sigma_t z$
- **Pérdida del VAE**: $\lVert x - \hat{x} \rVert^2 + \beta \sum_i \frac{\sigma_i^2 + \mu_i^2 - \log \sigma_i^2 - 1}{2}$
- **Juego GAN**: $\min_G \max_D \, \mathbb{E}[\log D(x)] + \mathbb{E}[\log(1 - D(G(z)))]$
- **CFG**: $\epsilon_{\text{cfg}} = (1 + w) \epsilon_{\text{cond}} - w \epsilon_{\text{uncond}}$
- **Ajuste de flujo**: $x_t = t x_1 + (1 - t) x_0$, $L = \lVert v_\theta(x_t, t) - (x_1 - x_0) \rVert^2$

## Tareas en código
type: task-table
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/code/main.py, phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/code/main.py, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md

| Tarea | Código |
|---|---|
| Lleva el ruido de $x_0$ al paso $t$ | `x_t = math.sqrt(a_bar) * x0 + math.sqrt(1 - a_bar) * eps` |
| Reparametriza el VAE | `[m + s * e for m, s, e in zip(mu, sigma, eps)]` |
| Pérdida no saturante de G | `-sum(math.log(max(p, 1e-8)) for p in d_fake) / len(d_fake)` |
| Omite la etiqueta para CFG | `use_c = NULL_CLASS if rng.random() < 0.1 else c` |
| Mezcla con CFG | `eps_cfg = (1 + w) * eps_cond - w * eps_uncond` |
| Objetivo del ajuste de flujo | `target = x1 - x0` |
| Paso de Euler para el flujo | `x -= dt * net_forward(x, t)` |
| Decodifica el VAE por bloques | `pipe.vae.enable_tiling()` |

## DDPM: ruido y proceso inverso
type: annotated-code
lang: python
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/code/main.py

```python
betas = [1e-4 + (0.02 - 1e-4) * t / (T - 1) for t in range(T)]  # lineal
alphas = [1 - b for b in betas]
alpha_bars, cum = [], 1.0
for a in alphas:
    cum *= a
    alpha_bars.append(cum)                      # producto acumulado
eps = rng.gauss(0, 1)                           # ruido de entrenamiento
x_t = math.sqrt(a_bar) * x0 + math.sqrt(1 - a_bar) * eps  # un solo paso
x = rng.gauss(0, 1)                             # muestreo a partir de ruido
for t in range(T - 1, -1, -1):                  # de T-1 a 0
    eps_hat, _ = forward([x], t_emb, net)       # ruido predicho
    mean = (x - beta_t / math.sqrt(1 - alpha_bars[t]) * eps_hat[0]) / math.sqrt(alphas[t])
    x = mean + math.sqrt(beta_t) * rng.gauss(0, 1)  # solo si t > 0
```

## Métodos de muestreo y pasos
type: command-table
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md

| Método | Pasos |
|---|---|
| DDPM | 1000 pasos inversos en el artículo |
| DDIM | 20 a 50, mismo objetivo de entrenamiento |
| DPM-Solver++ | 10 a 20 |
| UniPC | 8 a 16 |
| Ajuste de flujo, Euler | 4 a 8 con trayectorias rectas |
| Flujo rectificado, 2 reajustes | 2 a 4 |
| Destilación y consistencia | 1 a 4; requiere reentrenar |
| VAE o GAN | una sola pasada |

## Valores por defecto y números
type: defaults
from: phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/06-diffusion-ddpm-from-scratch/code/main.py, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Inicio de $\beta$ | 1e-4 | aumento lineal |
| Fin de $\beta$ | 0.02 | $x_T$ queda cercano a $\mathcal{N}(0, I)$ |
| Pasos $T$ | 1000 | el ejemplo usa 40 |
| Escala CFG $w$ | 3 | intervalo recomendado: de 3 a 7 |
| Omisión de etiquetas en CFG | 10% | token nulo al entrenar |
| Factor de escala del VAE de SD 1.x | 0.18215 | tras codificar |
| Rango de LoRA $r$ | 4-16 | atención; 64 a 128 para ajustes intensivos |
| Muestras para FID | 10k | un N bajo da un FID falsamente bajo |

## Solución de problemas
type: troubleshooting
from: phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| $z$ no informa sobre $x$ | Colapso posterior: domina KL | Sube $\beta$ de 0 a 1 o reserva bits libres |
| La GAN genera un solo modo | Colapso de modos | Ruido en la entrada de D, discriminación por minilote o WGAN-GP |
| G se estanca y D supera el 95% de exactitud | D domina | Reduce la tasa de aprendizaje de D por un factor de 2 a 5 |
| Imágenes saturadas y aceitosas | CFG demasiado alto | mantén $w$ entre 3 y 7 |
| Varianza latente incorrecta al entrenar | Falta la escala del VAE | Aplica el factor del checkpoint |
| NaNs del VAE de SD 1.x a 1024² | conversión a fp16 | usa el VAE con fp16-fix o bf16 |
| LoRA no surte efecto | Se entrenó con otra base | Usa el modelo base original |
| FID demasiado bueno | N inferior a 10k | Usa al menos 10k muestras y 3 semillas |

## Abreviaciones
type: glossary
from: phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

- **VAE**: autocodificador variacional. El codificador produce una distribución y el término KL regulariza el espacio latente.
- **ELBO**: cota inferior de $\log p(x)$. Reconstrucción menos KL.
- **GAN**: el generador $G(z)$ y el discriminador $D(x)$ compiten en un juego minimax.
- **DDPM**: Ho et al. 2020. $\beta$ lineal, 1000 pasos, U-Net.
- **DDIM**: muestreo no markoviano. De 20 a 50 pasos con el mismo objetivo de entrenamiento.
- **CFG**: guía sin clasificador. Combina predicciones con y sin condición.
- **DiT**: transformer de difusión. Procesa parches del espacio latente en lugar de usar una U-Net.
- **FID**: distancia de Fréchet entre gaussianas ajustadas a las características de imágenes reales y generadas.

## Preguntas
type: qa
from: phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md, phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md

- **¿Por qué predecir log σ² y no σ?** La salida no tiene restricciones. Con softplus los gradientes se atenúan si σ se acerca a 0.
- **¿Por qué el VAE genera imágenes borrosas?** El error cuadrático medio favorece el promedio de salidas plausibles.
- **¿Por qué usar el espacio latente?** Con 64×64×4 se necesitan ~64x menos operaciones para una calidad similar.
- **¿Equivale el ajuste de flujo a DDPM?** Son algebraicamente equivalentes para trayectorias gaussianas.
- **¿Cómo se calcula el FID?** $\lVert \mu_r - \mu_g \rVert^2 + \mathop{\mathrm{Tr}}(\Sigma_r + \Sigma_g - 2 (\Sigma_r \Sigma_g)^{0.5})$ sobre características de Inception-v3. Más bajo es mejor.

## Consejos
type: tips
from: phases/08-generative-ai/02-autoencoders-vae/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

- Usa la fórmula cerrada de KL. La estimación por Monte Carlo tarda 3x más.
- Genera nuevas muestras sintéticas en cada paso para no usar gradientes desactualizados en G.
- Usa un embedding temporal para imágenes. El valor de $t$ por sí solo no basta.
- Si la calidad se estanca, prueba una curva cosenoidal.
- Mantén la suma de los pesos de ControlNet cerca de 1.0. Mantén LoRA $\alpha \le 1.5$.
- Presenta juntos el FID, la puntuación CLIP y la preferencia humana.