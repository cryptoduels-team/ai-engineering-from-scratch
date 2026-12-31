---
id: image-editing-control
title: ControlNet, Inpainting and Image Editing
code: CI
subtitle: Genera y edita imágenes en Diffusers con texto, img2img, relleno de regiones, LoRA y ControlNet. Ajustes y soluciones.
hue: 265
sources: phases/08-generative-ai/08-controlnet-lora-conditioning, phases/08-generative-ai/09-inpainting-outpainting-editing, phases/04-computer-vision/11-stable-diffusion
source_hash: a2512a00213a927e
---

## Señales de control hacia el U-Net
type: architecture
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md

```arch
node | cond | 1,1 | Imagen de condición | profundidad, pose, bordes | client
node | cn | 2,1 | ControlNet | codificador clonado | model
node | zc | 3,1 | Zero conv | 1×1, empieza en cero | process
node | txt | 1,2 | Prompt | | client
node | te | 2,2 | Codificador de texto | CLIP-L o T5 | model
node | unet | 3,2 | U-Net SD congelado | cross-attention al texto | gpu
node | ref | 1,3 | Imagen de referencia | | client
node | ip | 2,3 | IP-Adapter | tokens de imagen CLIP | model
node | lora | 3,3 | LoRA | W + BA en atención | store
edge | cond | cn |
edge | cn | zc | características
edge | zc | unet | se suma al decoder
edge | txt | te |
edge | te | unet | tokens de texto
edge | ref | ip |
edge | ip | unet | tokens de imagen
edge | lora | unet | delta de bajo rango
```

## Métodos de edición, lado a lado
type: comparison
from: phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md
span: 2

| Factor | Modelo de inpaint | SDEdit o img2img | InstructPix2Pix | RePaint |
|---|---|---|---|---|
| Entrada | imagen, máscara, prompt | imagen, ruido y prompt | imagen e instrucción | imagen y máscara |
| Entrenamiento | U-Net de 9 canales | ninguno | ajuste fino con tríos | ninguno, incondicional |
| Conserva | píxeles fuera de la máscara | estructura gruesa | estructura de la entrada | píxeles fuera de la máscara |
| Perilla principal | máscara y CFG | `t/T` o `strength` | escala de imagen y de texto | pasos de remuestreo |
| Úsalo para | quitar objeto, reemplazar cielo | estilo de una región | "make it sunset" | no hay modelo de inpaint a mano |

## Img2img, inpaint y LoRA
type: annotated-code
lang: python
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md

```python
out = img2img(prompt="<prompt>", image=init_image,
              strength=0.6, guidance_scale=7.5).images[0]     # 0.0 sin cambios, 1.0 nueva
mask = Image.open("dog_mask.png").convert("L").resize((512, 512))
out = inpaint(prompt="<prompt>", image=image,
              mask_image=mask, guidance_scale=7.5).images[0]  # regenera los píxeles blancos
pipe.load_lora_weights("<repo>", weight_name="<file>")
pipe.fuse_lora(lora_scale=0.8)                                # se integra sin intercambio
pipe.unfuse_lora()                                            # antes de otro adaptador
pipe.set_adapters([...], adapter_weights=[...])               # mezcla LoRA por solicitud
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
| Muestra estocástica | `EulerAncestralDiscreteScheduler` |
| Codifica a latentes | `pipe.image_processor.preprocess(img)` |
| Reutiliza latentes viejos | pasa `latents=...` y salta un encode del VAE |
| Escala latentes del VAE | `latent_dist.sample() * 0.18215` |

## Bucle inverso consciente de la máscara
type: flow
from: phases/08-generative-ai/09-inpainting-outpainting-editing/code/main.py, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md

1. **Inicio**: dibuja `x` de N(0, I) para cada dimensión.
2. **Reinyecta**: agrega ruido a la fuente limpia hasta el paso t, en cada dimensión sin máscara.
3. **Predice**: el denoiser da `eps_hat` para `x` en el paso t.
4. **Invierte**: calcula la media DDPM. Agrega ruido cuando t > 0.
5. **Repite**: ve desde t = T - 1 hasta 0.
6. **Fija**: copia los valores limpios en las dimensiones sin máscara al final.
7. **Outpainting**: invierte la máscara. El objetivo de entrenamiento no cambia.

## Fórmulas y números
type: concepts
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md

- **CFG**: $\epsilon = \epsilon_{\text{uncond}} + w \cdot (\epsilon_{\text{cond}} - \epsilon_{\text{uncond}})$
- **LoRA**: $W' = W + \alpha \cdot B A$ con $r \ll d$. Parámetros nuevos: $2 \cdot d \cdot r$ en vez de $d^2$.
- **Tamaño de LoRA**: $d=640$, $r=16$ da 20k parámetros en vez de 410k.
- **Mezcla de ControlNet**: `features += weight_a * control_a(depth) + weight_b * control_b(pose)`
- **Difusión latente**: de 3x512x512 a 4x64x64 recorta el cómputo 48x.
- **U-Net de inpaint**: 9 canales de entrada. Latente ruidoso 4, imagen 4, máscara 1.
- **SDEdit t/T**: 0.3 casi la fuente. 0.6 conserva la estructura gruesa. 0.9 casi ruido.
- **Zero conv**: ControlNet empieza como identidad. No hace daño antes de entrenar.

## Texto a imagen
type: annotated-code
lang: python
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/code/main.py

```python
pipe = StableDiffusionPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5",
    torch_dtype=torch.float16,            # reduce la VRAM a la mitad
).to("cuda")
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
image = pipe(
    prompt="<prompt>",
    guidance_scale=7.5,                   # escala w de CFG, valor inicial de SD
    num_inference_steps=25,               # equivale a 50 pasos de DDIM
    generator=torch.Generator("cuda").manual_seed(42),
).images[0]
image.save("dog.png")
```

## Herramientas de condicionamiento, lado a lado
type: comparison
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md
span: 2

| Factor | ControlNet | LoRA | IP-Adapter | DreamBooth |
|---|---|---|---|---|
| Controla | estructura espacial | estilo, sujeto, concepto | el look de una imagen de referencia | un sujeto |
| Tamaño | 70-360MB | 20-200MB | 20MB | 2-5GB |
| Mecanismo | codificador clonado y convoluciones inicializadas en cero | ajuste de bajo rango en atención | tokens de CLIP en atención cruzada | ajuste fino completo |
| Úsalo cuando | layout o composición exactos | personalización o estilo | ningún texto describe el look | identidad fuerte, cómputo alto |

## Valores por defecto
type: defaults
from: phases/04-computer-vision/11-stable-diffusion/docs/en.md, phases/04-computer-vision/11-stable-diffusion/code/main.py, phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `guidance_scale` | 7.5 | Escala CFG por defecto de SD |
| `num_inference_steps` | 25 | Con DPM-Solver++ |
| `strength` de img2img | 0.6 | 0.5-0.7 para transferencia de estilo |
| Prompt drop en entrenamiento CFG | 10% | Da la rama incondicional |
| Factor de escala del VAE | 0.18215 | SDXL usa 0.13025 |
| Rango de LoRA `r` | 4-16 | 64-128 para ajustes intensivos |
| Suma de pesos ControlNet | 1.0 | Valor por defecto seguro |
| Dilata la máscara en píxeles | 8-16 | Esconde costuras |

## Solución de problemas
type: troubleshooting
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Salida sobrestilizada | LoRA α en 2 o 3 | Mantén α en 1.5 o menos |
| Pose más depth se pasa | Dos ControlNets en peso 1.0 | Haz que los pesos sumen 1.0 |
| LoRA no tiene efecto | LoRA de SDXL en SD 1.5 | Igualar con el modelo base |
| No puedes cargar otro LoRA | `fuse_lora` lo fijó | Llama `pipe.unfuse_lora()` antes |
| Costuras visibles en la máscara | Reino-reinyección ingenua | Dilata la máscara o usa 9 canales |
| Parche saturado | CFG alto en una máscara chica | Reduce CFG en ediciones chicas |
| Se pierde la identidad del sujeto | SDEdit con `t/T` de 0.5 a 0.6 | Prueba varios valores y guarda puntos de control |
| El fill ignora la escena | El prompt nombra solo lo nuevo | Describe la imagen completa |

## Usa X cuando
type: tips
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md

- **ControlNet-Openpose + SDXL + texto**: una pose específica con un prompt.
- **ControlNet-Scribble o ControlNet-Canny**: un layout exacto.
- **LoRA de rango 32 con ~30 imágenes seleccionadas**: estilo gráfico de una marca.
- **SD-Inpaint o Flux-Fill**: quita un objeto bajo una máscara chica.
- **Máscara de SAM, luego SD-Inpaint**: reemplazo de fondo.
- **InstructPix2Pix o Flux-Kontext**: una edición por instrucción sin máscara.
- **LCM-LoRA**: latencia bajo 1s.

## Preguntas
type: qa
from: phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md, phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md, phases/04-computer-vision/11-stable-diffusion/docs/en.md

- **¿Por qué iniciar el control en cero?** En el paso 0 la salida coincide con la del modelo base.
- **¿Fusionar o intercambiar adaptadores LoRA?** Intercámbialos. Fusionarlos acelera la ejecución un 3-5%, pero fija α y el modelo base.
- **¿Por qué strength 1.0 ignora la entrada?** Añade ruido completo; regeneración total.
- **¿Por qué un modelo de 9 canales?** El modelo ve el contexto alrededor de la máscara.
- **¿Se puede cambiar el planificador tras entrenar?** Sí. Su estado es independiente de los pesos.
- **¿Qué costo añade ControlNet?** Calcula ~1.5× el costo por paso por cada ControlNet activo.