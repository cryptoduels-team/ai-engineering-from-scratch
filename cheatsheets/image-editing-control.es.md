---
id: image-editing-control
title: ControlNet, Inpainting and Image Editing
code: CI
subtitle: Diffusers calls for text to image, img2img, inpainting, LoRA and ControlNet. Knobs, defaults and fixes.
hue: 265
sources: phases/08-generative-ai/08-controlnet-lora-conditioning, phases/08-generative-ai/09-inpainting-outpainting-editing, phases/04-computer-vision/11-stable-diffusion
source_hash: a2512a00213a927e
---

## Señales de control hacia el U-Net
type: architecture
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md

```arch
node | cond | 1,1 | Condition image | depth, pose, edges | client
node | cn | 2,1 | ControlNet | cloned encoder, trainable | model
node | zc | 3,1 | Zero conv | 1×1, starts at zero | process
node | txt | 1,2 | Prompt | | client
node | te | 2,2 | Text encoder | CLIP-L or T5 | model
node | unet | 3,2 | Frozen SD U-Net | cross-attention to text | gpu
node | ref | 1,3 | Reference image | | client
node | ip | 2,3 | IP-Adapter | CLIP image tokens | model
node | lora | 3,3 | LoRA | W + BA in attention | store
edge | cond | cn |
edge | cn | zc | features
edge | zc | unet | added to decoder
edge | txt | te |
edge | te | unet | text tokens
edge | ref | ip |
edge | ip | unet | image tokens
edge | lora | unet | low-rank delta
```

## Texto a imagen
type: annotated-code
lang: python
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/code/main.py

```python
pipe = StableDiffusionPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5",
    torch_dtype=torch.float16,            # halves VRAM
).to("cuda")
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
image = pipe(
    prompt="<prompt>",
    guidance_scale=7.5,                   # CFG scale w, SD default
    num_inference_steps=25,               # matches 50 steps of DDIM
    generator=torch.Generator("cuda").manual_seed(42),
).images[0]
image.save("dog.png")
```

## Img2img, inpaint y LoRA
type: annotated-code
lang: python
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md

```python
out = img2img(prompt="<prompt>", image=init_image,
              strength=0.6, guidance_scale=7.5).images[0]     # 0.0 unchanged, 1.0 new
mask = Image.open("dog_mask.png").convert("L").resize((512, 512))
out = inpaint(prompt="<prompt>", image=image,
              mask_image=mask, guidance_scale=7.5).images[0]  # white pixels regenerate
pipe.load_lora_weights("<repo>", weight_name="<file>")
pipe.fuse_lora(lora_scale=0.8)                                # bakes in, no swap
pipe.unfuse_lora()                                            # before another adapter
pipe.set_adapters([...], adapter_weights=[...])               # per-request LoRA mix
```

## Tareas en el código
type: task-table
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/code/main.py, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md

| Tarea | Código |
|---|---|
| Instala el stack | `pip install diffusers transformers accelerate` |
| Imagen a imagen | `StableDiffusionImg2ImgPipeline` |
| Inpaint con SD | `StableDiffusionInpaintPipeline` |
| Inpaint con Flux | `FluxFillPipeline` |
| Sampler estocástico | `EulerAncestralDiscreteScheduler` |
| Codifica a latents | `pipe.image_processor.preprocess(img)` |
| Reutiliza latents viejos | pasa `latents=...` y salta un encode del VAE |
| Escala latents del VAE | `latent_dist.sample() * 0.18215` |

## Loop inverso consciente del mask
type: flow
from: phases/08-generative-ai/09-inpainting-outpainting-editing/code/main.py, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md

1. **Inicio**: dibuja `x` de N(0, I) para cada dimensión.
2. **Reinyecta**: agrega ruido a la fuente limpia hasta el paso t. Escríbelo en cada dimensión sin mask.
3. **Predice**: el denoiser da `eps_hat` para `x` en el paso t.
4. **Invierte**: calcula la media DDPM. Agrega ruido cuando t > 0.
5. **Repite**: ve desde t = T - 1 hasta 0.
6. **Fija**: copia los valores limpios en las dimensiones sin mask al final.
7. **Outpaint**: invierte el mask. El objetivo de entrenamiento queda igual.

## Fórmulas y números
type: concepts
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md

- **CFG**: $\epsilon = \epsilon_{\text{uncond}} + w \cdot (\epsilon_{\text{cond}} - \epsilon_{\text{uncond}})$
- **LoRA**: $W' = W + \alpha \cdot B A$ con $r \ll d$. Parámetros nuevos: $2 \cdot d \cdot r$ en vez de $d^2$.
- **Tamaño de LoRA**: $d=640$, $r=16$ da 20k parámetros en vez de 410k.
- **Mezcla de ControlNet**: `features += weight_a * control_a(depth) + weight_b * control_b(pose)`
- **Latent diffusion**: de 3x512x512 a 4x64x64 recorta el cómputo 48x.
- **U-Net de inpaint**: 9 canales de input. Latent ruidoso 4, imagen codificada 4, mask 1.
- **SDEdit t/T**: 0.3 casi la fuente. 0.6 conserva la estructura gruesa. 0.9 casi ruido.
- **Zero conv**: ControlNet empieza como identidad. No hace daño antes de entrenar.

## Métodos de edición, lado a lado
type: comparison
from: phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md
span: 2

| Factor | Modelo de inpaint | SDEdit o img2img | InstructPix2Pix | RePaint |
|---|---|---|---|---|
| Input | imagen, mask, prompt | imagen, nivel de ruido, prompt | imagen e instrucción | imagen y mask |
| Entrenamiento | U-Net de 9 canales | ninguno | fine-tune sobre tríos | ninguno, modelo incondicional |
| Conserva | píxeles fuera del mask | estructura gruesa | estructura del input | píxeles fuera del mask |
| Perilla principal | mask y CFG | `t/T` o `strength` | escala de imagen y de texto | pasos de resampleo |
| Úsalo para | quitar objeto, reemplazar cielo | estilo de una región | "make it sunset" | no tienes modelo de inpaint a mano |

## Herramientas de conditioning, lado a lado
type: comparison
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md
span: 2

| Factor | ControlNet | LoRA | IP-Adapter | DreamBooth |
|---|---|---|---|---|
| Controla | estructura espacial | estilo, sujeto, concepto | el look de una imagen de referencia | un sujeto |
| Tamaño | 70-360MB | 20-200MB | 20MB | 2-5GB |
| Mecanismo | encoder clonado, skips zero-conv | delta low-rank en atención | tokens de imagen CLIP en cross-attention | fine-tune completo |
| Úsalo cuando | layout o composición exactos | personalización o estilo | ningún texto describe el look | identidad fuerte, cómputo alto |

## Valores por defecto
type: defaults
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/code/main.py, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `guidance_scale` | 7.5 | Escala CFG default de SD |
| `num_inference_steps` | 25 | Con DPM-Solver++ |
| `strength` de img2img | 0.6 | 0.5-0.7 para style transfer |
| Prompt drop en entrenamiento CFG | 10% | Da la rama incondicional |
| Factor de escala del VAE | 0.18215 | SDXL usa 0.13025 |
| Rank de LoRA `r` | 4-16 | 64-128 para fine-tunes pesados |
| Suma de pesos de ControlNet | 1.0 | Default seguro |
| Dilatación del mask en píxeles | 8-16 | Esconde costuras |

## Solución de problemas
type: troubleshooting
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Output sobrestilizado o roto | LoRA α en 2 o 3 | Mantén α en 1.5 o menos |
| Pose más depth se pasa | Dos ControlNets en peso 1.0 | Haz que los pesos sumen 1.0 |
| LoRA no tiene efecto | LoRA de SDXL en SD 1.5 | Empara con el modelo base |
| No puedes cargar otro LoRA | `fuse_lora` lo horneó | Llama `pipe.unfuse_lora()` primero |
| Costuras visibles en el mask | Reinjection ingenuo | Dilata el mask o usa un modelo de 9 canales |
| Parche saturado | CFG alto en un mask chico | Reduce CFG para ediciones chicas |
| El sujeto pierde identidad | Baja SDEdit `t/T` de 0.5 a 0.6 | Haz sweep y checkpoints |
| El fill ignora la escena | El prompt nombra solo el contenido nuevo | Describe la imagen completa |

## Usa X cuando
type: tips
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md

- **ControlNet-Openpose + SDXL + texto**: una pose específica con un prompt.
- **ControlNet-Scribble o ControlNet-Canny**: un layout exacto.
- **LoRA sobre ~30 imágenes curadas en rank 32**: un estilo de arte de marca.
- **SD-Inpaint o Flux-Fill**: quita un objeto bajo un mask pequeño.
- **Mask de SAM, luego SD-Inpaint**: reemplazo de fondo.
- **InstructPix2Pix o Flux-Kontext**: una edición por instrucción sin mask.
- **LCM-LoRA**: latencia bajo 1s.

## Preguntas
type: qa
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md

- **¿Por qué inicializar el gate de ControlNet en cero?** En el paso 0 el output es idéntico al base.
- **¿Mergear LoRAs o hot-swap?** Hot-swap. Un merge es 3-5% más rápido pero congela α y el base.
- **¿Por qué strength 1.0 ignora el input?** Añade ruido completo. El resultado es una regeneración total.
- **¿Por qué usar un modelo de 9 canales, no reinjection?** El modelo ve el contexto alrededor del mask.
- **¿Puedo cambiar el scheduler tras entrenar?** Sí. El estado del scheduler está desacoplado de los pesos del U-Net.
- **¿Cuánto cuesta un ControlNet extra?** Presupuesta ~1.5× el costo de paso por cada ControlNet activo.