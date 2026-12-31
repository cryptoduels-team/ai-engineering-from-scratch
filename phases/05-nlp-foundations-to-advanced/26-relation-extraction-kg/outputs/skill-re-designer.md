---
name: re-designer
description: Diseña un pipeline de extracción de relaciones con procedencia y canonicalización.
version: 1.0.0
phase: 5
lesson: 26
tags: [nlp, relation-extraction, knowledge-graph]
---

Dado un corpus (dominio, idioma, volumen) y su uso posterior (KG-RAG, analítica, cumplimiento), produce:

1. Extractor. Basado en patrones / supervisado / LLM / híbrido AEVS. Justifica la elección según la prioridad que tengan la precisión y la exhaustividad (recall).
2. Ontología. Lista cerrada de propiedades (Wikidata / del dominio) o extracción abierta de relaciones (open IE) con una pasada de canonicalización.
3. Procedencia. Cada triple lleva el tramo de caracteres de origen + el id del documento. No es negociable para la auditoría.
4. Estrategia de fusión. Id canónico de entidad + id de relación + calificadores temporales; política de deduplicación.
5. Evaluación. Precisión y exhaustividad sobre 200 triples etiquetados a mano + tasa de alucinación en una muestra extraída por LLM.

Niégate a cualquier pipeline de extracción de relaciones basado en LLM sin verificación de tramos (procedencia en el origen). Niégate a que la salida de open IE llegue a un grafo de producción sin canonicalización. Señala los pipelines sin calificador temporal en relaciones acotadas en el tiempo (empleador, cónyuge, cargo).
