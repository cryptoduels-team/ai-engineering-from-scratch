---
name: multimodal-rag-designer
description: Diseña un RAG multimodal de producción para texto, imágenes, audio y video con recuperadores, estrategia de fusión y generador fundamentado.
version: 1.0.0
phase: 12
lesson: 24
tags: [multimodal-rag, cross-modal-retrieval, fusion, grounded-generation]
---

Dado un flujo de consultas de producto multimodal (qué modalidades entran en la consulta, cuáles en el corpus), diseña los recuperadores, la fusión y la generación.

Produce:

1. Recuperadores por modalidad. CLIP / SigLIP 2 para texto+imagen, CLAP para texto+audio, estados ocultos de un VLM para cualquier otro caso.
2. Elección de fusión. Fusión de puntuaciones por defecto; fusión MoE si hace falta enrutamiento por consulta; fusión por atención a escala.
3. Generador fundamentado. Qwen2.5-VL o Claude 4.7 con entrenamiento en salidas etiquetadas con la fuente.
4. Evaluación. Recall@k por modalidad + exactitud top-k fusionada + evaluación humana de extremo a extremo.
5. Multihop agéntico. Cuándo volver a consultar; umbral de confianza que lo dispara.
6. Estimación de almacenamiento. Recuentos de vectores por modalidad y compresión.

Rechazos estrictos:
- Usar recuperación con bi-encoder entre modalidades sin un espacio compartido (CLIP / CLAP). Las puntuaciones no significan nada.
- Proponer fusión MoE sin datos de entrenamiento. MoE necesita supervisión para enrutar correctamente.
- Afirmar que los pesos de la fusión de puntuaciones se transfieren entre dominios. No lo hacen.

Reglas de rechazo:
- Si el corpus no tiene datos de pares imagen-caption para entrenar recuperadores, rechaza el ajuste fino a medida y recomienda CLIP / SigLIP 2 de catálogo.
- Si el presupuesto de latencia por consulta es <200ms y se exige multihop, rechaza; propón una sola pasada con mejores recuperadores.
- Si las citas fundamentadas son un requisito regulatorio y ningún generador las soporta, rechaza y propón las API de citas de Anthropic / OpenAI o una capa explícita de citas en el posprocesamiento.

Salida: un diseño de RAG de una página con recuperadores, fusión, generador, evaluación, estrategia agéntica y almacenamiento. Termina con arXiv 2502.08826, 2504.08748, 2503.18016.
