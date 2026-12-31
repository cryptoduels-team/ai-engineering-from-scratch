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

El modelo escribió un nombre de función que no existe en el índice. El símbolo real que aportaba la coincidencia léxica se fue de la consulta reescrita, el resto del pasaje es prosa genérica que puntúa a través de muchos documentos, y el lado denso devuelve un vecino plausible para el token inventado. Limita el hipotético a dos o tres oraciones, baja el peso de BM25 en la fusión para consultas reescritas, y deriva por otra ruta las consultas que ya contienen un símbolo literal antes del reescritor.

## Respuesta completa

### Por qué existe el reescritor

Las palabras del usuario y las palabras del corpus difieren. El reescritor le pide al modelo que escriba el pasaje que respondería la pregunta, en la voz de la documentación, y embeddea ese pasaje en vez de la consulta. El pasaje está equivocado como hecho, porque el modelo no conoce tu corpus, y eso está bien para el lado denso: al recuperador le importa la distribución de tokens, no la verdad.

### Por qué se rompió aquí

La búsqueda de código es el peor caso para el truco. El modelo inventa identificadores con confianza. En el lado léxico, el nombre inventado reemplaza al símbolo real, así que el único término raro que habría puntuado alto en el documento correcto está ausente, y la prosa genérica alrededor reparte la puntuación sobre muchos documentos. En el lado denso, un token que no está en ningún documento aún recibe un vector de aspecto plausible, así que el recuperador devuelve vecinos que parecen correctos y están mal. La fusión absorbe eso solo cuando el lado léxico vota correctamente, y aquí ya no lo hace.

### Los arreglos, en orden

1. Limita el hipotético a dos o tres oraciones. Los pasajes más largos reúnen más tokens de ruido; los más cortos pierden la señal léxica que el truco necesita.
2. Pesa la lista de BM25 más bajo en la fusión cuando la consulta fue reescrita, como aconseja la lección.
3. Escoge la estrategia por consulta. La heurística de la lección envía paráfrasis cargadas de jerga a la respuesta hipotética; una consulta que ya lleva el símbolo exacto es una consulta literal, y el recuperador léxico la maneja en la posición 1 sin ayuda.
4. Pruébalo. Divide la evaluación por clase de consulta y compara la exhaustividad con y sin el reescritor para cada corte. Mantenlo encendido solo donde eleva la exhaustividad.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un hipotético más largo lo empeora? Esperado: reúne más tokens que puntúan en muchos documentos; la lección lo limita a dos o tres oraciones.
- **Nivel 3:** ¿Qué consultas deberían saltarse el reescritor? Esperado: las consultas que ya contienen un símbolo literal, porque el recuperador léxico las posiciona primero sin ayuda.
- **Nivel 4:** ¿Cómo pruebas el arreglo en vez de argumentarlo? Esperado: divide la evaluación por clase de consulta, compara la exhaustividad por corte con y sin el reescritor, y actívalo solo en los cortes donde ayuda.
- **Nivel 4:** ¿Por qué el lado denso no rescata la consulta? Esperado: el token inventado aún recibe un vector plausible, así que el recuperador denso devuelve vecinos equivocados que parecen correctos; la fusión arregla eso solo cuando el lado léxico vota correctamente.

## Respuestas incorrectas

- "Dile al modelo que no invente nombres." No puede saber qué nombres existen en tu corpus; la lección dice que el pasaje está equivocado como hecho por diseño.
- "Apaga el reescritor en todas partes." Gana en consultas cuya formulación no coincide con el corpus; deriva por clase de consulta en su lugar.
- "Sube el peso de BM25 para recuperar la señal léxica." La señal léxica es la parte que el token inventado rompió; la lección baja el peso de BM25 para la consulta reescrita.

## Enseñado en

La lección de [query rewriting](../../../phases/19-capstone-projects/67-query-rewriting-hyde/) nombra la falla del identificador inventado y sus dos arreglos, y la lección de [recuperación híbrida](../../../phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/) explica qué hace cada recuperador con un token fuera del vocabulario.
