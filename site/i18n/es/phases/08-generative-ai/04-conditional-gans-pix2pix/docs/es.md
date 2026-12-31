# GANs condicionales y Pix2Pix

> El primer gran desbloqueo de 2014-2017 fue controlar lo que genera una GAN. Adjunta una etiqueta, o una imagen, o una frase. Pix2Pix hizo la versión con imagen y sigue ganando a cualquier modelo genérico de texto-a-imagen en tareas estrechas de imagen-a-imagen.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 8 · 03 (GANs), Fase 4 · 06 (U-Net), Fase 3 · 07 (CNNs)
**Tiempo:** ~75 minutos

## El problema

Una GAN incondicional muestrea caras arbitrarias. Útil para una demo, inútil en producción. Lo que quieres es: *mapear un boceto a una foto*, *mapear un mapa a una foto aérea*, *mapear una escena diurna a nocturna*, *colorizar una imagen en灰 escala de grises*. En todos estos casos, se te da una imagen de entrada $x$ y debes producir $y$ con alguna correspondencia semántica. Hay muchas $y$ plausibles por cada $x$. El error cuadrático medio las aplana en una masa informe. Una pérdida adversarial no lo hace, porque "parecer real" es nítido.

La GAN condicional (Mirza & Osindero, 2014) añade una condición $c$ como entrada tanto a $G$ como a $D$. Pix2Pix (Isola et al., 2017) especializó esto: la condición es una imagen de entrada completa, el generador es una U-Net, el discriminador es un clasificador *por parches* (PatchGAN) y la pérdida es adversarial + L1. Esa receta supera a los modelos de texto-a-imagen entrenados desde cero en dominios estrechos de imagen-a-imagen incluso en 2026, porque se entrena con *datos pareados*: tienes exactamente la señal que necesitas.

## El concepto

![Pix2Pix: generador U-Net y discriminador PatchGAN](../assets/pix2pix.svg)

**G condicional.** $G(x, z) \to y$. En Pix2Pix, $z$ es dropout dentro de G (sin ruido de entrada — Isola descubrió que el ruido explícito era ignorado).

**D condicional.** $D(x, y) \to [0, 1]$. La entrada es el *par* (condición, salida). Esta es la diferencia clave: D debe juzgar si $y$ es consistente con $x$, no solo si $y$ parece real.

**Generador U-Net.** Codificador-decodificador con conexiones skip a través del cuello de botella. Critítico en tareas donde la entrada y la salida comparten estructura de bajo nivel (bordes, silueta). Sin los skips, el detalle de alta frecuencia desaparece.

**Discriminador PatchGAN.** En lugar de emitir una única puntuación real/falso, D emite una cuadrícula $N \times N$ donde cada celda juzga un campo receptivo de ~70×70 píxeles. Promediado. Esto es un supuesto de campo aleatorio de Markov: el realismo es local. Entrena mucho más rápido, menos parámetros, salida más nítida.

**Pérdida.**

```math
\begin{aligned}
\text{pérdida}_G &= -\log D(x, G(x)) + \lambda \cdot \lVert y - G(x) \rVert_1 \\
\text{pérdida}_D &= -\log D(x, y) - \log(1 - D(x, G(x)))
\end{aligned}
```

El término L1 estabiliza el entrenamiento y empuja a G hacia el objetivo conocido. L1 da bordes más nítidos que L2 (medianas, no medias). $\lambda = 100$ era el valor por defecto en Pix2Pix.

## CycleGAN — cuando no tienes pares

Pix2Pix necesita datos pareados $(x, y)$. CycleGAN (Zhu et al., 2017) elimina ese requisito a cambio de una pérdida adicional: la pérdida de *consistencia cíclica*. Dos generadores, $G: X \to Y$ y $F: Y \to X$. Entrénalos de modo que $F(G(x)) \approx x$ y $G(F(y)) \approx y$. Esto te permite traducir caballos a cebras, verano a invierno, sin ejemplos pareados.

En 2026, la imagen-a-imagen no pareada se hace sobre todo con difusión (ControlNet, IP-Adapter) en lugar de CycleGAN, pero la idea de consistencia cíclica sobrevive en casi todos los artículos de adaptación de dominio no pareada.

```figure
gx-patchgan
```

## Constrúyelo

`code/main.py` implementa una GAN condicional pequeña sobre datos 1-D. La condición $c$ es una etiqueta de clase (0 o 1). La tarea: producir una muestra de la distribución condicional para la clase dada.

### Paso 1: añade la condición a las entradas de G y de D

```python
def G(z, c, params):
    return mlp(concat([z, one_hot(c)]), params)

def D(x, c, params):
    return mlp(concat([x, one_hot(c)]), params)
```

La codificación one-hot es la forma más simple. Los modelos más grandes usan embeddings aprendidos, modulación FiLM o cross-attention.

### Paso 2: entrena la versión condicional

```python
for step in range(steps):
    x, c = sample_real_conditional()
    noise = sample_noise()
    update_D(x_real=x, x_fake=G(noise, c), c=c)
    update_G(noise, c)
```

El generador debe ajustar la distribución real *para la condición dada*, no la marginal.

### Paso 3: verifica la salida por clase

```python
for c in [0, 1]:
    samples = [G(noise, c) for noise in batch]
    mean_c = mean(samples)
    assert_near(mean_c, real_mean_for_class_c)
```

## Errores comunes

- **Condición ignorada.** G aprende a marginalizar y D nunca penaliza porque la señal de condición es débil. Solución: condiciona D de forma más agresiva (en capas tempranas, no solo en las últimas), usa un discriminador de proyección (Miyato & Koyama 2018).
- **Peso de L1 demasiado bajo.** G deriva hacia salidas reales arbitrarias, no fieles. Empieza con $\lambda \approx 100$ para tareas al estilo Pix2Pix.
- **Peso de L1 demasiado alto.** G produce salidas borrosas porque L1 sigue siendo una norma $L_p$. Bájalo progresivamente cuando el entrenamiento se estabilice.
- **Fuga del ground truth en D.** Concatena $(x, y)$ como entrada de D, no solo $y$. Sin esto, D no puede comprobar la consistencia.
- **Colapso de modos por clase.** Cada clase puede colapsar de forma independiente. Ejecuta comprobaciones de diversidad condicionales por clase.

## Úsalo

Estado de las tareas de imagen-a-imagen en 2026:

| Tarea | Mejor enfoque |
|------|---------------|
| Boceto → foto, mismo dominio, datos pareados | Pix2Pix / Pix2PixHD (sigue siendo rápido y nítido) |
| Boceto → foto, no pareado | ControlNet con un modelo de condicionamiento por scribbles |
| Segmentación semántica → foto | SPADE / GauGAN2 o SD + ControlNet-Seg |
| Transferencia de estilo | Difusión con IP-Adapter o LoRA; los métodos GAN son legado |
| Profundidad → foto | ControlNet-Depth sobre Stable Diffusion |
| Superresolución | Real-ESRGAN (GAN), ESRGAN-Plus, o SD-Upscale (difusión) |
| Colorización | ColTran, colorizadores basados en difusión, o Pix2Pix-color |
| Día → noche, estaciones, meteorología | CycleGAN o variantes basadas en ControlNet |

Pix2Pix sigue siendo la herramienta adecuada cuando (a) tienes miles de ejemplos pareados, (b) la tarea es estrecha y repetible, y (c) necesitas inferencia rápida. En tareas genéricas de dominio abierto, gana la difusión.

## Despliégalo

Guarda `outputs/skill-img2img-chooser.md`. La skill toma una descripción de la tarea, la disponibilidad de datos (pareados vs. no pareados, N muestras) y el presupuesto de latencia/calidad, y luego devuelve: enfoque (Pix2Pix, CycleGAN, variante de ControlNet, SDXL + IP-Adapter), requisitos de datos de entrenamiento, coste de inferencia y protocolo de evaluación (LPIPS, FID, específico de la tarea).

## Ejercicios

1. **Fácil.** Modifica `code/main.py` para añadir una tercera clase. Confirma que G sigue mapeando el ruido de cada clase al modo correcto.
2. **Medio.** Sustituye L1 por una pérdida de tipo perceptual en el entorno 1-D (p. ej., una D pequeña congelada que actúe como extractor de características). ¿Cambia la nitidez de la distribución condicional?
3. **Difícil.** Esboza un CycleGAN en el entorno 1-D: dos distribuciones, dos generadores, pérdida cíclica. Muestra que aprende a mapear entre ellas sin datos pareados.

## Términos clave

| Término | Lo que se dice | Lo que significa realmente |
|------|-----------------|-----------------------|
| GAN condicional | "Una GAN con etiquetas" | G(z, c), D(x, c). Las dos redes ven la condición. |
| Pix2Pix | "GAN de imagen-a-imagen" | cGAN pareado con G tipo U-Net y D tipo PatchGAN + pérdida L1. |
| U-Net | "Codificador-decodificador con skips" | Red conv simétrica; los skips preservan las altas frecuencias. |
| PatchGAN | "Clasificador de realismo local" | D emite una puntuación por parche en vez de una puntuación global. |
| CycleGAN | "Traducción de imagen no pareada" | Dos G + pérdida de consistencia cíclica; sin datos pareados. |
| SPADE | "GauGAN" | Normaliza las activaciones intermedias con el mapa semántico; de segmentación a imagen. |
| FiLM | "Modulación lineal por característica" | Transformación afín por característica a partir de la condición; condicionamiento barato. |

## Nota de producción: Pix2Pix como baseline limitado por latencia

Cuando tienes datos pareados y una tarea estrecha (boceto → render, mapa semántico → foto, día → noche), la inferencia en un solo paso de Pix2Pix gana a la difusión en un orden de magnitud de latencia. La comparación en producción suele ser:

| Ruta | Pasos | Latencia típica a 512² en una sola L4 |
|------|-------|----------------------------------------|
| Pix2Pix (forward de U-Net) | 1 | ~30 ms |
| SD-Inpaint o SD-Img2Img | 20 | ~1.2 s |
| SDXL-Turbo Img2Img | 1-4 | ~0.15-0.35 s |
| ControlNet + SDXL base | 20-30 | ~3-5 s |

Pix2Pix gana en rendimiento en lotes estáticos (cada petición consume los mismos FLOPs). La difusión gana en calidad y generalización. La jugada moderna suele ser desplegar un modelo destilado al estilo Pix2Pix para la tarea estrecha y una difusión de respaldo para las entradas de cola.

## Lectura adicional

- [Mirza & Osindero (2014). Conditional Generative Adversarial Nets](https://arxiv.org/abs/1411.1784) — el artículo de la cGAN.
- [Isola et al. (2017). Image-to-Image Translation with Conditional Adversarial Networks](https://arxiv.org/abs/1611.07004) — Pix2Pix.
- [Zhu et al. (2017). Unpaired Image-to-Image Translation using Cycle-Consistent Adversarial Networks](https://arxiv.org/abs/1703.10593) — CycleGAN.
- [Wang et al. (2018). High-Resolution Image Synthesis with Conditional GANs](https://arxiv.org/abs/1711.11585) — Pix2PixHD.
- [Park et al. (2019). Semantic Image Synthesis with Spatially-Adaptive Normalization](https://arxiv.org/abs/1903.07291) — SPADE / GauGAN.
- [Miyato & Koyama (2018). cGANs with Projection Discriminator](https://arxiv.org/abs/1802.05637) — el D de proyección.