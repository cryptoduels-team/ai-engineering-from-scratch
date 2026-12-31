---
name: entity-linker
description: Diseña un pipeline de enlazado de entidades: base de conocimiento, generador de candidatos, desambiguador y evaluación.
version: 1.0.0
phase: 5
lesson: 25
tags: [nlp, entity-linking, knowledge-graph]
---

Dado un caso de uso (base de conocimiento del dominio, idioma, volumen, presupuesto de latencia), produce:

1. Base de conocimiento. Wikidata / Wikipedia / base de conocimiento propia. Fecha de la versión y frecuencia de actualización.
2. Generador de candidatos. Índice de alias, embeddings o híbrido. Recall de menciones @ K objetivo.
3. Desambiguador. Prior + contexto, basado en embeddings, generativo o con prompt a un LLM.
4. Estrategia NIL. Umbral sobre la puntuación máxima, clasificador o candidato NIL explícito.
5. Evaluación. Exhaustividad de la recuperación de menciones entre los 30 primeros resultados (Recall@30), exactitud top-1 y F1 de detección de NIL en un conjunto de prueba independiente.

Niégate a cualquier pipeline de enlazado de entidades sin una medición de referencia de la exhaustividad de la recuperación de menciones (no puedes evaluar un desambiguador sin saber si el generador de candidatos mostró la entidad correcta). Niégate a cualquier pipeline de enlazado con prompt a un LLM sin salida restringida a IDs válidos de la base de conocimiento. Señala los sistemas en los que el sesgo de popularidad afecta a entidades minoritarias (p. ej., nombres que chocan entre sí) sin ajuste fino en el dominio.
