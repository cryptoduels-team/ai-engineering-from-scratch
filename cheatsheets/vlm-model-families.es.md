---
id: vlm-model-families
title: Open VLM Families: LLaVA, Qwen-VL, InternVL
code: OV
subtitle: LLaVA, LLaVA-OneVision, Qwen-VL and InternVL3 side by side: connector, resolution, video, tokens and training.
hue: 265
sources: phases/12-multimodal-ai/05-llava-visual-instruction-tuning, phases/12-multimodal-ai/06-any-resolution-patch-n-pack, phases/12-multimodal-ai/08-llava-onevision-single-multi-video, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps, phases/12-multimodal-ai/10-internvl3-native-multimodal
source_hash: 854d13f0d4ee45ed
---

## Familias lado a lado
type: comparison
span: 2
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/code/main.py

| Factor | LLaVA-NeXT | LLaVA-OneVision | Familia Qwen-VL | InternVL3 |
|---|---|---|---|---|
| Visión al LLM | MLP de 2 capas, GELU | Mismo projector MLP | Qwen2-VL: MLP de 2 capas sobre patches fundidos | Nativo, sin etapa de alineación |
| Receta | Post-hoc sobre un LLM de texto | Post-hoc sobre un LLM de texto | Post-hoc sobre un LLM de texto | Preentrenamiento multimodal nativo |
| Alta resolución | AnyRes: tiles de 336 más thumbnail | AnyRes-9 o AnyRes-4, tiles de 384 | Qwen2-VL: cualquier H y W divisible por 28 | ViR elige baja, media o alta |
| Video | Concat por frame | 32 frames, 196 tokens cada uno | FPS dinámico, M-RoPE de tiempo absoluto | 5% video-texto en el pretrain |
| Tokens visuales | 576 base, 2880 AnyRes | 6000-9000 por muestra, balanceado | Escala con la entrada | 256, 576 o 2048+ vía ViR |
| Entrenamiento | Alinear, luego instruct | Etapas SI, OV, TT | Qwen3-VL: etapas que insisten en OCR, grounding, agentes | Una etapa de pretrain, luego instruct |
| Cambiar el LLM | Reentrena el projector | Reentrena el projector | Reentrena el adapter | No es posible después |

## Forward pass de LLaVA
type: architecture
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md

```arch
node | img | 1,1 | Image | 336x336 | client
node | vit | 2,1 | CLIP ViT-L/14 @ 336 | 576 patches, dim 1024 | model
node | mlp | 3,1 | 2-layer MLP | 1024 → 4096 → 4096, GELU | process
node | prompt | 1,2 | Prompt | system + <image> + user | client
node | splice | 2,2 | Replace <image> | 576 projected tokens | process
node | llm | 3,2 | LLM | Vicuna-13B, later Llama-3.1-8B | model
edge | img | vit |
edge | vit | mlp | patches
edge | mlp | splice | 576 tokens
edge | prompt | splice |
edge | splice | llm | full sequence
```

## Linaje de Qwen-VL
type: flow
from: phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/code/main.py

1. **Qwen-VL (2023)**: res 448, cajas de grounding como texto, Q-Former con 256 queries.
2. **Qwen2-VL (2024)**: M-RoPE, resolución dinámica nativa, projector MLP.
3. **Qwen2.5-VL (2025)**: FPS dinámico, M-RoPE de tiempo absoluto, window attention en el ViT.
4. **Agentes Qwen2.5-VL**: tool calls JSON. ScreenSpot pasa de 55% a 84%.
5. **Qwen3-VL (2025)**: base Qwen3, modo thinking, más datos de OCR. El ViT y M-RoPE se quedan.

## Cuándo usar cada familia
type: tips
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/code/main.py, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

- **LLaVA**: necesitas una receta barata y reproducible. La etapa 2 toma ~20 horas en 8x A100.
- **LLaVA-OneVision**: un modelo sirve imagen única, multi-imagen y video con coste predecible.
- **Qwen2.5-VL**: video con timestamps, agentes GUI con salida JSON, topes `min_pixels` y `max_pixels`.
- **InternVL3**: las habilidades de texto no deben regredir y puedes pagar el preentrenamiento nativo.
- **Receta post-hoc**: quieres cambiar por un LLM nuevo más adelante. Sigue siendo más barata para la mayoría de proyectos.
- **Tiling AnyRes**: el encoder está congelado a 336x336, pero necesitas detalle.

## Código de juguete por lección
type: task-table
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/code/main.py, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/code/main.py, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/code/main.py, phases/12-multimodal-ai/10-internvl3-native-multimodal/code/main.py

| Tarea | Código |
|---|---|
| Proyectar patches del ViT | `MLPProjector(PATCH_DIM, HIDDEN_DIM, LLM_DIM)` |
| Construir un prompt LLaVA | `build_llava_prompt(system, user, 576)` |
| Packear un batch mixto | `pack_batch(images, patch)` |
| Máscara densa diagonal por bloques | `build_dense_mask(pack)` |
| Coste de tokens AnyRes | `anyres_cost(img, tile=336, thumb=336)` |
| Coste de square-resize | `square_cost(img, side=336, patch=14)` |
| Plan de video OneVision | `plan_video(budget)` |
| Tokens promedio de ViR | `vir_sim(tiers)` |

## M-RoPE, FPS dinámico, tool calls
type: annotated-code
lang: python
from: phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/code/main.py

```python
cfg = MRoPEConfig(hidden=48, temporal_dim=16, height_dim=16, width_dim=16)
mrope_angles(cfg, 0, 5, 7)      # image patch: t=0, h=row, w=col
mrope_angles(cfg, 3, 5, 7)      # video frame t=3
mrope_rotate(cfg, vec, 3, 5, 7) # rotates each band by its axis
plan = VideoPlan(duration_s=600.0, tokens_per_frame=81,
                 budget=32768, motion="low")
plan.fps()                      # first candidate <= fps_max
plan.frame_times()              # one timestamp per frame
plan.total_tokens()             # frames times tokens_per_frame
parse_tool_call(raw)            # json.loads, then slice { to }
```

## Matemática de tokens
type: concepts
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md

- **LLaVA base**: 576 tokens por imagen. Con contexto 2048, quedan 1472 tokens para texto.
- **AnyRes 2x2**: 4 * 576 + 576 = 2880 tokens visuales.
- **AnyRes 4x4**: una imagen 1344x1344 da 9216 + 576, unos 9800 tokens.
- **Qwen2-VL nativo**: 1120x672 da 40x24 patches fundidos, 960 tokens.
- **Imagen OneVision**: AnyRes-9 con pool 2x2, 9 * 182 + 182 = 1820 tokens.
- **Video OneVision**: 32 frames con pool 2x2, 32 * 196 = 6272 tokens.
- **Tope de FPS dinámico**: $fps_{max} = B / (T \cdot \text{tokens per frame})$
- **Video Qwen2.5-VL**: 60 s a 4 FPS con 81 tokens por frame son 19440 tokens.

## Recetas de entrenamiento
type: comparison
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/code/main.py, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

| Paso | LLaVA | OneVision | InternVL3 |
|---|---|---|---|
| Primero | Entrena solo el MLP, 558k captions | SI: imagen única, AnyRes | Pretrain nativo |
| Segundo | MLP + LLM, 158k turnos de GPT-4 | OV: mezcla 0.5 / 0.3 / 0.2 | Instruction tuning |
| Tercero | Ninguno | TT: mezcla de la tarea target | Ninguno |
| Congelado | ViT y LLM en la etapa 1 | Sin reset de pesos | Sin etapa de congelado |
| Datos | LAION-CC-SBU, LLaVA-Instruct | Datos LLaVA-NeXT más propios | 40/35/20/5 texto, interleaved, caption, video |

## Valores por defecto en las lecciones
type: defaults
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/code/main.py, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/code/main.py, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/code/main.py, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/code/main.py, phases/12-multimodal-ai/10-internvl3-native-multimodal/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Tile y thumb de `anyres_cost` | 336 | 576 tokens por tile con patch 14 |
| Lado de `square_cost` | 336 | 576 tokens fijos por imagen |
| image_tokens del prompt LLaVA | 576 | Reemplaza el placeholder de imagen |
| Base de `MRoPEConfig` | 10000.0 | Frecuencia base de RoPE por banda |
| Muestreo de video Qwen2-VL | 1-2 FPS | Acepta cualquier conteo de frames |
| Presupuesto del planner de juguete OneVision | 4096 | Tokens visuales por muestra en el código de la lección |
| Presupuesto del demo de dynamic-FPS | 32768 | 81 tokens por frame tras el pool 3x |
| `llm_tokens` de `dvd_throughput` | 128 | Tokens de salida por petición |

## Solución de problemas
type: troubleshooting
from: phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Texto aplastado, etiquetas de chart perdidas | Square resize a 336 | Aspect ratio nativo con un tope de max-pixels |
| Una imagen grande llena el contexto | AnyRes 4x4 son unos 9800 tokens | Pack nativo o M-RoPE, sin overhead de tile |
| Los patches atienden entre imágenes | Sin máscara diagonal por bloques | Máscara desde offsets acumulativos, o la ruta `cu_seqlens` |
| Habilidades de imagen débiles tras entrenar | Orden video-first o multi-image-first | Entrena SI, luego OV, luego TT |
| GSM8K cae 5-10 puntos | Deuda de alineación post-hoc | Pretrain nativo con un piso de 40% de texto |
| El video largo se queda sin rango de frecuencia | Escala de posición fija | Escalado MRoPE-v2 con el tamaño máximo de entrada |

## Abreviaturas
type: glossary
from: phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

- **M-RoPE**: Multimodal RoPE. Bandas de tiempo, altura y anchura en la hidden dim.
- **V2PE**: variable visual position encoding. Split de banda aprendido por modalidad.
- **NaFlex**: modo native-flex de SigLIP 2. Un checkpoint sirve 256, 729 o 1024 tokens.
- **ViR**: Visual Resolution Router. Elige la resolución mínima antes de codificar.
- **DvD**: deployment Visión-Lenguaje desacoplado. Encoder y LLM en GPUs separadas.
- **SI, OV, TT**: etapas de OneVision. Imagen única, mezcla OneVision, transferencia de tarea.

## Preguntas
type: qa
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

- **¿Por qué MLP ganó a Q-Former?** Solo LM loss y fácil swap del LLM. Los contextos crecieron a 32k-128k+, así que 576 tokens se volvió barato.
- **¿Presupuesto OneVision o Qwen2.5-VL?** OneVision fija el presupuesto y escala el pooling. El presupuesto de Qwen2.5-VL escala con la entrada.
- **¿Por qué M-RoPE no necesita tabla de posición?** Cada token rota por su posición (t, h, w). Las imágenes usan t = 0.
- **¿Por qué no preentrenar nativo siempre?** El compute es como un LLM de texto. Los datos interleaved son raros. El LLM no puede cambiar después.
- **¿Qué da DvD?** Para un LLM de 8B con un encoder de 400M, unos 2x de throughput por nodo.