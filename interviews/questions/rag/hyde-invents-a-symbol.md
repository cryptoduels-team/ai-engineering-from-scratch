---
id: hyde-invents-a-symbol
title: The invented passage made code search worse
card: rag
kind: debug
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [hyde, query-rewriting, bm25, hybrid-search]
minutes: 10
lessons: [phases/19-capstone-projects/67-query-rewriting-hyde, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/pick-the-query-rewriter, rag/error-code-query-misses]
updated: 2026-11-03
---

Activaste el rewriter de respuesta hipotética para un asistente de búsqueda de código. Las preguntas sobre un subsistema empeoraron: el documento gold, que se sentaba en rank 2, ahora cae fuera del top 10 en el lado léxico. Los pasajes hipotéticos se leen bien. ¿Qué pasó, y qué cambias?

## Respuesta corta

El modelo escribió un nombre de función que no existe en el índice. El símbolo real que portaba el match léxico se fue de la query reescrita, el resto del pasaje es prosa genérica que scorea a través de muchos documentos, y el lado dense devuelve un vecino plausible para el token inventado. Topa el hipotético a dos o tres oraciones, baja el peso de BM25 en la fusión para queries reescritas, y rutea las queries que ya contienen un símbolo literal pasado el rewriter.

## Respuesta completa

### Por qué existe el rewriter

Las palabras del usuario y las palabras del corpus difieren. El rewriter le pide al modelo que escriba el pasaje que respondería la pregunta, en la voz de la documentación, y embeddea ese pasaje en vez de la query. El pasaje está equivocado como hecho, porque el modelo no conoce tu corpus, y eso está bien para el lado dense: al retriever le importa la distribución de tokens, no la verdad.

### Por qué se rompió aquí

La búsqueda de código es el peor caso para el truco. El modelo inventa identificadores con confianza. En el lado léxico, el nombre inventado reemplaza el símbolo real, así que el único término raro que habría scoreado alto en el documento correcto está ausente, y la prosa genérica alrededor reparte el score sobre muchos documentos. En el lado dense, un token que está en ningún documento aún recibe un vector de aspecto plausible, así que el retriever devuelve vecinos que parecen correctos y están mal. La fusión absorbe eso solo cuando el lado léxico vota correctamente, y aquí ya no lo hace.

### Los arreglos, en orden

1. Topa el hipotético a dos o tres oraciones. Los pasajes más largos colectan más tokens de ruido; los más cortos pierden la señal léxica que el truco necesita.
2. Pesa la lista de BM25 más bajo en la fusión cuando la query fue reescrita, como advise la lección.
3. Escoge la estrategia por query. La heurística de la lección envía parafrasis cargadas de jerga a la respuesta hipotética; una query que ya lleva el símbolo exacto es una query literal, y el retriever léxico la maneja en rank 1 sin ayuda.
4. Pruébalo. Shortea el eval por clase de query y compara el recall con y sin el rewriter para cada slice. Mantenlo encendido solo donde eleva el recall.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un hipotético más largo lo empeora? Esperado: colecta más tokens que scorean en muchos documentos; la lección lo topa a dos o tres oraciones.
- **Nivel 3:** ¿Qué queries deberían saltarse el rewriter? Esperado: las queries que ya contienen un símbolo literal, porque el retriever léxico rankea esas primero sin ayuda.
- **Nivel 4:** ¿Cómo pruebas el arreglo en vez de argumentarlo? Esperado: shortea el eval por clase de query, compara el recall por slice con y sin el rewriter, y actívalo solo en los slices donde ayuda.
- **Nivel 4:** ¿Por qué el lado dense no rescata la query? Esperado: el token inventado aún recibe un vector plausible, así que el retriever dense devuelve vecinos equivocados que parecen correctos; la fusión arregla eso solo cuando el lado léxico vota correctamente.

## Respuestas incorrectas

- "Dile al modelo que no invente nombres." No puede saber qué nombres existen en tu corpus; la lección dice que el pasaje está equivocado como hecho por diseño.
- "Apaga el rewriter en todas partes." Gana en queries cuyo phrasing no matchea el corpus; rutea por clase de query en su lugar.
- "Sube el peso de BM25 para recuperar la señal léxica." La señal léxica es la parte que el token inventado rompió; la lección baja el peso de BM25 para la query reescrita.

## Enseñado en

La lección de [query rewriting](../../../phases/19-capstone-projects/67-query-rewriting-hyde/) nombra la falla del identificador inventado y sus dos arreglos, y la lección de [recuperación híbrida](../../../phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/) explica qué hace cada retriever con un token fuera del vocabulario.