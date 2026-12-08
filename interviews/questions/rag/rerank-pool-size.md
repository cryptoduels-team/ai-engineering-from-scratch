---
id: rerank-pool-size
title: Pick how many candidates the reranker scores
card: rag
kind: tradeoff
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, ml-depth]
tags: [reranking, cross-encoder, latency, recall]
minutes: 10
lessons: [phases/19-capstone-projects/66-reranker-cross-encoder]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/bi-encoder-vs-cross-encoder, rag/cross-encoder-passes-per-query]
updated: 2026-11-03
---

Añades un cross-encoder detrás de un retriever híbrido. El prompt recibe K chunks. El equipo quiere una regla para N, el número de candidatos que scorea el reranker, y un ingeniero propone un N pequeño para proteger el presupuesto de latencia. ¿Cómo escoges N, y qué rechazarías?

## Respuesta corta

Escoge N desde la curva de recall de la salida rerankeada y el presupuesto de latencia juntos. Barre N sobre un set de queries held-out; el lift satura en una rodilla en algún lugar alrededor de 20 a 50 candidatos, y pasado ella cada candidato extra cuesta un forward pass por nada. Mantén N al menos tres veces K, porque el reranker solo puede promover un chunk que el retriever puso en el pool.

## Respuesta completa

### El único tunable

El pipeline de dos etapas tiene un knob. El bi-encoder devuelve N candidatos, el cross-encoder scorea cada par y conserva K. La lección muestra la shape de la curva con valores ilustrativos: el recall at 1 sube desde N de 5 a N de 20, sube menos a N de 50, y no cambia a N de 100. Los valores no son mediciones del fixture; la rodilla es real.

### El cap

El cross-encoder no puede elevar el recall por encima del recall at N del bi-encoder. Un N bajo topa la calidad, no solo la latencia. Si N iguala a K, el reranker puede reordenar los K candidatos pero no puede meter uno nuevo, así que el recall at K no se puede mover y el lift parece cero.

### El lado del costo

- Batches los N pares en un forward pass. Scoreados uno por uno, la latencia se multiplica por N.
- Planea la memoria. Un cross-encoder de 22M parámetros toma 88 MB en float32 antes de cualquier batch.
- Cachea la salida del reranker por el hash de la query y el document id. Un corpus estable rerankea igual, así que los hits compran un corte de latencia gratis.

### Pinne los tres juntos

El bi-encoder, el cross-encoder y N son una sola elección. Un cambio en cualquiera invalida el eval, así que el sweep corre de nuevo después de un cambio de modelo.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué se aplana la curva? Esperado: pasada la rodilla los candidatos extra son rara vez relevantes, así que el reranker no tiene más que promover mientras cada uno aún cuesta un forward pass.
- **Nivel 3:** Cortas N de 50 a 10 para ahorrar latencia. ¿Qué más se mueve? Esperado: el cap de recall, porque el reranker no puede ver un chunk fuera del pool; corre el eval de nuevo en vez de asumir.
- **Nivel 4:** El embedder se actualiza. ¿El N escogido aún es válido? Esperado: no; un bi-encoder nuevo cambia el recall at N, así que el sweep debe correr de nuevo antes del release.
- **Nivel 4:** ¿Cómo recuperas la latencia sin un N más pequeño? Esperado: un forward pass batcheado para los N pares, y un cache con key en la query y el document id.

## Respuestas incorrectas

- "Fija N igual a K para ahorrar tiempo." Entonces el reranker solo puede reordenar los K chunks y nunca meter uno nuevo, así que el recall at K no se puede mover.
- "El N más grande, el mejor." Pasada la rodilla el lift satura y cada candidato extra cuesta un forward pass.
- "Escoge N una vez y mantenlo." N se pinnea con los dos modelos; un cambio en cualquiera invalida la elección.

## Enseñado en

La lección de [cross-encoder](../../../phases/19-capstone-projects/66-reranker-cross-encoder/) da la curva de latencia contra calidad, la regla de tres veces K y las notas de batching y memoria.