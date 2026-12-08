---
id: unified-multimodal
title: Unified Multimodal Models
code: UM
subtitle: Pick a unified design. Discrete NTP, two-loss diffusion, masked diffusion, decoupled encoders, next-scale, any-to-any.
hue: 290
sources: phases/08-generative-ai/19-visual-autoregressive-var, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens, phases/12-multimodal-ai/12-emu3-next-token-for-generation, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders, phases/12-multimodal-ai/16-mio-any-to-any-streaming
source_hash: 7f3e1ab854d2d772
---

## Cuatro diseños unificados lado a lado
type: comparison
span: 2
from: phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md

| Factor | Chameleon, Emu3 | Transfusion | Show-o | Janus-Pro |
|---|---|---|---|---|
| Forma de imagen | Tokens VQ discretos | Patches continuos 16x16 | Tokens VQ discretos | SigLIP entra, tokens VQ salen |
| Loss de imagen | Cross-entropy de next-token | MSE de flow matching | Cross-entropy sobre tokens enmascarados | Next-token sobre tokens VQ |
| Atención de imagen | Causal | Bidireccional en el bloque de imagen | Bidireccional en el bloque de imagen | Cuerpo compartido estilo texto |
| Decode de imagen | 1024-4096 pasadas, token a token | 10-30 pasos de difusión | ~16 pasos en paralelo | Token a token |
| Encoders visuales | Un tokenizer VQ | Proyección lineal de patches | Un tokenizer VQ | SigLIP más tokenizer VQ |
| Punto débil | Techo del tokenizer, inferencia lenta | Los pesos de loss necesitan tuning | Con pérdida por el tokenizer | Dos tokenizers que entrenar |
| Número clave | FID de Emu3 5.4 vs SDXL 5.6 | 3-5 puntos de FID sobre estilo Chameleon a 7B | ~16 pasos vs ~1000 | GenEval 0.80 vs DALL-E 3 0.67 |

## Cuándo usar X
type: tips
from: phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

- Familia Chameleon: necesitas generación de imagen y salida de modalidad mixta desde un solo decoder.
- VLM con adapter (familia LLaVA): necesitas solo comprensión. Reutiliza más compute preentrenado.
- Emu3: quieres generación de imagen, percepción y video desde un checkpoint con plantillas de prompt.
- Transfusion: la calidad primero y puedes costear la plomería de dos losses.
- Show-o: quieres T2I, inpainting y VQA en un modelo abierto con velocidad razonable.
- Janus-Pro: necesitas comprensión y generación. Elige SD3 o Flux solo para generar.
- VAR: quieres imágenes class-conditional en unas 10 pasadas, contra 28-50 de DiT.
- MIO: necesitas voz de entrada y de salida desde un modelo, bajo 500ms TTFAB.

## Routing desacoplado de Janus-Pro
type: architecture
from: phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/code/main.py

```arch
node | img | 1,1 | Input image | | client
node | prompt | 1,2 | Text prompt | task tag picks the path | client
node | siglip | 2,1 | SigLIP-SO400m | then 2-layer MLP
node | vqin | 2,2 | VQ tokenizer | optional image condition
node | body | 3,1 | Shared body | init DeepSeek-MoE-7B | model
node | vqout | 3,2 | Image VQ tokens | predicted by the body
node | text | 4,1 | Text out | autoregressive
node | dec | 4,2 | VQ decoder | pixels
edge | img | siglip | understand
edge | img | vqin | generate
edge | prompt | body | text tokens
edge | siglip | body |
edge | vqin | body |
edge | body | text |
edge | body | vqout |
edge | vqout | dec |
```

## Loop de muestreo enmascarado de Show-o
type: flow
from: phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/code/main.py, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md

1. **Inicio**: cada token de imagen es `MASK`. El toy usa `SEQ_LEN` 16 y `VOCAB` 8.
2. **Schedule**: `cosine_schedule(T)` da un ratio de máscara para cada uno de los T=8 pasos.
3. **Predecir**: el transformer predice todos los tokens enmascarados en paralelo.
4. **Commit**: conserva los tokens más confidentes. `keep_ratio = max(0.15, 1 - ratios[step])`.
5. **Repetir**: los otros tokens quedan enmascarados para el siguiente paso.
6. **Fin**: `step_unmask(tokens, prompt_seed, 1.0)` llena cualquier token aún enmascarado.

## Tokenizer multi-escala residual (VAR)
type: annotated-code
lang: python
from: phases/08-generative-ai/19-visual-autoregressive-var/code/main.py

```python
SCALES = (1, 2, 4, 8)                       # 4 scales over an 8x8 image
CODEBOOK = 16                               # entries per scale
residual = img.copy()
for scale, book in zip(SCALES, codebooks):
    coarse = downsample(residual, scale)    # pool to scale x scale
    tok = encode(coarse, book)              # nearest code index
    recon = book[tok]
    residual = residual - upsample(recon, IMG)  # what is still missed
    tokens.append(tok)
out = out + upsample(book[tok], IMG)        # decoder sums every scale
```

## Paso de dos losses (Transfusion)
type: annotated-code
lang: python
from: phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/code/main.py

```python
weights = {"text_scale": 0, "img_scale": 0, "text_w": 1.0, "img_w": 0.1}
mask = build_mask(tokens)                   # causal text, bidirectional image
text_loss = sum(cross_entropy_toy(p) for p in text_probs) / len(text_probs)
t = random.random()                         # one timestep per image
xt = (1 - t) * x + t * n                    # noisy patch
target_vel = n - x                          # velocity target
img_loss = mse(pred_flat, tgt_flat)         # flow matching MSE
total = weights["text_w"] * text_loss + weights["img_w"] * img_loss
```

## Tareas en código
type: task-table
from: phases/08-generative-ai/19-visual-autoregressive-var/code/main.py, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/code/main.py, phases/12-multimodal-ai/12-emu3-next-token-for-generation/code/main.py, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/code/main.py, phases/12-multimodal-ai/16-mio-any-to-any-streaming/code/main.py

| Tarea | Código |
|---|---|
| Tokens VQ residuales por escala | `tokenize_multiscale(img, codebooks)` |
| Imagen 8x8 a 4 ids de token | `image_to_tokens(img)` |
| Contar tokens de imagen | `TokCost("image 512x512", 512, 8).tokens()` |
| Mezclar logits guiados | `cfg_mix(cond_logits, uncond_logits, gamma)` |
| Muestrear con CFG a temp 0.8 | `sample_tokens(cond, uncond, gamma=3.0)` |
| Elegir comprensión o generación | `route(prompt)` |
| Trazar un vocabulario de 4 modalidades | `build_vocab()` |
| Trazar el presupuesto TTFAB | `streaming_decode_latency(model_size_b=8)` |

## Fórmulas clave
type: concepts
from: phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/code/main.py, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md

- **VQ residual**: $f \approx \sum_k \mathrm{upsample}(\mathrm{embed}(z_k))$. La escala k guarda lo que las escalas 1 a k-1 perdieron.
- **Flow matching**: $x_t = (1-t) x_0 + t \epsilon$. La loss es el MSE de $v_\theta(x_t, t)$ contra $\epsilon - x_0$.
- **CFG**: mixed = uncond más gamma por (cond menos uncond).
- **Ratio de máscara coseno**: $\cos(\pi t / 2T)$. Ratio 1.0 en el paso 0, sin máscara en el paso T.
- **Loss de Show-o**: cross-entropy sobre tokens enmascarados. El NTP de texto solo enmascara el último token.
- **Vocabulario de Chameleon**: 32000 de texto más 8192 ids de imagen dan 40192.
- **Video Emu3**: 32 * 32 * 8 = 8 192 tokens para 4 s a 8 FPS, 256x256.

## Números que hay que conservar
type: defaults
from: phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Codebook K de Chameleon | 8192 | 1024 tokens por imagen 512x512 |
| Codebook de Emu3 | 32768 | 4096 tokens por 512x512, 30.5 dB PSNR |
| Peso de guía CFG | 3.0-7.0 | Genera con y sin el caption |
| Temperatura de Emu3 | 0.8 | 1.0 para percepción |
| Pasos de denoise de Transfusion | 10-30 | Condicionado al texto previo |
| Iteraciones de MaskGIT | 8-16 | El schedule coseno funciona bien |
| Escalas VAR K | 10 | 10 pasadas para una imagen 256x256 |
| Objetivo TTFAB | <500ms | Sensación conversacional |

## Solución de problemas
type: troubleshooting
from: phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El run early-fusion 34B diverge | La magnitud de los logits explota en profundidad | QK-Norm, dropout tras cada residual-add |
| El PSNR de imagen se queda en 26-28 dB | Techo del tokenizer VQ-VAE | Mejor tokenizer, o patches continuos |
| Una cabeza de loss domina | Los schedules de NTP y difusión no casan | Ajusta los pesos de loss |
| Artefactos en la imagen | Temperatura demasiado alta | Usa 0.8 para generación de imagen |
| Colapso de modo | Temperatura demasiado baja | Sube la temperatura |
| ~2 minutos por imagen 512x512 | 4096 tokens a 30 tok/s | Speculative decoding, trabajo de KV-cache |
| Sin contexto de otra modalidad | La etapa 2 interleaved se saltó | Entrena las cuatro etapas del curriculum |
| Voz pobre | La etapa 3 de voz mejorada se saltó | Añade datos de audio de la etapa 3 |

## Abreviaturas
type: glossary
from: phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

- **VAR**: Visual AutoRegressive. Predicción next-scale sobre una pirámide de grillas VQ.
- **VQ-VAE**: variational autoencoder vector-cuantizado. Mapea features a índices de codebook.
- **NTP**: next-token prediction. Predice el token i+1 desde los tokens 0 a i.
- **CFG**: classifier-free guidance. Mezcla logits condicionales e incondicionales.
- **IBQ**: Inverse Bottleneck Quantizer. Clase de tokenizer de Emu3, codebook 32768+.
- **MMDiT**: Multimodal DiT. Backbone SD3 con atención conjunta.
- **TTFAB**: time-to-first-audio-byte. Voz del usuario hasta la primera salida de audio.
- **Residual-VQ**: codebooks apilados. La capa base es contenido, las capas posteriores añaden prosodia.

## Preguntas
type: qa
from: phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

- **¿Por qué falla un solo encoder visual?** Los códigos VQ tienen semántica débil. Las features SigLIP no reconstruyen bien.
- **¿Por qué el inpainting es gratis en Show-o?** El entrenamiento predice tokens enmascarados. Enmascara una región y predice.
- **¿Por qué VAR es rápido?** Una pasada del transformer predice una escala entera en paralelo.
- **¿A qué atiende el texto de Transfusion?** A texto anterior e imágenes previas. Las imágenes ven el texto precedente.
- **¿Por qué Janus-Pro ganó a Janus?** 7B contra 1.3B parámetros y 72M pares de etapa 2 contra 26M.
- **¿Cómo mantiene MIO los IDs separados?** Cada modalidad recibe un rango de IDs disjunto en un vocabulario único.