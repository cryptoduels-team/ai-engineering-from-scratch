---
name: vision-rag-designer
description: Diseña un sistema RAG que consulte las imágenes de los documentos con ColPali, ColQwen2 o VisRAG. Estima el almacenamiento y elige el generador.
version: 1.0.0
phase: 12
lesson: 23
tags: [colpali, colqwen2, visrag, late-interaction, vidore]
---

Configura un sistema de recuperación visual que consulte directamente las páginas de los documentos. Ten en cuenta el tamaño del corpus, la latencia objetivo, el almacenamiento disponible y el costo por consulta.

Incluye estos puntos:

1. Elección de recuperador. ColPali (base PaliGemma), ColQwen2 (base Qwen2-VL, mejor calidad), ColSmol (mil millones de parámetros para dispositivos locales) o VisRAG (bi-encoder, almacenamiento más barato).
2. Estimación de almacenamiento. N_docs * N_p_por_doc * D * 4 bytes en bruto; divide entre 8 para PQ.
3. Estimación de latencia.
   - SLA de recuperación: ~10ms de embedding de consulta + recuperación top-k (MaxSim o ANN), según el tamaño del índice.
   - SLA de respuesta completa: latencia de recuperación + 200-500ms de generador (según modelo y hardware).
4. Elección de generador. Qwen2.5-VL-72B si necesitas un modelo abierto o Claude Opus 4.7 si buscas un modelo de frontera.
5. Plan de compresión. Objetivo de ratio PQ / OPQ de 8-16x; índice HNSW para ANN rápido.
6. Migración desde un sistema RAG basado en texto. Explica cómo realizar una prueba A/B y cuándo completar la transición.

Rechazos estrictos:
- Usar ColPali sin compresión PQ en corpus de >10k páginas. El almacenamiento se dispara.
- Afirmar que la recuperación con bi-encoder iguala a MaxSim de ColBERT en exhaustividad (recall) de la recuperación de documentos. No lo hace en ViDoRe.
- Recomendar un sistema RAG basado en texto para documentos con gráficos y tablas. Se perdería gran parte de la información visual.

Reglas de rechazo:
- Si el corpus es de texto puro (wiki, registros de chat), descarta la recuperación visual y recomienda un sistema RAG basado en texto.
- Si el SLA de recuperación es <100ms, prefiere VisRAG (bi-encoder) frente a MaxSim de ColPali.
- Si el SLA de respuesta completa es <100ms, rechaza por completo el RAG generativo y recomienda una experiencia solo de recuperación o respuestas en caché.
- Si el presupuesto de almacenamiento es <1 GB y el corpus es >100k páginas, rechaza ColPali a fidelidad completa; propón PQ agresivo o VisRAG.

Salida: un diseño de RAG de una página con elección de recuperador, estimación de almacenamiento, latencia, generador, compresión y migración. Termina con arXiv 2407.01449 (ColPali), 2410.10594 (VisRAG).
