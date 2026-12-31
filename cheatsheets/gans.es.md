---
id: gans
title: GANs from DCGAN to StyleGAN
code: GA
subtitle: Pérdidas, código y configuración de DCGAN, Pix2Pix, CycleGAN y StyleGAN. Diagnóstico de fallos y soluciones.
hue: 12
sources: phases/08-generative-ai/01-generative-models-taxonomy-history, phases/08-generative-ai/03-gans-generator-discriminator, phases/08-generative-ai/04-conditional-gans-pix2pix, phases/08-generative-ai/05-stylegan, phases/04-computer-vision/09-image-generation-gans
source_hash: bcbf16df3147b7bf
---

## Generador StyleGAN
type: architecture
from: phases/08-generative-ai/05-stylegan/docs/en.md

```arch
node | z | 1,1 | z | N(0, I), 512 dimensiones | store
node | map | 2,1 | Red de mapeo | MLP de 8 capas | model
node | w | 3,1 | w en W | aproximadamente desenredado | store
node | const | 1,2 | Constante aprendida | 4×4×512 | store
node | synth | 2,2 | Bloque de síntesis | upsample, conv, AdaIN, ruido | gpu
node | img | 3,2 | Imagen | de 4 hasta 1024 | client
node | noise | 1,3 | Ruido por capa | escala por canal aprendida | process
edge | z | map |
edge | map | w |
edge | w | synth | AdaIN en cada bloque
edge | const | synth |
edge | noise | synth |
edge | synth | img | la resolución se duplica
```

## Un paso de entrenamiento
type: flow
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/code/main.py

1. **Muestreo**: toma un lote de datos reales y genera ruido `z` de N(0, I).
2. **Paso D**: puntúa imágenes reales contra 1 y `G(z).detach()` contra 0.
3. **Paso de G**: genera nuevas muestras sintéticas y compara `D(G(z))` con 1.
4. **Repite**: un paso de D, luego un paso de G, en cada batch.
5. **Sondea**: cada 100 pasos, cuenta muestras por modo. Alerta bajo 50.
6. **Inspecciona**: mira 64 muestras al final de cada epoch.
7. **Equilibrio**: `p_G = p_data` y D emite 0.5 en todas partes.

## Pérdidas y fórmulas
type: concepts
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md

- **Minimax**: $\min_G \max_D \; \mathbb{E}_x[\log D(x)] + \mathbb{E}_z[\log(1 - D(G(z)))]$
- **Pérdida de D**: entropía cruzada binaria con 1 para datos reales y 0 para sintéticos.
- **Pérdida de G**: $-\log D(G(z))$. Esta es la forma no-saturante.
- **WGAN**: $\text{loss}_D = \mathbb{E}[D(\text{fake})] - \mathbb{E}[D(\text{real})]$, $\text{loss}_G = -\mathbb{E}[D(\text{fake})]$
- **Pix2Pix G**: $-\log D(x, G(x)) + \lambda \cdot \lVert y - G(x) \rVert_1$
- **Cycle**: $F(G(x)) \approx x$ y $G(F(y)) \approx y$.
- **AdaIN**: $y_{\text{scale}} \cdot \frac{x - \mathrm{mean}(x)}{\mathrm{std}(x)} + y_{\text{bias}}$
- **Truncación**: $w' = \hat{w} + \psi \cdot (w - \hat{w})$. $\psi < 1$ intercambia diversidad por calidad.

## train_step de DCGAN
type: annotated-code
lang: python
from: phases/04-computer-vision/09-image-generation-gans/code/main.py, phases/04-computer-vision/09-image-generation-gans/docs/en.md

```python
opt_d.zero_grad()
d_real = D(real)                    # logits, sigmoide solo en la pérdida
d_fake = D(G(z).detach())           # el gradiente no llega a G
loss_d = (F.binary_cross_entropy_with_logits(d_real, torch.ones_like(d_real))
          + F.binary_cross_entropy_with_logits(d_fake, torch.zeros_like(d_fake)))
loss_d.backward()
opt_d.step()
opt_g.zero_grad()
d_fake = D(G(z))                    # la segunda pasada conserva el grafo
loss_g = F.binary_cross_entropy_with_logits(d_fake, torch.ones_like(d_fake))
loss_g.backward()                   # pérdida no saturante de G
opt_g.step()
```

## Tareas en el código
type: task-table
from: phases/04-computer-vision/09-image-generation-gans/code/main.py, phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/code/main.py, phases/08-generative-ai/05-stylegan/code/main.py

| Tarea | Código |
|---|---|
| Construye el generador | `Generator(z_dim=64, img_channels=3, feat=32)` |
| Envuelve una conv de D en SN | `spectral_norm(c)` |
| Crea los optimizadores | `Adam(lr=2e-4, betas=(0.5, 0.999))` |
| Genera muestras en modo de evaluación | `sample(G, n=8, z_dim=z_dim, device=device)` |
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
| Entrada | ruido z | imagen x, dropout como ruido | imagen del dominio X | z mapeado a w |
| Generador | convs transpuestas, salida tanh | U-Net con conexiones de salto | G: X a Y y F: Y a X | constante más AdaIN por bloque |
| Pérdida adicional | ninguna | λ por L1 | consistencia de ciclo | regularización de longitud de ruta en StyleGAN2 |
| Datos | solo imágenes | pares (x, y) | sin pares | dominio estrecho, caras |
| Uso | referencia 32x32 | de boceto a foto | de caballos a cebras, estaciones | caras fotorrealistas y edición |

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
| `lr` de Adam | 2e-4 | Valor por defecto de DCGAN para G y D |
| `betas` de Adam | (0.5, 0.999) | Beta1 bajo |
| `z_dim` | 64 | Ruido para el DCGAN 32x32 |
| Pendiente LeakyReLU de D | 0.2 | Todas las capas de D |
| λ de Pix2Pix sobre L1 | 100 | Empieza aquí, anéalo hacia abajo |
| Campo de PatchGAN | ~70×70 | Píxeles por celda de salida |
| Truncación ψ | 0.7 | Usa 1.0 para diversidad |
| Ratio TTUR | 2-4 | D aprende más rápido que G |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pérdida de D baja, la de G oscila, cae la variedad | Colapso de modos | Discriminación por minibatch, spectral norm, etiquetas |
| D acierta ~100% y G no mejora | D domina | Reduce su tamaño o tasa de aprendizaje y suaviza etiquetas |
| Ambas pérdidas oscilan sin tendencia | Oscilación | TTUR o pérdida Wasserstein |
| D supera el 95% de exactitud | D domina | Reduce la tasa de aprendizaje de D por un factor de 2 a 5 |
| Un modo real nunca aparece | G memoriza un modo | Ruido en las entradas de D, o WGAN-GP |
| La salida ignora la condición | Señal de condición débil en D | Condiciona D temprano, D de proyección |
| Salida Pix2Pix borrosa | Peso L1 demasiado alto | Baja λ una vez estable |
| Artefactos tipo gota | AdaIN lleva la media a cero | Weight demodulation de StyleGAN2 |

## Términos
type: glossary
from: phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md

- **DCGAN**: convs strided, batch norm, ReLU en G, LeakyReLU en D.
- **WGAN-GP**: distancia de Wasserstein y penalización del gradiente.
- **SN**: spectral norm. Acota la constante de Lipschitz de cada capa de D.
- **TTUR**: regla de actualización de dos escalas de tiempo. Dos learning rates.
- **cGAN**: GAN condicional. G(z, c) y D(x, c) ven ambos la condición.
- **PatchGAN**: D emite una grilla N × N de puntuaciones por parche.
- **AdaIN**: normalización adaptativa de instancias. Normaliza, luego escala y desplaza por w.
- **FID**: Fréchet Inception Distance. Menor es mejor.

## Usa X cuando
type: tips
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md, phases/08-generative-ai/01-generative-models-taxonomy-history/docs/en.md

- **GAN**: generación en tiempo real bajo 10 ms, transferencia de estilo, traducción de imagen a imagen.
- **StyleGAN3**: caras humanas fotorrealistas con pose fija.
- **Pix2Pix**: miles de ejemplos emparejados, una tarea estrecha e inferencia rápida.
- **CycleGAN**: traducción de imágenes sin datos emparejados.
- **Mapping network congelado**: adaptación de dominio desde unas pocas imágenes.
- **Diffusion o flow matching**: cualquier cosa multi-modal o abierta.

## Preguntas
type: qa
from: phases/04-computer-vision/09-image-generation-gans/docs/en.md, phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md, phases/08-generative-ai/05-stylegan/docs/en.md, phases/08-generative-ai/01-generative-models-taxonomy-history/docs/en.md

- **¿Por qué `G(z).detach()` en el paso D?** Detiene los gradientes hacia G durante la actualización de D.
- **¿Por qué la pérdida no-saturante?** Al inicio `D(G(z))` está cerca de cero. La pérdida original de G entonces tiene gradientes que se desvanecen.
- **¿Por qué pasar al modo de evaluación antes de generar muestras?** BatchNorm usa así las estadísticas acumuladas.
- **¿Por qué D ve el par (x, y)?** Sin x, D no puede verificar consistencia.
- **¿Por qué StyleGAN aún se publica?** Una pasada forward. Bajo 10 ms para una cara 1024² en una 4090.
- **¿Puede una GAN dar p(x)?** No. Es un modelo de densidad implícito. Solo muestrea.