# Stable Diffusion — Arquitectura y fine-tuning

> Stable Diffusion es un DDPM que opera en el espacio latente de un VAE preentrenado, condicionado por texto mediante cross-attention, muestreado con un solver ODE determinista rápido y dirigido por classifier-free guidance.

**Type:** Aprender + Usar
**Languages:** Python
**Prerequisites:** Fase 4, Lección 10 (Diffusion), Fase 7, Lección 02 (Self-Attention)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Trazar las cinco piezas de un pipeline de Stable Diffusion: VAE, text encoder, U-Net, scheduler, safety checker — y qué hace realmente cada una de ellas
- Explicar la difusión latente y por qué entrenar en un espacio latente de 4x64x64 (en lugar de una imagen de 3x512x512) reduce el cómputo 48x sin pérdida de calidad
- Usar `diffusers` para generar imágenes, ejecutar image-to-image, inpainting y generación guiada con ControlNet
- Hacer fine-tuning de Stable Diffusion con LoRA sobre un dataset propio pequeño y cargar el adaptador LoRA en inferencia

## El Problema

Entrenar un DDPM directamente sobre imágenes RGB de 512x512 es costoso. Cada paso de entrenamiento propaga el gradiente hacia atrás a través de un U-Net que procesa 3x512x512 = 786.432 valores de entrada, y el muestreo requiere 50 o más pasadas hacia adelante por ese mismo U-Net. Al nivel de calidad de Stable Diffusion 1.5 (lanzado en 2022), la difusión en espacio de píxeles necesitaría unos 256 meses de GPU de entrenamiento y 10-30 segundos por imagen en una GPU de consumo.

El truco que hizo práctico el text-to-image de pesos abiertos fue la **difusión latente** (Rombach et al., CVPR 2022). Entrena un VAE que mapee una imagen de 3x512x512 a un tensor latente de 4x64x64 y de vuelta, y luego haz la difusión en ese espacio latente. El cómputo se reduce en `(3*512*512)/(4*64*64) = 48x`. El muestreo pasa de decenas de segundos a menos de dos segundos en la misma GPU.

Casi todos los modelos modernos de generación de imágenes — SDXL, SD3, FLUX, HunyuanDiT, Wan-Video — son modelos de difusión latente con variaciones en el autoencoder, el denoiser (U-Net o DiT) y el condicionamiento por texto. Aprende Stable Diffusion y habrás aprendido la plantilla.

## El Concepto

### El pipeline

```mermaid
flowchart LR
    TXT["Text prompt"] --> TE["Text encoder<br/>(CLIP-L or T5)"]
    TE --> CT["Text<br/>embedding"]

    NOISE["Noise<br/>4x64x64"] --> UNET["UNet<br/>(denoiser with<br/>cross-attention<br/>to text)"]
    CT --> UNET

    UNET --> SCHED["Scheduler<br/>(DPM-Solver++,<br/>Euler)"]
    SCHED --> LATENT["Clean latent<br/>4x64x64"]
    LATENT --> VAE["VAE decoder"]
    VAE --> IMG["512x512<br/>RGB image"]

    style TE fill:#dbeafe,stroke:#2563eb
    style UNET fill:#fef3c7,stroke:#d97706
    style SCHED fill:#fecaca,stroke:#dc2626
    style IMG fill:#dcfce7,stroke:#16a34a
```

- **VAE** — autoencoder congelado. El encoder convierte la imagen en latentes (se usa para img2img y entrenamiento). El decoder convierte los latentes de nuevo en una imagen.
- **Text encoder** — CLIP text encoder (SD 1.x/2.x), CLIP-L + CLIP-G (SDXL), o T5-XXL (SD3/FLUX). Produce una secuencia de embeddings de tokens.
- **U-Net** — el denoiser. Tiene capas de cross-attention que atienden desde los latentes hacia el embedding del texto en cada nivel de resolución.
- **Scheduler** — el algoritmo de muestreo (DDIM, Euler, DPM-Solver++). Elige los sigmas y mezcla el ruido predicho de vuelta en el latente.
- **Safety checker** — filtro opcional de contenido NSFW / ilegal sobre la imagen de salida.

### Classifier-free guidance (CFG)

El condicionamiento por texto simple aprende `epsilon_theta(x_t, t, c)` para cada prompt `c`. CFG entrena la misma red con `c` descartado el 10% de las veces (reemplazado por un embedding vacío), dando un único modelo que predice tanto el ruido condicional como el incondicional. En inferencia:

```math
\epsilon = \epsilon_{\text{uncond}} + w \cdot (\epsilon_{\text{cond}} - \epsilon_{\text{uncond}})
```

`w` es la escala de guidance. `w=0` es incondicional, `w=1` es el condicional simple, `w>1` empuja la salida hacia estar "más condicionada por el prompt" a costa de la diversidad. El valor por defecto de SD es `w=7.5`.

CFG es la razón por la que el text-to-image funciona a calidad de producción. Sin él, los prompts sesgan la salida débilmente; con él, los prompts dominan.

### La geometría del espacio latente

El latente de 4 canales del VAE no es solo una imagen comprimida. Es una variedad donde la aritmética se corresponde aproximadamente con ediciones semánticas (tanto la ingeniería de prompts como la interpolación viven aquí), y donde el U-Net de difusión ha sido entrenado para gastar todo su presupuesto de modelado. Decodificar un latente aleatorio de 4x64x64 no produce una imagen con aspecto aleatorio — produce basura, porque solo una subvariedad específica de latentes decodifica a imágenes válidas.

Dos consecuencias:

1. **Img2img** = codificar la imagen a latente, añadir ruido parcial, ejecutar el denoiser, decodificar. La estructura de la imagen sobrevive porque la codificación es casi invertible; el contenido cambia según el prompt.
2. **Inpainting** = lo mismo que img2img pero el denoiser solo actualiza las regiones enmascaradas; las regiones no enmascaradas se mantienen en el latente codificado.

### La arquitectura del U-Net

El U-Net de SD es una versión grande del TinyUNet de la Lección 10 con tres añadidos:

- **Bloques Transformer** en cada resolución espacial, que contienen self-attention + cross-attention hacia el embedding del texto.
- **Time embedding** mediante un MLP sobre una codificación sinusoidal.
- **Skip connections** entre encoder y decoder en resoluciones coincidentes.

Parámetros totales en SD 1.5: ~860M. SDXL: ~2.6B. FLUX: ~12B. El salto en parámetros está sobre todo en las capas de atención.

### Fine-tuning con LoRA

El fine-tuning completo de Stable Diffusion necesita más de 20 GB de VRAM y actualiza 860M parámetros. LoRA (Low-Rank Adaptation) mantiene el modelo base congelado e inyecta matrices pequeñas de descomposición de rango en las capas de atención. Un adaptador LoRA para SD pesa típicamente 10-50 MB, entrena en 10-60 minutos en una sola GPU de consumo y se carga en tiempo de inferencia como una modificación drop-in.

```
Original: W_q : (d_in, d_out)   frozen
LoRA:     W_q + alpha * (A @ B)   where A : (d_in, r), B : (r, d_out)

r is typically 4-32.
```

LoRA es así como se distribuye casi todo fine-tune comunitario. CivitAI y Hugging Face alojan millones de ellos.

### Schedulers que verás

- **DDIM** — determinista, ~50 pasos, simple.
- **Euler ancestral** — estocástico, 30-50 pasos, muestras un poco más creativas.
- **DPM-Solver++ 2M Karras** — determinista, 20-30 pasos, por defecto en producción.
- **LCM / TCD / Turbo** — modelos de consistencia y variantes destiladas; 1-4 pasos a costa de algo de calidad.

Cambiar de scheduler es un cambio de una línea en `diffusers` y a veces arregla problemas de muestreo sin ningún reentrenamiento.

```figure
cv3-latent-compression
```

## Constrúyelo

Esta lección usa `diffusers` de extremo a extremo en lugar de reconstruir Stable Diffusion desde cero. Las piezas que necesitarías para reconstruirlo (VAE, text encoder, U-Net, scheduler) son temas de lecciones propias; aquí el objetivo es la fluidez con la API de producción.

### Paso 1: Text-to-image

```python
import torch
from diffusers import StableDiffusionPipeline

pipe = StableDiffusionPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5",
    torch_dtype=torch.float16,
).to("cuda")

image = pipe(
    prompt="a dog riding a skateboard in tokyo, studio ghibli style",
    guidance_scale=7.5,
    num_inference_steps=25,
    generator=torch.Generator("cuda").manual_seed(42),
).images[0]
image.save("dog.png")
```

`float16` reduce a la mitad la VRAM sin pérdida de calidad visible. `num_inference_steps=25` con el DPM-Solver++ por defecto iguala a `num_inference_steps=50` con DDIM.

### Paso 2: Cambiar el scheduler

```python
from diffusers import DPMSolverMultistepScheduler, EulerAncestralDiscreteScheduler

pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
```

El estado del scheduler está desacoplado de los pesos del U-Net. Puedes entrenar con DDPM y muestrear con cualquier scheduler.

### Paso 3: Image-to-image

```python
from diffusers import StableDiffusionImg2ImgPipeline
from PIL import Image

img2img = StableDiffusionImg2ImgPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5",
    torch_dtype=torch.float16,
).to("cuda")

init_image = Image.open("dog.png").convert("RGB").resize((512, 512))
out = img2img(
    prompt="a dog riding a skateboard, oil painting",
    image=init_image,
    strength=0.6,
    guidance_scale=7.5,
).images[0]
```

`strength` indica cuánto ruido añadir antes de aplicar el denoise (0.0 = sin cambios, 1.0 = regeneración completa). 0.5-0.7 es el rango estándar para transferencia de estilo.

### Paso 4: Inpainting

```python
from diffusers import StableDiffusionInpaintPipeline

inpaint = StableDiffusionInpaintPipeline.from_pretrained(
    "runwayml/stable-diffusion-inpainting",
    torch_dtype=torch.float16,
).to("cuda")

image = Image.open("dog.png").convert("RGB").resize((512, 512))
mask = Image.open("dog_mask.png").convert("L").resize((512, 512))

out = inpaint(
    prompt="a cat",
    image=image,
    mask_image=mask,
    guidance_scale=7.5,
).images[0]
```

Los píxeles blancos de la máscara son el área a regenerar. Los píxeles negros se conservan.

### Paso 5: Carga de LoRA

```python
pipe.load_lora_weights(
    "artificialguybr/studioghibli-redmond-1-5v-studio-ghibli-lora-for-liberteredmond-sd-1-5",
    weight_name="StudioGhibliRedmond-15V-LiberteRedmond-StdGBRedmAF-StudioGhibli.safetensors",
)
pipe.fuse_lora(lora_scale=0.8)

image = pipe(prompt="a village square, StdGBRedmAF, Studio Ghibli").images[0]
```

La frase trigger de la model card (`StdGBRedmAF, Studio Ghibli`) activa el estilo. `lora_scale` controla la intensidad; 0.0 = sin efecto, 1.0 = efecto completo. `fuse_lora` funde el adaptador en los pesos en su lugar para ganar velocidad, pero impide intercambiarlo. Llama a `pipe.unfuse_lora()` antes de cargar un adaptador distinto.

### Paso 6: Entrenamiento de LoRA (esquema)

El entrenamiento real de LoRA se hace en `peft` o `diffusers.training`. El esquema:

```python
# Pseudocode
for step, batch in enumerate(dataloader):
    images, prompts = batch
    latents = vae.encode(images).latent_dist.sample() * 0.18215

    t = torch.randint(0, num_train_timesteps, (batch_size,))
    noise = torch.randn_like(latents)
    noisy_latents = scheduler.add_noise(latents, noise, t)

    text_emb = text_encoder(tokenizer(prompts))

    pred_noise = unet(noisy_latents, t, text_emb)  # LoRA weights injected here

    loss = F.mse_loss(pred_noise, noise)
    loss.backward()
    optimizer.step()
```

Solo las matrices LoRA reciben gradiente; el U-Net base, el VAE y el text encoder quedan congelados. Con un batch size de 1 y gradient checkpointing esto cabe en 8 GB de VRAM.

## Úsalo

En producción, las decisiones que realmente tomas:

- **Familia de modelos**: SD 1.5 para fine-tunes comunitarios open-source, SDXL para mayor fidelidad, SD3 / FLUX para el estado del arte y requisitos de licencia estrictos.
- **Scheduler**: DPM-Solver++ 2M Karras para 20-30 pasos, LCM-LoRA cuando la latencia debe estar por debajo de 1s.
- **Precisión**: `float16` en 4080/4090, `bfloat16` en A100 y posteriores, `int8` (vía `bitsandbytes`) cuando la VRAM es limitada.
- **Condicionamiento**: el texto simple funciona; para un control más fuerte, añade ControlNet (canny, depth, pose) sobre el pipeline base.

Para generación por lotes, `AUTO1111` / `ComfyUI` son las herramientas comunitarias; para APIs de producción, `diffusers` + `accelerate` o `optimum-nvidia` con compilación a TensorRT.

## Entrégalo

Esta lección produce:

- `outputs/prompt-sd-pipeline-planner.md` — un prompt que elige SD 1.5 / SDXL / SD3 / FLUX más scheduler y precisión dados un presupuesto de latencia, un objetivo de fidelidad y una restricción de licenciamiento.
- `outputs/skill-lora-training-setup.md` — una skill que escribe una configuración completa de entrenamiento LoRA para un dataset propio, incluyendo captions, rank, batch size y learning rate.

## Ejercicios

1. **(Fácil)** Genera el mismo prompt con `guidance_scale` en `[1, 3, 5, 7.5, 10, 15]`. Describe cómo cambia la imagen. ¿Con qué valor de guidance aparecen artefactos?
2. **(Medio)** Toma cualquier fotografía real y pásala por `StableDiffusionImg2ImgPipeline` a `strength` en `[0.2, 0.4, 0.6, 0.8, 1.0]`. ¿Qué strength preserva la composición mientras cambia el estilo? ¿Por qué 1.0 ignora por completo la entrada?
3. **(Difícil)** Entrena un LoRA sobre 10-20 imágenes de un único sujeto (una mascota, un logo, un personaje) y genera escenas nuevas con ese sujeto en ellas. Informa del rank de LoRA y de los pasos de entrenamiento que produjeron la mejor preservación de la identidad sin sobreajuste a las imágenes de entrada.

## Términos Clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Difusión latente | "Difundir en latentes" | Ejecutar el DDPM completo en el espacio latente del VAE (4x64x64) en lugar del espacio de píxeles (3x512x512); ahorro de cómputo de 48x |
| Factor de escala del VAE | "0.18215" | Constante que reescala el latente bruto del VAE a una varianza aproximadamente unitaria; va fija en el código de cada pipeline de SD |
| Classifier-free guidance | "CFG" | Mezcla las predicciones de ruido condicional e incondicional; el parámetro de inferencia con mayor impacto de todos |
| Scheduler | "Sampler" | El algoritmo que convierte ruido + predicciones del modelo en una trayectoria de latentes sin ruido |
| LoRA | "Adaptador de bajo rango" | Matrices pequeñas de descomposición de rango que hacen fine-tuning de las capas de atención sin tocar los pesos base |
| Cross-attention | "Atención texto-imagen" | Atención desde los tokens latentes hacia los tokens de texto; inyecta la información del prompt en cada nivel del U-Net |
| ControlNet | "Condicionamiento estructural" | Un adaptador entrenado por separado que dirige a SD con una entrada adicional (canny, depth, pose, segmentación) |
| DPM-Solver++ | "El scheduler por defecto" | Solver ODE determinista de segundo orden; la mejor calidad con pocos pasos (20-30) en 2026 |

## Lecturas Adicionales

- [High-Resolution Image Synthesis with Latent Diffusion (Rombach et al., 2022)](https://arxiv.org/abs/2112.10752) — el paper de Stable Diffusion; incluye todos los experimentos de ablación que justifican el diseño
- [Classifier-Free Diffusion Guidance (Ho & Salimans, 2022)](https://arxiv.org/abs/2207.12598) — el paper de CFG
- [LoRA: Low-Rank Adaptation of Large Language Models (Hu et al., 2021)](https://arxiv.org/abs/2106.09685) — LoRA nació en NLP; se transfirió a SD casi sin cambios
- [Documentación de diffusers](https://huggingface.co/docs/diffusers) — la referencia de todos los pipelines de SD / SDXL / SD3 / FLUX