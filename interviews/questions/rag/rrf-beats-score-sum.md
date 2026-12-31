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

Las puntuaciones de BM25 no están acotadas y cambian con el corpus, mientras que un coseno se queda entre -1 y 1, así que una suma ponderada necesita un alpha nuevo cada vez que re-indexas. La fusión de posiciones recíprocas une por posición en su lugar: cada documento recibe la suma, sobre las listas, de uno sobre k más su posición, con k en 60. Las posiciones son comparables entre los dos recuperadores, así que nada tiene que calibrarse.

## Respuesta completa

### La fórmula y un caso resuelto

Un documento en la posición 1 de la lista vectorial y en la posición 5 de la lista BM25 recibe 1/(60+1) + 1/(60+5) = 0.0164 + 0.0154 = 0.0318. Un documento en la posición 3 y en la 2 recibe 1/(60+3) + 1/(60+2) = 0.0159 + 0.0161 = 0.0320. El segundo documento gana por un pelo: un documento que es bueno en ambas listas gana a uno que es primero en una lista y profundo en la otra.

### Qué hace k

Con k en 60, la posición 1 contribuye 1/61 y la posición 10 contribuye 1/70. La contribución decae lento, así que los candidatos profundos aún votan. Un k más pequeño deja que los resultados del top dominen. Un k más grande aplana la curva.

### Por qué posiciones y no puntuaciones

Una combinación lineal de puntuaciones necesita un alpha tuneado por corpus, y se rompe en cada re-index porque la dispersión de la puntuación de BM25 se mueve. Las posiciones no tienen escala. La lección del capstone anota que la línea base basada en posiciones ha ganado a la interpolación de puntuaciones en cada pista pública de TREC desde 2010, y que los motores de búsqueda de producción que documentan búsqueda híbrida llegaron a la misma conclusión.

### Un parámetro para evitar resultados engañosos

Si tienes evidencia de que un recuperador gana al otro sobre tus datos, multiplica su contribución de posición por un peso. La forma de decaimiento de la posición se queda y el método sigue sin escala.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué controla la constante k? Esperado: qué tan rápido la contribución decae con la posición; en 60, la posición 1 da 1/61 y la 10 da 1/70, así que los candidatos profundos aún cuentan.
- **Nivel 2:** ¿Cuándo bajarías k? Esperado: cuando el resultado superior de cada lista debería dominar el orden fusionado.
- **Nivel 3:** Sabes que BM25 es mejor sobre tu corpus. ¿Cómo lo expresas? Esperado: un peso por lista que multiplica la contribución de posición de la lista BM25; la forma de decaimiento y la propiedad sin escala se conservan.
- **Nivel 3:** ¿Por qué el método de posiciones sobrevive a un re-index cuando la suma ponderada no? Esperado: las posiciones mantienen su significado cuando el corpus cambia, mientras las puntuaciones de BM25 y su dispersión se mueven, así que el alpha tuneado ya no encaja.

## Respuestas incorrectas

- "Normaliza ambas puntuaciones a un rango de cero a uno y súmalas." Las dos distribuciones aún difieren por consulta y por corpus, así que el balance tuneado deriva después de un re-index.
- "Toma el documento con la puntuación más alta de cualquiera de las listas." Una puntuación BM25 no acotada entonces domina cada consulta; las posiciones son la unidad comparable.
- "La fusión es solo un desempate entre las dos listas." En la demo decide el resultado superior en cada clase de consulta; un documento bueno en ambas listas gana a uno que solo es superior en una.

## Enseñado en

La lección de [recuperación híbrida](../../../phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/) da la fórmula publicada, el rol de k y el caso contra la interpolación de puntuaciones, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) trabaja el ejemplo de los dos documentos.
