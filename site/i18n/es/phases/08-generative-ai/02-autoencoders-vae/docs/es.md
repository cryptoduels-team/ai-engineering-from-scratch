# Autoencoders y Autoencoders Variacionales (VAE)

> Un autoencoder simple comprime y luego reconstruye. Memoriza. No genera. Añade un truco — forzar a que el código se vea Gaussiano — y obtienes un muestreador. Ese único truco, la reparametrización de $z = \mu + \sigma \cdot \epsilon$, es la razón por la que todos los modelos de imágenes de latent-diffusion y flow-matching que usas en 2026 tienen un VAE en la entrada.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 3 · 02 (Retropropagación), Fase 3 · 07 (CNNs), Fase 8 · 01 (Taxonomía)
**Tiempo:** ~75 minutos

## El Problema

Comprime un dígito MNIST de 784 píxeles a un código de 16 números y luego reconstrúyelo. Un autoencoder simple obtendrá un MSE de reconstrucción excelente, pero el espacio de código es un caos irregular. Toma un punto aleatorio del espacio de código, decodifícalo, y obtienes ruido. No tiene muestreador. Es un modelo de compresión disfrazado.

Lo que realmente quieres es: (a) que el espacio de código sea una distribución limpia y suave de la que puedas muestrear — digamos, una Gaussiana isotrópica $\mathcal{N}(0, I)$, (b) que decodificar cualquier muestra produzca un dígito plausible, y (c) que el encoder y el decoder sigan comprimiendo bien. Tres objetivos, una arquitectura, una función de pérdida.

El VAE de Kingma de 2013 resuelve esto entrenando al encoder para que produzca una *distribución* $q(z \mid x) = \mathcal{N}(\mu(x), \sigma(x)^2)$, acercando esa distribución al prior $\mathcal{N}(0, I)$ mediante una penalización KL, y luego muestreando $z$ a partir de $q(z \mid x)$ antes de decodificar. En tiempo de inferencia, descarta el encoder, muestrea $z \sim \mathcal{N}(0, I)$ y decodifica. La penalización KL es lo que fuerza a que el espacio de código tenga estructura.

En 2026 los VAE rara vez se usan como modelos independientes — la difusión los ha superado en calidad de imagen cruda — pero siguen siendo el encoder de elección para todos los modelos de latent-diffusion (SD 1/2/XL/3, Flux, AudioCraft). Aprende el VAE y aprendes la primera capa invisible de cada pipeline de imágenes que uses.

## El Concepto

![Autocodificador clásico frente a variacional: técnica de reparametrización](../assets/vae.svg)

**Autoencoder.** $z = \text{codificador}(x)$, $\hat{x} = \text{decodificador}(z)$, pérdida = $\lVert x - \hat{x} \rVert^2$. Espacio de código sin estructura.

**Encoder del VAE.** Produce dos vectores: $\mu(x)$ y $\log \sigma^2(x)$. Estos definen $q(z \mid x) = \mathcal{N}(\mu, \mathop{\mathrm{diag}}(\sigma^2))$.

**Truco de reparametrización.** Muestrear de $q(z \mid x)$ no es diferenciable. Reescribe la muestra como $z = \mu + \sigma \cdot \epsilon$ donde $\epsilon \sim \mathcal{N}(0, I)$. Ahora $z$ es una función determinista de $(\mu, \sigma)$ más un ruido que no es parámetro — los gradientes fluyen a través de `μ` y $\sigma$.

**Función de pérdida.** Evidence Lower BOund (ELBO), dos términos:

```math
\begin{aligned}
\text{pérdida} &= \text{reconstrucción} + \beta \cdot \mathrm{KL}[q(z \mid x) \,\Vert\, \mathcal{N}(0, I)] \\
&= \lVert x - \hat{x} \rVert^2 + \beta \cdot \sum_i \frac{\sigma_i^2 + \mu_i^2 - \log \sigma_i^2 - 1}{2}
\end{aligned}
```

La reconstrucción empuja $\hat{x}$ hacia $x$. La KL empuja $q(z \mid x)$ hacia el prior. Existe un trade-off entre ambas. Un $\beta$ pequeño ($<1$) = muestras más nítidas, espacio de código menos Gaussiano. Un $\beta$ grande ($>1$) = espacio de código más limpio, muestras más borrosas. El β-VAE (Higgins 2017) hizo famoso este control y dio inicio a la investigación sobre disentanglement.

**Muestreo.** En inferencia: extrae $z \sim \mathcal{N}(0, I)$ y pásalo por el decoder. Un solo forward pass — sin muestreo iterativo como en la difusión.

```figure
vae-latent-grid
```

## Constrúyelo

`code/main.py` implementa un VAE minúsculo sin numpy ni torch. La entrada son datos sintéticos de 8 dimensiones extraídos de una mezcla Gaussiana de 2 componentes en 8-D. El encoder y el decoder son MLPs con una sola capa oculta. Implementamos la activación tanh, el forward pass, la función de pérdida y un backward pass escrito a mano. No es producción — pedagogía.

### Paso 1: forward del encoder

```python
def encode(x, enc):
    h = tanh(add(matmul(enc["W1"], x), enc["b1"]))
    mu = add(matmul(enc["W_mu"], h), enc["b_mu"])
    log_sigma2 = add(matmul(enc["W_sig"], h), enc["b_sig"])
    return mu, log_sigma2
```

$\log \sigma^2$ en lugar de $\sigma$ para que la salida de la red no esté restringida (el softplus de σ es una trampa — los gradientes mueren en $\sigma \approx 0$).

### Paso 2: reparametrizar y decodificar

```python
def reparameterize(mu, log_sigma2, rng):
    eps = [rng.gauss(0, 1) for _ in mu]
    sigma = [math.exp(0.5 * lv) for lv in log_sigma2]
    return [m + s * e for m, s, e in zip(mu, sigma, eps)]

def decode(z, dec):
    h = tanh(add(matmul(dec["W1"], z), dec["b1"]))
    return add(matmul(dec["W_out"], h), dec["b_out"])
```

### Paso 3: el ELBO

```python
def elbo(x, x_hat, mu, log_sigma2, beta=1.0):
    recon = sum((a - b) ** 2 for a, b in zip(x, x_hat))
    kl = 0.5 * sum(math.exp(lv) + m * m - lv - 1 for m, lv in zip(mu, log_sigma2))
    return recon + beta * kl, recon, kl
```

KL exacta en forma cerrada porque ambas distribuciones son Gaussianas. No integres numéricamente. La gente todavía publica código con estimaciones de KL por monte-carlo en 2026 — es 3x más lento sin motivo alguno.

### Paso 4: generar

```python
def sample(dec, z_dim, rng):
    z = [rng.gauss(0, 1) for _ in range(z_dim)]
    return decode(z, dec)
```

Ese es el modelo generativo. Cinco líneas.

## Errores Comunes

- **Colapso posterior.** El término KL conduce $q(z \mid x) \to \mathcal{N}(0, I)$ de forma tan agresiva que $z$ no lleva información alguna sobre $x$. Solución: β-annealing (empezar en $\beta=0$, subir hasta 1), free bits, u omitir la KL en las dimensiones inactivas.
- **Muestras borrosas.** La verosimilitud Gaussiana del decoder implica reconstrucción MSE, que es Bayes-óptima para L2 (la media) — la media de un conjunto de dígitos plausibles es un dígito borroso. Solución: un decoder discreto (VQ-VAE, NVAE), o usar el VAE solo como encoder y apilar difusión sobre los latentes (esto es lo que hace Stable Diffusion).
- **β demasiado grande, demasiado pronto.** Ver colapso posterior. Empieza en $\beta \approx 0.01$ y sube gradualmente.
- **Dimensión latente demasiado pequeña.** 16-D funciona para MNIST, 256-D para ImageNet 256², 2048-D para ImageNet 1024². El VAE de Stable Diffusion comprime 512×512×3 → 64×64×4 (8x de reducción por lado, 64x en área espacial; los canales van de 3 a 4, así que unas 48x menos valores en total).

## Úsalo

El stack de VAE de 2026:

| Situación | Elección |
|-----------|------|
| Encoder de latentes de imagen para difusión | VAE de Stable Diffusion (`sd-vae-ft-ema`) o VAE de Flux |
| Encoder de latentes de audio | Encodec (Meta), SoundStream, o DAC (Descript) |
| Latentes de video | Parches espacio-temporales de Sora, VAE de Latte, VAE de WAN |
| Aprendizaje de representaciones disentangled | β-VAE, FactorVAE, TCVAE |
| Latentes discretos (para modelado con transformer) | VQ-VAE, RVQ (ResidualVQ) |
| Latentes continuos para generación | VAE simple, luego condicionar un modelo de flow/difusión en ese espacio latente |

Un modelo de latent-diffusion es un VAE con un modelo de difusión viviendo entre el encoder y el decoder. El VAE hace la compresión gruesa, el modelo de difusión hace el trabajo pesado. El mismo patrón para video (VAE + DiT de video-diffusion) y audio (Encodec + transformer MusicGen).

## Envíalo

Guarda `outputs/skill-vae-trainer.md`.

La Skill toma: perfil del dataset + dimensión latente objetivo + uso posterior (reconstrucción, muestreo o entrada a latent-diffusion) y produce: elección de arquitectura (plain/β/VQ/RVQ), planificación de β, dimensión latente, verosimilitud del decoder (Gaussiana vs categórica) y plan de evaluación (MSE de reconstrucción, KL por dimensión, distancia de Fréchet entre $q(z \mid x)$ y $\mathcal{N}(0, I))$.

## Ejercicios

1. **Fácil.** Cambia $\beta$ en `code/main.py` a `0.01`, `0.1`, `1.0`, `5.0`. Registra el MSE de reconstrucción y la KL finales. ¿Cuál $\beta$ es Pareto-óptimo para tus datos sintéticos?
2. **Medio.** Reemplaza la verosimilitud Gaussiana del decoder por una verosimilitud de Bernoulli (pérdida de cross-entropy). Compara la calidad de las muestras sobre una versión binarizada de los mismos datos sintéticos.
3. **Difícil.** Extiende `code/main.py` a un mini VQ-VAE: reemplaza el $z$ continuo por una búsqueda del vecino más cercano en un codebook de K=32 entradas. Compara el MSE de reconstrucción e informa cuántas entradas del codebook se usan (el colapso del codebook es real).

## Términos Clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|-----------------------|
| Autoencoder | Red de encode-decode | $x \to z \to \hat{x}$, aprende MSE. No es generativo. |
| VAE | AE con muestreador | El encoder produce una distribución, la penalización KL da forma al espacio de código. |
| ELBO | Cota inferior de la evidencia | $\log p(x) \ge \text{reconstrucción} - \mathrm{KL}[q(z \mid x) \Vert p(z)]$; ajustada cuando $q = p(z \mid x)$. |
| Reparametrización | $z = \mu + \sigma \cdot \epsilon$ | Reescribe el nodo estocástico como determinista + ruido puro. Habilita backprop a través del muestreo. |
| Prior | $p(z)$ | Distribución objetivo del latente, típicamente $\mathcal{N}(0, I)$. |
| Colapso posterior | "gana el término KL" | El encoder ignora $x$ y produce el prior; el decoder debe alucinar. |
| β-VAE | Peso KL ajustable | $\text{pérdida} = \text{reconstrucción} + \beta \cdot \mathrm{KL}$. Mayor $\beta$ = factores latentes mejor separados, pero reconstrucciones más borrosas. |
| VQ-VAE | Latente discreto | Reemplaza el $z$ continuo por el vector más cercano del codebook; habilita el modelado con transformer. |

## Nota de producción: el VAE es la ruta más caliente en un servidor de difusión

En un pipeline de Stable Diffusion / Flux / SD3, el VAE se invoca dos veces por petición — una para codificar (si se hace img2img / inpainting) y otra para decodificar. A 1024² el pase del decoder suele ser el mayor pico único de memoria de activaciones de todo el pipeline, porque hace upsampling de los latentes `128×128×16` de vuelta a `1024×1024×3`. Dos consecuencias prácticas:

- **Slice o tile del decode.** `diffusers` expone `pipe.vae.enable_slicing()` y `pipe.vae.enable_tiling()`. El tiling intercambia un pequeño artefacto de costura por $O(\text{tile}^2)$ de memoria en lugar de $O(H \cdot W)$. Esencial para 1024²+ en GPUs de consumo.
- **Decoder en bf16, fp32 en los cálculos del resize final.** El VAE de SD 1.x se publicó en fp32 y *produce NaNs silenciosamente* al convertirlo a fp16 en 1024²+. SDXL incluye `madebyollin/sdxl-vae-fp16-fix` — prefiere siempre la variante fp16-fix o usa bf16.

## Lecturas Adicionales

- [Kingma & Welling (2013). Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114) — el paper del VAE.
- [Higgins et al. (2017). β-VAE: Learning Basic Visual Concepts with a Constrained Variational Framework](https://openreview.net/forum?id=Sy2fzU9gl) — β-VAE disentangled.
- [van den Oord et al. (2017). Neural Discrete Representation Learning](https://arxiv.org/abs/1711.00937) — VQ-VAE.
- [Vahdat & Kautz (2021). NVAE: A Deep Hierarchical Variational Autoencoder](https://arxiv.org/abs/2007.03898) — el VAE de imágenes estado del arte.
- [Rombach et al. (2022). High-Resolution Image Synthesis with Latent Diffusion Models](https://arxiv.org/abs/2112.10752) — Stable Diffusion; el VAE como encoder.
- [Défossez et al. (2022). High Fidelity Neural Audio Compression](https://arxiv.org/abs/2210.13438) — Encodec, el estándar de VAE de audio.