# Modelos de difusión — DDPM desde cero

> Ho, Jain, Abbeel (2020) le dieron al campo una receta de la que ya no pudo salir. Destruir los datos con ruido a lo largo de mil pasos pequeños. Entrenar una sola red neuronal para predecir el ruido. Invertir el proceso en la inferencia. Hoy todos los modelos principales de imagen, vídeo, 3D y música funcionan sobre este bucle, posiblemente con flow matching o trucos de consistencia encima.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 3 · 02 (Backprop), Fase 8 · 02 (VAE)
**Tiempo:** ~75 minutos

## El problema

Quieres un sampler para $p_{\text{data}}(x)$. Las GAN juegan un juego minimax que a menudo diverge. Los VAE producen muestras borrosas a partir de un decodificador gaussiano. Lo que realmente quieres es un objetivo de entrenamiento que sea (a) una única pérdida estable (sin punto de silla, sin minimax), (b) una cota inferior de $\log p(x)$ (así tienes verosimilitudes) y (c) muestras con calidad SOTA.

Sohl-Dickstein et al. (2015) tenían una respuesta teórica: definir una cadena de Markov $q(x_t \mid x_{t-1})$ que añade ruido gaussiano de forma gradual y entrenar una cadena inversa $p_\theta(x_{t-1} \mid x_t)$ para eliminar el ruido. Ho, Jain, Abbeel (2020) mostraron que la pérdida podía simplificarse a una sola línea — predecir el ruido — y limpiaron las matemáticas. En 2020 esto era una curiosidad. En 2021 producía muestras de última generación. En 2022 se convirtió en Stable Diffusion. En 2026 es el sustrato.

## El concepto

![DDPM: adición progresiva de ruido y eliminación en sentido inverso](../assets/ddpm.svg)

**Proceso directo $q$.** Añade ruido gaussiano en $T$ pasos pequeños. La forma cerrada — la razón por la que las matemáticas son tratables — es que el paso acumulado también es gaussiano:

```math
q(x_t \mid x_0) = \mathcal{N}\left( \sqrt{\bar{\alpha}_t} \cdot x_0, (1 - \bar{\alpha}_t) \cdot I \right)
```

donde $\bar\alpha_t = \prod_{s=1}^{t} (1 - \beta_s)$ para una programación de $\beta_t$. Elige $\beta_t$ de 1e-4 a 0.02 linealmente a lo largo de $T=1000$ pasos y $x_T$ es aproximadamente $\mathcal{N}(0, I)$.

**Proceso inverso $p_\theta$.** Aprende una red neuronal $\epsilon_\theta(x_t, t)$ que predice el ruido que se añadió. Dado $x_t$, elimina el ruido mediante:

```math
x_{t-1} = \frac{1}{\sqrt{\alpha_t}} \cdot \left( x_t - \frac{\beta_t}{\sqrt{1 - \bar{\alpha}_t}} \cdot \epsilon_\theta(x_t, t) \right) + \sigma_t \cdot z
```

donde $\sigma_t$ es $\sqrt{\beta_t}$ o una varianza aprendida. La expresión es fea, pero es solo álgebra — despejar $x_{t-1}$ dada la posterior $q(x_{t-1} \mid x_t, x_0)$ y sustituir $x_0$ por su estimación obtenida mediante la predicción del ruido.

**Pérdida de entrenamiento.**

```math
L_{\text{simple}} = \mathbb{E}_{x_0, t, \epsilon} \left[ \left\lVert \epsilon - \epsilon_\theta\left( \sqrt{\bar{\alpha}_t} \cdot x_0 + \sqrt{1 - \bar{\alpha}_t} \cdot \epsilon, t \right) \right\rVert^2 \right]
```

Muestrea $x_0$ de los datos, elige un $t$ aleatorio, muestrea $\epsilon \sim \mathcal{N}(0, I)$, calcula el $x_t$ ruidoso de una sola vez mediante la forma cerrada y haz regresión sobre el ruido. Una sola pérdida, sin minimax, sin KL, sin trucos de reparametrización.

**Muestreo.** Empieza en $x_T \sim \mathcal{N}(0, I)$. Itera el paso inverso desde $t = T$ hasta 1. Listo.

## Por qué funciona

Tres intuiciones:

1. **Eliminar ruido es fácil; generar es difícil.** En $t=T$, los datos son ruido puro — la red debe resolver un problema trivial. En $t=0$, la red solo tiene que limpiar unos cuantos píxeles. En los $t$ intermedios, el problema es difícil, pero la red tiene muchos gradientes fluyendo por los mismos pesos desde cada nivel de ruido.

2. **Score matching disfrazado.** Vincent (2011) demostró que predecir el ruido equivale a estimar $\nabla_x \log q(x_t \mid x_0)$, el *score*. La SDE inversa usa este score para subir por el gradiente de la densidad — un paseo aleatorio guiado hacia las regiones de alta probabilidad.

3. **El ELBO se reduce a un MSE simple.** La cota inferior variacional completa tiene un término KL por cada paso temporal. Con la parametrización de DDPM, esos términos KL se simplifican a un MSE sobre la predicción del ruido con coeficientes específicos; Ho descartó los coeficientes (llamándolo pérdida "simple") y la calidad *mejoró*.

```figure
diffusion-denoise
```

## Constrúyelo

`code/main.py` implementa un DDPM en 1-D. Los datos son una mezcla de dos modos. La "red" es un MLP muy pequeño que toma $(x_t, t)$ y produce el ruido predicho. El entrenamiento es la pérdida de una línea. El muestreo itera la cadena inversa.

### Paso 1: la programación del proceso directo (forma cerrada)

```python
betas = [1e-4 + (0.02 - 1e-4) * t / (T - 1) for t in range(T)]
alphas = [1 - b for b in betas]
alpha_bars = []
cum = 1.0
for a in alphas:
    cum *= a
    alpha_bars.append(cum)
```

### Paso 2: muestrear `x_t` de una sola vez

```python
def forward_sample(x0, t, alpha_bars, rng):
    a_bar = alpha_bars[t]
    eps = rng.gauss(0, 1)
    x_t = math.sqrt(a_bar) * x0 + math.sqrt(1 - a_bar) * eps
    return x_t, eps
```

### Paso 3: un paso de entrenamiento

```python
def train_step(x0, model, alpha_bars, rng):
    t = rng.randrange(T)
    x_t, eps = forward_sample(x0, t, alpha_bars, rng)
    eps_hat = model_forward(model, x_t, t)
    loss = (eps - eps_hat) ** 2
    return loss, gradient_step(model, ...)
```

### Paso 4: muestreo inverso

```python
def sample(model, alpha_bars, T, rng):
    x = rng.gauss(0, 1)
    for t in range(T - 1, -1, -1):
        eps_hat = model_forward(model, x, t)
        beta_t = 1 - alphas[t]
        x = (x - beta_t / math.sqrt(1 - alpha_bars[t]) * eps_hat) / math.sqrt(alphas[t])
        if t > 0:
            x += math.sqrt(beta_t) * rng.gauss(0, 1)
    return x
```

Para un problema en 1-D con 40 pasos temporales y un MLP de 24 unidades, esto aprende la mezcla de dos modos en ~200 épocas.

## Condicionamiento temporal

La red necesita saber en qué paso temporal está eliminando el ruido. Dos opciones estándar:

- **Embedding sinusoidal.** Como la codificación posicional de Transformer. $\text{embed}(t) = [\sin(t/\omega_0), \cos(t/\omega_0), \sin(t/\omega_1), \ldots]$. Pásalo por un MLP y difúndelo (broadcast) en la red.
- **Condicionamiento Film / group-norm.** Proyecta el embedding a escala/sesgo por canal (FiLM) en cada bloque.

Nuestro código de juguete usa sinusoidal → concat. Los U-Net de producción usan FiLM.

## Errores comunes

- **La programación importa mucho.** La $\beta$ lineal es el valor por defecto de DDPM, pero la programación coseno (Nichol & Dhariwal, 2021) da mejor FID con el mismo cómputo. Cambia de programación si la calidad se estanca.
- **El embedding del paso temporal es frágil.** Pasar $t$ en bruto como float funciona para un juguete en 1-D pero falla con imágenes; usa siempre un embedding adecuado.
- **V-prediction frente a ε-prediction.** En regímenes estrechos (t muy pequeño o muy grande), $\epsilon$ tiene una relación señal-ruido pobre. La V-prediction ($v = \alpha \cdot \epsilon - \sigma \cdot x$) es más estable; SDXL, SD3 y Flux la usan.
- **Classifier-free guidance.** En la inferencia, calcula tanto el $\epsilon$ condicional como el incondicional y luego $\epsilon_{\text{cfg}} = (1 + w) \cdot \epsilon_{\text{cond}} - w \cdot \epsilon_{\text{uncond}}$ con $w \approx 3\text{-}7$. Se cubre en la Lección 08.
- **1000 pasos son muchos.** En producción se usa DDIM (20-50 pasos), DPM-Solver (10-20 pasos) o destilación (1-4 pasos). Ver la Lección 12.

## Úsalo

| Rol | Stack típico en 2026 |
|------|-----------------------|
| Difusión en espacio de píxeles (pequeña, de juguete) | DDPM + U-Net |
| Difusión latente de imagen | encoder VAE + U-Net o DiT (Lección 07) |
| Difusión latente de vídeo | DiT espaciotemporal (Sora, Veo, WAN) |
| Difusión latente de audio | Encodec + transformer de difusión |
| Ciencia (moléculas, proteínas, física) | Difusión equivariante (EDM, RFdiffusion, AlphaFold3) |

La difusión es la columna vertebral generativa universal. El flow matching (Lección 13) es el competidor de 2024-2026 que suele ganar en velocidad de inferencia con la misma calidad.

## Ponlo en producción

Guarda `outputs/skill-diffusion-trainer.md`. La Skill toma un dataset + un presupuesto de cómputo y produce: programación (lineal/coseno/sigmoide), objetivo de predicción (ε/v/x), número de pasos, escala de guidance, familia de samplers y un protocolo de evaluación.

## Ejercicios

1. **Fácil.** Cambia T de 40 a 10 en `code/main.py`. ¿Cómo se degrada la calidad de las muestras (histograma visual de las salidas)? ¿En qué T colapsa la estructura de dos modos?
2. **Media.** Cambia de ε-prediction a v-prediction. Re-deriva el paso inverso. Compara la calidad final de las muestras.
3. **Difícil.** Añade classifier-free guidance. Condiciona con una etiqueta de clase $c \in \lbrace 0, 1 \rbrace$, omítela el 10% de las veces durante el entrenamiento y, en el muestreo, usa $\epsilon = (1+w) \cdot \epsilon_{\text{cond}} - w \cdot \epsilon_{\text{uncond}}$. Mide la tasa de acierto del modo condicional en $w = 0, 1, 3, 7$.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Proceso directo | "Añadir ruido" | Cadena de Markov fija $q(x_t \mid x_{t-1})$ que destruye los datos. |
| Proceso inverso | "Eliminar ruido" | Cadena aprendida $p_\theta(x_{t-1} \mid x_t)$ que reconstruye los datos. |
| Programación de β | "La escalera de ruido" | Varianza por paso; lineal, coseno o sigmoide. |
| α̅ | "Alfa barra" | Producto acumulado $\prod (1 - \beta)$; da la forma cerrada $x_t$ a partir de $x_0$. |
| Pérdida simple | "MSE sobre el ruido" | $\lVert \epsilon - \epsilon_\theta(x_t, t) \rVert^2$; todas las derivaciones variacionales colapsan en esto. |
| ε-prediction | "Predecir ruido" | La salida es el ruido añadido; DDPM estándar. |
| V-prediction | "Predecir velocidad" | La salida es $\alpha \cdot \epsilon - \sigma \cdot x$; mejor condicionamiento a lo largo de t. |
| DDPM | "El paper" | Ho et al. 2020; β lineal, 1000 pasos, U-Net. |
| DDIM | "Sampler determinista" | Sampler no-Markov, 20-50 pasos, el mismo objetivo de entrenamiento. |
| Classifier-free guidance | "CFG" | Mezcla predicciones de ruido condicionales e incondicionales para amplificar el condicionamiento. |

## Nota de producción: la inferencia de difusión es un problema de número de pasos

El paper de DDPM ejecuta T=1000 pasos inversos. Nadie despliega eso en producción. Cada stack de inferencia real elige una de tres estrategias — y cada una encaja limpiamente con el planteamiento de producción de "¿de dónde viene la latencia?":

1. **Sampler más rápido, mismo modelo.** DDIM (20-50 pasos), DPM-Solver++ (10-20), UniPC (8-16). Sustitución directa del bucle inverso; los pesos entrenados de $\epsilon_\theta$ quedan intactos. Reduce la latencia 20-50×.
2. **Destilación.** Entrena a un estudiante para igualar al profesor en menos pasos: Progressive Distillation (2 → 1), Consistency Models (arbitrario → 1-4), LCM, SDXL-Turbo, SD3-Turbo. Reduce la latencia otros 5-10× y requiere reentrenamiento.
3. **Caché y compilación.** `torch.compile(unet, mode="reduce-overhead")`, los backends de difusión de TensorRT-LLM, atención `xformers`/SDPA, pesos bf16. Reduce la latencia por paso ~2×. Se combina con (1) y (2).

Para un servidor de difusión en producción, la conversación sobre presupuesto es la misma que la literatura de producción describe para los LLMs: la latencia es `num_steps × step_cost + VAE_decode`, el rendimiento es `batch_size × (num_steps × step_cost)^-1`. El TTFT es pequeño (un paso); el equivalente al TPOT es el tiempo de respuesta completo, porque la generación de imágenes es "todo de golpe" desde la perspectiva del usuario.

## Lecturas adicionales

- [Sohl-Dickstein et al. (2015). Deep Unsupervised Learning using Nonequilibrium Thermodynamics](https://arxiv.org/abs/1503.03585) — el paper de difusión, adelantado a su tiempo.
- [Ho, Jain, Abbeel (2020). Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) — DDPM.
- [Song, Meng, Ermon (2021). Denoising Diffusion Implicit Models](https://arxiv.org/abs/2010.02502) — DDIM, menos pasos.
- [Nichol & Dhariwal (2021). Improved DDPM](https://arxiv.org/abs/2102.09672) — programación coseno, varianza aprendida.
- [Dhariwal & Nichol (2021). Diffusion Models Beat GANs on Image Synthesis](https://arxiv.org/abs/2105.05233) — classifier guidance.
- [Ho & Salimans (2022). Classifier-Free Diffusion Guidance](https://arxiv.org/abs/2207.12598) — CFG.
- [Karras et al. (2022). Elucidating the Design Space of Diffusion-Based Generative Models (EDM)](https://arxiv.org/abs/2206.00364) — notación unificada, la receta más limpia.