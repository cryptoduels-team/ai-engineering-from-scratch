---
id: vlm-architectures
title: Vision-Language Model Architectures
code: VL
subtitle: ViT, bridge, LLM. Projector, Q-Former, Perceiver, gated cross-attention, training stages and recipe numbers.
hue: 265
sources: phases/04-computer-vision/25-vision-language-models, phases/12-multimodal-ai/03-blip2-qformer-bridge, phases/12-multimodal-ai/04-flamingo-gated-cross-attention, phases/12-multimodal-ai/05-llava-visual-instruction-tuning, phases/12-multimodal-ai/07-open-weight-vlm-recipes, phases/19-capstone-projects/60-projection-layer-modality-align, phases/19-capstone-projects/61-cross-attention-fusion
source_hash: b92752a01ece3c9a
---

## El patrón ViT-MLP-LLM
type: architecture
from: phases/04-computer-vision/25-vision-language-models/docs/en.md

```arch
node | img | 1,1 | Image | H x W x 3 | client
node | vit | 2,1 | Vision encoder | CLIP-L, SigLIP, DINOv3 | model
node | proj | 3,1 | Projector | 2-4 layer MLP or Q-former | process
node | txt | 1,2 | Text prompt | | client
node | tok | 2,2 | LLM tokenizer | text tokens (M, d_llm) | process
node | cat | 3,2 | Interleave or concat | image tokens in LLM space | process
node | llm | 4,2 | Decoder LLM | generates the text answer | model
edge | img | vit |
edge | vit | proj | (N, d_vit)
edge | proj | cat | (N, d_llm)
edge | txt | tok |
edge | tok | cat |
edge | cat | llm |
```

## Mecanismos de puente
type: concepts
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/docs/en.md, phases/19-capstone-projects/60-projection-layer-modality-align/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md

- **Projector MLP**: Linear, GELU, Linear. Mapea `(N_patches, d_vit)` a `(N_patches, d_llm)`.
- **Q-Former**: 32 queries learnables hacen cross-attention a los patches del ViT congelado. La salida son 32 tokens visuales.
- **Perceiver resampler**: K = 64 latentes learnables. Cualquier conteo de patches sale como 64 tokens.
- **Cross-attention con gate**: $y = \tanh(\alpha) \cdot \mathrm{cross} + x$. Alpha arranca en 0.
- **Cross-attention**: Q viene del stream de texto. K y V vienen del stream de imagen.
- **Loss de alineación coseno**: $1 - \cos(\mathrm{image}, \mathrm{text})$. 0 está alineado, 2 es opuesto.
- **DeepStack**: apila features de varias profundidades del ViT, no solo la última capa.
- **CMER**: proporción de salidas con alta confianza de texto y baja similitud imagen-texto.

## Tres etapas de entrenamiento
type: flow
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md

1. **Alineación**: congela ViT y LLM. Entrena solo el projector con pares imagen-caption.
2. **Etapa 1 de LLaVA**: 558k pares imagen-caption, LM loss sobre el caption, unas horas.
3. **Pre-entrenamiento**: descongela todo. Entrena con 500M+ pares imagen-texto interleaved.
4. **Instruction tuning**: fine-tune con tríos (imagen, pregunta, respuesta).
5. **Etapa 2 de LLaVA**: el projector y el LLM entrenan con 158k turnos de instrucción visual.

## Tareas en código
type: task-table
span: 2
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/04-computer-vision/25-vision-language-models/code/main.py, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/code/main.py, phases/12-multimodal-ai/05-llava-visual-instruction-tuning/code/main.py, phases/19-capstone-projects/61-cross-attention-fusion/code/main.py

| Tarea | Código |
|---|---|
| Construir un projector | `Projector(vit_dim=768, llm_dim=4096, hidden=4096)` |
| Apilar profundidades del ViT | `deepstack_features(per_layer_features)` |
| Medir CMER | `cross_modal_error_rate(image_emb, text_emb, text_confidence)` |
| Remuestrear patches a latentes fijos | `perceiver_resampler(patches, num_latents=8, num_blocks=2)` |
| Paso con gate, gate cerrado | `gated_cross_attention_step(text_hidden, visual, alpha=0.0)` |
| Una imagen por token de texto | `interleaved_mask(seq)` |
| Prompt LLaVA con 576 tokens | `build_llava_prompt(system, user, image_tokens=576)` |
| Máscara de self-attention | `causal_mask(length)` |

## Mezclar tokens de imagen en el texto
type: annotated-code
lang: python
from: phases/04-computer-vision/25-vision-language-models/docs/en.md

```python
vision_tokens = self.vit(image)                 # (B, N_patches, d_vit)
vision_embeds = self.projector(vision_tokens)   # (B, N_patches, d_llm)
text_embeds = self.llm.get_input_embeddings()(input_ids)  # (B, M, d_llm)
out = text_embeds.clone()                       # copy, then fill
for b in range(input_ids.size(0)):              # one sample at a time
    positions = (input_ids[b] == self.image_token_id).nonzero(as_tuple=True)[0]
    out[b, positions] = vision_embeds[b]        # <image> slots get vision
```

## Entrenar solo la proyección
type: annotated-code
lang: python
from: phases/19-capstone-projects/60-projection-layer-modality-align/code/main.py

```python
cfg = AlignConfig()                    # 768 -> 1024 -> 512, 200 steps
encoder = VisionEncoder(encoder_cfg).eval()
freeze(encoder)                        # requires_grad_(False)
projector = MLPProjector(cfg.vision_hidden, cfg.projection_hidden, cfg.text_hidden)
with torch.no_grad():
    _, cls = encoder(img)              # CLS pool, no encoder grads
    text_emb = text(ids)               # frozen MockTextEmbedding
image_emb = projector(cls)
loss = cosine_alignment_loss(image_emb, text_emb)
```

## Números del bridge
type: defaults
from: phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/docs/en.md, phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Queries del Q-Former | 32 | 188M de params entrenados en BLIP-2 |
| Latentes Perceiver K | 64 | Tras 6 bloques de resampler |
| Bloque con gate cada M capas | 4 | Flamingo, init de alpha 0 |
| Tokens LLaVA por imagen | 576 | Grilla 24x24, MLP `1024 → 4096 → 4096` |
| Tokens AnyRes por imagen | 2880 | Tiles de 336x336 más un thumbnail |
| Punto dulce de tokens | 576-1024 | 64 son demasiado pocos para OCR |
| Resolución dinámica | min 256, max 1280 | Píxeles por lado largo |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/docs/en.md, phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md, phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `ValueError` con los tokens de imagen | El conteo del placeholder difiere de los patches | Pre-pad de cada muestra al mismo conteo |
| Objetos equivocados con confianza | El 12% de los pares crawleados no está grounded | Rastrea CMER, rutea el CMER alto a revisión |
| Above, below, count incorrectos | Los VLM puntúan 50-60% en tests espaciales | Usa un modelo de pose, profundidad o detección |
| La habilidad de texto cae tras el tuning | El gate se abrió demasiado rápido | Arranca alpha en 0, comprueba el schedule del gate |
| OCR débil | Demasiados pocos tokens visuales | Usa 576-1024 tokens o AnyRes |
| El contexto se llena rápido | 576 tokens por imagen, más por frame | Usa un Q-Former de 32 tokens |

## Abreviaturas
type: glossary
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md

- **VLM**: Vision-Language Model. Encoder de imagen más un language model completo.
- **ITC**: image-text contrastive. Loss estilo CLIP sobre queries pooladas y el CLS del texto.
- **ITM**: image-text matching. Clasificador binario sobre negativos duros.
- **ITG**: image-grounded text generation. LM loss causal sobre las queries.
- **CMER**: Cross-Modal Error Rate. El KPI de alucinación.
- **AnyRes**: parte una imagen de alta resolución en tiles y concatena sus tokens.

## Preguntas
type: qa
from: phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/docs/en.md, phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md, phases/19-capstone-projects/60-projection-layer-modality-align/docs/en.md

- **¿Q-Former o MLP?** Q-Former cuando importa el presupuesto de tokens. MLP cuando importa la calidad por token.
- **¿BLIP-2 o Flamingo?** BLIP-2 para VQA de una imagen con presupuesto. Flamingo para few-shot y muchas imágenes.
- **¿Por qué inicializar alpha en 0?** En el paso 0 el modelo es el LLM preentrenado sobre texto.
- **¿Por qué sin máscara en el cross-attention?** Toda la imagen es visible antes que cualquier texto.
- **¿Por qué dos capas y no una?** GELU da una curva no lineal. Una capa lineal solo rota y escala.
- **¿Qué ablate primero?** El conteo de tokens visuales explica ~60% de la varianza. El encoder ~20%. El connector ~5%.

## Receta VLM abierta por defecto
type: tips
from: phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md

- Encoder: SigLIP 2 SO400m/14. Añade DINOv2 ViT-g/14 para segmentación o grounding.
- Connector: MLP de 2 capas sobre los tokens de patch. Salta el Q-Former salvo que estés limitado por tokens.
- LLM: 7B por coste, 70B por calidad. El tamaño del LLM fija el techo.
- Datos: PixMo + ShareGPT4V + Cauldron. Los captions humanos densos ganan a la destilación.
- Entrena la Etapa 1 a 384 fijo. Sube a resolución dinámica hasta 1280 para OCR.
- Cambia el encoder antes que el connector. SigLIP sobre CLIP añadió 3+ puntos a MMMU.