---
name: grammar-pipeline
description: Diseña un pipeline clásico de POS + dependencias para una tarea de NLP posterior.
version: 1.0.0
phase: 5
lesson: 07
tags: [nlp, pos, parsing]
---

Dada una tarea posterior (extracción de información, validación de reescrituras, descomposición de consultas, lematización), produces:

1. Conjunto de etiquetas. Penn Treebank para pipelines heredados solo en inglés; Universal Dependencies para contextos multilingües o entre idiomas.
2. Biblioteca. spaCy para la mayoría de los casos en producción (`en_core_web_sm` / `_lg` / `_trf`), stanza para uso académico multilingüe y trankit para la mayor exactitud en UD.
3. Fragmento de integración. Las 3-5 líneas que llaman a la biblioteca y consumen `.pos_`, `.dep_` y `.head`.
4. Modo de fallo que probar. La ambigüedad sustantivo-verbo (`saw`, `book`, `can`) y la ambigüedad de adjunción de sintagmas preposicionales son trampas clásicas. Muestrea 20 salidas y revísalas a ojo.

Niégate a recomendar escribir tu propio analizador sintáctico. Construir analizadores desde cero es un proyecto de investigación, no una tarea de aplicación. Señala como frágil cualquier pipeline que consuma etiquetas POS sin gestionar las variantes en minúsculas y mayúsculas.
