# Inpainting, outpainting y edición de imágenes

> El text-to-image crea cosas nuevas. El inpainting arregla las existentes. En producción, el 70 % del trabajo facturable con imágenes es edición — cambiar un fondo, quitar un logo, extender el lienzo, regenerar una mano. El inpainting es donde la difusión demuestra su valor.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 8 · 07 (Latent Diffusion), Fase 8 · 08 (ControlNet & LoRA)
**Tiempo:** ~75 minutos

## El problema

Un cliente envía una foto de producto perfecta con un cartel molesto al fondo. Quieres borrar el cartel y dejar todo lo demás idéntico píxel a píxel. No puedes ejecutar text-to-image desde cero — el resultado tendrá otro color, otra iluminación, otro ángulo del producto. Quieres regenerar *solo* la región enmascarada, y quieres que la regeneración respete el contexto circundante.

Eso es el inpainting. Variantes:

- **Inpainting.** Regenerar dentro de una máscara, conservar los píxeles exteriores.
- **Outpainting.** Regenerar fuera de una máscara (o más allá del lienzo), conservar el interior.
- **Edición de imágenes.** Regenerar toda la imagen pero conservar la fidelidad semántica o estructural respecto del original (SDEdit, InstructPix2Pix).

Todas las pipelines de difusión en 2026 traen un modo de inpainting. Flux.1-Fill, Stable Diffusion Inpaint, SDXL-Inpaint, DALL-E 3 Edit. Funcionan sobre el mismo principio.

## El concepto

![Relleno de imágenes: la máscara guía la eliminación de ruido y la reinyección conserva el contexto](../assets/inpainting.svg)

### El enfoque ingenuo (y por qué es incorrecto)

Ejecuta text-to-image estándar con una máscara. En cada paso de muestreo, reemplaza la región no enmascarada del latent ruidoso con la imagen limpia difundida hacia adelante. Funciona... mal. Los artefactos de borde se filtran porque el modelo no tiene información sobre qué hay en la región enmascarada.

### El modelo de inpainting adecuado

Entrena un U-Net modificado que toma 9 canales de entrada en lugar de 4:

```
input = concat([ noisy_latent (4ch), encoded_image (4ch), mask (1ch) ], dim=channel)
```

Los canales extra son una copia de la imagen fuente codificada por el VAE más una máscara de un solo canal. Durante el entrenamiento, enmascaras regiones aleatorias de la imagen y entrenas el modelo para eliminar el ruido solo en la región enmascarada, mientras la región no enmascarada se entrega como señal de condicionamiento limpia. En inferencia, el modelo puede «ver» lo que rodea a la región enmascarada y produce completaciones coherentes.

SD-Inpaint, SDXL-Inpaint y Flux-Fill usan esta entrada de 9 canales (o análoga). Diffusers `StableDiffusionInpaintPipeline`, `FluxFillPipeline`.

### SDEdit (Meng et al., 2022) — edición sin reentrenamiento

Añade ruido a la imagen fuente hasta cierto `t` intermedio y luego ejecuta la cadena inversa desde `t` hasta 0 con un prompt nuevo. Sin reentrenamiento. La elección del `t` inicial intercambia fidelidad por libertad creativa:

- `t/T = 0.3` → casi idéntica a la fuente, pequeños cambios estilísticos
- `t/T = 0.6` → ediciones moderadas, preserva la estructura gruesa
- `t/T = 0.9` → generada casi desde ruido puro, preservación mínima de la fuente

### InstructPix2Pix (Brooks et al., 2023)

Haz un ajuste fino de un modelo de difusión sobre tripletas `(input_image, instruction, output_image)`. En inferencia, condiciona a la vez sobre la imagen de entrada y una instrucción textual («conviértelo en atardecer», «añade un dragón»). Dos escalas de CFG: escala de imagen y escala de texto.

### RePaint (Lugmayr et al., 2022)

Conserva un modelo de difusión incondicional estándar. En cada paso inverso, remuestrea — salta de vez en cuando hacia un estado más ruidoso y regenera. Evita artefactos de borde. Se usa cuando no tienes un modelo de inpainting entrenado.

```figure
inpaint-mask-reinject
```

## Constrúyelo

`code/main.py` implementa un esquema de inpainting 1-D de juguete sobre datos de 5 dimensiones. Entrenamos un DDPM con datos de mezcla en 5-D, donde cada muestra son 5 flotantes provenientes de uno de dos clústeres. En inferencia, «enmascaramos» 2 de las 5 dimensiones, inyectamos en cada paso la versión ruidosa tras la difusión hacia adelante de las tres no enmascaradas y regeneramos solo las dimensiones enmascaradas.

### Paso 1: datos DDPM en 5-D

```python
def sample_data(rng):
    cluster = rng.choice([0, 1])
    center = [-1.0] * 5 if cluster == 0 else [1.0] * 5
    return [c + rng.gauss(0, 0.2) for c in center], cluster
```

### Paso 2: entrenar el denoiser sobre las 5 dimensiones

DDPM estándar. La red produce una predicción de ruido en 5-D para una entrada ruidosa en 5-D.

### Paso 3: en inferencia, difusión inversa consciente de la máscara

```python
def inpaint_step(x_t, mask, clean_image, alpha_bars, t, rng):
    # sustituye las dimensiones sin máscara por una versión de la entrada limpia con ruido recién añadido
    a_bar = alpha_bars[t]
    for i in range(len(x_t)):
        if not mask[i]:
            x_t[i] = math.sqrt(a_bar) * clean_image[i] + math.sqrt(1 - a_bar) * rng.gauss(0, 1)
    # ...después ejecuta el paso inverso habitual sobre x_t
```

Este es el enfoque ingenuo y funciona con datos 1-D de juguete. El inpainting de imágenes reales usa la entrada de 9 canales porque la coherencia de textura importa más.

### Paso 4: outpainting

El outpainting es inpainting con la máscara invertida: enmascara el lienzo nuevo (antes inexistente) y rellena el resto con el original. Objetivo de entrenamiento idéntico.

## Errores comunes

- **Costuras.** El enfoque ingenuo deja límites visibles porque la información del gradiente no fluye a través de la máscara. Solución: dilata la máscara de 8 a 16 píxeles, o usa un modelo de inpainting adecuado.
- **Fuga de máscara.** Si la región no enmascarada de la imagen de condicionamiento es de baja calidad o ruidosa, contamina la generación dentro de la máscara. Elimina algo de ruido o difumina ligeramente.
- **El CFG interactúa con el tamaño de la máscara.** CFG alto sobre una máscara pequeña = parche saturado. Reduce el CFG en las ediciones pequeñas.
- **Acantilado de fidelidad de SDEdit.** Pasar de `t/T = 0.5` a `t/T = 0.6` puede hacer perder la identidad del sujeto. Haz un barrido y guarda checkpoints.
- **Desajuste del prompt.** El prompt debe describir la imagen *completa*, no solo el contenido nuevo. «Un gato sentado en una silla», no «un gato».

## Úsalo

| Tarea | Pipeline |
|------|----------|
| Eliminar objeto, máscara pequeña | SD-Inpaint o Flux-Fill, prompt estándar |
| Reemplazar el cielo | SD-Inpaint + «cielo azul al atardecer» |
| Extender el lienzo | Modo outpaint de SDXL (suavizado de 8 px) o Flux-Fill con máscara de outpaint |
| Regenerar mano / rostro | SD-Inpaint con prompt que re-describa al sujeto + ControlNet-Openpose |
| Cambiar el estilo de una región | SDEdit en `t/T=0.5` sobre la región enmascarada |
| «Conviértelo en atardecer» | InstructPix2Pix o Flux-Kontext |
| Reemplazo de fondo | Máscara SAM → SD-Inpaint |
| Fidelidad ultraalta | Flux-Fill o GPT-Image (alojado) para los casos más difíciles |

SAM (Segment Anything de Meta, 2023) + inpainting con difusión es la pipeline de eliminación de fondos de 2026. SAM 2 (2024) funciona con video.

## Envíalo a producción

Guarda `outputs/skill-editing-pipeline.md`. El skill recibe una imagen original + descripción de la edición + máscara opcional (o un prompt para SAM) y entrega: enfoque de generación de la máscara, modelo base, escalas de CFG (imagen + texto), modo SDEdit-t o inpainting, y una checklist de QA.

## Ejercicios

1. **Fácil.** En `code/main.py`, varía la fracción de dimensiones enmascaradas de 0,2 a 0,8. ¿A qué fracción la calidad del inpaint (residuo en las dimensiones enmascaradas) iguala a la generación incondicional?
2. **Media.** Implementa RePaint: en cada 10.º paso inverso, retrocede 5 pasos (añade ruido) y vuelve a eliminar el ruido. Mide si reduce el residuo de borde en el límite de la máscara.
3. **Difícil.** Usa Hugging Face diffusers para comparar: SD 1.5 Inpaint + ControlNet-Openpose vs Flux.1-Fill en 20 tareas de regeneración de rostros. Puntúa por separado la adherencia a la pose y la preservación de identidad.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Inpainting | «Rellenar el agujero» | Regenerar dentro de una máscara; conservar los píxeles exteriores. |
| Outpainting | «Extender el lienzo» | Regenerar fuera del lienzo; conservar el interior. |
| U-Net de 9 canales | «Modelo de inpainting adecuado» | U-Net con `noisy \| encoded-source \| mask` como entrada. |
| SDEdit | «Img2img con nivel de ruido» | Ruido hasta el tiempo `t`, eliminar el ruido con un prompt nuevo. |
| InstructPix2Pix | «Ediciones solo con texto» | Difusión con ajuste fino sobre tripletas (imagen, instrucción, salida). |
| RePaint | «Sin reentrenamiento» | Volver a añadir ruido periódicamente durante la reversa para reducir costuras. |
| SAM | «Segment Anything» | Generador de máscaras por clics o cajas; se combina con inpaint. |
| Flux-Kontext | «Editar con contexto» | Variante de Flux que acepta una imagen de referencia + una instrucción para editar. |

## Nota de producción: las pipelines de edición son sensibles a la latencia

Los usuarios que editan una imagen esperan tiempos de ida y vuelta inferiores a 5 segundos. Un SDXL-Inpaint de 30 pasos a 1024² toma 3-4 s en una L4, más la generación de máscara con SAM (~200 ms) y la codificación/decodificación del VAE (~500 ms combinados). En términos de producción, esto está limitado por TTFT y no por rendimiento — batch 1, baja concurrencia, minimiza cada etapa:

- **SAM-H es el lento.** SAM-H a 1024² toma ~200 ms; SAM-ViT-B toma ~40 ms con una pérdida de calidad menor. SAM 2 (video) añade sobrecarga temporal; no lo uses para ediciones de una sola imagen.
- **Omite la codificación cuando puedas.** `pipe.image_processor.preprocess(img)` codifica a latents. Si tienes los latents de la generación anterior (típico en UIs de edición iterativa), pásalos directamente vía `latents=...` para ahorrarte una codificación del VAE.
- **La dilatación de la máscara también importa para el rendimiento.** Una máscara pequeña significa que gran parte del forward pass del U-Net se desperdicia (los píxeles no enmascarados se fijan de todos modos). `diffusers`' `StableDiffusionInpaintPipeline` ejecuta el U-Net completo de todas formas; solo las variantes de inpainting propiamente dicho de 9 canales aprovechan el cómputo enmascarado.
- **Flux-Kontext es la respuesta de 2025.** Un solo forward pass sobre `(source_image, instruction)` — sin máscara separada, sin barrido de ruido de SDEdit. En una H100 entrega una edición en ~1,5 s. La lección de arquitectura: colapsa las etapas.

## Lecturas adicionales

- [Lugmayr et al. (2022). RePaint: Inpainting using Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2201.09865) — inpainting sin entrenamiento.
- [Meng et al. (2022). SDEdit: Guided Image Synthesis and Editing with Stochastic Differential Equations](https://arxiv.org/abs/2108.01073) — SDEdit.
- [Brooks, Holynski, Efros (2023). InstructPix2Pix](https://arxiv.org/abs/2211.09800) — edición con instrucciones de texto.
- [Kirillov et al. (2023). Segment Anything](https://arxiv.org/abs/2304.02643) — SAM, la fuente de máscaras.
- [Ravi et al. (2024). SAM 2: Segment Anything in Images and Videos](https://arxiv.org/abs/2408.00714) — SAM para video.
- [Hertz et al. (2022). Prompt-to-Prompt Image Editing with Cross-Attention Control](https://arxiv.org/abs/2208.01626) — edición a nivel de atención.
- [Black Forest Labs (2024). Flux.1-Fill and Flux.1-Kontext](https://blackforestlabs.ai/flux-1-tools/) — herramientas de 2024.