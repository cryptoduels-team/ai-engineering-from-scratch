---
name: chunker
description: Elige una estrategia de fragmentación, un tamaño y un solapamiento para un corpus y una distribución de consultas dados.
version: 1.0.0
phase: 5
lesson: 23
tags: [nlp, rag, chunking]
---

Dado un corpus (tipos de documento, longitud media, dominio) y una distribución de consultas (puntuales / analíticas / de varios saltos), produce:

1. Estrategia. Recursiva / por frases / semántica / por documento padre / tardía / contextual. Motivo.
2. Tamaño de fragmento. Número de tokens. Motivo ligado al tipo de consulta.
3. Solapamiento. Por defecto, 0; justifícalo si es >0.
4. Control de mínimo y máximo. Guardas `min_tokens` y `max_tokens`.
5. Plan de evaluación. Recall@5 en un conjunto de evaluación estratificado de 50 consultas (puntuales, analíticas, de varios saltos).

Niégate a cualquier estrategia de fragmentación sin control del tamaño mínimo y máximo de fragmento. Niégate a un solapamiento superior al 20 % sin una ablación que demuestre que ayuda. Señala las recomendaciones de fragmentación semántica sin un mínimo de tokens.
