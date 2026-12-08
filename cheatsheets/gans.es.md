---
id: gans
title: GANs from DCGAN to StyleGAN
code: GA
subtitle: Losses, DCGAN code, Pix2Pix, CycleGAN and StyleGAN. Defaults, failure signatures and fixes.
hue: 12
sources: phases/08-generative-ai/01-generative-models-taxonomy-history, phases/08-generative-ai/03-gans-generator-discriminator, phases/08-generative-ai/04-conditional-gans-pix2pix, phases/08-generative-ai/05-stylegan, phases/04-computer-vision/09-image-generation-gans
source_hash: bcbf16df3147b7bf
---

## Generador StyleGAN
type: architecture
from: phases/08-generative-ai/05-stylegan/docs/en.md

```arch
node | z | 1,1 | z | N(0, I), 512 dims | store
node | map | 2,1 | Mapping network | 8-layer MLP | model
node | w | 3,1 | w in W | roughly disentangled | store
node | const | 1,2 | Learned constant | 4×4×512 | store
node | synth | 2,2 | Synthesis block | upsample, conv, AdaIN, noise | gpu
node | img | 3,2 | Image | 4 up to 1024 | client
node | noise | 1,3 | Per-layer noise | learned per-channel scale | process
edge | z | map |
edge | map | w |
edge | w | synth | AdaIN at every block
edge | const | synth |
edge | noise | synth |
edge | synth | img | resolution doubles
```

## Un paso de entrenamiento
type: flow
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/code/main.py

1. **Muestrea**: saca un batch real y ruido `z` de N(0, I).
2. **Paso D**: puntúa imágenes reales contra 1 y `G(z).detach()` contra 0.
3. **Paso G**: crea fakes nuevos. Puntúa `D(G(z))` contra 1.
4. **Repite**: un paso de D, luego un paso de G, en cada batch.
5. **Sondea**: cada 100 pasos, cuenta muestras por modo. Alerta bajo 50.
6. **Inspecciona**: mira 64 muestras al final de cada epoch.
7. **Equilibrio**: `p_G = p_data` y D emite 0.5 en todas partes.

## Losses y fórmulas
type: concepts
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md

- **Minimax**: $\min_G \max_D \; \mathbb{E}_x[\log D(x)] + \mathbb{E}_z[\log(1 - D(G(z)))]$
- **Loss de D**: cross-entropy binaria con real = 1 y fake = 0.
- **Loss de G**: $-\log D(G(z))$. Esta es la forma no-saturante.
- **WGAN**: $\text{loss}_D = \mathbb{E}[D(\text{fake})] - \mathbb{E}[D(\text{real})]$, $\text{loss}_G = -\mathbb{E}[D(\text{fake})]$
- **Pix2Pix G**: $-\log D(x, G(x)) + \lambda \cdot \lVert y - G(x) \rVert_1$
- **Cycle**: $F(G(x)) \approx x$ y $G(F(y)) \approx y$.
- **AdaIN**: $y_{\text{scale}} \cdot \frac{x - \mathrm{mean}(x)}{\mathrm{std}(x)} + y_{\text{bias}}$
- **Truncation**: $w' = \hat{w} + \psi \cdot (w - \hat{w})$. $\psi < 1$ intercambia diversidad por calidad.

## train_step de DCGAN
type: annotated-code
lang: python
from: phases/04-computer-vision/09-image-generation-gans/code/main.py, phases/04-computer-vision/09-image-generation-gans/docs/en.md

```python
opt_d.zero_grad()
d_real = D(real)                    # logits, sigmoid only in the loss
d_fake = D(G(z).detach())           # no gradient flows into G
loss_d = (F.binary_cross_entropy_with_logits(d_real, torch.ones_like(d_real))
          + F.binary_cross_entropy_with_logits(d_fake, torch.zeros_like(d_fake)))
loss_d.backward()
opt_d.step()
opt_g.zero_grad()
d_fake = D(G(z))                    # second pass keeps the graph
loss_g = F.binary_cross_entropy_with_logits(d_fake, torch.ones_like(d_fake))
loss_g.backward()                   # non-saturating G loss
opt_g.step()
```

## Tareas en el código
type: task-table
from: phases/04-computer-vision/09-image-generation-gans/code/main.py, phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/code/main.py, phases/08-generative-ai/05-stylegan/code/main.py

| Tarea | Código |
|---|---|
| Construye el generador | `Generator(z_dim=64, img_channels=3, feat=32)` |
| Envuelve una conv de D en SN | `spectral_norm(c)` |
| Crea los optimizers | `Adam(lr=2e-4, betas=(0.5, 0.999))` |
| Muestrea en modo eval | `sample(G, n=8, z_dim=z_dim, device=device)` |
| Cuenta parámetros | `sum(p.numel() for p in G.parameters())` |
| Condiciona G o D | `inp = z + one_hot(c, num_classes)` |
| Mapea z a w | `w = mapping(z, mapping_net)` |
| Trunca w | `w_bar[i] + psi * (w_test[i] - w_bar[i])` |

## Cuatro GANs, lado a lado
type: comparison
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md
span: 2

| Factor | DCGAN | Pix2Pix | CycleGAN | StyleGAN |
|---|---|---|---|---|
| Input | ruido z | imagen x, dropout como ruido | imagen del dominio X | z mapeado a w |
| Generador | convs transpuestas, salida tanh | U-Net con skips | G: X a Y y F: Y a X | constante más AdaIN por bloque |
| Loss extra | ninguna | λ veces L1 | cycle consistency | path-length reg en StyleGAN2 |
| Datos | solo imágenes | pares (x, y) | sin pares | dominio estrecho, caras |
| Uso | baseline 32x32 | de sketch a foto | de caballos a cebras, estaciones | caras fotorrealistas, edición |

## Una pasada contra muchos pasos
type: comparison
from: phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md

| Factor | Pix2Pix | SD-Img2Img | SDXL-Turbo | ControlNet + SDXL |
|---|---|---|---|---|
| Pasos | 1 | 20 | 1-4 | 20-30 |
| 512² en una L4 | ~30 ms | ~1.2 s | ~0.15-0.35 s | ~3-5 s |

## Valores por defecto
type: defaults
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/04-computer-vision/09-image-generation-gans/code/main.py, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `lr` de Adam | 2e-4 | Default de DCGAN para G y D |
| `betas` de Adam | (0.5, 0.999) | Beta1 bajo |
| `z_dim` | 64 | Ruido para el DCGAN 32x32 |
| Pendiente LeakyReLU de D | 0.2 | Todas las capas de D |
| λ de Pix2Pix sobre L1 | 100 | Empieza aquí, anéalo hacia abajo |
| Campo de PatchGAN | ~70×70 | Píxeles por celda de salida |
| Truncation ψ | 0.7 | Usa 1.0 para diversidad |
| Ratio TTUR | 2-4 | D aprende más rápido que G |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Loss de D baja, la de G oscila, cae la variedad | Mode collapse | Minibatch discrimination, spectral norm, labels |
| Accuracy de D ~100%, loss de G enorme y estático | D gana | D más chico, learning rate de D más bajo, label smoothing |
| Ambos losses oscilan sin tendencia | Oscilación | TTUR o Wasserstein loss |
| D por encima de 95% de accuracy | D demasiado fuerte | Reduce el learning rate de D por 2-5x |
| Un modo real nunca aparece | G memoriza un modo | Ruido en los inputs de D, o WGAN-GP |
| El output ignora la condición | Señal de condición débil en D | Condiciona D temprano, D de proyección |
| Output Pix2Pix borroso | Peso L1 demasiado alto | Anela λ hacia abajo una vez estable |
| Artefactos tipo gota | AdaIN cerosifica la media | Weight demodulation de StyleGAN2 |

## Términos
type: glossary
from: phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md

- **DCGAN**: convs strided, batch norm, ReLU en G, LeakyReLU en D.
- **WGAN-GP**: distancia Wasserstein más gradient penalty.
- **SN**: spectral norm. Acota la constante de Lipschitz de cada capa de D.
- **TTUR**: two-timescale update rule. Dos learning rates.
- **cGAN**: GAN condicional. G(z, c) y D(x, c) ven ambos la condición.
- **PatchGAN**: D emite una grilla N × N de scores por patch.
- **AdaIN**: adaptive instance norm. Normaliza, luego escala y desplaza por w.
- **FID**: Fréchet Inception Distance. Menor es mejor.

## Usa X cuando
type: tips
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md, phases/08-generative-ai/01-generative-models-taxonomy-history/docs/en.md

- **GAN**: generación en tiempo real bajo 10 ms, style transfer, traducción image-to-image.
- **StyleGAN3**: caras humanas fotorrealistas con pose fija.
- **Pix2Pix**: miles de ejemplos emparejados, una tarea estrecha e inferencia rápida.
- **CycleGAN**: traducción de imágenes sin datos emparejados.
- **Mapping network congelado**: adaptación de dominio desde unas pocas imágenes.
- **Diffusion o flow matching**: cualquier cosa multi-modal o abierta.

## Preguntas
type: qa
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md, phases/08-generative-ai/01-generative-models-taxonomy-history/docs/en.md

- **¿Por qué `G(z).detach()` en el paso D?** Detiene los gradientes hacia G durante el update de D.
- **¿Por qué el loss no-saturante?** Al inicio `D(G(z))` está cerca de cero. El loss original de G entonces tiene gradientes que se desvanecen.
- **¿Por qué cambiar a modo eval antes de muestrear?** Batch norm usa entonces running stats.
- **¿Por qué D ve el par (x, y)?** Sin x, D no puede verificar consistencia.
- **¿Por qué StyleGAN aún se publica?** Una pasada forward. Bajo 10 ms para una cara 1024² en una 4090.
- **¿Puede una GAN dar p(x)?** No. Es un modelo de densidad implícito. Solo muestrea.