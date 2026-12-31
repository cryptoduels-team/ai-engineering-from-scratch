---
id: video-language
title: Video-Language Models and Long Video
code: VV
subtitle: Muestrea fotogramas, asigna tokens, localiza eventos e indexa videos largos para responder con marcas de tiempo.
hue: 320
sources: phases/12-multimodal-ai/17-video-language-temporal-grounding, phases/12-multimodal-ai/18-long-video-million-token, phases/04-computer-vision/12-video-understanding, phases/19-capstone-projects/12-video-understanding-pipeline
source_hash: 196574547a8febbc
---

## Pipeline de índice de escenas (proyecto final)
type: architecture
from: phases/19-capstone-projects/12-video-understanding-pipeline/docs/en.md

```arch
node | video | 1,1 | Archivo de vídeo | URL de YouTube o MP4 local | client
node | scene | 2,1 | Detección de escenas | TransNetV2 o PySceneDetect | process
node | cap | 3,1 | Descripción del VLM | texto y embedding del fotograma | model
node | index | 4,1 | Qdrant multivector | tres vectores con nombre | store
node | asr | 3,2 | Transcripción | Whisper-v3-turbo, tiempos por palabra | model
node | query | 1,3 | Pregunta | lenguaje natural | client
node | rrf | 2,3 | Fusión RRF | top-k=5 escenas | process
node | ground | 3,3 | Localización temporal | ajusta el inicio y el fin | process
node | synth | 4,3 | Síntesis del VLM | respuesta con tiempos | model
edge | video | scene |
edge | scene | cap | fotograma clave
edge | scene | asr | audio
edge | cap | index |
edge | asr | index |
edge | query | rrf |
edge | index | rrf | tres consultas
edge | rrf | ground | mejor escena
edge | ground | synth | ventana
```

## Diseños de VLM de video
type: comparison
span: 1
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/17-video-language-temporal-grounding/code/main.py

| Factor | Video-LLaMA | Video-LLaVA | Qwen2.5-VL |
|---|---|---|---|
| Fotogramas | Clips de 16 fotogramas a 2 FPS | 8 fotogramas | FPS dinámico |
| Compresor | Q-former de vídeo, 32 consultas | MLP | M-RoPE alineado con el tiempo por token |
| Posición temporal | RoPE temporal 1D | Embeddings temporales aprendidos | Marca de tiempo absoluta (t, h, w) |
| Nota | Rama de audio, ImageBind | Codificador compartido de imagen y vídeo | El mejor abierto de 2025 |
| Respuesta a "cuándo" | "early in the clip" | Esquema de 8-16 fotogramas | "at 4.2 seconds" |
| Debilidad | Longitud de clip fija | Sin vídeo largo | Ninguna declarada |

## Video largo: cuatro caminos
type: comparison
span: 2
from: phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/code/main.py

| Factor | Contexto bruto | Atención en anillo | Compresión de tokens | Recuperación agéntica |
|---|---|---|---|---|
| Ejemplo | Gemini 1.5, Gemini 2.5 Pro | LWM, LongVILA | Video-XL, LongVA | VideoAgent |
| Mecanismo | Todos los tokens en una pasada | Los bloques rotan entre dispositivos | Un token de resumen por clip | Un LLM consulta una herramienta de clips |
| Coste | Millones de tokens | Lineal en el contexto | Contexto pequeño | Solo los clips relevantes |
| Debilidad | Cerrado, no es de código abierto | Se reparte en muchos dispositivos | Pierde fotogramas exactos | Calidad de la recuperación |
| Elige para | Preguntas generales de +1h | 15-60 min | 15-60 min | Consulta específica de +1h |

## Bucle de VideoAgent
type: flow
from: phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/code/main.py

1. **LLM**: lee la pregunta.
2. **LLM**: llama `find_clips(keyword='<word>')` para conseguir clips relevantes.
3. **Herramienta**: devuelve las marcas de tiempo de los clips que coinciden.
4. **VLM**: codifica 3 x 30 s de clips (~7290 tokens en total).
5. **LLM**: compone la respuesta o pide consultas de seguimiento.

## Matemática de tokens
type: concepts
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/code/main.py

- **Presupuesto**: `tokens(duration_s, fps, per_frame)` es duración por FPS por tokens por fotograma.
- **Crudo**: 1 minuto a 30 FPS y 196 tokens por fotograma son 352k tokens.
- **Pool 3x3**: 64 tokens por fotograma. 5 minutos a 1 FPS son 19 200 tokens.
- **384 nativo**: ~729 tokens por fotograma. El pooling 3x3 da 81.
- **30 min**: 1 FPS a 81 tokens son 145 800 tokens. 2 FPS son 291 600.
- **2 horas**: 1 FPS a 81 tokens son 583k tokens.
- **Recuperación**: `3 * 30 * 81 + 200` tokens para 3 clips. 99% más barato.

## Familias de modelos de video (visión)
type: concepts
from: phases/04-computer-vision/12-video-understanding/docs/en.md

- **2D + pool**: CNN 2D por fotograma, promedio sobre el tiempo. No puede modelar movimiento.
- **Conv 3D**: núcleos sobre (T, H, W). C3D, I3D, SlowFast.
- **Inflación I3D**: copia un núcleo 2D a lo largo del tiempo. 3x3 se vuelve 3x3x3.
- **(2+1)D**: conv espacial 2D, luego conv temporal 1D. Menos parámetros.
- **Atención conjunta**: una atención sobre (t, h, w). Cuadrática en `T*H*W`.
- **Atención dividida**: una atención sobre el tiempo y otra sobre el espacio, por bloque.
- **Atención factorizada**: las atenciones de tiempo y espacio se alternan entre bloques.

## Funciones en código
type: task-table
span: 2
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/code/main.py, phases/04-computer-vision/12-video-understanding/code/main.py, phases/19-capstone-projects/12-video-understanding-pipeline/code/main.py

| Tarea | Código |
|---|---|
| Marcas de tiempo uniformes | `uniform_sample(duration, n)` |
| Marcas de tiempo conscientes del movimiento | `dynamic_sample(motion, fps_cap=4, total_budget=32)` |
| Puntuar el anclaje temporal | `evaluate_grounding(predictions, ground_truth, tol_iou=0.3)` |
| Solapamiento de intervalos | `iou(a_start, a_end, b_start, b_end)` |
| Índices de fotograma uniformes | `sample_uniform(num_frames_total, T)` |
| Ventana contigua aleatoria | `sample_dense(num_frames_total, T, rng=None)` |
| Elevar conv 2D a 3D | `inflate_2d_to_3d(conv2d, time_kernel=3)` |
| Buscar en tres vectores | `multi_vector_search(query, scenes, k=5)` |

## Muestrear, anclar en el tiempo e inflar
type: annotated-code
lang: python
span: 2
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/code/main.py, phases/04-computer-vision/12-video-understanding/code/main.py

```python
uni = uniform_sample(duration, 8)                          # paso * (i + 0.5)
dyn = dynamic_sample(motion, fps_cap=4, total_budget=12)   # de 1 a fps_cap por segundo
result = evaluate_grounding(predictions, ground)           # acierto si IoU >= tol_iou
result["recall"]                                           # aciertos sobre los eventos de referencia
model = FramePool(num_classes=10, pretrained=False)        # ResNet-18 por fotograma, media sobre T
c3d = inflate_2d_to_3d(c2d, time_kernel=3)                 # repite en el tiempo y divide por time_kernel
c21 = Conv2Plus1D(3, 16)                                   # espacial, BN, ReLU, temporal
```

## Valores por defecto
type: defaults
span: 1
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/code/main.py, phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/04-computer-vision/12-video-understanding/code/main.py, phases/04-computer-vision/12-video-understanding/docs/en.md, phases/19-capstone-projects/12-video-understanding-pipeline/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `fps_cap` | 4 | Máximo de muestras por segundo |
| `total_budget` | 32 | Total de muestras dinámicas |
| `tol_iou` | 0.3 | IoU para un acierto de anclaje temporal |
| `time_kernel` | 3 | Profundidad temporal de la inflación |
| Constante RRF | 60 | Añade `1.0 / (60 + rank + 1)` |
| `k` en la búsqueda | 5 | Mejores escenas tras la fusión |
| Longitud de clip T | 8 | También 16, 32 o 64 |

## Ejecutar el proyecto final
type: command-table
from: phases/19-capstone-projects/12-video-understanding-pipeline/code/main.py, phases/19-capstone-projects/12-video-understanding-pipeline/code/ts/README.md, phases/19-capstone-projects/12-video-understanding-pipeline/code/ts/src/server.ts, phases/19-capstone-projects/12-video-understanding-pipeline/code/ts/src/types.ts

| Comando | Qué hace |
|---|---|
| `python main.py` | Demostración del índice: búsqueda RRF, ventana con anclaje temporal |
| `npm run typecheck` | Verifica los tipos de la mitad de interfaz |
| `npm test` | Pruebas del estado del trabajo y del almacén |
| `npm start` | Demostración que termina sola |
| `npm run serve` | Servidor HTTP en :8123 |
| `GET /jobs` | Resúmenes de trabajos como JSON |
| `GET /job/:id` | Línea de tiempo de etapas, 404 si es desconocido |
| Etapas | chunk, embed, index, qa |

## Solución de problemas
type: troubleshooting
span: 2
from: phases/04-computer-vision/12-video-understanding/docs/en.md, phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/19-capstone-projects/12-video-understanding-pipeline/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "open door" iguala a "close door" | El pooling temporal es invariante al orden | Usa conv 3D o un transformer |
| Cerca del azar en clases de movimiento | La apariencia sola no basta | Entrena R(2+1)D, no FramePool |
| El modelo inflado rompe la normalización por lotes | La escala de activación crece | Divide por `time_kernel` |
| El tiempo de ejecución de la atención conjunta se dispara | Cuadrática en `T*H*W` | Usa atención dividida |
| El muestreo uniforme pierde la acción | Pierde picos de movimiento | Usa FPS dinámico con un tope de fotogramas |
| La respuesta dice "early in the clip" | Sin posición temporal absoluta | Usa M-RoPE alineado con el tiempo y salida JSON |
| Desbordamiento de contexto en vídeo de 2 h | 583k tokens a 1 FPS | Haz más pooling o usa VideoAgent |
| Cuenta mal "cuántos X" | Alucinación de conteo | Informa de la exactitud de conteo por separado |

## Preguntas
type: qa
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/docs/en.md, phases/04-computer-vision/12-video-understanding/docs/en.md, phases/19-capstone-projects/12-video-understanding-pipeline/docs/en.md

- **¿Qué añade M-RoPE alineado con el tiempo?** Tiempo absoluto por token. Maneja el espaciado irregular del FPS dinámico.
- **¿Qué formato de salida?** JSON estructurado con campos de tiempo y evento.
- **¿Qué pooling?** Bilineal 3x3 para la mayoría de tareas. 6x6 para flujos agénticos.
- **¿Qué camino para un clip de 15 minutos?** Abierto de 72B con contexto nativo.
- **¿Qué camino para 2+ horas?** VideoAgent o resúmenes jerárquicos.
- **¿78% en clip, 82% en vídeo?** El modelo depende del promedio en tiempo de prueba.
- **¿Por qué tres vectores por escena?** Un vector con pooling da una regresión en la recuperación.

## Pruebas comparativas
type: concepts
from: phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md, phases/12-multimodal-ai/18-long-video-million-token/docs/en.md

- **VideoMME**: vídeo corto, medio y largo. 2500+ muestras.
- **TempCompass**: preguntas de orden "antes" / "después".
- **EgoSchema**: vídeo en primera persona de horizonte largo.
- **Needle-in-a-haystack**: esconde un marcador en un punto aleatorio. Puntúa Recall@k.