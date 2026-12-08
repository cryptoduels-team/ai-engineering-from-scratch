---
id: vlm-from-scratch
title: Build a VLM from Scratch
code: BV
subtitle: Patch embed, ViT encoder, MLP projector, cross-attention decoder, InfoNCE plus LM pretraining, R@K, EM and BLEU-4.
hue: 25
sources: phases/19-capstone-projects/58-vision-encoder-patches, phases/19-capstone-projects/59-vit-transformer, phases/19-capstone-projects/60-projection-layer-modality-align, phases/19-capstone-projects/61-cross-attention-fusion, phases/19-capstone-projects/62-vision-language-pretraining, phases/19-capstone-projects/63-multimodal-eval
source_hash: 70009b06f92fcb5f
---

## El stack del VLM
type: architecture
from: phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md, phases/19-capstone-projects/59-vit-transformer/docs/en.md, phases/19-capstone-projects/60-projection-layer-modality-align/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md, phases/19-capstone-projects/62-vision-language-pretraining/docs/en.md

```arch
node | img | 1,1 | Image | 224x224x3 | client
node | patch | 2,1 | PatchEmbed | Conv2d, 196 tokens + CLS | process
node | vit | 3,1 | ViT | 12 blocks, 12 heads, pre-LN | model
node | proj | 4,1 | MLPProjector | linear, GELU, linear | process
node | text | 1,2 | Caption ids | mean-pooled text table | client
node | dec | 3,2 | Decoder | causal self + cross-attention | model
node | loss | 4,2 | Losses | InfoNCE + LM | process
edge | img | patch |
edge | patch | vit | 197 tokens
edge | vit | proj | CLS
edge | vit | dec | memory K, V
edge | text | dec | queries
edge | proj | loss | image_emb
edge | dec | loss | logits
```

## Ejecutar cada lección
type: command-table
span: 2
from: phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md, phases/19-capstone-projects/59-vit-transformer/docs/en.md, phases/19-capstone-projects/60-projection-layer-modality-align/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md, phases/19-capstone-projects/62-vision-language-pretraining/docs/en.md, phases/19-capstone-projects/63-multimodal-eval/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (58) | Tokens de forma `(1, 197, 768)`. Unfold casa con Conv2d |
| `python3 code/main.py` (59) | Codifica a `(1, 197, 768)`. Unos 86M parámetros |
| `python3 code/main.py` (60) | 200 pasos. Loss de ~1.07 a ~0.80 |
| `python3 code/main.py` (61) | Logits `(2, 10, text_vocab)`, máscara `(10, 10)`, chequeo de cache |
| `python3 code/main.py` (62) | 50 pasos. Contrastivo de ~2.77 a 2.4. LM 6.24 a 4.7 |
| `python3 code/main.py` (63) | Métricas antes y después de 50 pasos de entrenamiento |
| `python3 -m unittest code/test_main.py` | Ejecuta los tests de una lección |

## Construir y codificar
type: annotated-code
lang: python
from: phases/19-capstone-projects/58-vision-encoder-patches/code/main.py, phases/19-capstone-projects/59-vit-transformer/code/main.py

```python
cfg = ViTConfig()                         # 224, 16, 768, depth 12, heads 12
encoder = VisionEncoder(cfg).eval()       # front end plus ViT stack
img = synthesize_image(seed=0)            # (1, 3, 224, 224) in [0, 1]
tokens, cls = encoder(img)                # (1, 197, 768) and (1, 768)
pos = sinusoidal_2d(grid_h, grid_w, dim)  # dim divisible by 4
ref = unfold_then_linear(img, weight, bias, cfg.patch_size)
nn.Conv2d(cfg.in_channels, cfg.hidden,
          kernel_size=cfg.patch_size, stride=cfg.patch_size)
x = x + self.attn(self.ln1(x))            # pre-LN residual
x = x + self.ffn(self.ln2(x))             # GELU MLP, 4x wide
```

## Alinear, fundir y preentrenar
type: annotated-code
lang: python
from: phases/19-capstone-projects/60-projection-layer-modality-align/code/main.py, phases/19-capstone-projects/61-cross-attention-fusion/code/main.py, phases/19-capstone-projects/62-vision-language-pretraining/code/main.py

```python
projector = MLPProjector(cfg.vision_hidden, cfg.projection_hidden, cfg.text_hidden)
freeze(encoder)                                     # requires_grad_(False)
loss = cosine_alignment_loss(image_emb, text_emb)   # mean of 1 - cos
mask = causal_mask(10)                              # (10, 10) lower triangle
logits = decoder(text_ids, memory, use_cache=True)  # image K, V cached
contrast, sim = info_nce_loss(image_emb, text_emb, self.log_tau)
lm = lm_loss(logits, targets, padding_id=PAD_ID)    # PAD_ID is 0
total = contrast + cfg.lm_weight * lm
```

## Atención en un VLM
type: comparison
from: phases/19-capstone-projects/59-vit-transformer/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md

| Factor | Self-attention del ViT | Self-attention del decoder | Cross-attention |
|---|---|---|---|
| Query | Tokens de imagen | Tokens de texto | Tokens de texto |
| Keys y values | Tokens de imagen | Tokens de texto | Tokens de memoria de imagen |
| Máscara | Sin máscara | Causal `(Nt, Nt)` | Sin máscara |
| Forma de salida | `(B, 197, 768)` | `(B, Nt, hidden)` | `(B, Nt, hidden)` |
| Por qué | Solo encoder y bidireccional | Sin look-ahead en autorregresión | Toda la imagen visible |
| Cache | No se usa | No se usa | K, V de imagen una vez por imagen |

## Un paso de preentrenamiento
type: flow
from: phases/19-capstone-projects/62-vision-language-pretraining/code/main.py, phases/19-capstone-projects/62-vision-language-pretraining/docs/en.md

1. **Sampler**: elige 16 pares sin reemplazo del corpus de 200 pares.
2. **Encoder**: devuelve los memory tokens y el image embedding proyectado.
3. **Lado de texto**: mean-pool de los caption ids embebidos a `text_emb`.
4. **InfoNCE**: normaliza L2 ambos. Cross-entropy por filas y columnas, luego la media.
5. **Decoder**: lee `text_ids[:, :-1]` y predice `text_ids[:, 1:]`.
6. **LM loss**: cross-entropy que ignora el padding id 0.
7. **Adam**: pasos sobre `contrast + lm_weight * lm`. Imprime cada 5 pasos.

## Formas y números
type: concepts
from: phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md, phases/19-capstone-projects/59-vit-transformer/docs/en.md, phases/19-capstone-projects/60-projection-layer-modality-align/docs/en.md, phases/19-capstone-projects/63-multimodal-eval/docs/en.md

- **Patches**: 224 / 16 da una grilla 14x14 de 196 patches de 768 valores.
- **Coste de atención**: 196 tokens dan 38 416 scores por cabeza por capa.
- **Proyección**: 590 592 parámetros para ViT-Base/16. El CLS añade 768.
- **Dim de cabeza**: 768 / 12 cabezas da 64.
- **Por bloque**: unos 7.1M. 12 bloques unos 85M. El encoder unos 86M.
- **Projector**: unos 1.3M para una cabeza `768 -> 1024 -> 512`.
- **Loss coseno**: 0 cuando está alineado, 2 cuando es opuesto.
- **R@K aleatorio, N=50**: R@1 0.02, R@5 0.10, R@10 0.20.

## Evaluar el modelo
type: task-table
span: 2
from: phases/19-capstone-projects/63-multimodal-eval/code/main.py

| Tarea | Código |
|---|---|
| Construir el suite de eval | `build_eval_suite(seed, n_samples, vocab_size, max_len)` |
| Recall de imagen y texto | `i2t, t2i = recall_at_k(sim, k)` |
| Exactitud VQA | `vqa_exact_match(predictions, references)` |
| Score de caption | `bleu4(generated, references, smoothing=True)` |
| Las tres métricas | `evaluate(model, suite)` |
| Entrenar entre evals | `contrast, lm, _ = model(imgs, ids)` |

## Valores por defecto de la config
type: defaults
from: phases/19-capstone-projects/58-vision-encoder-patches/code/main.py, phases/19-capstone-projects/59-vit-transformer/code/main.py, phases/19-capstone-projects/60-projection-layer-modality-align/code/main.py, phases/19-capstone-projects/61-cross-attention-fusion/code/main.py, phases/19-capstone-projects/62-vision-language-pretraining/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `image_size`, `patch_size` | 224 | Patch 16, hidden 768 |
| `depth`, `heads` | 12 | `mlp_ratio` 4.0, LayerNorm eps 1e-6 |
| `steps` de align | 200 | 32 pares, lr 3e-4 |
| `projection_hidden` | 1024 | `text_hidden` 512 |
| `hidden` del decoder | 256 | 8 cabezas, depth 4, 197 tokens visuales |
| `batch_size` de pretrain | 16 | 50 pasos, lr 5e-4 |
| `lm_weight` | 1.0 | Peso de la loss LM |
| `init_log_tau` | math.log(1.0 / 0.07) | Scale entre 1e-3 y 100.0 |

## Errores y arreglos
type: troubleshooting
from: phases/19-capstone-projects/58-vision-encoder-patches/code/main.py, phases/19-capstone-projects/59-vit-transformer/code/main.py, phases/19-capstone-projects/60-projection-layer-modality-align/code/main.py, phases/19-capstone-projects/61-cross-attention-fusion/code/main.py, phases/19-capstone-projects/62-vision-language-pretraining/code/main.py, phases/19-capstone-projects/63-multimodal-eval/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `patch_size ... must divide image_size` | La grilla no es entera | Elige un patch size que divida la imagen |
| `spatial mismatch` de `PatchEmbed` | El tamaño de entrada difiere de la config | Redimensiona a `image_size` |
| `sinusoidal_2d dim must be divisible by 4` | El hidden no es múltiplo de 4 | Usa un hidden divisible por 4 |
| `hidden ... not divisible by heads` | La dim de cabeza no es entera | Elige cabezas que dividan el hidden |
| `could not load lesson 58 main.py` | Las carpetas de lecciones se movieron | Deja las carpetas de lecciones vecinas en su sitio |
| `causal mask shape ... does not match` | La máscara no es `(Nt, Nt)` | Constrúyela con `causal_mask(nt)` |
| `batch_size ... cannot exceed corpus size` | Muestreo sin reemplazo | Baja el batch size o añade pares |
| `k ... not in [1, N]` | K es mayor que el pool | Mantén k por debajo o igual a N |

## Preguntas
type: qa
from: phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md, phases/19-capstone-projects/59-vit-transformer/docs/en.md, phases/19-capstone-projects/60-projection-layer-modality-align/docs/en.md, phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md, phases/19-capstone-projects/62-vision-language-pretraining/docs/en.md

- **¿Por qué patches y no píxeles?** 150 528 tokens de píxel hacen la atención impagable.
- **¿Por qué congelar el encoder en la alineación?** Solo el projector de 1.3M tiene que aprender.
- **¿Por qué fusión tardía?** El texto queda limpio. Los K, V de imagen corren una vez por imagen.
- **¿Por qué aprender la temperatura?** Demasiado pequeña es ruidosa. Demasiado grande aplana el softmax.