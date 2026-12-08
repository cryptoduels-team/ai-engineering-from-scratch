---
id: cross-encoder-passes-per-query
title: Count the work of a reranker over the whole index
card: rag
kind: estimate
level: 2
roles: [applied-ai-engineer, ai-data-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [reranking, cross-encoder, estimate, latency]
minutes: 8
lessons: [phases/19-capstone-projects/66-reranker-cross-encoder, phases/11-llm-engineering/07-advanced-rag]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/bi-encoder-vs-cross-encoder, rag/rerank-pool-size]
updated: 2026-11-03
---

Una propuesta reemplaza el retriever vectorial con un cross-encoder que scoreea cada chunk en un índice de 10 millones de chunks, para que nada se pierda nunca. Estima el trabajo para una pregunta, y di qué propones en su lugar.

## Respuesta corta

Un forward pass por chunk significa 10 millones de forward passes para una pregunta, lo que ningún presupuesto de request permite. Mantén un bi-encoder para la primera etapa, porque sus vectores de documento se computan una vez en tiempo de indexación, y corre el cross-encoder sobre un pool de 50 a 200 candidatos. La lección de RAG avanzado pone el costo por par en 100 a 1000 veces una comparación de bi-encoder.

## Respuesta completa

### El conteo

| Etapa | Trabajo en tiempo de indexación | Trabajo por query |
|---|---|---|
| Bi-encoder | un embedding por chunk, almacenado | un embedding de la query, luego una comparación vectorial por chunk |
| Cross-encoder | nada se puede almacenar, la nota depende de la query | un forward pass por par, uno por chunk en el pool |

Con el cross-encoder sobre el índice entero, el pool es el índice. Un índice de 10 millones de chunks significa 10 millones de passes para una pregunta.

### La shape por etapas

Recupera un set candidato más grande con la etapa barata, por ejemplo el top 50 de búsqueda híbrida, y rerankea con el cross-encoder al top 5 final. El modelo caro corre 50 veces en vez de 10 millones, y su lift aterrizad donde importa, en el orden final.

### Dos números más para planear

- Un cross-encoder de producción de unos 22M parámetros toma 88 MB en float32. Cárgalo una vez y mantenlo residente.
- Corre los N candidatos como un batch. Scoreados uno a la vez, la latencia se multiplica por N.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué parte del costo del bi-encoder se paga una vez? Esperado: los embeddings de documento, en tiempo de indexación; una query paga por un embedding y las comparaciones.
- **Nivel 2:** ¿Por qué el modelo caro se paga solo sobre el top 50? Esperado: 50 passes caben en un presupuesto de request y el lift se concentra en el orden final de los candidatos.
- **Nivel 3:** El índice se duplica de tamaño. ¿Qué etapa crece en costo por query? Esperado: la primera etapa, porque compara contra cada chunk; el reranker se queda en N passes mientras N esté fijo.
- **Nivel 3:** A esta escala la primera etapa misma no es un scan brute-force. ¿Qué usa, y qué cuesta eso? Esperado: un índice de approximate nearest neighbor, que troca un poco de recall por velocidad; la lección de RAG avanzado anota que a 2 millones de chunks el error puede empujar un chunk relevante fuera del top k.

## Respuestas incorrectas

- "Scorea todo, los GPU son rápidos." 10 millones de passes por pregunta no es una latencia que un usuario espere, y el modelo de la lección toma 88 MB antes de cualquier batch.
- "Precomputa la nota del cross-encoder para cada chunk." La nota depende de la query, así que no hay nada que precomputar.
- "Usa un cross-encoder más pequeño sobre el corpus entero." Los rerankers más pequeños pierden calidad más rápido de lo que ahorran latencia, y el conteo de passes se queda igual.

## Enseñado en

La lección de [cross-encoder](../../../phases/19-capstone-projects/66-reranker-cross-encoder/) cuenta los passes y dimensiona el modelo, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) da la brecha de costo y el embudo de top 50 a top 5.