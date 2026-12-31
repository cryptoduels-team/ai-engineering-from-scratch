# Proyecto final 12 — Pipeline de comprensión de video (escenas, QA, búsqueda)

> Molmo 2 de AI2 publicó checkpoints de VLM abiertos. Twelve Labs convirtió en producto Marengo + Pegasus. VideoDB lanzó la API CRUD-for-video. El contexto largo de Gemini maneja horas de video de forma nativa. TimeLens-100K definió el temporal grounding a escala. El pipeline de 2026 está decidido: segmentación de escenas, caption + embedding por escena, alineación de transcripciones, índice multi-vector, y una consulta que responde con marcas de tiempo (start, end) más previsualizaciones de fotogramas. El capstone consiste en ingestar 100 horas, superar los benchmarks públicos y medir la alucinación en preguntas de conteo y de acción.

**Tipo:** Proyecto final
**Lenguajes:** Python (pipeline), TypeScript (UI, esqueleto de pipeline)
**Prerrequisitos:** Fase 4 (CV), Fase 6 (voz), Fase 7 (transformers), Fase 11 (ingeniería de LLMs), Fase 12 (multimodal), Fase 17 (infraestructura)
**Fases ejercitadas:** P4 · P6 · P7 · P11 · P12 · P17
**Tiempo:** 30 horas

## Problema

El QA de video largo es el problema multimodal más intensivo en ancho de banda a la escala de 2026. Gemini 2.5 Pro puede leer de forma nativa un video de 2 horas, pero ingestar 100 horas de video en un corpus consultable todavía requiere un índice a nivel de escena. El diseño de producción combina segmentación de escenas (TransNetV2 o PySceneDetect), captioning por escena con un VLM (Gemini 2.5, Qwen3-VL-Max o Molmo 2), alineación de transcripciones (Whisper-v3-turbo con marcas de tiempo por palabra) y un índice multi-vector que almacena caption, embedding de fotograma y transcripción lado a lado. El pipeline de consultas responde con marcas de tiempo (start, end) más previsualizaciones de fotogramas.

Los benchmarks son públicos (ActivityNet-QA, NeXT-GQA) más tu propio conjunto personalizado de 100 consultas. La alucinación en preguntas de conteo y de tipo acción es la clase de fallo conocida como difícil; el capstone la mide de forma explícita.

## Concepto

Tres pipelines corren en paralelo durante la ingestión. **La segmentación de escenas** corta el video en escenas. **El captioning con VLM** genera un caption por escena y un embedding de fotograma a partir de un fotograma clave. **La alineación ASR** produce marcas de tiempo a nivel de palabra. Los tres flujos se unen por (scene_id, rango de tiempo). Cada escena recibe tres tipos de vectores en un índice multi-vector (Qdrant): embedding del caption, embedding del fotograma clave y embedding de la transcripción.

En el momento de la consulta, la pregunta en lenguaje natural se dispara contra los tres vectores; los resultados se fusionan con RRF; un adaptador de temporal grounding (estilo TimeLens) refina la ventana (start, end) dentro de la escena principal. El sintetizador VLM (Gemini 2.5 Pro o Qwen3-VL-Max) toma consulta + escenas principales + fotogramas recortados y responde con marcas de tiempo citadas y una previsualización de fotograma.

La medición de la alucinación importa. Las preguntas de conteo ("¿cuántas personas entran a la habitación?") y de tipo acción ("¿el chef vierte antes de remover?") son notoriamente poco fiables. Reporta la precisión por separado respecto a las preguntas descriptivas.

## Arquitectura

```
video file / URL
      |
      v
PySceneDetect / TransNetV2  (scene segmentation)
      |
      +--- per-scene keyframe --- VLM caption + frame embedding
      |                            (Gemini 2.5 Pro / Qwen3-VL-Max / Molmo 2)
      |
      +--- canal de audio --- ASR Whisper-v3-turbo + timestamps de palabra
      |
      v
Qdrant multi-vector: {caption_emb, keyframe_emb, transcript_emb}
      |
consulta:
  consultas densas contra los tres -> fusión RRF -> top-k escenas
      |
      v
Grounding temporal TimeLens / VideoITG (refina inicio/fin dentro de la escena)
      |
      v
Síntesis VLM: consulta + mejores escenas + previsualizaciones de fotogramas
      |
      v
answer + (start, end) timestamps + frame thumbs + citations
```

## Stack

- Segmentación de escenas: TransNetV2 (estado del arte 2024-26) o PySceneDetect
- ASR: Whisper-v3-turbo vía faster-whisper con marcas de tiempo por palabra
- VLM para captioning y respuestas: Gemini 2.5 Pro o Qwen3-VL-Max o Molmo 2
- Temporal grounding: adaptador entrenado con TimeLens-100K o VideoITG
- Índice: Qdrant con soporte multi-vector (caption / fotograma / transcripción)
- UI: Next.js 15 con reproductor de video HTML5 y miniaturas de escenas
- Eval: ActivityNet-QA, NeXT-GQA, conjunto personalizado de 100 preguntas etiquetadas a mano
- Benchmark de alucinación: subconjuntos de conteo y de tipo acción con etiquetas manuales

```figure
cf-scene-index
```

## Constrúyelo

1. **Walker de ingesta.** Acepta URLs de YouTube o MP4 locales. Reduce la resolución a 720p si es necesario. Persiste `{video_id, file_path}`.

2. **Segmentación de escenas.** Ejecuta TransNetV2 o PySceneDetect para producir `[{scene_id, start_ms, end_ms, keyframe_path}]`. Objetivo 100 horas: ~6k-8k escenas.

3. **Pase de ASR.** Ejecuta Whisper-v3-turbo sobre el audio; exporta las marcas de tiempo a nivel de palabra; divide en fragmentos de transcripción por escena.

4. **Captioning con VLM.** Por escena, llama a Gemini 2.5 Pro (o Qwen3-VL-Max) con el fotograma clave y una plantilla corta de caption. Produce caption + embedding de fotograma.

5. **Índice multi-vector.** Colección de Qdrant con tres vectores con nombre. Payload: `{video_id, scene_id, start_ms, end_ms, keyframe_url}`.

6. **Consulta.** La pregunta en lenguaje natural dispara tres consultas densas; combina mediante fusión de rango recíproco; escenas top-k=5.

7. **Temporal grounding.** Ejecuta el adaptador estilo TimeLens sobre la escena principal para refinar la ventana (start, end) dentro de la escena.

8. **Síntesis con VLM.** Llama a Gemini 2.5 Pro con consulta + clips de las 3 escenas principales (como imágenes o clips cortos) + transcripciones. Exige `(video_id, start_ms, end_ms)` citas.

9. **Eval.** Ejecuta ActivityNet-QA y NeXT-GQA. Construye un conjunto personalizado de 100 consultas. Reporta la precisión global + el desglose por clase (conteo, acción, descriptivo).

## Úsalo

```
$ video-qa ask --url=https://youtube.com/watch?v=X "how many cars pass the intersection in the first minute?"
[scene]    23 scenes detected
[asr]      transcript complete, 4m12s
[index]    69 vectors written (23 scenes x 3)
[query]    top scene: scene 3 [01:32-01:54], confidence 0.84
[ground]   refined window: [00:12-00:58]
[synth]    gemini 2.5 pro, 1.4s
answer:    5 cars pass the intersection between 00:12 and 00:58.
citations: [scene 3: 00:12-00:58]
          [frame preview at 00:14, 00:27, 00:44, 00:51, 00:57]
```

## Entrégalo

`outputs/skill-video-qa.md` es el entregable. Dada una URL de YouTube o un video subido, el pipeline indexa escenas y responde preguntas con citas con marca de tiempo.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | IoU de temporal grounding | Intersección sobre unión en un conjunto de grounding reservado |
| 20 | Precisión de QA | NeXT-GQA y conjunto personalizado de 100 consultas |
| 20 | Rendimiento de ingesta | Horas de video por dólar gastado |
| 20 | UI y UX de citas | Enlaces de marca de tiempo, tira de miniaturas, salto al fotograma |
| 15 | Tasa de alucinación | Precisión de conteo y de tipo acción por separado |
| **100** | | |

## Ejercicios

1. Sustituye Gemini 2.5 Pro por Qwen3-VL-Max en el pase de captioning. Reporta el delta de calidad de los captions en una muestra de 50 escenas valorada por humanos.

2. Reduce el embedding de fotograma por escena a un único vector pooled en lugar de multi-vector. Mide la degradación de la recuperación.

3. Construye un modo "counting strict": el sintetizador extrae cada instancia contada con una marca de tiempo y el usuario hace clic para verificar. Mide si la verificación por parte del usuario reduce la alucinación.

4. Haz un benchmark del costo de la ingesta: horas-de-video-por-dólar entre tres opciones de VLM. Elige el punto óptimo.

5. Agrega una transcripción con diarización de hablantes: ejecuta la diarización de hablantes de pyannote sobre el audio y genera embeddings de las transcripciones por hablante. Demuestra consultas tipo "¿qué dijo Alice sobre X?".

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|------------------------|
| Segmentación de escenas | "Detección de planos" | Cortar el video en escenas en los límites de plano |
| Índice multi-vector | "Caption + fotograma + transcripción" | Colección de Qdrant con vectores con nombre por representación |
| Temporal grounding | "Cuándo pasó exactamente" | Refinar la ventana (start, end) para la respuesta a una consulta |
| Frame embedding | "Representación visual" | Un embedding vectorial de un fotograma clave; usado para similitud visual de escenas |
| Fusión RRF | "Fusión de rango recíproco" | Estrategia de fusión entre varias listas ordenadas por relevancia; un truco clásico de recuperación híbrida |
| Alucinación de conteo | "Contar mal" | Modo de fallo conocido de los VLM en preguntas del tipo "¿cuántos X?" |
| ActivityNet-QA | "Benchmark de QA de video" | Benchmark de precisión en QA de video largo |

## Lecturas adicionales

- [AI2 Molmo 2](https://allenai.org/blog/molmo2) — checkpoints abiertos de VLM
- [TimeLens (CVPR 2026)](https://github.com/TencentARC/TimeLens) — temporal grounding a escala
- [Gemini Video long-context](https://deepmind.google/technologies/gemini) — la referencia alojada
- [VideoDB](https://videodb.io) — referencia de la API CRUD-for-video
- [Twelve Labs Marengo + Pegasus](https://www.twelvelabs.io) — la referencia comercial
- [TransNetV2](https://github.com/soCzech/TransNetV2) — modelo de segmentación de escenas
- [PySceneDetect](https://github.com/Breakthrough/PySceneDetect) — alternativa abierta clásica
- [ActivityNet-QA](https://arxiv.org/abs/1906.02467) — benchmark de evaluación de referencia