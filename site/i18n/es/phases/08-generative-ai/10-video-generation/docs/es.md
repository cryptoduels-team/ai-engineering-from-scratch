# Generación de video

> Una imagen es un tensor 2-D. Un video es uno 3-D. La teoría es la misma; el cómputo es 10-100x más costoso. El Sora de OpenAI (febrero de 2024) demostró que era posible. Para 2026, Veo 2, Kling 1.5, Runway Gen-3, Pika 2.0 y WAN 2.2 entregan video de producción desde texto a 1080p — y el stack de pesos abiertos (CogVideoX, HunyuanVideo, Mochi-1, WAN 2.2) va 12 meses detrás.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 8 · 07 (Latent Diffusion), Fase 7 · 09 (ViT), Fase 8 · 06 (DDPM)
**Tiempo:** ~45 minutos

## El problema

Un video de 10 segundos a 1080p y 24fps son 240 fotogramas de 1920×1080×3 píxeles. Eso da ~1.5 GB de datos crudos por clip. La difusión en espacio de píxeles es inviable. Necesitas:

1. **Compresión espacio-temporal.** Un VAE que codifique videos, no fotogramas, en una secuencia de parches espacio-temporales.
2. **Coherencia temporal.** Los fotogramas deben compartir contenido, iluminación e identidad de objetos a lo largo de segundos. La red tiene que modelar el movimiento.
3. **Presupuesto de cómputo.** El entrenamiento en video es 10-100x más caro que en imagen para el mismo tamaño de modelo.
4. **Condicionamiento.** Texto, imagen (primer fotograma), audio u otro video. La mayoría de los modelos de producción acepta los cuatro.

La arquitectura que resolvió esto es el **Diffusion Transformer (DiT)** aplicado a parches espacio-temporales, entrenado con enormes conjuntos de datos de (prompt, caption, video). La misma pérdida de difusión que en la Lección 06.

## El concepto

![Difusión de video: división en parches, procesamiento con DiT y decodificación](../assets/video-generation.svg)

### Parcheo

Codifica el video con un VAE 3D (compresión espacio-temporal aprendida). El latente tiene forma `[T_latent, H_latent, W_latent, C_latent]`. Divídelo en parches de tamaño `[t_p, h_p, w_p]`. Para modelos tipo Sora, `t_p = 1` (parches por fotograma) o `t_p = 2` (cada dos fotogramas). Un video de 10 segundos a 1080p se comprime a ~20.000-100.000 parches.

### DiT espacio-temporal

Un Transformer procesa la secuencia plana de parches. Cada parche tiene un embedding posicional 3D (tiempo + y + x). La atención suele factorizarse:

- **Atención espacial** dentro de los parches de cada fotograma.
- **Atención temporal** entre fotogramas en la misma posición espacial.
- **Atención 3D completa** cuesta 16-100x más; se usa solo a baja resolución o en investigación.

### Condicionamiento por texto

Cross-attention con un codificador de texto grande (T5-XXL para Sora, CogVideoX-5B usa T5-XXL). Los prompts largos importan — el conjunto de entrenamiento de Sora tenía re-captions densas generadas con GPT, con un promedio de 200 tokens por clip.

### Entrenamiento

Pérdida de difusión estándar (predicción de ε o de v) sobre latentes espacio-temporales. Datos: video web + ~100M de clips curados + captions de texto sintéticas. Cómputo: más de 10.000 horas de GPU incluso para una ejecución de investigación pequeña; a escala de Sora son más de 100.000.

## El panorama de producción en 2026

| Modelo | Fecha | Duración máx. | Res. máx. | ¿Pesos abiertos? | Destacado |
|-------|------|--------------|---------|---------------|---------|
| Sora (OpenAI) | 2024-02 | 60s | 1080p | No | Primer modelo en mostrar propiedades de simulador del mundo a escala |
| Sora Turbo | 2024-12 | 20s | 1080p | No | Sora de producción con inferencia 5x más rápida |
| Veo 2 (Google) | 2024-12 | 8s | 4K | No | La mayor calidad + física en 2025 |
| Veo 3 | 2025 Q3 | 15s | 4K | No | Audio nativo y control de cámara más fuerte |
| Kling 1.5 / 2.1 (Kuaishou) | 2024-2025 | 10s | 1080p | No | El mejor movimiento humano en el Q1 de 2025 |
| Runway Gen-3 Alpha | 2024-06 | 10s | 768p | No | Herramientas de video profesionales por encima |
| Pika 2.0 | 2024-10 | 5s | 1080p | No | La mayor consistencia de personajes |
| CogVideoX (THUDM) | 2024 | 10s | 720p | Sí (2B, 5B) | Primer video abierto a escala 5B |
| HunyuanVideo (Tencent) | 2024-12 | 5s | 720p | Sí (13B) | SOTA abierto a finales de 2024 |
| Mochi-1 (Genmo) | 2024-10 | 5.4s | 480p | Sí (10B) | La licencia más permisiva |
| WAN 2.2 (Alibaba) | 2025-07 | 5s | 720p | Sí | El modelo abierto más fuerte a mediados de 2025 |

Los pesos abiertos están cerrando la brecha más rápido que en el espacio de imagen: los LoRA de HunyuanVideo + WAN 2.2 ya impulsan la mayoría de los flujos de trabajo de código abierto a mediados de 2026.

```figure
video-diffusion-denoise
```

## Constrúyelo

`code/main.py` simula la idea central del DiT espacio-temporal: parchear un pequeño video sintético, añadir un embedding posicional por parche y desruidizar toda la secuencia con una atención estilo Transformer sobre los parches. Sin numpy; Python puro. Mostramos que la coherencia temporal emerge incluso en 1-D cuando los parches de fotogramas adyacentes comparten un denoiser y embeddings posicionales.

### Paso 1: parchear un "video" 1-D sintético

```python
def make_video(T_frames=8, rng=None):
    # un «video» es una secuencia de valores en 1-D que siguen una trayectoria suave
    base = rng.gauss(0, 1)
    return [base + 0.3 * t + rng.gauss(0, 0.1) for t in range(T_frames)]
```

### Paso 2: embedding posicional por fotograma

```python
def pos_embed(t, dim):
    return sinusoidal(t, dim)
```

### Paso 3: el denoiser ve la secuencia completa

En lugar de desruidizar cada fotograma por separado, nuestra pequeña red concatena los valores de todos los fotogramas + sus embeddings posicionales y predice el ruido de todos los fotogramas en conjunto.

### Paso 4: prueba de coherencia temporal

Tras entrenar, muestrea un video. Mide el delta de fotograma a fotograma. Si el modelo aprendió la estructura temporal, los deltas se mantienen menores que al muestrear cada fotograma de forma independiente.

## Errores comunes

- **Muestreo independiente por fotograma = parpadeo.** Si ejecutas difusión de imagen sobre cada fotograma por separado, la salida parpadea porque el ruido de cada fotograma es independiente. La difusión en video lo corrige acoplando los fotogramas mediante atención o ruido compartido.
- **Atención 3D ingenua = OOM.** La atención 3D completa sobre un latente de 10 segundos a 1080p son cientos de miles de millones de operaciones. Factoriza en espacial + temporal.
- **El captioning de los datos importa más que el tamaño.** La principal mejora de Sora sobre trabajos previos fue entrenar con ~10x más captions detalladas (clips re-etiquetados con GPT-4). El informe técnico de OpenAI es explícito sobre esto.
- **Condicionamiento por primer fotograma.** La mayoría de los modelos de producción también acepta una imagen como primer fotograma. Este es el modo "image-to-video"; el entrenamiento incluye esta variante.
- **Deriva física.** Los clips largos (>10s) acumulan inconsistencias sutiles. La generación con ventana deslizante + el anclaje por fotogramas clave ayuda.

## Úsalo

| Caso de uso | Elección de 2026 |
|----------|-----------|
| Text-to-video de máxima calidad, alojado | Veo 3 o Sora |
| Cinematográfico con control de cámara | Runway Gen-3 con motion brushes |
| Consistencia de personajes entre clips | Pika 2.0 o Kling 2.1 |
| Pesos abiertos, fine-tune rápido | WAN 2.2 + LoRA |
| Image-to-video | WAN 2.2-I2V, Kling 2.1 I2V o Runway |
| Lip sync de audio a video | Veo 3 (audio nativo) o un modelo dedicado de lip-sync |
| Edición de video | Runway Act-Two, Kling Motion Brush, Flux-Kontext (fotograma fijo) |

El costo por segundo de video a paridad de calidad bajó 20x entre 2024 y 2026.

## Llévalo a producción

Guarda `outputs/skill-video-brief.md`. El Skill toma un brief de video (duración, relación de aspecto, estilo, plan de cámara, consistencia del sujeto, audio) y entrega: modelo + hosting, andamiaje de prompts (lenguaje de cámara, descripción del sujeto, descriptores de movimiento), semilla + protocolo de reproducibilidad y una checklist de QA a nivel de fotograma.

## Ejercicios

1. **Fácil.** En `code/main.py`, compara el delta de fotograma a fotograma para (a) muestreo independiente por fotograma, (b) muestreo conjunto de la secuencia. Reporta la media y la varianza de los deltas.
2. **Medio.** Añade una condición de primer fotograma: fija el fotograma 0 a un valor dado y muestrea el resto. Mide cómo se propaga el valor fijado.
3. **Difícil.** Usa HuggingFace diffusers para ejecutar CogVideoX-2B en una GPU local. Cronometra 20 pasos de inferencia a 720p para un clip de 6 segundos. Haz profiling de la atención espacio-temporal para identificar el cuello de botella.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Video VAE | "VAE 3-D" | Codificador que compress `(T, H, W, C)` → latente espacio-temporal. |
| Patches | "Los tokens" | Bloques 3-D de tamaño fijo del latente; la entrada del DiT. |
| Factorized attention | "Espacial + temporal" | Aplicar atención sobre el espacio y luego sobre el tiempo; se omite la atención 3D completa. |
| Image-to-video (I2V) | "Anima esta foto" | El modelo toma una imagen + texto y devuelve un video que parte de ella. |
| Keyframe conditioning | "Fotogramas ancla" | Fijar fotogramas específicos para controlar el arco del video. |
| Motion brush | "Pista direccional" | Entrada de UI donde el usuario pinta vectores de movimiento sobre la imagen. |
| Re-captioning | "Captions densas" | Usar un LLM para re-etiquetar los clips de entrenamiento con prompts detallados. |
| Flicker | "Artefacto temporal" | Inconsistencia entre fotogramas; se corrige con desruidizado acoplado. |

## Nota de producción: los latentes de video son un problema de ancho de banda de memoria

Un clip de 10 segundos a 1080p y 24 fps son 240 fotogramas × 1920 × 1080 × 3 ≈ 1.5 GB de píxeles crudos. Tras una compresión 4× del VAE de video (`2 × spatial × 2 × temporal`), el latente es de ~100 MB por solicitud. Pásalo por un DiT espacio-temporal durante 30 pasos a batch 1 y estarás moviendo ~3 GB/paso por el HBM — el cuello de botella es el ancho de banda de memoria, no los FLOPs.

Tres perillas de producción, todas tomadas directamente del capítulo de inferencia de la literatura de inferencia en producción:

- **TP a través del DiT.** Los modelos text-to-video suelen tener ≥10B de parámetros. TP=4 en 4 H100 es lo estándar; PP=2 × TP=2 para modelos de clase 405B. La latencia por paso cae de forma casi lineal con TP hasta el muro del all-reduce.
- **Batching de fotogramas = continuous batching.** En tiempo de generación, el video es conceptualmente un batch de fotogramas enlazados por atención. Aplica el continuous batching (scheduling en vuelo): empieza a renderizar el fotograma `t+1` mientras se devuelve el fotograma `t-1`, si la arquitectura del modelo permite generación con ventana deslizante.
- **Caché de prefill a nivel de clip.** Para image-to-video, el condicionamiento por primer fotograma es análogo al prompt prefill de un LLM: calcúlalo una vez y reutilízalo en las pasadas del decodificador temporal. En la práctica, es un KV-cache para video.

## Lecturas adicionales

- [Brooks et al. (2024). Video generation models as world simulators](https://openai.com/index/video-generation-models-as-world-simulators/) — informe técnico de Sora.
- [Yang et al. (2024). CogVideoX: Text-to-Video Diffusion Models with An Expert Transformer](https://arxiv.org/abs/2408.06072) — CogVideoX.
- [Kong et al. (2024). HunyuanVideo: A Systematic Framework for Large Video Generative Models](https://arxiv.org/abs/2412.03603) — HunyuanVideo.
- [Genmo (2024). Mochi 1 preview model card](https://huggingface.co/genmo/mochi-1-preview) — Mochi-1.
- [Alibaba (2025). WAN 2.2](https://wanvideo.io/) — SOTA abierto a mediados de 2025.
- [Ho, Salimans, Gritsenko et al. (2022). Video Diffusion Models](https://arxiv.org/abs/2204.03458) — el artículo seminal de difusión en video.
- [Blattmann et al. (2023). Align your Latents (Video LDM)](https://arxiv.org/abs/2304.08818) — el antecesor de Stable Video Diffusion.