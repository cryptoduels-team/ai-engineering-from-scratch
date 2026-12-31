---
id: vlm-model-families
title: Open VLM Families: LLaVA, Qwen-VL, InternVL
code: OV
subtitle: Compara LLaVA, LLaVA-OneVision, Qwen-VL e InternVL3: conector, resolución, video, tokens y entrenamiento.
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
| Visión al LLM | MLP de 2 capas, GELU | Mismo proyector MLP | Qwen2-VL: MLP de 2 capas sobre parches fusionados | Nativo, sin etapa de alineación |
| Receta | Post-hoc sobre un LLM de texto | Post-hoc sobre un LLM de texto | Post-hoc sobre un LLM de texto | Preentrenamiento multimodal nativo |
| Alta resolución | AnyRes: teselas de 336 más miniatura | AnyRes-9 o AnyRes-4, teselas de 384 | Qwen2-VL: cualquier H y W divisible por 28 | ViR elige baja, media o alta |
| Vídeo | Concatenación por fotograma | 32 fotogramas, 196 tokens cada uno | FPS dinámico, M-RoPE de tiempo absoluto | 5% vídeo-texto en el preentrenamiento |
| Tokens visuales | 576 base, 2880 AnyRes | 6000-9000 por muestra, balanceado | Escala con la entrada | 256, 576 o 2048+ vía ViR |
| Entrenamiento | Alinear y luego instruir | Etapas SI, OV, TT | Qwen3-VL: etapas que insisten en OCR, anclaje y agentes | Una etapa de preentrenamiento y luego instruir |
| Cambiar el LLM | Reentrena el proyector | Reentrena el proyector | Reentrena el adaptador | No es posible después |

## Forward pass de LLaVA
type: architecture
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md

```arch
node | img | 1,1 | Imagen | 336x336 | client
node | vit | 2,1 | CLIP ViT-L/14 @ 336 | 576 parches, dim 1024 | model
node | mlp | 3,1 | MLP de 2 capas | 1024 → 4096 → 4096, GELU | process
node | prompt | 1,2 | Prompt | sistema + <image> + usuario | client
node | splice | 2,2 | Sustituye <image> | 576 tokens proyectados | process
node | llm | 3,2 | LLM | Vicuna-13B, luego Llama-3.1-8B | model
edge | img | vit |
edge | vit | mlp | parches
edge | mlp | splice | 576 tokens
edge | prompt | splice |
edge | splice | llm | secuencia completa
```

## Linaje de Qwen-VL
type: flow
from: phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/code/main.py

1. **Qwen-VL (2023)**: resolución 448, cajas de anclaje como texto, Q-Former con 256 consultas.
2. **Qwen2-VL (2024)**: M-RoPE, resolución dinámica nativa, proyector MLP.
3. **Qwen2.5-VL (2025)**: FPS dinámico, M-RoPE de tiempo absoluto, atención por ventanas en el ViT.
4. **Agentes Qwen2.5-VL**: llamadas a herramientas en JSON. ScreenSpot pasa de 55% a 84%.
5. **Qwen3-VL (2025)**: base Qwen3, modo de razonamiento, más datos de OCR. El ViT y M-RoPE se quedan.

## Cuándo usar cada familia
type: tips
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/code/main.py, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

- **LLaVA**: necesitas una receta barata y reproducible. La etapa 2 toma ~20 horas en 8x A100.
- **LLaVA-OneVision**: un modelo sirve imagen única, multiimagen y vídeo con coste predecible.
- **Qwen2.5-VL**: vídeo con marcas de tiempo, agentes de interfaz gráfica con salida JSON, topes `min_pixels` y `max_pixels`.
- **InternVL3**: las habilidades de texto no deben retroceder y puedes pagar el preentrenamiento nativo.
- **Receta posterior**: quieres cambiar por un LLM nuevo más adelante. Sigue siendo más barata para la mayoría de proyectos.
- **Teselado AnyRes**: el codificador está congelado a 336x336, pero necesitas detalle.

## Código de juguete por lección
type: task-table
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/code/main.py, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/code/main.py, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/code/main.py, phases/12-multimodal-ai/10-internvl3-native-multimodal/code/main.py

| Tarea | Código |
|---|---|
| Proyectar parches del ViT | `MLPProjector(PATCH_DIM, HIDDEN_DIM, LLM_DIM)` |
| Construir un prompt LLaVA | `build_llava_prompt(system, user, 576)` |
| Empaquetar un lote mixto | `pack_batch(images, patch)` |
| Máscara densa diagonal por bloques | `build_dense_mask(pack)` |
| Coste de tokens AnyRes | `anyres_cost(img, tile=336, thumb=336)` |
| Coste del redimensionado cuadrado | `square_cost(img, side=336, patch=14)` |
| Plan de vídeo OneVision | `plan_video(budget)` |
| Tokens promedio de ViR | `vir_sim(tiers)` |

## M-RoPE, FPS variables y llamadas a herramientas
type: annotated-code
lang: python
from: phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/code/main.py

```python
cfg = MRoPEConfig(hidden=48, temporal_dim=16, height_dim=16, width_dim=16)
mrope_angles(cfg, 0, 5, 7)      # parche de imagen: t=0, h=fila, w=columna
mrope_angles(cfg, 3, 5, 7)      # fotograma de vídeo t=3
mrope_rotate(cfg, vec, 3, 5, 7) # rota cada banda según su eje
plan = VideoPlan(duration_s=600.0, tokens_per_frame=81,
                 budget=32768, motion="low")
plan.fps()                      # primer candidato <= fps_max
plan.frame_times()              # una marca de tiempo por fotograma
plan.total_tokens()             # fotogramas por tokens_per_frame
parse_tool_call(raw)            # json.loads y luego corta de { a }
```

## Matemática de tokens
type: concepts
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md

- **LLaVA base**: 576 tokens por imagen. Con contexto 2048, quedan 1472 tokens para texto.
- **AnyRes 2x2**: 4 * 576 + 576 = 2880 tokens visuales.
- **AnyRes 4x4**: una imagen 1344x1344 da 9216 + 576, unos 9800 tokens.
- **Qwen2-VL nativo**: 1120x672 da 40x24 parches fusionados, 960 tokens.
- **Imagen OneVision**: AnyRes-9 con pooling 2x2, 9 * 182 + 182 = 1820 tokens.
- **Vídeo OneVision**: 32 fotogramas con pooling 2x2, 32 * 196 = 6272 tokens.
- **Tope de FPS dinámico**: $fps_{max} = B / (T \cdot \text{tokens por fotograma})$
- **Vídeo Qwen2.5-VL**: 60 s a 4 FPS con 81 tokens por fotograma son 19440 tokens.

## Recetas de entrenamiento
type: comparison
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/code/main.py, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

| Paso | LLaVA | OneVision | InternVL3 |
|---|---|---|---|
| Primero | Entrena solo el MLP, 558k descripciones | SI: imagen única, AnyRes | Preentrenamiento nativo |
| Segundo | MLP + LLM, 158k turnos de GPT-4 | OV: mezcla 0.5 / 0.3 / 0.2 | Ajuste por instrucciones |
| Tercero | Ninguno | TT: mezcla de la tarea objetivo | Ninguno |
| Congelado | ViT y LLM en la etapa 1 | Sin reset de pesos | Sin etapa de congelado |
| Datos | LAION-CC-SBU, LLaVA-Instruct | Datos LLaVA-NeXT más propios | 40/35/20/5 texto, intercalado, descripción, vídeo |

## Valores por defecto en las lecciones
type: defaults
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/code/main.py, phases/12-multimodal-ai/06-any-resolution-patch-n-pack/code/main.py, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/code/main.py, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/code/main.py, phases/12-multimodal-ai/10-internvl3-native-multimodal/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Tesela y miniatura de `anyres_cost` | 336 | 576 tokens por tesela con parche 14 |
| Lado de `square_cost` | 336 | 576 tokens fijos por imagen |
| image_tokens del prompt LLaVA | 576 | Sustituye el marcador de imagen |
| Base de `MRoPEConfig` | 10000.0 | Frecuencia base de RoPE por banda |
| Muestreo de vídeo Qwen2-VL | 1-2 FPS | Acepta cualquier conteo de fotogramas |
| Presupuesto del planificador de juguete OneVision | 4096 | Tokens visuales por muestra en el código de la lección |
| Presupuesto de la demostración de FPS dinámico | 32768 | 81 tokens por fotograma tras el pooling 3x |
| `llm_tokens` de `dvd_throughput` | 128 | Tokens de salida por petición |

## Solución de problemas
type: troubleshooting
from: phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Texto aplastado, etiquetas de gráfico perdidas | Redimensionado cuadrado a 336 | Relación de aspecto nativa con un tope de píxeles máximos |
| Una imagen grande llena el contexto | AnyRes 4x4 son unos 9800 tokens | Empaquetado nativo o M-RoPE, sin sobrecoste de teselas |
| Los parches atienden entre imágenes | Sin máscara diagonal por bloques | Máscara desde desplazamientos acumulados, o la ruta `cu_seqlens` |
| Habilidades de imagen débiles tras entrenar | Orden de vídeo primero o de multiimagen primero | Entrena SI, luego OV, luego TT |
| GSM8K cae 5-10 puntos | Deuda de alineación posterior | Preentrenamiento nativo con un piso de 40% de texto |
| El vídeo largo se queda sin rango de frecuencia | Escala de posición fija | Escalado MRoPE-v2 con el tamaño máximo de entrada |

## Abreviaturas
type: glossary
from: phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

- **M-RoPE**: RoPE multimodal. Bandas de tiempo, altura y anchura en la dimensión oculta.
- **V2PE**: codificación posicional visual variable. División de bandas aprendida por modalidad.
- **NaFlex**: modo flexible nativo de SigLIP 2. Un checkpoint sirve 256, 729 o 1024 tokens.
- **ViR**: enrutador de resolución visual. Elige la resolución mínima antes de codificar.
- **DvD**: despliegue de visión y lenguaje desacoplado. Codificador y LLM en GPU separadas.
- **SI, OV, TT**: etapas de OneVision. Imagen única, mezcla OneVision, transferencia de tarea.

## Preguntas
type: qa
from: phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md, phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md, phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md, phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md

- **¿Por qué el MLP ganó al Q-Former?** Solo pérdida LM y fácil cambio del LLM. Los contextos crecieron a 32k-128k+, así que 576 tokens se volvió barato.
- **¿Presupuesto OneVision o Qwen2.5-VL?** OneVision fija el presupuesto y escala el pooling. El presupuesto de Qwen2.5-VL escala con la entrada.
- **¿Por qué M-RoPE no necesita tabla de posición?** Cada token rota por su posición (t, h, w). Las imágenes usan t = 0.
- **¿Por qué no preentrenar nativo siempre?** El cómputo es como el de un LLM de texto. Los datos intercalados son raros. El LLM no puede cambiar después.
- **¿Qué aporta DvD?** Para un LLM de 8B con un codificador de 400M, unos 2x de rendimiento por nodo.