---
id: error-code-query-misses
title: Vector search misses the article with the exact error code
card: rag
kind: debug
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer]
rounds: [debugging, ml-depth]
tags: [hybrid-search, bm25, rrf, lexical]
minutes: 8
lessons: [phases/11-llm-engineering/07-advanced-rag, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense]
manuals: []
practice: [bm25, reciprocal-rank-fusion]
cheatsheet: [rag-production]
related: [rag/rrf-beats-score-sum, rag/read-the-rrf-function]
updated: 2026-11-03
---

El equipo de soporte busca en la base de conocimientos el código exacto de un error, como E-4021. La búsqueda vectorial devuelve artículos generales sobre errores, pero omite el único que contiene ese código. ¿Por qué ocurre y qué añadirías?

## Respuesta corta

El modelo de embeddings puede dar poco peso a un código infrecuente y recuperar artículos sobre errores que no contienen el identificador buscado. Añade un índice léxico BM25 y consulta ambos índices en paralelo. Combina las listas mediante la fusión de posiciones recíprocas (RRF). Así, una coincidencia exacta bien situada en BM25 puede subir al primer puesto.

## Respuesta completa

### Qué aporta cada método

La búsqueda semántica puede relacionar «¿Cómo cancelo mi suscripción?» con «Pasos para dar de baja tu plan», aunque no compartan palabras. En cambio, la similitud semántica no garantiza que el artículo contenga un identificador concreto como E-4021.

BM25 suma la contribución de cada término de la consulta. Para calcularla, multiplica la frecuencia inversa de documento por un factor que depende de la frecuencia del término y de la longitud del documento. Ese factor se satura: cada repetición adicional aporta menos. Un código que aparece en pocos documentos recibe mucho peso. Si la consulta y el artículo no comparten términos, BM25 no detecta la relación.

### Búsqueda híbrida

Ejecuta las dos búsquedas en paralelo. Por cada lista que contiene el documento, suma el inverso de la cantidad que resulta de añadir k a su posición. En la demostración del proyecto final, k vale 60. Para la consulta con el símbolo literal, el artículo ocupa la posición 1 en BM25 y la 4 en la búsqueda vectorial; tras la fusión, queda en la posición 1. Para la paráfrasis ocupa la posición 6 en BM25 y la 1 en la búsqueda vectorial; también termina en la posición 1. En estos ejemplos, la mejora en la búsqueda de códigos no perjudica la recuperación de paráfrasis.

### Dos detalles que importan

- **Ponderación de campos.** Si los códigos aparecen solo en el título o en el campo del símbolo, repite esos tokens al construir el índice. Así, una coincidencia en ese campo pesa más que una en el cuerpo del artículo sin cambiar la fórmula.
- **Códigos ausentes del índice.** Si ningún artículo contiene el código, BM25 no aporta puntos por ese término. La búsqueda vectorial puede devolver artículos que parecen pertinentes. Elimina las entradas duplicadas de cada lista antes de combinar las posiciones. Un artículo presente solo en la lista vectorial aún puede quedar primero. Comprueba que alguno de los artículos recuperados contenga el código. Si ninguno lo contiene, dilo en lugar de deducir una respuesta de artículos similares.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué BM25 da tanto peso a un código infrecuente? Esperado: la frecuencia inversa de documento es alta para un término que aparece en pocos documentos y baja para uno que aparece en casi todos.
- **Nivel 2:** ¿Qué ocurre si el código solo figura en el mensaje de soporte? Esperado: BM25 no suma puntos por ese término. La fusión conserva los resultados vectoriales aunque no contengan el código. Verifica la coincidencia e indica si no encontraste el código en los artículos recuperados.
- **Nivel 3:** ¿Cómo afecta el índice léxico a las paráfrasis? Esperado: la fusión tiene en cuenta la posición en ambas listas. En la demostración, el artículo ocupa la posición 6 en BM25 y la 1 en la búsqueda vectorial, y queda en la posición 1 tras la fusión.
- **Nivel 3:** Si los códigos aparecen en títulos cortos y los artículos son largos, ¿qué ajustarías? Esperado: la ponderación de campos. Repetir los tokens del título al indexar da más peso a sus coincidencias.

## Respuestas incorrectas

- "Usa un modelo de embeddings mejor." Cambiar de modelo no garantiza una coincidencia exacta. La búsqueda léxica aporta esa señal.
- "Baja el umbral de similitud para recuperar más artículos." Ampliar la búsqueda puede devolver más artículos sobre el mismo tema sin recuperar el que contiene el código.
- "Sustituye la búsqueda vectorial por BM25." Perderías las paráfrasis que no comparten términos con el artículo. Combina ambos métodos.

## Enseñado en

La lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) compara ambos métodos y la de [recuperación híbrida](../../../phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/) muestra los tres tipos de consulta, la ponderación de campos y el caso de un término ausente del índice.