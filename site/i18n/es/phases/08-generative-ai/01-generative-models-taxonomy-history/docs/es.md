# Modelos Generativos — Taxonomía e Historia

> Todo modelo de imagen, de texto, de vídeo y de 3D encaja en una de cinco categorías. Elige la categoría equivocada y pelearás contra las matemáticas durante semanas. Elige la correcta y los últimos doce años de avances del campo se apilan de forma ordenada en tu cabeza.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 2 (Fundamentos de ML), Fase 3 (Núcleo de Deep Learning), Fase 7 · 14 (Transformers)
**Tiempo:** ~45 minutos

## El Problema

Un modelo generativo hace una sola cosa: dadas muestras de entrenamiento extraídas de alguna distribución desconocida $p_{\text{data}}(x)$, producir nuevas muestras que parezcan provenir de la misma distribución. Rostros, oraciones, archivos MIDI, estructuras de proteínas — todos son el mismo problema si entrecierras los ojos.

El inconveniente es que $p_{\text{data}}$ vive en un espacio con millones de dimensiones (una imagen RGB de 512x512 tiene ~786k dimensiones), las muestras se sitúan sobre una variedad delgada dentro de ese espacio, y solo tienes quizá 10M de ejemplos. Calcular la densidad por fuerza bruta es inviable. Todo modelo generativo es un compromiso que cambia un problema difícil por uno ligeramente menos difícil.

Cinco familias han sobrevivido los últimos doce años. Saber qué compromiso hace cada familia te dice por qué gana en algunas tareas y colapsa en otras.

## El Concepto

![Cinco familias de modelos generativos — taxonomía según qué modelan](../assets/taxonomy.svg)

**1. Densidad explícita y tratable.** Escribe $\log p(x)$ como una suma que realmente puedas evaluar. Los modelos autorregresivos (PixelCNN, WaveNet, GPT) factorizan $p(x) = \prod_i p(x_i \mid x_{<i})$. Los normalizing flows (RealNVP, Glow) construyen $p(x)$ como una transformación invertible de una base simple. Pro: verosimilitud exacta, función de pérdida de entrenamiento limpia. Con: la inferencia autorregresiva es secuencial (lenta para secuencias largas), los flows requieren arquitecturas invertibles (restrictivo a nivel arquitectónico).

**2. Densidad explícita y aproximada.** Acota $\log p(x)$ por abajo (ELBO) y optimiza la cota. Los VAE (Kingma 2013) usan un encoder-decoder con un posterior variacional. Los modelos de difusión (DDPM, Ho 2020) entrenan un denoiser que optimiza implícitamente un ELBO ponderado. La difusión es el backbone dominante para imagen, vídeo y 3D en 2026.

**3. Densidad implícita.** Omite la densidad por completo; aprende un generador $G(z)$ que produce muestras y un discriminador $D(x)$ que distingue lo real de lo falso. GANs (Goodfellow 2014). Rápidas en inferencia (una pasada forward) pero notoriamente inestables durante el entrenamiento. StyleGAN 1/2/3 sigue siendo el estado del arte en fotorrealismo de dominio fijo (rostros, dormitorios) incluso en 2026.

**4. Basado en score / tiempo continuo.** Aprende directamente el gradiente de la log-densidad $\nabla_x \log p(x)$ (el score). Song & Ermon (2019) demostraron que el score matching generaliza la difusión a un SDE. El flow matching (Lipman 2023) es la gran novedad de 2024-2026: entrenamiento sin simulación, trayectorias más rectas y un muestreo 4-10x más rápido que DDPM. Stable Diffusion 3, Flux y AudioCraft 2 todos usan flow matching.

**5. Autorregresivo basado en tokens sobre códigos discretos.** Comprime datos de alta dimensión con un VQ-VAE o un cuantizador residual en una secuencia corta de tokens discretos, y luego usa un Transformer para modelar la secuencia de tokens. Parti, MuseNet, AudioLM, VALL-E y el tokenizador de parches de Sora usan este método. Esta es la categoría 1 más un tokenizador aprendido.

## Una breve historia

| Año | Modelo | Por qué importó |
|------|-------|-----------------|
| 2013 | VAE (Kingma) | Primer modelo generativo profundo con una función de pérdida de entrenamiento utilizable. |
| 2014 | GAN (Goodfellow) | Densidad implícita, sin verosimilitud — muestras sorprendentemente nítidas. |
| 2015 | DRAW, PixelCNN | Generación de imágenes secuencial. |
| 2017 | Glow, RealNVP | Flows invertibles; verosimilitud exacta con profundidad. |
| 2017 | Progressive GAN | Primeros rostros en megapíxeles. |
| 2019 | StyleGAN / StyleGAN2 | Rostros fotorrealistas que aún son difíciles de superar en ese único dominio. |
| 2020 | DDPM (Ho) | La difusión se vuelve práctica. |
| 2021 | CLIP, DALL-E 1, VQGAN | El text-to-image se vuelve mainstream. |
| 2022 | Imagen, Stable Diffusion 1, DALL-E 2 | Difusión latente + condicionamiento por texto = tecnología commodity. |
| 2022 | ControlNet, LoRA | Control fino sobre difusión preentrenada. |
| 2023 | SDXL, Midjourney v5, Flow matching | Escala + mejores dinámicas de entrenamiento. |
| 2024 | Sora, Stable Diffusion 3, Flux.1 | Difusión de vídeo; el flow matching gana. |
| 2025 | Veo 2, Kling 1.5, Runway Gen-3, Nano Banana | Vídeo de calidad de producción. |
| 2026 | Consistency + Rectified Flow | Muestreo en un paso a partir de backbones de difusión. |

## El triaje de cinco preguntas

Cuando aparece un nuevo artículo de modelo generativo, responde estas cinco preguntas antes de leer la sección de método.

1. **¿Qué se está modelando?** ¿Píxeles, latentes, tokens discretos, Gaussians 3D, mallas, formas de onda?
2. **¿La densidad es explícita o implícita?** ¿Escriben $\log p(x)$?
3. **¿Muestreo: one-shot o iterativo?** Iterativo significa inferencia más lenta; one-shot normalmente significa adversarial o destilado.
4. **¿Condicionamiento: incondicional, clase, texto, imagen, pose?** Esto determina la función de pérdida y el andamiaje de la arquitectura.
5. **¿Evaluación: FID, CLIP score, IS, preferencia humana, precisión en la tarea?** Cada una tiene modos de fallo conocidos (ver Lección 14).

Volverás a responder estas cinco en cada lección de esta fase. Al final, serán un reflejo.

```figure
autoencoder-bottleneck
```

## Constrúyelo

El código de esta lección es una visualización ligera: ajustar una mezcla de Gaussianas 1-D a partir de muestras usando tres enfoques de juguete (densidad por kernel, histograma discreto y un generador "GAN-ish" del vecino más cercano) para que puedas ver la diferencia entre densidad explícita vs implícita en un problema que puedes imprimir en una sola pantalla.

Ejecuta `code/main.py`. Extrae 2000 muestras de una mezcla de Gaussianas de dos modos y luego imprime:

```
explicit density (histogram): p(x in [-0.5, 0.5]) ≈ 0.38
approximate density (KDE):     p(x in [-0.5, 0.5]) ≈ 0.41
implicit (nearest-sample gen): 20 new samples printed, no p(x)
```

Fíjate: los dos primeros te permiten preguntar "¿qué tan probable es este punto?". El tercero no puede. Esta es la distinción *explícito vs implícito* que importará en cada lección futura.

## Úsalo

¿Qué familia, para qué tarea, en 2026?

| Tarea | Mejor familia | Por qué |
|------|-------------|-----|
| Rostros fotorrealistas, dominio estrecho | StyleGAN 2/3 | Aún los más nítidos, la inferencia más rápida. |
| Text-to-image general | Difusión latente + flow matching | SD3, Flux.1, DALL-E 3. |
| Text-to-image rápido | Rectified flow + destilación | SDXL-Turbo, SD3-Turbo, LCM. |
| Text-to-video | Diffusion Transformer + flow matching | Sora, Veo 2, Kling. |
| Voz + música | AR basado en tokens (AudioLM, VALL-E, MusicGen) o flow matching (AudioCraft 2) | Los tokens discretos escalan a bajo coste. |
| Escenas 3D | Ajuste con Gaussian Splatting, prior de difusión | 3D-GS para reconstrucción, difusión para síntesis de nuevas vistas. |
| Estimación de densidad (sin muestreo) | Flows | La única familia con $\log p(x)$ exacto. |
| Simulación / física | Flow matching, score SDE | Trayectorias en línea recta, campos vectoriales suaves. |

## Publícalo

Guárdalo como `outputs/skill-model-chooser.md`.

La skill recibe una descripción de tarea y devuelve: (1) qué familia usar, (2) una lista clasificada de tres opciones open y tres opciones hosted, (3) el modo de fallo probable que debes vigilar, y (4) un presupuesto de cómputo/tiempo.

## Ejercicios

1. **Fácil.** Para cada uno de estos cinco productos, identifica la familia y el backbone: ChatGPT image, Midjourney v7, Sora, Runway Gen-3, ElevenLabs. La evidencia debe provenir de informes técnicos públicos.
2. **Medio.** El artículo que vas a leer mañana afirma un muestreo 100x más rápido que la difusión. Escribe tres preguntas para comprobar si esa aceleración sobrevive al condicionamiento y a la alta resolución.
3. **Difícil.** Toma un dominio que te importe (p. ej. estructura de proteínas, CAD, moléculas, trayectorias). Responde el triaje de cinco preguntas para el modelo SOTA actual en ese dominio y esboza qué cambiaría un modelo mejor.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| Modelo generativo | "Crea cosas nuevas" | Aprende un sampler para $p_{\text{data}}(x)$, opcionalmente expone $\log p(x)$. |
| Densidad explícita | "La puedes evaluar" | El modelo proporciona $\log p(x)$ en forma cerrada o tratable. |
| Densidad implícita | "Estilo GAN" | Solo un sampler — no hay forma de evaluar $p(x)$ de un punto dado. |
| ELBO | "Cota inferior de la evidencia" | Una cota inferior tratable de $\log p(x)$; los VAE y la difusión la optimizan. |
| Score | "Gradiente de la log-densidad" | $\nabla_x \log p(x)$; los modelos de difusión y SDE aprenden este campo. |
| Hipótesis de la variedad | "Los datos viven en una superficie" | Los datos de alta dimensión se concentran en una variedad de baja dimensión; por eso funciona la reducción de dimensionalidad. |
| Autorregresivo | "Predice la siguiente pieza" | Factoriza la conjunta como producto de condicionales. |
| Latente | "Código comprimido" | Representación de baja dimensión desde la cual un decoder puede reconstruir la entrada. |

## Nota de producción: cinco familias, cinco formas de inferencia

Cada familia se corresponde con una curva de coste distinta en el servidor de inferencia. La literatura de inferencia en producción enmarca la inferencia de LLM como prefill + decode; la misma descomposición aplica aquí:

- **Autorregresivo (categorías 1 y 5).** El decode secuencial domina la latencia; KV-cache, continuous batching y speculative decoding aplican directamente.
- **VAE / difusión / flow matching (categorías 2 y 4).** No hay decode en el sentido de LLM. Coste = `num_steps × step_cost`, y el `step_cost` es un forward de un transformer o una U-Net a la resolución latente completa. Los controles de producción son el número de pasos (DDIM / DPM-Solver / destilación), el tamaño de batch y la precisión (bf16 / fp8 / int4).
- **GAN (categoría 3).** Una pasada forward. Sin schedule, sin KV-cache. TTFT ≈ latencia total. Por eso StyleGAN sigue ganando en UX de dominio estrecho.

Cuando veas "más rápido que la difusión" en el resumen de un artículo, tradúcelo a "menos pasos × mismo coste por paso" o "mismos pasos × coste por paso más bajo". Todo lo demás es marketing.

## Lecturas adicionales

- [Goodfellow et al. (2014). Generative Adversarial Nets](https://arxiv.org/abs/1406.2661) — el artículo de las GAN.
- [Kingma & Welling (2013). Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114) — el artículo de los VAE.
- [Ho, Jain, Abbeel (2020). Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) — el artículo de DDPM.
- [Song et al. (2021). Score-Based Generative Modeling through SDEs](https://arxiv.org/abs/2011.13456) — la difusión como un SDE.
- [Lipman et al. (2023). Flow Matching for Generative Modeling](https://arxiv.org/abs/2210.02747) — el artículo del flow matching.
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) — Stable Diffusion 3.