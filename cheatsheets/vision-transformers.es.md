---
id: vision-transformers
title: Vision Transformers and Patch Tokens
code: VT
subtitle: Divide la imagen en parches, calcula embeddings, añade CLS y posiciones y usa bloques pre-LN. Tokens y parámetros.
hue: 220
sources: phases/04-computer-vision/14-vision-transformers, phases/07-transformers-deep-dive/09-vision-transformers, phases/12-multimodal-ai/01-vision-transformer-patch-tokens, phases/12-multimodal-ai/06-any-resolution-patch-n-pack, phases/19-capstone-projects/58-vision-encoder-patches, phases/19-capstone-projects/59-vit-transformer
source_hash: 75419a9d2b4e8c01
---

## Pipeline ViT
type: architecture
from: phases/04-computer-vision/14-vision-transformers/docs/en.md

```arch
node | img | 1,1 | Imagen | (3, 224, 224) | client
node | patch | 2,1 | Incrustación de parche | conv 16x16 s=16 | process
node | flat | 3,1 | Aplanado | (196, 768) tokens | process
node | cls | 4,1 | Anteponer [CLS] | 197 tokens | store
node | pos | 4,2 | Sumar posición aprendida | (197, 768) | store
node | enc | 3,2 | N bloques codificadores | pre-LN | gpu
node | take | 2,2 | Salida de [CLS] | | process
node | head | 1,2 | Clasificador MLP | | model
edge | img | patch |
edge | patch | flat |
edge | flat | cls |
edge | cls | pos |
edge | pos | enc |
edge | enc | take |
edge | take | head |
```

## Cálculo de dimensiones y costo
type: concepts
from: phases/12-multimodal-ai/01-vision-transformer-patch-tokens/docs/en.md, phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md, phases/19-capstone-projects/59-vit-transformer/docs/en.md, phases/04-computer-vision/14-vision-transformers/docs/en.md

- **Rejilla**: $(H/P) \times (W/P)$ parches. 224 con parche 16 da 14x14 = 196 tokens.
- **Vector de parche**: $3P^2$ valores. Con P = 16 son 768.
- **Proyección**: `nn.Conv2d(3, D, kernel_size=P, stride=P)` es igual a unfold y luego linear.
- **Secuencia**: patches + 1 CLS + registers. ViT-B/16 a 224 son 197.
- **Coste de atención**: $n^2$. 196 tokens dan 38 416 puntuaciones. 150 528 píxeles dan 22.6 billones.
- **Dim de cabeza**: `head_dim = hidden / num_heads`. 768 / 12 = 64.
- **Parámetros por bloque**: $12 D^2$ + 3k. Unos 7.1M con D = 768. 12 bloques son 85M.
- **Parámetros de la incrustación de parches**: `3 * P * P * hidden + hidden`. 590 592 para ViT-Base/16.

## Forward de un ViT diminuto
type: annotated-code
lang: python
from: phases/04-computer-vision/14-vision-transformers/code/main.py, phases/04-computer-vision/14-vision-transformers/docs/en.md

```python
vit = ViT(image_size=64, patch_size=16, num_classes=10, dim=192, depth=6, num_heads=3)
x = self.patch(x)                                 # (N, 16, 192)
cls = self.cls_token.expand(x.size(0), -1, -1)
x = torch.cat([cls, x], dim=1)                    # (N, 17, 192)
x = x + self.pos_embed                            # aprendida, trunc_normal std=0.02
for blk in self.blocks:
    x = blk(x)                                    # atención pre-LN y luego MLP
return self.head(self.ln(x[:, 0]))                # clasifica solo desde [CLS]
```

## Bloque pre-LN a escala ViT-B
type: annotated-code
lang: python
from: phases/19-capstone-projects/59-vit-transformer/code/main.py, phases/19-capstone-projects/59-vit-transformer/docs/en.md

```python
cfg = ViTConfig()                                 # 224, 16, hidden 768, depth 12, heads 12
qkv = self.qkv(x).reshape(b, n, 3, h, hd).permute(2, 0, 3, 1, 4)
q, k, v = qkv[0], qkv[1], qkv[2]
scores = (q @ k.transpose(-2, -1)) * self.scale   # scale = 1 / sqrt(head_dim)
attn = F.softmax(scores, dim=-1)                  # sin máscara. El codificador es bidireccional
x = x + self.attn(self.ln1(x), store_attn=store_attn)
x = x + self.ffn(self.ln2(x))                     # de hidden a 4 * hidden y de vuelta a hidden
tokens, cls = encoder(img)                        # (1, 197, 768) y (1, 768)
```

## Tareas en código
type: task-table
from: phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/19-capstone-projects/58-vision-encoder-patches/code/main.py, phases/12-multimodal-ai/01-vision-transformer-patch-tokens/code/main.py, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/code/main.py, phases/07-transformers-deep-dive/09-vision-transformers/code/main.py

| Tarea | Código |
|---|---|
| ViT-B/16 preentrenado | `timm.create_model("vit_base_patch16_224")` |
| Parches planos, biblioteca estándar | `patchify(image, patch_size)` |
| Tabla de posición 2D fija | `sinusoidal_2d(grid_h, grid_w, dim)` |
| Comprobar la matemática de Conv2d | `unfold_then_linear(x, weight, bias, patch_size)` |
| Longitud de secuencia | `seq_length(cfg)` |
| FLOPs por pasada de avance | `flops_per_forward(cfg)` |
| Empaquetar tamaños mixtos | `pack_batch(images, patch)` |
| Máscara diagonal por bloques | `build_dense_mask(pack)` |

## Comandos
type: command-table
from: phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md, phases/19-capstone-projects/59-vit-transformer/docs/en.md, phases/12-multimodal-ai/01-vision-transformer-patch-tokens/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (19.58) | La interfaz inicial da (1, 197, 768) |
| `python3 code/main.py` (19.59) | Codificador completo. Unos 86M parámetros |
| `python3 -m unittest code/test_main.py` | Ejecuta las pruebas de forma y equivalencia |
| `code/main.py` (12.01) | Tokenizador de parches y calculadora de geometría |

## Tamaños de modelo
type: defaults
from: phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/07-transformers-deep-dive/09-vision-transformers/docs/en.md, phases/19-capstone-projects/59-vit-transformer/docs/en.md, phases/12-multimodal-ai/01-vision-transformer-patch-tokens/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| ViT-B/16 | 86M | dim=768, depth=12, heads=12 |
| ViT-Large | ~307M | hidden=1024, depth=24, heads=16 |
| ViT-Huge | ~632M | Dimensión de características 1280 |
| SigLIP So400M | 400M | hidden=1152, depth=27, heads=16 |
| ViT diminuto (lección 4.14) | 2.8M | dim=192, depth=6, CPU |
| Expansión del MLP | 4x | 2x hace subajuste, 8x sobreajuste |
| Tokens de registro | 4 | DINOv2 y SigLIP 2 |
| Máscara MAE | 75% | El codificador ve el 25% visible |

## Tamaño de patch y conteo de tokens
type: defaults
from: phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/12-multimodal-ai/01-vision-transformer-patch-tokens/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| 224, parche 16 | 196 tokens | Estándar |
| 224, parche 32 | 49 tokens | Más rápido, menor resolución |
| 224, parche 8 | 784 tokens | Más fino, coste cuadrático |
| SigLIP 2 SO400m/14 a 384 | 729 tokens de parche | Torre VLM por defecto de 2026 |
| Presupuestos NaFlex | 256, 729, 1024 | Un checkpoint, elige en inferencia |
| AnyRes 672x672, 2x2 + thumbnail | 2880 | 4 * 576 + 576 |
| OCR y documentos | 1024-4096 tokens | Las fotos naturales necesitan 256-576 |

## Patch-n'-pack de un lote mixto
type: flow
from: phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/code/main.py

1. **Rejilla**: calcula la rejilla nativa de parches de cada imagen con tamaño de parche 14.
2. **Aplanar**: cada imagen se convierte en su propia secuencia de longitud variable.
3. **Concatenar**: une todas las secuencias en una. Los desplazamientos dan `cu_seqlens`.
4. **Máscara**: construye una máscara diagonal por bloques. Los parches atienden solo dentro de su imagen.
5. **Posición**: da a cada parche RoPE 2D o posiciones fraccionarias.
6. **Resultado**: 576 + 256 + 768 tokens dan una secuencia de 1600 tokens. Sin relleno.

## Agregación y codificación de posición
type: concepts
from: phases/12-multimodal-ai/01-vision-transformer-patch-tokens/docs/en.md, phases/07-transformers-deep-dive/09-vision-transformers/docs/en.md, phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md

- **Token [CLS]**: su estado oculto final es la imagen. Lo usan el ViT original y CLIP.
- **Pooling promedio**: promedio de las salidas de los parches. Lo usan SigLIP y DINOv2.
- **Tokens de registro**: 4 a 16 tokens extra absorben artefactos de norma alta. Descártalos antes del LLM.
- **Posición 1D aprendida**: ata el modelo a la resolución de entrenamiento.
- **Sinusoidal 2D**: fija, 0 parámetros. La mitad de la dimensión es fila y la otra columna.
- **2D-RoPE, M-RoPE**: rota q y k por (fila, col). Sin tabla de posición.
- **Entrega al VLM**: salta el pooling. Cada parche se convierte en un token de entrada del LLM.

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/12-multimodal-ai/01-vision-transformer-patch-tokens/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/19-capstone-projects/58-vision-encoder-patches/code/main.py, phases/19-capstone-projects/59-vit-transformer/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| El ViT pierde contra ResNet en ImageNet-1k | Sin sesgos inductivos de CNN y muy pocos datos | Receta DeiT o preentrenamiento MAE |
| El apilamiento profundo no entrena | Post-LN pasadas 6-8 capas | Usa pre-LN |
| La nueva resolución rompe las posiciones | Tabla 1D aprendida | Interpola, o usa 2D-RoPE |
| Texto aplastado, etiquetas de gráfico perdidas | Redimensionado cuadrado | Codifica a resolución nativa |
| 50%+ de tokens son relleno | Relleno al lado más largo | Empaquetado de parches con máscara |
| Parches de artefacto de norma alta | Sin token sumidero | Añade tokens de registro |
| ValueError en la rejilla | `patch_size` no divide a `image_size` | Elige un tamaño de parche que divida |
| `sinusoidal_2d` lanza excepción | La dimensión no es divisible por 4 | Usa una dimensión múltiplo de 4 |

## Preguntas
type: qa
from: phases/04-computer-vision/14-vision-transformers/docs/en.md, phases/07-transformers-deep-dive/09-vision-transformers/docs/en.md, phases/12-multimodal-ai/01-vision-transformer-patch-tokens/docs/en.md, phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md

- **¿Por qué parches y no píxeles?** Una imagen 224x224 son 150 528 tokens de píxel. La atención es cuadrática.
- **¿Por qué pre-LN?** Entrena apilamientos profundos de forma estable sin calentamiento.
- **¿Parche 14 o 16?** El parche 14 da más tokens. Mejor para OCR y tareas densas, más lento.
- **¿Qué arquitectura base para características densas?** DINOv2. Usa CLIP o SigLIP para emparejar con texto.
- **¿Posición aprendida o sinusoidal?** La aprendida gana a resolución fija. La sinusoidal gana cuando cambia la resolución.