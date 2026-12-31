---
id: vlm-architectures
title: Vision-Language Model Architectures
code: VL
subtitle: Conecta ViT y un LLM con un proyector, Q-Former, Perceiver o atención cruzada con compuerta. Etapas y cifras.
hue: 265
sources: phases/04-computer-vision/25-vision-language-models, phases/12-multimodal-ai/03-blip2-qformer-bridge, phases/12-multimodal-ai/04-flamingo-gated-cross-attention, phases/12-multimodal-ai/05-llava-visual-instruction-tuning, phases/12-multimodal-ai/07-open-weight-vlm-recipes, phases/19-capstone-projects/60-projection-layer-modality-align, phases/19-capstone-projects/61-cross-attention-fusion
source_hash: b92752a01ece3c9a
---

## El patrón ViT-MLP-LLM
type: architecture
from: phases/04-computer-vision/25-vision-language-models/docs/en.md

```arch
node | img | 1,1 | Imagen | H x W x 3 | client
node | vit | 2,1 | Codificador visual | CLIP-L, SigLIP, DINOv3 | model
node | proj | 3,1 | Proyector | MLP de 2-4 capas o Q-former | process
node | txt | 1,2 | Prompt de texto | | client
node | tok | 2,2 | Tokenizador del LLM | tokens de texto (M, d_llm) | process
node | cat | 3,2 | Intercalar o concatenar | tokens visuales en el espacio del LLM | process
node | llm | 4,2 | LLM decodificador | genera la respuesta en texto | model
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

- **Proyector MLP**: Linear, GELU, Linear. Mapea `(N_patches, d_vit)` a `(N_patches, d_llm)`.
- **Q-Former**: 32 consultas aprendibles hacen atención cruzada a los parches del ViT congelado. La salida son 32 tokens visuales.
- **Remuestreador Perceiver**: K = 64 latentes aprendibles. Cualquier conteo de parches sale como 64 tokens.
- **Atención cruzada con compuerta**: $y = \tanh(\alpha) \cdot \mathrm{cross} + x$. Alfa arranca en 0.
- **Atención cruzada**: Q viene del flujo de texto. K y V vienen del flujo de imagen.
- **Pérdida de alineación coseno**: $1 - \cos(\mathrm{image}, \mathrm{text})$. 0 está alineado, 2 es opuesto.
- **DeepStack**: apila características de varias profundidades del ViT, no solo la última capa.
- **CMER**: proporción de salidas con alta confianza de texto y baja similitud imagen-texto.

## Tres etapas de entrenamiento
type: flow
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md

1. **Alineación**: congela ViT y LLM. Entrena solo el proyector con pares imagen-descripción.
2. **Etapa 1 de LLaVA**: 558k pares imagen-descripción, pérdida del modelo de lenguaje sobre la descripción, unas horas.
3. **Preentrenamiento**: descongela todo. Entrena con 500M+ pares imagen-texto intercalados.
4. **Ajuste por instrucciones**: ajuste fino con tríos (imagen, pregunta, respuesta).
5. **Etapa 2 de LLaVA**: el proyector y el LLM entrenan con 158k turnos de instrucción visual.

## Tareas en código
type: task-table
span: 2
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/04-computer-vision/25-vision-language-models/code/main.py, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/code/main.py, phases/12-multimodal-ai/05-llava-visual-instruction-tuning/code/main.py, phases/19-capstone-projects/61-cross-attention-fusion/code/main.py

| Tarea | Código |
|---|---|
| Construir un proyector | `Projector(vit_dim=768, llm_dim=4096, hidden=4096)` |
| Apilar profundidades del ViT | `deepstack_features(per_layer_features)` |
| Medir CMER | `cross_modal_error_rate(image_emb, text_emb, text_confidence)` |
| Remuestrear parches a latentes fijos | `perceiver_resampler(patches, num_latents=8, num_blocks=2)` |
| Paso con compuerta cerrada | `gated_cross_attention_step(text_hidden, visual, alpha=0.0)` |
| Una imagen por token de texto | `interleaved_mask(seq)` |
| Prompt LLaVA con 576 tokens | `build_llava_prompt(system, user, image_tokens=576)` |
| Máscara de autoatención | `causal_mask(length)` |

## Mezclar tokens de imagen en el texto
type: annotated-code
lang: python
from: phases/04-computer-vision/25-vision-language-models/docs/en.md

```python
vision_tokens = self.vit(image)                 # (B, N_patches, d_vit)
vision_embeds = self.projector(vision_tokens)   # (B, N_patches, d_llm)
text_embeds = self.llm.get_input_embeddings()(input_ids)  # (B, M, d_llm)
out = text_embeds.clone()                       # copia y luego rellena
for b in range(input_ids.size(0)):              # una muestra cada vez
    positions = (input_ids[b] == self.image_token_id).nonzero(as_tuple=True)[0]
    out[b, positions] = vision_embeds[b]        # las ranuras <image> reciben visión
```

## Entrenar solo la proyección
type: annotated-code
lang: python
from: phases/19-capstone-projects/60-projection-layer-modality-align/code/main.py

```python
cfg = AlignConfig()                    # 768 -> 1024 -> 512, 200 pasos
encoder = VisionEncoder(encoder_cfg).eval()
freeze(encoder)                        # requires_grad_(False)
projector = MLPProjector(cfg.vision_hidden, cfg.projection_hidden, cfg.text_hidden)
with torch.no_grad():
    _, cls = encoder(img)              # pooling CLS, sin gradientes del codificador
    text_emb = text(ids)               # MockTextEmbedding congelado
image_emb = projector(cls)
loss = cosine_alignment_loss(image_emb, text_emb)
```

## Cifras del conector
type: defaults
from: phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/docs/en.md, phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Consultas del Q-Former | 32 | 188M de parámetros entrenados en BLIP-2 |
| Latentes Perceiver K | 64 | Tras 6 bloques de remuestreo |
| Bloque con compuerta cada M capas | 4 | Flamingo, inicialización de alfa en 0 |
| Tokens LLaVA por imagen | 576 | Rejilla 24x24, MLP `1024 → 4096 → 4096` |
| Tokens AnyRes por imagen | 2880 | Teselas de 336x336 más una miniatura |
| Punto dulce de tokens | 576-1024 | 64 son demasiado pocos para OCR |
| Resolución dinámica | mín 256, máx 1280 | Píxeles por lado largo |

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/docs/en.md, phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md, phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `ValueError` con los tokens de imagen | El conteo del marcador difiere de los parches | Rellena cada muestra al mismo conteo |
| Objetos equivocados con confianza | El 12% de los pares rastreados no está anclado | Rastrea CMER y envía el CMER alto a revisión |
| Relaciones arriba, abajo y conteo incorrectas | Los VLM puntúan 50-60% en pruebas espaciales | Usa un modelo de pose, profundidad o detección |
| La habilidad de texto cae tras el ajuste | La compuerta se abrió demasiado rápido | Arranca alfa en 0 y comprueba el plan de la compuerta |
| OCR débil | Muy pocos tokens visuales | Usa 576-1024 tokens o AnyRes |
| El contexto se llena rápido | 576 tokens por imagen, más por fotograma | Usa un Q-Former de 32 tokens |

## Abreviaturas
type: glossary
from: phases/04-computer-vision/25-vision-language-models/docs/en.md, phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md

- **VLM**: modelo de visión y lenguaje. Codificador de imagen más un modelo de lenguaje completo.
- **ITC**: contraste imagen-texto. Pérdida estilo CLIP sobre consultas agrupadas y el CLS del texto.
- **ITM**: emparejamiento imagen-texto. Clasificador binario sobre negativos duros.
- **ITG**: generación de texto anclada en la imagen. Pérdida causal del modelo de lenguaje sobre las consultas.
- **CMER**: tasa de error entre modalidades. El indicador clave de alucinación.
- **AnyRes**: parte una imagen de alta resolución en teselas y concatena sus tokens.

## Preguntas
type: qa
from: phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md, phases/12-multimodal-ai/04-flamingo-gated-cross-attention/docs/en.md, phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md, phases/19-capstone-projects/60-projection-layer-modality-align/docs/en.md

- **¿Q-Former o MLP?** Q-Former cuando importa el presupuesto de tokens. MLP cuando importa la calidad por token.
- **¿BLIP-2 o Flamingo?** BLIP-2 para VQA de una imagen con presupuesto. Flamingo para few-shot y muchas imágenes.
- **¿Por qué inicializar alfa en 0?** En el paso 0 el modelo es el LLM preentrenado sobre texto.
- **¿Por qué sin máscara en la atención cruzada?** Toda la imagen es visible antes que cualquier texto.
- **¿Por qué dos capas y no una?** GELU da una curva no lineal. Una capa lineal solo rota y escala.
- **¿Qué ablation haces primero?** El conteo de tokens visuales explica ~60% de la varianza. El codificador ~20%. El conector ~5%.

## Receta VLM abierta por defecto
type: tips
from: phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md

- Codificador: SigLIP 2 SO400m/14. Añade DINOv2 ViT-g/14 para segmentación o anclaje.
- Conector: MLP de 2 capas sobre los tokens de parche. Salta el Q-Former salvo que estés limitado por tokens.
- LLM: 7B por coste, 70B por calidad. El tamaño del LLM fija el techo.
- Datos: PixMo + ShareGPT4V + Cauldron. Las descripciones humanas densas superan a la destilación.
- Entrena la Etapa 1 a 384 fijo. Sube a resolución dinámica hasta 1280 para OCR.
- Cambia el codificador antes que el conector. SigLIP sobre CLIP añadió 3+ puntos a MMMU.