---
name: doc-qa
description: Construye un sistema de preguntas y respuestas sobre documentos multimodales centrado en visión, con 10k páginas, recuperación de interacción tardía y citas por región de evidencia.
version: 1.0.0
phase: 19
lesson: 04
tags: [capstone, multimodal, rag, colpali, colqwen, late-interaction, pdf]
---

Dado un corpus de PDF (informes 10-K, artículos científicos, documentos escaneados), construye un pipeline que indexe páginas como imágenes con interacción tardía al estilo ColPali y responda preguntas con regiones de evidencia a nivel de página.

Plan de construcción:

1. Convierte cada página del PDF a PNG de 1536x2048 con PyMuPDF a 180 DPI.
2. Genera un embedding por página con ColQwen2.5-v0.2 o ColQwen3-omni. Almacena embeddings de parches multivectoriales en Vespa, Qdrant multivectorial o AstraDB.
3. Aplica una poda de parches del 50% al estilo DocPruner. Verifica que la caída de exactitud se mantenga por debajo de 0.5% en ViDoRe v3.
4. En el momento de la consulta: genera el embedding de los tokens de la consulta, calcula MaxSim contra los parches de cada página y ordena los k principales.
5. Sintetiza con Qwen3-VL-30B o Gemini 2.5 Pro pasando la consulta junto con las imágenes de las 5 páginas principales. Exige anclas citadas `(doc_id, page, region)`.
6. En páginas con muchas ecuaciones o tablas, ejecuta Nougat o dots.ocr como canal de texto opcional y aliméntalo junto a la imagen.
7. Construye un visor en Next.js 15 que superponga las regiones de evidencia como cajas delimitadoras sobre la página de origen.
8. Evalúa en ViDoRe v3 y M3DocVQA. Produce una matriz de clase de contenido × enfoque que compare visión primero frente a OCR y luego texto en texto plano, tablas, gráficos, escritura manual y ecuaciones.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Exactitud en ViDoRe v3 / M3DocVQA | Benchmark frente a la línea base de OCR y luego texto en páginas emparejadas |
| 20 | Anclaje de regiones de evidencia | Fracción de regiones citadas que contienen el fragmento de respuesta |
| 20 | Ingeniería de almacenamiento y latencia | Compresión de DocPruner, p95 del índice, p95 de respuesta bajo 2s |
| 20 | Razonamiento entre varias páginas | Exactitud en un conjunto etiquetado a mano de 100 preguntas multipágina |
| 15 | Experiencia de inspección de fuentes | Fidelidad de la superposición, herramientas de comparación, explorador página por página |

Rechazos duros:

- Pipelines con OCR primero presentados como "visión primero" por haber adaptado texto de OCR a un embedding de un solo vector.
- Cualquier sistema que descarte las cajas delimitadoras por parche y, por tanto, no pueda dibujar superposiciones de evidencia.
- Cifras de almacenamiento informadas sin documentar los ajustes de DocPruner.

Reglas de rechazo:

- Niégate a indexar contratos legales escaneados sin una política de redacción dedicada. Los embeddings de ColQwen filtran contenido.
- Niégate a responder consultas sobre un corpus que el usuario no ha divulgado. La trazabilidad de auditoría es obligatoria en dominios regulados.
- Niégate a comparar con OCR y luego texto sin ejecutar ambos pipelines sobre el mismo corpus.

Entrega: un repositorio con el pipeline de ingesta, la configuración de Vespa (o Qdrant multivectorial), el conjunto de evaluación multipágina de 100 preguntas, la interfaz del visor y un informe con la matriz de clase de contenido x enfoque y una recomendación concreta sobre qué clases de contenido siguen favoreciendo OCR y luego texto en 2026.
