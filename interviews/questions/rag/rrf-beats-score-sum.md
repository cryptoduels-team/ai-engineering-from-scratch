---
id: rrf-beats-score-sum
title: Why hybrid search fuses ranks and not scores
card: rag
kind: concept
level: 2
roles: [applied-ai-engineer, ai-data-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-depth]
tags: [rrf, hybrid-search, rank-fusion, bm25]
minutes: 8
lessons: [phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense, phases/11-llm-engineering/07-advanced-rag]
manuals: []
practice: [reciprocal-rank-fusion]
cheatsheet: [rag-production]
related: [rag/read-the-rrf-function, rag/error-code-query-misses]
updated: 2026-11-03
---

Tienes una lista rankeada de BM25 y una lista rankeada vectorial para la misma query. Un ingeniero propone unirlas como alpha por la nota de BM25 más uno menos alpha por el coseno. ¿Qué tiene de malo eso, y qué haces en su lugar?

## Respuesta corta

Las notas de BM25 no están acotadas y cambian con el corpus, mientras que un coseno se sienta entre -1 y 1, así que una suma ponderada necesita un alpha nuevo cada vez que re-indexas. Reciprocal rank fusion une por rank en su lugar: cada documento recibe la suma, sobre las listas, de uno sobre k más su rank, con k en 60. Los ranks son comparables entre los dos retrievers, así que nada tiene que calibrarse.

## Respuesta completa

### La fórmula y un caso worked

Un documento en rank 1 en la lista vectorial y rank 5 en la lista BM25 recibe 1/(60+1) + 1/(60+5) = 0.0164 + 0.0154 = 0.0318. Un documento en rank 3 y rank 2 recibe 1/(60+3) + 1/(60+2) = 0.0159 + 0.0161 = 0.0320. El segundo documento gana por un pelo: un documento que es bueno en ambas listas gana a uno que es primero en una lista y profundo en la otra.

### Qué hace k

Con k en 60, rank 1 contribuye 1/61 y rank 10 contribuye 1/70. La contribución decae lento, así que los candidatos profundos aún votan. Un k más pequeño deja que los resultados top dominen. Un k más grande aplana la curva.

### Por qué ranks y no notas

Una combinación lineal de notas necesita un alpha tuneado por corpus, y se rompe en cada re-index porque el spread de la nota de BM25 se mueve. Los ranks no tienen escala. La lección del capstone anota que el baseline rank-based ha ganando a la interpolación de notas en cada track público de TREC desde 2010, y que los motores de búsqueda de producción que documentan búsqueda híbrida llegaron a la misma conclusión.

### Un knob que mantiene el método honesto

Si tienes evidencia de que un retriever gana al otro sobre tus datos, multiplica su contribución de rank por un peso. La shape de decaimiento del rank se queda y el método se queda scale free.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué controla la constante k? Esperado: qué tan rápido la contribución decae con el rank; en 60, rank 1 da 1/61 y rank 10 da 1/70, así que los candidatos profundos aún cuentan.
- **Nivel 2:** ¿Cuándo bajarías k? Esperado: cuando el resultado top de cada lista debería dominar el orden fusionado.
- **Nivel 3:** Sabes que BM25 es mejor sobre tu corpus. ¿Cómo lo expresas? Esperado: un peso por lista que multiplica la contribución de rank de la lista BM25; la shape de decaimiento y la propiedad scale-free ambas sobreviven.
- **Nivel 3:** ¿Por qué el método de ranks sobrevive a un re-index cuando la suma ponderada no? Esperado: los ranks mantienen su significado cuando el corpus cambia, mientras las notas de BM25 y su spread se mueven, así que el alpha tuneado ya no calza.

## Respuestas incorrectas

- "Normaliza ambas notas a un rango de cero a uno y súmalas." Las dos distribuciones aún difieren por query y por corpus, así que el balance tuneado deriva después de un re-index.
- "Toma el documento con la nota más alta de cualquiera de las listas." Una nota BM25 no acotada entonces domina cada query; los ranks son la unidad comparable.
- "La fusión es solo un tie-breaker entre las dos listas." En la demo decide el resultado top en cada clase de query; un documento bueno en ambas listas gana a uno que es top en solo una.

## Enseñado en

La lección de [recuperación híbrida](../../../phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/) da la fórmula publicada, el rol de k y el caso contra la interpolación de notas, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) trabaja el ejemplo de los dos documentos.