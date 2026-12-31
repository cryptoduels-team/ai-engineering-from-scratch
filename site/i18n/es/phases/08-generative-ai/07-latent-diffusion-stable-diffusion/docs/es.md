# Difusión latente y Stable Diffusion

> La difusión en espacio de píxeles sobre imágenes 512×512 es un crimen de guerra computacional. Rombach et al. (2022) notaron que no necesitas las 786k dimensiones para generar una imagen: necesitas bastantes para capturar la estructura semántica, y un decodificador aparte para el resto. Ejecuta la difusión dentro del espacio latente de un VAE. Esa única idea es Stable Diffusion.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 8 · 02 (VAE), Fase 8 · 06 (DDPM), Fase 7 · 09 (ViT)
**Tiempo:** ~75 minutos

## El problema

La difusión en espacio de píxeles a 512² implica que la U-Net trabaje sobre tensores de forma `[B, 3, 512, 512]`. Cada paso de muestreo son ~100 GFLOPS para una U-Net de 500M de parámetros. Cincuenta pasos son 5 TFLOPS por imagen. Entrena con mil millones de imágenes y la factura de cómputo es absurda.

La mayor parte de esos FLOPs se va en empujar por la red detalles perceptualmente irrelevantes: la textura de alta frecuencia que un VAE con pérdidas podría comprimir y desechar. La idea de Rombach: entrenar un VAE una vez (la *primera etapa*), congelarlo, y ejecutar la difusión por completo en el espacio latente de 64×64 con 4 canales (la *segunda etapa*). La misma U-Net. 1/16 de los píxeles. ~64x menos FLOPs con calidad comparable.

Esta es la receta de Stable Diffusion. SD 1.x / 2.x usaba una U-Net de 860M sobre latentes `64×64×4`; SDXL usaba una U-Net de 2.6B sobre `128×128×4`; SD3 cambió la U-Net por un Diffusion Transformer (DiT) con flow matching. Flux.1-dev (Black Forest Labs, 2024) trae un DiT-MMDiT de 12B de parámetros. Todos se apoyan en el mismo sustrato de dos etapas.

## El concepto

![Difusión latente: compresión con un VAE y difusión en el espacio latente](../assets/latent-diffusion.svg)

**Dos etapas, entrenadas por separado.**

1. **Etapa 1 — VAE.** Encoder $E(x) \to z$, decoder $D(z) \to x$. Compresión objetivo: downsampling 8× en cada eje espacial + ajustar los canales para que el tamaño latente total sea ~1/16 del número de píxeles. Pérdida = reconstrucción (L1 + perceptual LPIPS) + KL (peso pequeño para que $z$ no se fuerce tanto hacia lo gaussiano, porque no necesitamos muestrear exactamente desde $z$). A menudo se entrena con una pérdida adversarial para que las imágenes decodificadas salgan nítidas.

2. **Etapa 2 — difusión sobre $z$.** Trata $z = E(x_{\text{real}})$ como los datos. Entrena una U-Net (o un DiT) para eliminar el ruido de $z_t$. En inferencia: muestrea $z_0$ vía difusión y después $x = D(z_0)$.

**Acondicionamiento por texto.** Dos componentes adicionales. Un encoder de texto congelado (CLIP-L para SD 1.x, CLIP-L+OpenCLIP-G para SD 2/XL, T5-XXL para SD3 y Flux). Una inyección por cross-attention: cada bloque de la U-Net recibe `[Q = image features, K = V = text tokens]` y los incorpora. Los tokens son la única forma en que el texto influye en la imagen.

**La función de pérdida es idéntica a la Lección 06.** El mismo MSE de DDPM / flow matching sobre el ruido. Solo cambias el dominio de los datos.

## Variantes de arquitectura

| Modelo | Año | Backbone | Forma latente | Encoder de texto | Params |
|-------|------|----------|--------------|--------------|--------|
| SD 1.5 | 2022 | U-Net | 64×64×4 | CLIP-L (77 tokens) | 860M |
| SD 2.1 | 2022 | U-Net | 64×64×4 | OpenCLIP-H | 865M |
| SDXL | 2023 | U-Net + refiner | 128×128×4 | CLIP-L + OpenCLIP-G | 2.6B + 6.6B |
| SDXL-Turbo | 2023 | Destilada | 128×128×4 | el mismo | muestreo de 1-4 pasos |
| SD3 | 2024 | MMDiT (multimodal DiT) | 128×128×16 | T5-XXL + CLIP-L + CLIP-G | 2B / 8B |
| Flux.1-dev | 2024 | MMDiT | 128×128×16 | T5-XXL + CLIP-L | 12B |
| Flux.1-schnell | 2024 | MMDiT destilado | 128×128×16 | T5-XXL + CLIP-L | 12B, 1-4 pasos |

La tendencia: sustituir la U-Net por un DiT (un transformer sobre parches latentes), escalar el encoder de texto (T5 gana a CLIP en adherencia al prompt) y aumentar los canales latentes (4 → 16 da más margen de detalle).

```figure
noise-schedule
```

## Constrúyelo

`code/main.py` apila un "VAE" 1-D de juguete (un encoder fijo que escala por 0.5 y su inversa exacta como decoder, solo para demostración; un VAE real sería una red conv) encima del DDPM de la Lección 06, y añade acondicionamiento por clase con classifier-free guidance. Muestra que la misma pérdida de difusión funciona tanto si trabajas con valores 1-D crudos como con valores codificados. Esa es la idea clave.

### Paso 1: encoder/decoder

```python
def encode(x):    return x * 0.5          # «compresión» simplificada a una escala menor
def decode(z):    return z * 2.0
```

Un VAE real tiene pesos entrenados. Por motivos didácticos, este mapa lineal basta para mostrar que la difusión opera sobre $z$ sin importar el espacio de datos original.

### Paso 2: difusión en el espacio `z`

El mismo DDPM que la Lección 06. Los datos que ve la red son $z = E(x)$. Tras muestrear $z_0$, decodifica con $D(z_0)$.

### Paso 3: classifier-free guidance

Durante el entrenamiento, descarta la etiqueta de clase un 10% del tiempo (reemplázala por un token nulo). En inferencia, calcula $\epsilon_{\text{cond}}$ y $\epsilon_{\text{uncond}}$, y después:

```python
eps_cfg = (1 + w) * eps_cond - w * eps_uncond
```

$w = 0$ = sin guidance (diversidad total), $w = 3$ = por defecto, $w = 7+$ = saturado / sobre-enfocado.

### Paso 4: acondicionamiento por texto (concepto, no código)

Sustituye la etiqueta de clase por la salida de un encoder de texto congelado. Alimenta el embedding de texto a la U-Net vía cross-attention:

```python
h = h + CrossAttention(Q=h, K=text_embed, V=text_embed)
```

Esta es la única diferencia sustantiva entre un modelo de difusión condicionado por clase y Stable Diffusion.

## Errores comunes

- **Desajuste de escala del VAE.** Los VAE de SD 1.x tienen una constante de escala (`scaling_factor ≈ 0.18215`) aplicada tras la codificación. Olvidarla hace que la U-Net entrene sobre latentes con una varianza completamente equivocada. Todos los checkpoints la traen incluida.
- **Encoder de texto equivocado en silencio.** SD3 necesita T5-XXL con >=128 tokens, y el respaldo solo con CLIP pierde calidad. Comprueba siempre `use_t5=True` o la fidelidad al prompt se desploma.
- **Mezclar espacios latentes.** SDXL, SD3 y Flux usan VAEs distintos. Un LoRA entrenado sobre latentes de SDXL no funcionará en SD3. Hugging Face diffusers 0.30+ se niega a cargar checkpoints que no coinciden.
- **CFG demasiado alto.** `w > 10` produce imágenes saturadas y grasientas, y se ajusta en exceso al prompt a costa de la diversidad. El punto óptimo es `w = 3-7`.
- **Fugas del prompt negativo.** Un prompt negativo vacío se convierte en el token nulo; un prompt negativo relleno se convierte en el $\epsilon_{\text{uncond}}$. No son lo mismo; algunos pipelines recurren en silencio al nulo.

## Úsalo

Stacks de producción en 2026:

| Objetivo | Backbone recomendado |
|--------|----------------------|
| Dominio estrecho, datos emparejados, entrenar un modelo desde cero | Fine-tune de SDXL (LoRA / completo) — lo más rápido de lanzar |
| Texto-a-imagen de dominio abierto, pesos abiertos | Flux.1-dev (12B, Apache / no comercial) o SD3.5-Large |
| Inferencia más rápida, pesos abiertos | Flux.1-schnell (1-4 pasos, Apache) o SDXL-Lightning |
| Mejor adherencia al prompt, alojado | GPT-Image / DALL-E 3 (todavía), Midjourney v7, Imagen 4 |
| Workflows de edición | Flux.1-Kontext (dic 2024) — acepta imagen + texto de forma nativa |
| Investigación, baseline | SD 1.5 — antiguo pero muy estudiado |

## Lánzalo

Guarda `outputs/skill-sd-prompter.md`. La skill toma un prompt de texto + estilo objetivo y devuelve: modelo + checkpoint, escala de CFG, sampler, prompt negativo, resolución, combo opcional de ControlNet/IP-Adapter y una checklist de QA por paso.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` con guidance $w \in \lbrace 0, 1, 3, 7, 15 \rbrace$. Anota la muestra media por clase. ¿A partir de qué $w$ se separan las medias de clase más allá de las medias de los datos reales?
2. **Medio.** Sustituye el encoder lineal de juguete por un par encoder/decoder tanh-MLP con una pérdida de reconstrucción. Reentrena la difusión sobre los nuevos latentes. ¿Cambia la calidad de las muestras?
3. **Difícil.** Monta una inferencia real de Stable Diffusion con diffusers: carga `sdxl-base`, ejecuta 30 pasos de Euler con CFG=7 y cronométralo. Ahora cambia a `sdxl-turbo` con 4 pasos y CFG=0. El mismo sujeto, distinta calidad: describe qué cambió y por qué.

## Términos clave

| Término | Cómo lo dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Primera etapa | "El VAE" | Par encoder/decoder entrenado; comprime de 512² a 64². |
| Segunda etapa | "La U-Net" | Modelo de difusión sobre el espacio latente. |
| CFG | "Escala de guidance" | $(1+w) \cdot \epsilon_{\text{cond}} - w \cdot \epsilon_{\text{uncond}}$; ajusta la fuerza del condicionamiento. |
| Token nulo | "Embed del prompt vacío" | Embed incondicional usado para $\epsilon_{\text{uncond}}$. |
| Cross-attention | "Cómo entra el texto" | Cada bloque de la U-Net atiende a los tokens de texto como K y V. |
| DiT | "Diffusion Transformer" | Sustituye la U-Net por un transformer sobre parches latentes; escala mejor. |
| MMDiT | "DiT multimodal" | La arquitectura de SD3: streams de texto e imagen con atención conjunta. |
| Factor de escala del VAE | "El número mágico" | Divide los latentes por ~5.4 para que la difusión opere en un espacio de varianza unitaria. |

## Nota de producción: ejecutar Flux-12B en una GPU de consumo de 8GB

la integración de referencia de Flux es la receta canónica de "tengo una GPU de consumo, ¿puedo lanzar esto?". El truco es la misma receta de tres perillas que enumera la literatura de inferencia en producción, aplicada a un DiT de difusión:

1. **Carga escalonada.** Flux tiene cuatro redes que nunca necesitan coexistir en VRAM: el encoder de texto T5-XXL (~10 GB en fp32), CLIP-L (pequeño), el MMDiT de 12B y el VAE. Codifica el prompt primero, *borra* los encoders, carga el DiT, quita el ruido, *borra* el DiT, carga el VAE, decodifica. Las GPUs de consumo de 8GB solo caben a una etapa cada vez.
2. **Cuantización a 4 bits con bitsandbytes.** `BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_compute_dtype=torch.bfloat16)` tanto en el encoder T5 como en el DiT. Recorta la memoria 8× y la caída de calidad es imperceptible en texto-a-imagen según los benchmarks de Aritra (enlazados en el notebook).
3. **Offload a CPU.** `pipe.enable_model_cpu_offload()` intercambia módulos automáticamente entre CPU y GPU a medida que avanza cada forward pass. Añade un 10-20% de latencia, pero hace que el pipeline funcione en absoluto.

La contabilidad de memoria es: `10 GB T5 / 8 = 1.25 GB` cuantizado, `12 B params × 0.5 bytes = ~6 GB` (el DiT) cuantizado, más las activaciones. En términos de stas00, esto es el extremo de la inferencia con TP=1: sin paralelismo de modelo, cuantización máxima. Para producción usarías TP=2 o TP=4 sobre H100; para un único portátil de desarrollo, esta es la receta.

## Lecturas adicionales

- [Rombach et al. (2022). High-Resolution Image Synthesis with Latent Diffusion Models](https://arxiv.org/abs/2112.10752) — Stable Diffusion.
- [Podell et al. (2023). SDXL: Improving Latent Diffusion Models for High-Resolution Image Synthesis](https://arxiv.org/abs/2307.01952) — SDXL.
- [Peebles & Xie (2023). Scalable Diffusion Models with Transformers (DiT)](https://arxiv.org/abs/2212.09748) — DiT.
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) — SD3, MMDiT.
- [Ho & Salimans (2022). Classifier-Free Diffusion Guidance](https://arxiv.org/abs/2207.12598) — CFG.
- [Labs (2024). Flux.1 — Black Forest Labs announcement](https://blackforestlabs.ai/announcing-black-forest-labs/) — La familia Flux.1.
- [Documentación de Hugging Face Diffusers](https://huggingface.co/docs/diffusers/index) — implementación de referencia para todos los checkpoints anteriores.