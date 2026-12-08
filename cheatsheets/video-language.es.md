---
id: video-language
title: Video-Language Models and Long Video
code: VV
subtitle: Sample frames, budget tokens, encode time, ground events and index long video with timestamped answers.
hue: 320
sources: phases/12-multimodal-ai/17-video-language-temporal-grounding, phases/12-multimodal-ai/18-long-video-million-token, phases/04-computer-vision/12-video-understanding, phases/19-capstone-projects/12-video-understanding-pipeline
source_hash: 196574547a8febbc
---

## Pipeline de índice de escenas (capstone)
type: architecture
from: phases/19-capstone-projects/12-video-understanding-pipeline/docs/en.md

```arch
node | video | 1,1 | Video file | YouTube URL or local MP4 | client
node | scene | 2,1 | Scene segmentation | TransNetV2 or PySceneDetect | process
node | cap | 3,1 | VLM caption | caption + frame embedding | model
node | index | 4,1 | Multi-vector Qdrant | three named vectors | store
node | asr | 3,2 | ASR pass | Whisper-v3-turbo, word timestamps | model
node | query | 1,3 | Question | natural language | client
node | rrf | 2,3 | RRF merge | top-k=5 scenes | process
node | ground | 3,3 | Temporal grounding | refine start, end in scene | process
node | synth | 4,3 | VLM synth | answer + timestamps | model
edge | video | scene |
edge | scene | cap | keyframe
edge | scene | asr | audio
edge | cap | index |
edge | asr | index |
edge | query | rrf |
edge | index | rrf | three queries
edge | rrf | ground | top scene
edge | ground | synth | window
```

## Diseños de VLM de video
type: comparison
span: 2
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/17-video-language-temporal-grounding/code/main.py

| Factor | Video-LLaMA | Video-LLaVA | Qwen2.5-VL |
|---|---|---|---|
| Frames | Clips de 16 frames a 2 FPS | 8 frames | FPS dinámico |
| Compresor | Video Q-former, 32 queries | MLP | M-RoPE time-aligned por token |
| Posición temporal | RoPE temporal 1D | Embeddings temporales aprendidos | Timestamp absoluto (t, h, w) |
| Nota | Rama de audio, ImageBind | Encoder compartido de imagen+video | El mejor abierto de 2025 |
| Respuesta a "cuándo" | "early in the clip" | Sistema de 8-16 frames | "at 4.2 seconds" |
| Debilidad | Longitud de clip fija | Sin video largo | Ninguna declarada |

## Video largo: cuatro caminos
type: comparison
span: 2
from: phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/code/main.py

| Factor | Contexto bruto | Ring attention | Compresión de tokens | Retrieval agéntico |
|---|---|---|---|---|
| Ejemplo | Gemini 1.5, Gemini 2.5 Pro | LWM, LongVILA | Video-XL, LongVA | VideoAgent |
| Mecanismo | Todos los tokens en una pasada | Los chunks rotan entre devices | Un token de resumen por clip | Un LLM consulta una herramienta de clips |
| Coste | Millones de tokens | Lineal en el contexto | Contexto pequeño | Solo los clips relevantes |
| Debilidad | Cerrado, no open-source | Se reparte en muchos devices | Pierde frames exactos | Calidad del retrieval |
| Elige para | QA general de +1h | 15-60 min | 15-60 min | Query específica de +1h |

## Loop de VideoAgent
type: flow
from: phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/code/main.py

1. **LLM**: lee la pregunta.
2. **LLM**: llama `find_clips(keyword='<word>')` para conseguir clips relevantes.
3. **Herramienta**: devuelve los timestamps de los clips que casan.
4. **VLM**: codifica 3 x 30s de clips (~7290 tokens en total).
5. **LLM**: compone la respuesta o pide queries de seguimiento.

## Matemática de tokens
type: concepts
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/code/main.py

- **Presupuesto**: `tokens(duration_s, fps, per_frame)` es duración por FPS por tokens por frame.
- **Crudo**: 1 minuto a 30 FPS y 196 tokens por frame son 352k tokens.
- **Pool 3x3**: 64 tokens por frame. 5 minutos a 1 FPS son 19 200 tokens.
- **384 nativo**: ~729 tokens por frame. El pooling 3x3 da 81.
- **30 min**: 1 FPS a 81 tokens son 145 800 tokens. 2 FPS son 291 600.
- **2 horas**: 1 FPS a 81 tokens son 583k tokens.
- **Retrieval**: `3 * 30 * 81 + 200` tokens para 3 clips. 99% más barato.

## Familias de modelos de video (visión)
type: concepts
from: phases/04-computer-vision/12-video-understanding/docs/en.md

- **2D + pool**: CNN 2D por frame, promedio sobre el tiempo. No puede modelar movimiento.
- **Conv 3D**: kernels sobre (T, H, W). C3D, I3D, SlowFast.
- **Inflación I3D**: copia un kernel 2D a lo largo del tiempo. 3x3 se vuelve 3x3x3.
- **(2+1)D**: conv espacial 2D, luego conv temporal 1D. Menos parámetros.
- **Atención conjunta**: una atención sobre (t, h, w). Cuadrática en `T*H*W`.
- **Divided attention**: una atención sobre el tiempo, otra sobre el espacio, por bloque.
- **Atención factorizada**: las atenciones de tiempo y espacio se alternan entre bloques.

## Funciones en código
type: task-table
span: 2
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/code/main.py, phases/04-computer-vision/12-video-understanding/code/main.py, phases/19-capstone-projects/12-video-understanding-pipeline/code/main.py

| Tarea | Código |
|---|---|
| Timestamps uniformes | `uniform_sample(duration, n)` |
| Timestamps conscientes del movimiento | `dynamic_sample(motion, fps_cap=4, total_budget=32)` |
| Puntuar grounding | `evaluate_grounding(predictions, ground_truth, tol_iou=0.3)` |
| Solapamiento de intervalos | `iou(a_start, a_end, b_start, b_end)` |
| Índices de frame uniformes | `sample_uniform(num_frames_total, T)` |
| Ventana contigua aleatoria | `sample_dense(num_frames_total, T, rng=None)` |
| Levantar conv 2D a 3D | `inflate_2d_to_3d(conv2d, time_kernel=3)` |
| Buscar en tres vectores | `multi_vector_search(query, scenes, k=5)` |

## Muestrear, groundear, inflar
type: annotated-code
lang: python
span: 2
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/code/main.py, phases/04-computer-vision/12-video-understanding/code/main.py

```python
uni = uniform_sample(duration, 8)                          # step * (i + 0.5)
dyn = dynamic_sample(motion, fps_cap=4, total_budget=12)   # 1 to fps_cap per second
result = evaluate_grounding(predictions, ground)           # hit when IoU >= tol_iou
result["recall"]                                           # hits over ground truth events
model = FramePool(num_classes=10, pretrained=False)        # ResNet-18 per frame, mean over T
c3d = inflate_2d_to_3d(c2d, time_kernel=3)                 # repeat on time, divide by time_kernel
c21 = Conv2Plus1D(3, 16)                                   # spatial, BN, ReLU, temporal
```

## Ejecutar el capstone
type: command-table
from: phases/19-capstone-projects/12-video-understanding-pipeline/code/main.py, phases/19-capstone-projects/12-video-understanding-pipeline/code/ts/README.md, phases/19-capstone-projects/12-video-understanding-pipeline/code/ts/src/server.ts, phases/19-capstone-projects/12-video-understanding-pipeline/code/ts/src/types.ts

| Comando | Qué hace |
|---|---|
| `python main.py` | Demo de índice: búsqueda RRF, ventana con grounding |
| `npm run typecheck` | Type-checks la mitad de UI |
| `npm test` | Tests de estado de job y store |
| `npm start` | Demo auto-terminante |
| `npm run serve` | Servidor HTTP en :8123 |
| `GET /jobs` | Resúmenes de jobs como JSON |
| `GET /job/:id` | Timeline de etapas, 404 si desconocido |
| Etapas | chunk, embed, index, qa |

## Valores por defecto
type: defaults
span: 1
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/code/main.py, phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/04-computer-vision/12-video-understanding/code/main.py, phases/04-computer-vision/12-video-understanding/docs/en.md, phases/19-capstone-projects/12-video-understanding-pipeline/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `fps_cap` | 4 | Máximo de muestras por segundo |
| `total_budget` | 32 | Total de muestras dinámicas |
| `tol_iou` | 0.3 | IoU para un acierto de grounding |
| `time_kernel` | 3 | Profundidad temporal de la inflación |
| Constante RRF | 60 | Añade `1.0 / (60 + rank + 1)` |
| `k` en la búsqueda | 5 | Mejores escenas tras la fusión |
| Longitud de clip T | 8 | También 16, 32 o 64 |

## Solución de problemas
type: troubleshooting
span: 2
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/19-capstone-projects/12-video-understanding-pipeline/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "open door" iguala a "close door" | El pooling temporal es invariante al orden | Usa conv 3D o un transformer |
| Cerca del azar en clases de movimiento | La apariencia sola no basta | Entrena R(2+1)D, no FramePool |
| El modelo inflado rompe el batch norm | La escala de activación crece | Divide por `time_kernel` |
| El runtime de atención conjunta se dispara | Cuadrática en `T*H*W` | Usa divided attention |
| El muestreo uniforme pierde la acción | Pierde picos de movimiento | Usa FPS dinámico con un tope de frames |
| La respuesta dice "early in the clip" | Sin posición temporal absoluta | Usa M-RoPE time-aligned y salida JSON |
| Overflow de contexto en video de 2h | 583k tokens a 1 FPS | Haz más pooling o usa VideoAgent |
| Cuenta mal "cuántos X" | Alucinación de conteo | Reporta la exactitud de conteo aparte |

## Preguntas
type: qa
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/04-computer-vision/12-video-understanding/docs/en.md, phases/19-capstone-projects/12-video-understanding-pipeline/docs/en.md

- **¿Qué añade M-RoPE time-aligned?** Tiempo absoluto por token. Maneja el espaciado irregular del FPS dinámico.
- **¿Qué formato de salida?** JSON estructurado con campos de tiempo y evento.
- **¿Qué pooling?** Bilineal 3x3 para la mayoría de tareas. 6x6 para workflows agénticos.
- **¿Qué camino para un clip de 15 minutos?** Abierto de 72B con contexto nativo.
- **¿Qué camino para 2+ horas?** VideoAgent o resúmenes jerárquicos.
- **¿78% en clip, 82% en video?** El modelo depende del averaging en test time.
- **¿Por qué tres vectores por escena?** Un vector poolado da una regresión de retrieval.

## Benchmarks
type: concepts
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/docs/en.md

- **VideoMME**: video corto, medio y largo. 2500+ muestras.
- **TempCompass**: preguntas de orden "antes" / "después".
- **EgoSchema**: video en primera persona de horizonte largo.
- **Needle-in-a-haystack**: esconde un marcador en un punto aleatorio. Puntúa Recall@k.