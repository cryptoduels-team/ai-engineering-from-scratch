---
name: video-qa
description: Construye un pipeline de comprensión de video con segmentación de escenas, indexado multivectorial, anclaje temporal y citas con marca de tiempo.
version: 1.0.0
phase: 19
lesson: 12
tags: [capstone, video, multimodal, gemini, qwen-vl, molmo, transnet, qdrant]
---

Dadas 100 horas de video, construye un pipeline de ingesta y un sistema de consulta que responda preguntas en lenguaje natural con marcas de tiempo (inicio, fin) y vistas previas de fotogramas.

Plan de construcción:

1. Ingesta los videos (URL de YouTube o MP4); reduce a 720p si hace falta.
2. Segmentación de escenas con TransNetV2 o PySceneDetect; emite `[{scene_id, start_ms, end_ms, keyframe_path}]`.
3. ASR con Whisper-v3-turbo (faster-whisper) que produzca marcas de tiempo por palabra; divide por escena.
4. Subtitulado con VLM usando Gemini 2.5 Pro, Qwen3-VL-Max o Molmo 2; emite la leyenda (caption) + el embedding del fotograma.
5. Índice multivectorial en Qdrant con tres vectores con nombre por escena (caption_emb, frame_emb, transcript_emb) y payload {video_id, scene_id, start_ms, end_ms, keyframe_url}.
6. Consulta: tres consultas densas en paralelo; fusión de rangos recíprocos para combinarlas; k principales = 5 escenas.
7. El anclaje temporal (adaptador TimeLens o VideoITG) refina (inicio, fin) dentro de la escena principal.
8. Síntesis con VLM (Gemini 2.5 Pro) con la consulta + los clips de las 3 escenas principales + la transcripción; exige citas `(video_id, start_ms, end_ms)`.
9. Evalúa en ActivityNet-QA, NeXT-GQA y un conjunto propio etiquetado a mano de 100 consultas. Informa la exactitud global y por clase de pregunta (descriptiva, conteo, tipo de acción).

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | IoU de anclaje temporal | IoU en el conjunto reservado de anclaje |
| 20 | Exactitud de preguntas y respuestas | NeXT-GQA y el conjunto propio de 100 consultas |
| 20 | Rendimiento de ingesta | Horas de video indexadas por dólar |
| 20 | Experiencia de usuario y de citas | Enlaces a marcas de tiempo, tira de miniaturas, salto al fotograma |
| 15 | Tasa de alucinación | Exactitud de conteo y de tipo de acción informadas por separado |

Rechazos duros:

- Pipelines que agregan un solo vector por escena. Se exige multivector para que se manifiesten las distinciones entre clases.
- Respuestas sin citas (inicio, fin).
- Informar una exactitud global única sin el desglose por subconjunto de conteo y de acción.
- Síntesis con VLM que no reciba directamente los fotogramas de la escena (las entradas solo de texto pierden el anclaje visual).

Reglas de rechazo:

- Niégate a servir videos con procedencia de licencia poco clara; exige una etiqueta de licencia en cada video_id.
- Niégate a afirmar respuesta "en tiempo real" con tasas de ingesta superiores al rendimiento medido.
- Niégate a esconder la cifra de alucinación de conteo y acción dentro de una exactitud global.

Entrega: un repositorio con el pipeline de segmentación de escenas + ASR + subtitulado, la colección multivectorial de Qdrant, el adaptador de anclaje temporal, el visor en Next.js 15 con enlaces profundos a marcas de tiempo, los resultados de evaluación en los tres benchmarks (ActivityNet-QA, NeXT-GQA y el propio) y un informe que nombre las tres clases de fallo de conteo o de tipo de acción que observaste y el cambio en recuperación o síntesis que redujo cada una.
