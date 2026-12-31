# GANs — Generador vs Discriminador

> El truco de Goodfellow en 2014 fue saltarse por completo la densidad. Dos redes. Una genera fakes. Otra los caza. Pelean hasta que los fakes son indistinguibles de lo real. No debería funcionar. A menudo no funciona. Cuando funciona, las muestras siguen siendo las más nítidas de la literatura para dominios estrechos.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 3 · 02 (Backprop), Fase 3 · 08 (Optimizadores), Fase 8 · 02 (VAE)
**Tiempo:** ~75 minutos

## El problema

Las VAEs producen muestras borrosas porque su pérdida MSE del decodificador es la óptima de Bayes para la imagen *media* — y la media de muchos dígitos plausibles es un dígito borroso. Quieres una pérdida que recompense la *plausibilidad*, no la proximidad píxel a píxel a un objetivo concreto. No hay forma cerrada para la plausibilidad. Tienes que aprenderla.

La idea de Goodfellow: entrenar un clasificador $D(x)$ para distinguir imágenes reales de fakes. Entrenar un generador $G(z)$ para engañar a $D$. La señal de pérdida para $G$ es lo que $D$ cree actualmente que hace que algo parezca real. Esta señal se actualiza a medida que $G$ mejora, persiguiendo un objetivo en movimiento. Si ambas redes convergen, $G$ ha aprendido la distribución de los datos sin haber escrito nunca `log p(x)`.

Esto es entrenamiento adversarial. La matemática es un juego minimax:

```math
\min_G \max_D \; \mathbb{E}_{\text{real}}[\log D(x)] + \mathbb{E}_{\text{falso}}[\log(1 - D(G(z)))]
```

En 2026 las GANs ya no son el generador SOTA (la difusión y el flow matching se comieron esa corona). Pero StyleGAN 2/3 siguen siendo los modelos de rostros más nítidos jamás publicados, los discriminadores GAN se usan como *pérdidas perceptuales* en el entrenamiento de difusión, y el entrenamiento adversarial impulsa las destilaciones rápidas de 1 paso (SDXL-Turbo, SD3-Turbo, LCM) que permiten poner la difusión en tiempo real en producción.

## El concepto

![Entrenamiento de una GAN: generador y discriminador en un juego minimax](../assets/gan.svg)

**Generador $G(z)$.** Mapea un vector de ruido $z \sim \mathcal{N}(0, I)$ a una muestra $\hat{x}$. Una red con forma de decodificador (densa o de convolución transpuesta).

**Discriminador $D(x)$.** Mapea una muestra a una probabilidad escalar (o score). Real → 1, fake → 0.

**Pérdida.** Dos actualizaciones alternantes:

- **Entrenar $D$:** $\text{pérdida}_D = -[ \log D(x) + \log(1 - D(G(z))) ]$. Entropía cruzada binaria con las etiquetas real=1 y falsa=0.
- **Entrenar $G$:** $\text{pérdida}_G = -\log D(G(z))$. Esta es la forma *no saturante* que usó Goodfellow (la original, $\log(1 - D(G(z)))$, satura y mata los gradientes cuando $D$ está seguro).

**Bucle de entrenamiento.** Un paso de $D$, un paso de $G$. Repetir.

**Por qué funciona.** Si $G$ coincide perfectamente con $p_{\text{data}}$, entonces $D$ no puede hacer mejor que el azar y produce 0.5 en todas partes; $G$ deja de recibir gradiente. Equilibrio.

**Por qué se rompe.** Colapso de modos ($G$ encuentra un modo que $D$ no puede clasificar y lo acuña para siempre), gradiente que se desvanece ($D$ aprende demasiado rápido y $\log D$ satura), inestabilidad de entrenamiento (learning rates, batch sizes, cualquier cosa).

## Variantes que hicieron funcionar las GANs

| Año | Innovación | Solución |
|------|------------|-----|
| 2015 | DCGAN | Conv/deconv, batch norm, LeakyReLU — la primera arquitectura estable. |
| 2017 | WGAN, WGAN-GP | Reemplaza BCE por distancia de Wasserstein + penalización de gradiente. Arregla el gradiente que se desvanece. |
| 2017 | Normalización espectral | Acota Lipschitz al discriminador. Todavía se usa en los discriminadores de 2026. |
| 2018 | Progressive GAN | Entrena primero a baja resolución y añade capas. Primeros resultados a megapíxeles. |
| 2019 | StyleGAN / StyleGAN2 | Red de mapeo + adaptive instance norm. Estado del arte para fotorrealismo en dominio fijo. |
| 2021 | StyleGAN3 | Alias-free, equivariante a traslaciones — sigue siendo el estándar de oro en rostros en 2026. |
| 2022 | StyleGAN-XL | Condicional, consciente de clases, a mayor escala. |
| 2024 | R3GAN | Se renueva con regularización más fuerte; funciona a 1024² sin trucos. |

```figure
gan-minimax
```

## Constrúyelo

`code/main.py` entrena una GAN diminuta sobre datos 1-D: una mezcla de dos gaussianas. El generador y el discriminador son MLPs de una sola capa oculta. Implementamos forward, backward y el bucle minimax a mano. El objetivo es ver los dos modos de fallo clave (colapso de modos + gradiente que se desvanece) a medida que ocurren.

### Paso 1: la pérdida no saturante

La pérdida Goodfellow vanilla $\log(1 - D(G(z)))$ va a 0 cuando D clasifica el fake de G como fake con alta confianza. En ese punto el gradiente para G es básicamente cero — G no puede mejorar. La forma no saturante $-\log D(G(z))$ tiene la asíntota opuesta: explota cuando D está seguro, dándole a G una señal fuerte.

```python
def g_loss(d_fake):
    # maximize log D(G(z))  <=>  minimize -log D(G(z))
    return -sum(math.log(max(p, 1e-8)) for p in d_fake) / len(d_fake)
```

### Paso 2: un paso de discriminador por cada paso de generador

```python
for step in range(steps):
    # train D
    real_batch = sample_real(batch_size)
    fake_batch = [G(z) for z in sample_noise(batch_size)]
    update_D(real_batch, fake_batch)

    # train G
    fake_batch = [G(z) for z in sample_noise(batch_size)]  # fresh fakes
    update_G(fake_batch)
```

Fakes frescos para G; si no, los gradientes quedan obsoletos.

### Paso 3: vigila el colapso de modos

```python
if step % 200 == 0:
    samples = [G(z) for z in sample_noise(500)]
    mode_a = sum(1 for s in samples if s < 0)
    mode_b = 500 - mode_a
    if min(mode_a, mode_b) < 50:
        print("  [!] mode collapse: one mode is starved")
```

El síntoma canónico: uno de los dos modos reales deja de generarse. El discriminador deja de corregirlo porque nunca lo ve como fake.

## Errores comunes

- **Discriminador demasiado fuerte.** Reduce el learning rate de D en un factor de 2-5x, o añade ruido de instancia o de capa. Si D alcanza >95% de accuracy, G está muerto.
- **El generador memoriza un modo.** Añade ruido a las entradas de D, usa una capa de minibatch-discriminator o pasa a WGAN-GP.
- **Batch norm que filtra estadísticas.** El batch real + el batch fake pasando por la misma capa de BN mezclan sus estadísticas. Usa instance norm o spectral norm en su lugar.
- **Manipulación del Inception score.** FID e IS son ruidosos con pocas muestras. Usa ≥10k muestras al evaluar.
- **El muestreo one-shot miente en tareas condicionales.** Todavía necesitas escalas CFG, trucos de truncamiento y re-muestreo para obtener salidas usables.

## Úsalo

El stack de GANs de 2026:

| Situación | Elección |
|-----------|------|
| Rostros humanos fotorrealistas, pose fija | StyleGAN3 (el más nítido, el más pequeño) |
| Rostros anime / estilizados | StyleGAN-XL o Stable Diffusion LoRA |
| Traducción imagen a imagen | Pix2Pix / CycleGAN (Fase 8 · 04) o ControlNet (Fase 8 · 08) |
| Texto a imagen rápido en 1 paso | Destilación adversarial de difusión (SDXL-Turbo, SD3-Turbo) |
| Pérdida perceptual dentro de un entrenador de difusión | Pequeño discriminador GAN sobre recortes de imagen |
| Cualquier cosa multi-modal y abierta | No lo hagas — usa difusión o flow matching |

Las GANs son nítidas pero estrechas. Cuando tu dominio se abre —fotos, prompts de texto arbitrarios, video— cambia a difusión. El truco adversarial sobrevive como componente (pérdidas perceptuales, destilación), no como generador independiente.

## Lánzalo

Guarda `outputs/skill-gan-debugger.md`. La skill toma una ejecución de GAN que falla (curvas de pérdida, cuadrícula de muestras, tamaño del dataset) y devuelve una lista priorizada de causas probables, arreglos de una línea y un protocolo de re-ejecución.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` con la configuración por defecto. Luego fija `D_LR = 5 * G_LR` y vuelve a ejecutar. ¿Qué tan rápido colapsa la pérdida de G a una constante?
2. **Medio.** Reemplaza la pérdida BCE de Goodfellow por la pérdida WGAN: $\text{pérdida}_D = \mathbb{E}[D(\text{falso})] - \mathbb{E}[D(\text{real})]$, $\text{pérdida}_G = -\mathbb{E}[D(\text{falso})]$, y recorta los pesos de D a `[-0.01, 0.01]`. ¿Es más estable el entrenamiento? Compara la convergencia en tiempo de reloj (wall-clock).
3. **Difícil.** Extiende el ejemplo 1-D a datos 2-D (mezcla de 8 gaussianas en un anillo). Registra cuántos de los 8 modos captura el generador en los pasos 1k, 5k, 10k. Implementa discriminación por minibatch y vuelve a medir.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Generador | "G" | Red de ruido a muestra, `G: z → x̂`. |
| Discriminador | "D" | Clasificador `D: x → [0, 1]`, real vs fake. |
| Minimax | "El juego" | $\min_G \max_D$ de un objetivo conjunto. |
| Pérdida no saturante | "El arreglo" | Usa $-\log D(G(z))$ para G en lugar de $\log(1 - D(G(z)))$. |
| Colapso de modos | "G memorizó una cosa" | El generador produce pocas salidas distintas pese a datos diversos. |
| WGAN | "Wasserstein" | Reemplaza BCE por distancia Earth-Mover + penalización de gradiente; gradiente más suave. |
| Spectral norm | "Truco de Lipschitz" | Restringe las normas de los pesos de D para acotar su pendiente; estabiliza el entrenamiento. |
| StyleGAN | "La que funciona" | Red de mapeo + AdaIN; la mejor de su clase para rostros, todavía en 2026. |

## Nota de producción: la inferencia one-shot es la ventaja duradera de las GANs

Las GANs ya no ganan en calidad de muestras para generación de dominio abierto, pero siguen ganando en costo de inferencia. En el vocabulario de la literatura de inferencia en producción, una GAN tiene:

- **Sin etapas de prefill ni decode.** Una única pasada forward $G(z)$. TTFT ≈ latencia total.
- **Sin presión de KV-cache.** El único estado son los pesos. El batch size está acotado por la memoria de activaciones, no por la caché.
- **Batching continuo trivial.** Como cada petición toma los mismos FLOPs fijos, un batch estático en la ocupación objetivo del servidor suele ser óptimo. No se necesita un planificador in-flight.

Por eso la destilación GAN (SDXL-Turbo, SD3-Turbo, ADD, LCM) es la técnica dominante para texto a imagen rápido en 2026: colapsa un pipeline de difusión de 20-50 pasos en 1-4 pasadas forward tipo GAN mientras conserva la distribución de una base de difusión. La pérdida adversarial sobrevive como un ajuste de entrenamiento para convertir generadores lentos en rápidos.

## Lecturas adicionales

- [Goodfellow et al. (2014). Generative Adversarial Nets](https://arxiv.org/abs/1406.2661) — el paper original de las GANs.
- [Radford et al. (2015). Unsupervised Representation Learning with DCGAN](https://arxiv.org/abs/1511.06434) — la primera arquitectura estable.
- [Arjovsky, Chintala, Bottou (2017). Wasserstein GAN](https://arxiv.org/abs/1701.07875) — WGAN.
- [Miyato et al. (2018). Spectral Normalization for GANs](https://arxiv.org/abs/1802.05957) — SN.
- [Karras et al. (2020). Analyzing and Improving the Image Quality of StyleGAN](https://arxiv.org/abs/1912.04958) — StyleGAN2.
- [Karras et al. (2021). Alias-Free Generative Adversarial Networks](https://arxiv.org/abs/2106.12423) — StyleGAN3.
- [Sauer et al. (2023). Adversarial Diffusion Distillation](https://arxiv.org/abs/2311.17042) — SDXL-Turbo.