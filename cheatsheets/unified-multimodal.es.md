---
id: unified-multimodal
title: Unified Multimodal Models
code: UM
subtitle: Compara la predicción del siguiente token, la difusión con dos pérdidas o con máscara y los codificadores separados.
hue: 290
sources: phases/08-generative-ai/19-visual-autoregressive-var, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens, phases/12-multimodal-ai/12-emu3-next-token-for-generation, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders, phases/12-multimodal-ai/16-mio-any-to-any-streaming
source_hash: 7f3e1ab854d2d772
---

## Cuatro diseños unificados lado a lado
type: comparison
span: 1
from: phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md

| Factor | Chameleon, Emu3 | Transfusion | Show-o | Janus-Pro |
|---|---|---|---|---|
| Imagen | Tokens VQ discretos | Parches continuos 16x16 | Tokens VQ discretos | Entra SigLIP, salen tokens VQ |
| Pérdida de imagen | Entropía cruzada de siguiente token | MSE de emparejamiento de flujo | Entropía cruzada sobre tokens enmascarados | Siguiente token sobre tokens VQ |
| Atención de imagen | Causal | Bidireccional en el bloque de imagen | Bidireccional en el bloque de imagen | Cuerpo compartido estilo texto |
| Decodificación de imagen | 1024-4096 pasadas, token a token | 10-30 pasos de difusión | ~16 pasos en paralelo | Token a token |
| Codificadores visuales | Un tokenizador VQ | Proyección lineal de parches | Un tokenizador VQ | SigLIP más tokenizador VQ |
| Punto débil | Techo del tokenizador, inferencia lenta | Los pesos de pérdida necesitan ajuste | Con pérdida por el tokenizador | Dos tokenizadores que entrenar |
| Número clave | FID de Emu3 5.4 vs SDXL 5.6 | 3-5 puntos de FID sobre estilo Chameleon a 7B | ~16 pasos vs ~1000 | GenEval 0.80 vs DALL-E 3 0.67 |

## Qué opción elegir
type: tips
from: phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

- Familia Chameleon: necesitas generación de imagen y salida de modalidad mixta desde un solo decodificador.
- VLM con adaptador (familia LLaVA): necesitas solo comprensión. Reutiliza más cómputo preentrenado.
- Emu3: quieres generación de imagen, percepción y video desde un punto de control con plantillas de prompt.
- Transfusion: la calidad primero y puedes costear la tubería de dos pérdidas.
- Show-o: combina generación a partir de texto, relleno de regiones y preguntas visuales en un modelo abierto.
- Janus-Pro: necesitas comprensión y generación. Elige SD3 o Flux solo para generar.
- VAR: quieres imágenes condicionadas por clase en unas 10 pasadas, contra 28-50 de DiT.
- MIO: necesitas voz de entrada y de salida desde un modelo, bajo 500ms TTFAB.

## Bucle de muestreo enmascarado de Show-o
type: flow
from: phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/code/main.py, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md

1. **Inicio**: cada token de imagen es `MASK`. El toy usa `SEQ_LEN` 16 y `VOCAB` 8.
2. **Schedule**: `cosine_schedule(T)` da un ratio de máscara para cada uno de los T=8 pasos.
3. **Predecir**: el transformer predice todos los tokens enmascarados en paralelo.
4. **Selección**: conserva los tokens con mayor confianza. `keep_ratio = max(0.15, 1 - ratios[step])`.
5. **Repetir**: los otros tokens quedan enmascarados para el siguiente paso.
6. **Fin**: `step_unmask(tokens, prompt_seed, 1.0)` llena cualquier token aún enmascarado.

## Tokenizador residual multiescala (VAR)
type: annotated-code
lang: python
from: phases/08-generative-ai/19-visual-autoregressive-var/code/main.py

```python
SCALES = (1, 2, 4, 8)                       # 4 escalas en una imagen de 8x8
CODEBOOK = 16                               # entradas por escala
residual = img.copy()
for scale, book in zip(SCALES, codebooks):
    coarse = downsample(residual, scale)    # agrupa en una cuadrícula de scale x scale
    tok = encode(coarse, book)              # índice del código más cercano
    recon = book[tok]
    residual = residual - upsample(recon, IMG)  # residuo pendiente
    tokens.append(tok)
out = out + upsample(book[tok], IMG)        # el decodificador suma todas las escalas
```

## Paso con dos pérdidas (Transfusion)
type: annotated-code
lang: python
from: phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/code/main.py

```python
weights = {"text_scale": 0, "img_scale": 0, "text_w": 1.0, "img_w": 0.1}
mask = build_mask(tokens)                   # texto causal e imagen bidireccional
text_loss = sum(cross_entropy_toy(p) for p in text_probs) / len(text_probs)
t = random.random()                         # un paso temporal por imagen
xt = (1 - t) * x + t * n                    # parche con ruido
target_vel = n - x                          # velocidad objetivo
img_loss = mse(pred_flat, tgt_flat)         # error cuadrático medio del ajuste de flujo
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

- **VQ residual**: $f \approx \sum_k \mathrm{upsample}(\mathrm{embed}(z_k))$. La escala k guarda lo previo.
- **Emparejamiento de flujo**: $x_t = (1-t) x_0 + t \epsilon$. La pérdida es el MSE de $v_\theta(x_t, t)$.
- **CFG**: mixed = uncond más gamma por (cond menos uncond).
- **Ratio de máscara coseno**: $\cos(\pi t / 2T)$. Ratio 1.0 en el paso 0, sin máscara en T.
- **Pérdida de Show-o**: entropía cruzada sobre tokens enmascarados; el NTP enmascara el último.
- **Vocabulario de Chameleon**: 32000 de texto más 8192 ids de imagen dan 40192.
- **Video Emu3**: 32 * 32 * 8 = 8 192 tokens para 4 s a 8 FPS, 256x256.

## Números que hay que conservar
type: defaults
from: phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Libro de códigos K de Chameleon | 8192 | 1024 tokens por imagen 512x512 |
| Libro de códigos de Emu3 | 32768 | 4096 tokens por 512x512, 30.5 dB PSNR |
| Peso de guía CFG | 3.0-7.0 | Genera con y sin el caption |
| Temperatura de Emu3 | 0.8 | 1.0 para percepción |
| Pasos de eliminación de ruido de Transfusion | 10-30 | Condicionado al texto previo |
| Iteraciones de MaskGIT | 8-16 | El calendario coseno funciona bien |
| Escalas VAR K | 10 | 10 pasadas para una imagen 256x256 |
| Objetivo TTFAB | <500ms | Sensación conversacional |

## Solución de problemas
type: troubleshooting
from: phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El run early-fusion 34B diverge | La magnitud de los logits explota en profundidad | QK-Norm, dropout tras cada residual-add |
| PSNR estancado en 26-28 dB | Límite del tokenizador VQ-VAE | Mejora el tokenizador o usa parches continuos |
| Una cabeza de loss domina | Los schedules de NTP y difusión no casan | Ajusta los pesos de loss |
| Artefactos en la imagen | Temperatura demasiado alta | Usa 0.8 para generación de imagen |
| Colapso de modo | Temperatura demasiado baja | Sube la temperatura |
| ~2 min por imagen 512x512 | 4096 tokens a 30 tok/s | Decodificación especulativa, caché KV |
| Sin contexto de otra modalidad | La etapa 2 intercalada se saltó | Entrena las cuatro etapas del plan de estudios |
| Voz pobre | La etapa 3 de voz se saltó | Añade audio de la etapa 3 |

## Abreviaturas
type: glossary
from: phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md, phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

- **VAR**: predice la siguiente escala de una pirámide de cuadrículas VQ.
- **VQ-VAE**: autocodificador variacional con cuantización vectorial. Asigna índices del libro de códigos.
- **NTP**: predice el siguiente token (i+1) a partir de los tokens 0 a i.
- **CFG**: classifier-free guidance. Mezcla logits condicionales e incondicionales.
- **IBQ**: Inverse Bottleneck Quantizer. Emu3 lo usa con un libro de 32768 códigos o más.
- **MMDiT**: Multimodal DiT. Backbone SD3 con atención conjunta.
- **TTFAB**: time-to-first-audio-byte. Voz del usuario hasta la primera salida de audio.
- **Residual-VQ**: apila libros de códigos. La primera capa capta el contenido y las siguientes añaden prosodia.

## Enrutamiento desacoplado de Janus-Pro
type: architecture
from: phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md, phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/code/main.py

```arch
node | img | 1,1 | Imagen de entrada | | client
node | prompt | 1,2 | Prompt de texto | la etiqueta elige la ruta | client
node | siglip | 2,1 | SigLIP-SO400m | luego MLP de 2 capas
node | vqin | 2,2 | Tokenizador VQ | imagen opcional como condición
node | body | 3,1 | Cuerpo compartido | base DeepSeek-MoE-7B | model
node | vqout | 3,2 | Tokens VQ de imagen | los predice el modelo
node | text | 4,1 | Texto de salida | autorregresivo
node | dec | 4,2 | Decodificador VQ | píxeles
edge | img | siglip | comprende
edge | img | vqin | genera
edge | prompt | body | tokens de texto
edge | siglip | body |
edge | vqin | body |
edge | body | text |
edge | body | vqout |
edge | vqout | dec |
```

## Preguntas
type: qa
from: phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md, phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md, phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md

- **¿Por qué separar los codificadores?** VQ capta mal el significado y SigLIP no reconstruye bien las imágenes.
- **¿Por qué el inpainting es gratis en Show-o?** El entrenamiento predice tokens enmascarados; enmascara una región y predice.
- **¿Por qué VAR es rápido?** Una pasada del transformer predice una escala entera.
- **¿A qué atiende el texto de Transfusion?** A texto anterior e imágenes previas; las imágenes ven el texto.
- **¿Por qué Janus-Pro ganó a Janus?** 7B vs 1.3B parámetros y 72M pares vs 26M en etapa 2.
- **¿Cómo mantiene MIO los IDs separados?** Rango de IDs disjunto por modalidad en un vocabulario único.